// =====================================================================
// content.js - Se inyecta en cada página
// =====================================================================
// Responsabilidades:
//   1. Analizar la página: HTTPS, permisos, cookies, links a T&C/Privacy
//   2. Buscar y extraer texto de T&C / Política de Privacidad
//   3. Crear la sidebar flotante en el lado derecho
//   4. Pedir al background que analice los T&C con IA
//   5. NO almacena nada del usuario, todo es local y temporal.
// =====================================================================

(() => {
  // Evita doble inyección si el script se vuelve a ejecutar.
  if (window.__privacyGuardLoaded) return;
  window.__privacyGuardLoaded = true;

  const SIDEBAR_ID = "privacy-guard-sidebar-root";

  // ---------------- BASE DE COOKIES CONOCIDAS ----------------------
  // Para identificar para qué sirve cada cookie.
  // Si el nombre coincide (exacto o por prefijo) devuelve descripción.
  const COOKIE_PATTERNS = [
    // Google Analytics / Tag Manager
    { match: /^_ga$/, desc: "Google Analytics: identifica usuarios únicos." },
    { match: /^_ga_/, desc: "Google Analytics 4: rastrea sesiones." },
    { match: /^_gid$/, desc: "Google Analytics: identifica al usuario por 24 h." },
    { match: /^_gat/, desc: "Google Analytics: limita la frecuencia de peticiones." },
    { match: /^_gcl_/, desc: "Google Ads: rastrea conversiones publicitarias." },
    { match: /^_dc_gtm/, desc: "Google Tag Manager: control de carga de scripts." },
    // Facebook / Meta
    { match: /^_fbp$/, desc: "Meta Pixel: rastreo publicitario de Facebook." },
    { match: /^_fbc$/, desc: "Meta: identifica clicks desde anuncios de Facebook." },
    { match: /^fr$/, desc: "Facebook: cookie de publicidad personalizada." },
    // Consentimiento
    { match: /^OptanonConsent$/i, desc: "OneTrust: registra tus preferencias de cookies." },
    { match: /^OptanonAlertBoxClosed$/i, desc: "OneTrust: indica que cerraste el aviso de cookies." },
    { match: /^CookieConsent$/i, desc: "Banner de consentimiento: guarda tu elección." },
    { match: /^cookies?_?accept/i, desc: "Registra que aceptaste el aviso de cookies." },
    { match: /^euconsent/i, desc: "Consentimiento publicitario IAB Europe." },
    // Sesión / autenticación
    { match: /^session/i, desc: "Identifica tu sesión de navegación actual." },
    { match: /^PHPSESSID$/, desc: "PHP: identifica tu sesión en el servidor." },
    { match: /^JSESSIONID$/, desc: "Java: identifica tu sesión en el servidor." },
    { match: /^csrf/i, desc: "Token de seguridad anti-falsificación de peticiones." },
    { match: /^XSRF-TOKEN$/i, desc: "Token de seguridad anti-falsificación." },
    { match: /^auth/i, desc: "Cookie de autenticación / inicio de sesión." },
    { match: /^token/i, desc: "Token de autenticación o de seguridad." },
    // Carrito / e-commerce
    { match: /^cart/i, desc: "Guarda los productos de tu carrito de compras." },
    { match: /^basket/i, desc: "Guarda los productos de tu carrito de compras." },
    // Preferencias
    { match: /^lang/i, desc: "Guarda el idioma elegido." },
    { match: /^locale/i, desc: "Guarda tu región o idioma preferido." },
    { match: /^country/i, desc: "Guarda el país detectado o seleccionado." },
    { match: /^currency/i, desc: "Guarda la moneda preferida." },
    { match: /^theme/i, desc: "Guarda preferencias de tema visual (claro/oscuro)." },
    // CDN / WAF
    { match: /^__cf_bm$/, desc: "Cloudflare: protección contra bots." },
    { match: /^cf_clearance$/, desc: "Cloudflare: verificación de seguridad." },
    { match: /^_cfuvid$/, desc: "Cloudflare: identifica visitantes únicos." },
    // TikTok / Twitter
    { match: /^_ttp$/, desc: "TikTok Pixel: rastreo publicitario." },
    { match: /^muc_ads$/, desc: "Twitter/X: cookie publicitaria." },
    { match: /^personalization_id$/, desc: "Twitter/X: personalización de contenido." },
    // YouTube
    { match: /^VISITOR_INFO/, desc: "YouTube: registra tu visita." },
    { match: /^YSC$/, desc: "YouTube: identifica tu sesión de video." },
    // Hotjar / Clarity
    { match: /^_hj/, desc: "Hotjar: graba comportamiento del usuario." },
    { match: /^_clck$/, desc: "Microsoft Clarity: análisis de comportamiento." },
    { match: /^_clsk$/, desc: "Microsoft Clarity: análisis de sesión." },
    // Genéricos comunes
    { match: /^visitor/i, desc: "Identifica al visitante (rastreo)." },
    { match: /^uid$/i, desc: "Identificador único de usuario." },
    { match: /^utm_/i, desc: "Origen de la campaña publicitaria por la que llegaste." },
    { match: /^ref$/i, desc: "Origen de referencia (de dónde llegaste)." },
  ];

  function describeCookie(name) {
    for (const p of COOKIE_PATTERNS) {
      if (p.match.test(name)) return p.desc;
    }
    return null;
  }

  // ---------------- BASE DE SCRIPTS DE TERCEROS --------------------
  // Identifica el tipo de servicio según el dominio.
  const SCRIPT_PATTERNS = [
    // Analytics
    { match: /googletagmanager\.com|google-analytics\.com|googletag/i,
      type: "Analítica", desc: "Mide cómo usas el sitio (Google)." },
    { match: /hotjar\.com/i, type: "Análisis", desc: "Graba sesiones para analizar comportamiento." },
    { match: /clarity\.ms/i, type: "Análisis", desc: "Microsoft Clarity: registra clicks y desplazamiento." },
    { match: /mixpanel\.com|segment\.com|amplitude\.com/i,
      type: "Analítica", desc: "Rastrea eventos y comportamiento del usuario." },
    // Publicidad
    { match: /doubleclick\.net|googlesyndication|googleadservices/i,
      type: "Publicidad", desc: "Red publicitaria de Google." },
    { match: /facebook\.net|fbcdn|connect\.facebook/i,
      type: "Publicidad/Social", desc: "Pixel de Meta para anuncios y redes sociales." },
    { match: /tiktok\.com|tiktokcdn/i,
      type: "Publicidad", desc: "TikTok Pixel: rastreo publicitario." },
    { match: /twitter\.com|x\.com|t\.co|twimg\.com/i,
      type: "Social/Pub", desc: "Servicios de Twitter/X." },
    { match: /linkedin\.com|licdn\.com/i,
      type: "Social/Pub", desc: "LinkedIn Insight Tag." },
    { match: /pinterest\.com/i, type: "Publicidad", desc: "Pinterest Tag." },
    { match: /criteo\.com|adroll/i, type: "Publicidad", desc: "Red de retargeting publicitario." },
    // Consent / cookie banners
    { match: /cookielaw\.org|onetrust|cookiebot/i,
      type: "Consentimiento", desc: "Gestor del banner de cookies." },
    // CDNs / Infraestructura
    { match: /cloudflare\.com|cloudflareinsights/i,
      type: "Infraestructura", desc: "Cloudflare: red de entrega y seguridad." },
    { match: /jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare/i,
      type: "CDN", desc: "Servidor de librerías JavaScript." },
    { match: /akamai|fastly|cloudfront\.net/i,
      type: "CDN", desc: "Red de distribución de contenido." },
    // Personalización / e-commerce
    { match: /dynamicyield/i, type: "Personalización",
      desc: "Personalización de contenido y recomendaciones." },
    { match: /algolia/i, type: "Búsqueda", desc: "Motor de búsqueda interno." },
    { match: /shopify|bigcommerce/i, type: "E-commerce", desc: "Plataforma de tienda en línea." },
    // Seguridad / antibots
    { match: /jscrambler\.com/i, type: "Seguridad",
      desc: "Protección anti-bots y ofuscación de código." },
    { match: /recaptcha|hcaptcha/i, type: "Seguridad",
      desc: "Verifica que no eres un bot." },
    { match: /nagich\.com/i, type: "Accesibilidad",
      desc: "Servicio de accesibilidad para usuarios con discapacidad." },
    // Soporte / chat
    { match: /intercom\.io|zendesk\.com|tawk\.to|drift\.com/i,
      type: "Chat/Soporte", desc: "Sistema de chat con atención al cliente." },
    // Vídeo
    { match: /youtube\.com|ytimg\.com/i, type: "Vídeo", desc: "Reproductor o vídeos de YouTube." },
    { match: /vimeo\.com/i, type: "Vídeo", desc: "Reproductor de Vimeo." },
    // Pagos
    { match: /stripe\.com|paypal\.com|mercadopago/i,
      type: "Pagos", desc: "Procesamiento de pagos." },
    // Mapas
    { match: /maps\.google|mapbox/i, type: "Mapas", desc: "Servicio de mapas." },
    // Fuentes
    { match: /fonts\.googleapis|fonts\.gstatic|typekit/i,
      type: "Fuentes", desc: "Tipografías web." },
  ];

  function describeScript(domain) {
    for (const p of SCRIPT_PATTERNS) {
      if (p.match.test(domain)) return { type: p.type, desc: p.desc };
    }
    return { type: "Tercero", desc: "Servicio externo no clasificado." };
  }


  // ---------------- ANÁLISIS DE LA PÁGINA --------------------------
  function analyzeCurrentPage() {
    const url = window.location.href;
    const hostname = window.location.hostname;
    const isHTTPS = window.location.protocol === "https:";

    // Buscar enlaces a T&C / Privacy
    const privacyLinks = findPolicyLinks();

    // Detectar permisos potenciales (qué APIs usa o pide la página)
    const requestedPermissions = detectRequestedPermissions();

    // Cookies visibles desde JS (las httpOnly NO; esas las pide el background)
    const documentCookies = parseDocumentCookies();

    return {
      url,
      hostname,
      isHTTPS,
      privacyLinks,
      requestedPermissions,
      documentCookies,
      timestamp: Date.now()
    };
  }

  function parseDocumentCookies() {
    if (!document.cookie) return [];
    return document.cookie.split(";").map(c => {
      const [name, ...rest] = c.trim().split("=");
      return { name: name || "(sin nombre)", value: rest.join("=") };
    });
  }

  // Heurística: buscar links cuyo texto/href contenga palabras de privacidad
  function findPolicyLinks() {
    const keywords = [
      "privacy", "privacidad", "terms", "términos", "terminos",
      "tos", "legal", "cookie", "aviso", "policy", "política", "politica",
      "data protection", "protección de datos", "proteccion de datos"
    ];
    const links = Array.from(document.querySelectorAll("a[href]"));
    const found = [];
    const seen = new Set();

    for (const a of links) {
      const text = (a.textContent || "").toLowerCase().trim();
      const href = a.href || "";
      if (!href || href.startsWith("javascript:")) continue;

      const matchesText = keywords.some(k => text.includes(k));
      const matchesHref = keywords.some(k => href.toLowerCase().includes(k));

      if (matchesText || matchesHref) {
        if (!seen.has(href)) {
          seen.add(href);
          found.push({
            text: a.textContent.trim().slice(0, 100) || "(sin texto)",
            href
          });
        }
      }
      if (found.length >= 10) break;
    }
    return found;
  }

  // Detecta qué APIs sensibles está usando o intenta usar la página.
  // ESTRATEGIA HÍBRIDA:
  //   1. Análisis estático del DOM/HTML (lo que se carga al inicio).
  //   2. Interceptación activa: redefinimos las APIs sensibles para
  //      detectar cuándo el sitio realmente las llama, aunque el código
  //      esté en scripts externos no visibles en outerHTML.
  //
  // La interceptación se inyecta en el contexto de la página (no del
  // content script) para poder ver las llamadas que hace el sitio real.
  function detectRequestedPermissions() {
    const perms = {
      geolocation: false,
      camera: false,
      microphone: false,
      notifications: false,
      clipboard: false,
      autoplay: false,
      thirdPartyScripts: 0,
      trackingPixels: 0,
      forms: 0,
      passwordFields: 0
    };

    // ---- ANÁLISIS ESTÁTICO (rápido, lo que está en el HTML) ----
    const allScripts = document.documentElement.outerHTML;

    // Geolocalización
    if (/navigator\.geolocation|geolocation\.getCurrentPosition|geolocation\.watchPosition/i.test(allScripts)) {
      perms.geolocation = true;
    }

    // Cámara/Micrófono - patrones MUY amplios para capturar cualquier llamada
    // a getUserMedia, enumerateDevices, MediaRecorder, etc.
    const cameraPatterns = /getUserMedia|mediaDevices|enumerateDevices|MediaStreamTrack|webcam|RTCPeerConnection|video[\s]*:[\s]*(true|\{)|"video"[\s]*:|'video'[\s]*:/i;
    const micPatterns = /getUserMedia|mediaDevices|enumerateDevices|AudioContext|webkitAudioContext|MediaRecorder|audio[\s]*:[\s]*(true|\{)|"audio"[\s]*:|'audio'[\s]*:/i;

    if (cameraPatterns.test(allScripts)) perms.camera = true;
    if (micPatterns.test(allScripts)) perms.microphone = true;

    // Indicadores adicionales de cámara: elementos <video> visibles en página de stream
    if (document.querySelector("video[autoplay][playsinline], video.webcam, video#webcam, video[id*='webcam' i], video[id*='camera' i]")) {
      perms.camera = true;
    }

    // Indicadores adicionales: nombre del archivo o título
    const hostAndTitle = (window.location.hostname + " " + document.title).toLowerCase();
    if (/webcam|camera|cámara|videochat|video-chat|videocall/.test(hostAndTitle)) {
      perms.camera = true;
    }
    if (/microphone|micrófono|microfono|audio-test|audiotest/.test(hostAndTitle)) {
      perms.microphone = true;
    }

    // Notificaciones
    if (/Notification\.requestPermission|navigator\.permissions.*notifications|new\s+Notification|serviceWorker.*pushManager/i.test(allScripts)) {
      perms.notifications = true;
    }

    // Portapapeles
    if (/navigator\.clipboard|document\.execCommand\(['"]copy['"]|document\.execCommand\(['"]paste['"]|ClipboardItem/i.test(allScripts)) {
      perms.clipboard = true;
    }

    // Autoplay - detección en elementos visibles
    if (document.querySelector("video[autoplay], audio[autoplay]")) {
      perms.autoplay = true;
    }

    // ---- INTERCEPTACIÓN ACTIVA (consulta resultados que ya se hayan registrado) ----
    // El script de interceptación (inyectado abajo) deja una marca en window.__pgDetected
    try {
      const detected = window.__pgDetected;
      if (detected) {
        if (detected.camera) perms.camera = true;
        if (detected.microphone) perms.microphone = true;
        if (detected.geolocation) perms.geolocation = true;
        if (detected.notifications) perms.notifications = true;
        if (detected.clipboard) perms.clipboard = true;
      }
    } catch {}

    // ---- SCRIPTS DE TERCEROS ----
    const currentHost = window.location.hostname;
    const scripts = document.querySelectorAll("script[src]");
    const thirdPartyDomains = new Set();
    scripts.forEach(s => {
      try {
        const sHost = new URL(s.src).hostname;
        if (sHost && sHost !== currentHost && !sHost.endsWith("." + currentHost)) {
          thirdPartyDomains.add(sHost);
        }
      } catch {}
    });
    perms.thirdPartyScripts = thirdPartyDomains.size;
    perms.thirdPartyDomainsList = Array.from(thirdPartyDomains).slice(0, 15);

    // ---- PIXELES DE TRACKING ----
    const imgs = document.querySelectorAll("img");
    imgs.forEach(img => {
      if ((img.width === 1 && img.height === 1) ||
          /pixel|track|beacon/i.test(img.src)) {
        perms.trackingPixels++;
      }
    });

    perms.forms = document.querySelectorAll("form").length;
    perms.passwordFields = document.querySelectorAll('input[type="password"]').length;

    return perms;
  }

  // ---------------- INTERCEPTACIÓN DE APIs SENSIBLES -------------
  // Inyecta un script en el contexto de la página (no del content script)
  // que redefine las APIs sensibles para detectar cuándo el sitio las usa.
  // Esto es más confiable que el análisis estático porque captura el uso
  // real de las APIs aunque el código esté ofuscado o en scripts externos.
  function injectPermissionInterceptor() {
    const script = document.createElement("script");
    script.textContent = `
      (function() {
        if (window.__pgInterceptorLoaded) return;
        window.__pgInterceptorLoaded = true;
        window.__pgDetected = {
          camera: false, microphone: false, geolocation: false,
          notifications: false, clipboard: false
        };

        // Interceptar getUserMedia (cámara/micrófono)
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
          navigator.mediaDevices.getUserMedia = function(constraints) {
            try {
              if (constraints) {
                if (constraints.video) window.__pgDetected.camera = true;
                if (constraints.audio) window.__pgDetected.microphone = true;
              }
            } catch {}
            return orig(constraints);
          };
        }

        // Interceptar enumerateDevices (también suele preceder a una solicitud)
        if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
          const orig = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices);
          navigator.mediaDevices.enumerateDevices = function() {
            // No marcamos automáticamente porque enumerar no implica usar
            return orig();
          };
        }

        // Interceptar geolocalización
        if (navigator.geolocation) {
          const origGet = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
          navigator.geolocation.getCurrentPosition = function(...args) {
            window.__pgDetected.geolocation = true;
            return origGet(...args);
          };
          const origWatch = navigator.geolocation.watchPosition.bind(navigator.geolocation);
          navigator.geolocation.watchPosition = function(...args) {
            window.__pgDetected.geolocation = true;
            return origWatch(...args);
          };
        }

        // Interceptar Notification.requestPermission
        if (window.Notification && Notification.requestPermission) {
          const orig = Notification.requestPermission.bind(Notification);
          Notification.requestPermission = function(...args) {
            window.__pgDetected.notifications = true;
            return orig(...args);
          };
        }

        // Interceptar clipboard
        if (navigator.clipboard) {
          ['readText', 'writeText', 'read', 'write'].forEach(method => {
            if (navigator.clipboard[method]) {
              const orig = navigator.clipboard[method].bind(navigator.clipboard);
              navigator.clipboard[method] = function(...args) {
                window.__pgDetected.clipboard = true;
                return orig(...args);
              };
            }
          });
        }
      })();
    `;
    (document.head || document.documentElement).appendChild(script);
    script.remove(); // El código ya quedó ejecutado en el contexto de la página
  }

  // ---------------- EXTRACCIÓN DE TEXTO DE POLÍTICAS --------------
  // Si encontramos links a T&C/Privacy, intentamos descargar y extraer
  // su texto vía fetch (mismo origen o CORS-friendly).
  async function fetchPolicyText(url) {
    try {
      const res = await fetch(url, { credentials: "omit" });
      if (!res.ok) return null;
      const html = await res.text();
      // Parsear y extraer texto principal
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");
      // Quitar scripts/styles
      doc.querySelectorAll("script, style, nav, header, footer").forEach(el => el.remove());
      const text = (doc.body?.innerText || doc.body?.textContent || "")
        .replace(/\s+/g, " ")
        .trim();
      return text;
    } catch (e) {
      return null;
    }
  }

  // ---------------- ANÁLISIS LOCAL POR KEYWORDS (FALLBACK) --------
  // Se usa cuando no hay API key configurada.
  async function localKeywordAnalysis(text) {
    if (!text) return null;
    const lower = text.toLowerCase();

    const rules = [
      { keys: ["renunci", "waive", "waiver", "you waive", "abandona el derecho"],
        severity: "alto",
        title: "Renuncia de derechos",
        description: "El sitio podría requerir que renuncies a ciertos derechos legales." },
      { keys: ["arbitraje", "arbitration", "binding arbitration", "class action waiver",
               "renuncia a demanda colectiva"],
        severity: "alto",
        title: "Arbitraje obligatorio",
        description: "Es posible que no puedas demandar y debas resolver disputas por arbitraje." },
      { keys: ["sin previo aviso", "without notice", "at any time", "en cualquier momento",
               "modify these terms", "modificar estos términos", "we may change",
               "podemos modificar", "right to modify", "reserve the right to change"],
        severity: "medio",
        title: "Cambios sin aviso",
        description: "Pueden modificar términos o servicio sin notificarte." },
      { keys: ["terceros", "third part", "third-part", "share your", "compartir su",
               "compartir tus datos", "venta de datos", "sell your", "sell data",
               "ceder a", "transfer to", "service provider", "proveedores de servicio",
               "partner", "afiliad", "compañías afiliadas", "affiliated companies"],
        severity: "medio",
        title: "Compartir datos con terceros",
        description: "Tus datos podrían compartirse, venderse o cederse a otras empresas." },
      { keys: ["publicidad personalizada", "personalized ad", "personalised ad",
               "targeted advertising", "marketing directo", "direct marketing",
               "anuncios personalizados", "interest-based advertising",
               "publicidad basada en intereses"],
        severity: "medio",
        title: "Uso publicitario de datos",
        description: "Tus datos podrían usarse para publicidad personalizada." },
      { keys: ["indefinid", "indefinite", "perpetu", "irrevocable",
               "perpetual license", "licencia perpetua", "worldwide license",
               "licencia mundial", "royalty-free", "sin regalías",
               "retain your data", "conservar sus datos"],
        severity: "alto",
        title: "Retención o licencia indefinida",
        description: "Pueden conservar datos o usar tu contenido de forma permanente." },
      { keys: ["cookie", "tracking", "rastreo", "seguimiento", "pixel",
               "fingerprint", "huella digital", "web beacon"],
        severity: "bajo",
        title: "Uso de cookies y rastreo",
        description: "El sitio utiliza cookies o tecnologías de rastreo." },
      { keys: ["jurisdicción", "jurisdiction", "governing law", "ley aplicable",
               "tribunales de", "courts of", "exclusive jurisdiction",
               "venue shall be"],
        severity: "medio",
        title: "Jurisdicción específica",
        description: "Las disputas se resolverán en jurisdicciones que pueden no ser la tuya." },
      { keys: ["menores", "minors", "13 años", "16 años", "under 13", "under 16",
               "children's privacy", "privacidad infantil", "parental consent",
               "consentimiento parental"],
        severity: "bajo",
        title: "Restricciones de edad",
        description: "Hay condiciones específicas sobre el uso por menores de edad." },
      { keys: ["limitation of liability", "limitación de responsabilidad",
               "no liability", "exenta de responsabilidad", "as is", "tal cual",
               "without warranty", "sin garantía"],
        severity: "medio",
        title: "Exención de responsabilidad",
        description: "El sitio limita su responsabilidad ante daños o problemas." },
      { keys: ["geolocation", "geolocalización", "ubicación precisa", "precise location",
               "ubicacion precisa"],
        severity: "medio",
        title: "Recopilación de ubicación",
        description: "El sitio puede recopilar tu ubicación geográfica." },
      { keys: ["device information", "información del dispositivo",
               "device identifier", "identificador del dispositivo", "ip address",
               "dirección ip", "direccion ip", "user agent"],
        severity: "bajo",
        title: "Recopilación técnica del dispositivo",
        description: "Recopilan información técnica de tu dispositivo (IP, modelo, etc.)." },
      { keys: ["browsing history", "historial de navegación", "historial de busqueda",
               "search history", "historial de compras", "purchase history"],
        severity: "medio",
        title: "Recopilación de historial",
        description: "Guardan tu historial de navegación, búsqueda o compras." }
    ];

    const warnings = [];
    for (const rule of rules) {
      if (rule.keys.some(k => lower.includes(k))) {
        warnings.push({
          title: rule.title,
          description: rule.description,
          severity: rule.severity
        });
      }
    }

    let riskLevel = "bajo";
    if (warnings.some(w => w.severity === "alto")) riskLevel = "alto";
    else if (warnings.some(w => w.severity === "medio")) riskLevel = "medio";

    return {
      riskLevel,
      summary: warnings.length
        ? `Se detectaron ${warnings.length} posibles cláusulas relevantes (análisis local sin IA).`
        : "No se detectaron cláusulas problemáticas con el análisis local.",
      warnings,
      _localAnalysis: true
    };
  }

  // ---------------- CREACIÓN DE LA SIDEBAR ------------------------
  function createSidebar() {
    if (document.getElementById(SIDEBAR_ID)) return;

    const root = document.createElement("div");
    root.id = SIDEBAR_ID;
    root.className = "pg-sidebar"; // arranca ABIERTA por defecto
    // Icono de escudo monocromático en SVG
    const shieldSVG = `<svg class="pg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
    const closeSVG = `<svg class="pg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

    root.innerHTML = `
      <button class="pg-toggle" title="Privacy Guard">
        <span class="pg-toggle-icon">${shieldSVG}</span>
      </button>
      <div class="pg-panel">
        <header class="pg-header">
          <div class="pg-header-title">
            <span class="pg-logo">${shieldSVG}</span>
            <span>Privacy Guard</span>
          </div>
          <button class="pg-close" title="Cerrar">${closeSVG}</button>
        </header>

        <div class="pg-tabs">
          <button class="pg-tab pg-tab-active" data-tab="overview">Resumen</button>
          <button class="pg-tab" data-tab="permissions">Permisos</button>
          <button class="pg-tab" data-tab="cookies">Cookies</button>
          <button class="pg-tab" data-tab="risks">Riesgos</button>
        </div>

        <div class="pg-content">
          <section class="pg-section pg-section-active" data-section="overview">
            <div class="pg-loading">Analizando página…</div>
          </section>
          <section class="pg-section" data-section="permissions"></section>
          <section class="pg-section" data-section="cookies"></section>
          <section class="pg-section" data-section="risks">
            <div class="pg-loading">Buscando políticas de privacidad…</div>
          </section>
        </div>

        <footer class="pg-footer">
          <small>Privacy Guard no almacena tus datos.</small>
        </footer>
      </div>
    `;
    document.documentElement.appendChild(root);

    // Eventos UI
    const closeSidebar = (e) => {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      root.classList.add("pg-collapsed");
    };
    const openSidebar = (e) => {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      root.classList.remove("pg-collapsed");
    };
    const toggleSidebar = (e) => {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      root.classList.toggle("pg-collapsed");
    };

    root.querySelector(".pg-toggle").addEventListener("click", openSidebar);
    root.querySelector(".pg-close").addEventListener("click", closeSidebar);

    // Cerrar con la tecla ESC
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !root.classList.contains("pg-collapsed")) {
        closeSidebar();
      }
    });

    root.querySelectorAll(".pg-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.tab;
        root.querySelectorAll(".pg-tab").forEach(t => t.classList.remove("pg-tab-active"));
        root.querySelectorAll(".pg-section").forEach(s => s.classList.remove("pg-section-active"));
        tab.classList.add("pg-tab-active");
        root.querySelector(`.pg-section[data-section="${target}"]`).classList.add("pg-section-active");
      });
    });

    // Por defecto la sidebar arranca ABIERTA al cargar la página.
    // El usuario la cierra con la X (queda el escudito flotante para reabrirla).

    return root;
  }

  // ---------------- RENDERIZADO DE INFORMACIÓN --------------------
  function renderOverview(root, info, riskAnalysis) {
    const sec = root.querySelector('.pg-section[data-section="overview"]');
    const httpsBadge = info.isHTTPS
      ? `<span class="pg-badge pg-badge-ok">HTTPS ✓</span>`
      : `<span class="pg-badge pg-badge-danger">Sin HTTPS ⚠</span>`;

    const riskBadge = riskAnalysis
      ? `<span class="pg-badge pg-badge-${riskAnalysis.riskLevel}">Riesgo ${riskAnalysis.riskLevel.toUpperCase()}</span>`
      : `<span class="pg-badge pg-badge-neutral">Sin análisis</span>`;

    const permsCount = Object.entries(info.requestedPermissions)
      .filter(([k,v]) => typeof v === "boolean" && v).length;

    sec.innerHTML = `
      <div class="pg-overview">
        <div class="pg-site-name">${escapeHTML(info.hostname)}</div>
        <div class="pg-badges">${httpsBadge} ${riskBadge}</div>

        <div class="pg-stats">
          <div class="pg-stat">
            <div class="pg-stat-num">${permsCount}</div>
            <div class="pg-stat-label">Permisos detectados</div>
          </div>
          <div class="pg-stat">
            <div class="pg-stat-num">${info.requestedPermissions.thirdPartyScripts}</div>
            <div class="pg-stat-label">Scripts de terceros</div>
          </div>
          <div class="pg-stat">
            <div class="pg-stat-num">${info.requestedPermissions.trackingPixels}</div>
            <div class="pg-stat-label">Posibles pixeles de rastreo</div>
          </div>
          <div class="pg-stat">
            <div class="pg-stat-num">${info.documentCookies.length}</div>
            <div class="pg-stat-label">Cookies visibles</div>
          </div>
        </div>

        ${riskAnalysis ? `
          <div class="pg-summary-box pg-summary-${riskAnalysis.riskLevel}">
            <strong>Resumen:</strong> ${escapeHTML(riskAnalysis.summary)}
            ${riskAnalysis._localAnalysis ? '<br><em>Análisis local (sin IA)</em>' : ''}
          </div>
        ` : ''}

        ${info.privacyLinks.length ? `
          <div class="pg-links">
            <strong>Documentos legales encontrados:</strong>
            <ul>
              ${info.privacyLinks.slice(0,5).map(l =>
                `<li><a href="${escapeAttr(l.href)}" target="_blank">${escapeHTML(l.text)}</a></li>`
              ).join("")}
            </ul>
          </div>
        ` : '<p class="pg-muted">No se encontraron enlaces a políticas de privacidad.</p>'}
      </div>
    `;
  }

  function renderPermissions(root, info) {
    const sec = root.querySelector('.pg-section[data-section="permissions"]');
    const p = info.requestedPermissions;
    // Iconos SVG monocromáticos para cada permiso
    const ICONS = {
      pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
      cam: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
      mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`,
      bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
      clip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>`,
      play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>`
    };
    const items = [
      { key: "geolocation", label: "Ubicación (GPS)", icon: ICONS.pin,
        desc: "El sitio puede pedir tu ubicación geográfica." },
      { key: "camera", label: "Cámara", icon: ICONS.cam,
        desc: "El sitio puede solicitar acceso a tu cámara." },
      { key: "microphone", label: "Micrófono", icon: ICONS.mic,
        desc: "El sitio puede solicitar acceso a tu micrófono." },
      { key: "notifications", label: "Notificaciones", icon: ICONS.bell,
        desc: "El sitio puede enviarte notificaciones push." },
      { key: "clipboard", label: "Portapapeles", icon: ICONS.clip,
        desc: "El sitio puede leer/escribir en tu portapapeles." },
      { key: "autoplay", label: "Reproducción automática", icon: ICONS.play,
        desc: "Audio o video se reproducen automáticamente." }
    ];

    sec.innerHTML = `
      <h3>Permisos detectados</h3>
      <p class="pg-muted pg-small">Detectados por análisis del código de la página.</p>
      <ul class="pg-perms">
        ${items.map(it => `
          <li class="pg-perm ${p[it.key] ? 'pg-perm-yes' : 'pg-perm-no'}">
            <span class="pg-perm-icon">${it.icon}</span>
            <div class="pg-perm-body">
              <div class="pg-perm-label">${it.label}</div>
              <div class="pg-perm-desc">${it.desc}</div>
            </div>
            <span class="pg-perm-status">${p[it.key] ? 'SÍ' : 'NO'}</span>
          </li>
        `).join("")}
      </ul>

      ${p.thirdPartyDomainsList?.length ? `
        <h3 style="margin-top:14px">Scripts de terceros (${p.thirdPartyScripts})</h3>
        <p class="pg-muted pg-small">Servicios externos que la página carga.</p>
        <ul class="pg-scripts">
          ${p.thirdPartyDomainsList.map(d => {
            const info = describeScript(d);
            return `
              <li class="pg-script">
                <div class="pg-script-head">
                  <span class="pg-script-domain">${escapeHTML(d)}</span>
                  <span class="pg-script-tag">${escapeHTML(info.type)}</span>
                </div>
                <div class="pg-script-desc">${escapeHTML(info.desc)}</div>
              </li>
            `;
          }).join("")}
        </ul>
      ` : ''}

      <div class="pg-info-row">
        <span>Formularios en la página:</span> <strong>${p.forms}</strong>
      </div>
      <div class="pg-info-row">
        <span>Campos de contraseña:</span> <strong>${p.passwordFields}</strong>
      </div>
    `;
  }

  function renderCookies(root, info, browserCookies) {
    const sec = root.querySelector('.pg-section[data-section="cookies"]');
    const all = browserCookies && browserCookies.length ? browserCookies : info.documentCookies;

    if (!all.length) {
      sec.innerHTML = `<p class="pg-muted">No se detectaron cookies en este sitio.</p>`;
      return;
    }

    sec.innerHTML = `
      <h3>Cookies (${all.length})</h3>
      <p class="pg-muted pg-small">${browserCookies?.length ? 'Incluye cookies httpOnly.' : 'Sólo cookies accesibles desde JavaScript.'}</p>
      <ul class="pg-cookies">
        ${all.slice(0, 50).map(c => {
          const desc = describeCookie(c.name);
          return `
            <li>
              <div class="pg-cookie-head">
                <strong>${escapeHTML(c.name)}</strong>
                ${c.domain ? `<span class="pg-tag">${escapeHTML(c.domain)}</span>` : ''}
                ${c.secure ? `<span class="pg-tag pg-tag-ok">secure</span>` : ''}
                ${c.httpOnly ? `<span class="pg-tag pg-tag-ok">httpOnly</span>` : ''}
                ${c.session ? `<span class="pg-tag">session</span>` : ''}
              </div>
              ${desc ? `<div class="pg-cookie-desc">${escapeHTML(desc)}</div>` : ''}
            </li>
          `;
        }).join("")}
      </ul>
      ${all.length > 50 ? `<p class="pg-muted pg-small">Mostrando 50 de ${all.length}.</p>` : ''}
    `;
  }

  function renderRisks(root, riskAnalysis) {
    const sec = root.querySelector('.pg-section[data-section="risks"]');

    if (!riskAnalysis) {
      sec.innerHTML = `
        <p class="pg-muted">No se pudo analizar las políticas de privacidad.</p>
        <p class="pg-small">Posibles razones: el sitio no tiene enlaces a T&C, no se pudo acceder al texto, o la API de IA no está configurada.</p>
        <p class="pg-small">Configura una API key en las <a href="#" class="pg-open-options">opciones de la extensión</a> para análisis con IA.</p>
      `;
      sec.querySelector(".pg-open-options")?.addEventListener("click", e => {
        e.preventDefault();
        chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
        // Como fallback abrimos directamente:
        chrome.runtime.getURL && window.open(chrome.runtime.getURL("options.html"));
      });
      return;
    }

    const warnings = riskAnalysis.warnings || [];
    sec.innerHTML = `
      <div class="pg-risk-header pg-risk-${riskAnalysis.riskLevel}">
        <span class="pg-risk-level">Nivel: ${riskAnalysis.riskLevel.toUpperCase()}</span>
      </div>
      <p>${escapeHTML(riskAnalysis.summary)}</p>
      ${riskAnalysis._localAnalysis ? '<p class="pg-muted pg-small"><em>⚠ Análisis local sin IA. Configura una API key para mayor precisión.</em></p>' : ''}

      ${warnings.length ? `
        <h3>Cláusulas detectadas</h3>
        <ul class="pg-warnings">
          ${warnings.map(w => `
            <li class="pg-warning pg-warning-${w.severity}">
              <div class="pg-warning-title">
                <span class="pg-sev-dot pg-sev-${w.severity}"></span>
                ${escapeHTML(w.title)}
              </div>
              <div class="pg-warning-desc">${escapeHTML(w.description)}</div>
            </li>
          `).join("")}
        </ul>
      ` : '<p class="pg-muted">No se detectaron cláusulas problemáticas.</p>'}
    `;
  }

  // ---------------- HELPERS DE ESCAPADO ---------------------------
  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    }[c]));
  }
  function escapeAttr(s) { return escapeHTML(s); }

  // ---------------- FLUJO PRINCIPAL --------------------------------
  async function main() {
    const root = createSidebar();
    if (!root) return;

    // 1. Análisis síncrono de la página
    const info = analyzeCurrentPage();

    // 2. Pedir cookies "completas" al background (incluye httpOnly)
    let browserCookies = [];
    try {
      const resp = await chrome.runtime.sendMessage({
        type: "GET_COOKIES",
        url: info.url
      });
      if (resp?.ok) browserCookies = resp.cookies;
    } catch {}

    // 3. Renderizar lo que ya tenemos
    renderOverview(root, info, null);
    renderPermissions(root, info);
    renderCookies(root, info, browserCookies);

    // 3.5. Re-analizar permisos después de un breve delay porque algunos
    // sitios cargan sus scripts de manera diferida y llaman a las APIs
    // sensibles (cámara, micrófono, etc.) varios segundos después de
    // cargar el DOM. Hacemos hasta 3 re-análisis en intervalos crecientes.
    const reanalyze = (delay, attemptsLeft) => {
      setTimeout(() => {
        const newInfo = analyzeCurrentPage();
        // Mezclar con la info anterior conservando los "true" detectados antes
        for (const k of ["camera", "microphone", "geolocation", "notifications", "clipboard", "autoplay"]) {
          newInfo.requestedPermissions[k] =
            info.requestedPermissions[k] || newInfo.requestedPermissions[k];
        }
        info.requestedPermissions = newInfo.requestedPermissions;
        renderPermissions(root, info);
        renderOverview(root, info, window.__privacyGuardData?.riskAnalysis || null);
        if (attemptsLeft > 1) reanalyze(delay * 2, attemptsLeft - 1);
      }, delay);
    };
    reanalyze(1500, 3); // re-análisis a 1.5s, 3s, y 6s

    // 4. Buscar texto de T&C / Privacy y analizar (esto puede tardar)
    let riskAnalysis = null;
    if (info.privacyLinks.length) {
      // Ordenar: primero "privacy", luego "terms", luego el resto
      const scoreLink = (l) => {
        const t = (l.text + " " + l.href).toLowerCase();
        if (/priv/.test(t)) return 0;
        if (/terms?|tos|legal|condiciones/.test(t)) return 1;
        if (/cookie/.test(t)) return 2;
        return 3;
      };
      const sorted = [...info.privacyLinks].sort((a, b) => scoreLink(a) - scoreLink(b));

      // Descargar hasta 4 documentos legales y concatenar lo que se obtenga
      const collected = [];
      for (const link of sorted.slice(0, 4)) {
        const txt = await fetchPolicyText(link.href);
        if (txt && txt.length > 200) {
          collected.push(txt);
        }
        // Cortar temprano si ya tenemos suficiente texto
        if (collected.join(" ").length > 8000) break;
      }
      const combinedText = collected.join("\n\n");

      if (combinedText.length > 200) {
        // Pedir análisis a la IA via background
        try {
          const resp = await chrome.runtime.sendMessage({
            type: "ANALYZE_TERMS",
            text: combinedText
          });
          if (resp?.ok && resp.data) {
            riskAnalysis = resp.data;
          } else {
            // Fallback local
            riskAnalysis = await localKeywordAnalysis(combinedText);
          }
        } catch (e) {
          riskAnalysis = await localKeywordAnalysis(combinedText);
        }
      }
    }

    // 5. Re-render con info de riesgos
    renderOverview(root, info, riskAnalysis);
    renderRisks(root, riskAnalysis);

    // Guardar en window para que el popup pueda leer
    window.__privacyGuardData = { info, browserCookies, riskAnalysis };
  }

  // ---------------- LISTENER PARA POPUP/BACKGROUND -----------------
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "TOGGLE_SIDEBAR") {
      const root = document.getElementById(SIDEBAR_ID);
      if (root) root.classList.toggle("pg-collapsed");
      sendResponse({ ok: true });
    }
    else if (msg.type === "GET_PAGE_DATA") {
      sendResponse({ ok: true, data: window.__privacyGuardData || null });
    }
    return true;
  });

  // Inyectar el interceptor INMEDIATAMENTE (antes de DOMContentLoaded)
  // para que las llamadas a APIs sensibles puedan ser capturadas desde
  // el primer momento.
  try { injectPermissionInterceptor(); } catch {}

  // Arrancar el flujo principal cuando el DOM esté listo
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", main);
  } else {
    main();
  }
})();
