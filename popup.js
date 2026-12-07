// =====================================================================
// popup.js - Lógica del popup
// =====================================================================
// Pide al content script de la pestaña activa los datos ya analizados
// y muestra un resumen rápido. Si la sidebar todavía no terminó de
// analizar, ofrece reintentarlo.
// =====================================================================

const $ = (sel) => document.querySelector(sel);

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function loadData() {
  const tab = await getActiveTab();
  if (!tab) {
    $("#popup-content").innerHTML = `<div class="popup-empty">No hay pestaña activa.</div>`;
    return;
  }

  // Páginas internas del navegador no permiten content scripts
  if (!/^https?:/.test(tab.url || "")) {
    $("#popup-content").innerHTML = `
      <div class="popup-empty">
        Esta página no se puede analizar.<br>
        <small>Abre un sitio web (http/https) para ver el análisis.</small>
      </div>`;
    return;
  }

  let data = null;
  try {
    const resp = await chrome.tabs.sendMessage(tab.id, { type: "GET_PAGE_DATA" });
    if (resp?.ok) data = resp.data;
  } catch (e) {
    // Content script no inyectado todavía o fallo
  }

  if (!data) {
    $("#popup-content").innerHTML = `
      <div class="popup-empty">
        Aún no hay datos para esta página.<br>
        <small>Recarga la página o espera unos segundos.</small>
      </div>`;
    return;
  }

  render(data);
}

function render({ info, browserCookies, riskAnalysis }) {
  const httpsBadge = info.isHTTPS
    ? `<span class="popup-badge b-ok">HTTPS ✓</span>`
    : `<span class="popup-badge b-danger">Sin HTTPS ⚠</span>`;

  const riskBadge = riskAnalysis
    ? `<span class="popup-badge b-${riskAnalysis.riskLevel}">Riesgo ${riskAnalysis.riskLevel.toUpperCase()}</span>`
    : `<span class="popup-badge b-neutral">Sin análisis IA</span>`;

  const p = info.requestedPermissions;
  const permsCount = ["geolocation","camera","microphone","notifications","clipboard","autoplay"]
    .filter(k => p[k]).length;

  const cookieCount = (browserCookies?.length || 0) || info.documentCookies.length;

  let html = `
    <div class="popup-site">${escapeHTML(info.hostname)}</div>
    <div class="popup-badges">${httpsBadge} ${riskBadge}</div>

    <div class="popup-stats">
      <div class="popup-stat">
        <div class="popup-stat-num">${permsCount}</div>
        <div class="popup-stat-lbl">Permisos</div>
      </div>
      <div class="popup-stat">
        <div class="popup-stat-num">${p.thirdPartyScripts}</div>
        <div class="popup-stat-lbl">Scripts terceros</div>
      </div>
      <div class="popup-stat">
        <div class="popup-stat-num">${cookieCount}</div>
        <div class="popup-stat-lbl">Cookies</div>
      </div>
      <div class="popup-stat">
        <div class="popup-stat-num">${p.trackingPixels}</div>
        <div class="popup-stat-lbl">Rastreo</div>
      </div>
    </div>
  `;

  if (riskAnalysis) {
    html += `
      <div class="popup-summary ${riskAnalysis.riskLevel}">
        ${escapeHTML(riskAnalysis.summary)}
        ${riskAnalysis._localAnalysis ? '<br><em style="font-size:11px">Análisis local sin IA</em>' : ''}
      </div>
    `;
    if (riskAnalysis.warnings?.length) {
      html += `<ul class="popup-warnings">`;
      for (const w of riskAnalysis.warnings.slice(0, 4)) {
        html += `
          <li class="${w.severity}">
            <div class="popup-warning-title">${escapeHTML(w.title)}</div>
            <div>${escapeHTML(w.description)}</div>
          </li>`;
      }
      html += `</ul>`;
      if (riskAnalysis.warnings.length > 4) {
        html += `<small style="color:#6b7280">Ver ${riskAnalysis.warnings.length - 4} más en el panel lateral.</small>`;
      }
    }
  } else {
    html += `<small style="color:#6b7280">No se encontraron políticas o no hay API key configurada.</small>`;
  }

  $("#popup-content").innerHTML = html;
}

$("#btn-toggle-sidebar").addEventListener("click", async () => {
  const tab = await getActiveTab();
  if (tab?.id) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_SIDEBAR" });
    } catch {}
  }
  window.close();
});

$("#btn-options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

loadData();
