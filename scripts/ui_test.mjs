#!/usr/bin/env node
/* Pruebas de interfaz con Playwright (Chromium) sobre un servidor estático local.
   Uso:  npm i -D playwright && npx playwright install chromium && node scripts/ui_test.mjs
   No dependen de la red: los componentes externos (PDF, OCR, QR) no se ejercitan aquí; sí todo el flujo principal. */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sirve } from "./servidor.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let fallos = 0, total = 0;
const check = (nombre, cond, detalle = "") => { total++; if (cond) console.log(`  ✔ ${nombre}`); else { fallos++; console.log(`  ✘ ${nombre} ${detalle}`); } };

const servidor = await sirve(path.join(ROOT, "app")), PORT = servidor.puerto; // en un puerto libre y listo al momento (scripts/servidor.mjs)

let playwright;
try { playwright = await import("playwright"); } catch { playwright = await import(process.env.PLAYWRIGHT_PATH || "/opt/npm-tools/node_modules/playwright/index.mjs"); }
const { chromium } = playwright;
const navegador = await chromium.launch();
const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "es-ES" });
// El plan tipo descansa el domingo y las pruebas de «Mi plan» usan la sesión del día: en domingo, la página vive en lunes.
await ctx.addInitScript(() => { if (new Date().getDay() !== 0) return; const D = Date, salto = 864e5; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + salto])); } static now() { return D.now() + salto; } }; });
const p = await ctx.newPage();
const errores = [];
p.on("pageerror", (e) => errores.push(e.message));
p.on("console", (m) => { if (m.type() === "error" && !/cdn|Failed to load resource|tessdata/i.test(m.text())) errores.push(m.text()); });
p.on("dialog", (d) => d.dismiss());

/* Bloques independientes, cada uno con su propio contexto: empiezan a la vez que el flujo principal (mejora grande 20)
   y su resultado se escribe al final, en orden, para que la salida no se mezcle. */
const checkEn = (buf) => (nombre, cond, detalle = "") => { total++; if (cond) buf.push(`  ✔ ${nombre}`); else { fallos++; buf.push(`  ✘ ${nombre} ${detalle}`); } };
async function bloque(titulo, fn) { const buf = [titulo]; try { await fn(checkEn(buf)); } catch (e) { fallos++; buf.push(`  ✘ excepción en «${titulo}»: ${e.message}`); } return buf; }
const paralelos = Promise.all([
  bloque("Escritorio e inglés (en paralelo)", async (check) => {
    const anchoCtx = await navegador.newContext({ viewport: { width: 1400, height: 900 }, locale: "es-ES" }); const pa = await anchoCtx.newPage();
    await pa.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" }); await pa.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("principios"), null, { timeout: 15000 });
    await pa.click("#guia-cerrar").catch(() => {}); await pa.fill("#buscar", "bisoprolol"); await pa.waitForSelector("#sugerencias li"); await pa.click("#sugerencias li"); await pa.fill("#dosis", "5"); await pa.click("#form-med button[type=submit]"); await pa.waitForTimeout(300);
    check("índice lateral del informe visible en escritorio", await pa.isVisible("#indice-informe") && (await pa.$$("#indice-informe a")).length === 6);
    check("recorrido: con medicación y sin datos, el paso actual es «sus datos» y «Siguiente» lo indica", (await pa.$eval("#recorrido-pasos li[aria-current=step]", (e) => e.textContent)).includes("datos") && (await pa.textContent("#btn-siguiente")).includes("datos"));
    await pa.fill("#edad", "60"); await pa.$eval("#edad", (e) => e.dispatchEvent(new Event("change"))); await pa.waitForTimeout(200);
    check("recorrido en escritorio: con datos y medicación el plan ya está a la vista, los tres pasos quedan hechos y «Siguiente» desaparece", (await pa.$$("#recorrido-pasos li.hecho")).length === 3 && await pa.$eval("#btn-siguiente", (b) => b.hidden) && (await pa.evaluate(() => JSON.parse(localStorage.getItem("medex.estado")).informeVisto)) === true);
    check("barra inferior oculta en escritorio", !(await pa.isVisible("#barra-inferior")));
    await pa.click('[data-modo="profesional"]'); await pa.waitForTimeout(200); await pa.click("#btn-consulta-pantalla"); await pa.waitForTimeout(400);
    check("pantalla de consulta: siete bloques seguidos, sin pestañas, columna izquierda fija", (await pa.$$("#contenido-tab .consulta-bloque")).length === 7 && !(await pa.isVisible(".tabs")) && (await pa.$eval("main > aside", (e) => getComputedStyle(e).position)) === "sticky");
    await pa.click("#btn-consulta-pantalla"); await pa.waitForTimeout(300);
    check("vuelta a la vista normal con pestañas", await pa.isVisible(".tabs") && (await pa.$$("#contenido-tab .consulta-bloque")).length === 0);
    await anchoCtx.close();
    const enCtx = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US" }); const pe = await enCtx.newPage();
    await pe.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" }); await pe.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
    check("navegador en inglés: interfaz traducida y visible (sin la clase de espera)", (await pe.textContent('[data-tab="cuando"]')).includes("When") && !(await pe.evaluate(() => document.documentElement.classList.contains("i18n-espera"))) && (await pe.$eval("main", (m) => getComputedStyle(m).visibility)) === "visible");
    await enCtx.close();
  }),
  bloque("Sin conexión (service worker, en paralelo)", async (check) => {
    const offCtx = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "es-ES" });
    await offCtx.addInitScript(() => { try { localStorage.setItem("medex.guia", "1"); } catch {} });
    const po = await offCtx.newPage();
    po.on("pageerror", (e) => errores.push("sin conexión: " + e.message));
    await po.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" });
    // en local (http) la app no registra el service worker; aquí se registra a mano y se espera a que tome el control
    await po.evaluate(async () => { await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready; });
    await po.reload({ waitUntil: "networkidle" });
    check("service worker instalado y controlando la página", await po.evaluate(() => !!navigator.serviceWorker.controller));
    const cache = await po.evaluate(async () => { const ks = (await caches.keys()).filter((k) => k.startsWith("medex-")); const c = await caches.open(ks[0]); return (await c.keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search); });
    check("la precarga incluye ilustraciones, idiomas y PDF, pero no las capturas de la guía", cache.some((u) => u.includes("/assets/img/sppb-silla.webp")) && cache.some((u) => /\/js\/i18n\/en\.js\?v=/.test(u)) && cache.some((u) => /\/js\/pdf\.js\?v=/.test(u)) && !cache.some((u) => u.includes("/assets/guia/")));
    await offCtx.setOffline(true);
    await po.reload({ waitUntil: "domcontentloaded" });
    await po.waitForFunction(() => /principios/.test(document.querySelector("#kb-version")?.textContent || ""), null, { timeout: 15000 });
    await po.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
    check("sin conexión: la app arranca con la base de conocimiento", await po.isVisible("#buscar"));
    await po.waitForFunction(() => { const i = document.querySelector("#ilustracion img"); return i && i.complete; }, null, { timeout: 5000 }).catch(() => {});
    check("sin conexión: la ilustración de inicio se ve", await po.$eval("#ilustracion img", (i) => i.complete && i.naturalWidth > 0));
    await po.waitForFunction(() => /\d/.test(document.querySelector("#kb-version")?.textContent || ""), null, { timeout: 5000 });
    await po.fill("#buscar", "sintrom"); await po.waitForSelector("#sugerencias li", { timeout: 8000 });
    check("sin conexión: busca por marca comercial (nomenclátor en caché)", /sintrom|acenocumarol/i.test(await po.textContent("#sugerencias")));
    await po.keyboard.press("Escape");
    // desde la v1.3.19, al pasar a inglés (o volver de él) la página se recarga para cargar el contenido clínico en ese idioma: aquí, desde la caché
    await Promise.all([po.waitForEvent("load", { timeout: 10000 }).catch(() => {}), po.selectOption("#idioma", "en")]);
    await po.waitForFunction(() => document.documentElement.lang === "en" && /\d/.test(document.querySelector("#kb-version")?.textContent || ""), null, { timeout: 10000 }).catch(() => {});
    check("sin conexión: se puede cambiar a inglés (diccionario precargado); la página se recarga desde la caché y, sin el contenido en inglés guardado, la base sigue en español", await po.evaluate(() => document.documentElement.lang) === "en" && (await po.textContent('[data-tab="cuando"]')).includes("When") && await po.isVisible("#buscar") && !/translation has not/.test(await po.textContent("#aviso")));
    await offCtx.setOffline(false);
    await offCtx.close();
  }),
  bloque("Contenido clínico en inglés (segunda tanda, 20; en paralelo)", async (check) => {
    const iCtx = await navegador.newContext({ viewport: { width: 1280, height: 900 }, locale: "es-ES" }); const pi = await iCtx.newPage();
    const errI = [], pedidos = []; pi.on("pageerror", (e) => errI.push(e.message)); pi.on("request", (r) => { if (/contenido\.js|data\/en\//.test(r.url())) pedidos.push(r.url()); });
    await iCtx.addInitScript(() => { try { localStorage.setItem("medex.guia", "1"); } catch {} });
    const lista = () => pi.waitForFunction(() => /v\d/.test(document.querySelector("#kb-version")?.textContent || ""), null, { timeout: 15000 });
    const informe = () => pi.evaluate(() => document.querySelector("#contenido-tab")?.innerText || "");
    const abre = async (m) => { await pi.evaluate((m) => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); const b = document.createElement("button"); b.dataset.abre = m; b.hidden = true; document.body.append(b); b.click(); b.remove(); }, m); await pi.waitForSelector(`dialog#${m}[open]`, { timeout: 25000 }); await pi.waitForTimeout(200); return (await pi.$eval(`dialog#${m}`, (d) => d.innerText)).replace(/\s+/g, " "); };
    await pi.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" }); await lista();
    await pi.click("#btn-anadir"); await pi.click("#btn-pegar"); await pi.fill("#pegar", "Bisoprolol 5 mg 1-0-0\nMetformina 850 mg 1-0-1\nSintrom 4 mg 0-0-1\nFurosemida 40 mg 1-0-0"); await pi.click("#btn-importar"); await pi.waitForFunction(() => /\d/.test(document.querySelector("#pegar-aviso")?.textContent || ""), null, { timeout: 25000 }); await pi.waitForTimeout(300);
    check("en español no se descarga nada del inglés y el informe está en español", pedidos.length === 0 && /Betabloqueantes/.test(await informe()) && !/translation/.test(await pi.textContent("#aviso")));
    await Promise.all([pi.waitForEvent("load", { timeout: 15000 }), pi.selectOption("#idioma", "en")]); await lista(); await pi.waitForTimeout(400);
    check("al elegir inglés la página se recarga y descarga el módulo y el diccionario; la lista sigue ahí", pedidos.some((u) => /js\/contenido\.js\?v=/.test(u)) && pedidos.some((u) => /data\/en\/contenido\.json/.test(u)) && (await pi.$$("#lista-meds li")).length === 4 && (await pi.evaluate(() => document.documentElement.lang)) === "en", pedidos.join());
    const inf = await informe(), listaTxt = (await pi.textContent("#lista-meds")).replace(/\s+/g, " ");
    check("el informe sale en inglés: familias, reglas y nombres de los medicamentos", /Beta-blockers/.test(inf) && /how hard the effort feels/.test(inf) && !/Betabloqueantes|guíese por la sensación/.test(inf) && /Metformin\b/.test(listaTxt) && /Acenocoumarol/.test(listaTxt) && /Loop diuretics/.test(listaTxt), inf.slice(0, 200));
    check("el aviso de la base dice que la traducción no está revisada", /translation has not been clinically reviewed/.test(await pi.textContent("#aviso")));
    await pi.click('[data-tab="interacciones"]'); await pi.waitForTimeout(300);
    check("las interacciones, también: efecto y qué hacer", /Dehydration from diuretics increases the risk of lactic acidosis/.test(await informe()) && /stop metformin temporarily/.test(await informe()));
    await pi.fill("#buscar", "metformina"); await pi.waitForSelector("#sugerencias li"); const sEs = await pi.textContent("#sugerencias");
    await pi.fill("#buscar", "oral iron"); await pi.waitForSelector("#sugerencias li"); const sEn = await pi.textContent("#sugerencias");
    check("el buscador encuentra los medicamentos por su nombre en inglés y en español", /Metformin/.test(sEs) && /Oral iron/.test(sEn));
    await pi.fill("#buscar", ""); await pi.keyboard.press("Escape");
    const mitos = await abre("mitos"), escalas = await abre("escalas"), dolor = await abre("dolor");
    check("los módulos que se abren con data-abre traducen su contenido al abrirse (mitos, escalas, «Me duele…»)", /With a beta-blocker the pulse does not rise, so exercise does nothing for me/.test(mitos) && /Sarcopenia \(low muscle strength\)/.test(escalas) && /Physical activity vital sign/.test(escalas) && /Lower back/.test(dolor) && !/Con un betabloqueante|poca fuerza muscular/.test(mitos + escalas));
    // segunda parte: lo que escribe el propio código (tablas y textos marcados con js/tr.js)
    await pi.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
    await pi.fill("#edad", "72"); await pi.$eval("#edad", (e) => e.dispatchEvent(new Event("change", { bubbles: true }))); await pi.waitForTimeout(300);
    check("los datos de la persona y los síntomas del cribado (que se pintan antes de traducir) salen en inglés", /72 years/.test(await pi.textContent("#contexto")) && /Pain, tightness or discomfort in the chest/.test(await pi.textContent("#crib-sintomas")) && !/Dolor, opresión/.test(await pi.textContent("#crib-sintomas")));
    const pestana = async (t) => { await pi.evaluate((t) => document.querySelector(`[role=tab][data-tab="${t}"]`).click(), t); await pi.waitForTimeout(300); return informe(); };
    const aer = await pestana("aerobico"), cua = await pestana("cuando");
    check("la zona de intensidad, la cita de la fuente y el horario de las tomas, también", /RPE 12–13 \(can talk, not sing\)/.test(aer) && /Talk test: moderate = can talk but not sing/.test(aer) && /AEMPS SmPC 4\.4/.test(aer) && !/FT AEMPS/.test(aer) && /peak diuretic effect/.test(cua) && !/efecto diurético|molestias digestivas/.test(cua), (aer + cua).slice(0, 200));
    const herr = async (id) => { await pi.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); document.querySelector("[data-centro]").click(); }); await pi.waitForSelector("dialog[open] .ce-t", { timeout: 25000 }); await pi.evaluate((id) => document.querySelector(`dialog[open] .ce-t[data-id="${id}"] .ce-b`).click(), id); await pi.waitForTimeout(700); return pi.evaluate(() => [...document.querySelectorAll("dialog[open]")].map((d) => d.innerText).join(" ").replace(/\s+/g, " ")); };
    const ses = await herr("sesion"), apr = await herr("aprende"), glo = await herr("glosario"), pas = await herr("pastillero"), bib = await herr("biblioteca");
    check("la sesión guiada, Aprende, el glosario, el pastillero y la biblioteca de ejercicios salen en inglés", /I have no fever and do not feel ill/.test(ses) && /Blood sugar and exercise/.test(apr) && /Left ventricular ejection fraction/.test(glo) && /LVEF/.test(glo) && /stomach upset just after the dose/.test(pas) && /Standing up from a chair/.test(bib), [ses, apr, glo, pas, bib].map((x) => x.slice(0, 60)).join(" | "));
    const restos = (ses + apr + glo + pas + bib + aer + cua).match(/[^.]{0,30}(?:[¿¡]|\b(?:días|semana|ejercicios|consulte|evite|fármacos?|también)\b)[^.]{0,30}/);
    check("y sin restos de español en esas pantallas", !restos, restos?.[0]);
    await pi.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
    await Promise.all([pi.waitForEvent("load", { timeout: 15000 }), pi.selectOption("#idioma", "es")]); await lista(); await pi.waitForTimeout(400);
    check("al volver a español se recarga y todo vuelve al original", /Betabloqueantes/.test(await informe()) && !/translation has not/.test(await pi.textContent("#aviso")) && (await pi.$$("#lista-meds li")).length === 4 && /Con un betabloqueante el pulso no sube/.test(await abre("mitos")) && /72 años/.test(await pi.textContent("#contexto")) && /Dolor, opresión o molestia/.test(await pi.textContent("#crib-sintomas")));
    check("sin errores de JavaScript en ninguno de los dos sentidos", errI.length === 0, errI.join(" | ").slice(0, 200));
    await iCtx.close();
  }),
  bloque("Enciclopedia pública y enlaces de entrada (segunda tanda, 19; en paralelo)", async (check) => {
    const eCtx = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "es-ES", serviceWorkers: "block" }); const pe = await eCtx.newPage();
    const errE = []; pe.on("pageerror", (e) => errE.push(e.message));
    await pe.goto(`http://localhost:${PORT}/enciclopedia/`, { waitUntil: "load" });
    check("índice de la enciclopedia: título, buscador y un enlace por cada página (443 + 18)", (await pe.textContent("h1")) === "Medicamentos y ejercicio físico" && (await pe.$$("ul.indice li a")).length === 461 && (await pe.isVisible("#q")));
    check("mejoras 877–880: cabecera de noche con las tres cifras y el buscador dentro, letras que se quedan fijas al bajar y sin desbordes en el móvil", (await pe.$$(".hero .cifras li")).length === 3 && (await pe.isVisible(".hero #q")) && (await pe.$eval(".letras", (l) => getComputedStyle(l).position)) === "sticky" && (await pe.$$("h2.letra small")).length >= 20 && (await pe.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)));
    await pe.fill("#q", "sintrom"); await pe.waitForTimeout(150);
    check("buscar por la marca (Sintrom) deja solo ese medicamento", (await pe.textContent("#cuenta")) === "1 resultado" && (await pe.$$eval("ul.indice li:not([hidden]) b", (x) => x.map((y) => y.textContent).join())) === "Acenocumarol");
    await pe.fill("#q", "estatinas"); await pe.waitForTimeout(150);
    check("si no hay nombre ni marca que coincida, busca por la familia (estatinas)", (await pe.$$("ul.indice li:not([hidden])")).length >= 4 && (await pe.$$eval("ul.indice li:not([hidden]) b", (x) => x.map((y) => y.textContent).join())).includes("Atorvastatina"));
    await pe.fill("#q", "zzzz"); await pe.waitForTimeout(150);
    check("sin resultados lo dice", /Sin resultados/.test(await pe.textContent("#cuenta")) && (await pe.$$("ul.indice li:not([hidden])")).length === 0);
    await pe.goto(`http://localhost:${PORT}/enciclopedia/bisoprolol.html`, { waitUntil: "load" });
    check("página de Bisoprolol: sus secciones, sus reglas con fuente y sin desbordes en el móvil", (await pe.textContent("h1")) === "Bisoprolol y ejercicio físico" && (await pe.$$("section#general, section#aerobico, section#fuerza, section#equilibrio")).length === 4 && (await pe.$$(".regla")).length >= 6 && (await pe.$$eval(".regla", (r) => r.every((x) => x.querySelector("small")))) && (await pe.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)));
    await pe.click(".cta .btn"); await pe.waitForSelector("#ficha[open]", { timeout: 15000 }).catch(() => {});
    check("su botón abre la aplicación con la ficha de Bisoprolol, sin recorrido de bienvenida y sin tocar la lista", (await pe.$eval("#ficha", (d) => d.open).catch(() => false)) && /Bisoprolol/.test(await pe.textContent("#ficha-cuerpo")) && !(await pe.evaluate(() => location.hash)) && (await pe.$$("#lista-meds li")).length === 0 && !(await pe.isVisible("#guia-cerrar").catch(() => false)));
    await pe.goto(`http://localhost:${PORT}/enciclopedia/situacion-hipertension.html`, { waitUntil: "load" });
    check("página de la hipertensión: la regla revisada de la base y el enlace a su receta", (await pe.textContent("h1")) === "Hipertensión arterial y ejercicio físico" && /180\/110/.test(await pe.textContent("#especifico")) && (await pe.$eval(".cta .btn", (a) => a.getAttribute("href"))) === "../#abre=receta:hipertension");
    await pe.click(".cta .btn"); await pe.waitForSelector("#receta[open] #rx-ficha", { timeout: 15000 }).catch(() => {});
    check("su botón abre la aplicación con la receta de esa situación", (await pe.$eval("#rx-ficha", (f) => f.dataset.id).catch(() => "")) === "hipertension");
    check("sin errores de JavaScript en la enciclopedia ni al entrar desde ella", errE.length === 0, errE.join(" | ").slice(0, 200));
    await eCtx.close();
  }),
]);

try {
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" });
  await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
  await p.selectOption("#idioma", "es");
  await p.click("#guia-cerrar");

  console.log("Carga");
  check("título con nombre y subtítulo", (await p.title()).includes("Pauta Activa"));
  check("estado vacío con mosaico e ilustración", await p.$eval("body", (b) => b.classList.contains("sin-meds")) && await p.isVisible("#ilustracion"));
  check("añadir rápido visible", await p.isVisible("#rapido"));
  await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("597") || document.querySelector("#kb-version").textContent.includes("principios"), null, { timeout: 15000 });

  console.log("Medicación");
  const add = async (q, d) => { await p.fill("#buscar", q); await p.waitForSelector("#sugerencias li"); await p.click("#sugerencias li"); if (d) await p.fill("#dosis", String(d)); await p.click("#form-med button[type=submit]"); await p.waitForTimeout(80); };
  await p.fill("#edad", "78"); await p.check("#caidas"); await p.check("#cond-diabetes"); await p.check("#cond-insuficiencia_cardiaca");
  await add("bisoprolol", 5); await add("furosemida", 40); await add("sintrom", 2); await add("metformina", 850); await add("novorapid");
  check("5 fármacos en la lista", (await p.$$("#lista-meds li")).length === 5);
  check("insulina sin dosis prerrellenada", /sin dosis|dosis no indicada/.test(await p.textContent("#lista-meds li:nth-child(5) .med-dosis")));
  await p.fill("#buscar", "omeprazol 20"); await p.waitForSelector("#sugerencias li");
  check("búsqueda por palabras sueltas sobre el nomenclátor", (await p.textContent("#sugerencias li")).toUpperCase().includes("OMEPRAZOL"));
  await p.keyboard.press("Escape");
  await p.click("#lista-meds li:nth-child(1) .editar"); await p.fill("#lista-meds li:nth-child(1) .editor input", "10"); await p.click("#lista-meds li:nth-child(1) .editor button[type=submit]"); await p.waitForTimeout(150);
  check("editar en sitio", (await p.textContent("#lista-meds li:nth-child(1) .med-dosis")).includes("10"));
  await p.click("#lista-meds li:nth-child(2) .pausar"); await p.waitForTimeout(150);
  check("pausar fármaco", await p.$eval("#lista-meds li:nth-child(2)", (e) => e.classList.contains("pausado")));
  await p.click("#lista-meds li:nth-child(2) .pausar"); await p.waitForTimeout(150);
  await p.click("#lista-meds li:nth-child(4) .quitar"); await p.waitForTimeout(150); await p.click("#toast button"); await p.waitForTimeout(150);
  check("quitar y deshacer", (await p.$$("#lista-meds li")).length === 5);

  console.log("Añadir tal cual (no está en la base)");
  await p.fill("#buscar", "Avefresh"); await p.waitForSelector("#sugerencias li.libre-op"); await p.click("#sugerencias li.libre-op"); await p.waitForTimeout(150);
  check("producto desconocido añadido tal cual", (await p.$$("#lista-meds li.libre")).length === 1 && (await p.$$("#lista-meds li")).length === 6);
  check("el informe sigue calculándose con los conocidos", !(await p.$eval("#informe", (e) => e.hidden)));
  await p.click("#lista-meds li.libre .quitar"); await p.waitForTimeout(150);

  console.log("Pegar lista y no reconocidos");
  await p.click("#btn-anadir"); await p.click("#btn-pegar"); await p.fill("#pegar", "Atorvastatina 40 mg 0-0-1\nFantasiol 10 mg 1-0-0"); await p.click("#btn-importar"); await p.waitForTimeout(200);
  check("línea reconocida añadida", (await p.$$("#lista-meds li")).length === 6);
  check("línea no reconocida avisada", await p.isVisible("#no-reconocidos"));

  console.log("Informe");
  await p.click("#btn-ir-informe"); await p.waitForTimeout(300);
  check("veredicto presente", (await p.textContent("#veredicto")).length > 20);
  check("lo esencial con 3–5 puntos", [3, 4, 5].includes((await p.$$("#esencial .esencial li")).length));
  check("«De un vistazo»: semáforo de tres columnas, plan semanal de tres filas y ritmo", (await p.$$("#vistazo .semaforo-col")).length === 3 && (await p.$$("#vistazo .tabla-plan tbody tr")).length === 3 && (await p.textContent("#vistazo .ritmo")).includes("ritmo"));
  await p.click("#btn-vistazo-semana"); await p.waitForTimeout(200);
  check("«Ver mi semana» abre la pestaña Mi plan", (await p.$eval('[data-tab="plan"]', (b) => b.getAttribute("aria-selected"))) === "true");
  await p.click('[data-tab="general"]'); await p.waitForTimeout(200);
  check("señales de alarma", (await p.$$("#alarma-card li")).length >= 5);
  check("tarjeta Hoy", await p.isVisible("#hoy"));
  check("«Hoy, con cuidado»: hasta 3 cuidados según su medicación, con su «¿Por qué?»", [1, 2, 3].includes((await p.$$("#hoy .hoy-cuidados li")).length) && (await p.$$("#hoy .hoy-cuidados [data-porque]")).length >= 1);
  await p.click("#btn-sencillo-hoy"); await p.waitForTimeout(400);
  check("modo sencillo: solo la pantalla de hoy, con la sesión, la voz y los cuidados", await p.$eval("body", (b) => b.classList.contains("sencillo")) && await p.isVisible("#sencillo #sen-tit") && !(await p.isVisible("#panel-medicacion")) && ((await p.$$("#sencillo #sen-empezar")).length === 1 || /descansar/.test(await p.textContent("#sen-tit"))));
  await p.click("#sencillo [data-sen-salir]"); await p.waitForTimeout(300);
  check("«Ver todo» vuelve a la aplicación completa", !(await p.$eval("body", (b) => b.classList.contains("sencillo"))) && await p.isVisible("#panel-medicacion"));
  check("glosario presente", (await p.$$("abbr.glos")).length >= 1);
  await p.waitForSelector('details[data-sec="beneficios"] .ben-t', { timeout: 5000 }).catch(() => {});
  check("«Lo que el ejercicio hace por usted»: tarjetas con cifra, tipo de estudio y enlace a la fuente (DOI), sin marca de borrador", (await p.$$('details[data-sec="beneficios"] .ben-t')).length >= 1 && (await p.$$eval('details[data-sec="beneficios"] .ben-fuentes a', (as) => as.length > 0 && as.every((a) => a.href.startsWith("https://doi.org/10.") && a.rel.includes("noopener")))) && !(await p.$('details[data-sec="beneficios"] .ben-borrador')) && /beneficio/.test(await p.textContent('details[data-sec="beneficios"] .resumen-sec').catch(() => "")));
  const HABS = 'details[data-sec="habitos"]';
  await p.waitForSelector(`${HABS} .hab-vacio`, { state: "attached", timeout: 5000 }).catch(() => {});
  check("alcohol, tabaco y café: sin responder, la sección va plegada y lo dice", !(await p.$eval(HABS, (d) => d.open)) && /Sin responder/.test(await p.textContent(`${HABS} .resumen-sec`)));
  await p.click(`${HABS} > summary`); await p.click(`${HABS} .hab-responder`); await p.waitForTimeout(500);
  check("«Responder ahora» abre las tres preguntas en «Sus datos»", await p.$eval("#bloque-habitos", (d) => d.open) && (await p.$$('#bloque-habitos input[type="radio"]')).length === 9);
  await p.click('input[name="hab-alcohol"][value="diario"]'); await p.click('input[name="hab-tabaco"][value="no"]'); await p.click('input[name="hab-cafe"][value="medio"]');
  await p.waitForSelector(`${HABS} .hab-r`, { state: "attached", timeout: 5000 }).catch(() => {});
  check("alcohol a diario con Sintrom, insulina y metformina: avisos con su nivel, sus fármacos y su fuente; se guarda", (await p.$$(`${HABS} .hab-r.nivel-alerta[data-hab-r="alc_acenocumarol"]`)).length === 1 && (await p.$$(`${HABS} .hab-r[data-hab-r="alc_hipoglucemia"]`)).length === 1 && (await p.$$(`${HABS} .hab-r[data-hab-r="alc_metformina"] .chip`)).length === 1 && /avisos/.test(await p.textContent(`${HABS} .resumen-sec`)) && (await p.textContent(`${HABS} .hab-p[data-h="alcohol"] b`)) === "A diario" && JSON.parse(await p.evaluate(() => localStorage.getItem("medex.estado"))).habitos.alcohol === "diario");
  await p.click('input[name="hab-alcohol"][value="no"]'); await p.waitForTimeout(400);
  check("si no bebe ni fuma y toma de 1 a 3 cafés, con esta lista no hay cruces destacados", (await p.$$(`${HABS} .hab-r`)).length === 0 && (await p.$$(`${HABS} .hab-bien`)).length === 1 && /Sin cruces/.test(await p.textContent(`${HABS} .resumen-sec`)));
  const tabs = await p.$$eval(".tabs [role=tab] .cnt", (es) => es.map((e) => e.textContent.trim()));
  check("recuentos en pestañas", tabs.some((x) => x !== ""));
  await p.click('[data-tab="interacciones"]'); await p.waitForTimeout(200);
  check("interacciones listadas", (await p.$$("#contenido-tab .ddi")).length >= 1);
  await p.waitForSelector("#contenido-tab .im-mapa .im-vis > *", { timeout: 5000 }).catch(() => {});
  const marcasMapa = () => p.$$eval("#contenido-tab .im-mapa :is(button.im-c, .im-a)", (xs) => xs.length);
  const nDdi = (await p.$$("#contenido-tab .ddi")).length, nMarcas = await marcasMapa();
  check("mapa de interacciones: una casilla o un arco por interacción y, en la ficha, la más importante", nMarcas >= 1 && nMarcas <= nDdi && /\+/.test(await p.textContent("#contenido-tab .im-ficha h4").catch(() => "")));
  const vistaIni = await p.$eval('#contenido-tab .im-vista [aria-pressed="true"]', (b) => b.dataset.imV).catch(() => "");
  await p.click(`#contenido-tab .im-vista [data-im-v="${vistaIni === "tabla" ? "red" : "tabla"}"]`); await p.waitForTimeout(200);
  check("se cambia entre tabla de cruces y red con las mismas interacciones, y se recuerda", (await marcasMapa()) === nMarcas && (await p.evaluate(() => localStorage.getItem("medex.im-vista"))) === (vistaIni === "tabla" ? "red" : "tabla"));
  await p.click("#contenido-tab .im-mapa :is(.im-nom, .im-nodo) >> nth=0"); await p.waitForTimeout(150);
  check("al tocar un medicamento, la ficha enseña todas las suyas", (await p.$$("#contenido-tab .im-ficha .im-mini li")).length >= 1);
  await p.click("#contenido-tab .im-ficha [data-im-par] >> nth=0"); await p.waitForTimeout(150); await p.click("#contenido-tab .im-ficha [data-im-ver]"); await p.waitForTimeout(700);
  check("«Ver en la lista» lleva a esa interacción del texto completo", (await p.evaluate(() => document.activeElement?.id || "")).startsWith("ddi-"));
  const medsAntesSim = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("medex.estado")).meds));
  await p.click("#contenido-tab .im-mapa :is(.im-nom, .im-nodo) >> nth=0"); await p.waitForTimeout(150);
  const nombreSim = (await p.textContent("#contenido-tab .im-ficha h4").catch(() => "")).trim();
  await p.click("#contenido-tab .im-ficha [data-im-sim]"); await p.waitForSelector("#simula[open] .sim-tiles", { timeout: 5000 }).catch(() => {});
  check("desde el mapa, «¿Qué cambia sin él?» abre el simulador con ese medicamento quitado y cinco cifras de antes y después", (await p.$$("#simula [data-sim]:checked")).length === 1 && (await p.textContent("#simula .sim-med.quitado").catch(() => "")).includes(nombreSim) && (await p.$$("#simula .sim-tile")).length === 5 && /→/.test(await p.textContent("#simula #sim-vivo")));
  check("aviso de no cambiar nada por su cuenta y resumen orientativo", /por su cuenta/.test(await p.textContent("#simula .sim-aviso")) && /no sustituye/.test(await p.textContent("#simula .sim-nota")));
  await p.click("#simula [data-sim-reiniciar]"); await p.waitForTimeout(200);
  check("«Volver a empezar» quita las marcas y las cifras", (await p.$$("#simula [data-sim]:checked")).length === 0 && (await p.$$("#simula .sim-tile")).length === 0);
  await p.click("#sim-cerrar"); await p.waitForTimeout(150);
  check("la simulación no toca la lista de verdad", (await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("medex.estado")).meds))) === medsAntesSim);
  await p.click('[data-tab="cuando"]'); await p.waitForTimeout(200);
  check("franja horaria pintada", (await p.textContent("#contenido-tab")).length > 50);
  await p.click('[data-tab="general"]'); await p.waitForTimeout(200);
  await p.click("#sintomas-card summary"); await p.click('#sintomas-card button[data-s="mareo"]'); await p.waitForTimeout(150);
  check("síntomas → fármacos posibles", (await p.textContent("#sintoma-detalle")).includes("contribuir"));
  {
    const chip = await p.$(".pq-chips .pq-btn");
    check("«¿Por qué?» en las tarjetas de los medicamentos y en los efectos a vigilar", !!chip && (await p.$$("#perfil .pq-mini")).length >= 1);
    await p.evaluate(() => { const b = document.querySelector(".pq-chips .pq-btn"); b.closest("details").open = true; b.click(); });
    await p.waitForSelector("#porque[open]", { timeout: 5000 }).catch(() => {});
    check("el explicador se abre en el paso 1 con su escena, qué hacer y fuentes", await p.$eval("#porque", (d) => d.open).catch(() => false) && await p.$eval(".pq-escena", (e) => e.dataset.paso === "1" && !!e.querySelector("svg path")) && (await p.$$(".pq-hacer li")).length >= 3 && /Fuentes/.test(await p.textContent(".pq-fuentes")));
    await p.click('#porque [data-pq="sig"]'); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(150);
    check("se avanza con «Siguiente» y con las flechas", await p.$eval(".pq-escena", (e) => e.dataset.paso) === "3" && /Paso 3 de 4/.test(await p.textContent(".pq-paso")));
    await p.click("#pq-cerrar"); await p.waitForTimeout(150);
  }

  console.log("Mi plan");
  await p.click('[data-tab="plan"]'); await p.waitForTimeout(250);
  check("tira de 7 días y sesión del día", (await p.$$(".tira .dia")).length === 7 && (await p.$$(".plan-dia .bloques li")).length >= 3);
  check("iconos de grupo terapéutico en la lista", (await p.$$("#lista-meds .ic-grupo.g-corazon")).length >= 1 && (await p.$$("#lista-meds .ic-grupo.g-azucar")).length >= 1);
  check("pictogramas, claves y variantes en los ejercicios", (await p.$$(".plan-dia .picto")).length >= 3 && (await p.$$(".plan-dia .variantes")).length >= 1 && (await p.$$(".plan-dia .clave")).length >= 1);
  await p.click(".plan-dia .picto-btn >> nth=1"); await p.waitForSelector("#ejercicio[open]", { timeout: 5000 }).catch(() => {});
  await p.waitForFunction(() => document.querySelector("#ejercicio .ej-foto img")?.naturalWidth > 0, null, { timeout: 5000 }).catch(() => {});
  check("tocar el dibujo abre su ficha: la ilustración, cómo se hace y errores frecuentes", await p.$eval("#ejercicio", (d) => d.open).catch(() => false) && (await p.$eval("#ejercicio .ej-foto img", (i) => i.naturalWidth)) === 960 && (await p.$$("#ejercicio .ej-errores li")).length >= 3);
  await p.click("#ejercicio [data-mover]"); await p.waitForTimeout(250);
  check("«Ver en movimiento» cambia la ilustración por la figura (en pruebas, las dos posturas quietas) y se vuelve", (await p.$$("#ejercicio .ej-dos figure")).length === 2 && !(await p.$("#ejercicio .ej-foto")) && (await p.getAttribute("#ejercicio [data-mover]", "aria-pressed")) === "true");
  await p.click("#ejercicio [data-mover]"); await p.waitForTimeout(150); check("y otra vez la ilustración", !!(await p.$("#ejercicio .ej-foto img")) && !(await p.$("#ejercicio .ej-dos")));
  await p.click("#ej-cerrar"); await p.waitForTimeout(150);
  const detalleAntes = await p.textContent(".plan-dia .bloques li:nth-child(2) .detalle");
  await p.click('.plan-dia .bloques li:nth-child(2) .variantes [data-v="facil"]'); await p.waitForTimeout(200);
  check("variante «más fácil» cambia la descripción y se recuerda", (await p.textContent(".plan-dia .bloques li:nth-child(2) .detalle")) !== detalleAntes && (await p.$eval('.plan-dia .bloques li:nth-child(2) .variantes [data-v="facil"]', (b) => b.getAttribute("aria-pressed"))) === "true");
  await p.click('.plan-dia .bloques li:nth-child(2) .variantes [data-v="normal"]'); await p.waitForTimeout(150);
  check("mis días: 7 chips, 6 activos", (await p.$$(".dias-chips [data-dia]")).length === 7 && (await p.$$(".dias-chips [data-dia].activo")).length === 6);
  await p.click(".mis-dias summary"); await p.waitForTimeout(150);
  await p.click('.dias-chips [data-dia="2"]'); await p.waitForTimeout(200);
  check("quitar el martes lo deja en descanso", (await p.$$(".dias-chips [data-dia].activo")).length === 5 && (await p.$$(".tira .dia.descanso")).length === 2);
  await p.click('.dias-chips [data-dias="tipo"]'); await p.waitForTimeout(200);
  await p.click("#btn-sesion"); await p.waitForTimeout(200);
  check("sesión guiada abierta con el chequeo previo", await p.$eval("#sesion", (e) => e.open) && (await p.$$("#chequeo input")).length >= 3);
  await p.click("#chequeo-continuar"); await p.waitForTimeout(150);
  check("sin marcar nada: hoy mejor no entrenar", await p.$eval("#chequeo-resultado", (e) => e.classList.contains("r-no")));
  for (const c of await p.$$("#chequeo input")) await c.check();
  await p.click("#chequeo-continuar"); await p.waitForTimeout(200);
  check("todo marcado: cronómetro con anillo y bloques con pictograma", await p.isVisible("#crono") && (await p.$$("#sesion .anillo-crono")).length === 1 && (await p.$$("#sesion .bloques .picto")).length >= 3);
  check("constantes en la sesión (glucosa por insulina, pulso por betabloqueante)", (await p.$$("#sesion-const input")).length >= 3);
  if (await p.evaluate(() => "speechSynthesis" in window)) {
    check("entrenador por voz: casilla marcada por defecto", await p.$eval("#voz-on", (c) => c.checked));
    await p.click("#crono-btn"); await p.waitForTimeout(600);
    const voz = await p.evaluate(() => window.__paVoz || []);
    check("al iniciar dice la sesión, las señales de alarma y el primer ejercicio", /Empezamos/.test(voz[0] || "") && /dolor en el pecho/.test(voz[0] || "") && /Ejercicio 1 de/.test(voz[1] || ""), JSON.stringify(voz));
    check("ejercicio en curso resaltado con su tiempo", await p.$eval("#sesion .bloques.grande > li:nth-child(1)", (li) => li.classList.contains("en-curso")) && /quedan/.test(await p.textContent("#crono-ahora .ca-queda")));
    await p.click("#ses-sig"); await p.waitForTimeout(300);
    check("«Siguiente» marca el ejercicio y pasa al otro, y lo dice", await p.$eval("#sesion .bloques.grande > li:nth-child(1) input", (c) => c.checked) && await p.$eval("#sesion .bloques.grande > li:nth-child(2)", (li) => li.classList.contains("en-curso")) && /Ejercicio 2 de/.test((await p.evaluate(() => window.__paVoz)).at(-1)));
    await p.click("#crono-btn"); await p.waitForTimeout(150);
  }
  await p.fill('#sesion-const input[name="glucosa_antes"]', "140"); await p.fill('#sesion-const input[name="fc"]', "95");
  // 945: con el tiempo en marcha se mantiene pulsado. Se suelta cuando la sesión se ha cerrado, no al cabo de un tiempo fijo: 950 ms dejaban 100 de margen sobre los 850 de la aplicación y, con la máquina cargada, no bastaba
  await (async (p) => { const b = p.locator("#sesion-terminar"); await b.scrollIntoViewIfNeeded(); const r = await b.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForSelector("#sesion:not([open])", { state: "attached", timeout: 15000 }).catch(() => {}); await p.mouse.up(); })(p); await p.waitForTimeout(400);
  if (await p.waitForSelector("#sesion-hecha[open]", { timeout: 4000 }).catch(() => null)) { check("al terminar, la pantalla de sesión completada con sus cifras", (await p.$$("#sesion-hecha .he-cifras dd")).length >= 2); await p.click("#sesion-hecha [data-vn-cerrar]"); }
  await p.waitForSelector(".plan-cab .anillos", { timeout: 5000 }).catch(() => {});
  check("sesión registrada en la semana", (await p.$$(".tira .dia.hecho")).length === 1 && !/^0\//.test((await p.textContent(".plan-cab .anillos-ley li.a1 b")) || "0/"));
  { const tipoReg = await p.evaluate(() => JSON.parse(localStorage.getItem("medex.diario"))[0].tipo); const f = ["fuerza", "fuerza_eq"].includes(tipoReg) ? 1 : 0, e = ["fuerza_eq", "equilibrio"].includes(tipoReg) ? 1 : 0;
    check(`tres anillos (moverse, fuerza, equilibrio) con la sesión de ${tipoReg} donde toca`, (await p.$$(".plan-cab .anillos circle.v")).length === 3 && (await p.textContent(".plan-cab .anillos-ley li.a2 b")).startsWith(f + "/") && (await p.textContent(".plan-cab .anillos-ley li.a3 b")).startsWith(e + "/")); }
  await p.click(".aprende-tile [data-aprende]"); await p.waitForSelector("#aprende[open]", { timeout: 5000 }).catch(() => {});
  check("«Aprende»: diez lecciones, las recomendadas primero", (await p.$$("#aprende .apr-lista button")).length === 10 && (await p.$$("#aprende .apr-lista .apr-chip")).length >= 1);
  await p.click("#aprende .apr-lista button >> nth=0"); for (let i = 0; i < 4; i++) { await p.click("#aprende [data-sig]"); await p.waitForTimeout(60); }
  await p.click("#aprende [data-o] >> nth=0"); await p.waitForTimeout(100);
  check("tras las 4 tarjetas, preguntas con la respuesta buena marcada y su explicación", (await p.$$("#aprende .apr-opciones .bien")).length === 1 && await p.isVisible("#aprende .apr-expl"));
  await p.click("#apr-cerrar"); await p.waitForTimeout(150);
  check("azulejo «Pruebas de forma física» en Mi plan, aún sin hacer", await p.isVisible(".pruebas-tile [data-pruebas]") && /Seis pruebas/.test(await p.textContent(".pruebas-tile small")));
  await p.click(".pruebas-tile [data-pruebas]"); await p.waitForSelector("#pruebas[open] .sft-hero", { timeout: 5000 }).catch(() => {});
  check("pruebas: seis en el orden del manual, aviso por insuficiencia cardiaca y no se empieza sin el aviso de seguridad", (await p.$$("#pruebas .sft-mapa li")).length === 6 && (await p.$$("#pruebas .sft-seguridad .sft-alerta")).length >= 1 && await p.$eval("#sft-empezar", (b) => b.disabled));
  await p.check('#pruebas input[name="sft-sexo"][value="m"]', { force: true }); await p.check("#sft-ok"); await p.click("#sft-empezar"); await p.waitForTimeout(150);
  await p.click("#pruebas [data-ini]"); for (let i = 0; i < 12; i++) await p.click("#pruebas [data-mas]");
  await p.evaluate(() => window.__paSft.adelantar(31)); await p.waitForTimeout(300);
  check("silla 30 s: el botón grande cuenta, el reloj acaba solo y el número pasa al resultado", (await p.$eval("#pruebas [data-valor]", (i) => i.value)) === "12" && await p.$eval("#pruebas .sft-reloj", (e) => e.classList.contains("acabado")));
  if (await p.evaluate(() => "speechSynthesis" in window)) { const v = await p.evaluate(() => window.__paVoz || []); check("avisos de voz al empezar y al acabar el tiempo", v.some((x) => /¡Ya!/.test(x)) && /Tiempo/.test(v.at(-1) || ""), JSON.stringify(v.slice(-3))); }
  await p.click("#pruebas [data-sig]"); await p.click("#pruebas [data-sig]"); await p.waitForTimeout(100);
  check("sin resultado no se avanza: se pide escribirlo o saltar la prueba", await p.isVisible("#pruebas .sft-falta") && (await p.$eval("#pruebas .sft-medida", (e) => e.dataset.prueba)) === "brazo");
  for (let i = 0; i < 4; i++) { await p.click("#pruebas [data-saltar]"); await p.waitForTimeout(60); }
  await p.click("#pruebas [data-ini]"); await p.evaluate(() => window.__paSft.adelantar(7)); await p.waitForTimeout(150); await p.click("#pruebas [data-ini]");
  await p.fill('#pruebas [data-int="1"]', "6.4"); await p.click("#pruebas [data-sig]"); await p.waitForSelector("#pruebas .sft-res", { timeout: 5000 }).catch(() => {});
  check("resultados: cada prueba con su chip, su rango habitual, su escala y la meta de autonomía", (await p.$$("#pruebas .sft-res > li")).length === 2 && (await p.$$("#pruebas .sft-escala")).length === 2 && (await p.$$("#pruebas .sft-chip.n-normal, #pruebas .sft-chip.n-bajo, #pruebas .sft-chip.n-alto")).length === 2 && /Habitual a su edad: \d+–\d+/.test(await p.textContent("#pruebas .sft-res")) && /Meta para mantener la autonomía: \d+/.test(await p.textContent("#pruebas .sft-res")));
  await p.click("#pruebas [data-guardar]"); await p.waitForTimeout(200); await p.click("#sft-cerrar"); await p.waitForTimeout(250);
  await p.waitForSelector(".metas-plan:not([hidden])", { timeout: 5000 }).catch(() => {});
  check("«Mis metas» sin elegir: invita con cuatro atajos", (await p.$$(".metas-plan [data-meta-elegir]")).length === 4);
  await p.click('.metas-plan [data-meta-elegir="escaleras"]'); await p.waitForSelector('.mt-card[data-meta="escaleras"]', { timeout: 5000 }).catch(() => {});
  await p.click('[data-meta-hito="escaleras"]'); await p.waitForTimeout(400);
  check("elegir una meta con un toque y marcar su primer hito (con «Deshacer»)", /1\/4/.test(await p.textContent('.mt-card[data-meta="escaleras"] .mt-n')) && /Hito conseguido/.test(await p.textContent("#toast")) && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.estado")).metas.hitos.escaleras.filter(Boolean).length)) === 1);
  if ((await p.$$(".plan-dia .bloques li")).length) check("los ejercicios del día que trabajan la meta llevan su insignia", (await p.$$(".plan-dia .bloques .meta-badge")).length >= 1);
  await p.click('[data-meta-ver="escaleras"]'); await p.waitForSelector("#metas[open] .mt-hitos", { timeout: 5000 }).catch(() => {});
  await p.check('#metas .mt-hitos input[data-k="2"]'); await p.waitForTimeout(200);
  check("en la meta: marcar el tercer hito marca los anteriores; se ve la prueba que la mide y los ejercicios", (await p.$$("#metas .mt-hitos li.on")).length === 3 && /Piernas: 12/.test(await p.textContent("#metas .mt-medidas")) && (await p.$$("#metas .mt-ejs [data-ejercicio]")).length >= 3);
  await p.click("#mt-cerrar"); await p.waitForTimeout(200);
  await p.click("#btn-mes"); await p.waitForSelector("#mes[open] .mes-img[src^='data:image/png']", { timeout: 10000 }).catch(() => {});
  check("resumen del mes: imagen creada en el dispositivo, con la sesión de hoy, el hito de la meta y las pruebas", (await p.$eval("#mes .mes-img", (i) => (i.getAttribute("src") || "").length).catch(() => 0)) > 50000 && /\b1 sesión\b/.test(await p.textContent("#mes .mes-texto pre")) && /Escaleras/.test(await p.textContent("#mes .mes-texto pre")) && /Pruebas de forma física/.test(await p.textContent("#mes .mes-texto pre")));
  await p.check('#mes input[name="mes-para"][value="medico"]', { force: true }); await p.waitForSelector("#mes-sin", { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
  check("para el médico: esfuerzo y síntomas; los nombres de los fármacos, solo si se desmarca la casilla", /Esfuerzo medio/.test(await p.textContent("#mes .mes-texto pre")) && !/Medicación:/.test(await p.textContent("#mes .mes-texto pre")) && await p.$eval("#mes-sin", (c) => c.checked));
  await p.click("#mes-cerrar"); await p.waitForTimeout(150);
  await p.click("#btn-constantes"); await p.waitForSelector("#constantes[open] .ct-svg", { timeout: 8000 }).catch(() => {});
  check("mis constantes: gráfica de la glucosa y del pulso de la sesión, con franjas, tabla y nada fuera de rango que comentar", (await p.$$("#constantes .ct-svg")).length >= 2 && (await p.$$('#constantes [data-ct="glucosa"] .ct-b')).length >= 3 && (await p.$$("#constantes .ct-tabla table")).length >= 2 && /Ningún valor fuera/.test(await p.textContent("#constantes .ct-avisos")) && /no sirve para medir el esfuerzo/.test(await p.textContent('#constantes [data-ct="fc"]')));
  { const bb = await p.locator('#constantes [data-ct="glucosa"] .ct-svg').boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(150); }
  check("al pasar el ratón por la gráfica se lee el valor y la fecha", /140 mg\/dL/.test(await p.textContent('#constantes [data-ct="glucosa"] .ct-tip')) && await p.isVisible('#constantes [data-ct="glucosa"] .ct-tip'));
  await p.click("#ct-cerrar"); await p.waitForTimeout(150);
  await p.click("#menu-mas > summary"); await p.click("#menu-mas [data-calor-ver]"); await p.waitForSelector("#calor[open] .cal-chips", { timeout: 5000 }).catch(() => {});
  await p.click('#calor [data-nivel="2"]'); await p.waitForSelector("#calor .cal-cab.n2", { timeout: 5000 }).catch(() => {});
  check("calor y medicación: sin ubicación, consejo por nivel, líquidos limitados por la insuficiencia cardiaca y sus fármacos con calor", /no se usa su ubicación/.test(await p.textContent("#calor .cal-priv")) && /primera hora/.test(await p.textContent("#calor .cal-cab")) && (await p.$$("#calor .cal-lista li.fuerte")).length === 1 && (await p.$$("#calor .cal-meds li")).length >= 1 && /112/.test(await p.textContent("#calor .cal-parar")));
  await p.click("#cal-cerrar"); await p.waitForTimeout(150);
  check("el tiempo elegido se recuerda hoy y «Hoy» lo resume", (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.calor")).nivel)) === 2 && /primera hora/.test(await p.textContent("#hoy .hoy-calor .calor-resumen")));
  if (await p.isVisible("#btn-empezar-hoy")) { await p.click("#btn-empezar-hoy"); await p.waitForTimeout(250); check("con mucho calor, al empezar la sesión se recuerda bajar la intensidad", /mucho calor/.test(await p.textContent("#toast"))); await p.click("#sesion-cerrar").catch(() => {}); await p.waitForTimeout(150); }
  check("guardadas con el estado (el mejor de los dos intentos) y el azulejo dice cuándo fue",await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("medex.estado")).sft; return s.hist.length === 1 && s.hist[0].r.silla === 12 && s.hist[0].r.levantarse === 6.4 && s.sexo === "m"; }) && /Última vez/.test(await p.textContent(".pruebas-tile small")));
  check("racha amable y mapa de 12 semanas con hoy marcado", /semana activa/.test(await p.textContent(".plan-racha")) && (await p.$$(".m12-rejilla i")).length === 84 && (await p.$$(".m12-rejilla i.d-hoy")).length === 1);
  check("tendencia de 8 semanas", (await p.$$(".tend rect")).length === 8);
  await p.click(".plan-obj .ds-btn"); await p.waitForSelector("#dosis[open] .ds-svg", { timeout: 5000 }).catch(() => {});
  check("¿cuánto hace falta?: su media de minutos del diario, su grupo frente a no hacer nada y la curva con su línea", /min\/semana/.test(await p.textContent("#dosis .ds-su").catch(() => "")) && /% menos de riesgo/.test(await p.textContent("#dosis .ds-frase")) && (await p.$$("#dosis .ds-p")).length === 7 && (await p.$$("#dosis .ds-usted")).length === 1 && /observación/.test(await p.textContent("#dosis .ds-observ")));
  await p.fill("#ds-rango", "200"); await p.dispatchEvent("#ds-rango", "input"); await p.waitForTimeout(100);
  check("al mover el deslizador cambia la frase (150-299 min: −31 %) y se marca su fila en la tabla", /31 %/.test(await p.textContent("#dosis .ds-frase")) && (await p.$$('#dosis .ds-tabla tr.ds-su-fila[data-k="g2"]')).length === 1);
  await p.click('#dosis [data-ds-vista="pasos"]'); await p.waitForTimeout(150);
  check("pasos al día: cuatro grupos, meseta por edad y la fuente con DOI", (await p.$$("#dosis .ds-p")).length === 4 && (await p.$$("#dosis .ds-banda")).length === 1 && /doi\.org\/10\.1016\/S2468-2667/.test(await p.$eval("#dosis .ds-fuente a", (a) => a.href)));
  await p.click("#ds-cerrar"); await p.waitForTimeout(150);
  const diario = await p.evaluate(() => JSON.parse(localStorage.getItem("medex.diario")));
  check("constantes guardadas con la sesión", diario[0].const?.glucosa_antes === 140 && diario[0].const?.fc === 95 && diario[0].chequeo === "ok");
  const [csv] = await Promise.all([p.waitForEvent("download"), p.click("#btn-diario-csv")]);
  check("diario exportable en CSV", csv.suggestedFilename().endsWith(".csv"));
  await p.click("#menu-mas > summary"); await p.click("#menu-mas [data-pastillero]"); await p.waitForSelector("#pastillero[open] .pt-cajas", { timeout: 5000 }).catch(() => {});
  check("mi pastillero: cuatro momentos con sus fármacos y dosis, tomas en la línea del día y la semana del plan", (await p.$$("#pastillero .pt-caja")).length >= 4 && (await p.$$("#pastillero .pt-meds li")).length >= 3 && (await p.$$("#pastillero .pt-toma")).length >= 1 && (await p.$$("#pastillero .pt-semana li")).length === 7 && (await p.$$("#pastillero .pt-semana li.hoy-pt")).length === 1 && /\d/.test(await p.textContent("#pastillero .pt-dosis")));
  check("tras la toma de la insulina, las horas en rojo y su motivo", (await p.$$("#pastillero .pt-h.n-rojo")).length >= 1 && (await p.$$("#pastillero .pt-tras li")).length >= 1 && /insulina/i.test(await p.textContent("#pastillero .pt-cajas")));
  await p.evaluate(() => { window.__impreso = 0; window.print = () => { window.__impreso++; }; });
  await p.click("#pastillero [data-pt-imprimir]"); await p.waitForTimeout(300);
  check("hoja de la semana para imprimir: 7 días, casillas por toma y la fila del ejercicio", (await p.evaluate(() => window.__impreso)) === 1 && (await p.$$("#hoja-pastillero thead th")).length === 8 && (await p.$$("#hoja-pastillero td i")).length >= 7 && await p.$eval("body", (b) => b.classList.contains("imprimir-pastillero")) && (await p.$$("#hoja-pastillero tr.hp-ej")).length === 1);
  await p.evaluate(() => window.dispatchEvent(new Event("afterprint"))); await p.waitForTimeout(50);
  await p.click("#pastillero [data-pt-horas]"); await p.waitForTimeout(400);
  check("«Cambiar las horas» cierra el pastillero y lleva a las horas de «¿Cuándo?», que también lo enlaza", !(await p.$eval("body", (b) => b.classList.contains("imprimir-pastillero"))) && !(await p.$eval("#pastillero", (d) => d.open)) && (await p.evaluate(() => document.activeElement?.dataset?.hora)) === "desayuno" && await p.isVisible("#contenido-tab [data-pastillero]"));
  await p.click('[data-tab="general"]'); await p.waitForTimeout(150);

  console.log("Combinaciones y Vivifrail automático (v1.0.2)");
  await p.fill("#buscar", "entresto"); await p.waitForSelector("#sugerencias li"); await p.click("#sugerencias li"); await p.click("#form-med button[type=submit]"); await p.waitForTimeout(300);
  check("Entresto añade un solo principio (sacubitrilo/valsartán), sin duplicar el valsartán", (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.estado")).meds.filter((m) => /valsartan/.test(m.pid)).map((m) => m.pid).join())) === "sacubitrilo_valsartan");
  await p.fill("#buscar", "exforge"); await p.waitForSelector("#sugerencias li"); await p.click("#sugerencias li"); await p.click("#form-med button[type=submit]"); await p.waitForTimeout(300);
  check("una combinación a dosis fijas se muestra con cabecera de marca y sus componentes debajo", (await p.$$("#lista-meds li.combo-cab")).length === 1 && (await p.$$("#lista-meds li.en-combo")).length === 2 && (await p.textContent("#lista-meds li.combo-cab")).includes("Exforge"));
  await p.click("#lista-meds li.combo-cab .quitar"); await p.waitForTimeout(300);
  check("la × de la cabecera quita la combinación entera", (await p.$$("#lista-meds li.en-combo")).length === 0);
  await p.click("#lista-meds li:last-child .quitar"); await p.waitForTimeout(300); // quitar sacubitrilo/valsartán
  await p.$eval('.modo [data-modo=\"profesional\"]', (b) => b.click()); await p.waitForTimeout(150);
  await p.fill("#pro-sppb", "8"); await p.$eval("#pro-sppb", (e) => e.dispatchEvent(new Event("change"))); await p.waitForTimeout(200);
  check("SPPB 8 → Vivifrail C calculado automáticamente (editable)", (await p.$eval("#pro-vivifrail", (e) => e.value)) === "C" && await p.isVisible("#vivifrail-auto"));
  await p.fill("#pro-sppb", ""); await p.$eval("#pro-sppb", (e) => e.dispatchEvent(new Event("change"))); await p.selectOption("#pro-vivifrail", ""); await p.$eval("#pro-vivifrail", (e) => e.dispatchEvent(new Event("change"))); await p.$eval('.modo [data-modo=\"paciente\"]', (b) => b.click()); await p.waitForTimeout(150);

  console.log("Suplementos y plantas (v1.1)");
  const nSup0 = (await p.$$("#lista-meds li")).length;
  await p.fill("#buscar", "cola de caballo"); await p.waitForSelector("#sugerencias li");
  check("el buscador encuentra plantas por su nombre común y las marca como «Planta»", (await p.textContent("#sugerencias li")).includes("Cola de caballo") && !!(await p.$("#sugerencias li .etq-planta")));
  await p.keyboard.press("Escape"); await p.fill("#buscar", "");
  await p.click("#sup-rapido > summary"); await p.waitForTimeout(150);
  check("plegable «¿Toma suplementos o plantas?» con botones rápidos", await p.isVisible('#sup-chips button[data-pid="hiperico"]') && await p.isVisible('#sup-chips button[data-pid="creatina"]'));
  await p.click('#sup-chips button[data-pid="hiperico"]'); await p.click("#form-med button[type=submit]"); await p.waitForTimeout(300);
  check("hipérico añadido con icono de hoja y etiqueta «Planta»", (await p.$$("#lista-meds li")).length === nSup0 + 1 && !!(await p.$("#lista-meds li:last-child .ic-grupo.g-hoja")) && (await p.textContent("#lista-meds li:last-child .etq-tipo")).trim() === "Planta");
  check("el botón rápido desaparece y el contador cuenta 1", !(await p.$('#sup-chips button[data-pid="hiperico"]')) && (await p.textContent("#sup-cuenta")).includes("1"));
  await p.click('[data-tab="interacciones"]'); await p.waitForTimeout(250);
  const ddiTxt = await p.textContent("#contenido-tab");
  check("hipérico + Sintrom: interacción mayor revisada, sin borradores en el pie", /Hipérico[^]*Acenocumarol|Acenocumarol[^]*Hipérico/.test(ddiTxt) && /Revisión clínica propia/.test(ddiTxt) && !/pendientes? de revisión clínica/.test(ddiTxt));
  await p.click('[data-tab="general"]'); await p.waitForTimeout(150);
  await p.click("#lista-meds li:last-child .quitar"); await p.waitForTimeout(250);
  check("quitar el suplemento devuelve la lista a como estaba", (await p.$$("#lista-meds li")).length === nSup0 && await p.isVisible('#sup-chips button[data-pid="hiperico"]'));
  await p.click("#sup-rapido > summary"); await p.waitForTimeout(100);

  console.log("Ilustraciones y hoja «Mi sesión» (v1.0)");
  await p.click('[data-tab="plan"]'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector("#contenido-tab .bloques")?.scrollIntoView()); await p.waitForFunction(() => [...document.querySelectorAll("#contenido-tab .bloques img.picto-f")].filter((i) => i.naturalWidth > 0).length >= 2, null, { timeout: 5000 }).catch(() => {});
  check("los bloques de la sesión llevan la miniatura de su ilustración", (await p.$$eval("#contenido-tab .bloques img.picto-f", (l) => l.length >= 3 && l.some((i) => i.naturalWidth === 176) && l.every((i) => i.alt === "")))); 
  await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; setTimeout(() => window.dispatchEvent(new Event("afterprint")), 50); }; });
  await p.click("#btn-hoja-sesion"); await p.waitForFunction(() => window.__printed === 1, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150); // la hoja la escribe js/ocasional.js, que se carga al pulsar
  check("«Imprimir mi sesión» rellena la hoja con los ejercicios y llama a imprimir", (await p.evaluate(() => window.__printed)) === 1 && (await p.$$("#hoja-sesion .hoja-ej li")).length >= 3 && !(await p.$eval("body", (b) => b.classList.contains("imprimir-sesion"))));
  await p.click('[data-tab="general"]'); await p.waitForTimeout(200);

  console.log("Conciliación (lista guardada)");
  await p.click("#btn-perfiles"); await p.fill("#perfil-nombre", "Prueba"); await p.click("#btn-perfil-guardar"); await p.waitForTimeout(150);
  await p.click("#lista-meds li:nth-child(1) .quitar"); await p.waitForTimeout(150); await p.click("#toast button").catch(() => {}); await p.waitForTimeout(100);
  await p.click("#lista-meds li:nth-child(1) .quitar"); await p.waitForTimeout(400);
  await p.click('#perfiles-lista [data-a="cargar"]'); await p.waitForTimeout(300);
  check("al cargar la lista guardada se muestran los cambios", await p.isVisible("#cambios") && (await p.textContent("#cambios")).includes("Nuevos"));
  await p.click('#cambios [data-a="cerrar"]'); await p.click("#btn-perfiles");

  console.log("Cribado ACSM (alfa 15)");
  check("sin cribado: el veredicto invita a completarlo", await p.isVisible("#btn-ir-cribado"));
  await p.click("#bloque-cribado summary"); await p.waitForTimeout(150);
  check("sugerencia de enfermedad conocida por la medicación/diabetes", await p.isVisible("#crib-sugerencia"));
  await p.check('input[name="crib-regular"][value="0"]'); await p.check('input[name="crib-enfermedad"][value="1"]'); await p.waitForTimeout(200);
  check("no regular + enfermedad → valoración médica antes de empezar", (await p.textContent("#crib-resultado")).includes("valoración médica") && (await p.textContent("#veredicto")).includes("valoración médica"));
  check("el cribado entra en Lo esencial", (await p.textContent("#esencial .esencial li:first-child")).includes("Valoración"));
  await p.check('[data-crib-sint="dolor_pecho"]'); await p.waitForTimeout(200);
  check("síntomas → alerta en el chip", await p.$eval("#crib-estado", (e) => e.classList.contains("crib-alerta")));
  await p.uncheck('[data-crib-sint="dolor_pecho"]'); await p.check('input[name="crib-regular"][value="1"]'); await p.waitForTimeout(200);
  check("regular + enfermedad → valoración antes de intensidad alta", await p.$eval("#crib-estado", (e) => e.classList.contains("crib-precaucion")));
  check("nivel de evidencia visible en las reglas", (await p.$$("#contenido-tab .evidencia")).length >= 1);

  console.log("Beta 0: zona de intensidad, carga por fármaco, situaciones, SPPB, alto contraste");
  await p.click('[data-tab="aerobico"]'); await p.waitForTimeout(150);
  check("tarjeta de zona de intensidad al inicio del apartado aeróbico", await p.isVisible("#contenido-tab .zona") && (await p.textContent("#contenido-tab .zona")).includes("esfuerzo percibido"));
  await p.click('[data-tab="general"]'); await p.waitForTimeout(150);
  check("sección de carga de precauciones por fármaco con barras", (await p.$$("#contenido-tab .impacto li .barra-imp")).length >= 2);
  await p.click("#bloque-situacion-mas summary"); await p.check("#cond-aneurisma_aorta"); await p.waitForTimeout(250);
  check("aneurisma de aorta → regla combinada de atención en Lo esencial", (await p.textContent("#esencial")).includes("Aneurisma"));
  await p.uncheck("#cond-aneurisma_aorta"); await p.waitForTimeout(200);
  await p.click("#btn-sppb"); await p.waitForSelector("#sppb[open]", { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150);
  check("diálogo SPPB abierto en el paso 1", await p.isVisible("#sppb") && (await p.textContent("#sppb-cuerpo")).includes("Paso 1 de 5"));
  for (const v of ["10", "10", "10", "4", "10"]) { await p.fill("#sppb-seg", v); await p.click("#sppb-sig"); await p.waitForTimeout(80); }
  check("resultado SPPB 12/12 robusto", (await p.textContent("#sppb-cuerpo")).includes("12") && (await p.textContent("#sppb-cuerpo")).includes("robusto"));
  await p.click("#sppb-guardar"); await p.waitForTimeout(300);
  check("SPPB guardado y visible en Sus datos", (await p.textContent("#sppb-estado")).includes("12/12") && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.estado")).sppb.total)) === 12);
  await p.click("#btn-sppb"); await p.waitForSelector("#sppb[open]", { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(100); await p.fill("#sppb-seg", "5"); await p.click("#sppb-sig"); await p.waitForTimeout(80);
  check("pies juntos < 10 s salta al paso de marcha", (await p.textContent("#sppb-cuerpo")).includes("Paso 4 de 5"));
  await p.click("#sppb-cerrar"); await p.waitForTimeout(100);
  await p.click("#menu-mas summary"); for (let i = 0; i < 3; i++) await p.click("#btn-tema");
  check("tema de alto contraste disponible en el ciclo", (await p.evaluate(() => document.documentElement.dataset.theme)) === "contrast" && (await p.$eval("body", (e) => getComputedStyle(e).getPropertyValue("--line").trim())) === "#000000");
  await p.click("#btn-tema"); await p.keyboard.press("Escape");
  check("botones de ficha para el entrenador y tarjeta para la nevera", await p.isVisible("#btn-pdf-entrenador") && await p.isVisible("#btn-pdf-tarjeta"));
  await p.waitForFunction(() => !document.querySelector("#btn-barras").hidden, null, { timeout: 30000 }).catch(() => {}); // el botón sale cuando llega el nomenclátor (1,3 MB, en segundo plano): con la máquina cargada tarda
  check("escáner de cajas disponible: hay cámara y códigos nacionales, también sin lector del navegador (js/ean.js)", await p.$eval("#btn-barras", (e) => !e.hidden));

  console.log("Beta 1: experiencia de uso (menú, recorrido, hoja de añadir, completitud, ayuda, barra, letra, deshacer)");
  check("cabecera limpia: solo «¿Cómo funciona?», idioma y «Más» a la vista (y «Herramientas» en pantallas anchas)", (await p.$$eval(".utiles > .btn-sec, .utiles > .idioma, .utiles > .menu-mas", (es) => es.filter((e) => getComputedStyle(e).display !== "none").length)) === (p.viewportSize().width >= 960 ? 4 : 3) && !(await p.isVisible("#btn-letra")));
  await p.click("#menu-mas summary"); await p.waitForTimeout(100);
  check("menú «Más» con letra, tema, glosario, guía, novedades, sugerencias, acerca y legal", await p.isVisible("#btn-letra") && (await p.$$(".menu-lista [role=menuitem]")).length >= 8);
  await p.click("#btn-letra"); await p.click("#btn-letra");
  check("letra en tres tamaños (muy grande = clase letra-xl y se recuerda)", await p.$eval("html", (e) => e.classList.contains("letra-xl")) && (await p.evaluate(() => localStorage.getItem("medex.letra"))) === "2");
  await p.click("#btn-letra"); await p.keyboard.press("Escape"); await p.waitForTimeout(100);
  check("Escape cierra el menú y la letra vuelve a normal", !(await p.$eval("#menu-mas", (e) => e.open)) && !(await p.$eval("html", (e) => e.classList.contains("letra-grande"))));
  check("recorrido en tres pasos: todos hechos y sin «Siguiente» cuando ya se ha visto el plan", (await p.$$("#recorrido-pasos li")).length === 3 && (await p.$$("#recorrido-pasos li.hecho")).length === 3 && await p.$eval("#btn-siguiente", (b) => b.hidden) && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.estado")).informeVisto)) === true);
  await p.click("#lista-meds li:nth-child(1) .pausar"); await p.waitForTimeout(200); // sin el betabloqueante activo, el pulso en reposo pasa a ser un dato que falta
  check("medidor «su plan está al N %» con siguiente paso y botón directo", await p.isVisible("#completitud") && /\d+ %/.test(await p.textContent("#completitud")) && await p.isVisible("#comp-ir"));
  if (await p.$("#comp-todo")) { await p.click("#comp-todo"); await p.waitForTimeout(100); }
  check("lista de todo lo que falta: desplegable si hay varios, oculta si solo falta uno", (await p.$("#comp-todo")) ? !(await p.$eval("#comp-lista", (e) => e.hidden)) && (await p.$$("#comp-lista button")).length >= 2 : (await p.$$("#comp-lista button")).length === 1);
  await p.click("#lista-meds li:nth-child(1) .pausar"); await p.waitForTimeout(200);
  check("con todo completado el medidor desaparece", await p.$eval("#completitud", (e) => e.hidden));
  check("veredicto con acciones: ver mi plan, descargar, compartir y ayuda de niveles", await p.isVisible("#btn-ver-mi-plan") && await p.isVisible("#btn-ir-descargas") && await p.isVisible('[data-ayuda="niveles"]'));
  await p.click('[data-ayuda="niveles"]'); await p.waitForTimeout(200);
  check("ayuda contextual: hoja con título y los tres niveles", await p.$eval("#ayuda", (d) => d.open) && (await p.textContent("#ayuda-titulo")).includes("niveles") && (await p.$$("#ayuda-cuerpo .niveles-ayuda li")).length === 3);
  await p.click("#ayuda-cerrar");
  await p.click('[data-ayuda="edad"]'); await p.waitForTimeout(150);
  check("la ayuda de un campo no activa el campo (el «?» dentro de la etiqueta)", await p.$eval("#ayuda", (d) => d.open) && (await p.textContent("#ayuda-titulo")).includes("edad"));
  await p.click("#ayuda-cerrar");
  await p.click("#menu-mas summary"); await p.click("#btn-glosario"); await p.waitForTimeout(150);
  check("glosario desde el menú", (await p.$$("#ayuda-cuerpo .glosario dt")).length >= 10); await p.click("#ayuda-cerrar");
  await p.click("#btn-anadir"); await p.waitForTimeout(200);
  await p.waitForFunction(() => !document.querySelector("#btn-barras").hidden, null, { timeout: 30000 }).catch(() => {}); // el botón sale cuando llega el nomenclátor (1,3 MB, en segundo plano): con la máquina cargada tarda
  check("hoja «añadir» con siete vías visibles, con el escáner de cajas", (await p.$$eval(".hoja-opciones button", (bs) => bs.filter((b) => !b.hidden).length)) === 7 && await p.$eval("#btn-barras", (b) => !b.hidden));
  await p.click("#btn-buscar-nombre"); await p.waitForTimeout(500);
  check("«Buscar por nombre» cierra la hoja y enfoca el buscador", !(await p.$eval("#hoja-anadir", (d) => d.open)) && (await p.evaluate(() => document.activeElement?.id)) === "buscar");
  check("barra inferior con cuatro secciones, «Más» e insignias (nº de fármacos y avisos)", (await p.$$("#barra-inferior button[data-ir]")).length === 4 && (await p.$$("#barra-inferior button[data-centro]")).length === 1 && (await p.textContent('#barra-inferior [data-ir="medicacion"] .nav-badge')).trim() !== "" && !(await p.$eval("#barra-contador", (e) => e.hidden)));
  // Centro de herramientas (segunda tanda, 2)
  const tabAntesCentro = await p.$eval('.tabs [role=tab][aria-selected="true"]', (b) => b.dataset.tab).catch(() => "general");
  await p.click("#barra-inferior [data-centro]"); await p.waitForSelector("#centro[open] .ce-hoy button", { timeout: 5000 }).catch(() => {});
  check("«Más» de la barra abre el centro de herramientas: «Para usted hoy» (hasta 3) y las herramientas por grupos", (await p.$$("#centro .ce-hoy button")).length >= 1 && (await p.$$("#centro .ce-hoy button")).length <= 3 && (await p.$$("#centro .ce-rejilla .ce-t")).length >= 30 && (await p.$$("#centro .ce-tit")).length >= 6);
  check("mejoras 839–846: cada herramienta lleva el color de su grupo, las recientes van marcadas «Nuevo» y los rótulos dicen cuántas hay", (await p.$$("#centro .ce-rejilla .ce-t[data-g]")).length === (await p.$$("#centro .ce-rejilla .ce-t")).length && (await p.$$("#centro .ce-rejilla .ce-nuevo")).length >= 10 && (await p.$$eval("#centro .ce-tit[data-g] small", (s) => s.length >= 4 && s.every((x) => Number(x.textContent) >= 1))) && (await p.$$("#centro .ce-ult")).length === 0);
  await p.fill("#ce-q", "silla"); await p.waitForTimeout(200);
  check("el buscador del centro encuentra herramientas, ejercicios y glosario a la vez", (await p.$$("#centro .ce-res [data-pruebas]")).length === 1 && (await p.$$("#centro .ce-res [data-ejercicio]")).length >= 2 && (await p.$$("#centro .ce-res li.glos")).length >= 1);
  await p.fill("#ce-q", "zzzz"); await p.waitForTimeout(150);
  check("sin resultados, el centro lo dice", await p.isVisible("#centro .ce-nada"));
  await p.fill("#ce-q", ""); await p.waitForTimeout(150);
  await p.click('#centro .ce-fav[data-fav="glosario"]'); await p.waitForTimeout(150);
  check("la estrella guarda la favorita y la sube arriba", (await p.$$('#centro .ce-favs [data-id="glosario"]')).length === 1 && (await p.evaluate(() => localStorage.getItem("medex.favoritas"))) === '["glosario"]');
  await p.click('#centro .ce-fav[data-fav="glosario"]'); await p.waitForTimeout(150);
  await p.click('#centro .ce-t[data-id="plan"] .ce-b'); await p.waitForTimeout(500);
  check("una herramienta del centro lo cierra y abre lo suyo (Mi plan)", !(await p.$eval("#centro", (d) => d.open)) && (await p.$eval('[data-tab="plan"]', (b) => b.getAttribute("aria-selected"))) === "true");
  await p.keyboard.press("Control+k"); await p.waitForSelector("#centro[open]", { timeout: 5000 }).catch(() => {});
  check("Ctrl + K abre el centro con el cursor en el buscador", (await p.evaluate(() => document.activeElement?.id)) === "ce-q");
  check("la última herramienta usada desde el centro queda marcada («Última») y se guarda en medex.herr", (await p.$$('#centro .ce-rejilla .ce-t[data-id="plan"] .ce-ult')).length === 1 && (await p.$$("#centro .ce-rejilla .ce-ult")).length === 1 && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.herr") || "{}").ultima)) === "plan");
  check("las marcas «Nuevo» y «Última» van sobre el borde de la tarjeta: no pisan el nombre, el icono ni la estrella, y los rótulos de grupo quedan por encima al bajar", await p.evaluate(() => { const pisa = (a, c, h = 2) => !(a.right <= c.left + h || a.left >= c.right - h || a.bottom <= c.top + h || a.top >= c.bottom - h); const r = (e) => e.getBoundingClientRect(); return [...document.querySelectorAll("#centro .ce-rejilla :is(.ce-nuevo, .ce-ult)")].every((m) => { const t = m.closest(".ce-t"); return !pisa(r(m), r(t.querySelector(".ce-b b"))) && !pisa(r(m), r(t.querySelector(".ce-ic"))) && !pisa(r(m), r(t.querySelector(".ce-fav"))); }) && Number(getComputedStyle(document.querySelector("#centro .ce-tit[data-g]")).zIndex) > Number(getComputedStyle(document.querySelector("#centro .ce-nuevo")).zIndex); }));
  await p.click("#ce-cerrar"); await p.waitForTimeout(200);
  // Biblioteca de ejercicios (segunda tanda, 4): «Cambiar» un ejercicio del plan y la ventana con filtros (seguimos en Mi plan)
  {
    const isoF = await p.$$eval(".tira .dia", (ds) => ds.find((d) => /fuerza/i.test(d.querySelector(".tipo")?.textContent || ""))?.dataset.iso || null);
    if (isoF) await p.click(`.tira .dia[data-iso="${isoF}"]`);
    await p.waitForSelector(".plan .bloques .ej-cambiar", { timeout: 5000 }).catch(() => {});
    const nCambiar = (await p.$$(".plan .bloques .ej-cambiar")).length;
    check("cada ejercicio de fuerza del plan tiene «Cambiar»; el calentamiento, no", nCambiar >= 4 && (await p.$eval(".plan .bloques li", (li) => !li.querySelector(".ej-cambiar"))), String(nCambiar));
    const original = await p.$eval(".plan .bloques .ej-cambiar", (b) => b.dataset.cambiar);
    await p.click(".plan .bloques .ej-cambiar"); await p.waitForSelector("#biblioteca[open] [data-bib-usar]", { timeout: 6000 }).catch(() => {});
    const nAlt = (await p.$$("#biblioteca [data-bib-usar]")).length;
    check("«Cambiar» abre las alternativas del mismo tipo, con el ejercicio actual marcado", nAlt >= 3 && (await p.textContent("#bib-cab-t")).includes(original) && (await p.$$("#biblioteca .bib-t.actual")).length === 1, String(nAlt));
    const elegido = await p.$eval("#biblioteca [data-bib-usar]", (b) => b.dataset.bibUsar);
    await p.click("#biblioteca [data-bib-usar]"); await p.waitForSelector(".plan .bloques .ej-de", { timeout: 5000 }).catch(() => {});
    check("al elegir otro, el plan lo muestra en su sitio con su dibujo y se guarda en el dispositivo", (await p.$$(".plan .bloques .ej-de")).length === 1 && (await p.$eval(".plan .bloques li:has(.ej-de) .picto-btn", (b) => !!b.querySelector("img.picto-f"))) && (await p.evaluate(() => localStorage.getItem("medex.cambios"))) === JSON.stringify({ [original]: elegido }) && (await p.$$(".plan .bloques .ej-cambiar")).length === nCambiar);
    await p.click(".plan .bloques li:has(.ej-de) .picto-btn"); await p.waitForSelector("#ejercicio[open] #ej-tit", { timeout: 5000 }).catch(() => {});
    check("la ficha del ejercicio cambiado se abre con su dibujo y sus errores frecuentes", (await p.$$("#ejercicio .ej-foto img")).length === 1 && (await p.$$("#ejercicio .ej-errores li")).length === 3);
    await p.click("#ej-cerrar"); await p.waitForTimeout(150);
    await p.click(".plan .bloques li:has(.ej-de) .ej-cambiar"); await p.waitForSelector("#biblioteca[open] [data-bib-original]", { timeout: 5000 }).catch(() => {});
    await p.click("#biblioteca [data-bib-original]"); await p.waitForTimeout(400);
    check("«Volver al original» deshace el cambio", (await p.$$(".plan .bloques .ej-de")).length === 0 && (await p.evaluate(() => localStorage.getItem("medex.cambios"))) === null);
    await p.click(".bib-tile [data-biblioteca]"); await p.waitForSelector("#biblioteca[open] .bib-lista li", { timeout: 5000 }).catch(() => {});
    const nTodos = (await p.$$("#biblioteca .bib-lista li")).length;
    await p.click('#biblioteca [data-bib-f="postura"][data-v="sentado"]'); await p.waitForTimeout(150);
    const nSent = (await p.$$("#biblioteca .bib-lista li")).length;
    await p.click('#biblioteca [data-bib-f="material"][data-v="banda"]'); await p.waitForTimeout(150);
    check("la biblioteca enseña los 45 ejercicios y los filtra por postura y material", nTodos === 45 && nSent === 9 && (await p.$$("#biblioteca .bib-lista li")).length === 3 && (await p.textContent("#bib-n")).includes("3"), `${nTodos} ${nSent}`);
    await p.click("#biblioteca .bib-t"); await p.waitForSelector("#ejercicio[open] #ej-tit", { timeout: 5000 }).catch(() => {});
    check("tocar un ejercicio de la biblioteca abre su ficha encima", (await p.textContent("#ej-tit")).includes("Remo sentado con banda") && (await p.$eval("#biblioteca", (d) => d.open)));
    await p.click("#ej-cerrar"); await p.waitForTimeout(100); await p.click("#bib-cerrar"); await p.waitForTimeout(150);
    await p.click(`.tira .dia.hoy`).catch(() => {}); await p.waitForTimeout(150);
  }
  // Volver tras un parón (segunda tanda, 8): tres preguntas, veredicto, escalones y acciones (se deja todo como estaba)
  {
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "vuelta"; document.body.append(b); b.click(); b.remove(); });
    await p.waitForSelector("#vuelta[open] .vt-ops", { timeout: 6000 }).catch(() => {});
    check("«Volver tras un parón» empieza por el motivo (cinco), ya sin la marca de borrador y sus fuentes", (await p.$$('#vuelta [data-vt="motivo"]')).length === 5 && (await p.$$('#vuelta [data-vt="tiempo"]')).length === 0 && !(await p.isVisible("#vuelta .vt-borrador")) && (await p.$$('#vuelta .vt-fuentes a[href^="https://doi.org/10."]')).length === 3);
    await p.click('#vuelta [data-vt="motivo"][data-v="infeccion"]'); await p.click('#vuelta [data-vt="tiempo"][data-v="t2"]'); await p.waitForSelector("#vuelta #vt-ver", { timeout: 4000 }).catch(() => {});
    const nEsc = (await p.$$("#vt-esc li")).length, pcts = await p.$$eval("#vt-esc .vt-pct strong", (ss) => ss.map((s) => parseInt(s.textContent, 10)));
    check("tras una infección de 2 a 4 semanas: puede volver, en tres semanas que suben hasta el 90 % y después su plan de siempre", (await p.$eval("#vt-ver", (e) => e.dataset.k)) === "adelante" && nEsc === 4 && ["55,75,90,100", "45,70,90,100"].includes(pcts.join()) && (await p.$$("#vuelta [data-vt-hoy]")).length >= 4, pcts.join()); // 10 puntos menos de partida con fragilidad o desde los 75 años
    await p.check('#vuelta [data-vt-hoy="fiebre"]'); const kF = await p.$eval("#vt-ver", (e) => e.dataset.k), escF = (await p.$$("#vt-esc")).length;
    await p.check('#vuelta [data-vt-hoy="pecho"]'); const kP = await p.$eval("#vt-ver", (e) => e.dataset.k), txtP = await p.textContent("#vt-ver");
    await p.uncheck('#vuelta [data-vt-hoy="pecho"]'); await p.uncheck('#vuelta [data-vt-hoy="fiebre"]');
    check("con fiebre reciente toca esperar (sin escalones); con dolor en el pecho, consultar y 112", kF === "espera" && escF === 0 && kP === "consulta" && /112/.test(txtP) && (await p.$eval("#vt-ver", (e) => e.dataset.k)) === "adelante", `${kF} ${kP}`);
    await p.click('#vuelta [data-vt="empezar"]'); await p.waitForTimeout(250);
    check("«Empezar la vuelta hoy» lo guarda y marca la semana en curso", (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.vuelta") || "{}").motivo)) === "infeccion" && (await p.$$("#vt-esc li.actual")).length === 1 && (await p.$$('#vuelta [data-vt="empezar"]')).length === 0);
    await p.click('#vuelta [data-vt="motivo"][data-v="corazon"]'); await p.click('#vuelta [data-vt="tiempo"][data-v="t3"]'); await p.waitForTimeout(200);
    check("tras un problema de corazón pide el visto bueno del médico y alarga la vuelta", (await p.$eval("#vt-ver", (e) => e.dataset.k)) === "medico" && (await p.$$("#vt-esc li")).length === 6 && (await p.$$('#vuelta [data-vt="rato"]')).length === 0);
    await p.click('#vuelta [data-vt="motivo"][data-v="vida"]'); await p.click('#vuelta [data-vt="tiempo"][data-v="t1"]'); await p.waitForTimeout(200);
    await p.click('#vuelta [data-vt="rato"]'); await p.waitForSelector("#rato[open] #rt-lista li", { timeout: 6000 }).catch(() => {});
    check("la sesión suave de 10 minutos abre «Hoy tengo…» y cierra esta ventana", (await p.$eval("#rato", (d) => d.open)) && !(await p.$eval("#vuelta", (d) => d.open)));
    await p.click("#rt-cerrar"); await p.waitForTimeout(150);
    await p.evaluate(() => { localStorage.removeItem("medex.vuelta"); const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } });
  }
  // Receta de ejercicio por enfermedad (segunda tanda, 16): situaciones, tabla FITT, lo específico de la base e impresión
  {
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "receta"; b.dataset.arg = "hipertension"; document.body.append(b); b.click(); b.remove(); });
    await p.waitForSelector("#receta[open] #rx-ficha", { timeout: 6000 }).catch(() => {});
    check("«Receta de ejercicio por enfermedad»: sin marca de borrador, las 18 situaciones y la pedida ya abierta", !(await p.isVisible("#receta .rx-borrador")) && (await p.$$("#receta [data-rx-sit]")).length === 18 && (await p.$eval("#rx-ficha", (f) => f.dataset.id)) === "hipertension" && (await p.$eval('#receta [data-rx-sit="hipertension"]', (b) => b.getAttribute("aria-pressed"))) === "true");
    check("tabla FITT de la hipertensión: tres filas por cuatro columnas, con sus celdas propias en negrita y el aviso de que lo específico manda", (await p.$$("#rx-ficha .rx-tabla tbody tr")).length === 3 && (await p.$$("#rx-ficha .rx-tabla tbody td")).length === 12 && (await p.$$("#rx-ficha .rx-tabla td.propio")).length === 6 && /La mayoría de los días, mejor todos/.test(await p.textContent("#rx-ficha .rx-tabla")) && /manda sobre la tabla/.test(await p.textContent("#rx-ficha .rx-nota")));
    check("lo específico es la regla revisada de la base, con su fuente, y debajo van las señales de alarma y las fuentes con DOI", /180\/110/.test(await p.textContent('#rx-propias [data-regla="hipertension_cond"]')) && /Fuente: ESC 2024/.test(await p.textContent('#rx-propias [data-regla="hipertension_cond"]')) && (await p.$$("#rx-alarma li")).length === 6 && (await p.$$eval('#rx-fuentes a[href^="https://doi.org/"]', (a) => a.length)) === 3);
    await p.click('#receta [data-rx-sit="aneurisma_aorta"]'); await p.waitForTimeout(150);
    check("al cambiar de situación cambia la ficha: en el aneurisma, la fuerza es ligera y la fija el cardiólogo", (await p.$eval("#rx-ficha", (f) => f.dataset.id)) === "aneurisma_aorta" && /la fija su cardiólogo o cirujano vascular/.test(await p.textContent("#rx-ficha .rx-tabla")) && (await p.$$('#receta [data-rx-sit][aria-pressed="true"]')).length === 1 && !(await p.$("#rx-guia")));
    await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; setTimeout(() => window.dispatchEvent(new Event("afterprint")), 50); }; });
    const nHoja = Number((await p.textContent("#rx-n")).match(/\d+/)[0]);
    await p.click('#receta [data-rx="imprimir"]'); await p.waitForFunction(() => window.__printed === 1, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150);
    check("la hoja impresa lleva una tabla por situación (las marcadas y la que se ve), las señales de alarma y el pie", (await p.evaluate(() => window.__printed)) === 1 && (await p.$$("#rx-hoja table")).length === nHoja && nHoja >= 1 && /Aneurisma de aorta/.test(await p.textContent("#rx-hoja")) && /Pare y consulte si nota/.test(await p.textContent("#rx-hoja")) && /no sustituye la valoración de su médico/.test(await p.textContent("#rx-hoja footer")) && !(await p.$eval("body", (b) => b.classList.contains("rx-imprime"))), String(nHoja));
    await p.click("#rx-cerrar"); await p.waitForTimeout(150);
  }
  // Escalas rápidas (segunda tanda, 15): lista, FRAIL con resultado guardado, actividad con números, copiar y borrar (se deja todo como estaba)
  {
    await p.evaluate(() => localStorage.removeItem("medex.escalas"));
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "escalas"; document.body.append(b); b.click(); b.remove(); });
    await p.waitForSelector("#escalas[open] #eq-lista", { timeout: 6000 }).catch(() => {});
    check("«Escalas rápidas»: sin marca de borrador y cuatro escalas sin hacer", !(await p.isVisible("#escalas .eq-borrador")) && (await p.$$("#eq-lista .eq-tarjeta")).length === 4 && (await p.$$eval("#eq-lista .eq-chip", (c) => c.every((x) => x.textContent === "Sin hacer"))));
    await p.click('#escalas [data-eq-abre="frail"]'); await p.waitForSelector("#eq-form");
    for (const c of await p.$$('#eq-form [data-eq-i="enfermedades"]:checked')) await c.uncheck();
    check("FRAIL: cinco preguntas, las 11 enfermedades y, sin responder, dice cuántas faltan", (await p.$$("#eq-form fieldset")).length === 5 && (await p.$$('#eq-form [data-eq-i="enfermedades"]')).length === 11 && /Faltan 4 respuestas/.test(await p.textContent("#eq-res")) && !(await p.$("#eq-cifra")));
    for (const [k, v] of [["fatiga", 1], ["resistencia", 0], ["deambulacion", 1], ["peso", 1]]) await p.check(`#escalas input[name="eq-${k}"][value="${v}"]`);
    await p.waitForTimeout(150);
    check("al completarla da la puntuación y la categoría, lo guarda y ofrece el SPPB", (await p.textContent("#eq-cifra")) === "2 de 5" && (await p.textContent("#eq-cat")) === "Prefrágil" && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.escalas")).frail.p)) === 2 && (await p.$$('#eq-res [data-eq="sppb"]')).length === 1 && /cribado/.test(await p.textContent("#eq-res")));
    await p.waitForSelector('#escalas[data-marco="1"] .mh-ico', { timeout: 4000 }).catch(() => {});
    check("mejoras 831–838: la ventana de la herramienta lleva el marco común (medallón con su icono y color de su grupo)", (await p.$eval("#escalas", (d) => `${d.dataset.marco}|${d.dataset.g}`)) === "1|seguir" && (await p.$$("#escalas .mh-ico svg")).length === 1);
    check("mejora 874: el resultado trae su regla de colores, una casilla por punto y la suya marcada, como adorno", (await p.$$("#eq-res .eq-regla i")).length === 6 && (await p.$eval("#eq-res .eq-regla i.aqui", (i) => `${i.textContent}|${i.classList.contains("v-aviso")}`)) === "2|true" && (await p.$eval("#eq-res .eq-regla", (r) => r.getAttribute("aria-hidden"))) === "true");
    const cajasEq = await p.$$('#eq-form [data-eq-i="enfermedades"]');
    for (let i = 0; i < 5; i++) await cajasEq[i].check();
    await p.waitForTimeout(150);
    check("con cinco enfermedades marcadas suma un punto y pasa a frágil", (await p.textContent("#eq-cifra")) === "3 de 5" && (await p.textContent("#eq-cat")) === "Frágil" && /5 de 11/.test(await p.textContent("#eq-n-enfermedades")) && (await p.$eval("#eq-res", (e) => e.classList.contains("v-alerta"))));
    await p.evaluate(() => { window.__copiado = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (x) => { window.__copiado = x; } }, configurable: true }); });
    await p.click('#escalas [data-eq="copiar"]'); await p.waitForTimeout(200);
    check("«Copiar para la historia» lleva la puntuación, la categoría y los rasgos que puntúan", /^FRAIL: 3\/5 \(frágil\): fatiga, resistencia, enfermedades · \d\d\/\d\d\/\d{4}$/.test(await p.evaluate(() => window.__copiado)), await p.evaluate(() => window.__copiado));
    await p.click('#escalas [data-eq="volver"]'); await p.waitForSelector("#eq-lista");
    check("de vuelta en la lista, la tarjeta de FRAIL enseña el último resultado", /3 de 5 · Frágil/.test(await p.textContent('#eq-lista [data-eq-abre="frail"] .eq-chip')) && (await p.$$eval("#eq-lista .eq-chip", (c) => c.filter((x) => x.textContent === "Sin hacer").length)) === 3);
    await p.click('#escalas [data-eq-abre="pavs"]'); await p.waitForSelector("#eq-form"); await p.fill("#eq-dias", "3"); await p.fill("#eq-min", "40"); await p.waitForTimeout(150);
    check("actividad: 3 días × 40 minutos son 120 min/semana, por debajo de 150, y dice cuánto falta", (await p.textContent("#eq-cifra")) === "120 min/semana" && (await p.textContent("#eq-cat")) === "Por debajo de 150 minutos" && /Le faltan 30 minutos/.test(await p.textContent("#eq-res")) && (await p.$$('#eq-res [data-abre="paseo"]')).length === 1);
    await p.fill("#eq-dias", "9"); await p.waitForTimeout(150);
    check("un número imposible se marca y deja de dar resultado", (await p.$eval("#eq-dias", (e) => e.getAttribute("aria-invalid"))) === "true" && !(await p.$("#eq-cifra")));
    await p.fill("#eq-dias", "5"); await p.fill("#eq-min", "30"); await p.fill("#eq-fuerza", "2"); await p.waitForTimeout(150);
    check("5 días × 30 minutos llegan a 150 y, con 2 días de fuerza, cumple también esa recomendación", (await p.textContent("#eq-cat")) === "Llega a 150 minutos" && /fuerza 2 o más días/.test(await p.textContent("#eq-res")) && (await p.$eval("#eq-res", (e) => e.classList.contains("v-ok"))));
    await p.click('#escalas [data-eq="borrar"]'); await p.waitForTimeout(150);
    check("«Borrar este resultado» quita el de esa escala y conserva los demás", (await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("medex.escalas") || "{}")).join())) === "frail" && !(await p.$("#eq-cifra")) && (await p.inputValue("#eq-dias")) === "");
    await p.evaluate(() => { localStorage.removeItem("medex.escalas"); const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } });
    await p.click("#eq-cerrar"); await p.waitForTimeout(150);
  }
  // Panel de caídas y carga anticolinérgica (segunda tanda, 14): cifras coherentes con lo que se pinta, guía de retirada, copiar y paso al simulador
  {
    const abreFr = async () => { await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "frid"; document.body.append(b); b.click(); b.remove(); }); await p.waitForSelector("#frid[open] #fr-cifras", { timeout: 6000 }).catch(() => {}); };
    await abreFr();
    const fr = await p.evaluate(() => ({ n: Number(document.querySelector("#fr-n-frid").textContent), chips: new Set([...document.querySelectorAll("#fr-stopp .fr-chip")].map((c) => c.dataset.simula)).size, clases: [...document.querySelectorAll("#fr-stopp > li")].map((l) => ({ id: l.dataset.id, chips: l.querySelectorAll(".fr-chip").length, txt: l.querySelector(".fr-det").textContent.length })), cals: Number(document.querySelector("#fr-n-cals").textContent), filas: [...document.querySelectorAll("#fr-cals tbody td:nth-child(2)")].map((t) => Number(t.textContent)), pie: document.querySelector("#fr-cals tfoot")?.textContent || "", sed: Number(document.querySelector("#fr-n-sed").textContent), sedTxt: document.querySelector("#fr-sed").textContent, hipo: Number(document.querySelector("#fr-n-hipo").textContent), hipoTxt: document.querySelector("#fr-hipo").textContent }));
    const cuenta = (s) => (/^(ninguno|none|cap|ningún|bat ere ez)$/.test(s.trim()) ? 0 : s.split(", ").length);
    check("«Caídas y carga anticolinérgica»: sin marca de borrador y las clases de STOPPFall de su lista, cada una con sus fármacos y su texto", !(await p.isVisible("#frid .fr-borrador")) && fr.n >= 1 && fr.n === fr.chips && fr.clases.length >= 1 && fr.clases.every((c) => c.chips >= 1 && c.txt > 20), JSON.stringify(fr.clases));
    check("la carga anticolinérgica es la suma de sus filas, de más a menos, y dice si llega a 3", fr.filas.length >= 1 && fr.filas.reduce((a, b) => a + b, 0) === fr.cals && fr.filas.every((x, i) => i === 0 || x <= fr.filas[i - 1]) && (fr.cals >= 3 ? /clínicamente relevante/.test(fr.pie) : /por debajo de 3/.test(fr.pie)), `${fr.cals} · ${fr.filas.join()}`);
    check("mejoras 875–876: el medidor enciende tantas casillas como puntos (hasta el doble del umbral o el total) y cada fila lleva su potencia en puntos", (await p.$$("#frid .fr-medidor i.on")).length === fr.cals && (await p.$$("#frid .fr-medidor i")).length === Math.max(6, fr.cals) && (await p.$$("#frid .fr-medidor i[data-u]")).length === 1 && (await p.$$("#fr-cals tbody .fr-pot")).length === fr.filas.length);
    check("los sedantes y los que bajan la tensión se cuentan igual que se listan", fr.sed === cuenta(fr.sedTxt) && fr.hipo === cuenta(fr.hipoTxt) && fr.hipo >= 1, `${fr.sed} «${fr.sedTxt}» · ${fr.hipo} «${fr.hipoTxt}»`);
    const hayGuia = (await p.$$("#fr-stopp details.fr-como")).length;
    if (hayGuia) await p.click("#fr-stopp details.fr-como summary");
    check("la guía de retirada se despliega (escalonada y qué vigilar) y el panel dice sus límites y sus dos fuentes con DOI", (!hayGuia || /Retirada escalonada(en general|valorar)/.test(await p.textContent("#fr-stopp details.fr-como[open]"))) && /alternativa más segura/.test(await p.textContent("#fr-siempre")) && (await p.$$("#fr-limites li")).length === 4 && (await p.$$eval('#frid a[href^="https://doi.org/"]', (a) => a.map((x) => x.getAttribute("href")).join())) === "https://doi.org/10.1093/ageing/afaa249,https://doi.org/10.3390/jpm12020207");
    await p.evaluate(() => { window.__copiado = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (x) => { window.__copiado = x; } }, configurable: true }); });
    await p.click('#frid [data-fr="copiar"]'); await p.waitForTimeout(200);
    check("«Copiar para la historia» lleva las clases, la carga y los sedantes", /^Caídas y carga anticolinérgica \(Pauta Activa\)\nSTOPPFall: /.test(await p.evaluate(() => window.__copiado)) && new RegExp(`CALS: ${fr.cals} `).test(await p.evaluate(() => window.__copiado)));
    const pidFr = await p.$eval("#fr-stopp .fr-chip", (c) => c.dataset.simula), nomFr = await p.$eval("#fr-stopp .fr-chip", (c) => c.textContent);
    await p.click("#fr-stopp .fr-chip"); await p.waitForSelector("#simula[open] .sim-tiles", { timeout: 6000 }).catch(() => {});
    check("pulsar un fármaco cierra el panel y abre el simulador con ese fármaco quitado", !(await p.$eval("#frid", (d) => d.open)) && (await p.$$("#simula [data-sim]:checked")).length === 1 && (await p.textContent("#simula .sim-med.quitado").catch(() => "")).includes(nomFr), pidFr);
    await p.click("#sim-cerrar"); await p.waitForTimeout(150);
    await p.evaluate(() => { const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } });
  }
  // Plan para los días de enfermedad (segunda tanda, 18): grupos de su lista, marcar lo acordado e imprimir (se deja todo como estaba)
  {
    await p.evaluate(() => localStorage.removeItem("medex.enfermedad"));
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "enfermedad"; document.body.append(b); b.click(); b.remove(); });
    await p.waitForSelector("#enfermedad[open] #sd-retomar", { timeout: 6000 }).catch(() => {});
    const nG = (await p.$$("#sd-mios .sd-g")).length;
    check("«Plan para los días de enfermedad»: sin marca de borrador, el aviso de que se pacta con el médico y los grupos de su lista sin nada acordado", !(await p.isVisible("#enfermedad .sd-borrador")) && /No la aplique por su cuenta/.test(await p.textContent("#enfermedad .sd-pacto")) && nG >= 1 && (await p.$$("#enfermedad [data-sd-g]:checked")).length === 0 && (await p.$$eval("#sd-mios .sd-g", (gs) => gs.every((g) => g.querySelectorAll(".sd-meds li").length >= 1 && g.querySelector("p").textContent.length > 30))), String(nG));
    check("dice cuándo retomarlos (24–48 horas, sin dosis de más), cuándo consultar (72 horas) y qué hacer con el ejercicio", /24–48 horas/.test(await p.textContent("#sd-retomar")) && /dosis de más/.test(await p.textContent("#sd-retomar")) && /72 horas/.test(await p.textContent("#sd-consultar")) && (await p.$$('#enfermedad [data-abre="vuelta"], #enfermedad [data-abre="numeros"]')).length === 2);
    const g1 = await p.$eval("#sd-mios .sd-g", (g) => g.dataset.id);
    await p.click(`#enfermedad [data-sd-g="${g1}"]`); await p.waitForTimeout(120);
    check("marcar un grupo como acordado lo guarda y actualiza la cuenta", (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.enfermedad") || "{}").acordado?.join())) === g1 && /^1 /.test((await p.textContent("#sd-n")).trim()) && (await p.$eval(`#sd-mios .sd-g[data-id="${g1}"]`, (g) => g.classList.contains("acordado"))));
    await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; setTimeout(() => window.dispatchEvent(new Event("afterprint")), 50); }; });
    await p.click('#enfermedad [data-sd="imprimir"]'); await p.waitForFunction(() => window.__printed === 1, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150);
    const celdas = await p.$$eval("#sd-hoja tbody tr td:last-child", (ts) => ts.map((x) => x.textContent));
    check("la hoja impresa distingue lo acordado (pausar) de lo que hay que preguntar, y lleva cuándo retomar y cuándo consultar", (await p.evaluate(() => window.__printed)) === 1 && celdas.length >= nG && celdas.filter((x) => /☑/.test(x)).length === 1 && celdas.filter((x) => /☐/.test(x)).length === celdas.length - 1 && /24–48 horas/.test(await p.textContent("#sd-hoja")) && /72 horas/.test(await p.textContent("#sd-hoja")) && !(await p.$eval("body", (b) => b.classList.contains("sd-imprime"))));
    await p.click(`#enfermedad [data-sd-g="${g1}"]`); await p.waitForTimeout(120);
    check("al desmarcarlo no queda nada guardado", (await p.evaluate(() => localStorage.getItem("medex.enfermedad"))) === null);
    await p.click("#sd-cerrar"); await p.waitForTimeout(150);
  }
  // Números antes de entrenar (segunda tanda, 17): casillas, veredicto, número imposible, lo de hoy se recuerda (se deja todo como estaba)
  {
    const abreNm = async () => { await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "numeros"; document.body.append(b); b.click(); b.remove(); }); await p.waitForSelector("#numeros[open] #nm-form", { timeout: 6000 }).catch(() => {}); };
    const pon = async (v) => { for (const k of ["glucosa", "ta_s", "ta_d", "pulso", "spo2", "temp"]) await p.fill("#nm-" + k, v[k] != null ? String(v[k]) : ""); await p.click("#numeros button[type=submit]"); await p.waitForTimeout(150); };
    const lineas = () => p.$$eval("#nm-lineas li", (ls) => ls.map((l) => l.dataset.c + ":" + l.dataset.n).join());
    await p.evaluate(() => localStorage.removeItem("medex.numeros"));
    await abreNm();
    check("«Números antes de entrenar»: cinco casillas con nombre accesible, marca de borrador y ningún veredicto al abrir", (await p.$$("#numeros .nm-campo")).length === 5 && (await p.$$eval("#numeros .nm-in input", (is) => is.length === 6 && is.every((i) => (i.getAttribute("aria-label") || "").length > 5))) && !(await p.isVisible("#numeros .nm-borrador")) && (await p.$$("#nm-ver")).length === 0);
    await p.click("#numeros button[type=submit]"); await p.waitForTimeout(100);
    check("sin ningún número pide escribir al menos uno", /al menos un número/.test(await p.textContent("#nm-err")) && (await p.$$("#nm-ver")).length === 0);
    await pon({ ta_s: 128, ta_d: 78, pulso: 66, temp: "36,6" });
    check("con números normales: «Adelante», una línea por número y el botón de la sesión de hoy", (await p.$eval("#nm-ver", (e) => e.dataset.n)) === "verde" && (await lineas()) === "ta:verde,pulso:verde,temp:verde" && (await p.$$('#numeros [data-nm="empezar"]')).length === 1 && /128\/78 mmHg/.test(await p.textContent("#nm-lineas")) && /36,6 °C/.test(await p.textContent("#nm-lineas")));
    await pon({ ta_s: 165, pulso: 66 });
    const ambar = await p.$eval("#nm-ver", (e) => e.dataset.n), lA = await lineas(), bA = (await p.$$('#numeros [data-abre="rato"]')).length;
    const cA = await p.$$eval("#numeros .nm-campo[data-n]", (c) => c.map((x) => `${x.dataset.c}:${x.dataset.n}`).sort().join());
    await p.fill("#nm-ta_s", "150");
    check("mejora 871: cada casilla toma el color de su resultado y lo pierde en cuanto se cambia el número", cA === "pulso:verde,ta:ambar" && (await p.$$('#numeros .nm-campo[data-c="ta"][data-n]')).length === 0 && (await p.$$('#numeros .nm-campo[data-c="pulso"][data-n]')).length === 1);
    await pon({ ta_s: 184, pulso: 124, temp: "38,4" });
    check("manda el peor: 165 de tensión, «Hoy, suave» con sesión corta; 184, pulso de 124 o fiebre, «Hoy no entrene»", ambar === "ambar" && lA === "ta:ambar,pulso:verde" && bA === 1 && (await p.$eval("#nm-ver", (e) => e.dataset.n)) === "rojo" && (await lineas()) === "ta:rojo,pulso:rojo,temp:rojo" && (await p.$$('#numeros [data-nm="empezar"], #numeros [data-abre="rato"]')).length === 0);
    await pon({ ta_s: 9999 });
    check("un número imposible se marca y no deja a la vista el veredicto anterior", /no parece posible/.test(await p.textContent("#nm-err")) && (await p.$eval("#nm-ta_s", (i) => i.getAttribute("aria-invalid"))) === "true" && (await p.$$("#nm-ver")).length === 0);
    await pon({ ta_s: 130 }); await p.click("#nm-cerrar"); await p.waitForTimeout(120); await abreNm();
    check("lo escrito hoy se recuerda al volver a abrir, con su veredicto, y «Borrar» lo quita", (await p.inputValue("#nm-ta_s")) === "130" && (await p.$eval("#nm-ver", (e) => e.dataset.n)) === "verde" && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.numeros") || "{}").v?.ta_s)) === 130);
    await p.click('#numeros [data-nm="borrar"]'); await p.waitForTimeout(120);
    check("tras borrar no queda nada guardado", (await p.inputValue("#nm-ta_s")) === "" && (await p.$$("#nm-ver")).length === 0 && (await p.evaluate(() => localStorage.getItem("medex.numeros"))) === null);
    check("la ventana no se desplaza entera aunque se baje hasta el final (un solo desplazamiento)", await p.evaluate(() => { const d = document.querySelector("#numeros"), c = d.querySelector(".ficha-cuerpo"); c.scrollTop = c.scrollHeight; c.lastElementChild.scrollIntoView(); return d.scrollTop === 0 && d.scrollHeight <= d.clientHeight + 1; }));
    await p.click("#nm-cerrar"); await p.waitForTimeout(150);
  }
  // «De cada 100 personas…» (segunda tanda, 10): seis cajas de datos con tabla, dibujo de 100 puntos y fuente
  {
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "cien"; document.body.append(b); b.click(); b.remove(); });
    await p.waitForSelector("#cien[open] .cn-caja", { timeout: 6000 }).catch(() => {});
    const nM = (await p.$$("#cn-mias .cn-caja")).length, nR = (await p.$$("#cn-resto .cn-caja")).length;
    check("«De cada 100 personas…»: seis cajas ya sin la marca de borrador, las de su situación en un grupo aparte", nM + nR === 6 && !(await p.isVisible("#cien .cn-borrador")) && (await p.$$("#cien .cn-caja.mia")).length === nM, `${nM}+${nR}`);
    check("cada caja tiene su tabla, su dibujo de 100 puntos con texto alternativo, la frase de lectura y la fuente con DOI", await p.$$eval("#cien .cn-caja", (cs) => cs.every((c) => c.querySelector("table tbody tr") && [...c.querySelectorAll(".cn-dibujo figure")].every((f) => f.querySelectorAll("circle").length === 100 && /\d/.test(f.getAttribute("aria-label") || "")) && c.querySelector(".cn-lee").textContent.length > 15 && c.querySelector('.cn-meta a[href^="https://doi.org/10."]'))));
    const ic = await p.$eval("#cn-ic", (c) => ({ nums: [...c.querySelectorAll("tbody td b")].map((b) => b.textContent).join(), llenos: [...c.querySelectorAll(".cn-dibujo figure")].map((f) => f.querySelectorAll(".cn-p-si").length + "+" + f.querySelectorAll(".cn-p-dif").length).join() }));
    check("insuficiencia cardiaca: 24 y 16 ingresos de cada 100 (Molloy 2024), y el dibujo los enseña (24; 16 más 8 evitados)", ic.nums === "24,16,6,6,6,5" && ic.llenos === "24+0,16+8", JSON.stringify(ic));
    check("tras un infarto solo hay una columna (la diferencia) y un dibujo", (await p.$$("#cn-ci .cn-dibujo figure")).length === 1 && (await p.$$eval("#cn-ci tbody td b", (bs) => bs.map((b) => b.textContent).join())) === "−8,−1" && (await p.$$("#cn-ci .cn-dibujo .cn-p-dif")).length === 8);
    await p.click("#cn-cerrar"); await p.waitForTimeout(150);
  }
  // Mitos sobre medicación y ejercicio (segunda tanda, 12): doce tarjetas, las de su medicación primero, leídos y enlaces (se deja todo como estaba)
  {
    const abreMt = async (arg) => { await p.evaluate((arg) => { const b = document.createElement("button"); b.dataset.abre = "mitos"; if (arg) b.dataset.arg = arg; document.body.append(b); b.click(); b.remove(); }, arg); await p.waitForSelector("#mitos[open] .mit-lista", { timeout: 6000 }).catch(() => {}); };
    await p.evaluate(() => localStorage.removeItem("medex.mitos"));
    await abreMt();
    const nMios = (await p.$$("#mit-mios .mit-m")).length, nResto = (await p.$$("#mit-resto .mit-m")).length;
    check("«Mitos»: doce tarjetas cerradas, las que tocan a su medicación en un grupo aparte, ya sin la marca de borrador y cero leídos", nMios + nResto === 12 && nMios >= 1 && (await p.$$("#mitos .mit-m[open]")).length === 0 && !(await p.isVisible("#mitos .mit-borrador")) && /0 de 12/.test(await p.textContent("#mit-leidos")) && /10/.test(await p.textContent("#mit-resumen")));
    const id1 = await p.$eval("#mit-mios .mit-m", (d) => d.dataset.id);
    await p.click(`#mit-${id1} summary`); await p.waitForTimeout(200);
    check("al abrir uno se ve la explicación, qué hacer, el tipo de estudio y la fuente con su DOI, y cuenta como leído", (await p.isVisible(`#mit-${id1} .mit-hacer`)) && (await p.$$(`#mit-${id1} .mit-meta a[href^="https://doi.org/10."]`)).length >= 1 && (await p.$$(`#mit-${id1} .mit-meta dt`)).length >= 2 && /1/.test(await p.textContent("#mit-leidos")) && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.mitos") || "{}").leidos?.length)) === 1 && (await p.$eval(`#mit-${id1}`, (d) => d.classList.contains("leido"))), id1);
    await p.click("#mit-cerrar"); await p.waitForTimeout(120);
    await abreMt("dejar"); await p.waitForTimeout(200);
    check("se puede abrir directamente en un mito, y lo leído se conserva", (await p.$eval("#mit-dejar", (d) => d.open)) && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.mitos") || "{}").leidos?.length)) === 2 && /Falso/.test(await p.textContent("#mit-dejar .mit-v")));
    await p.click('#mit-dejar [data-abre="preguntas"]'); await p.waitForSelector("#preguntas[open]", { timeout: 6000 }).catch(() => {});
    check("el mito de «dejar las pastillas» lleva a «Mis preguntas para la consulta»", (await p.$eval("#preguntas", (d) => d.open)) && !(await p.$eval("#mitos", (d) => d.open)));
    await p.click("#pg-cerrar"); await p.waitForTimeout(150);
    await p.evaluate(() => { localStorage.removeItem("medex.mitos"); localStorage.removeItem("medex.preguntas"); });
  }
  // Mis preguntas para la consulta (segunda tanda, 11): elegir, añadir una propia, imprimir y copiar (se deja todo como estaba)
  {
    await p.evaluate(() => localStorage.removeItem("medex.preguntas"));
    await p.evaluate(() => document.querySelector('#descargas [data-abre="preguntas"]').click());
    await p.waitForSelector("#preguntas[open] .pg-lista", { timeout: 6000 }).catch(() => {});
    const grupos = await p.$$eval("#preguntas .pg-lista[data-g]", (us) => us.map((u) => u.dataset.g));
    check("«Mis preguntas para la consulta» se abre desde «Llévese este informe», con preguntas por su medicación y generales, y ninguna marcada", grupos.includes("meds") && grupos.includes("general") && grupos.includes("empezar") && (await p.$$('#preguntas [data-pg="sel"]:checked')).length === 0 && (await p.$$("#preguntas .pg-sug")).length === 3 && (await p.$$eval("#preguntas .pg-q span", (ss) => ss.every((s) => /\?/.test(s.textContent) && !/[{}]/.test(s.textContent)))));
    await p.click('#preguntas [data-pg="imprimir"]', { force: true }); await p.waitForTimeout(200); // aria-disabled: el botón responde con un aviso
    check("sin ninguna elegida no imprime: pide elegir al menos una", /al menos una/.test(await p.textContent("#toast")) && !(await p.$eval("body", (b) => b.classList.contains("pg-imprime"))));
    await p.click('#preguntas [data-pg="sugeridas"]'); await p.waitForTimeout(150);
    await p.fill("#pg-nueva-i", "¿Puedo nadar con la sonda?"); await p.press("#pg-nueva-i", "Enter"); await p.waitForTimeout(200);
    const guardado = await p.evaluate(() => JSON.parse(localStorage.getItem("medex.preguntas") || "{}"));
    check("«Marcar las sugeridas» marca tres, la pregunta propia se añade ya marcada y todo queda guardado", (await p.$$('#preguntas [data-pg="sel"]:checked')).length === 3 && guardado.sel?.length === 3 && guardado.propias?.[0]?.t === "¿Puedo nadar con la sonda?" && guardado.propias[0].s === true && /4/.test(await p.textContent("#pg-n")) && (await p.inputValue("#pg-nueva-i")) === "");
    await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; setTimeout(() => window.dispatchEvent(new Event("afterprint")), 50); }; });
    await p.click('#preguntas [data-pg="imprimir"]'); await p.waitForFunction(() => window.__printed === 1, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150);
    const hojaLis = await p.$$eval("#pg-hoja ol li", (ls) => ls.map((l) => l.textContent));
    check("la hoja lleva las cuatro, la propia la primera, con la lista de medicación y el aviso de que no sustituye la consulta", (await p.evaluate(() => window.__printed)) === 1 && hojaLis.length === 4 && hojaLis[0].includes("sonda") && (await p.$$("#pg-hoja ul li")).length >= 3 && /no sustituye/.test(await p.textContent("#pg-hoja footer")) && !(await p.$eval("body", (b) => b.classList.contains("pg-imprime"))));
    await p.uncheck('#preguntas [data-pg="lista"]'); await p.click('#preguntas [data-pg="imprimir"]'); await p.waitForFunction(() => window.__printed === 2, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150);
    check("sin «Incluir mi lista», la hoja no lleva la medicación", (await p.$$("#pg-hoja ul li")).length === 0 && (await p.$$("#pg-hoja ol li")).length === 4);
    await p.click('#preguntas [data-pg="quitar"]'); await p.waitForTimeout(150); await p.click('#preguntas [data-pg="limpiar"]'); await p.waitForTimeout(150);
    check("quitar la propia y «Desmarcar todas» lo dejan a cero", (await p.$$("#pg-propias li")).length === 0 && (await p.$$('#preguntas input[type="checkbox"][data-pg="sel"]:checked')).length === 0 && (await p.$$eval('#preguntas .pg-pie button', (bs) => bs.every((b) => b.getAttribute("aria-disabled") === "true"))));
    await p.click("#pg-cerrar"); await p.waitForTimeout(150);
    await p.evaluate(() => { localStorage.removeItem("medex.preguntas"); const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } });
  }
  // Su medicación en el cuerpo (segunda tanda, 9): once zonas, detalle de la elegida, cuidados con su «¿Por qué?» y ficha del medicamento
  {
    const abreCp = async (arg) => { await p.evaluate((arg) => { const b = document.createElement("button"); b.dataset.abre = "cuerpo"; if (arg) b.dataset.arg = arg; document.body.append(b); b.click(); b.remove(); }, arg); await p.waitForSelector("#cuerpo[open] #cp-zonas", { timeout: 6000 }).catch(() => {}); };
    await abreCp();
    const nCon = (await p.$$("#cp-zonas button.con")).length, sel = await p.$eval('#cp-zonas [aria-pressed="true"]', (b) => b.dataset.v).catch(() => "");
    check("«Su medicación en el cuerpo»: once zonas en la lista y en la figura, y el resumen cuenta las que tienen algún medicamento", (await p.$$("#cp-zonas button")).length === 11 && (await p.$$("#cuerpo .cp-fig .cp-p")).length === 11 && nCon >= 3 && (await p.$$("#cuerpo .cp-fig .cp-p.con")).length === nCon && (await p.textContent("#cp-res")).includes(String(nCon)), String(nCon));
    const maxN = Math.max(...(await p.$$eval("#cp-zonas button i", (is) => is.map((i) => Number(i.textContent) || 0))));
    check("se abre por la zona con más medicamentos, con sus efectos y los nombres de los medicamentos", !!sel && Number(await p.$eval(`#cp-zonas [data-v="${sel}"] i`, (i) => i.textContent)) === maxN && (await p.$$("#cp-det .cp-ef li")).length >= 1 && (await p.$$('#cp-det [data-cp="ficha"]')).length >= maxN, `${sel} ${maxN}`);
    check("los puntos de la figura quedan fuera del orden de tabulación (la lista es el control accesible)", await p.$$eval("#cuerpo .cp-fig .cp-p", (bs) => bs.every((b) => b.tabIndex === -1 && b.getAttribute("aria-hidden") === "true")) && (await p.$$eval("#cp-zonas button", (bs) => bs.every((b) => /:/.test(b.getAttribute("aria-label") || "")))));
    const vacia = await p.$eval("#cp-zonas button:not(.con)", (b) => b.dataset.v).catch(() => null);
    if (vacia) { await p.click(`#cp-zonas [data-v="${vacia}"]`); await p.waitForTimeout(120); }
    check("una zona sin medicamentos lo dice, sin efectos ni cuidados", !vacia || ((await p.$$("#cp-det .cp-ef li")).length === 0 && (await p.$$("#cp-cuida")).length === 0 && (await p.$eval(`#cp-zonas [data-v="${vacia}"]`, (b) => b.getAttribute("aria-pressed"))) === "true" && (await p.textContent("#cp-det .cp-n")).length > 20), String(vacia));
    await p.evaluate(() => document.querySelector("#cuerpo .cp-fig .cp-p.con").click()); await p.waitForTimeout(150);
    const conPq = await p.$$eval("#cp-zonas button.con", (bs) => bs.map((b) => b.dataset.v));
    let abiertoPq = false;
    for (const z of conPq) { await p.click(`#cp-zonas [data-v="${z}"]`); await p.waitForTimeout(80); if (await p.$("#cp-cuida [data-porque]")) { await p.click("#cp-cuida [data-porque]"); await p.waitForSelector("#porque[open]", { timeout: 6000 }).catch(() => {}); abiertoPq = await p.$eval("#porque", (d) => d.open).catch(() => false); break; } }
    check("tocar un punto de la figura elige su zona, y el cuidado lleva a su «¿Por qué?» sin cerrar esta ventana", abiertoPq && (await p.$eval("#cuerpo", (d) => d.open)));
    await p.evaluate(() => document.querySelector("#porque")?.close()); await p.waitForTimeout(150);
    const nombreMed = await p.textContent('#cp-det [data-cp="ficha"]');
    await p.click('#cp-det [data-cp="ficha"]'); await p.waitForSelector("#ficha[open]", { timeout: 4000 }).catch(() => {});
    check("el nombre del medicamento abre su ficha y cierra la figura", (await p.$eval("#ficha", (d) => d.open)) && !(await p.$eval("#cuerpo", (d) => d.open)) && (await p.inputValue("#ficha-buscar")).toLowerCase().includes(nombreMed.trim().toLowerCase().slice(0, 5)), nombreMed);
    await p.click("#ficha-cerrar"); await p.waitForTimeout(150);
    await abreCp("tendon");
    check("se puede abrir directamente en una zona", (await p.$eval('#cp-zonas [data-v="tendon"]', (b) => b.getAttribute("aria-pressed"))) === "true");
    await p.click("#cp-cerrar"); await p.waitForTimeout(150);
  }
  // Los primeros 14 días (segunda tanda, 13): empezar, pasos que se marcan solos y a mano, botones que llevan a su sitio y terminar (se deja todo como estaba)
  {
    const abrePri = async () => { await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "primeros"; document.body.append(b); b.click(); b.remove(); }); await p.waitForSelector("#primeros[open] #pr-lista", { timeout: 6000 }).catch(() => {}); };
    await p.evaluate(() => localStorage.removeItem("medex.primeros"));
    await abrePri();
    check("«Los primeros 14 días» sin empezar: los catorce pasos, un botón para empezar y nada que marcar todavía", (await p.$$("#pr-lista li")).length === 14 && (await p.$$('#primeros [data-pr="empezar"]')).length === 1 && (await p.$$("#pr-lista [data-pr]")).length === 0);
    await p.click('#primeros [data-pr="empezar"]'); await p.waitForSelector("#primeros #pr-hoy", { timeout: 4000 }).catch(() => {});
    const n0 = Number(await p.textContent("#pr-n")), hechos0 = await p.$$eval("#pr-lista li.hecho", (l) => l.map((x) => x.dataset.id));
    check("al empezar guarda la fecha, es el día 1 y da por hecho lo que ya está (la medicación puesta)", /^\d{4}-\d\d-\d\d$/.test(await p.evaluate(() => JSON.parse(localStorage.getItem("medex.primeros") || "{}").inicio || "")) && hechos0.includes("meds") && n0 === hechos0.length && n0 >= 1 && n0 < 14 && /1/.test(await p.textContent(".pr-cab strong")), `${n0} ${hechos0.join()}`);
    check("el paso de hoy es el primero sin hacer, con su botón y la opción de marcarlo", (await p.$eval("#pr-lista li.sig", (e) => e.dataset.id)) === (await p.$eval('#pr-hoy [data-pr="ir"]', (e) => e.dataset.v)) && !hechos0.includes(await p.$eval("#pr-lista li.sig", (e) => e.dataset.id)) && (await p.isVisible('#pr-hoy [data-pr="marcar"]')));
    await p.click('#pr-lista li[data-id="informe"] [data-pr="marcar"]'); await p.waitForTimeout(150);
    const n1 = Number(await p.textContent("#pr-n")), foco = await p.evaluate(() => document.activeElement?.dataset.v || "");
    await p.click('#pr-lista li[data-id="informe"] [data-pr="marcar"]'); await p.waitForTimeout(150);
    check("marcar un paso a mano suma uno, deja el foco en su botón y se puede desmarcar", n1 === n0 + 1 && foco === "informe" && Number(await p.textContent("#pr-n")) === n0 && !(await p.$eval('#pr-lista li[data-id="informe"]', (e) => e.classList.contains("hecho"))), `${n0} → ${n1}`);
    check("la banda del panel de hoy enseña el día y abre esta ventana", /14/.test(await p.textContent("#hoy #pri-banda")) && (await p.$$('#hoy #pri-banda [data-abre="primeros"]')).length === 1);
    await p.click('#pr-lista li[data-id="cuando"] [data-pr="ir"]'); await p.waitForTimeout(300);
    const tabCuando = await p.$eval('.tabs [aria-selected="true"]', (b) => b.dataset.tab), cerrada = !(await p.$eval("#primeros", (d) => d.open));
    await abrePri(); await p.click('#pr-lista li[data-id="ejercicio"] [data-pr="ir"]'); await p.waitForSelector("#ejercicio[open], dialog[open] #ej-tit", { timeout: 6000 }).catch(() => {});
    const ejTit = await p.textContent("#ej-tit").catch(() => "");
    await p.click("#ej-cerrar").catch(() => {}); await p.waitForTimeout(150);
    await abrePri(); await p.click('#pr-lista li[data-id="dias"] [data-pr="ir"]'); await p.waitForTimeout(300);
    check("los botones llevan a su sitio: la pestaña «¿Cuándo?», la ficha de «Levantarse de la silla» y «Mi plan»", tabCuando === "cuando" && cerrada && /silla/i.test(ejTit) && (await p.$eval('.tabs [aria-selected="true"]', (b) => b.dataset.tab)) === "plan", `${tabCuando} · ${ejTit}`);
    await p.evaluate(() => { const b = document.createElement("button"); b.dataset.abre = "rato"; b.dataset.arg = "paseo5"; document.body.append(b); b.click(); b.remove(); });
    await p.waitForSelector("#rato[open] #rt-lista li", { timeout: 6000 }).catch(() => {});
    check("el paseo de 5 minutos abre «Hoy tengo…» con 5 minutos y paseo ya elegidos", (await p.$eval('#rato [data-rt="min"][data-v="5"]', (b) => b.getAttribute("aria-pressed"))) === "true" && (await p.$eval('#rato [data-rt="tipo"][data-v="paseo"]', (b) => b.getAttribute("aria-pressed"))) === "true");
    await p.click("#rt-cerrar"); await p.waitForTimeout(150);
    await abrePri(); await p.click('#primeros [data-pr="terminar"]'); await p.waitForTimeout(250);
    check("«Dar por terminado» lo guarda, cierra la ventana y quita la banda", !!(await p.evaluate(() => JSON.parse(localStorage.getItem("medex.primeros") || "{}").fin)) && !(await p.$eval("#primeros", (d) => d.open)) && (await p.$$("#hoy #pri-banda")).length === 0);
    await p.evaluate(() => { localStorage.removeItem("medex.primeros"); const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } });
  }
  // «Me duele…» (segunda tanda, 7): zona, semáforo, adaptar el plan y quitar las adaptaciones (se deja todo como estaba)
  {
    await p.click('.rato-enlaces [data-abre="dolor"]'); await p.waitForSelector("#dolor[open] .dl-chips", { timeout: 6000 }).catch(() => {});
    check("«Me duele…» ofrece siete zonas, ya sin la marca de borrador y sus fuentes", (await p.$$('#dolor .dl-chips [data-dl="zona"]')).length === 7 && !(await p.isVisible("#dolor .dl-borrador")) && (await p.$$('#dolor .dl-fuentes a[href^="https://doi.org/10."]')).length === 3 && (await p.$$("#dolor #dl-ver")).length === 0);
    await p.click('#dolor .dl-chips [data-dl="zona"][data-v="lumbar"]'); await p.waitForSelector("#dolor #dl-ver", { timeout: 4000 }).catch(() => {});
    const k3 = await p.$eval("#dl-ver", (e) => e.dataset.k);
    await p.fill("#dl-n", "7"); const k7 = await p.$eval("#dl-ver", (e) => e.dataset.k);
    await p.fill("#dl-n", "1"); const k1 = await p.$eval("#dl-ver", (e) => e.dataset.k);
    await p.click('#dolor [data-dl="manana"][data-v="no"]'); const kNo = await p.$eval("#dl-ver", (e) => e.dataset.k);
    await p.click('#dolor [data-dl="manana"][data-v="si"]');
    await p.check('#dolor [data-dl-alarma="esfinter"]'); const kAl = await p.$eval("#dl-ver", (e) => e.dataset.k), txtAl = await p.textContent("#dl-ver");
    await p.uncheck('#dolor [data-dl-alarma="esfinter"]');
    check("semáforo del dolor: 3 amarillo, 7 rojo, 1 verde; si no cede a la mañana siguiente, rojo; con señal de alarma, no entrenar y 112", k3 === "amarillo" && k7 === "rojo" && k1 === "verde" && kNo === "rojo" && kAl === "alarma" && /112/.test(txtAl), [k3, k7, k1, kNo, kAl].join());
    const nCambia = (await p.$$("#dl-plan li.cambia")).length, nAdapta = (await p.$$("#dl-plan li.adapta")).length;
    check("su plan con dolor lumbar: unos ejercicios se cambian por otro (con su dibujo) y otros se hacen de otra manera", nCambia >= 1 && nAdapta >= 1 && (await p.$$("#dl-plan li.cambia .dl-por .picto")).length === nCambia, `${nCambia} ${nAdapta}`);
    await p.click('#dolor [data-dl="aplicar"]'); await p.waitForSelector("#dolor .dl-activo", { timeout: 4000 }).catch(() => {});
    const cam = await p.evaluate(() => JSON.parse(localStorage.getItem("medex.cambios") || "{}"));
    check("«Adaptar mi plan» guarda los cambios, lo deja indicado y marca lo hecho en la lista", Object.keys(cam).length === nCambia && (await p.$$("#dl-plan li.hecho")).length >= nCambia && (await p.$$("#dl-plan li")).length === nCambia + nAdapta && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.dolor")).aplicado?.zona)) === "lumbar");
    await p.click("#dl-cerrar"); await p.waitForTimeout(300);
    const isoFz = await p.$$eval(".tira .dia", (ds) => ds.find((d) => /fuerza/i.test(d.querySelector(".tipo")?.textContent || ""))?.dataset.iso || null);
    if (isoFz) await p.click(`.tira .dia[data-iso="${isoFz}"]`); await p.waitForTimeout(300);
    check("Mi plan muestra los ejercicios cambiados en su sitio («en lugar de…»)", (await p.$$(".plan .bloques .ej-de")).length >= 1);
    await p.click('.rato-enlaces [data-abre="dolor"]'); await p.waitForSelector("#dolor[open] .dl-activo", { timeout: 6000 }).catch(() => {});
    await p.click('#dolor .dl-activo [data-dl="quitar"]'); await p.waitForTimeout(400);
    check("«Quitar las adaptaciones» deja el plan como estaba", (await p.evaluate(() => localStorage.getItem("medex.cambios"))) === null && (await p.evaluate(() => localStorage.getItem("medex.variantes"))) === null && (await p.$$("#dolor .dl-activo")).length === 0);
    await p.fill("#dl-n", "4"); await p.click('#dolor [data-dl="apuntar"]'); await p.waitForTimeout(200);
    check("el dolor de hoy se apunta en el diario de la zona", (await p.$$("#dolor .dl-graf i")).length === 1 && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.dolor")).hist.length)) === 1);
    await p.click("#dl-cerrar"); await p.waitForTimeout(150);
    await p.evaluate(() => { localStorage.removeItem("medex.dolor"); const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } });
    await p.click(`.tira .dia.hoy`).catch(() => {}); await p.waitForTimeout(150);
  }
  // Paseo guiado (segunda tanda, 6): preparar, andar con avisos, prueba del habla y guardar en el diario (se deja todo como estaba)
  {
    const diarioAntes = await p.evaluate(() => localStorage.getItem("medex.diario"));
    await p.evaluate(() => { window.__paVoz = []; });
    await p.click('.rato-enlaces [data-abre="paseo"]'); await p.waitForSelector("#paseo[open] .ps-barra", { timeout: 6000 }).catch(() => {});
    await p.click('#paseo [data-ps="min"][data-v="10"]'); await p.waitForTimeout(100);
    check("paseo guiado: 10 minutos son 2 de calentamiento, 7 ligeros y 1 de vuelta a la calma; ritmo de 100 por defecto", (await p.$$("#paseo .ps-barra i")).length === 3 && /7 min/.test(await p.textContent("#ps-resumen")) && (await p.$eval('#paseo [data-ps="cad"][data-v="100"]', (b) => b.getAttribute("aria-pressed"))) === "true" && (await p.$$('#paseo .ps-fuentes a[href^="https://doi.org/10."]')).length === 3);
    await p.click('#paseo [data-ps="modo"][data-v="prog"]'); await p.waitForTimeout(100);
    check("programa de 8 semanas: semana 1 con sus intervalos y la barra de avance", (await p.$$("#paseo .ps-pasos8 li")).length === 8 && (await p.$$("#paseo .ps-pasos8 li.actual")).length === 1 && (await p.$$("#paseo .ps-barra i.k-ligero")).length === 5);
    await p.click('#paseo [data-ps="modo"][data-v="libre"]'); await p.waitForTimeout(100);
    await p.click('#paseo [data-ps="empezar"]'); await p.waitForSelector("#paseo #ps-marcha", { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(300);
    check("al empezar: calentamiento, cuenta atrás de 10:00 y aviso por voz", (await p.textContent("#ps-seg")) === "Calentamiento" && /^(10:00|9:5\d)$/.test(await p.textContent("#ps-t")) && (await p.evaluate(() => (window.__paVoz || []).some((x) => /Empezamos/.test(x)))));
    await p.evaluate(() => window.__paPaseo.saltar(125)); await p.waitForTimeout(250);
    check("al cambiar de tramo pasa a «Paso ligero», lo dice y marca el ritmo", (await p.textContent("#ps-seg")) === "Paso ligero" && (await p.$eval("#ps-marcha", (e) => e.dataset.k === "ligero" && e.classList.contains("suena"))) && (await p.evaluate(() => (window.__paVoz || []).some((x) => /paso ligero/i.test(x)))));
    await p.evaluate(() => window.__paPaseo.saltar(150)); await p.waitForTimeout(250);
    const conHabla = await p.isVisible("#ps-habla");
    await p.click('#ps-habla [data-v="cuesta"]').catch(() => {}); await p.waitForTimeout(200);
    check("prueba del habla a un tercio del tramo ligero: «me cuesta hablar» baja el ritmo a 90", conHabla && (await p.textContent("#ps-cad")).trim() === "90" && !(await p.isVisible("#ps-habla")));
    await p.click('#paseo [data-ps="pausa"]'); await p.waitForTimeout(150);
    const enPausa = await p.textContent("#ps-t"); await p.waitForTimeout(1200);
    check("en pausa el tiempo no corre y el botón pasa a «Seguir»", (await p.textContent("#ps-t")) === enPausa && (await p.textContent("#ps-pausa")) === "Seguir");
    await p.click('#paseo [data-ps="pausa"]'); await p.evaluate(() => window.__paPaseo.saltar(400)); await p.waitForSelector("#paseo #ps-rpe", { timeout: 5000 }).catch(() => {});
    await p.fill("#ps-rpe", "6"); await p.click('#paseo [data-ps="guardar"]'); await p.waitForTimeout(400);
    const ultimo = await p.evaluate(() => JSON.parse(localStorage.getItem("medex.diario") || "[]").at(-1));
    check("al terminar se apunta en el diario como aeróbico, con sus minutos, el esfuerzo y el ritmo", ultimo?.tipo === "aerobico" && ultimo.min === 10 && ultimo.rpe === 6 && ultimo.paseo?.cad === 90 && !(await p.$eval("#paseo", (d) => d.open)));
    await p.evaluate((d) => { if (d == null) localStorage.removeItem("medex.diario"); else localStorage.setItem("medex.diario", d); localStorage.removeItem("medex.paseo"); const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } }, diarioAntes);
    await p.click('.tabs [data-tab="general"]'); await p.waitForTimeout(150); await p.click('.tabs [data-tab="plan"]'); await p.waitForTimeout(300); // repinta con el diario de antes
  }
  // «Hoy tengo…» (segunda tanda, 5): sesión a la medida y píldoras de movimiento (se deja todo como estaba)
  {
    await p.click('.rato-enlaces [data-abre="rato"]:not([data-arg])'); await p.waitForSelector("#rato[open] #rt-lista li", { timeout: 6000 }).catch(() => {});
    await p.click('#rato [data-rt="min"][data-v="5"]'); await p.click('#rato [data-rt="tipo"][data-v="paseo"]'); await p.waitForTimeout(150);
    const mins5 = await p.$$eval("#rt-lista .rt-m", (ms) => ms.map((m) => parseInt(m.textContent, 10)));
    check("«Hoy tengo…»: 5 minutos de paseo son 1 + 3 + 1", mins5.join() === "1,3,1", mins5.join());
    await p.click('#rato [data-rt="min"][data-v="20"]'); await p.waitForTimeout(150);
    check("en 20 minutos no se ofrece el equilibrio solo, y la elección se recuerda en el dispositivo", (await p.$eval('#rato [data-rt="tipo"][data-v="equilibrio"]', (b) => b.disabled)) && JSON.parse(await p.evaluate(() => localStorage.getItem("medex.rato"))).min === 20);
    await p.click('#rato [data-rt="min"][data-v="10"]'); await p.click('#rato [data-rt="tipo"][data-v="fuerza"]'); await p.waitForTimeout(150);
    const suma10 = (await p.$$eval("#rt-lista .rt-m", (ms) => ms.map((m) => parseInt(m.textContent, 10)))).reduce((a, b) => a + b, 0);
    await p.click('#rato [data-rt="empezar"]'); await p.waitForSelector("#sesion[open] #chequeo-saltar", { timeout: 6000 }).catch(() => {});
    check("«Empezar ahora» abre la sesión guiada con la sesión de 10 minutos", suma10 === 10 && !(await p.$eval("#rato", (d) => d.open)) && (await p.textContent("#sesion-cuerpo h2")).includes("10 min"));
    await p.evaluate(() => document.querySelector("#sesion").close()); await p.waitForTimeout(250);
    await p.click('.rato-enlaces [data-arg="pildoras"]'); await p.waitForSelector("#rato[open] .rt-pil", { timeout: 6000 }).catch(() => {});
    const primeraPil = await p.textContent("#rt-pil-n");
    await p.click('#rato [data-rt="hecha"]'); await p.waitForTimeout(250);
    check("píldoras: «Hecha» suma una al día de hoy, la guarda y propone otra", (await p.textContent("#rt-n")).trim() === "1" && Object.values(JSON.parse(await p.evaluate(() => localStorage.getItem("medex.pildoras")))).join() === "1" && (await p.textContent("#rt-pil-n")) !== primeraPil);
    await p.click('#rato [data-rt="quitar"]'); await p.waitForTimeout(200);
    check("«Quitar una» la descuenta; las tres fuentes llevan su DOI", (await p.textContent("#rt-n")).trim() === "0" && (await p.$$('#rato .rt-fuentes a[href^="https://doi.org/10."]')).length === 3);
    await p.click("#rt-cerrar"); await p.waitForTimeout(150);
    await p.evaluate(() => { localStorage.removeItem("medex.pildoras"); localStorage.removeItem("medex.rato"); const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } });
  }
  // Programa de 12 semanas (segunda tanda, 3): empezar, dosis de la semana en el plan y dejarlo (el resto de pruebas sigue sin programa)
  {
    await p.click(".prg-tile [data-programa]"); await p.waitForSelector("#programa[open] .prg-niveles", { timeout: 6000 }).catch(() => {});
    check("el programa se ofrece con tres niveles, uno recomendado, sin marca de borrador y sus seis fuentes con DOI", (await p.$$('#programa input[name="prg-nivel"]')).length === 3 && (await p.$$('#programa input[name="prg-nivel"]:checked')).length === 1 && (await p.$$("#programa .prg-niv .prg-chip")).length === 1 && !(await p.isVisible("#programa .prg-borrador")) && (await p.$$('#programa .prg-fuentes a[href^="https://doi.org/10."]')).length === 6);
    await p.check('#programa input[name="prg-nivel"][value="medio"]', { force: true });
    await p.click('#programa [data-prg="empezar"]'); await p.waitForSelector("#programa .prg-tabla", { timeout: 5000 }).catch(() => {});
    const est = await p.evaluate(() => JSON.parse(localStorage.getItem("medex.programa") || "null"));
    check("al empezar se guarda en el dispositivo y la ventana enseña las 12 semanas con la que está en curso", est?.nivel === "medio" && est.paso === 1 && (await p.$$("#programa .prg-tabla li")).length === 12 && (await p.$$("#programa .prg-tabla li.actual")).length <= 1 && (await p.$$("#programa .prg-reglas li")).length === 5);
    await p.click("#prg-cerrar"); await p.waitForSelector(".plan .prg-card", { timeout: 5000 }).catch(() => {});
    check("Mi plan muestra la tarjeta del programa con la semana y sus dosis", (await p.textContent(".plan .prg-card")).includes("12") && (await p.$$(".plan .prg-card .prg-pasos li")).length === 12 && (await p.$$(".plan .prg-tile")).length === 0);
    const isoF = await p.$$eval(".tira .dia", (ds) => ds.find((d) => /fuerza/i.test(d.querySelector(".tipo")?.textContent || ""))?.dataset.iso || null);
    if (isoF) await p.click(`.tira .dia[data-iso="${isoF}"]`); await p.waitForTimeout(300);
    const det1 = await p.$$eval(".plan .bloques .detalle", (ds) => ds.map((d) => d.textContent).join(" | "));
    const isoA = await p.$$eval(".tira .dia", (ds) => ds.find((d) => /aer/i.test(d.querySelector(".tipo")?.textContent || ""))?.dataset.iso || null);
    if (isoA) await p.click(`.tira .dia[data-iso="${isoA}"]`); await p.waitForTimeout(300);
    const minA = await p.$$eval(".plan .bloques .min", (ds) => ds.map((d) => parseInt(d.textContent, 10)));
    check("la semana 1 pone una serie en los ejercicios de fuerza y 10 minutos en el paseo", /1 serie de|1 × /.test(det1) && !/2–3 series|2–3 ×/.test(det1) && minA[1] === 10, `${det1.slice(0, 80)} · ${minA.join()}`);
    await p.click(".plan .prg-card [data-programa]"); await p.waitForSelector('#programa[open] [data-prg="dejar"]', { timeout: 5000 }).catch(() => {});
    await p.click('#programa [data-prg="dejar"]'); await p.waitForTimeout(500);
    if (isoF) await p.click(`.tira .dia[data-iso="${isoF}"]`); await p.waitForTimeout(300);
    const det2 = await p.$$eval(".plan .bloques .detalle", (ds) => ds.map((d) => d.textContent).join(" | "));
    check("«Dejar el programa» lo retira y el plan vuelve a las dosis de siempre", (await p.evaluate(() => localStorage.getItem("medex.programa"))) === null && (await p.$$(".plan .prg-tile")).length === 1 && /2–3 series|2 series|2 × /.test(det2));
    await p.click(`.tira .dia.hoy`).catch(() => {}); await p.waitForTimeout(150);
    await p.evaluate(() => { const t = document.querySelector("#toast"); if (t) { t.classList.remove("visible"); t.hidden = true; } });
  }
  await p.click(`.tabs [data-tab="${tabAntesCentro}"]`).catch(() => {}); await p.waitForTimeout(200); // las pruebas siguientes cuentan con la pestaña que había
  await p.click('#barra-inferior [data-ir="datos"]'); await p.waitForTimeout(700);
  check("la barra inferior lleva a la sección y la marca activa", await p.$eval('#barra-inferior [data-ir="datos"]', (b) => b.classList.contains("activo")));
  const nAntes = (await p.$$("#lista-meds li")).length;
  await p.click("#btn-vaciar"); await p.waitForTimeout(200);
  check("vaciar la lista deja estado vacío con «Añadir mi primer medicamento»", (await p.$$("#lista-meds li")).length === 0 && await p.isVisible("#btn-primero") && !(await p.isVisible("#btn-vaciar")));
  await p.click("#toast button"); await p.waitForTimeout(300);
  check("deshacer recupera la lista completa", (await p.$$("#lista-meds li")).length === nAntes);
  await p.click("#btn-como"); await p.waitForTimeout(600);
  check("«¿Cómo funciona?» abre el recorrido guiado sobre el elemento real", !(await p.$eval("#tour", (e) => e.hidden)) && (await p.$$(".tour-foco")).length === 1 && (await p.textContent("#tour-paso")).includes("1"));
  await p.click("#tour-sig"); await p.waitForTimeout(400);
  check("el recorrido avanza y enfoca el buscador en el paso 2", await p.$eval("#buscar", (e) => e.classList.contains("tour-foco")));
  await p.keyboard.press("Escape"); await p.waitForTimeout(100);
  check("Escape cierra el recorrido", await p.$eval("#tour", (e) => e.hidden) && (await p.$$(".tour-foco")).length === 0);
  await p.click('[data-tab="fuerza"]'); await p.waitForTimeout(200);
  check("botón «Escuchar este apartado» en cada pestaña", await p.isVisible("#contenido-tab [data-escuchar-tab]"));
  await p.focus('[data-tab="fuerza"]'); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(200);
  check("pestañas con flechas del teclado", (await p.evaluate(() => document.activeElement?.dataset.tab)) === "equilibrio" && (await p.getAttribute('[data-tab="equilibrio"]', "aria-selected")) === "true");
  await p.click('[data-tab="general"]');
  const arbol = await p.locator("body").ariaSnapshot();
  check("árbol de accesibilidad: navegación, pasos, pestañas y ayudas con nombre", /navigation "Secciones"/.test(arbol) && /navigation "Pasos"/.test(arbol) && /tab "Fuerza/.test(arbol) && /button "Ayuda: edad"/.test(arbol) && /button "Ayuda: qué significan los niveles"/.test(arbol));
  await p.goto(`http://localhost:${PORT}/guia.html`, { waitUntil: "networkidle" }); await p.waitForTimeout(300);
  check("guía rápida con seis pasos, capturas y preguntas frecuentes", (await p.$$(".paso-guia")).length === 6 && (await p.$$eval(".paso-guia img", (is) => Promise.all(is.map((i) => { i.loading = "eager"; return i.decode().then(() => i.naturalWidth > 0, () => false); })).then((r) => r.every(Boolean)))) && (await p.$$(".faq details")).length >= 5);
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" }); await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });

  console.log("Beta 2: feedback con contexto, copia cifrada y sincronización por enlace");
  await p.evaluate(() => { window.__u = []; window.open = (u) => { window.__u.push(u); return null; }; });
  await p.click("#btn-sugerencia"); await p.waitForTimeout(200);
  check("hoja de feedback con tipos, texto y datos técnicos", await p.isVisible("#feedback") && (await p.$$("#fb-tipos input")).length === 6 && /app: v0\.|pantalla:/.test(await p.textContent("#fb-contexto")));
  await p.check('#fb-tipos input[value="idea"]'); await p.fill("#fb-texto", "Prueba de sugerencia desde la interfaz"); await p.click("#feedback-form button[type=submit]"); await p.waitForTimeout(200);
  { const u = decodeURIComponent((await p.evaluate(() => window.__u[0])) || "").replace(/\+/g, " "); check("el formulario se abre con texto, tipo, pantalla y pasos prerrellenados", u.includes("tally.so") && u.includes("texto=Prueba de sugerencia") && u.includes("tipo=Una idea") && u.includes("pantalla=modo") && u.includes("pasos=")); }
  await p.click("#btn-perfiles"); await p.waitForTimeout(100);
  check("bloque de copia de seguridad con tres acciones", await p.isVisible("#btn-copia-crear") && await p.isVisible("#btn-copia-restaurar") && await p.isVisible("#btn-sync"));
  await p.click("#btn-copia-crear"); await p.waitForSelector("#copia[open]", { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150); await p.fill("#copia-pass", "corta"); await p.fill("#copia-pass2", "corta"); await p.click("#copia-ok"); await p.waitForTimeout(100);
  check("contraseña corta rechazada", (await p.textContent("#copia-error")).length > 0 && await p.isVisible("#copia"));
  await p.fill("#copia-pass", "contraseña-segura-1"); await p.fill("#copia-pass2", "contraseña-segura-1");
  const [dlCopia] = await Promise.all([p.waitForEvent("download"), p.click("#copia-ok")]);
  check("copia cifrada descargada como .pauta", dlCopia.suggestedFilename().endsWith(".pauta"));
  const rutaCopia = await dlCopia.path();
  { const txt = (await import("node:fs")).readFileSync(rutaCopia, "utf8"); const j = JSON.parse(txt); check("el archivo está cifrado (sin texto en claro) y declara AES-GCM/PBKDF2", j.formato === "copia-cifrada" && j.cifrado === "AES-GCM-256" && !txt.includes("bisoprolol") && !txt.includes("medex.estado")); }
  const antes = await p.evaluate(() => localStorage.getItem("medex.estado"));
  await p.evaluate(() => { localStorage.setItem("medex.diario", "[]"); });
  await p.evaluate(() => { window.confirm = () => true; }); // fusionar listas y diario, sustituir el resto
  await p.setInputFiles("#copia-input", rutaCopia); await p.waitForTimeout(200); await p.fill("#copia-pass", "mala-contraseña"); await p.click("#copia-ok"); await p.waitForTimeout(600);
  check("contraseña incorrecta: aviso y nada restaurado", (await p.evaluate(() => localStorage.getItem("medex.diario"))) === "[]");
  await p.setInputFiles("#copia-input", rutaCopia); await p.waitForTimeout(200); await p.fill("#copia-pass", "contraseña-segura-1"); await p.click("#copia-ok");
  await p.waitForFunction(() => JSON.parse(localStorage.getItem("medex.diario") || "[]").length > 0, null, { timeout: 8000 }); await p.waitForTimeout(1200);
  await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
  check("copia restaurada con la contraseña correcta: diario y estado recuperados", (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.diario")).length)) > 0 && (await p.evaluate(() => localStorage.getItem("medex.estado"))) === antes);
  await p.click("#btn-perfiles"); await p.waitForTimeout(100); await p.click("#btn-sync"); await p.waitForSelector("#sync[open]", { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(600);
  const urlSync = await p.getAttribute("#sync", "data-url");
  check("enlace de sincronización #sync= comprimido (y QR si cabe)", /#sync=[rz]\./.test(urlSync) && (await p.isVisible("#sync-cuerpo svg") || (await p.textContent("#sync-nota")).length > 0));
  await p.click("#sync-cerrar");
  const sincCtx = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "es-ES" }); const ps = await sincCtx.newPage(); ps.on("dialog", (d) => d.accept());
  await ps.goto(urlSync, { waitUntil: "networkidle" }); await ps.waitForTimeout(1500); await ps.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
  check("al abrir el enlace en otro dispositivo se copian la lista y el diario", (await ps.$$("#lista-meds li")).length === 6 && (await ps.evaluate(() => JSON.parse(localStorage.getItem("medex.diario") || "[]").length)) > 0 && !ps.url().includes("#sync="));
  await sincCtx.close();

  console.log("Modo profesional y textos");
  await p.$eval('.modo [data-modo=\"profesional\"]', (b) => b.click()); await p.waitForTimeout(150);
  check("acento del modo profesional", (await p.$eval("body", (e) => getComputedStyle(e).getPropertyValue("--accent").trim())) !== "#6b35c4");
  await p.selectOption("#pro-nyha", "3");
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  await p.click("#btn-historia"); await p.waitForTimeout(200);
  const historia = await p.evaluate(() => navigator.clipboard.readText());
  check("texto para la historia clínica", historia.startsWith("RECOMENDACIÓN DE EJERCICIO") && historia.includes("NYHA"));
  check("la historia incluye el registro del paciente con constantes", historia.includes("Registro del paciente") && historia.includes("glucosa antes 140"));
  check("la historia incluye el cribado ACSM y la versión", historia.includes("Cribado ACSM") && /v\d+\.\d+/.test(historia));
  check("la historia incluye la valoración funcional (SPPB) y la zona de intensidad", historia.includes("SPPB 12/12") && historia.includes("Zona de intensidad"));
  await p.click("#bloque-prescriptor summary"); await p.fill("#presc-nombre", "Dra. Prueba"); await p.fill("#presc-centro", "Centro de pruebas"); await p.$eval("#presc-centro", (e) => e.dispatchEvent(new Event("change"))); await p.$eval("#presc-nombre", (e) => e.dispatchEvent(new Event("change")));
  await p.click("#btn-prescrito"); await p.waitForTimeout(200);
  check("prescriptor guardado y prescripción marcada", (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.prescriptor")).nombre)) === "Dra. Prueba" && (await p.textContent("#presc-estado")).includes("reevaluar"));
  await p.click("#btn-historia"); await p.waitForTimeout(200);
  check("la historia cita al prescriptor y la fecha de reevaluación", (await p.evaluate(() => navigator.clipboard.readText())).includes("Dra. Prueba"));
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("medex.estado")); s.prescrito.fecha = Date.now() - 50 * 864e5; localStorage.setItem("medex.estado", JSON.stringify(s)); });
  await p.reload({ waitUntil: "networkidle" }); await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
  check("aviso de reevaluación cuando vence el plazo", await p.isVisible("#aviso-reeval"));
  await p.click("#btn-evolucion-aviso"); await p.waitForSelector("#evolucion[open]", { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300); // la ventana vive en js/pro.js (bajo demanda)
  check("informe de evolución: diálogo con adherencia, sesiones, minutos/semana y comparativa", await p.isVisible("#evolucion") && (await p.$$("#evolucion .evo-tiles .tile")).length === 4 && (await p.textContent("#evolucion .evo-tabla")).includes("SPPB"));
  await p.click("#evo-copiar"); await p.waitForTimeout(200);
  check("texto de evolución copiado para la historia", (await p.evaluate(() => navigator.clipboard.readText())).startsWith("EVOLUCIÓN DEL PLAN"));
  await p.click("#evo-renovar"); await p.waitForTimeout(300);
  check("renovar la prescripción: nueva fecha, foto base y la anterior en el historial", await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("medex.estado")); return Date.now() - s.prescrito.fecha < 10000 && !!s.prescrito.base && s.historialPresc.length === 1; }) && !(await p.isVisible("#aviso-reeval")));
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("medex.estado")); s.prescrito.fecha = Date.now() - 50 * 864e5; localStorage.setItem("medex.estado", JSON.stringify(s)); });
  await p.reload({ waitUntil: "networkidle" }); await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
  await p.click("#btn-reeval-ok"); await p.waitForTimeout(100);
  check("reevaluado → aviso oculto", !(await p.isVisible("#aviso-reeval")));
  await p.click("#btn-perfiles"); await p.waitForTimeout(100);
  const [dlCaso] = await Promise.all([p.waitForEvent("download"), p.click("#btn-caso-exportar")]);
  check("caso exportado como JSON", dlCaso.suggestedFilename().startsWith("caso-") && dlCaso.suggestedFilename().endsWith(".json"));
  const rutaCaso = await dlCaso.path();
  const [dlCsv] = await Promise.all([p.waitForEvent("download"), p.click("#btn-lista-csv")]);
  check("lista exportada en CSV", dlCsv.suggestedFilename().endsWith(".csv"));
  await p.evaluate(() => { window.prompt = () => "Caso de prueba UI"; });
  const [dlPrueba] = await Promise.all([p.waitForEvent("download"), p.click("#btn-caso-prueba")]);
  check("caso de prueba generado", dlPrueba.suggestedFilename().startsWith("caso-prueba-"));
  await p.click("#lista-meds li:nth-child(1) .quitar"); await p.waitForTimeout(400);
  await p.setInputFiles("#caso-input", rutaCaso); await p.waitForTimeout(500);
  check("caso importado: la lista vuelve y se muestran los cambios", (await p.$$("#lista-meds li")).length === 6 && await p.isVisible("#cambios"));
  await p.click('#cambios [data-a="cerrar"]'); await p.click("#btn-perfiles");
  await p.evaluate(() => { window.__u = []; window.open = (u) => { window.__u.push(u); return null; }; navigator.share = undefined; });
  await p.click("#btn-whatsapp");
  check("texto de WhatsApp", decodeURIComponent((await p.evaluate(() => window.__u[0])) || "").includes("Lo esencial"));
  await p.click("#menu-mas summary"); await p.click(".menu-lista .btn-sugerencia"); await p.waitForTimeout(150);
  check("«Sugerencias» del menú abre la hoja de feedback con el contexto", await p.isVisible("#feedback") && (await p.textContent("#fb-contexto")).includes("lista:"));
  await p.click("#feedback-cerrar");

  console.log("Beta 3: consulta, plantillas, FHIR, texto accesible, avisos, fuentes");
  check("barra de consulta visible en modo profesional", await p.isVisible("#consulta") && (await p.textContent("#consulta-estado")).length > 0);
  await p.evaluate(() => { window.prompt = () => "PAC-01"; });
  await p.click("#btn-consulta-guardar"); await p.waitForTimeout(200);
  check("guardar paciente crea el perfil y lo selecciona", (await p.$$eval("#consulta-paciente option", (os) => os.map((o) => o.textContent))).some((x) => x.startsWith("PAC-01")) && (await p.$eval("#consulta-paciente", (s) => s.value)) !== "");
  const nMedsAntes = (await p.$$("#lista-meds li")).length;
  await p.click("#btn-consulta-siguiente"); await p.waitForTimeout(300);
  check("siguiente paciente vacía la lista y los datos", (await p.$$("#lista-meds li")).length === 0 && (await p.$eval("#edad", (e) => e.value)) === "" && (await p.$eval("#consulta-paciente", (s) => s.value)) === "");
  await p.selectOption("#consulta-paciente", { index: 1 }); await p.waitForTimeout(400);
  await p.click("#btn-consulta-stats"); await p.waitForTimeout(300);
  check("estadísticas de la consulta: tiles, listas y acciones con los pacientes guardados", await p.isVisible("#estadisticas") && Number((await p.textContent("#estadisticas .evo-tiles .tile:first-child .num")).trim()) >= 1 && (await p.$$("#estadisticas .stats-lista")).length >= 3);
  const [dlCsvCons] = await Promise.all([p.waitForEvent("download"), p.click("#stats-csv")]);
  const csvCons = (await import("node:fs")).readFileSync(await dlCsvCons.path(), "utf8");
  check("CSV anonimizado de la consulta con cabecera y una fila", dlCsvCons.suggestedFilename().startsWith("consulta-") && csvCons.includes("n_farmacos") && csvCons.trim().split(/\r?\n/).length >= 2 && csvCons.includes("PAC-01"));
  await p.click("#stats-resumen"); await p.waitForTimeout(200);
  check("resumen de la consulta copiado", (await p.evaluate(() => navigator.clipboard.readText())).startsWith("PAUTA ACTIVA · RESUMEN DE LA CONSULTA"));
  await p.click("#estadisticas-cerrar");
  check("cargar el paciente guardado restaura la lista y la edad", (await p.$$("#lista-meds li")).length === nMedsAntes && (await p.$eval("#edad", (e) => e.value)) === "78");
  await p.click('#cambios [data-a="cerrar"]').catch(() => {});
  // Panel de caídas (segunda tanda, 14): en modo profesional hay botón junto a los datos del paciente
  await p.$eval("#btn-frid", (b) => b.scrollIntoView({ block: "center" })); await p.click("#btn-frid"); await p.waitForSelector("#frid[open] #fr-cifras", { timeout: 6000 }).catch(() => {});
  check("modo profesional: el botón «Caídas y carga anticolinérgica» de los datos del paciente abre el panel", (await p.isVisible("#frid[open] #fr-cifras")) && (await p.textContent("#fr-cab-t")) === "Caídas y carga anticolinérgica" && (await p.textContent("#btn-frid")) === "Caídas y carga anticolinérgica");
  await p.click("#fr-cerrar"); await p.waitForTimeout(150);
  await p.click("#consulta [data-conversa]"); await p.waitForSelector("#conversa[open] .cv-paso", { timeout: 5000 }).catch(() => {});
  check("guía de conversación: tres modalidades; en 1 minuto, tres pasos con su caso (beneficio y cuidado por su medicación)", (await p.$$("#conversa .cv-tab")).length === 3 && (await p.$$("#conversa .cv-paso")).length === 3 && (await p.$$("#conversa .cv-caso")).length >= 2);
  await p.click('#conversa [data-cv-tab="cinco"]'); await p.fill('#conversa input[name="cv-conf"]', "2"); await p.click('#conversa input[name="cv-bar"][value="caidas"]'); await p.waitForTimeout(150);
  check("5 minutos: las cinco Aes en orden, la confianza baja cambia la pista y la barrera marcada trae su respuesta", (await p.$$eval("#conversa .cv-a", (xs) => xs.map((x) => x.textContent).join())) === "Averiguar,Aconsejar,Acordar,Ayudar,Asegurar" && /Confianza baja/.test(await p.textContent("#conversa [data-cv-pista]")) && (await p.$$("#conversa [data-cv-resp] li")).length === 1);
  await p.click("#conversa [data-cv-nota]"); await p.waitForTimeout(200);
  { const nt = await p.evaluate(() => navigator.clipboard.readText()); check("nota para la historia copiada: 5 Aes, confianza, barrera y seguimiento", /5 Aes/.test(nt) && /confianza 2\/10/.test(nt) && /miedo caerme/.test(nt) && /Seguimiento: en 4 semanas/.test(nt)); }
  await p.evaluate(() => { window.__imp = 0; window.print = () => { window.__imp++; }; });
  await p.click("#conversa [data-cv-imprimir]"); await p.waitForTimeout(300);
  check("hoja para el paciente: se imprime con su objetivo, su semana, las señales de alarma y la próxima revisión", (await p.evaluate(() => window.__imp)) === 1 && (await p.$$("#hoja-conversa tbody tr")).length === 3 && (await p.$$("#hoja-conversa .hc-alarma li")).length === 6 && /Próxima revisión/.test(await p.textContent("#hoja-conversa")) && await p.evaluate(() => document.body.classList.contains("imprimir-conversa")));
  await p.evaluate(() => window.dispatchEvent(new Event("afterprint"))); await p.click("#cv-cerrar"); await p.waitForTimeout(150);
  await p.selectOption("#plantilla", "ic"); await p.click("#btn-plantilla"); await p.waitForTimeout(300);
  check("plantilla «insuficiencia cardíaca» marca la situación, 4 días de plan y reevaluación a 6 semanas", await p.isChecked("#cond-insuficiencia_cardiaca") && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.estado")).plan.dias.length)) === 4 && (await p.$eval("#presc-revision", (e) => e.value)) === "6");
  const [dlFhir] = await Promise.all([p.waitForEvent("download"), p.click("#btn-fhir")]);
  const fhir = JSON.parse((await import("node:fs")).readFileSync(await dlFhir.path(), "utf8"));
  const tipos = fhir.entry.map((e) => e.resource.resourceType);
  check("exportación FHIR: Bundle con Patient, MedicationStatement por fármaco conocido, Observation y CarePlan", fhir.resourceType === "Bundle" && tipos.includes("Patient") && tipos.filter((x) => x === "MedicationStatement").length >= 4 && tipos.includes("Observation") && tipos.includes("CarePlan") && tipos.includes("Practitioner"));
  check("FHIR: los MedicationStatement llevan código ATC y el CarePlan tres actividades", fhir.entry.filter((e) => e.resource.resourceType === "MedicationStatement").every((e) => e.resource.medicationCodeableConcept.coding?.[0]?.system?.includes("atc")) && fhir.entry.find((e) => e.resource.resourceType === "CarePlan").resource.activity.length === 3);
  const [dlTxt] = await Promise.all([p.waitForEvent("download"), p.click("#btn-txt")]);
  const txt = (await import("node:fs")).readFileSync(await dlTxt.path(), "utf8");
  check("versión en texto plano del informe (lector de pantalla): esencial + historia clínica", dlTxt.suggestedFilename().endsWith(".txt") && txt.includes("RECOMENDACIÓN DE EJERCICIO") && txt.includes("Dra. Prueba"));
  await p.click('[data-tab="interacciones"]'); await p.waitForTimeout(300);
  check("cada interacción curada muestra su fuente", (await p.$$eval("article.ddi footer", (fs) => fs.filter((f) => f.textContent.includes("Revisión clínica propia")).every((f) => f.textContent.includes("FT AEMPS")) && fs.some((f) => f.textContent.includes("FT AEMPS")))));
  await p.click('[data-tab="cuando"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__notif = []; window.Notification = class { static permission = "granted"; static requestPermission() { return Promise.resolve("granted"); } constructor(t, o) { window.__notif.push({ t, o }); } }; });
  if (await p.$("#aviso-on")) {
    await p.check("#aviso-on"); await p.waitForTimeout(200);
    check("aviso local activado y guardado", (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.aviso")).on)) === true);
    await p.fill("#aviso-hora", "07:30"); await p.$eval("#aviso-hora", (e) => e.dispatchEvent(new Event("change"))); await p.waitForTimeout(100);
    check("hora del aviso guardada", (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.aviso")).hora)) === "07:30");
    await p.uncheck("#aviso-on"); await p.waitForTimeout(100);
  } else check("bloque de avisos (requiere Notification en el navegador)", true);
  await p.selectOption("#idioma", "eu"); await p.waitForTimeout(200);
  check("interfaz en euskera (plantillas y consulta traducidas)", (await p.textContent('[data-tab="cuando"]')).includes("Noiz") && (await p.textContent("#plantilla option:nth-child(2)")).length > 3 && !(await p.textContent("#plantilla option:nth-child(2)")).includes("Insuficiencia"));
  await p.selectOption("#idioma", "es"); await p.waitForTimeout(200);
  await p.$eval('.modo [data-modo=\"paciente\"]', (b) => b.click()); await p.waitForTimeout(150);
  check("barra de consulta oculta en modo paciente", !(await p.isVisible("#consulta")));
  await p.$eval('.modo [data-modo=\"profesional\"]', (b) => b.click()); await p.waitForTimeout(150);

  console.log("Enlace de solo lectura y reevaluación al calendario (v1.0)");
  await p.click("#btn-ver-enlace"); await p.waitForTimeout(200);
  const urlVer = await p.evaluate(() => navigator.clipboard.readText());
  check("enlace de solo lectura generado (#ver=)", urlVer.includes("#ver="));
  const nMedsPropios = (await p.$$("#lista-meds li")).length;
  const verCtx = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "es-ES" }); const pv = await verCtx.newPage();
  await pv.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" }); await pv.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 }); await pv.click("#guia-cerrar").catch(() => {});
  await pv.goto(urlVer.replace(/^https?:\/\/[^/]+/, `http://localhost:${PORT}`), { waitUntil: "networkidle" }); await pv.reload({ waitUntil: "networkidle" }).catch(() => {});
  await pv.goto(urlVer.replace(/^https?:\/\/[^/]+/, `http://localhost:${PORT}`)); await pv.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 }); await pv.waitForTimeout(400);
  check("en otro dispositivo, #ver= muestra la lista en solo lectura: banner, sin acciones de edición y sin guardar", await pv.isVisible("#aviso-ver") && (await pv.$$("#lista-meds li")).length === nMedsPropios && !(await pv.isVisible("#lista-meds li .quitar")) && (await pv.$eval("#edad", (e) => e.disabled)) && (await pv.evaluate(() => localStorage.getItem("medex.estado"))) === null);
  await pv.click("#btn-ver-copia"); await pv.waitForTimeout(200);
  check("«Hacer una copia» convierte la vista en lista propia editable", !(await pv.isVisible("#aviso-ver")) && (await pv.evaluate(() => JSON.parse(localStorage.getItem("medex.estado")).meds.length)) === nMedsPropios && !(await pv.$eval("#edad", (e) => e.disabled)));
  await verCtx.close();
  await p.$eval("#bloque-prescriptor", (d) => { d.open = true; }); await p.click("#btn-prescrito"); await p.waitForTimeout(200);
  const [dlIcs] = await Promise.all([p.waitForEvent("download"), p.click("#btn-reeval-ics")]);
  const icsTxt = (await import("node:fs")).readFileSync(await dlIcs.path(), "utf8");
  check("evento de reevaluación en .ics (todo el día, con alarma)", dlIcs.suggestedFilename().endsWith(".ics") && icsTxt.includes("DTSTART;VALUE=DATE:") && icsTxt.includes("Reevaluación del plan"));

  console.log("Aviso de cambios en la base (v1.0)");
  await p.evaluate(() => { const h = JSON.parse(localStorage.getItem("medex.huella")); h.kb = "2000.01.01"; h.items = h.items.slice(1).concat(["general|bisoprolol|info|Regla antigua que ya no existe."]); h.items[0] = h.items[0].replace(/\|[^|]*$/, "|Texto antiguo de prueba."); localStorage.setItem("medex.huella", JSON.stringify(h)); });
  await p.reload({ waitUntil: "networkidle" }); await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
  check("al cambiar la versión de la base aparece el aviso con el número de cambios", await p.isVisible("#aviso-kb") && /\d+ cambio/.test(await p.textContent("#aviso-kb")));
  await p.click("#btn-kb-ver"); await p.waitForTimeout(200);
  check("diálogo de cambios: nuevos, eliminados y modificados", await p.isVisible("#kbcambios") && (await p.$$("#kbcambios .lista-cambios")).length >= 2 && (await p.textContent("#kbcambios")).includes("Regla antigua"));
  await p.click("#kbcambios-cerrar"); await p.click("#btn-kb-ok"); await p.waitForTimeout(100);
  check("«Entendido» retira el aviso y la huella queda en la versión actual", !(await p.isVisible("#aviso-kb")) && (await p.evaluate(() => JSON.parse(localStorage.getItem("medex.huella")).kb !== "2000.01.01")));

  console.log("Persistencia e idiomas");
  await p.reload({ waitUntil: "networkidle" }); await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
  check("lista restaurada tras recargar", (await p.$$("#lista-meds li")).length === 6);
  check("cabecera compacta en la segunda visita", await p.$eval("html", (e) => e.classList.contains("retorno")));
  const listaEn = (l) => p.waitForFunction((l) => document.documentElement.lang === l && document.querySelector("#kb-version").textContent.includes("v"), l, { timeout: 15000 }).catch(() => {});
  await Promise.all([p.waitForEvent("load", { timeout: 15000 }).catch(() => {}), p.selectOption("#idioma", "en")]); await listaEn("en"); // el diccionario inglés se descarga al elegirlo y la página se recarga con el contenido clínico en inglés
  check("interfaz en inglés (diccionario descargado al elegirlo) y, tras recargarse sola, la lista sigue ahí con el contenido en inglés", (await p.textContent('[data-tab="cuando"]')).includes("When") && (await p.$$("#lista-meds li")).length === 6 && /translation has not been clinically reviewed/.test(await p.textContent("#aviso")));
  await Promise.all([p.waitForEvent("load", { timeout: 15000 }).catch(() => {}), p.selectOption("#idioma", "es")]); await listaEn("es");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#btn-calendario")]);
  check("plan .ics descargable", dl.suggestedFilename().endsWith(".ics"));

  console.log("Accesibilidad básica");
  check("todas las imágenes con alt", await p.$$eval("img", (es) => es.every((i) => i.hasAttribute("alt"))));
  check("botones con nombre accesible", await p.$$eval("button", (es) => es.every((b) => (b.textContent.trim() || b.getAttribute("aria-label") || b.title))));
  check("inputs con etiqueta", await p.$$eval("input:not([type=hidden]):not([type=file]):not([type=radio]):not([type=checkbox])", (es) => es.every((i) => i.labels?.length || i.getAttribute("aria-label") || i.id === "pegar")));
  await p.goto(`http://localhost:${PORT}/acerca.html`, { waitUntil: "networkidle" }); await p.waitForTimeout(400);
  check("acerca.html muestra el estado de la base", (await p.textContent("#estado-kb")).includes("Reglas"));
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: "networkidle" }); await p.waitForFunction(() => document.querySelector("#kb-version").textContent.includes("v"), null, { timeout: 15000 });
  await ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event("offline"))); await p.waitForTimeout(100);
  check("indicador de sin conexión", await p.isVisible("#conexion"));
  await ctx.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(100);
  check("indicador desaparece al volver la conexión", !(await p.isVisible("#conexion")));
  await p.goto(`http://localhost:${PORT}/legal.html`, { waitUntil: "networkidle" }); await p.waitForTimeout(300);
  check("legal.html con las cinco secciones y la versión", (await p.$$("#regulatorio, #aviso, #privacidad, #accesibilidad, #metodologia")).length === 5 && /^v\d+\.\d+/.test(await p.textContent("#app-version")));
  await p.goto(`http://localhost:${PORT}/acerca.html`, { waitUntil: "networkidle" }); await p.waitForFunction(() => /casos clínicos/.test(document.querySelector("#validacion-txt").textContent), null, { timeout: 15000 });
  check("acerca.html ejecuta los casos de validación", (await p.$$("#validacion-lista li")).length >= 10 && !(await p.textContent("#validacion-lista")).includes("✘"));

} catch (e) {
  fallos++; console.log("  ✘ excepción en las pruebas:", e.message);
}
for (const buf of await paralelos) for (const l of buf) console.log(l);
check("sin errores de JavaScript en la página", errores.length === 0, errores.join(" | ").slice(0, 300));
await navegador.close();
await servidor.cierra();
console.log(`\n${total - fallos}/${total} pruebas de interfaz correctas`);
process.exit(fallos ? 1 : 0);
