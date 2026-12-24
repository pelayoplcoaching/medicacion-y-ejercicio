/* «Su medicación en el cuerpo», en 3D (tercera tanda, 33): figura de cristal con los órganos dentro. Cada zona con medicamentos se enciende; al
   elegir una, la figura gira para enseñarla. Es un dibujo orientativo, no un atlas: lo que importa es dónde actúa cada cosa.
   Los once puntos y su contenido son los de js/cuerpo.js; esto solo los dibuja. montar() devuelve null si no hay WebGL. */
import { escena, postura, esqueleto, V } from "./figura.js?v=202612241657";
import { estilo, quieto } from "./ventana.js?v=202612241657";
const P = postura({ n: { f: [0, 0.08, 0.13] }, f: { f: [0, 0.08, -0.13] }, bn: { h: [0.05, 0.9, 0.42], e: [-1, -0.2, 0.6] }, bf: { h: [0.05, 0.9, -0.42], e: [-1, -0.2, -0.6] } });
delete P.bn.l; delete P.bf.l;
const S0 = esqueleto(P), en = (d, u, l) => V.s(S0.cad, V.s(V.s(V.e(S0.e0.del, d), V.e(S0.e0.up, u)), V.e(S0.e0.lado, l))); // delante, arriba, a su derecha
const GRIS = [0.66, 0.64, 0.80];
/** Zonas: color, dónde se apunta (para el botón), hacia qué lado sale el botón y desde dónde se ve mejor. */
const Z = {
  cerebro: { c: [1, 0.55, 0.66], p: V.s(S0.cabeza, [0, 0.04, 0]), s: 1, y: 60 }, defensas: { c: [0.36, 0.82, 0.55], p: V.s(S0.cue, [0.03, 0.03, 0.05]), s: -1, y: 90 },
  corazon: { c: [0.93, 0.2, 0.3], p: en(0.05, 0.345, -0.025), s: 1, y: 80 }, higado: { c: [0.74, 0.3, 0.2], p: en(0.035, 0.235, 0.055), s: -1, y: 105 }, azucar: { c: [1, 0.76, 0.25], p: en(0.02, 0.175, -0.03), s: 1, y: 90 },
  rinon: { c: [0.8, 0.24, 0.42], p: en(-0.05, 0.145, 0.062), s: -1, y: -90 }, piel: { c: [1, 0.72, 0.42], p: V.m(S0.brazo_f.m, S0.brazo_f.b, 0.35), s: 1, y: 90 }, sangre: { c: [0.9, 0.16, 0.2], p: V.m(S0.brazo_n.r, S0.brazo_n.m, 0.9), s: -1, y: 90 },
  hueso: { c: [0.98, 0.94, 0.8], p: V.m(S0.pierna_f.r, S0.pierna_f.m, 0.5), s: 1, y: 60 }, musculo: { c: [1, 0.46, 0.2], p: V.m(S0.pierna_n.r, S0.pierna_n.m, 0.62), s: -1, y: 110 }, tendon: { c: [0.95, 0.9, 0.62], p: V.s(S0.pierna_f.b, [-0.04, 0.1, 0]), s: 1, y: -60 },
};
export const ZONAS3D = Object.keys(Z);
function organos(M, S, E) {
  const c = (id, k = 1) => { const z = Z[id], on = E.con.has(id), q = on ? z.c : GRIS, b = E.zona === id ? 1.18 : on ? 1 : 0.92, foco = E.zona && E.zona !== id ? 0.55 : 0; return q.map((x, i) => Math.min(1, (x * (1 - foco) + GRIS[i] * foco) * b * k)); }, bola = (id, o, a, b, d, k, giro = 0) => { const X = [0, Math.sin(giro), Math.cos(giro)], Y = [0, Math.cos(giro), -Math.sin(giro)]; M.bola(o, V.e(X, a), V.e(Y, b), [d, 0, 0], c(id, k), 10); };
  const lat = E.zona === "corazon" || E.con.has("corazon") ? 1 + 0.07 * Math.max(0, Math.sin(E.t * 6.6)) ** 3 : 1;
  for (const s of [1, -1]) bola("cerebro", V.s(S.cabeza, [-0.004, 0.034, 0.026 * s]), 0.028, 0.046, 0.066, s > 0 ? 1 : 0.95);
  bola("cerebro", V.s(S.cabeza, [-0.045, -0.012, 0]), 0.03, 0.02, 0.026, 0.9);
  bola("corazon", en(0.045, 0.34, -0.022), 0.04 * lat, 0.055 * lat, 0.038 * lat, 1, -0.45); M.barra(en(0.045, 0.385, 0), en(0.03, 0.43, 0.012), 0.013, c("corazon", 0.85));
  bola("higado", en(0.03, 0.24, 0.055), 0.078, 0.034, 0.05, 1, 0.28); bola("azucar", en(0.01, 0.178, -0.022), 0.066, 0.014, 0.017, 1, 0.22); bola("azucar", en(0.014, 0.172, 0.036), 0.02, 0.02, 0.018);
  for (const s of [1, -1]) { bola("rinon", en(-0.055, 0.15, 0.062 * s), 0.021, 0.04, 0.018, 1, 0.12 * s); }
  const pi = [S.pierna_n, S.pierna_f], br = [S.brazo_n, S.brazo_f]; // vasos: de la aorta a brazos y piernas
  const ao = en(-0.015, 0.42, 0), ab = en(-0.015, 0.06, 0); M.barra(ao, ab, 0.008, c("sangre")); M.barra(ao, V.s(S.cabeza, [-0.01, -0.07, 0.02]), 0.005, c("sangre")); for (const g of pi) { M.barra(ab, V.s(g.r, [-0.012, 0, 0]), 0.006, c("sangre")); M.barra(V.s(g.r, [-0.012, 0, 0]), V.s(g.m, [-0.012, 0, 0]), 0.005, c("sangre")); M.barra(V.s(g.m, [-0.012, 0, 0]), V.s(g.b, [-0.004, 0.03, 0]), 0.004, c("sangre")); } for (const g of br) { M.barra(ao, g.r, 0.005, c("sangre")); M.barra(g.r, g.m, 0.0045, c("sangre")); M.barra(g.m, g.b, 0.004, c("sangre")); }
  for (const g of pi) { const a = V.s(g.r, [0.006, 0, 0]), b = V.m(g.r, g.m, 0.97), k = c("hueso"); M.barra(V.s(a, [0.008, -0.03, 0]), V.s(b, [0.01, 0, 0]), 0.0125, k); M.bola(a, [0, 0, 0.022], [0, 0.022, 0], [0.022, 0, 0], k, 8); M.bola(V.s(b, [0.01, 0, 0]), [0, 0, 0.026], [0, 0.018, 0], [0.022, 0, 0], k, 8); }
  for (const g of pi) { const u = V.n(V.r(g.m, g.r)); M.bola(V.s(V.m(g.r, g.m, 0.52), [0.05, 0, 0]), [0, 0, 0.032], V.e(u, 0.12), [0.018, 0, 0], c("musculo"), 10); M.bola(V.s(V.m(g.m, g.b, 0.3), [-0.036, 0, 0]), [0, 0, 0.028], V.e(V.n(V.r(g.b, g.m)), 0.09), [0.018, 0, 0], c("musculo", 0.94), 10); M.barra(V.s(V.m(g.m, g.b, 0.6), [-0.034, 0, 0]), V.s(g.b, [-0.05, -0.02, 0]), 0.0075, c("tendon")); }
  for (const s of [1, -1]) for (const q of [V.s(S.cue, [0.012, 0.045, 0.042 * s]), V.s(S.cue, [0.02, 0.018, 0.052 * s]), en(0.01, 0.36, 0.135 * s), en(0.06, -0.02, 0.09 * s)]) M.bola(q, [0, 0, 0.0115], [0, 0.0115, 0], [0.0115, 0, 0], c("defensas"), 6);
}
const CSS = `
#cuerpo .ficha-cuerpo:has(.tresd) > .mh-banda { display: none; }
.cp-fig.tresd { width: 100%; aspect-ratio: auto; height: 420px; } .cp-3d { position: absolute; inset: 0; } .cp-3d canvas { width: 100%; height: 100%; display: block; touch-action: pan-y; cursor: grab; } .cp-3d svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; } .cp-3d line { stroke: var(--line-strong); stroke-width: 1.2; } .cp-3d line.con { stroke: var(--accent); stroke-width: 1.6; }
@media (max-width: 759px) { .cp-cuerpo:has(.tresd) { grid-template-columns: minmax(0, 1fr); } }
@media (min-width: 760px) { .cp-cuerpo:has(.tresd) { grid-template-columns: 250px 190px minmax(0, 1fr); gap: 14px; } #cuerpo .cp-det h3 { font-size: var(--t4); overflow-wrap: anywhere; } .cp-fig.tresd { height: 470px; } }
`;
const oscuro = () => { const t = document.documentElement.dataset.theme; return t === "dark" || t === "contrast" || ((!t || t === "auto") && matchMedia("(prefers-color-scheme: dark)").matches); };
export function montar() {
  estilo("cp3-css", CSS); const nodo = document.createElement("div"); nodo.className = "cp-3d"; nodo.innerHTML = `<canvas aria-hidden="true"></canvas><svg aria-hidden="true"></svg>`; const cv = nodo.querySelector("canvas"), svg = nodo.querySelector("svg");
  const E = escena(cv, { yaw: 90, pitch: 4, dist: 4.05, centro: [0, 0.87, 0], oscuro: oscuro(), cristal: { color: [0.72, 0.66, 1], dentro: (M, S, e) => organos(M, S, e) } }); if (!E) return null;
  Object.assign(E.E, { con: new Set(), zona: null, t: 0 }); E.pon(P); let vivo = true, yaw = 90, meta = null, antes = 0, dedo = null, sucio = true;
  const lineas = () => { const f = nodo.parentElement; if (!f) return; const w = cv.clientWidth; let h = ""; const pos = Object.entries(Z).map(([id, z]) => { const [x, y] = E.proyecta(z.p); return { id, x, y, lado: x < w / 2 - 2 ? -1 : x > w / 2 + 2 ? 1 : z.s }; }).map((q) => ({ ...q, bx: q.lado < 0 ? 26 : w - 26, by: q.y }));
    for (const l of [-1, 1]) { const g = pos.filter((q) => q.lado === l).sort((a, b) => a.by - b.by); for (let i = 1; i < g.length; i++) if (g[i].by - g[i - 1].by < 34) g[i].by = g[i - 1].by + 34; const ex = (g.at(-1)?.by || 0) - (cv.clientHeight - 18); if (ex > 0) for (let i = g.length - 1; i >= 0; i--) { const tope = i === g.length - 1 ? cv.clientHeight - 18 : g[i + 1].by - 34; if (g[i].by > tope) g[i].by = tope; } }
    for (const q of pos) { const b = f.querySelector(`.cp-p[data-v="${q.id}"]`); if (b) { b.style.left = q.bx + "px"; b.style.top = q.by + "px"; } h += `<line class="${E.E.con.has(q.id) ? "con" : ""}" x1="${(q.bx - q.lado * 15).toFixed(1)}" y1="${q.by.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}"/>`; } svg.innerHTML = h; };
  const cuadro = (a) => { if (!vivo) return; requestAnimationFrame(cuadro); const dt = Math.min(0.1, (a - antes) / 1000 || 0); antes = a; if (!nodo.isConnected || !cv.clientWidth) return; const late = E.E.con.has("corazon") && !quieto(); if (late) { E.E.t += dt; sucio = true; }
    if (meta != null) { const d = meta - yaw; yaw = Math.abs(d) < 0.4 || quieto() ? meta : yaw + d * Math.min(1, dt * 5); if (yaw === meta) meta = null; E.gira(yaw); sucio = true; } if (!sucio) return; sucio = false; E.pinta(); lineas(); };
  cv.addEventListener("pointerdown", (ev) => { dedo = [ev.clientX, yaw]; cv.setPointerCapture?.(ev.pointerId); meta = null; }); cv.addEventListener("pointermove", (ev) => { if (!dedo) return; yaw = dedo[1] - (ev.clientX - dedo[0]) * 0.6; E.gira(yaw); sucio = true; }); for (const x of ["pointerup", "pointercancel"]) cv.addEventListener(x, () => { dedo = null; });
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { sucio = true; }) : null; ro?.observe(cv); requestAnimationFrame(cuadro);
  return { nodo, actualiza(con, zona) { E.E.con = new Set(con); if (zona && zona !== E.E.zona) { let d = Z[zona].y; while (d - yaw > 180) d -= 360; while (d - yaw < -180) d += 360; meta = d; } E.E.zona = zona; E.oscuro(oscuro()); sucio = true; }, quitar() { vivo = false; ro?.disconnect(); E.quitar(); } };
}
