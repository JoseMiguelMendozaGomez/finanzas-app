// Preferencia "ocultar montos": compartida por el layout (servidor) y el botón (navegador).
export const HIDE_MONEY_KEY = "inverza-hide-money";

/** Corre antes de pintar: aplica la preferencia sin que se vean los montos un instante. */
export const HIDE_MONEY_SCRIPT = `try{if(localStorage.getItem("${HIDE_MONEY_KEY}")==="1")document.documentElement.classList.add("hide-money")}catch(e){}`;
