/* Lo que comparten las ventanas nuevas (tercera tanda, v1.4): crear el diálogo con su cabecera, los textos en cinco idiomas,
   escapar texto y dibujar iconos de trazo. Las herramientas anteriores llevan esto dentro; las nuevas lo toman de aquí. */
import { idioma } from "./i18n.js?v=202612221358";

/** tx("clave", { n }) a partir de una tabla { es: {…}, en: {…}, ca, gl, eu }; lo que falte en un idioma sale en español. */
export function textos(TXT) {
  return (k, vars) => { let s = TXT[idioma()]?.[k] ?? TXT.es[k] ?? k; if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll(`{${a}}`, b); return s; };
}
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const num = (x, d = 0) => Number(x).toLocaleString(idioma(), { maximumFractionDigits: d, minimumFractionDigits: 0 });
/** Quien pide menos movimiento (o las pruebas automáticas) ve cada pantalla ya en su estado final. */
export const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("pa-quieto");
export const trazo = (d, clase = "vn-i") => `<svg class="${clase}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

/** Contenido clínico nuevo que Pelayo todavía no ha revisado: lleva esta marca hasta que lo dé por bueno. */
const BORR = { es: "Borrador pendiente de revisión clínica", en: "Draft pending clinical review", ca: "Esborrany pendent de revisió clínica", gl: "Borrador pendente de revisión clínica", eu: "Zirriborroa, berrikuspen klinikoaren zain" };
export const borrador = () => `<p class="vn-borr"><span>${BORR[idioma()] || BORR.es}</span></p>`;

const CSS = `
.vn-borr { margin: 0 0 10px; } .vn-borr span { display: inline-block; padding: 3px 10px; border: 1.5px dashed var(--precaucion); border-radius: 99px; color: var(--precaucion-ink); font-size: var(--t2); font-weight: 600; }
.vn-dlg { width: min(760px, calc(100vw - 16px)); }
.vn-intro { margin: 0 0 12px; color: var(--muted); }
.vn-i { width: 20px; height: 20px; flex: none; }
.vn-acc { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 0; }
.vn-nota { margin: 12px 0 0; font-size: var(--t2); color: var(--muted); }
.vn-caja { padding: 14px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); }
.vn-aviso { margin: 0 0 12px; padding: 10px 12px; border-left: 4px solid var(--precaucion); border-radius: var(--r-sm); background: var(--precaucion-soft); color: var(--precaucion-ink); }
.vn-aviso.rojo { border-color: var(--alerta); background: var(--alerta-soft); color: var(--alerta-ink); }
.vn-dlg h3 { margin: 18px 0 8px; font-size: var(--t4); }
.vn-dlg button:focus-visible, .vn-dlg a:focus-visible, .vn-dlg input:focus-visible, .vn-dlg select:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.vn-campo { min-height: 44px; padding: 8px 12px; border: 1.5px solid var(--line-strong); border-radius: var(--r-sm); background: var(--surface); color: var(--fg); font: inherit; }
.vn-segm { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface-2); }
.vn-segm button { min-height: 36px; padding: 6px 14px; border: 0; border-radius: 999px; background: none; color: var(--fg); font: inherit; font-weight: 600; cursor: pointer; }
.vn-segm button[aria-pressed="true"] { background: var(--accent); color: var(--surface); }
.vn-cifras { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; margin: 12px 0; }
.vn-cifras > div { padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface-2); }
.vn-cifras b { display: block; font-family: var(--mono); font-size: var(--t6); line-height: 1.1; }
.vn-cifras small { color: var(--muted); }
@media (forced-colors: active) { .vn-segm button[aria-pressed="true"] { outline: 2px solid Highlight; } }
`;
/** Pone una hoja de estilos una sola vez. */
export function estilo(id, css) { if (document.getElementById(id)) return; const st = document.createElement("style"); st.id = id; st.textContent = css; document.head.append(st); }

/** Crea la ventana (una vez por herramienta). clic(ev, boton) recibe los toques en [data-a]; alCerrar, al cerrarse. */
export function ventana({ id, css = "", clase = "", clic, alCerrar }) {
  estilo("vn-css", CSS); if (css) estilo(id + "-css", css);
  const d = document.createElement("dialog");
  d.id = id; d.className = `ficha alta vn-dlg ${clase}`.trim(); d.setAttribute("aria-labelledby", id + "-t");
  d.innerHTML = `<div class="ficha-cab"><p id="${id}-t"></p><button type="button" class="btn-sec sm" data-vn-cerrar></button></div><div class="ficha-cuerpo" id="${id}-cu"></div>`;
  document.body.append(d);
  if (typeof d.showModal !== "function") { d.showModal = () => d.setAttribute("open", ""); d.close = () => { d.removeAttribute("open"); d.dispatchEvent(new Event("close")); }; }
  d.addEventListener("click", (ev) => {
    if (ev.target === d || ev.target.closest("[data-vn-cerrar]")) { d.close(); return; }
    const b = ev.target.closest("[data-a]"); if (b && clic) clic(ev, b);
  });
  if (alCerrar) d.addEventListener("close", alCerrar);
  return { d, cu: d.querySelector(".ficha-cuerpo"), abre(titulo, cerrar) { d.querySelector(`#${id}-t`).textContent = titulo; d.querySelector("[data-vn-cerrar]").textContent = cerrar; if (!d.open) d.showModal(); } };
}
/** Hoja impresa de tamaño fijo: baja la letra de medio en medio punto hasta que todo cabe (o hasta «min»). Devuelve true si cabe. */
export function ajustarHoja(h, max, min) { for (let k = max; k >= min; k -= 0.25) { h.style.fontSize = k + "px"; if (h.scrollHeight <= h.clientHeight + 1) return true; } return false; }
/** Descarga (o comparte, si el móvil sabe) un archivo hecho aquí mismo. */
export async function entregar(blob, nombre, { titulo = "", texto = "" } = {}) {
  const f = new File([blob], nombre, { type: blob.type });
  if (navigator.canShare?.({ files: [f] }) && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ files: [f], title: titulo, text: texto }); return "compartido"; } catch (e) { if (e?.name === "AbortError") return "cancelado"; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  return "descargado";
}
