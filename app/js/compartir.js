/* Hoja de compartir (mejora 922): enseña tal cual lo que se va a enviar y deja elegir por dónde. Cada opción pulsa el botón que ya
   existe al final del informe (WhatsApp, correo, copiar, enlace de solo lectura y QR). Nada sale del dispositivo hasta elegir. */
import { textos, esc } from "./ventana.js?v=202612221305";
const TXT = {
  es: { previa: "Esto es lo que se envía", nota: "Revíselo antes: lleva su lista de medicación." },
  en: { previa: "This is what will be sent", nota: "Check it first: it includes your medication list." },
  ca: { previa: "Això és el que s'envia", nota: "Reviseu-ho abans: porta la vostra llista de medicació." },
  gl: { previa: "Isto é o que se envía", nota: "Reviseo antes: leva a súa lista de medicación." },
  eu: { previa: "Hau da bidaliko dena", nota: "Begiratu aurretik: zure botiken zerrenda darama." },
};
const tx = textos(TXT);
const VIAS = ["btn-whatsapp", "btn-email", "btn-copiar", "btn-ver-enlace", "btn-qr"];
let d = null;
/** a: { t, texto } — texto: el mismo mensaje que envía «Compartir por WhatsApp». */
export function abrir({ t, texto }) {
  if (!d) {
    d = document.createElement("dialog"); d.className = "hoja"; d.id = "hoja-compartir"; d.setAttribute("aria-labelledby", "hoja-compartir-t"); document.body.append(d);
    d.addEventListener("click", (e) => { const b = e.target.closest("[data-via]"); if (b) { d.close(); document.getElementById(b.dataset.via)?.click(); } else if (e.target === d || e.target.closest("[data-vn-cerrar]")) d.close(); });
  }
  const html = esc(texto).replace(/\*([^*\n]+)\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
  const vias = VIAS.map((id) => document.getElementById(id)).filter((b) => b && !b.hidden);
  d.innerHTML = `<div class="hoja-cab"><p id="hoja-compartir-t">${t("ver.compartir")}</p><button type="button" class="btn-sec sm" data-vn-cerrar>${t("ficha.cerrar")}</button></div>
    <div class="hoja-cuerpo"><p class="co-t">${tx("previa")}</p><div class="co-previa" tabindex="0">${html}</div><p class="co-nota">${tx("nota")}</p>
    <div class="co-vias">${vias.map((b) => `<button type="button" data-via="${b.id}">${b.querySelector("svg")?.outerHTML || ""}<span>${b.textContent.trim()}</span></button>`).join("")}</div></div>`;
  d.showModal();
}
