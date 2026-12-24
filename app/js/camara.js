/* Contar con la cámara (tercera tanda, 11): la aplicación cuenta sola las veces que se levanta de la silla o que dobla el codo.
   La imagen se analiza en el propio dispositivo con el modelo de postura MediaPipe Pose (versión ligera, servida desde la propia
   aplicación, assets/pose/): no se graba, no se guarda y no se envía. Se descarga una vez (unos 12 MB) y solo si se usa.
   El recuento va por ángulos en 3D (rodilla o codo), así que vale de frente, de lado o en diagonal. Los movimientos a medias no
   cuentan, igual que en las pruebas con cronómetro. Historial en localStorage («medex.camara»). */
import { idioma } from "./i18n.js?v=202612241657";
import { textos, num, ventana } from "./ventana.js?v=202612241657";
import { cargarScript } from "./libs.js?v=202612241657";
import { prepara, suena } from "./sonido.js?v=202612241657";

const TXT = {
  es: { titulo: "Contar con la cámara", intro: "Apoye el móvil a unos dos metros, a la altura de la cintura, y colóquese de modo que se le vea entero. La cámara cuenta por usted.", priv: "La imagen se analiza en su teléfono. No se graba, no se guarda y no se envía a nadie.", peso: "La primera vez descarga unos 12 MB: mejor con wifi.",
    t_silla30: "Levantarse de la silla, 30 segundos", t_silla5: "Cinco levantadas, contra reloj", t_codo: "Flexión de codo, 30 segundos", t_libre: "Contar levantadas, sin tiempo", seguro: "Silla firme pegada a la pared, brazos cruzados sobre el pecho y alguien cerca si puede. Pare si nota dolor en el pecho, mareo o falta de aire.",
    activar: "Activar la cámara", cargando: "Preparando la cámara…", colocate: "Aléjese hasta que se le vea de la cabeza a los pies", listo: "Le veo bien. Cuando quiera, empiece.", codo_col: "Colóquese de forma que se le vean el hombro, el codo y la mano", empezar: "Empezar", parar: "Terminar", girar: "Cambiar de cámara", medias: "{n} a medias: hay que llegar a estirarse del todo.", medias0: "",
    rep: "repeticiones", seg: "segundos", ritmo: "segundos por repetición", final: "Al final iba un {n} % más lento que al principio.", res: "Resultado", guardar: "Guardar", guardado: "Guardado.", repetir: "Repetir", significa: "Ver qué significa", hist: "Sus resultados", no_cam: "No se ha podido usar la cámara. Dé permiso en el navegador o pruebe con otro dispositivo.", no_mod: "No se ha podido descargar el contador. Compruebe la conexión.", nota: "Cuenta igual que las pruebas con cronómetro, pero puede fallar con poca luz o ropa muy holgada. Si el número no le cuadra, repita con alguien que cuente." },
  en: { titulo: "Count with the camera", intro: "Lean the phone about two metres away, at waist height, and stand so that your whole body is visible. The camera counts for you.", priv: "The image is analysed on your phone. It is not recorded, stored or sent to anyone.", peso: "The first time it downloads about 12 MB: better on wifi.",
    t_silla30: "Chair stands, 30 seconds", t_silla5: "Five stands against the clock", t_codo: "Arm curls, 30 seconds", t_libre: "Count stands, no time limit", seguro: "Firm chair against the wall, arms crossed over your chest and someone nearby if possible. Stop if you notice chest pain, dizziness or breathlessness.",
    activar: "Turn on the camera", cargando: "Getting the camera ready…", colocate: "Move back until you can be seen from head to toe", listo: "I can see you well. Start when you like.", codo_col: "Stand so that your shoulder, elbow and hand can be seen", empezar: "Start", parar: "Finish", girar: "Switch camera", medias: "{n} incomplete: you need to straighten up fully.", medias0: "",
    rep: "repetitions", seg: "seconds", ritmo: "seconds per repetition", final: "You were {n}% slower at the end than at the start.", res: "Result", guardar: "Save", guardado: "Saved.", repetir: "Repeat", significa: "See what it means", hist: "Your results", no_cam: "The camera could not be used. Allow it in the browser or try another device.", no_mod: "The counter could not be downloaded. Check your connection.", nota: "It counts like the timed tests, but it can fail with poor light or very loose clothes. If the number does not look right, repeat with someone counting." },
  ca: { titulo: "Comptar amb la càmera", intro: "Recolzeu el mòbil a uns dos metres, a l'altura de la cintura, i col·loqueu-vos de manera que se us vegi sencers. La càmera compta per vós.", priv: "La imatge s'analitza al vostre telèfon. No es grava, no es desa i no s'envia a ningú.", peso: "La primera vegada descarrega uns 12 MB: millor amb wifi.",
    t_silla30: "Aixecar-se de la cadira, 30 segons", t_silla5: "Cinc aixecades, contra rellotge", t_codo: "Flexió de colze, 30 segons", t_libre: "Comptar aixecades, sense temps", seguro: "Cadira ferma contra la paret, braços creuats sobre el pit i algú a prop si podeu. Pareu si noteu dolor al pit, mareig o falta d'aire.",
    activar: "Activa la càmera", cargando: "Preparant la càmera…", colocate: "Allunyeu-vos fins que se us vegi de cap a peus", listo: "Us veig bé. Quan vulgueu, comenceu.", codo_col: "Col·loqueu-vos de manera que se us vegin l'espatlla, el colze i la mà", empezar: "Comença", parar: "Acaba", girar: "Canvia de càmera", medias: "{n} a mitges: cal arribar a estirar-se del tot.", medias0: "",
    rep: "repeticions", seg: "segons", ritmo: "segons per repetició", final: "Al final anàveu un {n} % més lent que al principi.", res: "Resultat", guardar: "Desa", guardado: "Desat.", repetir: "Repeteix", significa: "Veure què significa", hist: "Els vostres resultats", no_cam: "No s'ha pogut fer servir la càmera. Doneu permís al navegador o proveu amb un altre dispositiu.", no_mod: "No s'ha pogut descarregar el comptador. Comproveu la connexió.", nota: "Compta igual que les proves amb cronòmetre, però pot fallar amb poca llum o roba molt ampla. Si el número no us quadra, repetiu-ho amb algú que compti." },
  gl: { titulo: "Contar coa cámara", intro: "Apoie o móbil a uns dous metros, á altura da cintura, e colóquese de xeito que se lle vexa enteiro. A cámara conta por vostede.", priv: "A imaxe analízase no seu teléfono. Non se grava, non se garda e non se envía a ninguén.", peso: "A primeira vez descarga uns 12 MB: mellor con wifi.",
    t_silla30: "Erguerse da cadeira, 30 segundos", t_silla5: "Cinco veces, contra reloxo", t_codo: "Flexión de cóbado, 30 segundos", t_libre: "Contar as veces, sen tempo", seguro: "Cadeira firme pegada á parede, brazos cruzados sobre o peito e alguén preto se pode. Pare se nota dor no peito, mareo ou falta de aire.",
    activar: "Activar a cámara", cargando: "Preparando a cámara…", colocate: "Afástese ata que se lle vexa da cabeza aos pés", listo: "Véxoo ben. Cando queira, comece.", codo_col: "Colóquese de xeito que se lle vexan o ombreiro, o cóbado e a man", empezar: "Comezar", parar: "Rematar", girar: "Cambiar de cámara", medias: "{n} a medias: hai que chegar a estirarse de todo.", medias0: "",
    rep: "repeticións", seg: "segundos", ritmo: "segundos por repetición", final: "Ao final ía un {n} % máis lento ca ao principio.", res: "Resultado", guardar: "Gardar", guardado: "Gardado.", repetir: "Repetir", significa: "Ver que significa", hist: "Os seus resultados", no_cam: "Non se puido usar a cámara. Dea permiso no navegador ou probe con outro dispositivo.", no_mod: "Non se puido descargar o contador. Comprobe a conexión.", nota: "Conta igual ca as probas con cronómetro, pero pode fallar con pouca luz ou roupa moi folgada. Se o número non lle cadra, repita con alguén que conte." },
  eu: { titulo: "Kamerarekin zenbatu", intro: "Jarri mugikorra bi bat metrora, gerriaren altueran, eta kokatu osorik ikusteko moduan. Kamerak zure ordez zenbatzen du.", priv: "Irudia zure telefonoan aztertzen da. Ez da grabatzen, ez da gordetzen eta ez zaio inori bidaltzen.", peso: "Lehen aldian 12 MB inguru deskargatzen ditu: hobe wifiarekin.",
    t_silla30: "Aulkitik altxatu, 30 segundo", t_silla5: "Bost altxaldi, erlojuaren kontra", t_codo: "Ukondo-flexioa, 30 segundo", t_libre: "Altxaldiak zenbatu, denborarik gabe", seguro: "Aulki sendoa hormaren kontra, besoak bularrean gurutzatuta eta norbait gertu ahal bada. Gelditu bularreko mina, zorabioa edo arnasestua nabaritzen baduzu.",
    activar: "Piztu kamera", cargando: "Kamera prestatzen…", colocate: "Urrundu burutik oinetara ikusi arte", listo: "Ondo ikusten zaitut. Nahi duzunean, hasi.", codo_col: "Kokatu sorbalda, ukondoa eta eskua ikusteko moduan", empezar: "Hasi", parar: "Amaitu", girar: "Aldatu kamera", medias: "{n} erdizka: guztiz luzatzera iritsi behar da.", medias0: "",
    rep: "errepikapen", seg: "segundo", ritmo: "segundo errepikapeneko", final: "Amaieran hasieran baino % {n} motelago zindoazen.", res: "Emaitza", guardar: "Gorde", guardado: "Gordeta.", repetir: "Errepikatu", significa: "Ikusi zer esan nahi duen", hist: "Zure emaitzak", no_cam: "Ezin izan da kamera erabili. Eman baimena nabigatzailean edo probatu beste gailu batekin.", no_mod: "Ezin izan da zenbagailua deskargatu. Egiaztatu konexioa.", nota: "Kronometroko probek bezala zenbatzen du, baina huts egin dezake argi gutxirekin edo arropa oso zabalarekin. Zenbakia arraroa iruditzen bazaizu, errepikatu norbaitek zenbatuz." },
};
export const tx = textos(TXT);
export const TIPOS = { silla30: { art: "rodilla", seg: 30 }, silla5: { art: "rodilla", rep: 5 }, codo: { art: "codo", seg: 30 }, libre: { art: "rodilla" } };
/* Puntos del modelo (33): hombro 11/12, codo 13/14, muñeca 15/16, cadera 23/24, rodilla 25/26, tobillo 27/28. */
const ART = { rodilla: [[23, 25, 27], [24, 26, 28]], codo: [[11, 13, 15], [12, 14, 16]] };
/** Ángulo en B (grados) del trío A-B-C, en 3D. */
export function angulo(a, b, c) {
  const u = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)], v = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)], p = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], m = Math.hypot(...u) * Math.hypot(...v);
  return m ? Math.acos(Math.max(-1, Math.min(1, p / m))) * 180 / Math.PI : NaN;
}
/** Umbrales: rodilla, sentado < 118° y de pie > 152°; codo, doblado < 75° y estirado > 140°. La histéresis evita contar dos veces un temblor. */
const UMBRAL = { rodilla: { bajo: 118, alto: 152, medio: 134 }, codo: { bajo: 75, alto: 140, medio: 100 } };
/** Contador sin pantalla: se le pasa el ángulo y el tiempo (ms) y cuenta. En la rodilla cuenta al ponerse de pie; en el codo, al doblarlo. */
export function contador(art) {
  const U = UMBRAL[art], e = { n: 0, medias: 0, fase: null, s: null, marcas: [], pico: null };
  return Object.assign(e, { dato(g, t) {
    if (!Number.isFinite(g)) return e; e.s = e.s == null ? g : e.s * 0.45 + g * 0.55;
    const x = e.s, ini = art === "rodilla" ? "bajo" : "alto", llega = art === "rodilla" ? x > U.alto : x < U.bajo, vuelve = art === "rodilla" ? x < U.bajo : x > U.alto;
    if (e.fase == null) { if (vuelve) { e.fase = ini; e.pico = x; } return e; }
    if (e.fase === ini) {
      e.pico = art === "rodilla" ? Math.max(e.pico, x) : Math.min(e.pico, x);
      if (llega && t - (e.marcas.at(-1) ?? -1e9) > 500) { e.fase = "hecho"; e.n++; e.marcas.push(t); }
      else if (vuelve && (art === "rodilla" ? e.pico > U.medio : e.pico < U.medio)) { e.medias++; e.pico = x; } // se levantó a medias y volvió a bajar
    } else if (vuelve) { e.fase = ini; e.pico = x; }
    return e;
  } });
}
/** De los puntos del modelo, el ángulo del lado que mejor se ve (null si no se ve lo necesario). */
export function anguloDe(art, img, mundo) {
  let m = null; for (const tr of ART[art]) { const v = Math.min(...tr.map((i) => img?.[i]?.visibility ?? 0)); if (!m || v > m.v) m = { v, tr }; }
  if (!m || m.v < 0.5) return null; const P = mundo || img; return angulo(...m.tr.map((i) => P[i]));
}
/** Resumen: ritmo y cuánto se frena de la primera mitad a la segunda. */
export function resumen(marcas, t0, n = marcas.length) {
  if (n < 2) return { ritmo: null, frena: null }; const d = marcas.map((t, i) => (t - (i ? marcas[i - 1] : t0)) / 1000), k = Math.floor(n / 2), med = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  return { ritmo: Math.round(med(d.slice(1)) * 10) / 10, frena: n >= 6 ? Math.round((med(d.slice(-k)) / med(d.slice(1, 1 + k)) - 1) * 100) : null };
}
const CLAVE = "medex.camara";
export function leer() { try { const l = JSON.parse(localStorage.getItem(CLAVE) || "[]"); return Array.isArray(l) ? l.filter((x) => x && TIPOS[x.t]).slice(-60) : []; } catch { return []; } }

const CSS = `
.cm-op { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; margin: 0 0 12px; }
.cm-op button { min-height: 52px; padding: 10px 12px; border: 1.5px solid var(--line-strong); border-radius: var(--r-md); background: var(--surface); color: var(--fg); font: inherit; font-weight: 600; text-align: left; cursor: pointer; }
.cm-op button[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); }
.cm-visor { position: relative; border-radius: var(--r-md); overflow: hidden; background: #0f0a2c; aspect-ratio: 3 / 4; max-height: 62dvh; width: 100%; }
.cm-visor canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
.cm-visor video { position: absolute; width: 1px; height: 1px; opacity: 0; }
.cm-n { position: absolute; left: 14px; top: 8px; font: 800 clamp(4rem, 22vw, 7rem)/1 var(--mono); color: #fff; text-shadow: 0 2px 14px #000; }
.cm-t { position: absolute; right: 14px; top: 14px; padding: 4px 12px; border-radius: 99px; background: #000a; color: #fff; font: 700 1.3rem var(--mono); }
.cm-msg { position: absolute; left: 10px; right: 10px; bottom: 10px; margin: 0; padding: 10px 12px; border-radius: var(--r-sm); background: #000b; color: #fff; text-align: center; font-weight: 600; }
.cm-msg.bien { background: #0c5a3ae6; }
@media (min-width: 700px) { .cm-visor { aspect-ratio: 4 / 3; } }
`;
let V = null, A = null, tipo = "silla30", cara = "user", M = null, C = null, R = null;
const cu = () => V.cu;
async function modelo() {
  if (M) return M;
  if (!window.Pose) await cargarScript("assets/pose/pose.js");
  const p = new window.Pose({ locateFile: (f) => "assets/pose/" + f });
  p.setOptions({ modelComplexity: 0, smoothLandmarks: true, enableSegmentation: false, selfieMode: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
  p.onResults((r) => C?.llega(r)); await p.initialize(); return (M = p);
}
function apagar() { if (!C) return; const c = C; C = null; c.viva = false; c.flujo?.getTracks().forEach((t) => t.stop()); c.bloqueo?.release?.().catch?.(() => {}); }
async function activar() {
  prepara(); R = null;
  cu().innerHTML = `<div class="cm-visor"><video playsinline muted></video><canvas></canvas><span class="cm-n" hidden>0</span><span class="cm-t" role="timer" hidden></span><p class="cm-msg" role="status">${tx("cargando")}</p></div><div class="vn-acc"><button type="button" class="btn" data-a="empezar" disabled>${tx("empezar")}</button><button type="button" class="btn-sec" data-a="girar">${tx("girar")}</button><button type="button" class="btn-sec" data-a="fuera">${tx("parar")}</button></div><p class="vn-nota">${tx("priv")}</p>`;
  const c = { viva: true, cont: contador(TIPOS[tipo].art), corre: false, visto: 0, llega };
  C = c;
  try { c.flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: cara, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false }); } catch { apagar(); A.toast(tx("no_cam"), { ms: 7000 }); return pintar(); }
  if (C !== c) { c.flujo.getTracks().forEach((t) => t.stop()); return; }
  const v = cu().querySelector("video"); v.srcObject = c.flujo; await v.play().catch(() => {});
  let p; try { p = await modelo(); } catch { apagar(); M = null; A.toast(tx("no_mod"), { ms: 7000 }); return pintar(); }
  try { c.bloqueo = await navigator.wakeLock?.request?.("screen"); } catch { /* sin bloqueo */ }
  const cv = cu().querySelector("canvas"); c.v = v; c.cv = cv; c.g = cv.getContext("2d");
  const bucle = async () => { if (!c.viva) return; if (v.readyState >= 2) { try { await p.send({ image: v }); } catch { /* un fotograma perdido */ } } if (c.viva) requestAnimationFrame(bucle); };
  bucle();
}
const UNE = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function llega(r) {
  const c = C; if (!c?.viva) return; const { cv, g, v } = c, w = v.videoWidth, h = v.videoHeight; if (!w) return;
  if (cv.width !== w) { cv.width = w; cv.height = h; }
  g.save(); if (cara === "user") { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(r.image, 0, 0, w, h);
  const L = r.poseLandmarks, art = TIPOS[tipo].art, a = L ? anguloDe(art, L, r.poseWorldLandmarks) : null;
  if (L) { g.lineWidth = Math.max(4, w / 110); g.lineCap = "round"; for (const [i, j] of UNE) { if ((L[i].visibility ?? 0) < 0.4 || (L[j].visibility ?? 0) < 0.4) continue; const mio = ART[art].some((t) => t.includes(i) && t.includes(j)); g.strokeStyle = mio ? "#f0c674" : "#a49cffcc"; g.beginPath(); g.moveTo(L[i].x * w, L[i].y * h); g.lineTo(L[j].x * w, L[j].y * h); g.stroke(); } }
  g.restore();
  c.visto = a == null ? Math.max(0, c.visto - 1) : Math.min(20, c.visto + 1);
  const msg = cu().querySelector(".cm-msg"), bt = cu().querySelector('[data-a="empezar"]');
  if (!c.corre) { const ok = c.visto > 8; bt.disabled = !ok; msg.textContent = tx(ok ? "listo" : art === "codo" ? "codo_col" : "colocate"); msg.classList.toggle("bien", ok); return; }
  const t = performance.now(), n0 = c.cont.n, m0 = c.cont.medias; if (a != null) c.cont.dato(a, t);
  if (c.cont.n > n0) { suena("una"); cu().querySelector(".cm-n").textContent = c.cont.n; if (TIPOS[tipo].rep === c.cont.n) return acabar(); }
  if (c.cont.medias > m0) { msg.hidden = false; msg.textContent = tx("medias", { n: c.cont.medias }); }
}
function empezar() {
  const c = C; if (!c || c.corre) return; cu().querySelector('[data-a="empezar"]').hidden = true; cu().querySelector(".cm-msg").hidden = true;
  const q = cu().querySelector(".cm-t"); cu().querySelector(".cm-n").hidden = false; q.hidden = false; let k = 3; q.textContent = k; suena("cuenta");
  const cuenta = setInterval(() => {
    if (C !== c) return clearInterval(cuenta);
    if (--k > 0) { q.textContent = k; suena("cuenta"); return; }
    clearInterval(cuenta); suena("empieza"); c.corre = true; c.t0 = performance.now(); c.cont = contador(TIPOS[tipo].art); const S = TIPOS[tipo].seg;
    // empieza sentado (o con el brazo estirado): la primera levantada ya cuenta
    c.cont.fase = TIPOS[tipo].art === "rodilla" ? "bajo" : "alto"; c.cont.pico = TIPOS[tipo].art === "rodilla" ? 0 : 180;
    const reloj = setInterval(() => { if (C !== c) return clearInterval(reloj); const s = (performance.now() - c.t0) / 1000; q.textContent = S ? Math.max(0, Math.ceil(S - s)) : Math.floor(s); if (S && s >= S) { clearInterval(reloj); acabar(); } else if (S && Math.floor(s) === S / 2 && !c.mitad) { c.mitad = true; suena("mitad"); } }, 200);
  }, 1000);
}
function acabar() {
  const c = C; if (!c?.corre) { apagar(); return pintar(); }
  const seg = (performance.now() - c.t0) / 1000, r = resumen(c.cont.marcas, c.t0); suena("fin");
  R = { t: tipo, n: c.cont.n, s: Math.round((TIPOS[tipo].rep ? (c.cont.marcas.at(-1) - c.t0) / 1000 : seg) * 10) / 10, medias: c.cont.medias, ...r }; apagar(); pintar();
}
function pintar() {
  const cifra = (x, l) => `<div><b>${x}</b><small>${l}</small></div>`, H = leer().filter((x) => x.t === tipo).slice(-6).reverse();
  const res = R ? `<div class="vn-caja" role="status"><b>${tx("res")}</b><div class="vn-cifras">${cifra(R.n, tx("rep"))}${cifra(num(R.s, 1), tx("seg"))}${R.ritmo ? cifra(num(R.ritmo, 1), tx("ritmo")) : ""}</div>${R.medias ? `<p>${tx("medias", { n: R.medias })}</p>` : ""}${R.frena > 15 ? `<p>${tx("final", { n: R.frena })}</p>` : ""}<div class="vn-acc">${R.ok ? "" : `<button type="button" class="btn" data-a="guardar">${tx("guardar")}</button>`}<button type="button" class="btn-sec" data-a="activar">${tx("repetir")}</button>${tipo === "libre" ? "" : `<button type="button" class="btn-sec" data-a="significa">${tx("significa")}</button>`}</div></div>` : "";
  cu().innerHTML = `<p class="vn-intro">${tx("intro")}</p><p class="vn-aviso">${tx("seguro")}</p>${res}<div class="cm-op">${Object.keys(TIPOS).map((k) => `<button type="button" data-a="tipo" data-v="${k}" aria-pressed="${tipo === k}">${tx("t_" + k)}</button>`).join("")}</div>
    ${R ? "" : `<div class="vn-acc"><button type="button" class="btn" data-a="activar">${tx("activar")}</button></div>`}<p class="vn-nota"><b>${tx("priv")}</b> ${M ? "" : tx("peso")}</p>
    ${H.length ? `<h3>${tx("hist")}</h3><ul class="vn-nota" style="padding-left:18px">${H.map((x) => `<li>${new Date(x.f).toLocaleDateString(idioma(), { day: "numeric", month: "short" })} · ${x.n} ${tx("rep")} · ${num(x.s, 1)} ${tx("seg")}</li>`).join("")}</ul>` : ""}<p class="vn-nota">${tx("nota")}</p>`;
}
function clic(ev, b) {
  const a = b.dataset.a;
  if (a === "tipo") { tipo = b.dataset.v; R = null; pintar(); } else if (a === "activar") activar(); else if (a === "empezar") empezar(); else if (a === "girar") { cara = cara === "user" ? "environment" : "user"; apagar(); activar(); } else if (a === "fuera") acabar();
  else if (a === "guardar") { const l = leer(); l.push({ t: R.t, n: R.n, s: R.s, f: Date.now() }); try { localStorage.setItem(CLAVE, JSON.stringify(l)); } catch { /* sin almacenamiento */ } R.ok = true; A.toast(tx("guardado"), { ms: 2500 }); pintar(); }
  else if (a === "significa") { V.d.close(); if (tipo === "silla5") document.querySelector("#btn-sppb")?.click(); else { const x = document.createElement("button"); x.dataset.pruebas = ""; document.body.append(x); x.click(); x.remove(); } }
}
export function abrir(api, arg = null) { A = api; V ||= ventana({ id: "camara", css: CSS, clic, alCerrar: () => { apagar(); R = null; } }); if (TIPOS[arg]) tipo = arg; R = null; pintar(); V.abre(tx("titulo"), A.cerrar()); }
