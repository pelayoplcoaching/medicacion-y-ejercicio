#!/usr/bin/env node
/* Capturas de la aplicación para el manifiesto (ficha de instalación), la presentación y el vídeo. Datos inventados, siempre los mismos.
   Uso:  node scripts/capturas.mjs [--solo nombre]   → app/assets/capturas/*.webp (con Pillow) y PNG a doble tamaño en .capturas/ */
import path from "node:path"; import fs from "node:fs"; import { spawn, execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), PNG = path.join(ROOT, ".capturas"), SAL = path.join(ROOT, "app/assets/capturas"), PORT = 8795, i0 = process.argv.indexOf("--solo"), SOLO = i0 > -1 ? process.argv[i0 + 1] : null;
let pw; for (const m of ["playwright", "/opt/npm-tools/node_modules/playwright/index.js"]) try { pw = (await import(m)); pw = pw.chromium || pw.default.chromium; break; } catch { /* el siguiente */ }
fs.mkdirSync(PNG, { recursive: true }); fs.mkdirSync(SAL, { recursive: true });
const srv = spawn("python3", ["-m", "http.server", String(PORT), "--directory", path.join(ROOT, "app")], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const b = await pw.launch({ args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const m = (pid, dosis, tomas = 1) => ({ pid, dosis, tomas });
const MEDS = [m("bisoprolol", 5), m("metformina", 850, 2), m("apixaban", 5, 2), m("enalapril", 20), m("atorvastatina", 40)];
async function pagina({ w = 390, h = 844, modo = "paciente", vacio = false } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: "es-ES", serviceWorkers: "block", reducedMotion: "reduce", bypassCSP: true });
  await c.addInitScript(([MEDS, modo, vacio]) => {
    window.__pa3d = true; const D = 864e5, iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, L = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 330; k >= 1; k--) { const d = new Date(Date.now() - k * D), w = d.getDay(); if ([1, 2, 4, 6].includes(w) ? r() < 0.86 : r() < 0.1) L.push({ id: "c" + k, fecha: iso(d), tipo: w === 1 ? "fuerza_eq" : w === 4 ? "fuerza" : "aerobico", min: Math.round(22 + r() * 26), rpe: 4 + Math.round(r() * 2), sintomas: [], const: r() < 0.4 ? { glucosa_antes: 118 + Math.round(r() * 60), glucosa_despues: 98 + Math.round(r() * 40), ta: 122 + Math.round(r() * 18) } : undefined }); }
    const base = (o) => ({ meds: [], edad: 78, caidas: false, condiciones: [], modo: "profesional", pac: {}, pro: {}, horas: {}, plan: { dias: [1, 2, 3, 4, 5, 6] }, cribado: { regular: false, enfermedad: true, sintomas: [] }, prescrito: null, fcReposo: 72, sppb: null, ...o }), t = Date.now(), mm = (pid, dosis, tomas = 1) => ({ pid, dosis, tomas });
    const P = [{ id: "a1", nombre: "GER-014", fecha: t - 2 * D, estado: base({ edad: 82, caidas: true, condiciones: ["diabetes", "hipertension"], meds: [mm("bisoprolol", 2.5), mm("apixaban", 5, 2), mm("metformina", 850, 2), mm("sertralina", 50)], prescrito: { fecha: t - 60 * D, semanas: 6 }, sppb: { total: 8, fecha: t, partes: {} } }), visitas: [{ f: t - 62 * D, estado: base({ edad: 82, caidas: true, condiciones: ["diabetes", "hipertension"], meds: [mm("bisoprolol", 5), mm("apixaban", 5, 2), mm("metformina", 850, 2), mm("lorazepam", 1), mm("ibuprofeno", 600, 2)], sppb: { total: 6, fecha: t, partes: {} } }) }] }, { id: "a3", nombre: "AMB-051", fecha: t - 20 * D, estado: base({ edad: 71, condiciones: ["insuficiencia_cardiaca"], meds: [mm("furosemida", 40), mm("espironolactona", 25), mm("bisoprolol", 5)], prescrito: { fecha: t - 34 * D, semanas: 6 } }) }, { id: "a2", nombre: "MIR-203", fecha: t - 120 * D, estado: base({ edad: 66, condiciones: ["hipertension"], meds: [mm("enalapril", 10), mm("atorvastatina", 40)], cribado: {} }) }];
    try { if (localStorage.getItem("medex.estado")) return; localStorage.setItem("medex.guia", "1"); localStorage.setItem("medex.visto", "1"); localStorage.setItem("medex.tema", "light"); localStorage.setItem("medex.diario", JSON.stringify(L)); localStorage.setItem("medex.perfiles", JSON.stringify(P)); localStorage.setItem("medex.estado", JSON.stringify({ ...base({ edad: 74, condiciones: ["diabetes", "hipertension"], meds: vacio ? [] : MEDS }), modo, informeVisto: true, cribado: { regular: true, enfermedad: true, sintomas: [] } })); } catch {}
  }, [MEDS, modo, vacio]);
  const p = await c.newPage(); await p.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" }); await p.waitForFunction(() => /principios/.test(document.querySelector("#kb-version").textContent)); await p.waitForTimeout(1200); return p;
}
const abre = async (p, n, arg) => { await p.evaluate(([n, a]) => { const x = document.createElement("button"); x.dataset.abre = n; if (a) x.dataset.arg = a; document.body.append(x); x.click(); x.remove(); }, [n, arg]); await p.waitForSelector(`#${n}[open]`, { timeout: 60000 }); await p.waitForTimeout(900); };
const ej = async (p, n) => { await p.evaluate((n) => { const x = document.createElement("button"); x.dataset.ejercicio = n; document.body.append(x); x.click(); x.remove(); }, n); await p.waitForSelector("#ejercicio[open] [data-mover]"); await p.click("#ejercicio [data-mover]"); await p.waitForSelector("#ejercicio .v3 canvas", { timeout: 60000 }); await p.fill("#ejercicio .v3-p input", "100"); await p.waitForTimeout(700); await p.evaluate(() => document.activeElement?.blur()); };
const quita = (p) => p.evaluate(() => { document.activeElement?.blur(); });
const larga = async (p, sel, y, h) => { await p.evaluate(() => { for (const x of document.querySelectorAll("#barra-inferior, .recorrido, .tabs")) x.style.setProperty("display", "none", "important"); }); const r = await p.$eval(sel, (e) => e.getBoundingClientRect().top + scrollY); return { path: null, clip: { x: 0, y: r + y, width: 390, height: h }, fullPage: true }; };
const ve = async (p, s) => { await p.evaluate((s) => { document.documentElement.style.scrollBehavior = "auto"; const e = document.querySelector(s); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 74); document.documentElement.classList.remove("baja"); }, s); await p.waitForTimeout(700); await p.evaluate(() => document.documentElement.classList.remove("baja")); await p.waitForTimeout(300); };
/* nombre: [opciones, qué hacer (devuelve opciones de captura), carpeta final o null] */
const C = {
  "movil-informe": [{}, async (p) => { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(700); }],
  "movil-ejercicio": [{}, async (p) => { await ej(p, "Sentadilla a la silla"); }],
  "movil-cuerpo": [{}, async (p) => { await abre(p, "cuerpo"); await p.waitForSelector("#cuerpo .cp-3d canvas", { timeout: 60000 }); await p.waitForTimeout(1500); await quita(p); }],
  "movil-anio": [{}, async (p) => { await abre(p, "anio"); await quita(p); }],
  "mesa-consulta": [{ w: 1280, h: 800, modo: "profesional" }, async (p) => { await abre(p, "panel"); await quita(p); }],
  "mesa-ejercicio": [{ w: 1280, h: 800 }, async (p) => { await ej(p, "Sentadilla a la silla"); }],
  "mesa-derivacion": [{ w: 1280, h: 800, modo: "profesional" }, async (p) => { await abre(p, "derivacion"); await quita(p); await p.evaluate(() => { const c = document.querySelector("#derivacion .ficha-cuerpo"); (c.scrollHeight > c.clientHeight ? c : document.querySelector("#derivacion")).scrollTop = 420; }); await p.waitForTimeout(300); }],
  // guía rápida (app/assets/guia) y presentación: la pantalla entera del móvil, para ponerla en su marco
  "guia-1-datos": [{}, async (p) => { await ve(p, "#panel-datos"); }],
  "guia-2-buscar": [{}, async (p) => { await ve(p, "#panel-medicacion"); }],
  "guia-3-anadir": [{}, async (p) => { await ve(p, "#panel-medicacion"); await p.evaluate(() => document.querySelector("#btn-anadir").click()); await p.waitForTimeout(500); await quita(p); }],
  "guia-4-informe": [{}, async (p) => { await ve(p, "#informe"); }],
  "guia-5-plan": [{}, async (p) => { await p.evaluate(() => document.querySelector('[data-tab="plan"]').click()); await p.waitForTimeout(900); await ve(p, ".tira"); }],
  "guia-6-descargas": [{}, async (p) => { await ve(p, "#descargas"); }],
  "pres-consulta": [{ w: 1360, h: 860, modo: "profesional" }, async (p) => { await p.evaluate(() => { document.querySelector("#btn-consulta-pantalla").click(); window.scrollTo(0, 0); }); await p.waitForTimeout(900); await p.evaluate(() => window.scrollTo(0, 250)); await p.waitForTimeout(500); }],
  // solo para el vídeo (PNG)
  "v-buscar": [{ vacio: true }, async (p) => { await p.evaluate(() => document.querySelector("#panel-medicacion").scrollIntoView()); await p.fill("#buscar", "biso"); await p.waitForSelector("#sugerencias li"); await p.waitForTimeout(400); }, true],
  "v-lista": [{}, async (p) => { await p.evaluate(() => document.querySelector("#panel-medicacion").scrollIntoView()); await p.waitForTimeout(400); }, true],
  "v-informe": [{}, async (p) => larga(p, "#informe", 0, 2300), true],
  "v-nevera": [{ w: 1280, h: 800 }, async (p) => { await abre(p, "nevera"); await p.waitForTimeout(9000); const e = await p.$("#nevera .nv-marco"); await e.screenshot({ path: path.join(PNG, "v-nevera.png") }); return "hecho"; }, true],
};
for (const [n, [o, f, soloPng]] of Object.entries(C)) { if (SOLO && !n.includes(SOLO)) continue; const p = await pagina(o), r = await f(p), png = path.join(PNG, n + ".png"); if (r !== "hecho") await p.screenshot({ ...(r || {}), path: png }); await p.context().close(); if (!soloPng) execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\ni=Image.open(sys.argv[1]).convert('RGB'); w=int(sys.argv[3]); i=i.resize((w,round(i.height*w/i.width)),Image.LANCZOS); i.save(sys.argv[2],'WEBP',quality=80,method=6)", png, n.startsWith("guia-") ? path.join(ROOT, "app/assets/guia", n.slice(5) + ".webp") : n === "pres-consulta" ? path.join(ROOT, "app/assets/presentacion/consulta.webp") : path.join(SAL, n + ".webp"), n.startsWith("mesa") ? "1280" : n === "pres-consulta" ? "1360" : n.startsWith("guia-") ? "640" : "780"]); console.log(n); }
await b.close(); srv.kill();
