// =====================================================================
// background.js  -  Service Worker (Manifest V3)
// =====================================================================
// Funciones:
//   1. Recibe mensajes del content script para analizar T&C / políticas
//      de privacidad usando IA (Claude o OpenAI).
//   2. Devuelve cookies de la pestaña activa (la API chrome.cookies sólo
//      está disponible aquí, no en content scripts).
//   3. Coordina la comunicación entre popup, sidebar y content.
// =====================================================================

// ----- Util: leer configuración guardada por el usuario --------------
async function getConfig() {
  const data = await chrome.storage.sync.get([
    "aiProvider",   // "claude" | "openai" | "none"
    "apiKey",
    "enableAI"
  ]);
  return {
    aiProvider: data.aiProvider || "claude",
    apiKey: data.apiKey || "",
    enableAI: data.enableAI ?? false
  };
}

// ----- Análisis con IA (Claude o OpenAI) -----------------------------
async function analyzeWithAI(text, config) {
  if (!config.enableAI || !config.apiKey) {
    return { ok: false, reason: "AI deshabilitada o sin API key" };
  }

  // Recortamos el texto para no gastar tokens innecesarios.
  const trimmed = text.slice(0, 12000);

  const prompt = `Eres un experto en privacidad y derechos del consumidor. Analiza el siguiente texto extraído de los Términos y Condiciones o Política de Privacidad de un sitio web. Identifica cláusulas potencialmente PERJUDICIALES para el usuario.

Devuelve SOLO un JSON válido (sin texto adicional, sin markdown) con esta estructura exacta:
{
  "riskLevel": "bajo" | "medio" | "alto",
  "summary": "Resumen corto en 1-2 oraciones",
  "warnings": [
    { "title": "Título corto", "description": "Explicación clara para usuario común", "severity": "bajo" | "medio" | "alto" }
  ]
}

Busca específicamente: renuncia al derecho de demandar, arbitraje obligatorio, cambios sin previo aviso, venta o cesión de datos a terceros, uso de datos para publicidad, retención indefinida de datos, jurisdicciones extranjeras, exenciones de responsabilidad amplias, licencias perpetuas sobre contenido del usuario, recopilación excesiva, etc.

Texto a analizar:
"""${trimmed}"""`;

  try {
    if (config.aiProvider === "claude") {
      return await callClaude(prompt, config.apiKey);
    } else if (config.aiProvider === "openai") {
      return await callOpenAI(prompt, config.apiKey);
    }
    return { ok: false, reason: "Proveedor no soportado" };
  } catch (err) {
    console.error("[PrivacyGuard] Error en IA:", err);
    return { ok: false, reason: err.message };
  }
}

// ----- Claude (Anthropic) --------------------------------------------
async function callClaude(prompt, apiKey) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }]
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Claude API ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text = data.content?.[0]?.text || "";
  return parseAIResponse(text);
}

// ----- OpenAI --------------------------------------------------------
async function callOpenAI(prompt, apiKey) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1024,
      response_format: { type: "json_object" }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || "";
  return parseAIResponse(text);
}

// ----- Parser robusto del JSON devuelto por la IA --------------------
function parseAIResponse(text) {
  try {
    // Quitar fences ```json ... ``` por si la IA los añade.
    const clean = text.replace(/```json|```/g, "").trim();
    const json = JSON.parse(clean);
    return { ok: true, data: json };
  } catch (e) {
    // Intento de extraer el primer objeto JSON dentro del texto.
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return { ok: true, data: JSON.parse(match[0]) };
      } catch {}
    }
    return { ok: false, reason: "Respuesta IA no es JSON válido", raw: text };
  }
}

// ----- Cookies de la pestaña activa ---------------------------------
async function getCookiesForUrl(url) {
  try {
    const u = new URL(url);
    const cookies = await chrome.cookies.getAll({ domain: u.hostname });
    return cookies.map(c => ({
      name: c.name,
      domain: c.domain,
      secure: c.secure,
      httpOnly: c.httpOnly,
      sameSite: c.sameSite,
      session: c.session,
      expirationDate: c.expirationDate
    }));
  } catch (err) {
    return [];
  }
}

// ----- Router de mensajes -------------------------------------------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      if (msg.type === "ANALYZE_TERMS") {
        const config = await getConfig();
        const result = await analyzeWithAI(msg.text, config);
        sendResponse(result);
      }
      else if (msg.type === "GET_COOKIES") {
        const cookies = await getCookiesForUrl(msg.url);
        sendResponse({ ok: true, cookies });
      }
      else if (msg.type === "GET_CONFIG") {
        const config = await getConfig();
        sendResponse({ ok: true, config });
      }
      else if (msg.type === "TOGGLE_SIDEBAR") {
        // Reenvía al content script de la pestaña activa.
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
          chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_SIDEBAR" });
        }
        sendResponse({ ok: true });
      }
      else {
        sendResponse({ ok: false, reason: "Tipo de mensaje desconocido" });
      }
    } catch (err) {
      sendResponse({ ok: false, reason: err.message });
    }
  })();

  // Importante: devolver true para indicar respuesta asíncrona.
  return true;
});

// ----- Click en el ícono de la barra (fallback si no hay popup) -----
chrome.runtime.onInstalled.addListener(() => {
  console.log("[PrivacyGuard] Instalada correctamente.");
});
