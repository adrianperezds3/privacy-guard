// =====================================================================
// options.js - Guardado/lectura de configuración
// =====================================================================

const $ = sel => document.querySelector(sel);

async function loadConfig() {
  const data = await chrome.storage.sync.get(["aiProvider", "apiKey", "enableAI"]);
  $("#ai-provider").value = data.aiProvider || "claude";
  $("#api-key").value     = data.apiKey || "";
  $("#enable-ai").checked = data.enableAI ?? false;
}

async function saveConfig() {
  const aiProvider = $("#ai-provider").value;
  const apiKey     = $("#api-key").value.trim();
  const enableAI   = $("#enable-ai").checked;

  if (enableAI && !apiKey) {
    showStatus("error", "Activaste IA pero no escribiste una API key.");
    return;
  }
  if (apiKey && aiProvider === "claude" && !apiKey.startsWith("sk-ant-")) {
    showStatus("error", "La API key de Claude usualmente empieza con sk-ant-... ¿Estás seguro?");
    // No bloqueamos, solo advertimos
  }

  await chrome.storage.sync.set({ aiProvider, apiKey, enableAI });
  showStatus("success", "Configuración guardada correctamente.");
}

async function clearKey() {
  await chrome.storage.sync.remove("apiKey");
  $("#api-key").value = "";
  showStatus("success", "API key eliminada.");
}

function showStatus(type, msg) {
  const el = $("#status");
  el.className = type;
  el.textContent = msg;
  setTimeout(() => { el.className = ""; el.textContent = ""; }, 4000);
}

$("#btn-save").addEventListener("click", saveConfig);
$("#btn-clear").addEventListener("click", clearKey);

loadConfig();
