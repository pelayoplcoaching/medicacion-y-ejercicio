/* Figura en 3D (tercera tanda, 33 y 34): un maniquí hecho aquí mismo, sin librerías ni modelos que descargar. Cada postura son unas pocas
   medidas (cadera, inclinación del tronco, dónde están pies y manos); las rodillas y los codos se calculan solos (cinemática inversa), así que
   los pies no resbalan. Brazos, piernas y tronco son tubos que se deforman al doblarse; se pintan con WebGL y se pueden girar con el dedo.
   escena(canvas, opciones) → { pon(postura), pinta(), gira(yaw, pitch), musculos(lista), quitar() }. Unidades: metros; mira hacia +x; +y arriba. */
const { sin, cos, PI, hypot, min, max, abs, sqrt } = Math;
export const V = { s: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], r: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], e: (a, k) => [a[0] * k, a[1] * k, a[2] * k], p: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l: (a) => hypot(a[0], a[1], a[2]), n: (a) => { const m = hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; }, m: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] };
const G = PI / 180, suave = (x) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); };
/** Giro de v alrededor de un eje unitario. */
const rota = (v, k, a) => { const c = cos(a), s = sin(a), d = V.p(k, v) * (1 - c), x = V.x(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
/** Articulación intermedia (rodilla o codo) entre a y b con huesos la y lb, doblada hacia «polo». */
export function articula(a, b, la, lb, polo) {
  let d = V.r(b, a), L = V.l(d); const M = (la + lb) * 0.9995; if (L > M) { b = V.s(a, V.e(d, M / L)); d = V.r(b, a); L = M; } L = max(L, abs(la - lb) + 0.01);
  const u = V.n(d); let q = V.r(polo, V.e(u, V.p(polo, u))); if (V.l(q) < 1e-4) q = [u[1], -u[0], 0.001]; q = V.n(q);
  const x = (la * la - lb * lb + L * L) / (2 * L), h = sqrt(max(0, la * la - x * x)); return { m: V.s(a, V.s(V.e(u, x), V.e(q, h))), b, q, u };
}
export const MED = { cadera: 0.09, muslo: 0.42, pierna: 0.42, tronco: 0.47, hombro: 0.168, brazo: 0.27, antebrazo: 0.245, tobillo: 0.08 };
export const DE_PIE = { p: [0, 0.915, 0], t: 0, tl: 0, ty: 0, c: 0, h: 0, g: 0, n: { f: [0, 0.08, 0.1], a: 0, k: [1, 0, 0.12] }, f: { f: [0, 0.08, -0.1], a: 0, k: [1, 0, -0.12] }, bn: { h: [0.05, 0.86, 0.27], e: [-1, -0.2, 0.5] }, bf: { h: [0.05, 0.86, -0.27], e: [-1, -0.2, -0.5] } };
/** Completa una postura con lo que no dice (de pie, brazos a los lados). */
export function postura(o = {}) { const P = structuredClone(DE_PIE); for (const [k, v] of Object.entries(o)) P[k] = v && typeof v === "object" && !Array.isArray(v) ? { ...P[k], ...v } : v; if (P.p.length < 3) P.p = [...P.p, 0]; return P; }
export function mezcla(a, b, k) { if (typeof a === "number") return a + ((b ?? a) - a) * k; if (Array.isArray(a)) return a.map((x, i) => mezcla(x, b?.[i], k)); if (a && typeof a === "object") return Object.fromEntries(Object.keys(a).map((x) => [x, mezcla(a[x], b?.[x], k)])); return a; }
/** Puntos del cuerpo de una postura. En las manos, m es hacia dónde apuntan (si no, siguen al antebrazo), l va con el tronco (delante, arriba, al lado) y h está en un sitio fijo (se usa también para las pruebas y para colocar los objetos en las manos). */
export function esqueleto(P) {
  const lado0 = rota([0, 0, 1], [0, 1, 0], P.g * G), delante0 = V.x([0, 1, 0], lado0); // g: hacia dónde mira la cadera
  const eje = (ang, tw) => { let up = rota([0, 1, 0], lado0, -ang * G); up = rota(up, delante0, P.tl * G); let lado = rota(rota(lado0, lado0, 0), delante0, P.tl * G); lado = rota(lado, up, tw * G); return { up, lado, del: V.x(up, lado) }; };
  const cad = P.p, e0 = eje(P.t, 0), e1 = eje(P.t + P.c, P.ty), cin = V.s(cad, V.e(e0.up, 0.2)), cue = V.s(cin, V.e(e1.up, MED.tronco - 0.2)), cab = eje(P.t + P.c + P.h, P.ty * 1.2);
  const S = { cad, e0, e1, cin, cue, cab, cabeza: V.s(cue, V.s(V.e(e1.up, 0.075), V.s(V.e(cab.up, 0.128), V.e(cab.del, 0.022)))) };
  for (const [k, s] of [["n", 1], ["f", -1]]) {
    const r = V.s(V.s(cad, V.e(e0.lado, s * MED.cadera)), V.e(e0.up, -0.01)), g = articula(r, P[k].f, MED.muslo, MED.pierna, P[k].k); S["pierna_" + k] = { r, m: g.m, b: g.b, q: g.q, s };
    const h = V.s(V.s(cue, V.e(e1.lado, s * MED.hombro)), V.e(e1.up, -0.05)), B = P["b" + k], loc = (v) => V.s(V.s(V.e(e1.del, v[0]), V.e(e1.up, v[1])), V.e(e1.lado, v[2])), a = B.l ? articula(h, V.s(cue, loc(B.l)), MED.brazo, MED.antebrazo, loc(B.e)) : articula(h, B.h, MED.brazo, MED.antebrazo, B.e); S["brazo_" + k] = { r: h, m: a.m, b: a.b, q: a.q, s, mano: B.m || null };
  }
  return S;
}

/* ---------- malla ---------- */
// los mismos colores que las ilustraciones de los ejercicios (assets/img/ej-*.webp)
export const COL = { piel: [1, 0.70, 0.54], camiseta: [0.64, 0.48, 0.97], pantalon: [0.35, 0.19, 0.66], zapato: [0.95, 0.90, 0.97], pelo: [0.93, 0.88, 0.97], musculo: [1, 0.42, 0.16] };
const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const interp = (T, s) => { let i = 1; while (i < T.length - 1 && T[i][0] < s) i++; const a = T[i - 1], b = T[i], k = suave((s - a[0]) / (b[0] - a[0] || 1)); return a.slice(1).map((x, j) => x + (b[j + 1] - x) * k); };
export class Malla {
  constructor() { this.v = []; this.c = []; this.i = []; }
  /** Tubo por una lista de puntos {o centro, T tangente, S lado, w ancho, f delante, b detrás, col(ang)}; tapas cerradas. */
  tubo(A, seg = 16) {
    const b0 = this.v.length / 3; for (const r of A) { const F = V.n(V.x(r.T, r.S)); for (let j = 0; j < seg; j++) { const a = (j / seg) * 2 * PI, c = cos(a), s = sin(a), q = s > 0 ? r.f : r.b; this.v.push(r.o[0] + r.S[0] * r.w * c + F[0] * q * s, r.o[1] + r.S[1] * r.w * c + F[1] * q * s, r.o[2] + r.S[2] * r.w * c + F[2] * q * s); this.c.push(...r.col(s, c)); } }
    for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < seg; j++) { const a = b0 + i * seg + j, b = b0 + i * seg + (j + 1) % seg; this.i.push(a, b, a + seg, b, b + seg, a + seg); }
    for (const [r, k] of [[0, 0], [A.length - 1, 1]]) { const c = this.v.length / 3; this.v.push(...A[r].o); this.c.push(...A[r].col(0, 0)); for (let j = 0; j < seg; j++) { const a = b0 + r * seg + j, b = b0 + r * seg + (j + 1) % seg; if (k) this.i.push(a, b, c); else this.i.push(b, a, c); } }
  }
  /** Elipsoide con ejes X, Y, Z (vectores ya con su radio). */
  bola(o, X, Y, Z, col, n = 12) { const A = []; for (let i = 0; i <= n; i++) { const a = -PI / 2 + (i / n) * PI, r = max(0.02, cos(a)), y = sin(a); A.push({ o: V.s(o, V.e(Y, y)), T: V.n(Y), S: V.n(X), w: V.l(X) * r, f: V.l(Z) * r, b: V.l(Z) * r, col: typeof col === "function" ? (s, c) => col(y, s, c) : () => col }); } this.tubo(A, 18); }
  caja(o, X, Y, Z, col) { for (const [a, b, c] of [[X, Y, Z], [Y, Z, X], [Z, X, Y]]) for (const s of [1, -1]) { const n = this.v.length / 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.v.push(o[0] + a[0] * p + b[0] * q + c[0] * s, o[1] + a[1] * p + b[1] * q + c[1] * s, o[2] + a[2] * p + b[2] * q + c[2] * s); this.c.push(...col); } if (s > 0) this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); else this.i.push(n, n + 2, n + 1, n, n + 3, n + 2); } }
  barra(a, b, r, col) { const T = V.n(V.r(b, a)), S = V.n(V.x(T, abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); this.tubo([0, 1].map((k) => ({ o: k ? b : a, T, S, w: r, f: r, b: r, col: () => col })), 10); }
}
// perfiles: [recorrido 0-1, ancho, delante, detrás]
const PIERNA = [[-0.02, 0.03, 0.03, 0.04], [0.02, 0.068, 0.074, 0.086], [0.1, 0.08, 0.087, 0.094], [0.16, 0.08, 0.088, 0.09], [0.3, 0.07, 0.078, 0.074], [0.46, 0.053, 0.056, 0.05], [0.5, 0.052, 0.058, 0.048], [0.56, 0.05, 0.05, 0.052], [0.68, 0.052, 0.045, 0.066], [0.84, 0.037, 0.036, 0.043], [0.96, 0.031, 0.034, 0.036], [1, 0.033, 0.036, 0.038]];
const BRAZO = [[0, 0.052, 0.054, 0.054], [0.1, 0.053, 0.055, 0.054], [0.28, 0.044, 0.048, 0.046], [0.48, 0.036, 0.037, 0.037], [0.54, 0.036, 0.036, 0.037], [0.64, 0.038, 0.038, 0.036], [0.9, 0.025, 0.021, 0.021], [1, 0.024, 0.018, 0.018]];
const TRONCO = [[-0.11, 0.075, 0.06, 0.07], [-0.06, 0.135, 0.09, 0.115], [0.02, 0.17, 0.103, 0.128], [0.1, 0.156, 0.1, 0.108], [0.2, 0.131, 0.095, 0.082], [0.3, 0.147, 0.108, 0.094], [0.37, 0.168, 0.115, 0.104], [0.42, 0.172, 0.1, 0.1], [0.455, 0.15, 0.078, 0.086], [0.485, 0.094, 0.062, 0.07], [0.51, 0.062, 0.056, 0.062], [0.55, 0.056, 0.054, 0.058], [0.62, 0.054, 0.052, 0.056]];
/** Puntos de una extremidad de dos huesos con la esquina redondeada. */
function camino(r, m, b, n) { const d = 0.16, A = []; for (let i = 0; i <= n; i++) { const s = i / n; let o; if (s < 0.5 - d / 2) o = V.m(r, m, s * 2); else if (s > 0.5 + d / 2) o = V.m(m, b, s * 2 - 1); else { const k = (s - 0.5 + d / 2) / d, p = V.m(r, m, 1 - d), q = V.m(m, b, d); o = V.m(V.m(p, m, k), V.m(m, q, k), k); } A.push(o); } return A; }
function extremidad(M, g, perfil, col, n = 26) {
  const C = camino(g.r, g.m, g.b, n), u = V.n(V.r(g.b, g.r)), S = V.n(V.x(u, g.q)); // S: eje de la bisagra, fijo a lo largo de todo el miembro
  M.tubo(C.map((o, i) => { const T = V.n(V.r(C[min(n, i + 1)], C[max(0, i - 1)])), s = i / n, [w, f, b] = interp(perfil, s); return { o, T, S: V.e(S, -1), w, f, b, col: (sn, cs) => col(s, sn, cs) }; }), 16);
}
/** Toda la persona en una malla. mus: conjunto de músculos resaltados. */
export function cuerpo(M, S, mus = new Set(), C = COL) {
  const res = (base, k) => (k > 0 ? mixc(base, C.musculo, min(1, k) * 0.9) : base), en = (s, a, b, m = 0.06) => suave((s - a) / m) * suave((b - s) / m);
  const base = V.s(S.cad, V.e(S.e0.up, 0)), eje = (y) => { const k = suave((y - 0.08) / 0.3), T = V.n(V.m(S.e0.up, S.e1.up, k)), L = V.n(V.m(S.e0.lado, S.e1.lado, k)); let o; if (y < 0.2) o = V.s(base, V.e(S.e0.up, y)); else if (y < MED.tronco) o = V.s(S.cin, V.e(S.e1.up, y - 0.2)); else o = V.s(S.cue, V.e(V.n(V.m(S.e1.up, V.n(V.r(S.cabeza, S.cue)), suave((y - MED.tronco) / 0.12))), y - MED.tronco)); return { o, T, L }; };
  const A = [], N = 30; for (let i = 0; i <= N; i++) { const y = -0.11 + (i / N) * 0.73, { o, T, L } = eje(y), [w, f, b] = interp(TRONCO, y);
    A.push({ o, T, S: L, w, f, b, col: (s, c) => { let q = y > 0.5 ? C.piel : y < 0.09 ? C.pantalon : C.camiseta; const del = suave((s - 0.15) / 0.5), det = suave((-s - 0.15) / 0.5);
      if (mus.has("abdomen")) q = res(q, en(y, 0.05, 0.31) * del); if (mus.has("oblicuos")) q = res(q, en(y, 0.08, 0.3) * suave((abs(c) - 0.35) / 0.4)); if (mus.has("lumbar")) q = res(q, en(y, 0.05, 0.24) * det); if (mus.has("gluteo")) q = res(q, en(y, -0.12, 0.09) * det); if (mus.has("pecho")) q = res(q, en(y, 0.29, 0.45) * del); if (mus.has("espalda")) q = res(q, en(y, 0.24, 0.47) * det); if (mus.has("cadera")) q = res(q, en(y, -0.06, 0.08) * suave((abs(c) - 0.45) / 0.35)); return q; } }); }
  M.tubo(A.map((r) => ({ ...r, S: V.e(r.S, 1) })), 24);
  for (const k of ["n", "f"]) {
    const g = S["pierna_" + k], b = S["brazo_" + k];
    extremidad(M, g, PIERNA, (s, sn) => { let q = s < 0.9 ? C.pantalon : C.piel; const del = suave((sn - 0.05) / 0.5), det = suave((-sn - 0.05) / 0.5); if (mus.has("cuadriceps")) q = res(q, en(s, 0.06, 0.48) * del); if (mus.has("isquios")) q = res(q, en(s, 0.12, 0.48) * det); if (mus.has("gluteo")) q = res(q, en(s, -0.05, 0.13) * det); if (mus.has("gemelo") || mus.has("gemelo:" + k)) q = res(q, en(s, 0.55, 0.84) * det); if (mus.has("tibial")) q = res(q, en(s, 0.56, 0.86) * del); if (mus.has("cadera")) q = res(q, en(s, -0.05, 0.16) * (1 - abs(sn))); return q; });
    extremidad(M, b, BRAZO, (s, sn) => { let q = s < 0.3 ? C.camiseta : C.piel; const del = suave((sn - 0.05) / 0.5), det = suave((-sn - 0.05) / 0.5); if (mus.has("hombro")) q = res(q, en(s, -0.08, 0.2)); if (mus.has("biceps")) q = res(q, en(s, 0.14, 0.47) * det); if (mus.has("triceps")) q = res(q, en(s, 0.14, 0.47) * del); if (mus.has("antebrazo")) q = res(q, en(s, 0.54, 0.95)); return q; }, 22);
    // mano: sigue al antebrazo
    const d = b.mano ? V.n(b.mano) : V.n(V.r(b.b, b.m)), l = b.mano ? V.n(V.x(d, V.x(d, [0, 0, 1]))) : V.n(V.x(d, b.q)); M.bola(V.s(b.b, V.e(d, b.mano ? 0.045 : 0.055)), V.e(l, 0.024), V.e(d, 0.082), V.e(V.x(d, l), 0.043), C.piel, 8);
    M.bola(b.r, V.e(S.e1.lado, 0.054), V.e(S.e1.up, 0.053), V.e(S.e1.del, 0.056), mus.has("hombro") ? res(C.camiseta, 1) : C.camiseta, 8);
  }
  // cabeza: óvalo con pelo corto; sin rasgos
  const h = S.cab; M.bola(S.cabeza, V.e(h.lado, 0.077), V.e(h.up, 0.118), V.e(h.del, 0.095), (y, s) => (y > 0.7 || (y > -0.35 && s < -0.25 + 0.75 * y) ? C.pelo : C.piel), 16); M.bola(V.s(S.cabeza, V.s(V.e(h.del, 0.094), V.e(h.up, -0.012))), V.e(h.lado, 0.013), V.e(h.up, 0.02), V.e(h.del, 0.016), C.piel, 6);
}
/** Pies: del talón a la punta, con la inclinación de cada uno (a > 0: punta hacia abajo). */
export function pies(M, S, P, C = COL) {
  for (const k of ["n", "f"]) {
    const o = S["pierna_" + k].b, g = P[k].d || [1, 0, 0], h = V.n([g[0], 0, g[2]]), a = P[k].a * G, T = V.n([h[0] * cos(a), -sin(a), h[2] * cos(a)]), up = P[k].u || V.n([h[0] * sin(a), cos(a), h[2] * sin(a)]), L = V.n(V.x(T, up)), B = V.s(o, V.e(up, -0.045));
    M.tubo([[-0.075, 0.022, 0.02], [-0.06, 0.034, 0.036], [-0.01, 0.038, 0.048], [0.05, 0.041, 0.036], [0.12, 0.045, 0.026], [0.165, 0.036, 0.02], [0.18, 0.016, 0.01]].map(([x, w, t]) => ({ o: V.s(B, V.s(V.e(T, x), V.e(up, t - 0.036))), T, S: L, w, f: t, b: t, col: () => C.zapato })), 12);
  }
}

/* ---------- WebGL ---------- */
const VS = "attribute vec3 p,n,c;uniform mat4 m;uniform mediump float som;varying vec3 vn,vc,vp;void main(){vec3 q=p;if(som>.5){float k=max(p.y,0.);q=vec3(p.x-k*.42,.002,p.z-k*.3);}vn=n;vc=c;vp=q;gl_Position=m*vec4(q,1.);}";
const FS = "precision mediump float;varying vec3 vn,vc,vp;uniform float som,osc,cri;uniform vec3 ojo;void main(){if(som>.5){float d=length(vp.xz);gl_FragColor=vec4(0.05,0.03,.18,(osc>.5?.5:.2)*clamp(1.6-d*.7,0.,1.));return;}vec3 N=normalize(vn),E=normalize(ojo-vp),L=normalize(vec3(.45,.9,.55)),R=normalize(vec3(-.7,.25,-.6));float d=max(dot(N,L),0.),r=max(dot(N,R),0.),a=.5+.5*N.y;vec3 H=normalize(L+E);float e=pow(max(dot(N,H),0.),28.)*.16,b=pow(1.-max(dot(N,E),0.),3.);vec3 c=vc*(.42+.18*a+.55*d)+vc*r*.22+e+b*vec3(.42,.36,.9)*(osc>.5?.42:.16);if(cri>.5){float q=pow(1.-max(dot(N,E),0.),1.7);gl_FragColor=vec4(mix(vc,osc>.5?vec3(.72,.66,1.):vec3(.36,.26,.86),.35+.4*q),.1+.72*q);return;}gl_FragColor=vec4(c,1.);}";
const mult = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3]; return o; };
const persp = (f, r, n, l) => { const t = 1 / Math.tan(f / 2); return [t / r, 0, 0, 0, 0, t, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, (2 * l * n) / (n - l), 0]; };
const mira = (o, c) => { const z = V.n(V.r(o, c)), x = V.n(V.x([0, 1, 0], z)), y = V.x(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.p(x, o), -V.p(y, o), -V.p(z, o), 1]; };
/** Prepara el lienzo. null si el dispositivo no tiene WebGL (entonces se quedan los dibujos de siempre). */
export function escena(cv, { oscuro = false, centro = [0, 0.86, 0], dist = 4.3, yaw = 0, pitch = 7, objetos = null, cristal = null } = {}) { // cristal: { color, dentro(M, S, E) } → cuerpo transparente con lo de dentro a la vista
  let gl = null; try { gl = cv.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: false, stencil: true }); } catch { /* sin WebGL */ } if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); const U = (n) => gl.getUniformLocation(pr, n), at = ["p", "n", "c"].map((n) => gl.getAttribLocation(pr, n)), bu = [0, 1, 2, 3].map(() => gl.createBuffer()), E = { yaw, pitch, dist, centro, mus: new Set(), P: postura(), S: null };
  const sube = (M) => {
    const n = M.v.length, N = new Float32Array(n), v = M.v, I = M.i; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x1 = v[b] - v[a], y1 = v[b + 1] - v[a + 1], z1 = v[b + 2] - v[a + 2], x2 = v[c] - v[a], y2 = v[c + 1] - v[a + 1], z2 = v[c + 2] - v[a + 2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
    [new Float32Array(v), N, new Float32Array(M.c)].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, bu[i]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(at[i]); gl.vertexAttribPointer(at[i], 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bu[3]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.DYNAMIC_DRAW); return I.length;
  };
  const api = { E, pon(P) { E.P = P; E.S = esqueleto(P); }, musculos(l) { E.mus = new Set(l || []); }, gira(y, p = E.pitch) { E.yaw = y; E.pitch = max(-5, min(55, p)); }, oscuro(v) { oscuro = v; },
    pinta(k = 0) {
      const r = min(2, globalThis.devicePixelRatio || 1), w = max(1, Math.round(cv.clientWidth * r)), h = max(1, Math.round(cv.clientHeight * r)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const M = new Malla(), C = cristal ? Object.fromEntries(Object.keys(COL).map((x) => [x, cristal.color])) : COL; cuerpo(M, E.S, E.mus, C); pies(M, E.S, E.P, C); objetos?.(M, E.S, E.P, k); const n = sube(M);
      const a = E.yaw * G, b = E.pitch * G, d = E.dist * max(1, 0.92 / (w / h)), o = [E.centro[0] + d * sin(a) * cos(b), E.centro[1] + d * sin(b), E.centro[2] + d * cos(a) * cos(b)], m = mult(persp(27 * G, w / h, 0.1, 30), mira(o, E.centro));
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(U("m"), false, m); gl.uniform3fv(U("ojo"), o); gl.uniform1f(U("osc"), oscuro ? 1 : 0);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.STENCIL_TEST); gl.clear(gl.STENCIL_BUFFER_BIT); gl.stencilFunc(gl.EQUAL, 0, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.uniform1f(U("som"), 1); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.uniform1f(U("som"), 0); gl.depthFunc(gl.LEQUAL); gl.uniform1f(U("cri"), 0);
      if (cristal) { const D = new Malla(); cristal.dentro(D, E.S, E); if (D.i.length) gl.drawElements(gl.TRIANGLES, sube(D), gl.UNSIGNED_SHORT, 0); sube(M); gl.uniform1f(U("cri"), 1); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.CULL_FACE); } else gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); E.m = m;
    }, proyecta(q) { const m = E.m, w = m[3] * q[0] + m[7] * q[1] + m[11] * q[2] + m[15]; return [(0.5 + 0.5 * (m[0] * q[0] + m[4] * q[1] + m[8] * q[2] + m[12]) / w) * cv.clientWidth, (0.5 - 0.5 * (m[1] * q[0] + m[5] * q[1] + m[9] * q[2] + m[13]) / w) * cv.clientHeight, w]; }, quitar() { bu.forEach((x) => gl.deleteBuffer(x)); gl.deleteProgram(pr); gl.getExtension("WEBGL_lose_context")?.loseContext(); } };
  api.pon(postura()); return api;
}
