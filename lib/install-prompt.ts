// Chrome (Android y PC) avisa una sola vez, al cargar, que la app se puede instalar.
// Se guarda ese aviso aquí, antes de que React arranque, para que el botón
// "Instalar app" de /usar-como-app lo pueda usar aunque se llegue navegando.
// Va en un módulo neutro (sin "use client") porque lo importa el layout del servidor.
export const INSTALL_PROMPT_EVENT = "inverza-install-ready";
export const INSTALL_PROMPT_SCRIPT = `window.addEventListener("beforeinstallprompt",function(e){window.__inverzaInstall=e;window.dispatchEvent(new Event("${INSTALL_PROMPT_EVENT}"))});window.addEventListener("appinstalled",function(){window.__inverzaInstall=null});`;
