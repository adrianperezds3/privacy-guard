# 🛡️ Privacy Guard

Extensión de navegador que analiza automáticamente la privacidad de los sitios web que visitas:
permisos solicitados (cámara, micrófono, ubicación...), cookies, scripts de terceros, y
cláusulas peligrosas en los términos y condiciones / políticas de privacidad.

Proyecto de investigación aplicada — Taller de Investigación II, Ing. Sistemas Computacionales.

![Privacy Guard analizando una tienda en línea de prueba](docs/captura.webp)

## Instalación

1. Descarga este repositorio (**Code → Download ZIP**) y descomprímelo.
2. En Chrome abre `chrome://extensions` y activa el **Modo de desarrollador**.
3. Da clic en **Cargar descomprimida** y elige la carpeta del proyecto.
4. Abre cualquier sitio: el panel aparece a la derecha; también puedes abrirlo desde el ícono de la extensión.

---

## ✨ Funcionalidades

- 🔒 **Verificación HTTPS** del sitio activo.
- 📋 **Detección de permisos** que el sitio puede solicitar: ubicación, cámara, micrófono,
  notificaciones, portapapeles, autoplay.
- 🌐 **Detección de scripts de terceros** y posibles pixeles de rastreo.
- 🍪 **Inventario de cookies** (incluye `httpOnly`, `secure`, dominio, sesión).
- 📄 **Búsqueda automática** de enlaces a Términos y Condiciones / Política de Privacidad.
- 🤖 **Análisis con IA** del contenido legal (Claude o GPT-4o-mini) que identifica cláusulas
  peligrosas como:
  - Renuncia al derecho de demandar / arbitraje obligatorio
  - Cambios de términos sin previo aviso
  - Cesión / venta de datos a terceros
  - Uso publicitario de información
  - Retención indefinida de datos
  - Jurisdicciones extranjeras
  - Licencias perpetuas sobre tu contenido
- ⚠️ **Análisis local de respaldo** (por palabras clave) cuando no hay API key.
- 🪟 **Doble interfaz**:
  - **Sidebar lateral** flotante e inyectada en cada página, con pestañas (Resumen / Permisos / Cookies / Riesgos).
  - **Popup** al hacer click en el ícono de la extensión, con un resumen rápido.
- 🔐 **No almacena ni transmite datos personales**. La API key se guarda localmente en
  `chrome.storage.sync` y solo se envía al proveedor de IA elegido.

---

## 🧰 Stack técnico

| Capa | Tecnología |
|------|-----------|
| Manifest | Manifest V3 (Chrome Extensions API) |
| UI | HTML5 + CSS3 (vanilla) |
| Lógica | JavaScript ES6+ (módulos, async/await) |
| IA | Anthropic Claude o OpenAI (vía REST) |
| Compatibilidad | Chrome, Edge, Brave, Opera (cualquier navegador Chromium) |

No se usa Python, base de datos ni servidor — todo corre localmente en el navegador.

---

## 📦 Estructura del proyecto

```
extension/
├── manifest.json         # Declaración Manifest V3
├── background.js         # Service worker: API IA, cookies, mensajes
├── content.js            # Inyectado en cada página: análisis + sidebar
├── sidebar.css           # Estilos de la sidebar (con prefijo pg-)
├── popup.html            # Popup del ícono
├── popup.css
├── popup.js
├── options.html          # Página de configuración (API key)
├── options.js
└── icons/                # 16, 32, 48, 128 px
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

---

## 🚀 Instalación (modo desarrollador)

1. Abre Chrome (o Edge/Brave) y ve a `chrome://extensions/`.
2. Activa el **Modo desarrollador** (esquina superior derecha).
3. Click en **"Cargar extensión sin empaquetar"** / *"Load unpacked"*.
4. Selecciona la carpeta `extension/` completa.
5. Listo. Verás el ícono 🛡️ en la barra de extensiones.

---

## ⚙️ Configuración

1. Click derecho en el ícono → **Opciones**, o entra desde el botón ⚙️ del popup.
2. Marca **"Activar análisis con IA"**.
3. Elige el proveedor:
   - **Claude** (recomendado): Obtén tu key en https://console.anthropic.com/
   - **OpenAI**: Obtén tu key en https://platform.openai.com/api-keys
4. Pega tu API key y guarda.

> Si no configuras API key, la extensión sigue funcionando con análisis local
> por palabras clave (menos preciso pero gratis).

---

## 🧪 Cómo probarla

1. Visita un sitio "complicado" en cuanto a privacidad: `disneyplus.com`, `facebook.com`,
   `tiktok.com`, `amazon.com.mx`, etc.
2. Abre la sidebar con el botón flotante 🛡️ del lado derecho de la pantalla.
3. Recorre las pestañas:
   - **Resumen**: HTTPS, nivel de riesgo global, conteo de permisos/cookies/scripts.
   - **Permisos**: qué APIs sensibles aparece que usa la página.
   - **Cookies**: lista detallada con flags.
   - **Riesgos**: cláusulas peligrosas detectadas en sus T&C / Política de Privacidad.

> El análisis de T&C tarda unos segundos porque hay que descargar el documento
> legal y enviarlo a la IA. La sidebar muestra "Buscando políticas..." mientras tanto.

---

## 🔬 Alineación con la investigación

| Objetivo Específico | Componente del código |
|---|---|
| 1. Identificar tipos de datos que recopilan | `content.js` → `parseDocumentCookies()`, `getCookiesForUrl()` |
| 2. Analizar permisos, cookies, políticas | `content.js` → `detectRequestedPermissions()`, `findPolicyLinks()` |
| 3. Diseñar estructura modular | Manifest V3 + separación content/background/popup |
| 4. Desarrollar con tecnologías web | HTML5 + CSS3 + JavaScript ES6+ |
| 5. Notificaciones claras y comprensibles | Sidebar con pestañas + popup resumen + escala de severidad bajo/medio/alto |
| 6. Evaluar en distintos sitios | Funciona en `<all_urls>` (cualquier http/https) |

---

## 🧱 Limitaciones conocidas

- Algunos sitios bloquean `fetch` cross-origin a sus páginas legales (CORS). En esos casos
  la pestaña "Riesgos" mostrará que no se pudo descargar el texto.
- La detección de permisos es **heurística** (busca patrones en el HTML/JS). Chrome no
  expone una API que diga "este sitio pidió cámara"; lo más cercano es esto.
- El análisis con IA consume tokens del proveedor (≈ $0.001 a $0.01 USD por página).

---

## 🔐 Privacidad de la propia extensión

- **No** envía datos del usuario a ningún servidor propio (no hay servidor).
- **No** almacena historial de navegación.
- **Solo** envía el texto de los T&C del sitio público al proveedor de IA que el usuario
  configuró, y solo cuando hay API key activa.
- API key vive en `chrome.storage.sync` (cifrado por Chrome).
