/* Pantalla de «sesión completada» (mejora 946): tres cifras grandes, la medalla y una imagen para compartir. La imagen se dibuja en
   el dispositivo y no lleva medicación, enfermedades ni fechas: solo minutos, ejercicios y esfuerzo. Se carga al terminar una sesión. */
import { t } from "./i18n.js?v=202612221534";
import { textos, entregar } from "./ventana.js?v=202612221534";
const TXT = {
  es: { hecho: "Sesión completada", min: "minutos", ejer: "ejercicios", esf: "de esfuerzo", compartir: "Compartir", bien: "Buen trabajo." },
  en: { hecho: "Session complete", min: "minutes", ejer: "exercises", esf: "effort", compartir: "Share", bien: "Well done." },
  ca: { hecho: "Sessió completada", min: "minuts", ejer: "exercicis", esf: "d'esforç", compartir: "Comparteix", bien: "Bona feina." },
  gl: { hecho: "Sesión completada", min: "minutos", ejer: "exercicios", esf: "de esforzo", compartir: "Compartir", bien: "Bo traballo." },
  eu: { hecho: "Saioa eginda", min: "minutu", ejer: "ariketa", esf: "ahalegina", compartir: "Partekatu", bien: "Lan ona." },
};
const tx = textos(TXT);
let d = null, ult = null;
const MEDALLA = `<svg viewBox="0 0 120 132" aria-hidden="true" focusable="false"><path d="M36 2h22l12 34H50zM84 2H62L50 36h20z" fill="#8f7cf5"/><circle cx="60" cy="80" r="48" fill="#f0c674"/><circle cx="60" cy="80" r="48" fill="none" stroke="#b97f1c" stroke-width="3"/><circle cx="60" cy="80" r="38" fill="#fbe3a8" stroke="#fff3cf" stroke-width="3"/><path class="tic" d="M42 81l13 13 24-27" fill="none" stroke="#7a5410" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" pathLength="100"/></svg>`;
/** Imagen de 1080 × 1350 con las tres cifras. */
async function imagen(o) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const g = c.getContext("2d");
  const f = g.createLinearGradient(0, 0, 1080, 1350); f.addColorStop(0, "#4a2fc4"); f.addColorStop(.55, "#1b0f4d"); f.addColorStop(1, "#140b3a"); g.fillStyle = f; g.fillRect(0, 0, 1080, 1350);
  const b = new Image(); b.src = "data:image/svg+xml;utf8," + encodeURIComponent(MEDALLA.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="396" ')); await b.decode().catch(() => {}); try { g.drawImage(b, 360, 110, 360, 396); } catch { /* sin medalla */ }
  const F = getComputedStyle(document.body).fontFamily; g.textAlign = "center"; g.fillStyle = "#fff"; g.font = `800 76px ${F}`; g.fillText(tx("hecho"), 540, 640); g.fillStyle = "#cfc8ff"; g.font = `600 42px ${F}`; g.fillText(o.titulo, 540, 706);
  const cifras = [[o.min, tx("min")], ...(o.hechos ? [[`${o.hechos}`, tx("ejer")]] : []), [`${o.rpe}/10`, tx("esf")]];
  cifras.forEach(([n, l], i) => { const x = 540 + (i - (cifras.length - 1) / 2) * 330; g.fillStyle = "#fff"; g.font = `800 124px ${F}`; g.fillText(n, x, 930, 310); g.fillStyle = "#cfc8ff"; g.font = `600 38px ${F}`; g.fillText(l, x, 992, 310); });
  g.fillStyle = "#fff"; g.font = `800 46px ${F}`; g.fillText("Pauta Activa", 540, 1210); g.fillStyle = "#a49cff"; g.font = `500 32px ${F}`; g.fillText("medicacionyejercicio.fuerzabasadaenevidencia.com", 540, 1262, 980);
  return new Promise((r) => c.toBlob(r, "image/png"));
}
/** o: { titulo, min, rpe, hechos, total, cerrar } */
export function abrir(o) {
  ult = o;
  if (!d) {
    d = document.createElement("dialog"); d.id = "sesion-hecha"; d.className = "hecha"; d.setAttribute("aria-labelledby", "he-t"); document.body.append(d);
    d.addEventListener("click", async (e) => { if (e.target.closest("[data-vn-cerrar]")) d.close(); else if (e.target.closest("[data-comp]")) await entregar(await imagen(ult), "sesion.png", { titulo: t("meta.titulo"), texto: `${tx("hecho")}: ${ult.titulo}, ${ult.min} min` }); });
  }
  d.innerHTML = `<div class="he-cu">${MEDALLA}<h2 id="he-t">${tx("hecho")}</h2><p>${o.titulo}. ${tx("bien")}</p>
    <dl class="he-cifras"><div><dd>${o.min}</dd><dt>${tx("min")}</dt></div>${o.hechos ? `<div><dd>${o.hechos}<small>/${o.total}</small></dd><dt>${tx("ejer")}</dt></div>` : ""}<div><dd>${o.rpe}<small>/10</small></dd><dt>${tx("esf")}</dt></div></dl></div>
    <div class="he-pie"><button type="button" class="btn" data-vn-cerrar>${o.cerrar}</button><button type="button" class="btn-sec" data-comp>${tx("compartir")}</button></div>`;
  d.showModal(); document.dispatchEvent(new CustomEvent("pa-chispas", { detail: d.querySelector("svg") }));
}
