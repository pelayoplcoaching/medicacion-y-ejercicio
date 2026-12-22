/* Lo que la aplicación hace sin que se note (tercera tanda, 27 y 30). Se carga unos segundos después de abrir.
   - Espejo: segunda copia de todo lo guardado, cifrada con una clave que no sale del navegador, en IndexedDB. Si localStorage se vacía o se
     estropea, ofrece recuperarlo. No sustituye a la copia cifrada: si se borran los datos del navegador, se van las dos.
   - Copia automática: con la contraseña puesta una vez se guarda la clave derivada (no la contraseña) y cada semana se escribe el archivo
     .pauta en la carpeta elegida (Chrome y Edge de ordenador) o se deja a un toque (móviles). Es el mismo formato que «Crear copia cifrada».
   - Recordatorio: deja en IndexedDB lo que el service worker necesita para avisar con la aplicación cerrada (sincronización periódica de
     Chrome con la app instalada) y pone o quita el punto del icono. */
import { lee, pon, quita } from "./almacen.js?v=202612221420";
import { textos } from "./ventana.js?v=202612221420";

const TXT = {
  es: { rec: "Falta su lista en este navegador, pero hay una copia interna del {f} con {n} medicamentos.", rec_si: "Recuperar", hecho: "Recuperado.", copia_ok: "Copia de la semana guardada en su carpeta." },
  en: { rec: "Your list is missing from this browser, but there is an internal copy from {f} with {n} medicines.", rec_si: "Restore", hecho: "Restored.", copia_ok: "This week's copy has been saved in your folder." },
  ca: { rec: "Falta la vostra llista en aquest navegador, però hi ha una còpia interna del {f} amb {n} medicaments.", rec_si: "Recupera", hecho: "Recuperat.", copia_ok: "Còpia de la setmana desada a la vostra carpeta." },
  gl: { rec: "Falta a súa lista neste navegador, pero hai unha copia interna do {f} con {n} medicamentos.", rec_si: "Recuperar", hecho: "Recuperado.", copia_ok: "Copia da semana gardada no seu cartafol." },
  eu: { rec: "Zure zerrenda falta da nabigatzaile honetan, baina {f}(e)ko barne-kopia bat dago, {n} sendagairekin.", rec_si: "Berreskuratu", hecho: "Berreskuratuta.", copia_ok: "Asteko kopia zure karpetan gorde da." },
};
const tx = textos(TXT);
const b64 = (buf) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const cifra = async (key, txt) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv, data: await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(txt)) }; };
const todo = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith("medex.")) o[k] = localStorage.getItem(k); } return o; };
const cuantos = (o) => { try { const e = JSON.parse(o["medex.estado"] || "{}"); return e.ejemplo ? 0 : (e.meds || []).length; } catch { return 0; } };

let ultimo = "";
/** Escribe el espejo si algo ha cambiado desde la última vez. Devuelve true si lo ha escrito. */
export async function espejar() {
  if (!globalThis.crypto?.subtle || !globalThis.indexedDB) return false;
  const o = todo(), txt = JSON.stringify(o); if (txt === ultimo) return false;
  let clave = await lee("clave"); if (!clave) { clave = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); if (!(await pon("clave", clave))) return false; }
  const ok = await pon("espejo", { f: Date.now(), n: cuantos(o), ...(await cifra(clave, txt)) }); if (ok) ultimo = txt; return ok;
}
/** Hay espejo con medicación y aquí no queda nada: { f, n }. Quien vació la lista a propósito tiene «medex.estado», así que no se le ofrece. */
export async function perdido() { if (localStorage.getItem("medex.estado") != null) return null; const e = await lee("espejo"); return e?.n ? { f: e.f, n: e.n } : null; }
export async function recuperar() {
  const e = await lee("espejo"), k = await lee("clave"); if (!e || !k) return false;
  const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: e.iv }, k, e.data))); for (const [a, b] of Object.entries(o)) if (a.startsWith("medex.")) localStorage.setItem(a, b); return true;
}
export const fechaEspejo = async () => (await lee("espejo"))?.f || null;

/* ---------- copia automática con contraseña ---------- */
export async function ponContrasena(pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return pon("copia", { salt, key: await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 250000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]), carpeta: null, ult: 0 });
}
export const estadoCopia = () => lee("copia");
export const olvidaCopia = () => quita("copia");
/** El archivo .pauta (mismo formato que js/ocasional.js: se restaura con la contraseña de siempre). */
export async function archivoCopia(c, empaquetar) {
  const r = await cifra(c.key, JSON.stringify(empaquetar()));
  return new Blob([JSON.stringify({ app: "pauta-activa", formato: "copia-cifrada", v: 1, fecha: new Date().toISOString(), kdf: { alg: "PBKDF2-SHA256", it: 250000 }, cifrado: "AES-GCM-256", salt: b64(c.salt), iv: b64(r.iv), data: b64(r.data) })], { type: "application/json" });
}
export async function elegirCarpeta() { const c = await lee("copia"); if (!c) return false; c.carpeta = await showDirectoryPicker({ mode: "readwrite", id: "pauta-activa" }); return pon("copia", c); }
/** Escribe la copia en la carpeta. pide: si puede preguntar el permiso (solo tras un toque). */
export async function copiaEnCarpeta(empaquetar, pide = false) {
  const c = await lee("copia"); if (!c?.carpeta) return false;
  let p = await c.carpeta.queryPermission({ mode: "readwrite" }); if (p !== "granted" && pide) p = await c.carpeta.requestPermission({ mode: "readwrite" }); if (p !== "granted") return false;
  const f = await c.carpeta.getFileHandle(`pauta-activa-${new Date().toISOString().slice(0, 7)}.pauta`, { create: true }), w = await f.createWritable(); await w.write(await archivoCopia(c, empaquetar)); await w.close();
  c.ult = Date.now(); await pon("copia", c); return true;
}
export async function anotaCopia() { const c = await lee("copia"); if (c) { c.ult = Date.now(); await pon("copia", c); } }

/* ---------- recordatorio con la aplicación cerrada ---------- */
/** Lo que el service worker necesita, sin nada clínico: los días, la hora y el texto del aviso. */
export function datosRecordatorio({ aviso, plan, hecho, hoy, textoDe }) { return { on: !!aviso.on, hora: aviso.hora || "18:00", hecho: hecho ? hoy : null, dias: Array.from({ length: 7 }, (_, d) => (plan[d] && plan[d] !== "descanso" ? textoDe(plan[d]) : null)) }; }
export async function sincroniza(A) {
  const aviso = A.leerAviso(), hoy = A.hoyISO(), hecho = A.leerDiario().some((x) => x.fecha === hoy), plan = A.planActual(), r = datosRecordatorio({ aviso, plan, hecho, hoy, textoDe: A.textoAviso });
  const antes = await lee("recordatorio"); await pon("recordatorio", { ...r, ultimo: antes?.ultimo || null });
  const [h, m] = r.hora.split(":").map(Number), ahora = new Date(), pasada = ahora.getHours() * 60 + ahora.getMinutes() >= h * 60 + m;
  try { if (r.on && r.dias[ahora.getDay()] && !hecho && pasada) await navigator.setAppBadge?.(1); else await navigator.clearAppBadge?.(); } catch { /* sin punto en el icono */ }
  return periodica(r.on && A.estado.meds.length > 0);
}
/** Registra (o quita) la comprobación periódica. «si», «no» (el navegador no la deja aún) o «nunca» (no existe aquí). */
export async function periodica(on) {
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.(); if (!reg?.periodicSync) return "nunca";
    if (!on) { await reg.periodicSync.unregister("recordatorio"); return "no"; }
    if ((await navigator.permissions.query({ name: "periodic-background-sync" })).state !== "granted") return "no";
    await reg.periodicSync.register("recordatorio", { minInterval: 4 * 3600e3 }); return "si";
  } catch { return "no"; }
}
/** Arranque: ofrecer recuperar, espejo al salir o al cabo de un rato, copia de la semana y recordatorio. */
export async function arranca(A) {
  const p = await perdido().catch(() => null);
  if (p) A.toast(tx("rec", { n: p.n, f: new Date(p.f).toLocaleDateString() }), { accion: tx("rec_si"), ms: 30000, onAccion: async () => { if (await recuperar()) { A.toast(tx("hecho"), { ms: 2000 }); setTimeout(() => location.reload(), 500); } } });
  else espejar().catch(() => {});
  const cada = () => { if (localStorage.getItem("medex.estado") != null) espejar().catch(() => {}); sincroniza(A).catch(() => {}); };
  document.addEventListener("visibilitychange", cada); setInterval(cada, 60e3); sincroniza(A).catch(() => {});
  const c = await lee("copia"); if (c?.carpeta && A.estado.meds.length && Date.now() - (c.ult || 0) > 7 * 864e5) import("./ocasional.js?v=202612221420").then((O) => copiaEnCarpeta(O.empaquetarTodo)).then((ok) => { if (ok) { A.ponerNum("medex.ultima_copia", Date.now()); A.toast(tx("copia_ok"), { ms: 4000 }); } }).catch(() => {});
}
