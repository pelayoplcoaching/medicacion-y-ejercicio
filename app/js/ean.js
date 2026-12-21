/* Lector propio del código de barras de las cajas (EAN-13), para los móviles cuyo navegador no lo trae, como el iPhone (tercera tanda, 16). Mira varias
   líneas de cada fotograma, en horizontal y en vertical, y solo da por bueno un código si el dígito de control cuadra y se repite. */
const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"], PAR = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
const anchos = (s) => { const r = []; let n = 1; for (let i = 1; i <= s.length; i++) if (s[i] === s[i - 1]) n++; else { r.push(n); n = 1; } return r; };
const inv = (s) => [...s].map((c) => (c === "0" ? "1" : "0")).join(""), rev = (s) => [...s].reverse().join(""), AL = L.map(anchos), AG = L.map((s) => anchos(rev(inv(s)))), AR = L.map((s) => anchos(inv(s)));
/** Dígito que mejor encaja con cuatro barras. Pesa más la distancia entre bordes iguales (no la cambian el desenfoque ni la tinta corrida) que la anchura de cada barra. */
function digito(r, i, tablas) { const s = r[i] + r[i + 1] + r[i + 2] + r[i + 3], q = [0, 1, 2, 3].map((j) => (r[i + j] * 7) / s); let m = null, dm = 1.75; for (const [k, T] of tablas) for (let d = 0; d < 10; d++) { const t = T[d]; let e = Math.abs(q[0] + q[1] - t[0] - t[1]) + Math.abs(q[1] + q[2] - t[1] - t[2]); for (let j = 0; j < 4; j++) e += 0.3 * Math.abs(q[j] - t[j]); if (e < dm) { dm = e; m = [d, k, e]; } } return m; }
export function control(c) { let s = 0; for (let i = 0; i < 12; i++) s += Number(c[i]) * (i % 2 ? 3 : 1); return (10 - (s % 10)) % 10 === Number(c[12]); }
/** Bordes de la línea [posición, si pasa a oscuro], de dos maneras: por umbral local (aguanta sombras) y por la pendiente máxima (aguanta el desenfoque). */
function bordesUmbral(y) { const n = y.length, w = Math.max(8, Math.round(n / 24)), ac = new Float64Array(n + 1); for (let i = 0; i < n; i++) ac[i + 1] = ac[i] + y[i]; const u = (i) => { const a = Math.max(0, i - w), b = Math.min(n, i + w + 1); return (ac[b] - ac[a]) / (b - a); }, X = []; let ant = y[0] - u(0); for (let i = 1; i < n; i++) { const d = y[i] - u(i); if (d < 0 !== ant < 0) X.push([i - 1 + ant / (ant - d), d < 0]); ant = d; } return X; }
function bordesPendiente(y) { const n = y.length, g = new Float32Array(n); let mx = 0; for (let i = 1; i < n - 1; i++) { g[i] = y[i + 1] - y[i - 1]; mx = Math.max(mx, Math.abs(g[i])); } const X = [], min = mx * 0.09; let m = null; for (let i = 1; i < n - 1; i++) { const v = g[i], a = Math.abs(v); if (a < min) continue; if (m && v < 0 !== m[2] < 0) { X.push([m[0], m[2] < 0]); m = null; } if (!m || a > m[1]) { const p = Math.abs(g[i - 1]), q = Math.abs(g[i + 1]), c = p - 2 * a + q; m = [i + (c ? Math.max(-0.5, Math.min(0.5, (p - q) / (2 * c))) : 0), a, v]; } } if (m) X.push([m[0], m[2] < 0]); return X; }
function descifra(X) {
  for (let k = 0; k + 59 < X.length; k++) { if (!X[k][1]) continue; const mod = (X[k + 59][0] - X[k][0]) / 95; if (mod < 0.9) continue; const x = (i) => (X[k + i][0] - X[k][0]) / mod; // las guardas: 101 al principio y al final, 01010 en el centro
    if (Math.abs(x(2) - 2) > 0.7 || Math.abs(x(3) - 3) > 0.7 || Math.abs(x(27) - 45) > 1.2 || Math.abs(x(29) - 47) > 1.2 || Math.abs(x(32) - 50) > 1.2 || Math.abs(x(57) - 93) > 0.7) continue;
    const r = []; for (let j = 0; j < 59; j++) r.push(X[k + j + 1][0] - X[k + j][0]); let c = "", p = "", mal = false;
    for (let d = 0; d < 6 && !mal; d++) { const q = digito(r, 3 + d * 4, [["L", AL], ["G", AG]]); if (!q) mal = true; else { c += q[0]; p += q[1]; } } for (let d = 0; d < 6 && !mal; d++) { const q = digito(r, 32 + d * 4, [["R", AR]]); if (!q) mal = true; else c += q[0]; } const pr = PAR.indexOf(p); if (mal || pr < 0) continue; if (control(pr + c)) return pr + c; }
  return null;
}
/** Lee una línea de luminancias (0-255). Devuelve los trece dígitos o null. */
export function linea(y) { return y.length < 95 ? null : descifra(bordesUmbral(y)) || descifra(bordesPendiente(y)); }
/** Busca un código en una imagen RGBA: líneas a varias alturas, del derecho y del revés, y también de pie. */
export function leer({ data, width: W, height: H }) {
  const lum = (i) => (data[i] * 77 + data[i + 1] * 151 + data[i + 2] * 28) >> 8, prueba = (n, f) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = f(i); return linea(y) || linea(y.slice().reverse()); };
  for (const [largo, ancho, i4] of [[W, H, (a, b) => (b * W + a) * 4], [H, W, (a, b) => (a * W + b) * 4]]) for (let k = 0; k < 15; k++) { const b0 = Math.round(ancho * (0.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.055)); if (b0 < 2 || b0 > ancho - 3) continue; for (const pend of [0, 0.09, -0.09]) { const r = prueba(largo, (a) => { const b = Math.round(b0 + (a - largo / 2) * pend); return b < 1 || b > ancho - 2 ? 255 : (lum(i4(a, b - 1)) + lum(i4(a, b)) + lum(i4(a, b + 1))) / 3; }); if (r) return r; } }
  return null;
}
/** Con la misma interfaz que BarcodeDetector.detect(vídeo): da un código solo cuando sale igual dos veces seguidas. */
export function detector() { const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true }); let ant = null; return { async detect(v) { const w = v.videoWidth || v.width, h = v.videoHeight || v.height; if (!w) return []; const k = Math.min(1, 1280 / Math.max(w, h)); cv.width = Math.round(w * k); cv.height = Math.round(h * k); g.drawImage(v, 0, 0, cv.width, cv.height); const c = leer(g.getImageData(0, 0, cv.width, cv.height)), dos = c && c === ant; ant = c; return dos ? [{ rawValue: c }] : []; } }; }
