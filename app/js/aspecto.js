/* Aspecto (tercera tanda, 39): color principal a elegir y modo noche según la hora. Los colores cumplen el contraste AA en claro y en oscuro
   (lo comprueba scripts/nuevas_test.mjs). Se guarda en «medex.acento» y «medex.temahora»; app.js carga esto al abrir solo si hay algo elegido. */
import { textos, estilo, ventana } from "./ventana.js?v=202612221705";
const TXT = {
  es: { papel: "Papel", papel_x: "«Papel»: fondo crema y sin rejilla, para leer de día.", titulo: "Aspecto", color: "Color", violeta: "Violeta", azul: "Azul", verde: "Verde", granate: "Granate", teja: "Teja", tema: "Claro u oscuro", auto: "Como el móvil", hora: "Oscuro de noche", light: "Claro", dark: "Oscuro", contrast: "Alto contraste", hora_x: "«Oscuro de noche» cambia solo: claro de 8 a 21 h y oscuro el resto.", muestra: "Así se ve", boton: "Un botón", letra: "Tamaño de letra" },
  en: { papel: "Paper", papel_x: "“Paper”: cream background with no grid, for reading by day.", titulo: "Appearance", color: "Colour", violeta: "Violet", azul: "Blue", verde: "Green", granate: "Maroon", teja: "Terracotta", tema: "Light or dark", auto: "Same as phone", hora: "Dark at night", light: "Light", dark: "Dark", contrast: "High contrast", hora_x: "“Dark at night” changes by itself: light from 8 to 21 h and dark the rest.", muestra: "This is how it looks", boton: "A button", letra: "Text size" },
  ca: { papel: "Paper", papel_x: "«Paper»: fons crema i sense graella, per llegir de dia.", titulo: "Aspecte", color: "Color", violeta: "Violeta", azul: "Blau", verde: "Verd", granate: "Granat", teja: "Teula", tema: "Clar o fosc", auto: "Com el mòbil", hora: "Fosc a la nit", light: "Clar", dark: "Fosc", contrast: "Alt contrast", hora_x: "«Fosc a la nit» canvia sol: clar de 8 a 21 h i fosc la resta.", muestra: "Així es veu", boton: "Un botó", letra: "Mida de la lletra" },
  gl: { papel: "Papel", papel_x: "«Papel»: fondo crema e sen grella, para ler de día.", titulo: "Aspecto", color: "Cor", violeta: "Violeta", azul: "Azul", verde: "Verde", granate: "Granate", teja: "Tella", tema: "Claro ou escuro", auto: "Coma o móbil", hora: "Escuro de noite", light: "Claro", dark: "Escuro", contrast: "Alto contraste", hora_x: "«Escuro de noite» cambia só: claro de 8 a 21 h e escuro o resto.", muestra: "Así se ve", boton: "Un botón", letra: "Tamaño de letra" },
  eu: { papel: "Papera", papel_x: "«Papera»: krema-koloreko hondoa, saretarik gabe, egunez irakurtzeko.", titulo: "Itxura", color: "Kolorea", violeta: "Morea", azul: "Urdina", verde: "Berdea", granate: "Granatea", teja: "Teila", tema: "Argia edo iluna", auto: "Mugikorra bezala", hora: "Gauez iluna", light: "Argia", dark: "Iluna", contrast: "Kontraste handia", hora_x: "«Gauez iluna» bakarrik aldatzen da: argia 8etatik 21era eta iluna gainerakoan.", muestra: "Horrela ikusten da", boton: "Botoi bat", letra: "Letraren tamaina" },
};
export const tx = textos(TXT);
/** color: [claro: principal, profundo, suave], [oscuro: principal, profundo, suave, texto encima], [cabecera: noche, marca, marca clara] */
export const ACENTOS = {
  violeta: null,
  azul: [["#1f5fd1", "#17499f", "#e6eefc"], ["#8ab4ff", "#b9d2ff", "#1a2a4a", "#0b1a38"], ["#0a1f3a", "#1f5fd1", "#8ab4ff"]],
  verde: [["#12785a", "#0c5a43", "#e2f4ed"], ["#5fd3a0", "#a6e8c8", "#12301f", "#06281a"], ["#06281e", "#12785a", "#7fe0b8"]],
  granate: [["#a62860", "#7d1c47", "#fbe8f0"], ["#ff9dc2", "#ffc6dc", "#3a1a2a", "#3a0a20"], ["#2f0b1d", "#a62860", "#ff9dc2"]],
  teja: [["#a84a12", "#7f370c", "#fcebe0"], ["#ffb284", "#ffd2b5", "#3a2416", "#3a1804"], ["#2e1407", "#a84a12", "#ffb284"]],
};
const lee = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, pon = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const reglas = () => Object.entries(ACENTOS).filter(([, a]) => a).map(([n, [c, o, m]]) => { const claro = `--accent: ${c[0]}; --accent-deep: ${c[1]}; --accent-soft: ${c[2]}; --accent-fg: #ffffff; --surface-2: ${c[2]}; --noche: ${m[0]}; --marca: ${m[1]}; --marca-clara: ${m[2]};`, osc = `--accent: ${o[0]}; --accent-deep: ${o[1]}; --accent-soft: ${o[2]}; --accent-fg: ${o[3]}; --surface-2: #211f32;`, S = `:root[data-acento="${n}"]`; return `${S}:not([data-theme="contrast"]) { ${claro} } @media (prefers-color-scheme: dark) { ${S}:not([data-theme="light"]):not([data-theme="contrast"]) { ${osc} } } ${S}[data-theme="dark"]:not(#_) { ${osc} }`; }).join("\n");
export const deNoche = (h = new Date().getHours()) => h >= 21 || h < 8;
let reloj = null;
/** Aplica lo guardado (al abrir la aplicación y tras cada cambio). */
export function aplica() {
  estilo("ac-css", reglas()); const R = document.documentElement, a = lee("medex.acento"); if (a && ACENTOS[a]) R.dataset.acento = a; else delete R.dataset.acento;
  if (lee("medex.papel") === "1") R.dataset.papel = "1"; else delete R.dataset.papel; // 1013: solo se nota en claro (css/capa.css)
  clearInterval(reloj); if (lee("medex.temahora") === "1") { const pinta = () => { if (lee("medex.temahora") !== "1") { clearInterval(reloj); return; } R.dataset.theme = deNoche() ? "dark" : "light"; }; pinta(); reloj = setInterval(pinta, 60e3); }
}
const CSS = `
.as-c { display: flex; flex-wrap: wrap; gap: 10px; } .as-c button { display: grid; justify-items: center; gap: 6px; min-width: 74px; padding: 8px; border: 2px solid transparent; border-radius: var(--r-md); background: none; color: var(--fg); font: inherit; font-size: var(--t2); cursor: pointer; } .as-c button[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); font-weight: 700; } .as-c i { width: 42px; height: 42px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--surface), 0 0 0 1px var(--line-strong); }
.as-t { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; } .as-t button { min-height: 48px; padding: 8px 12px; border: 1.5px solid var(--line-strong); border-radius: var(--r-md); background: var(--surface); color: var(--fg); font: inherit; font-weight: 600; cursor: pointer; } .as-t button[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); }
`;
let V = null, A = null;
function pintar() {
  const a = lee("medex.acento") || "violeta", t = lee("medex.temahora") === "1" ? "hora" : lee("medex.papel") === "1" && lee("medex.tema") === "light" ? "papel" : lee("medex.tema") || "auto";
  V.cu.innerHTML = `<h3 style="margin-top:0">${tx("color")}</h3><div class="as-c" role="group" aria-label="${tx("color")}">${Object.entries(ACENTOS).map(([n, c]) => `<button type="button" data-a="color" data-v="${n}" aria-pressed="${a === n}"><i style="background:${c ? c[0][0] : "#593ede"}"></i>${tx(n)}</button>`).join("")}</div>
    <h3>${tx("tema")}</h3><div class="as-t" role="group" aria-label="${tx("tema")}">${["auto", "hora", "light", "papel", "dark", "contrast"].map((n) => `<button type="button" data-a="tema" data-v="${n}" aria-pressed="${t === n}">${tx(n)}</button>`).join("")}</div><p class="vn-nota">${tx("hora_x")} ${tx("papel_x")}</p><div class="vn-acc"><button type="button" class="btn-sec" data-a="letra">${tx("letra")}</button></div>
    <h3>${tx("muestra")}</h3><div class="vn-caja"><p style="margin:0 0 10px">72 lpm · 128/82 · 30 min</p><span class="btn" aria-hidden="true">${tx("boton")}</span></div>`;
}
function clic(ev, b) {
  let v = b.dataset.v; const elegido = v; if (b.dataset.a === "letra") { document.querySelector("#btn-letra")?.click(); return; }
  if (b.dataset.a === "color") pon("medex.acento", v === "violeta" ? null : v);
  else { pon("medex.papel", v === "papel" ? "1" : null); if (v === "papel") v = "light"; pon("medex.temahora", v === "hora" ? "1" : null); if (v !== "hora") { pon("medex.tema", v === "auto" ? null : v); if (v === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v; } }
  aplica(); pintar(); V.cu.querySelector(`[data-a="${b.dataset.a}"][data-v="${elegido}"]`)?.focus();
}
export function abrir(api) { A = api; V ||= ventana({ id: "aspecto", css: CSS, clic }); pintar(); V.abre(tx("titulo"), A.cerrar()); }
