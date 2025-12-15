let serverUrl = "";
let connected = false;
let isStation = false;

function updateConnectionStatus(isConnected, shouldBroadcast = true) {
  connected = isConnected;
  const indicator = document.getElementById("status-indicator");
  const statusText = document.getElementById("status-text");

  if (isConnected) {
    indicator.className = "status-indicator status-connected";
    statusText.textContent = "Connected";
    statusText.style.color = "#4CAF50";
  } else {
    indicator.className = "status-indicator status-disconnected";
    statusText.textContent = "Disconnected";
    statusText.style.color = "#f44336";
  }
  
  // Broadcast status change from station to all users
  if (isStation && shouldBroadcast) {
    Edrys.sendMessage("server-connection-status", { connected: isConnected });
  }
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
    errorDiv.textContent = `Error: ${message}`;
    errorDiv.style.display = "block";
    setTimeout(() => {
      errorDiv.style.display = "none";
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
              <div class="component-icon button-icon">B</div>
              ${component.name}
              <span style="font-size: 0.8rem; color: #999; margin-left: auto;">DIO${component.pin}</span>
            </h3>
            
            <button class="btn-hardware btn-press" onclick="pressButton(${component.pin})">
              <span class="oi" data-glyph="arrow-thick-bottom"></span>
              Press
            </button>
            
            <button class="btn-hardware btn-release" onclick="releaseButton(${component.pin})">
              <span class="oi" data-glyph="arrow-thick-top"></span>
              Release
            </button>
            
            <button class="btn-hardware btn-toggle" onclick="toggleButton(${component.pin})">
              <span class="oi" data-glyph="media-play"></span>
              Toggle
            </button>

            <div id="error-button-${component.pin}" class="error-message" style="display: none;"></div>
          </div>
        `;
}

// Create potentiometer component HTML
function createPotentiometerComponent(component) {
  return `
          <div class="component-card">
            <h3>
              <div class="component-icon pot-icon">P</div>
              ${component.name}
              <span style="font-size: 0.8rem; color: #999; margin-left: auto;">W${
                component.channel + 1
              }</span>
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
            }" class="error-message" style="display: none;"></div>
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
    document.getElementById("config-error").style.display = html
      ? "none"
      : "block";
  } catch (error) {
    console.error("Error parsing components:", error);
    document.getElementById("config-error").style.display = "block";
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
  serverUrl = Edrys.module?.stationConfig?.serverUrl || "";
  isStation = Edrys.role === "station";

  if (isStation && serverUrl) {
    document.getElementById("server-url").textContent = serverUrl;
    document.getElementById("server-info").style.display = "inline";
    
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
  } else if (subject === "server-connection-status") {
    updateConnectionStatus(body.connected, false);
  } else if (subject === "request-connection-status") {
    if (isStation) {
      Edrys.sendMessage("server-connection-status", { connected: connected });
    }
  }
});
