/* Visor de los ejercicios en 3D (tercera tanda, 33 y 34): pone la figura de js/figura.js a hacer el ejercicio, con sus músculos encendidos.
   Se gira con el dedo o con las flechas, se ve despacio o paso a paso y se para sola al minuto. Lo usan la ficha de cada ejercicio
   (js/movimiento.js) y la pantalla grande de la sesión (js/mandos.js). montar() devuelve null si el dispositivo no tiene WebGL. */
import { idioma } from "./i18n.js?v=202612220732";
import { textos, estilo } from "./ventana.js?v=202612220732";
import { escena, mezcla, esqueleto } from "./figura.js?v=202612220732";
import { POSES, secuencia } from "./poses.js?v=202612220732";

const TXT = {
  es: { pausa: "Pausar", sigue: "Mover", lento: "Despacio", normal: "Normal", frente: "De frente", lado: "De lado", atras: "De espaldas", gira: "Gire la figura con el dedo", paso: "Paso a paso", trabaja: "Trabaja: {m}", y: " y ", img: "Figura en 3D haciendo el ejercicio. Use las flechas para girarla.",
    cuadriceps: "la parte de delante del muslo", gluteo: "los glúteos", isquios: "la parte de atrás del muslo", gemelo: "la pantorrilla", tibial: "la espinilla", cadera: "los lados de la cadera", abdomen: "el abdomen", oblicuos: "la cintura", lumbar: "la zona baja de la espalda", espalda: "la espalda", pecho: "el pecho", hombro: "los hombros", biceps: "la parte de delante del brazo", triceps: "la parte de atrás del brazo", antebrazo: "el antebrazo y el agarre" },
  en: { pausa: "Pause", sigue: "Move", lento: "Slowly", normal: "Normal", frente: "From the front", lado: "From the side", atras: "From behind", gira: "Turn the figure with your finger", paso: "Step by step", trabaja: "Works: {m}", y: " and ", img: "3D figure doing the exercise. Use the arrow keys to turn it.",
    cuadriceps: "the front of the thigh", gluteo: "the buttocks", isquios: "the back of the thigh", gemelo: "the calf", tibial: "the shin", cadera: "the sides of the hip", abdomen: "the abdomen", oblicuos: "the waist", lumbar: "the lower back", espalda: "the back", pecho: "the chest", hombro: "the shoulders", biceps: "the front of the arm", triceps: "the back of the arm", antebrazo: "the forearm and grip" },
  ca: { pausa: "Pausa", sigue: "Mou", lento: "A poc a poc", normal: "Normal", frente: "De cara", lado: "De costat", atras: "D'esquena", gira: "Gireu la figura amb el dit", paso: "Pas a pas", trabaja: "Treballa: {m}", y: " i ", img: "Figura en 3D fent l'exercici. Feu servir les fletxes per girar-la.",
    cuadriceps: "la part de davant de la cuixa", gluteo: "els glutis", isquios: "la part de darrere de la cuixa", gemelo: "el panxell", tibial: "la canyella", cadera: "els costats del maluc", abdomen: "l'abdomen", oblicuos: "la cintura", lumbar: "la part baixa de l'esquena", espalda: "l'esquena", pecho: "el pit", hombro: "les espatlles", biceps: "la part de davant del braç", triceps: "la part de darrere del braç", antebrazo: "l'avantbraç i la mà" },
  gl: { pausa: "Pausar", sigue: "Mover", lento: "Amodo", normal: "Normal", frente: "De fronte", lado: "De lado", atras: "De costas", gira: "Xire a figura co dedo", paso: "Paso a paso", trabaja: "Traballa: {m}", y: " e ", img: "Figura en 3D facendo o exercicio. Use as frechas para xirala.",
    cuadriceps: "a parte de diante da coxa", gluteo: "os glúteos", isquios: "a parte de atrás da coxa", gemelo: "a pantorrilla", tibial: "a canela", cadera: "os lados da cadeira", abdomen: "o abdome", oblicuos: "a cintura", lumbar: "a zona baixa das costas", espalda: "as costas", pecho: "o peito", hombro: "os ombreiros", biceps: "a parte de diante do brazo", triceps: "a parte de atrás do brazo", antebrazo: "o antebrazo e a man" },
  eu: { pausa: "Pausatu", sigue: "Mugitu", lento: "Astiro", normal: "Normal", frente: "Aurretik", lado: "Albotik", atras: "Atzetik", gira: "Biratu irudia hatzarekin", paso: "Urratsez urrats", trabaja: "Lan egiten du: {m}", y: " eta ", img: "Ariketa egiten duen 3Dko irudia. Erabili geziak biratzeko.",
    cuadriceps: "izterraren aurrealdea", gluteo: "ipurmasailak", isquios: "izterraren atzealdea", gemelo: "berna", tibial: "zangoaren aurrealdea", cadera: "aldakaren alboak", abdomen: "sabelaldea", oblicuos: "gerria", lumbar: "bizkarraren behealdea", espalda: "bizkarra", pecho: "bularra", hombro: "sorbaldak", biceps: "besoaren aurrealdea", triceps: "besoaren atzealdea", antebrazo: "besaurrea eta eskua" },
};
export const tx = textos(TXT);
const CSS = `
.v3 { width: 100%; } .v3-esc { position: relative; border-radius: var(--r-md); overflow: hidden; background: radial-gradient(120% 90% at 50% 20%, var(--surface) 0%, var(--accent-soft) 100%); }
.v3 canvas { display: block; width: 100%; height: min(330px, 46dvh); touch-action: pan-y; cursor: grab; } .v3 canvas:active { cursor: grabbing; } .v3 canvas:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }
.v3-gira { position: absolute; left: 0; right: 0; bottom: 8px; margin: 0; text-align: center; font-size: .8rem; color: var(--muted); pointer-events: none; }
.v3-m { margin: 8px 0 0; font-weight: 600; } .v3-m::before { content: ""; display: inline-block; width: .8em; height: .8em; margin-right: .45em; border-radius: 50%; background: #ff6b29; vertical-align: -.08em; }
.v3-b { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0; } .v3-p { display: flex; align-items: center; gap: 10px; margin: 8px 0 0; font-size: .9rem; } .v3-p input { flex: 1; accent-color: var(--accent); } :root:not(#_) .v3-p input[type="range"] { background: var(--line-strong); }
`;
const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** Tramos de cada ritmo: segundos subiendo, arriba, bajando y abajo. */
const RITMO = { ida: [1.5, 0.35, 1.7, 0.4], lento: [2.6, 0.5, 2.6, 0.5], aguanta: [1.3, 2.8, 1.3, 0.7], potencia: [0.55, 0.45, 2.6, 0.6], respira: [3.2, 0.4, 4.4, 0.4], paso: [0.85, 0.1, 0.85, 0.1] };
/** Por dónde va el ejercicio (0 = primera postura, 1 = última) a los t segundos. En los ciclos, da vueltas de 0 a 1. */
export function fase(e, t) { if (e.r === "ciclo") return (t / (e.dur || 2)) % 1; const R = RITMO[e.r] || RITMO.ida, k = (e.dur || 0) ? e.dur / (R[0] + R[1] + R[2] + R[3]) : 1, T = R.map((x) => x * k), c = T[0] + T[1] + T[2] + T[3]; let x = t % c; if (x < T[0]) return suave(x / T[0]); x -= T[0]; if (x < T[1]) return 1; x -= T[1]; if (x < T[2]) return 1 - suave(x / T[2]); return 0; }
/** Postura en una fase: entre las dos posturas vecinas (en los ciclos, la última enlaza con la primera). */
export function en(id, u) { const S = secuencia(id), n = S.length, c = POSES[id].r === "ciclo", x = c ? (u % 1) * n : Math.min(0.99999, Math.max(0, u)) * (n - 1), i = Math.floor(x); return mezcla(S[i], S[c ? (i + 1) % n : Math.min(n - 1, i + 1)], x - i); }
export const hay = (id) => !!POSES[id], ciclico = (id) => POSES[id]?.r === "ciclo";
export const musculos = (id) => { const m = POSES[id].m.map((x) => tx(x)); return m.length ? tx("trabaja", { m: m.length > 1 ? m.slice(0, -1).join(", ") + tx("y") + m.at(-1) : m[0] }) : ""; };
const oscuro = () => { const t = document.documentElement.dataset.theme; return t === "dark" || t === "contrast" || (!t && matchMedia("(prefers-color-scheme: dark)").matches) || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches); };

/** Foto fija (PNG) para las hojas impresas: la postura que mejor explica el ejercicio, o la del momento «u» (0 a 1). null sin WebGL. */
const FOTOS = new Map();
export function foto(id, lado = 420, u0 = null) {
  const cl = `${id}|${lado}|${u0}`; if (!hay(id)) return null; if (FOTOS.has(cl)) return FOTOS.get(cl); const e = POSES[id], cv = document.createElement("canvas"); cv.style.cssText = `position:fixed;left:-9999px;top:0;width:${lado}px;height:${lado}px`; document.body.append(cv); let u = null;
  try { const E = escena(cv, { yaw: e.v[0], dist: e.v[1] * 0.94, centro: [0, e.v[2], 0], objetos: (M, S, P, k) => { for (const o of e.o) o(M, S, P, k); } }); if (E) { E.musculos(e.m); const k = u0 ?? (e.r === "ciclo" ? 1 / secuencia(id).length : 1); E.pon(en(id, k)); E.pinta(k); u = cv.toDataURL("image/png"); E.quitar(); } } catch { u = null; } cv.remove(); FOTOS.set(cl, u); return u;
}
/** Imagen lista para una hoja impresa, o el dibujo de siempre si no se puede. */
export const imagen = (id, reserva = "", clase = "v3-foto") => { const u = foto(id); return u ? `<img class="${clase}" src="${u}" alt="">` : reserva; };

export function montar(caja, id, { quieto = false, mandos = true, noche = null } = {}) {
  if (!hay(id)) return null; estilo("v3-css", CSS);
  const e = POSES[id]; caja.innerHTML = `<div class="v3"><div class="v3-esc"><canvas tabindex="0" role="img" aria-label="${tx("img")}"></canvas>${mandos ? `<p class="v3-gira">${tx("gira")}</p>` : ""}</div>${mandos ? `${musculos(id) ? `<p class="v3-m">${musculos(id)}</p>` : ""}<div class="v3-b"><button type="button" class="btn-sec sm" data-v="pausa"></button><button type="button" class="btn-sec sm" data-v="lento" aria-pressed="false">${tx("lento")}</button><button type="button" class="btn-sec sm" data-v="vista"></button></div><label class="v3-p"><span>${tx("paso")}</span><input type="range" min="0" max="100" value="0"></label>` : ""}</div>`;
  const cv = caja.querySelector("canvas"), xs = secuencia(id).flatMap((P) => { const S = esqueleto(P); return [S.cabeza, S.pierna_n.b, S.pierna_f.b, S.brazo_n.b, S.brazo_f.b, S.cad].map((q) => q[0]); }), cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const E = escena(cv, { yaw: e.v[0], dist: e.v[1], centro: [cx * 0.8, e.v[2], 0], oscuro: noche ?? oscuro(), objetos: (M, S, P, k) => { for (const o of e.o) o(M, S, P, k); } }); if (!E) { caja.innerHTML = ""; return null; }
  E.musculos(e.m); let t = 0, vel = 1, anda = !quieto, antes = 0, vivo = true, u = quieto ? (e.r === "ciclo" ? 0 : 1) : 0, total = 0, yaw = e.v[0], meta = null, sucio = true;
  const $ = (s) => caja.querySelector(s), pasos = $("input"), bp = $("[data-v=pausa]"), bv = $("[data-v=vista]"), VISTAS = [["frente", 90], ["atras", -90], ["lado", e.v[0]]]; let vi = Math.abs(e.v[0]) > 50 ? 1 : 0; if (Math.abs(e.v[0]) > 50) VISTAS[2] = ["lado", 8];
  const rotulos = () => { if (!mandos) return; bp.textContent = tx(anda ? "pausa" : "sigue"); bv.textContent = tx(VISTAS[vi][0]); };
  const cuadro = (ahora) => {
    if (!vivo) return; if (!cv.isConnected) { api.quitar(); return; } requestAnimationFrame(cuadro); const dt = Math.min(0.1, (ahora - antes) / 1000 || 0); antes = ahora;
    if (anda) { t += dt * vel; total += dt; u = fase(e, t); sucio = true; if (mandos) pasos.value = Math.round(u * 100); if (total > 60 && mandos) { anda = false; rotulos(); } } // al minuto se para sola
    if (meta != null) { const d = meta - yaw; yaw = Math.abs(d) < 0.5 || quieto ? meta : yaw + d * Math.min(1, dt * 7); if (yaw === meta) meta = null; E.gira(yaw); sucio = true; }
    if (!sucio) return; sucio = false; E.pon(en(id, u)); E.pinta(u);
  };
  let dedo = null; cv.addEventListener("pointerdown", (ev) => { dedo = [ev.clientX, ev.clientY, yaw, E.E.pitch]; cv.setPointerCapture?.(ev.pointerId); meta = null; const g = $(".v3-gira"); if (g) g.hidden = true; });
  cv.addEventListener("pointermove", (ev) => { if (!dedo) return; yaw = dedo[2] - (ev.clientX - dedo[0]) * 0.55; E.gira(yaw, ev.pointerType === "touch" ? E.E.pitch : dedo[3] + (ev.clientY - dedo[1]) * 0.25); sucio = true; }); for (const x of ["pointerup", "pointercancel"]) cv.addEventListener(x, () => { dedo = null; });
  cv.addEventListener("keydown", (ev) => { const d = { ArrowLeft: -15, ArrowRight: 15 }[ev.key]; if (d) { ev.preventDefault(); meta = (meta ?? yaw) + d; } });
  if (mandos) { caja.querySelector(".v3-b").addEventListener("click", (ev) => { const b = ev.target.closest("[data-v]"); if (!b) return; if (b.dataset.v === "pausa") { anda = !anda; total = 0; } else if (b.dataset.v === "lento") { vel = vel === 1 ? 0.35 : 1; b.setAttribute("aria-pressed", String(vel !== 1)); } else { let d = VISTAS[vi][1]; while (d - yaw > 180) d -= 360; while (d - yaw < -180) d += 360; meta = d; vi = (vi + 1) % 3; } rotulos(); });
    pasos.addEventListener("input", () => { anda = false; u = pasos.value / 100; if (e.r !== "ciclo") t = 0; sucio = true; rotulos(); }); }
  const api = { quitar() { if (!vivo) return; vivo = false; ro?.disconnect(); E.quitar(); }, pausa(v) { anda = !v; total = 0; rotulos(); }, fijar(v) { anda = false; u = v; E.pon(en(id, u)); E.pinta(u); }, E };
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { sucio = true; }) : null; ro?.observe(cv); rotulos(); E.pon(en(id, u)); E.pinta(u); requestAnimationFrame((a) => { antes = a; cuadro(a); }); return api;
}
