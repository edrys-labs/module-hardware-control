let serverUrl = "";
let connected = false;
let isStation = false;

function translate() {
  translatePage();
  document.getElementById("status-text").textContent = t(connected ? "connected" : "disconnected");
}

function updateConnectionStatus(isConnected, shouldBroadcast = true) {
  connected = isConnected;
  const statusText = document.getElementById("status-text");
  statusText.className = `edrys-pill ${isConnected ? "ok" : "error"}`;
  statusText.textContent = t(isConnected ? "connected" : "disconnected");
  
  // Broadcast status change from station to all users
  if (isStation && shouldBroadcast) {
    Edrys.sendMessage("server-connection-status", { connected: isConnected });
  }
}

// The sender's role as edrys-Lite verified it from the class, never from the message
function senderRole(from) {
  return Edrys.liveClass?.users?.[from]?.role;
}

// Station: may `from` use the hardware? The station itself always may;
// students and teachers unless unticked (unset = both, as before the setting)
function mayControl(from) {
  const role = senderRole(from);
  if (role === "station") return true;
  const enable = Edrys.module?.stationConfig?.enable;
  return (role === "student" || role === "teacher") && !(enable && enable[role] === false);
}

// Station: tell a blocked sender, at most every 5 s, not on every slider step;
// the sender shows the text in its own language
const deniedAt = new Map();
function deny(from, action) {
  console.warn(`hardware-control: ignored ${action} from a ${senderRole(from) || "unknown peer"}; see Allowed to control in the station settings`);
  if (Date.now() - (deniedAt.get(from) || 0) < 5000) return;
  deniedAt.set(from, Date.now());
  Edrys.sendMessage("hardware-denied", {}, from);
}

// Execute hardware command (only on station)
async function executeHardwareCommand(action, pin) {
  if (!serverUrl || !isStation) return;

  try {
    const response = await fetch(`${serverUrl}/${action}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ pin: pin }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    if (!connected) {
      updateConnectionStatus(true);
    }
    return true;
  } catch (error) {
    if (connected) {
      updateConnectionStatus(false);
    }
    showError(pin, error.message, "button");
    console.error("Hardware command error:", error);
    return false;
  }
}

// Execute potentiometer command (only on station)
async function executePotentiometerCommand(channel, percent) {
  if (!serverUrl || !isStation) return;

  try {
    const response = await fetch(`${serverUrl}/potentiometer/percent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel: channel, percent: parseFloat(percent) }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    if (!connected) {
      updateConnectionStatus(true);
    }
    return true;
  } catch (error) {
    if (connected) {
      updateConnectionStatus(false);
    }
    showError(channel, error.message, "potentiometer");
    console.error("Potentiometer command error:", error);
    return false;
  }
}

// Show error message
function showError(pin, message, type) {
  const errorId = `error-${type}-${pin}`;
  let errorDiv = document.getElementById(errorId);
  if (errorDiv) {
    errorDiv.textContent = t("error", { error: message });
    errorDiv.hidden = false;
    setTimeout(() => {
      errorDiv.hidden = true;
    }, 5000);
  }
}

// Button actions
function pressButton(pin) {
  Edrys.sendMessage("hardware-action", { action: "button-press", pin });
}

function releaseButton(pin) {
  Edrys.sendMessage("hardware-action", { action: "button-release", pin });
}

function toggleButton(pin) {
  Edrys.sendMessage("hardware-action", { action: "button-toggle", pin });
}

// Potentiometer actions
function updatePotentiometer(channel, percent) {
  const voltage = ((percent * 3.3) / 100).toFixed(2);
  document.getElementById(`pot-value-${channel}`).textContent = `${percent}% (${voltage}V)`;
  
  Edrys.sendMessage("hardware-action", {
    action: "potentiometer-update",
    channel,
    percent,
    voltage,
  });
}

function setPotPreset(channel, percent) {
  document.getElementById(`pot-slider-${channel}`).value = percent;
  updatePotentiometer(channel, percent);
}

// Create button component HTML
function createButtonComponent(component) {
  return `
          <div class="component-card">
            <h3>
              <div class="component-icon button-icon" aria-hidden="true">B</div>
              ${component.name}
              <span class="component-pin">DIO${component.pin}</span>
            </h3>

            <div class="button-actions">
              <button class="primary" onclick="pressButton(${component.pin})">
                <span class="oi" data-glyph="arrow-thick-bottom" aria-hidden="true"></span>
                <span data-i18n="press">${t("press")}</span>
              </button>

              <button onclick="releaseButton(${component.pin})">
                <span class="oi" data-glyph="arrow-thick-top" aria-hidden="true"></span>
                <span data-i18n="release">${t("release")}</span>
              </button>

              <button onclick="toggleButton(${component.pin})">
                <span class="oi" data-glyph="media-play" aria-hidden="true"></span>
                <span data-i18n="toggle">${t("toggle")}</span>
              </button>
            </div>

            <div id="error-button-${component.pin}" class="error-message" hidden></div>
          </div>
        `;
}

// Create potentiometer component HTML
function createPotentiometerComponent(component) {
  return `
          <div class="component-card">
            <h3>
              <div class="component-icon pot-icon" aria-hidden="true">P</div>
              ${component.name}
              <span class="component-pin">W${component.channel + 1}</span>
            </h3>
            
            <div class="slider-container">
              <input 
                type="range" 
                id="pot-slider-${component.channel}"
                min="0" 
                max="100" 
                value="0"
                oninput="updatePotentiometer(${component.channel}, this.value)"
                class="voltage-slider"
                aria-label="${component.name}"
              />
              
              <div class="voltage-display">
                <span>0%</span>
                <span id="pot-value-${
                  component.channel
                }" class="voltage-value">0% (0.00V)</span>
                <span>100%</span>
              </div>

              <div class="preset-buttons">
                <button onclick="setPotPreset(${component.channel}, 0)">0%</button>
                <button onclick="setPotPreset(${
                  component.channel
                }, 25)">25%</button>
                <button onclick="setPotPreset(${
                  component.channel
                }, 50)">50%</button>
                <button onclick="setPotPreset(${
                  component.channel
                }, 75)">75%</button>
                <button onclick="setPotPreset(${
                  component.channel
                }, 100)">100%</button>
              </div>
            </div>

            <div id="error-potentiometer-${
              component.channel
            }" class="error-message" hidden></div>
          </div>
        `;
}

function parseAndRenderComponents(configString) {
  try {
    const components = JSON.parse(configString || "[]");
    const container = document.getElementById("controls-container");
    let html = "";

    components
      .filter((c) => c.type === "button")
      .forEach((btn) => {
        html += createButtonComponent(btn);
      });

    components
      .filter((c) => c.type === "potentiometer")
      .forEach((pot) => {
        html += createPotentiometerComponent(pot);
      });

    container.innerHTML = html;
    document.getElementById("config-error").hidden = !!html;
  } catch (error) {
    console.error("Error parsing components:", error);
    document.getElementById("config-error").hidden = false;
  }
}

async function testConnection() {
  if (!serverUrl || !isStation) return;
  try {
    const response = await fetch(`${serverUrl}/`);
    const success = response.ok;
    updateConnectionStatus(success);
  } catch (error) {
    updateConnectionStatus(false);
  }
}

Edrys.onReady(() => {
  translate();
  Edrys.onLanguage?.(translate);
  serverUrl = Edrys.module?.stationConfig?.serverUrl || "";
  isStation = Edrys.role === "station";

  if (isStation && serverUrl) {
    document.getElementById("server-url").textContent = serverUrl;
    document.getElementById("server-info").hidden = false;
    
    testConnection();
  } else {
    Edrys.sendMessage("request-connection-status", {});
  }

  const componentsConfig = Edrys.module?.stationConfig?.components || "";
  parseAndRenderComponents(componentsConfig);
});

Edrys.onMessage(({ from, subject, body }) => {
  if (subject === "hardware-action") {
    const { action, pin, channel, percent, voltage } = body;

    if (isStation && !mayControl(from)) {
      deny(from, action);
      return;
    }

    if (isStation) {
      if (action === "button-press") {
        executeHardwareCommand("press", pin);
      } else if (action === "button-release") {
        executeHardwareCommand("release", pin);
      } else if (action === "button-toggle") {
        executeHardwareCommand("toggle", pin);
      } else if (action === "potentiometer-update") {
        executePotentiometerCommand(channel, percent);
      }
    }

    if (action === "potentiometer-update") {
      const slider = document.getElementById(`pot-slider-${channel}`);
      const valueDisplay = document.getElementById(`pot-value-${channel}`);
      if (slider && valueDisplay) {
        slider.value = percent;
        valueDisplay.textContent = `${percent}% (${voltage}V)`;
      }
    }
  } else if (subject === "hardware-denied" && senderRole(from) === "station") {
    const note = document.getElementById("denied");
    note.textContent = t("notAllowed");
    note.hidden = false;
    clearTimeout(note.hideTimer);
    note.hideTimer = setTimeout(() => (note.hidden = true), 5000);
  } else if (subject === "server-connection-status") {
    updateConnectionStatus(body.connected, false);
  } else if (subject === "request-connection-status") {
    if (isStation) {
      Edrys.sendMessage("server-connection-status", { connected: connected });
    }
  }
});
