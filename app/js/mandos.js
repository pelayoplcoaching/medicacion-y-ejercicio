/* Mandos de la sesión guiada (tercera tanda): pantalla de bloqueo y auriculares (28), modo televisión (42) y manos libres (17).
   Lo monta js/sesion.js cuando empieza la parte de ejercicios; ctl trae lo que se puede hacer con la sesión y su estado.
   - Pantalla de bloqueo: el teléfono solo enseña mandos si algo suena, así que de fondo suena un silencio (assets/silencio.wav).
   - Manos libres: solo con reconocimiento de voz EN el dispositivo (SpeechRecognition con processLocally). Si el navegador tiene que
     mandar el audio fuera, no se ofrece: se dice por qué. */
import { idioma, t } from "./i18n.js?v=202612221332";
import { lamina } from "./laminas.js?v=202612221332";
import { textos, estilo } from "./ventana.js?v=202612221332";

const TXT = {
  es: { grande: "Ver en grande", salir: "Salir de pantalla grande", manos: "Manos libres", oye: "Le escucho: diga «siguiente», «pausa», «sigue», «repite» o «cuánto queda».", no_oye: "He dejado de escuchar.", sin: "Este navegador mandaría su voz fuera del teléfono para entenderla, y la aplicación no lo permite. Funciona en los navegadores que la entienden en el propio dispositivo.", bajando: "Descargando el reconocimiento de voz de su idioma. Pruebe en un minuto.", ahora: "Ahora", luego: "Después", fin: "Sesión completa", micro: "Hace falta permiso para usar el micrófono." },
  en: { grande: "Large view", salir: "Leave large view", manos: "Hands-free", oye: "Listening: say “next”, “pause”, “continue”, “repeat” or “how long left”.", no_oye: "I have stopped listening.", sin: "This browser would send your voice outside the phone to understand it, and the app does not allow that. It works in browsers that understand it on the device itself.", bajando: "Downloading speech recognition for your language. Try again in a minute.", ahora: "Now", luego: "Next", fin: "Session complete", micro: "Permission is needed to use the microphone." },
  ca: { grande: "Veure en gran", salir: "Surt de pantalla gran", manos: "Mans lliures", oye: "Us escolto: digueu «següent», «pausa», «continua», «repeteix» o «quant queda».", no_oye: "He deixat d'escoltar.", sin: "Aquest navegador enviaria la vostra veu fora del telèfon per entendre-la, i l'aplicació no ho permet. Funciona als navegadors que l'entenen al mateix dispositiu.", bajando: "Descarregant el reconeixement de veu del vostre idioma. Proveu d'aquí a un minut.", ahora: "Ara", luego: "Després", fin: "Sessió completa", micro: "Cal permís per fer servir el micròfon." },
  gl: { grande: "Ver en grande", salir: "Saír da pantalla grande", manos: "Mans libres", oye: "Escóitoo: diga «seguinte», «pausa», «segue», «repite» ou «canto queda».", no_oye: "Deixei de escoitar.", sin: "Este navegador mandaría a súa voz fóra do teléfono para entendela, e a aplicación non o permite. Funciona nos navegadores que a entenden no propio dispositivo.", bajando: "Descargando o recoñecemento de voz do seu idioma. Probe nun minuto.", ahora: "Agora", luego: "Despois", fin: "Sesión completa", micro: "Fai falta permiso para usar o micrófono." },
  eu: { grande: "Ikusi handian", salir: "Irten pantaila handitik", manos: "Esku libre", oye: "Entzuten dizut: esan «hurrengoa», «pausa», «jarraitu», «errepikatu» edo «zenbat falta da».", no_oye: "Entzuteari utzi diot.", sin: "Nabigatzaile honek zure ahotsa telefonotik kanpora bidaliko luke ulertzeko, eta aplikazioak ez du uzten. Gailuan bertan ulertzen duten nabigatzaileetan dabil.", bajando: "Zure hizkuntzako ahots-ezagutza deskargatzen. Probatu minutu bat barru.", ahora: "Orain", luego: "Gero", fin: "Saioa osatuta", micro: "Baimena behar da mikrofonoa erabiltzeko." },
};
export const tx = textos(TXT);
const LANG = { es: "es-ES", en: "en-GB", ca: "ca-ES", gl: "gl-ES", eu: "eu-ES" };
/** Orden dicha en voz alta → acción. Lo más específico, primero. */
const ORDENES = [["queda", /cu[aá]nto (me )?queda|quant queda|canto queda|zenbat falta|how long|time left/i], ["repetir", /repit|repet|otra vez|errepika|again/i], ["pausa", /pausa|para\b|stop|pause|gelditu|atura|espera/i], ["sigue", /sigue|contin|reanud|segue|jarraitu|resume|empieza|start|vamos/i], ["siguiente", /siguient|seg[uü]ent|seguinte|hurrengo|next|pasa\b/i]];
export const orden = (s) => ORDENES.find(([, re]) => re.test(String(s || "")))?.[0] || null;

const CSS = `
.md-barra { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 12px; }
.md-barra button[aria-pressed="true"] { background: var(--accent); color: var(--surface); border-color: var(--accent); }
.md-tele { display: none; }
#sesion.tele { width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; border: 0; border-radius: 0; background: #0f0a2c; color: #fff; }
#sesion.tele .md-tele { position: fixed; inset: 0; z-index: 5; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 2vh; padding: 3vh 4vw; background: radial-gradient(120% 90% at 20% 0%, #2d2070, #0f0a2c 70%); color: #fff; }
.md-t-cab { display: flex; align-items: center; justify-content: space-between; gap: 16px; font-size: clamp(1rem, 2.4vmin, 1.8rem); }
.md-t-centro { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 4vw; align-items: center; min-height: 0; }
.md-t-dib { height: 100%; min-height: 0; display: grid; place-items: center; border-radius: var(--r-lg); background: #ffffff10; color: #fff; }
.md-t-3d, .md-t-3d .v3, .md-t-3d .v3-esc { width: 100%; height: 100%; min-height: 0; } .md-t-3d .v3-esc { background: none; } .md-tele .md-t-3d .v3 canvas { height: 100%; }
.md-t-dib { overflow: hidden; } .md-t-dib:has(> img) { background: linear-gradient(#18074a, #1a084e); } .md-t-dib > img { width: 100%; height: 100%; min-height: 0; object-fit: contain; border-radius: var(--r-lg); } .md-t-dib.en3d > :is(img, svg) { display: none; }
.md-t-dib svg { width: 80%; height: 80%; max-height: 56vh; }
.md-t-n { font: 700 clamp(1rem, 3vmin, 2rem)/1 var(--mono); color: #c9c1ff; }
.md-t-nom { margin: 1vh 0; font-size: clamp(1.8rem, 7.5vmin, 5.4rem); font-weight: 800; line-height: 1.04; text-wrap: balance; }
.md-t-q { font: 800 clamp(3rem, 17vmin, 12rem)/1 var(--mono); font-variant-numeric: tabular-nums; color: #f0c674; }
.md-t-sig { font-size: clamp(1rem, 3.2vmin, 2.2rem); color: #dcd7ff; }
.md-t-pie { display: flex; gap: 14px; justify-content: center; }
.md-t-pie button, .md-t-cab button { min-height: 56px; padding: 10px 26px; border: 2px solid #ffffff66; border-radius: 999px; background: #ffffff14; color: #fff; font: inherit; font-weight: 700; font-size: clamp(1rem, 2.6vmin, 1.7rem); cursor: pointer; }
.md-t-cab button { min-height: 44px; padding: 6px 18px; }
.md-tele button:focus-visible { outline: 4px solid #f0c674; outline-offset: 3px; }
.md-t-bar { height: 10px; border-radius: 99px; background: #ffffff22; overflow: hidden; } .md-t-bar i { display: block; height: 100%; width: calc(var(--p, 0) * 100%); background: #f0c674; }
@media (orientation: portrait) { .md-t-centro { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; } }
`;
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;

/** Mandos en la pantalla de bloqueo. Devuelve { tic(estado), quitar() }. Sirve también para el paseo guiado. */
export function bloqueo({ alternar, siguiente, repetir, arte = "assets/icon-512.png" }) {
  if (!("mediaSession" in navigator)) return { tic() {}, quitar() {} };
  let son = null, ult = "", ultP = null;
  const ms = navigator.mediaSession, pon = (a, f) => { try { ms.setActionHandler(a, f); } catch { /* acción no conocida */ } };
  return {
    tic(e) {
      if (e.corriendo && !son && !navigator.webdriver) { son = new Audio("assets/silencio.wav"); son.loop = true; son.play().catch(() => { son = null; }); pon("play", alternar); pon("pause", alternar); if (siguiente) pon("nexttrack", siguiente); if (repetir) pon("previoustrack", repetir); }
      const k = `${e.nombre}|${e.titulo}`; if (k !== ult && typeof MediaMetadata === "function") { ult = k; ms.metadata = new MediaMetadata({ title: e.nombre, artist: e.titulo, album: "Pauta Activa", artwork: [{ src: arte, sizes: "512x512", type: "image/png" }] }); }
      if (e.corriendo !== ultP) { ultP = e.corriendo; ms.playbackState = e.corriendo ? "playing" : "paused"; if (son) { if (e.corriendo) son.play().catch(() => {}); else son.pause(); } }
      if (e.total) try { ms.setPositionState({ duration: e.total, playbackRate: 1, position: Math.min(e.total, Math.max(0, e.seg)) }); } catch { /* no todos lo tienen */ }
    },
    quitar() { try { son?.pause(); ms.metadata = null; ms.playbackState = "none"; } catch { /* ya estaba */ } son = null; for (const a of ["play", "pause", "nexttrack", "previoustrack"]) pon(a, null); },
  };
}
/** Escucha órdenes cortas sin que el audio salga del dispositivo. Devuelve "ok", "sin", "bajando" o "micro". */
async function escucha(ctl, fin) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, lang = LANG[idioma()] || "es-ES";
  if (!SR || typeof SR.available !== "function") return { e: "sin" };
  let hay = "unavailable"; try { hay = await SR.available({ langs: [lang], processLocally: true }); } catch { /* sin reconocimiento local */ }
  if (hay === "downloadable" || hay === "downloading") { try { SR.install?.({ langs: [lang], processLocally: true }); } catch { /* se pedirá otra vez */ } return { e: "bajando" }; }
  if (hay !== "available") return { e: "sin" };
  const r = new SR(); r.lang = lang; r.processLocally = true; r.continuous = true; r.interimResults = false;
  let viva = true;
  r.onresult = (ev) => { const o = orden(ev.results[ev.results.length - 1][0].transcript), s = ctl.estado(); if (o === "siguiente") ctl.siguiente(); else if (o === "pausa" && s.corriendo) ctl.alternar(); else if (o === "sigue" && !s.corriendo) ctl.alternar(); else if (o === "repetir") ctl.repetir(); else if (o === "queda") ctl.queda(); };
  r.onerror = (ev) => { if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { viva = false; fin("micro"); } };
  r.onend = () => { if (viva) try { r.start(); } catch { /* ya está en marcha */ } }; // los navegadores cortan a los pocos segundos de silencio
  try { r.start(); } catch { return { e: "micro" }; }
  return { e: "ok", para() { viva = false; try { r.stop(); } catch { /* ya */ } } };
}
export function montar(dlg, cuerpo, ctl) {
  estilo("md-css", CSS);
  const cr = cuerpo.querySelector(".crono"), barra = document.createElement("div"); barra.className = "md-barra";
  barra.innerHTML = `<button type="button" class="btn-sec sm" data-md="grande">${tx("grande")}</button><button type="button" class="btn-sec sm" data-md="manos" aria-pressed="false">${tx("manos")}</button>`;
  (cuerpo.querySelector(".voz-check") || cr).after(barra);
  const tele = document.createElement("div"); tele.className = "md-tele"; tele.hidden = true; dlg.append(tele);
  const B = bloqueo(ctl); let oido = null, ultimo = -1, visor = null;
  /** De la ilustración a la figura en 3D y al revés; lo elegido vale para los ejercicios que siguen. Sin WebGL se queda la ilustración. */
  let mueve = false;
  const en3d = async (pict) => {
    visor?.quitar(); visor = null; const caja = tele.querySelector(".md-t-dib"), i = ultimo; if (!caja || !pict || (navigator.webdriver && !window.__pa3d)) return; caja.querySelector(".md-t-3d")?.remove(); caja.classList.toggle("en3d", false); if (!mueve) return;
    try { const V = await import("./visor.js?v=202612221332"); if (i !== ultimo || !mueve || !caja.isConnected || !V.hay(pict)) return; const n = document.createElement("div"); n.className = "md-t-3d"; caja.append(n); const v = V.montar(n, pict, { mandos: false, noche: true, quieto: matchMedia("(prefers-reduced-motion: reduce)").matches }); if (v) { visor = v; caja.classList.add("en3d"); } else { n.remove(); mueve = false; tele.querySelector('[data-md="mover"]')?.remove(); } } catch { /* se queda la ilustración */ }
  };
  const pintaTele = (e) => {
    if (tele.hidden) return;
    const li = cuerpo.querySelectorAll(".bloques.grande > li")[e.i];
    if (ultimo !== e.i || !tele.firstChild || e.fin) {
      ultimo = e.i;
      tele.innerHTML = `<div class="md-t-cab"><b>${e.titulo}</b><button type="button" data-md="salir">${tx("salir")}</button></div>
        <div class="md-t-centro"><div class="md-t-dib">${e.fin ? "" : lamina(e.pict) ? `<img src="${lamina(e.pict)}" alt="">` : li?.querySelector(".picto-btn svg, svg.picto, svg")?.outerHTML || ""}</div><div><p class="md-t-n">${e.fin ? "" : `${tx("ahora")} · ${e.i + 1}/${e.n}`}</p><p class="md-t-nom">${e.fin ? tx("fin") : e.nombre}</p><p class="md-t-q" role="timer"></p><div class="md-t-bar"><i></i></div><p class="md-t-sig">${e.sig && !e.fin ? `${tx("luego")}: ${e.sig}` : ""}</p></div></div>
        <div class="md-t-pie">${e.fin || !lamina(e.pict) ? "" : `<button type="button" data-md="mover" aria-pressed="${mueve}">${t(mueve ? "ej.foto" : "ej.mover")}</button>`}<button type="button" data-md="alternar"></button>${e.fin ? "" : `<button type="button" data-md="siguiente">${cuerpo.querySelector("#ses-sig")?.textContent.trim() || "→"}</button>`}</div>`;
      en3d(e.fin ? null : e.pict);
    }
    const q = cuerpo.querySelector(".ca-queda")?.textContent.match(/\d+:\d\d/)?.[0] || mmss(e.seg);
    tele.querySelector(".md-t-q").textContent = e.fin ? "✓" : q;
    tele.querySelector(".md-t-bar").style.setProperty("--p", li?.style.getPropertyValue("--p") || 0);
    tele.querySelector('[data-md="alternar"]').textContent = cuerpo.querySelector("#crono-btn")?.textContent || "";
  };
  const grande = async (on) => {
    tele.hidden = !on; dlg.classList.toggle("tele", on); ultimo = -1; if (!on) { visor?.quitar(); visor = null; }
    if (on) { try { await dlg.requestFullscreen?.(); await screen.orientation?.lock?.("landscape"); } catch { /* sin pantalla completa: ocupa la ventana */ } pintaTele(ctl.estado()); tele.querySelector('[data-md="alternar"]')?.focus(); }
    else { try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* ya */ } barra.querySelector('[data-md="grande"]')?.focus(); }
  };
  const alSalir = () => { if (!document.fullscreenElement && !tele.hidden) grande(false); };
  document.addEventListener("fullscreenchange", alSalir);
  const cancela = (ev) => { if (!tele.hidden) { ev.preventDefault(); ev.stopImmediatePropagation(); grande(false); } };
  dlg.addEventListener("cancel", cancela, true);
  const boton = async (ev) => {
    const b = ev.target.closest("[data-md]"); if (!b) return; const a = b.dataset.md;
    if (a === "grande") grande(true); else if (a === "salir") grande(false); else if (a === "alternar") { ctl.alternar(); api.tic(); } else if (a === "siguiente") { ctl.siguiente(); api.tic(); }
    else if (a === "mover") { mueve = !mueve; b.textContent = t(mueve ? "ej.foto" : "ej.mover"); b.setAttribute("aria-pressed", String(mueve)); en3d(ctl.estado().pict); }
    else if (a === "manos") {
      if (oido) { oido.para(); oido = null; b.setAttribute("aria-pressed", "false"); ctl.toast(tx("no_oye"), { ms: 2500 }); return; }
      const r = await escucha(ctl, (e) => { oido = null; b.setAttribute("aria-pressed", "false"); ctl.toast(tx(e), { ms: 5000 }); });
      if (r.e === "ok") { oido = r; b.setAttribute("aria-pressed", "true"); ctl.toast(tx("oye"), { ms: 7000 }); } else ctl.toast(tx(r.e), { ms: 8000 });
    }
  };
  dlg.addEventListener("click", boton);
  const api = {
    tic() { const e = ctl.estado(); B.tic(e); pintaTele(e); },
    quitar() { visor?.quitar(); visor = null; B.quitar(); oido?.para(); oido = null; document.removeEventListener("fullscreenchange", alSalir); dlg.removeEventListener("click", boton); dlg.removeEventListener("cancel", cancela, true); if (!tele.hidden) { dlg.classList.remove("tele"); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } tele.remove(); barra.remove(); },
  };
  return api;
}
