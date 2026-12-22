/* Pasar todo a otro móvil enseñándole la pantalla (tercera tanda, 29): los datos se comprimen, se parten en trozos y cada trozo es un
   código QR que va pasando; el otro móvil los lee con la cámara, en cualquier orden, hasta tenerlos todos. Sin internet, sin cuenta y sin
   pasar por ningún servidor. Los lectores y generadores de QR van con la aplicación (assets/qr/). */
import { textos, ventana, quieto } from "./ventana.js?v=202612221358";
import { cargarScript } from "./libs.js?v=202612221358";
import { empaquetarTodo, comprimir, recibirSync } from "./ocasional.js?v=202612221358";
import { prepara, suena } from "./sonido.js?v=202612221358";

const TXT = {
  es: { titulo: "Pasar a otro móvil", intro: "Todo lo suyo (medicación, plan, diario y medidas) pasa de una pantalla a otra. No hace falta internet ni cuenta, y no pasa por ningún servidor.", ensenar: "Este móvil tiene los datos", ensenar_x: "Enseña los códigos en la pantalla", leer: "Este móvil los recibe", leer_x: "Lee los códigos con la cámara", paso_e: "En el otro móvil abra Pauta Activa, entre en «Pasar a otro móvil» y elija «Este móvil los recibe». Ponga las dos pantallas frente a frente.", paso_l: "Apunte a la pantalla del otro móvil hasta que el círculo se complete.", trozo: "Código {i} de {n}", faltan: "Faltan {n}", completo: "Recibido", mas_lento: "Más despacio", mas_rapido: "Más deprisa", volver: "Volver", no_cam: "No se ha podido usar la cámara. Dé permiso en el navegador.", vacio: "Todavía no hay nada que pasar.", error: "No se han podido preparar los códigos.", otro: "Es un código de otra tanda: empiezo de nuevo.", aviso: "Quien lea estos códigos tendrá sus datos: enséñelos solo a su otro móvil." },
  en: { titulo: "Move to another phone", intro: "Everything of yours (medicines, plan, diary and measurements) goes from one screen to the other. No internet or account needed, and it does not go through any server.", ensenar: "This phone has the data", ensenar_x: "Shows the codes on the screen", leer: "This phone receives them", leer_x: "Reads the codes with the camera", paso_e: "On the other phone open Pauta Activa, go to “Move to another phone” and choose “This phone receives them”. Hold the two screens facing each other.", paso_l: "Point at the other phone's screen until the circle is complete.", trozo: "Code {i} of {n}", faltan: "{n} to go", completo: "Received", mas_lento: "Slower", mas_rapido: "Faster", volver: "Back", no_cam: "The camera could not be used. Allow it in the browser.", vacio: "There is nothing to move yet.", error: "The codes could not be prepared.", otro: "This code is from another set: starting again.", aviso: "Whoever reads these codes will have your data: show them only to your other phone." },
  ca: { titulo: "Passar a un altre mòbil", intro: "Tot el que és vostre (medicació, pla, diari i mesures) passa d'una pantalla a l'altra. No cal internet ni compte, i no passa per cap servidor.", ensenar: "Aquest mòbil té les dades", ensenar_x: "Mostra els codis a la pantalla", leer: "Aquest mòbil les rep", leer_x: "Llegeix els codis amb la càmera", paso_e: "A l'altre mòbil obriu Pauta Activa, entreu a «Passar a un altre mòbil» i trieu «Aquest mòbil les rep». Poseu les dues pantalles cara a cara.", paso_l: "Apunteu a la pantalla de l'altre mòbil fins que el cercle es completi.", trozo: "Codi {i} de {n}", faltan: "En falten {n}", completo: "Rebut", mas_lento: "Més a poc a poc", mas_rapido: "Més de pressa", volver: "Torna", no_cam: "No s'ha pogut fer servir la càmera. Doneu permís al navegador.", vacio: "Encara no hi ha res per passar.", error: "No s'han pogut preparar els codis.", otro: "És un codi d'una altra tanda: torno a començar.", aviso: "Qui llegeixi aquests codis tindrà les vostres dades: mostreu-los només al vostre altre mòbil." },
  gl: { titulo: "Pasar a outro móbil", intro: "Todo o seu (medicación, plan, diario e medidas) pasa dunha pantalla á outra. Non fai falta internet nin conta, e non pasa por ningún servidor.", ensenar: "Este móbil ten os datos", ensenar_x: "Ensina os códigos na pantalla", leer: "Este móbil recíbeos", leer_x: "Le os códigos coa cámara", paso_e: "No outro móbil abra Pauta Activa, entre en «Pasar a outro móbil» e escolla «Este móbil recíbeos». Poña as dúas pantallas fronte a fronte.", paso_l: "Apunte á pantalla do outro móbil ata que o círculo se complete.", trozo: "Código {i} de {n}", faltan: "Faltan {n}", completo: "Recibido", mas_lento: "Máis amodo", mas_rapido: "Máis á présa", volver: "Volver", no_cam: "Non se puido usar a cámara. Dea permiso no navegador.", vacio: "Aínda non hai nada que pasar.", error: "Non se puideron preparar os códigos.", otro: "É un código doutra quenda: comezo de novo.", aviso: "Quen lea estes códigos terá os seus datos: ensíneos só ao seu outro móbil." },
  eu: { titulo: "Beste mugikor batera pasatu", intro: "Zure guztia (medikazioa, plana, egunkaria eta neurriak) pantaila batetik bestera pasatzen da. Ez da internetik ez konturik behar, eta ez da zerbitzaritik pasatzen.", ensenar: "Mugikor honek datuak ditu", ensenar_x: "Kodeak pantailan erakusten ditu", leer: "Mugikor honek jasotzen ditu", leer_x: "Kodeak kamerarekin irakurtzen ditu", paso_e: "Beste mugikorrean ireki Pauta Activa, sartu «Beste mugikor batera pasatu» atalean eta aukeratu «Mugikor honek jasotzen ditu». Jarri bi pantailak aurrez aurre.", paso_l: "Apuntatu beste mugikorraren pantailara zirkulua osatu arte.", trozo: "{i}. kodea, {n}tik", faltan: "{n} falta dira", completo: "Jasota", mas_lento: "Motelago", mas_rapido: "Azkarrago", volver: "Itzuli", no_cam: "Ezin izan da kamera erabili. Eman baimena nabigatzailean.", vacio: "Oraindik ez dago pasatzeko ezer.", error: "Ezin izan dira kodeak prestatu.", otro: "Beste multzo bateko kodea da: berriro hasten naiz.", aviso: "Kode hauek irakurtzen dituenak zure datuak izango ditu: erakutsi zure beste mugikorrari bakarrik." },
};
export const tx = textos(TXT);
const TAM = 420; // letras por código: se lee bien a un palmo con cámaras corrientes
const huella = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
/** Parte el texto en trozos con cabecera «PA1|huella|i|n|». */
export function trocear(s, tam = TAM) { const n = Math.max(1, Math.ceil(s.length / tam)), h = huella(s); return Array.from({ length: n }, (_, i) => `PA1|${h}|${i + 1}|${n}|${s.slice(i * tam, (i + 1) * tam)}`); }
/** Va juntando trozos en cualquier orden; repetidos y ajenos no molestan. pon() devuelve { nuevo, falta, total, texto, reinicio }. */
export function juntador() {
  let h = null, n = 0, m = new Map();
  return { pon(s) {
    const x = /^PA1\|([0-9a-z]+)\|(\d+)\|(\d+)\|([\s\S]*)$/.exec(s || ""); if (!x) return null; const i = Number(x[2]), t = Number(x[3]); if (!(i >= 1 && i <= t && t < 2000)) return null;
    const reinicio = h != null && h !== x[1]; if (h !== x[1]) { h = x[1]; n = t; m = new Map(); } const nuevo = !m.has(i); m.set(i, x[4]);
    let texto = null; if (m.size === n) { texto = Array.from({ length: n }, (_, k) => m.get(k + 1)).join(""); if (huella(texto) !== h) { m = new Map(); texto = null; } }
    return { nuevo, falta: n - m.size, total: n, texto, reinicio, tengo: new Set(m.keys()) };
  } };
}
const CSS = `
.pz-op { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.pz-op button { min-height: 84px; padding: 14px; border: 1.5px solid var(--line-strong); border-radius: var(--r-md); background: var(--surface); color: var(--fg); font: inherit; font-weight: 700; text-align: left; cursor: pointer; } .pz-op small { display: block; margin-top: 4px; font-weight: 400; color: var(--muted); }
.pz-qr { width: min(100%, 420px); margin: 0 auto; padding: 14px; border-radius: var(--r-md); background: #fff; } .pz-qr svg { display: block; width: 100%; height: auto; }
.pz-ley { margin: 10px 0 0; text-align: center; font-family: var(--mono); }
.pz-cam { position: relative; width: min(100%, 420px); margin: 0 auto; aspect-ratio: 1; border-radius: var(--r-md); overflow: hidden; background: #0f0a2c; } .pz-cam video { width: 100%; height: 100%; object-fit: cover; }
.pz-anillo { position: absolute; inset: 10%; width: 80%; height: 80%; } .pz-anillo path { fill: none; stroke: #ffffff59; stroke-width: 5; } .pz-anillo path.si { stroke: #f0c674; }
`;
let V = null, A = null, T = null, vel = 260;
const cu = () => V.cu;
function para() { if (!T) return; clearInterval(T.reloj); T.viva = false; T.flujo?.getTracks().forEach((x) => x.stop()); T.bloqueo?.release?.().catch?.(() => {}); T = null; }
function menu() { para(); cu().innerHTML = `<p class="vn-intro">${tx("intro")}</p><div class="pz-op"><button type="button" data-a="ensenar">${tx("ensenar")}<small>${tx("ensenar_x")}</small></button><button type="button" data-a="leer">${tx("leer")}<small>${tx("leer_x")}</small></button></div>`; }
async function ensenar() {
  para(); const paq = empaquetarTodo(); if (!Object.keys(paq.datos).length) { A.toast(tx("vacio"), { ms: 4000 }); return; }
  let codigos; try { if (!window.qrcode) await cargarScript("assets/qr/escribir.js"); codigos = trocear(await comprimir(JSON.stringify(paq))).map((s) => { const q = window.qrcode(0, "L"); q.addData(s, "Byte"); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }); } catch { A.toast(tx("error"), { ms: 5000 }); return; }
  const yo = (T = { viva: true, i: 0 });
  cu().innerHTML = `<p class="vn-intro">${tx("paso_e")}</p><div class="pz-qr" role="img" aria-label="QR"></div><p class="pz-ley" aria-hidden="true"></p><p class="vn-aviso" style="margin-top:12px">${tx("aviso")}</p><div class="vn-acc"><button type="button" class="btn-sec" data-a="menu">${tx("volver")}</button>${codigos.length > 1 ? `<button type="button" class="btn-sec" data-a="lento">${tx("mas_lento")}</button><button type="button" class="btn-sec" data-a="rapido">${tx("mas_rapido")}</button>` : ""}</div>`;
  yo.pinta = () => { cu().querySelector(".pz-qr").innerHTML = codigos[yo.i]; cu().querySelector(".pz-ley").textContent = tx("trozo", { i: yo.i + 1, n: codigos.length }); yo.i = (yo.i + 1) % codigos.length; };
  yo.marcha = () => { clearInterval(yo.reloj); if (codigos.length > 1) yo.reloj = setInterval(yo.pinta, quieto() ? Math.max(vel, 350) : vel); }; yo.pinta(); yo.marcha();
  try { yo.bloqueo = await navigator.wakeLock?.request?.("screen"); } catch { /* sin bloqueo de pantalla */ }
}
async function leer() {
  para(); prepara(); const yo = (T = { viva: true }), J = juntador();
  cu().innerHTML = `<p class="vn-intro">${tx("paso_l")}</p><div class="pz-cam"><video playsinline muted></video><svg class="pz-anillo" viewBox="0 0 100 100" aria-hidden="true"></svg></div><p class="pz-ley" role="status">…</p><div class="vn-acc"><button type="button" class="btn-sec" data-a="menu">${tx("volver")}</button></div>`;
  try { yo.flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false }); if (!window.jsQR) await cargarScript("assets/qr/leer.js"); } catch { para(); A.toast(tx("no_cam"), { ms: 6000 }); return menu(); }
  if (T !== yo) { yo.flujo.getTracks().forEach((x) => x.stop()); return; }
  const v = cu().querySelector("video"); v.srcObject = yo.flujo; await v.play().catch(() => {}); const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
  const arco = (i, n) => { const a = (k) => (k / n) * 2 * Math.PI - Math.PI / 2, p = (x) => `${(50 + 46 * Math.cos(x)).toFixed(2)} ${(50 + 46 * Math.sin(x)).toFixed(2)}`, e = n > 60 ? 0 : 0.02; return n === 1 ? "M50 4A46 46 0 1 1 49.9 4" : `M${p(a(i) + e)}A46 46 0 0 1 ${p(a(i + 1) - e)}`; };
  yo.recibe = async (s) => {
    const r = J.pon(s); if (!r) return; if (r.reinicio) A.toast(tx("otro"), { ms: 2500 }); if (!r.nuevo) return; suena("una");
    cu().querySelector(".pz-anillo").innerHTML = Array.from({ length: r.total }, (_, i) => `<path class="${r.tengo.has(i + 1) ? "si" : ""}" d="${arco(i, r.total)}"/>`).join(""); cu().querySelector(".pz-ley").textContent = r.falta ? tx("faltan", { n: r.falta }) : tx("completo");
    if (r.texto) { suena("fin"); para(); if (!(await recibirSync(r.texto, A.oc()))) menu(); }
  };
  if (navigator.webdriver) window.__paPasar = yo.recibe; // las pruebas entregan los trozos sin cámara
  const mira = () => { if (!yo.viva) return; if (v.readyState >= 2 && v.videoWidth) { const l = Math.min(v.videoWidth, v.videoHeight), d = Math.min(640, l); cv.width = cv.height = d; g.drawImage(v, (v.videoWidth - l) / 2, (v.videoHeight - l) / 2, l, l, 0, 0, d, d); const c = window.jsQR(g.getImageData(0, 0, d, d).data, d, d, { inversionAttempts: "dontInvert" }); if (c?.data) yo.recibe(c.data); } if (yo.viva) setTimeout(mira, 30); };
  mira();
}
function clic(ev, b) { const a = b.dataset.a; if (a === "menu") menu(); else if (a === "ensenar") ensenar(); else if (a === "leer") leer(); else if (a === "lento") { vel = Math.min(900, vel * 1.5); T?.marcha?.(); } else if (a === "rapido") { vel = Math.max(120, vel / 1.5); T?.marcha?.(); } }
export function abrir(api, arg = null) { A = api; V ||= ventana({ id: "pasar", css: CSS, clic, alCerrar: para }); menu(); V.abre(tx("titulo"), A.cerrar()); if (arg === "ensenar") ensenar(); else if (arg === "leer") leer(); }
