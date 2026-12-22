/* «Lo esencial» en modo historia (mejora 915): cada punto en una pantalla, con su nivel y una barra de avance arriba.
   No avanza sola: se pasa con el dedo, con los botones o con las flechas del teclado. El texto es el mismo del informe
   (se toma de la página); aquí no se escribe nada nuevo. Se carga al abrirlo. */
import { textos } from "./ventana.js?v=202612221305";
const TXT = {
  es: { ant: "Anterior", sig: "Siguiente", fin: "Terminar", de: "{n} de {t}" },
  en: { ant: "Previous", sig: "Next", fin: "Finish", de: "{n} of {t}" },
  ca: { ant: "Anterior", sig: "Següent", fin: "Acabar", de: "{n} de {t}" },
  gl: { ant: "Anterior", sig: "Seguinte", fin: "Rematar", de: "{n} de {t}" },
  eu: { ant: "Aurrekoa", sig: "Hurrengoa", fin: "Amaitu", de: "{n} / {t}" },
};
const tx = textos(TXT);
let d = null, puntos = [], i = 0;
function pintar(dir = 1) {
  const p = puntos[i], n = puntos.length;
  d.querySelector(".hi-barras").innerHTML = puntos.map((_, k) => `<i class="${k < i ? "ya" : k === i ? "si" : ""}"></i>`).join("");
  d.querySelector(".hi-cu").innerHTML = `<span class="hi-forma" aria-hidden="true"></span><p class="hi-n">${tx("de", { n: i + 1, t: n })}</p><h2 id="hi-t">${p.titulo}</h2><p class="hi-x">${p.texto}</p>`;
  d.dataset.nivel = p.nivel; d.style.setProperty("--dx", dir > 0 ? "44px" : "-44px");
  const cu = d.querySelector(".hi-cu"); cu.classList.remove("va"); void cu.offsetWidth; cu.classList.add("va");
  d.querySelector("[data-ant]").disabled = i === 0;
  d.querySelector("[data-sig]").textContent = tx(i === n - 1 ? "fin" : "sig");
}
const ir = (dir) => { const j = i + dir; if (j >= puntos.length) return d.close(); if (j < 0) return; i = j; pintar(dir); };
/** a: { cerrar } (texto del botón, ya traducido). Lee los puntos de la tarjeta «Lo esencial». */
export function abrir({ cerrar = "Cerrar" } = {}) {
  puntos = [...document.querySelectorAll("#esencial .esencial ol > li")].map((li) => {
    const c = li.querySelector("span:last-child").cloneNode(true), b = c.querySelector("b"), titulo = b.textContent.replace(/\.$/, ""); b.remove();
    return { nivel: (li.className.match(/nivel-(\w+)/) || [])[1] || "precaucion", titulo, texto: c.innerHTML.trim() };
  });
  if (!puntos.length) return;
  if (!d) {
    d = document.createElement("dialog"); d.className = "historia"; d.id = "historia"; d.setAttribute("aria-labelledby", "hi-t");
    d.innerHTML = `<div class="hi-cab"><div class="hi-barras" aria-hidden="true"></div><button type="button" class="btn-sec sm" data-vn-cerrar></button></div><div class="hi-cu" aria-live="polite"></div><div class="hi-pie"><button type="button" class="btn-sec" data-ant></button><button type="button" class="btn" data-sig></button></div>`;
    document.body.append(d);
    d.addEventListener("click", (e) => { if (e.target.closest("[data-vn-cerrar]")) d.close(); else if (e.target.closest("[data-sig]")) ir(1); else if (e.target.closest("[data-ant]")) ir(-1); });
    d.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") ir(1); if (e.key === "ArrowLeft") ir(-1); });
    let x = null;
    d.addEventListener("pointerdown", (e) => { x = e.target.closest("button, a, abbr") ? null : e.clientX; });
    d.addEventListener("pointerup", (e) => { if (x == null) return; const v = e.clientX - x; x = null; if (Math.abs(v) > 50) ir(v < 0 ? 1 : -1); });
  }
  d.querySelector("[data-vn-cerrar]").textContent = cerrar; d.querySelector("[data-ant]").textContent = tx("ant");
  i = 0; pintar(); if (!d.open) d.showModal(); d.querySelector("[data-sig]").focus();
}
