/* Almacén IndexedDB de la aplicación (tercera tanda, 26, 27 y 30): lo que tiene que poder leer el service worker con la aplicación
   cerrada (recordatorios, lo compartido) y el espejo de los datos. Una sola base, «pauta-activa», con el almacén «cosas» (clave → valor).
   sw.js abre la misma base con estas mismas constantes. */
export const BASE = "pauta-activa";
export const ALMACEN = "cosas";
const abre = () => new Promise((ok, ko) => { const r = indexedDB.open(BASE, 1); r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
async function con(modo, f) { const db = await abre(); try { return await new Promise((ok, ko) => { const t = db.transaction(ALMACEN, modo), q = f(t.objectStore(ALMACEN)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => ko(t.error); }); } finally { db.close(); } }
export const lee = (k) => con("readonly", (s) => s.get(k)).catch(() => undefined);
export const pon = (k, v) => con("readwrite", (s) => s.put(v, k)).then(() => true, () => false);
export const quita = (k) => con("readwrite", (s) => s.delete(k)).then(() => true, () => false);
