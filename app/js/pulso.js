/* Aparatos por Bluetooth (tercera tanda, 20 y 21): banda o reloj de pulso en directo durante el ejercicio, tensiómetro y glucómetro.
   Usa los perfiles estándar del Bluetooth SIG (Heart Rate 0x180D, Blood Pressure 0x1810, Glucose 0x1808), así que vale para cualquier
   marca que los siga; los que solo hablan con su propia aplicación no aparecen. Conexión directa del aparato al teléfono: no hay
   servidor ni cuenta. Solo Chrome y Edge (Android y ordenador): Safari y el iPhone no dejan que una página use el Bluetooth.
   Las zonas salen de zonaIntensidad(), el mismo cálculo del informe; si la medicación invalida el pulso, se enseña sin zonas. */
import { textos, num, esc, ventana } from "./ventana.js?v=202612221705";
import { zonaIntensidad } from "./engine.js?v=202612221705";
import { prepara, suena } from "./sonido.js?v=202612221705";

const TXT = {
  es: { titulo: "Pulso en directo y aparatos", intro: "Conecte una banda de pecho o un reloj que emita el pulso, un tensiómetro o un medidor de glucosa. Se conectan directamente a este dispositivo.", c_pulso: "Conectar el pulso", c_ta: "Leer el tensiómetro", c_glu: "Leer el glucómetro",
    no: "Este navegador no deja usar el Bluetooth. Funciona con Chrome o Edge en Android y en el ordenador; en el iPhone, Apple no lo permite en una página.", buscando: "Elija su aparato en la lista…", cancelado: "No se ha elegido ningún aparato.", error: "No se ha podido conectar. Encienda el aparato, acérquelo y, si está enlazado con otra aplicación, ciérrela.", perdido: "Se ha perdido la conexión. Reconectando…",
    lpm: "latidos por minuto", z_reposo: "Por debajo de la zona", z_ligera: "Ligero", z_moderada: "Moderado", z_vigorosa: "Intenso", z_max: "Demasiado alto", tiempo: "Tiempo", media: "Media", max: "Máximo", en_zona: "En zona moderada o más",
    invalida: "Con {x}, el pulso no sirve para medir el esfuerzo: se lo enseño sin zonas. Guíese por la prueba del habla: debe poder decir una frase corta, pero no cantar.", dai: "Tiene marcado un desfibrilador. No pase de {n} latidos: si se acerca, afloje.", techo: "Con su situación, no pase de la zona moderada.", baje: "Baje el ritmo", baje_x: "Lleva un rato por encima de su zona. Afloje hasta poder hablar con frases cortas.", contacto: "La banda no hace buen contacto: mójela un poco y ajústela.",
    parar: "Terminar", guardar: "Apuntar en el diario", guardado: "Apuntado en la sesión de hoy.", sin_ses: "No hay ninguna sesión apuntada hoy: márquela primero en «Mi plan».", resumen: "Resumen", ta_l: "Tensión", glu_l: "Glucosa", mide: "Haga ahora la medición en el aparato. Al terminar aparecerá aquí.", numeros: "Ver qué hago con estos números", tranquilo: "Una medida suelta no hace un diagnóstico. Si no coincide con cómo se encuentra, repítala sentado, tras cinco minutos de descanso.", pulso_l: "Pulso", bateria: "Batería {n} %" },
  en: { titulo: "Live pulse and devices", intro: "Connect a chest strap or a watch that broadcasts your pulse, a blood pressure monitor or a glucose meter. They connect directly to this device.", c_pulso: "Connect pulse", c_ta: "Read blood pressure monitor", c_glu: "Read glucose meter",
    no: "This browser does not allow Bluetooth. It works with Chrome or Edge on Android and on computers; on iPhone, Apple does not allow it on a web page.", buscando: "Choose your device from the list…", cancelado: "No device was chosen.", error: "Could not connect. Turn the device on, bring it closer and, if it is linked to another app, close that app.", perdido: "Connection lost. Reconnecting…",
    lpm: "beats per minute", z_reposo: "Below the zone", z_ligera: "Light", z_moderada: "Moderate", z_vigorosa: "Vigorous", z_max: "Too high", tiempo: "Time", media: "Average", max: "Maximum", en_zona: "In moderate zone or above",
    invalida: "With {x}, pulse does not measure effort: it is shown without zones. Use the talk test: you should be able to say a short sentence, but not sing.", dai: "You have a defibrillator marked. Do not go above {n} beats: if you get close, ease off.", techo: "In your situation, do not go above the moderate zone.", baje: "Slow down", baje_x: "You have been above your zone for a while. Ease off until you can speak in short sentences.", contacto: "The strap is not making good contact: wet it a little and tighten it.",
    parar: "Finish", guardar: "Note in the diary", guardado: "Added to today's session.", sin_ses: "There is no session noted today: mark it first in “My plan”.", resumen: "Summary", ta_l: "Blood pressure", glu_l: "Glucose", mide: "Take the reading on the device now. It will appear here when it finishes.", numeros: "See what to do with these numbers", tranquilo: "One single reading does not make a diagnosis. If it does not match how you feel, repeat it sitting down after five minutes of rest.", pulso_l: "Pulse", bateria: "Battery {n}%" },
  ca: { titulo: "Pols en directe i aparells", intro: "Connecteu una banda de pit o un rellotge que emeti el pols, un tensiòmetre o un mesurador de glucosa. Es connecten directament a aquest dispositiu.", c_pulso: "Connecta el pols", c_ta: "Llegeix el tensiòmetre", c_glu: "Llegeix el glucòmetre",
    no: "Aquest navegador no deixa fer servir el Bluetooth. Funciona amb Chrome o Edge a Android i a l'ordinador; a l'iPhone, Apple no ho permet en una pàgina.", buscando: "Trieu l'aparell a la llista…", cancelado: "No s'ha triat cap aparell.", error: "No s'ha pogut connectar. Engegueu l'aparell, acosteu-lo i, si està enllaçat amb una altra aplicació, tanqueu-la.", perdido: "S'ha perdut la connexió. Reconnectant…",
    lpm: "batecs per minut", z_reposo: "Per sota de la zona", z_ligera: "Lleuger", z_moderada: "Moderat", z_vigorosa: "Intens", z_max: "Massa alt", tiempo: "Temps", media: "Mitjana", max: "Màxim", en_zona: "En zona moderada o més",
    invalida: "Amb {x}, el pols no serveix per mesurar l'esforç: us l'ensenyo sense zones. Guieu-vos per la prova de la parla: heu de poder dir una frase curta, però no cantar.", dai: "Teniu marcat un desfibril·lador. No passeu de {n} batecs: si us hi acosteu, afluixeu.", techo: "Amb la vostra situació, no passeu de la zona moderada.", baje: "Abaixeu el ritme", baje_x: "Fa estona que esteu per sobre de la vostra zona. Afluixeu fins que pugueu parlar amb frases curtes.", contacto: "La banda no fa bon contacte: mulleu-la una mica i ajusteu-la.",
    parar: "Acaba", guardar: "Apunta al diari", guardado: "Apuntat a la sessió d'avui.", sin_ses: "Avui no hi ha cap sessió apuntada: marqueu-la primer a «El meu pla».", resumen: "Resum", ta_l: "Tensió", glu_l: "Glucosa", mide: "Feu ara el mesurament a l'aparell. Quan acabi sortirà aquí.", numeros: "Veure què faig amb aquests números", tranquilo: "Una mesura sola no fa un diagnòstic. Si no coincideix amb com us trobeu, repetiu-la asseguts, després de cinc minuts de descans.", pulso_l: "Pols", bateria: "Bateria {n} %" },
  gl: { titulo: "Pulso en directo e aparellos", intro: "Conecte unha banda de peito ou un reloxo que emita o pulso, un tensiómetro ou un medidor de glicosa. Conéctanse directamente a este dispositivo.", c_pulso: "Conectar o pulso", c_ta: "Ler o tensiómetro", c_glu: "Ler o glicómetro",
    no: "Este navegador non deixa usar o Bluetooth. Funciona con Chrome ou Edge en Android e no ordenador; no iPhone, Apple non o permite nunha páxina.", buscando: "Escolla o seu aparello na lista…", cancelado: "Non se escolleu ningún aparello.", error: "Non se puido conectar. Acenda o aparello, achégueo e, se está ligado con outra aplicación, péchea.", perdido: "Perdeuse a conexión. Reconectando…",
    lpm: "latexos por minuto", z_reposo: "Por debaixo da zona", z_ligera: "Lixeiro", z_moderada: "Moderado", z_vigorosa: "Intenso", z_max: "Demasiado alto", tiempo: "Tempo", media: "Media", max: "Máximo", en_zona: "En zona moderada ou máis",
    invalida: "Con {x}, o pulso non serve para medir o esforzo: ensínollo sen zonas. Guíese pola proba da fala: debe poder dicir unha frase curta, pero non cantar.", dai: "Ten marcado un desfibrilador. Non pase de {n} latexos: se se achega, afrouxe.", techo: "Coa súa situación, non pase da zona moderada.", baje: "Baixe o ritmo", baje_x: "Leva un anaco por riba da súa zona. Afrouxe ata poder falar con frases curtas.", contacto: "A banda non fai bo contacto: móllea un pouco e axústea.",
    parar: "Rematar", guardar: "Apuntar no diario", guardado: "Apuntado na sesión de hoxe.", sin_ses: "Non hai ningunha sesión apuntada hoxe: márquea primeiro en «O meu plan».", resumen: "Resumo", ta_l: "Tensión", glu_l: "Glicosa", mide: "Faga agora a medición no aparello. Ao rematar aparecerá aquí.", numeros: "Ver que fago con estes números", tranquilo: "Unha medida solta non fai un diagnóstico. Se non coincide con como se atopa, repítaa sentado, tras cinco minutos de descanso.", pulso_l: "Pulso", bateria: "Batería {n} %" },
  eu: { titulo: "Pultsua zuzenean eta gailuak", intro: "Konektatu bularreko banda bat edo pultsua igortzen duen erloju bat, tentsiometroa edo glukosa-neurgailua. Zuzenean konektatzen dira gailu honetara.", c_pulso: "Konektatu pultsua", c_ta: "Irakurri tentsiometroa", c_glu: "Irakurri glukometroa",
    no: "Nabigatzaile honek ez du Bluetootha erabiltzen uzten. Chrome edo Edge-rekin dabil Androiden eta ordenagailuan; iPhonean, Applek ez du web-orri batean uzten.", buscando: "Aukeratu zure gailua zerrendan…", cancelado: "Ez da gailurik aukeratu.", error: "Ezin izan da konektatu. Piztu gailua, hurbildu eta, beste aplikazio batekin lotuta badago, itxi hura.", perdido: "Konexioa galdu da. Berriro konektatzen…",
    lpm: "taupada minutuko", z_reposo: "Gunearen azpitik", z_ligera: "Arina", z_moderada: "Moderatua", z_vigorosa: "Bizia", z_max: "Altuegia", tiempo: "Denbora", media: "Batez bestekoa", max: "Gehienekoa", en_zona: "Gune moderatuan edo gorago",
    invalida: "{x} hartuta, pultsuak ez du esfortzua neurtzeko balio: gunerik gabe erakusten dizut. Erabili hizketaren proba: esaldi labur bat esateko gai izan behar duzu, baina ez kantatzeko.", dai: "Desfibriladore bat markatuta duzu. Ez pasatu {n} taupadatik: hurbiltzen bazara, lasaitu.", techo: "Zure egoeran, ez pasatu gune moderatutik.", baje: "Jaitsi erritmoa", baje_x: "Aspalditik zaude zure gunearen gainetik. Lasaitu esaldi laburretan hitz egin ahal izan arte.", contacto: "Bandak ez du ondo ukitzen: busti pixka bat eta estutu.",
    parar: "Amaitu", guardar: "Apuntatu egunkarian", guardado: "Gaurko saioan apuntatuta.", sin_ses: "Gaur ez dago saiorik apuntatuta: markatu lehenengo «Nire plana» atalean.", resumen: "Laburpena", ta_l: "Tentsioa", glu_l: "Glukosa", mide: "Egin orain neurketa gailuan. Amaitzean hemen agertuko da.", numeros: "Ikusi zer egin zenbaki hauekin", tranquilo: "Neurketa solte batek ez du diagnostikorik egiten. Zauden moduarekin bat ez badator, errepikatu eserita, bost minutuko atsedenaren ondoren.", pulso_l: "Pultsua", bateria: "Bateria % {n}" },
};
export const tx = textos(TXT);

/* ---------- lectura de los paquetes (formatos del Bluetooth SIG) ---------- */
/** Heart Rate Measurement (0x2A37): { lpm, contacto: true|false|null }. */
export function leePulso(v) {
  const f = v.getUint8(0), lpm = f & 1 ? v.getUint16(1, true) : v.getUint8(1), sop = (f >> 1) & 3;
  return { lpm, contacto: sop === 2 ? false : sop === 3 ? true : null };
}
/** SFLOAT de 16 bits (IEEE 11073): mantisa de 12 bits y exponente de 4, con signo. NaN si el aparato manda «sin dato». */
export function sfloat(x) { let m = x & 0xfff, e = x >> 12; if (m >= 0x7fe && m <= 0x802) return NaN; if (m > 0x7ff) m -= 0x1000; if (e > 7) e -= 16; return m * 10 ** e; }
/** Blood Pressure Measurement (0x2A35): { sis, dia, media, pulso } en mmHg (convierte los kPa). */
export function leeTension(v) {
  const f = v.getUint8(0), k = f & 1 ? 7.50062 : 1, r = (i) => { const x = sfloat(v.getUint16(i, true)) * k; return Number.isFinite(x) ? Math.round(x) : null; };
  let i = 7; const o = { sis: r(1), dia: r(3), media: r(5), pulso: null };
  if (f & 2) i += 7; if (f & 4 && v.byteLength >= i + 2) { const p = sfloat(v.getUint16(i, true)); o.pulso = Number.isFinite(p) ? Math.round(p) : null; }
  return o;
}
/** Glucose Measurement (0x2A18): { n (secuencia), mgdl }. La concentración viene en kg/L o en mol/L. */
export function leeGlucosa(v) {
  const f = v.getUint8(0), n = v.getUint16(1, true); let i = 10; if (f & 1) i += 2;
  if (!(f & 2)) return { n, mgdl: null }; const c = sfloat(v.getUint16(i, true)); return { n, mgdl: Math.round(f & 4 ? c * 18015.6 : c * 100000) };
}
/** En qué zona cae un pulso, con las zonas del informe. */
export function zonaDe(lpm, z) {
  if (!z?.zonas) return null; const { ligera, moderada, vigorosa } = z.zonas, tope = z.techo === "moderada" ? moderada[1] : vigorosa[1];
  if (z.limiteDai && lpm >= z.limiteDai) return "max"; if (lpm > tope) return "max"; if (lpm >= vigorosa[0] && z.techo !== "moderada") return "vigorosa"; if (lpm >= moderada[0]) return "moderada"; return lpm >= ligera[0] ? "ligera" : "reposo";
}
/** Va sumando latidos: { n, suma, max, seg por zona }. */
export function sumar(e, lpm, zona, dt) { e.n++; e.suma += lpm; e.max = Math.max(e.max, lpm); e.seg += dt; if (zona) e.zonas[zona] = (e.zonas[zona] || 0) + dt; return e; }
const nuevo = () => ({ n: 0, suma: 0, max: 0, seg: 0, zonas: {} });

const CSS = `
.pu-vivo { display: grid; justify-items: center; gap: 4px; margin: 6px 0 14px; padding: 18px 14px; border-radius: var(--r-md); border: 2px solid var(--line-strong); background: var(--surface-2); text-align: center; }
.pu-vivo[data-z="moderada"], .pu-vivo[data-z="vigorosa"] { border-color: var(--ok, var(--accent)); } .pu-vivo[data-z="ligera"] { border-color: var(--accent); } .pu-vivo[data-z="max"] { border-color: var(--alerta); background: var(--alerta-soft); color: var(--alerta-ink); }
.pu-n { font: 800 clamp(4.5rem, 24vw, 7.5rem)/1 var(--mono); font-variant-numeric: tabular-nums; }
.pu-z { font-weight: 800; font-size: var(--t5); }
.pu-esc { position: relative; width: min(420px, 100%); height: 14px; margin-top: 10px; display: flex; border-radius: 999px; overflow: hidden; }
.pu-esc i { flex: 1; } .pu-esc i:nth-child(1) { background: var(--line-strong); } .pu-esc i:nth-child(2) { background: color-mix(in srgb, var(--accent) 45%, var(--surface)); } .pu-esc i:nth-child(3) { background: var(--ok, var(--accent)); } .pu-esc i:nth-child(4) { background: var(--precaucion); } .pu-esc i:nth-child(5) { background: var(--alerta); }
.pu-ag { width: min(420px, 100%); height: 12px; position: relative; } .pu-ag::before { content: ""; position: absolute; left: var(--p, 0%); translate: -50% 0; border: 7px solid transparent; border-bottom: 10px solid var(--fg); border-top: 0; transition: left .6s; }
.pu-gr { width: 100%; height: 70px; } .pu-gr path { fill: none; stroke: var(--accent); stroke-width: 2; }
@media screen and (prefers-reduced-motion: no-preference) { html:not(.pa-quieto) .pu-cor { animation: pu-lat var(--lat, 1s) ease-in-out infinite; } }
.pu-cor { width: 26px; height: 26px; color: var(--alerta); } @keyframes pu-lat { 15% { scale: 1.25; } 40% { scale: 1; } }
@media (prefers-reduced-motion: reduce) { .pu-ag::before { transition: none; } }
`;
let V = null, A = null, D = null, E = null, Z = null, serie = [], ult = null, R = null, bloqueo = null, altoDesde = 0, avisado = 0, tel = null;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const disponible = () => !!navigator.bluetooth?.requestDevice;
async function conectar(servicio, caracteristica, oye, { indica = true } = {}) {
  const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [servicio] }], optionalServices: ["battery_service"] });
  const abre = async () => { const s = await dev.gatt.connect(), sv = await s.getPrimaryService(servicio), ch = await sv.getCharacteristic(caracteristica); ch.addEventListener("characteristicvaluechanged", (e) => oye(e.target.value)); if (indica) await ch.startNotifications(); return { s, sv, ch }; };
  return { dev, ...(await abre()), abre };
}
async function pulso() {
  prepara();
  try {
    D = { tipo: "pulso", ...(await conectar("heart_rate", "heart_rate_measurement", llega)) };
  } catch (e) { D = null; A.toast(tx(e?.name === "NotFoundError" ? "cancelado" : "error"), { ms: 6000 }); return; }
  E = nuevo(); serie = []; ult = null; R = null; altoDesde = 0;
  D.dev.addEventListener("gattserverdisconnected", async () => { if (!D || D.fin) return; A.toast(tx("perdido"), { ms: 4000 }); for (let i = 0; i < 5 && D && !D.fin; i++) { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); try { Object.assign(D, await D.abre()); return; } catch { /* otra vez */ } } });
  try { const b = await (await D.s.getPrimaryService("battery_service")).getCharacteristic("battery_level"); D.bat = (await b.readValue()).getUint8(0); } catch { /* no todos la dan */ }
  try { bloqueo = await navigator.wakeLock?.request?.("screen"); } catch { /* sin bloqueo */ }
  pintar();
}
function llega(v) {
  const p = leePulso(v), ahora = performance.now(); if (!D || p.lpm < 25 || p.lpm > 240) { if (p.contacto === false) avisoContacto(); return; }
  const dt = ult ? Math.min(5, (ahora - ult) / 1000) : 1; ult = ahora;
  const z = zonaDe(p.lpm, Z); sumar(E, p.lpm, z, dt); serie.push(p.lpm); if (serie.length > 600) serie.shift();
  // por encima de su techo más de 12 s seguidos: señal y aviso (como mucho, uno por minuto)
  if (z === "max") { altoDesde ||= ahora; if (ahora - altoDesde > 12000 && ahora - avisado > 60000) { avisado = ahora; suena("aviso"); A.cargarVoz?.().then?.((V2) => { V2.on = true; V2.decir([{ t: tx("baje"), lang: document.documentElement.lang || "es-ES" }]); }).catch?.(() => {}); } } else altoDesde = 0;
  vivo(p, z);
}
const avisoContacto = () => { const x = V.cu.querySelector("#pu-aviso"); if (x) { x.hidden = false; x.textContent = tx("contacto"); } };
function vivo(p, z) {
  const c = V.cu.querySelector("#pu-vivo"); if (!c) return;
  c.dataset.z = z || ""; c.style.setProperty("--lat", (60 / p.lpm).toFixed(2) + "s");
  c.querySelector(".pu-n").textContent = p.lpm; const zz = c.querySelector(".pu-z"); if (zz) zz.textContent = z ? tx("z_" + z) : "";
  const ag = c.querySelector(".pu-ag"); if (ag && Z.zonas) { const { ligera, moderada, vigorosa } = Z.zonas, lim = [40, ligera[0], moderada[0], vigorosa[0], vigorosa[1], vigorosa[1] + 25]; let i = 0; while (i < 4 && p.lpm >= lim[i + 1]) i++; ag.style.setProperty("--p", `${Math.min(100, Math.max(0, (i + (p.lpm - lim[i]) / (lim[i + 1] - lim[i])) * 20))}%`); }
  const av = V.cu.querySelector("#pu-aviso"); if (av) { av.hidden = !(altoDesde && performance.now() - altoDesde > 12000); if (!av.hidden) av.innerHTML = `<b>${tx("baje")}.</b> ${tx("baje_x")}`; }
  V.cu.querySelector("#pu-t").textContent = mmss(E.seg); V.cu.querySelector("#pu-m").textContent = Math.round(E.suma / E.n); V.cu.querySelector("#pu-x").textContent = E.max;
  const g = V.cu.querySelector(".pu-gr path"); if (g && serie.length > 2) { const l = serie.slice(-180), a = Math.min(...l) - 4, b = Math.max(...l) + 4; g.setAttribute("d", "M" + l.map((v, i) => `${(i / (l.length - 1) * 300).toFixed(1)} ${(66 - (v - a) / (b - a) * 60).toFixed(1)}`).join("L")); }
}
async function fin() {
  if (!D) return; const d = D; d.fin = true; D = null; try { d.dev.gatt.disconnect(); } catch { /* ya estaba */ }
  bloqueo?.release?.().catch?.(() => {}); bloqueo = null;
  if (E?.n > 5) { suena("fin"); R = { media: Math.round(E.suma / E.n), max: E.max, seg: Math.round(E.seg), zona: Math.round(((E.zonas.moderada || 0) + (E.zonas.vigorosa || 0) + (E.zonas.max || 0)) / 60), ult: serie.at(-1) }; }
}
async function medidor(tipo) {
  tel = null; R = null;
  const [sv, ch, lee] = tipo === "ta" ? ["blood_pressure", "blood_pressure_measurement", leeTension] : ["glucose", "glucose_measurement", leeGlucosa];
  let mejor = null;
  try {
    D = { tipo, ...(await conectar(sv, ch, (v) => { const x = lee(v); if (tipo === "glu") { if (x.mgdl == null || (mejor && x.n < mejor.n)) return; mejor = x; } else if (x.sis == null) return; tel = { tipo, ...x }; suena("una"); pintar(); })) };
    // el glucómetro no manda nada hasta que se le pide: «dame el último registro» (RACP: 0x01 informar, 0x06 último)
    if (tipo === "glu") { const r = await D.sv.getCharacteristic("record_access_control_point"); await r.startNotifications(); await r.writeValue(new Uint8Array([1, 6])); }
  } catch (e) { D = null; A.toast(tx(e?.name === "NotFoundError" ? "cancelado" : "error"), { ms: 6000 }); }
  pintar();
}
/** Los números leídos pasan a «Números antes de entrenar» ya escritos. */
function aNumeros() { const v = tel.tipo === "ta" ? { sis: tel.sis, dia: tel.dia, pulso: tel.pulso } : { glucosa: tel.mgdl }; V.d.close(); A.abrir("numeros", JSON.stringify(v)); }
function pintar() {
  const cifra = (x, l) => `<div><b>${x}</b><small>${l}</small></div>`;
  if (D?.tipo === "pulso") {
    const inval = Z.metodo === "rpe";
    V.cu.innerHTML = `<div class="pu-vivo" id="pu-vivo"><svg class="pu-cor" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-8-5-8-11.200A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 8 2.800C20 16 12 21 12 21z"/></svg><span class="pu-n" role="timer" aria-live="off">–</span><small>${tx("lpm")}</small>${inval ? "" : `<span class="pu-z" role="status"></span><span class="pu-esc" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="pu-ag" aria-hidden="true"></span>`}</div>
      <p class="vn-aviso rojo" id="pu-aviso" role="alert" hidden></p>
      ${inval ? `<p class="vn-aviso">${tx("invalida", { x: esc(Z.motivos.slice(0, 3).join(", ")) || "—" })}</p>` : Z.limiteDai ? `<p class="vn-aviso">${tx("dai", { n: Z.limiteDai })}</p>` : Z.techo === "moderada" ? `<p class="vn-aviso">${tx("techo")}</p>` : ""}
      <div class="vn-cifras"><div><b id="pu-t">0:00</b><small>${tx("tiempo")}</small></div><div><b id="pu-m">–</b><small>${tx("media")}</small></div><div><b id="pu-x">–</b><small>${tx("max")}</small></div></div>
      <svg class="pu-gr" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true"><path d=""/></svg>
      <div class="vn-acc"><button type="button" class="btn" data-a="fin">${tx("parar")}</button></div>${D.bat != null ? `<p class="vn-nota">${tx("bateria", { n: D.bat })}</p>` : ""}`;
    return;
  }
  const res = R ? `<div class="vn-caja" role="status"><b>${tx("resumen")}</b><div class="vn-cifras">${cifra(mmss(R.seg), tx("tiempo"))}${cifra(R.media, tx("media"))}${cifra(R.max, tx("max"))}${Z.metodo === "fc" ? cifra(R.zona + " min", tx("en_zona")) : ""}</div><div class="vn-acc"><button type="button" class="btn" data-a="guardar">${tx("guardar")}</button></div></div>` : "";
  const med = tel ? `<div class="vn-caja" role="status"><b>${tx(tel.tipo === "ta" ? "ta_l" : "glu_l")}</b><div class="vn-cifras">${tel.tipo === "ta" ? cifra(`${tel.sis}/${tel.dia}`, "mmHg") + (tel.pulso ? cifra(tel.pulso, tx("pulso_l")) : "") : cifra(num(tel.mgdl), "mg/dL")}</div><div class="vn-acc"><button type="button" class="btn" data-a="numeros">${tx("numeros")}</button></div><p class="vn-nota">${tx("tranquilo")}</p></div>` : D ? `<p class="vn-aviso" role="status">${tx("mide")}</p>` : "";
  V.cu.innerHTML = `<p class="vn-intro">${tx("intro")}</p>${disponible() ? "" : `<p class="vn-aviso">${tx("no")}</p>`}${res}${med}
    <div class="vn-acc">${[["pulso", "c_pulso", "btn"], ["ta", "c_ta", "btn-sec"], ["glu", "c_glu", "btn-sec"]].map(([a, k, c]) => `<button type="button" class="${c}" data-a="${a}"${disponible() ? "" : " disabled"}>${tx(k)}</button>`).join("")}</div>`;
}
function apuntarDiario() {
  const d = A.leerDiario(), x = d.filter((s) => s.fecha === A.hoyISO()).at(-1); if (!x) { A.toast(tx("sin_ses"), { ms: 5000 }); return; }
  x.const = { ...(x.const || {}), fc: R.ult }; A.escribirDiario(d); A.render(); A.toast(tx("guardado"), { ms: 3000 });
}
function clic(ev, b) {
  const a = b.dataset.a;
  if (a === "pulso") pulso(); else if (a === "ta" || a === "glu") medidor(a); else if (a === "fin") fin().then(pintar); else if (a === "guardar") apuntarDiario(); else if (a === "numeros") aNumeros();
}
export function abrir(api) {
  A = api; V ||= ventana({ id: "pulso", css: CSS, clic, alCerrar: () => { fin(); tel = null; R = null; } });
  Z = zonaIntensidad(A.res(), A.ctxActual(), { fcReposo: A.estado.fcReposo }); pintar(); V.abre(tx("titulo"), A.cerrar());
}
