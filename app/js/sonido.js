/* Sonidos propios (tercera tanda, 38): señales cortas y siempre iguales para que se entiendan sin mirar la pantalla.
   Se generan en el momento (nada que descargar). Los navegadores solo dejan sonar tras un toque: prepara() va dentro de ese toque. */
let c = null;
const NOTAS = { // [frecuencia, inicio en s, duración en s, volumen]
  cuenta: [[523, 0, 0.09, 0.16]],
  empieza: [[523, 0, 0.12, 0.2], [784, 0.13, 0.26, 0.24]],
  mitad: [[659, 0, 0.1, 0.18], [659, 0.18, 0.1, 0.18]],
  cambio: [[784, 0, 0.1, 0.2], [587, 0.12, 0.16, 0.18]],
  fin: [[784, 0, 0.14, 0.22], [659, 0.16, 0.14, 0.2], [523, 0.32, 0.34, 0.22]],
  logro: [[523, 0, 0.12, 0.2], [659, 0.1, 0.12, 0.2], [784, 0.2, 0.12, 0.22], [1047, 0.32, 0.42, 0.24]],
  una: [[880, 0, 0.06, 0.16]],
  aviso: [[330, 0, 0.22, 0.24], [330, 0.32, 0.22, 0.24]],
};
export const SONIDOS = Object.keys(NOTAS);
/** Vibración que acompaña a cada señal (Android): se nota con el móvil en la mano o en el bolsillo. */
export const VIBRA = { cuenta: 20, empieza: [60, 50, 140], mitad: [50, 90, 50], cambio: [90, 60, 40], fin: [200, 90, 90, 90, 90], logro: [40, 40, 40, 40, 40, 40, 160], una: 15, aviso: [220, 120, 220] };
export const activo = () => { try { return localStorage.getItem("medex.sonido") !== "0"; } catch { return true; } };
export const ponActivo = (on) => { try { localStorage.setItem("medex.sonido", on ? "1" : "0"); } catch { /* da igual */ } };
export function prepara() { if (navigator.webdriver || !activo()) return; try { c ||= new (window.AudioContext || window.webkitAudioContext)(); if (c.state === "suspended") c.resume(); } catch { c = null; } }
export function suena(id, { vibra = true } = {}) {
  if (navigator.webdriver) (window.__paSon ||= []).push(id);
  if (!activo()) return; // un solo interruptor para sonidos y vibraciones («En su móvil»)
  if (vibra) try { navigator.vibrate?.(VIBRA[id] || 20); } catch { /* sin vibración */ }
  if (!c || !NOTAS[id]) return;
  const t0 = c.currentTime + 0.01;
  for (const [f, ini, dur, vol] of NOTAS[id]) {
    // dos osciladores (fundamental y octava suave) con ataque blando: suena a campanilla, no a pitido
    for (const [k, v] of [[1, vol], [2, vol * 0.22]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.value = f * k;
      g.gain.setValueAtTime(0.0001, t0 + ini); g.gain.exponentialRampToValueAtTime(v, t0 + ini + 0.014); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur + 0.12);
      o.connect(g).connect(c.destination); o.start(t0 + ini); o.stop(t0 + ini + dur + 0.16);
    }
  }
}
