// The module's own texts; Edrys.language picks one, English when it or a text
// is missing. Component names come from the config and stay as set.
const TEXTS = {
  en: {
    connected: "Connected",
    disconnected: "Disconnected",
    server: "Server",
    configRequired: "Configuration required",
    configHint: "Set serverUrl and components in this module's station settings.",
    press: "Press",
    release: "Release",
    toggle: "Toggle",
    error: "Error: {error}",
    notAllowed: "You may not control this hardware. Your teacher can allow it in the module's station settings.",
  },
  de: {
    connected: "Verbunden",
    disconnected: "Getrennt",
    server: "Server",
    configRequired: "Konfiguration nötig",
    configHint: "Lege serverUrl und components in den Stationseinstellungen dieses Moduls fest.",
    press: "Drücken",
    release: "Loslassen",
    toggle: "Umschalten",
    error: "Fehler: {error}",
    notAllowed: "Du darfst diese Hardware nicht steuern. Deine Lehrkraft kann das in den Stationseinstellungen des Moduls erlauben.",
  },
  uk: {
    connected: "Підключено",
    disconnected: "Відключено",
    server: "Сервер",
    configRequired: "Потрібне налаштування",
    configHint: "Задайте serverUrl і components у налаштуваннях станції цього модуля.",
    press: "Натиснути",
    release: "Відпустити",
    toggle: "Перемкнути",
    error: "Помилка: {error}",
    notAllowed: "Вам не дозволено керувати цим обладнанням. Викладач може дозволити це в налаштуваннях станції модуля.",
  },
  ar: {
    connected: "متصل",
    disconnected: "غير متصل",
    server: "الخادم",
    configRequired: "يلزم الإعداد",
    configHint: "اضبط serverUrl و components في إعدادات المحطة لهذه الوحدة.",
    press: "ضغط",
    release: "تحرير",
    toggle: "تبديل",
    error: "خطأ: {error}",
    notAllowed: "غير مسموح لك بالتحكم في هذا العتاد. يمكن لمعلمك السماح بذلك في إعدادات المحطة للوحدة.",
  },
  es: {
    connected: "Conectado",
    disconnected: "Desconectado",
    server: "Servidor",
    configRequired: "Configuración necesaria",
    configHint: "Define serverUrl y components en los ajustes de estación de este módulo.",
    press: "Pulsar",
    release: "Soltar",
    toggle: "Alternar",
    error: "Error: {error}",
    notAllowed: "No puedes controlar este hardware. Tu docente puede permitirlo en los ajustes de estación del módulo.",
  },
};

for (const [lang, texts] of Object.entries(TEXTS)) {
  console.assert(
    Object.keys(TEXTS.en).every((key) => key in texts),
    `module-hardware-control: texts missing in ${lang}`
  );
}

function t(key, vars = {}) {
  const texts = TEXTS[(Edrys.language || "en").split("-")[0]] || TEXTS.en;
  return (texts[key] || TEXTS.en[key] || key).replace(/\{(\w+)\}/g, (all, name) => vars[name] ?? all);
}

function translatePage() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}
