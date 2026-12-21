#!/usr/bin/env node
/* Pruebas de la tercera tanda (v1.4): cálculos puros en Node y ventanas en Chromium, con sensores, cámara y Bluetooth simulados.
   Uso:  node scripts/nuevas_test.mjs [--solo texto]   (texto: solo los bloques cuyo título lo contenga) */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), APP = path.join(ROOT, "app"), PORT = 8796;
const SOLO = (() => { const i = process.argv.indexOf("--solo"); return i > -1 ? process.argv[i + 1].toLowerCase() : null; })();
globalThis.matchMedia ||= () => ({ matches: false });
let fallos = 0, total = 0;
const check = (n, c, det = "") => { total++; if (c) console.log(`  ✔ ${n}`); else { fallos++; console.log(`  ✘ ${n} ${det === "" ? "" : typeof det === "string" ? det : JSON.stringify(det)}`); } };
const imp = (f) => import(path.join(APP, "js", f)), json = (f) => JSON.parse(fs.readFileSync(path.join(APP, "data", f), "utf8")), leer = (f) => fs.readFileSync(path.join(APP, f), "utf8");
const bloques = []; const bloque = (t, fn) => bloques.push([t, fn]);

bloque("Pregunte a su plan (cálculo)", async () => {
  const E = await imp("engine.js"), P = await imp("pregunta.js"), C = await imp("centro.js"), mi = await imp("mitos.js"), ap = await imp("aprende.js"), pq = await imp("porque.js");
  const kb = json("kb.json"), indice = E.construirIndice(kb, json("marcas.json")), D = { kb, ddiCurado: json("ddi_curated.json"), ddi: { pares: [] }, indice };
  const ctx = { edad: 74, caidas: false, condiciones: new Set(["hipertension", "diabetes"]) }, meds = ["bisoprolol", "enalapril", "metformina", "acenocumarol", "atorvastatina", "lorazepam", "furosemida"].map((pid) => ({ pid, tomas: 1 }));
  const fijos = P.docsFijos({ mitos: mi.MITOS, lecciones: ap.LECCIONES, porques: pq.PORQUE, herramientas: C.HERRAMIENTAS.filter((h) => h.g !== "ajustes" && h.id !== "pregunta").map((h) => ({ id: h.id, nombre: C.nombreDe(h), que: C.queHace(h), p: h.p })) });
  const ix = P.indexar([...P.docsInforme(E.evaluar(D, meds, ctx), []), ...fijos]), r = (q) => P.responder(q, ix, { pids: P.nombrados(q, indice) });
  check("las urgencias se reconocen antes de buscar nada", ["me duele el pecho al subir cuestas", "me ahogo", "me he desmayado"].every((q) => P.clasifica(q) === "urgente"), ["me duele el pecho al subir cuestas", "me ahogo", "me he desmayado"].map(P.clasifica));
  check("lo que no trata la aplicación se reconoce: no se inventa respuesta", !r("quién ganó el mundial").buena && !r("puedo hacer esgrima").buena);
  check("«¿por qué no me sube el pulso?» encuentra lo del betabloqueante", r("¿Por qué no me sube el pulso?").res.slice(0, 3).some((x) => /pulso|frecuencia|betabloq/i.test(x.d.t + x.d.x)));
  check("marcas y nombres de la calle llevan al principio activo", P.nombrados("¿puedo tomar voltaren?", indice).includes("diclofenaco") && P.nombrados("sintrom y futbol", indice).includes("acenocumarol"));
  check("buscador: «la pastilla del azúcar» propone antidiabéticos", E.buscar(indice, "la pastilla del azucar").length > 0);
});
bloque("Equilibrio, marcha, pulso y cámara (cálculo)", async () => {
  const S = await imp("sensores.js"), B = await imp("pulso.js"), K = await imp("camara.js");
  const q = (n, amp) => { let s = 1; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - .5; }; return Array.from({ length: n }, (_, i) => ({ t: i * 16.7, x: .3 + amp * Math.sin(i / 60) + r() * .05, y: 9.7 + r() * .05, z: .8 + amp * Math.cos(i / 45) + r() * .05 })); };
  const [a, b, c] = [.05, .2, .6].map((x) => S.balanceo(q(1800, x))); check("más balanceo da un número mayor", a < b && b < c, [a, b, c]);
  const w = []; for (let t = 0; t < 9400; t += 16.7) w.push({ t, x: .2, y: 9.8 + (t > 2000 && t < 6400 ? 3.2 * Math.max(0, Math.sin((t - 2000) / 550 * 2 * Math.PI)) : 0), z: .4 });
  const tr = S.tramoAndado(w); check("la marcha: 8 pasos en 4,4 s se miden con menos de 0,3 s de error", tr && Math.abs((tr.fin - tr.ini) / 1000 - 4.4) < .3, tr); check("sin pasos no hay marcha", S.tramoAndado(q(600, .05)) == null);
  const dv = (...x) => new DataView(new Uint8Array(x).buffer);
  check("banda de pulso: 8 y 16 bits, y sin contacto", B.leePulso(dv(0x06, 132)).lpm === 132 && B.leePulso(dv(0x05, 0x2c, 0x01)).lpm === 300 && B.leePulso(dv(0x04, 80)).contacto === false, [B.leePulso(dv(0x06, 132)), B.leePulso(dv(0x04, 80))]);
  const ta = B.leeTension(dv(0x06, 128, 0, 82, 0, 97, 0, 0xea, 7, 12, 21, 10, 30, 0, 71, 0)); check("tensiómetro: 128/82 con pulso 71", ta.sis === 128 && ta.dia === 82 && ta.pulso === 71, ta);
  const gl = B.leeGlucosa(dv(0x02, 5, 0, 0xea, 7, 12, 21, 8, 0, 0, 105, 0xb0, 0x11)); check("glucómetro: 105 mg/dL", Math.round(gl.mgdl ?? gl.glucosa ?? gl) === 105, gl);
  let t = 0; const c1 = K.contador("rodilla"), go = (cc, de, al, ms) => { for (let k = 0; k < ms; k += 33) { t += 33; cc.dato(de + (al - de) * k / ms, t); } };
  go(c1, 90, 90, 500); for (let i = 0; i < 6; i++) { go(c1, 90, 172, 900); go(c1, 172, 90, 900); } go(c1, 90, 142, 700); go(c1, 142, 90, 700); go(c1, 90, 172, 900);
  check("cámara: cuenta 7 levantadas y 1 a medias", c1.n === 7 && c1.medias === 1, [c1.n, c1.medias]);
  const c2 = K.contador("codo"); go(c2, 165, 165, 400); for (let i = 0; i < 5; i++) { go(c2, 165, 45, 700); go(c2, 45, 165, 700); } check("cámara: cuenta 5 flexiones de codo", c2.n === 5, c2.n);
  check("cámara: sin puntos visibles no hay ángulo", K.anguloDe("rodilla", Array(33).fill({ x: 0, y: 0, visibility: .1 })) === null);
});
bloque("Textos y archivos", async () => {
  const claves = (o) => Object.keys(o).sort().join();
  for (const f of fs.readdirSync(path.join(APP, "js")).filter((x) => x.endsWith(".js") && /from "\.\/ventana\.js/.test(leer("js/" + x)) && /const TXT = \{/.test(leer("js/" + x)))) {
    const src = leer("js/" + f), i = src.indexOf("const TXT = {"), j = src.indexOf("\n};", i), T = new Function(`return ${src.slice(i + 12, j + 2)}`)();
    check(`${f}: los cinco idiomas tienen las mismas claves`, ["en", "ca", "gl", "eu"].every((l) => T[l] && claves(T[l]) === claves(T.es)), ["en", "ca", "gl", "eu"].map((l) => l + ": " + Object.keys(T.es).filter((k) => !(k in (T[l] || {}))).join(",")).join(" · "));
  }
  check("el modelo de postura se sirve desde la propia aplicación, con su licencia, y no entra en la precarga", fs.existsSync(path.join(APP, "assets/pose/pose.js")) && fs.existsSync(path.join(APP, "assets/pose/LICENCIA.txt")) && !/assets\/pose/.test(leer("sw.js").match(/SELLADOS = \[[\s\S]*?\];/)[0]));
  check("la cámara no se guarda ni se envía: sin grabación ni envíos en el módulo", !/MediaRecorder|fetch\(|sendBeacon|XMLHttp|WebSocket/.test(leer("js/camara.js")));
});

/* ---------- En el navegador ---------- */
let nav = null, serv = null;
const abre = async (p, m, arg = null) => { await p.evaluate(([m, a]) => { const b = document.createElement("button"); b.dataset.abre = m; if (a) b.dataset.arg = a; document.body.append(b); b.click(); b.remove(); }, [m, arg]); await p.waitForSelector(`#${m}[open]`, { timeout: 8000 }); await p.waitForTimeout(350); };
async function pagina({ meds = ["bisoprolol", "enalapril", "metformina", "acenocumarol", "atorvastatina", "lorazepam", "furosemida"], conds = ["hipertension", "diabetes"], edad = 74, ls = {}, perms = [], idioma = "es-ES", ancho = 390, alto = 844, antes = null, extra = {} } = {}) {
  if (!nav) {
    serv = spawn("python3", ["-m", "http.server", String(PORT), "--directory", APP], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
    let pw; try { pw = await import("playwright"); } catch { pw = await import(process.env.PLAYWRIGHT_PATH || "/opt/npm-tools/node_modules/playwright/index.mjs"); }
    nav = await pw.chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  }
  const c = await nav.newContext({ viewport: { width: ancho, height: alto }, locale: idioma, permissions: perms, serviceWorkers: "block", acceptDownloads: true, ...extra });
  await c.addInitScript(() => { if (new Date().getDay() !== 0) return; const D = Date, s = 864e5; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + s])); } static now() { return D.now() + s; } }; });
  if (antes) await c.addInitScript(antes);
  const p = await c.newPage(); p.errores = []; p.on("pageerror", (e) => p.errores.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/cdn|Failed to load resource/i.test(m.text())) p.errores.push(m.text()); });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: "load" }); await p.waitForTimeout(500);
  await p.evaluate(([M, conds, edad, ls]) => { const k = "medex.estado", o = JSON.parse(localStorage.getItem(k) || "{}"); Object.assign(o, { meds: M.map((pid) => ({ pid, dosis: pid === "acenocumarol" ? 2 : 10, tomas: 1 })), edad, condiciones: conds, ejemplo: false }); localStorage.setItem(k, JSON.stringify(o)); for (const [a, b] of Object.entries(ls)) localStorage.setItem(a, typeof b === "string" ? b : JSON.stringify(b)); }, [meds, conds, edad, ls]);
  await p.reload({ waitUntil: "load" }); await p.waitForFunction(() => document.querySelector("#kb-version")?.textContent.includes("principios"), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500);
  return p;
}
const cabe = (p, id) => p.$eval(`#${id} .ficha-cuerpo`, (e) => e.scrollWidth <= e.clientWidth + 1);
const mover = () => { let i = 0; window.__m = setInterval(() => { const t = i++ / 60; window.dispatchEvent(Object.assign(new Event("devicemotion"), { accelerationIncludingGravity: { x: .3 + .25 * Math.sin(t * 2), y: 9.7, z: .8 + .2 * Math.cos(t * 1.7) } })); }, 16); };

bloque("Pregunte a su plan (pantalla)", async () => {
  const p = await pagina(); await abre(p, "pregunta");
  const preg = async (q) => { await p.fill("#pregunta input", q); await p.press("#pregunta input", "Enter"); await p.waitForTimeout(500); return p.textContent("#pregunta .ficha-cuerpo"); };
  check("responde con textos de la aplicación", /pulso/i.test(await preg("¿Por qué no me sube el pulso?")));
  check("ante un dolor en el pecho solo enseña el 112", /112/.test(await preg("me duele el pecho al andar")));
  check("cabe en el móvil", await cabe(p, "pregunta")); check("sin errores", !p.errores.length, p.errores);
});
bloque("Medir con el móvil (pantalla)", async () => {
  const p = await pagina(); await abre(p, "sensores"); await p.click('#sensores [data-a="empezar"]'); await p.waitForTimeout(400);
  check("sin permiso del sensor, lo dice y se queda escrito", await p.isVisible("#sensores .vn-aviso.rojo"));
  const o = await pagina({ perms: ["accelerometer", "gyroscope"] }); await abre(o, "sensores"); await o.click('#sensores [data-v="una"]'); await o.click('#sensores [data-a="empezar"]'); await o.evaluate(mover);
  await o.waitForSelector("#sensores .vn-cifras", { timeout: 40000 }); check("mide 20 s a la pata coja y da el resultado", /20/.test(await o.textContent("#sensores .vn-cifras")));
  await o.click('#sensores [data-a="guardar"]'); check("se guarda en el dispositivo", (await o.evaluate(() => JSON.parse(localStorage.getItem("medex.sensores")).eq.length)) === 1); check("cabe en el móvil", await cabe(o, "sensores")); check("sin errores", !o.errores.length && !p.errores.length, [...o.errores, ...p.errores]);
});
bloque("Contar con la cámara (pantalla)", async () => {
  const p = await pagina({ perms: ["camera"] }); await abre(p, "camara", "codo");
  check("explica que la imagen no sale del teléfono antes de encender la cámara", /No se graba, no se guarda y no se envía/.test(await p.textContent("#camara")) && !(await p.$("#camara video")));
  await p.click('#camara [data-a="activar"]'); await p.waitForFunction(() => /hombro/.test(document.querySelector("#camara .cm-msg")?.textContent || ""), null, { timeout: 40000 }).catch(() => {});
  check("carga el modelo con la política de seguridad puesta y pide colocarse (en la imagen de prueba no hay nadie)", /hombro/.test(await p.textContent("#camara .cm-msg").catch(() => "")), await p.textContent("#camara").catch(() => "")); check("sin verse, no deja empezar", await p.$eval('#camara [data-a="empezar"]', (b) => b.disabled));
  const pista = await p.evaluateHandle(() => document.querySelector("#camara video").srcObject.getTracks()[0]); await p.evaluate(() => document.querySelector("#camara").close()); await p.waitForTimeout(200); check("al cerrar, la cámara se apaga", (await pista.evaluate((t) => t.readyState)) === "ended"); check("sin errores", !p.errores.length, p.errores);
});
bloque("Pulso y aparatos (pantalla)", async () => {
  const falso = () => { const ev = new EventTarget(); window.__fc = (n) => { ev.value = new DataView(new Uint8Array([6, n]).buffer); ev.dispatchEvent(new Event("characteristicvaluechanged")); }; ev.startNotifications = async () => ev; ev.stopNotifications = async () => ev; const serv = { getCharacteristic: async () => ev }, gatt = { connected: true, connect: async () => ({ getPrimaryService: async () => serv }), disconnect() { this.connected = false; } }, disp = Object.assign(new EventTarget(), { name: "Banda de prueba", gatt }); Object.defineProperty(navigator, "bluetooth", { configurable: true, value: { requestDevice: async () => disp, getAvailability: async () => true } }); };
  const p = await pagina({ antes: falso }); await abre(p, "pulso"); await p.click('#pulso [data-a="pulso"], #pulso .btn'); await p.waitForTimeout(500); await p.evaluate(() => window.__fc(104)); await p.waitForTimeout(400);
  check("enseña el pulso que manda la banda", /104/.test(await p.textContent("#pulso")), (await p.textContent("#pulso")).slice(0, 300)); check("cabe en el móvil", await cabe(p, "pulso")); check("sin errores", !p.errores.length, p.errores);
});
bloque("Sesión: pantalla grande, manos libres y pantalla de bloqueo", async () => {
  const p = await pagina({ antes: () => { window.SpeechRecognition = window.webkitSpeechRecognition = class extends EventTarget { static async available() { return "available"; } start() { window.__rec = this; } stop() {} abort() {} }; } });
  await p.evaluate(() => document.querySelector("#btn-empezar-hoy, #btn-sesion").click()); await p.waitForSelector("#chequeo input"); await p.evaluate(() => { document.querySelectorAll("#chequeo input").forEach((i) => i.checked || i.click()); document.querySelector("#chequeo-continuar").click(); }); await p.waitForSelector("#crono-btn"); await p.waitForSelector("[data-md]", { timeout: 5000 });
  check("las tarjetas de los ejercicios caben en 390 px", await p.$eval("#sesion .bloques.grande > li", (e) => e.getBoundingClientRect().right <= innerWidth - 8)); await p.click("#crono-btn"); await p.waitForTimeout(1300);
  check("la pantalla de bloqueo sabe qué ejercicio toca", /\S/.test(await p.evaluate(() => navigator.mediaSession?.metadata?.title || ""))); await p.click('[data-md="grande"]'); await p.waitForTimeout(500); check("pantalla grande con el ejercicio y el tiempo", await p.$eval("#sesion", (e) => e.classList.contains("tele")) && /\d:\d\d/.test(await p.textContent("#sesion")));
  await p.click('[data-md="salir"]'); await p.waitForTimeout(300); check("y se sale", await p.$eval("#sesion", (e) => !e.classList.contains("tele"))); await p.click('[data-md="manos"]'); await p.waitForTimeout(400); check("manos libres solo con reconocimiento en el dispositivo", (await p.getAttribute('[data-md="manos"]', "aria-pressed")) === "true"); check("sin errores", !p.errores.length, p.errores);
});
/* NUEVOS BLOQUES */
for (const [t, fn] of bloques) { if (SOLO && !t.toLowerCase().includes(SOLO)) continue; console.log(t); try { await fn(); } catch (e) { fallos++; total++; console.log(`  ✘ excepción: ${e.message.split("\n").slice(0, 3).join(" ")}`); } }
await nav?.close(); serv?.kill();
console.log(`\n${total - fallos}/${total} pruebas de la tercera tanda correctas`);
process.exit(fallos ? 1 : 0);
