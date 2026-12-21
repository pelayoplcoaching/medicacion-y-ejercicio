#!/usr/bin/env node
/* Pruebas de la tercera tanda (v1.4): cálculos puros en Node y ventanas en Chromium, con sensores, cámara y Bluetooth simulados.
   Uso:  node scripts/nuevas_test.mjs [--solo texto]   (texto: solo los bloques cuyo título lo contenga) */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), APP = path.join(ROOT, "app"), PORT = Number(process.env.PUERTO) || 8796; // otro puerto para lanzarlas a mano mientras corre la batería completa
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
bloque("Pasar a otro móvil, copias y cuidador (cálculo)", async () => {
  const P = await imp("pasar.js"), C = await imp("cuidador.js"), S = await imp("segundo.js"), M = await imp("movil.js");
  const txt = "z." + Array.from({ length: 5000 }, (_, i) => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"[(i * 7919 + i % 13) % 64]).join(""), tr = P.trocear(txt), J = P.juntador(); let r = null;
  for (const x of [...tr.slice(3), ...tr.slice(0, 5)].sort(() => 0.5 - Math.random())) r = J.pon(x) || r; check(`${tr.length} códigos en desorden y repetidos se juntan sin perder nada`, tr.length >= 10 && J.pon(tr[0]).texto === txt);
  check("un código ajeno no estorba y uno de otra tanda empieza de nuevo", J.pon("https://ejemplo.es") === null && J.pon(P.trocear("otra cosa distinta")[0]).reinicio === true);
  const g = {}; new Function("self", leer("assets/qr/leer.js"))(g); const jsQR = g.jsQR || (await (async () => { const m = { exports: {} }; new Function("module", "exports", leer("assets/qr/leer.js"))(m, m.exports); return m.exports.default || m.exports; })());
  const qrcode = new Function(leer("assets/qr/escribir.js") + ";return qrcode;")();
  const lee1 = (s) => { const q = qrcode(0, "L"); q.addData(s, "Byte"); q.make(); const n = q.getModuleCount(), e = 5, W = (n + 8) * e, d = new Uint8ClampedArray(W * W * 4).fill(255); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) for (let a = 0; a < e; a++) for (let b = 0; b < e; b++) { const i = (((y + 4) * e + a) * W + (x + 4) * e + b) * 4; d[i] = d[i + 1] = d[i + 2] = 0; } return jsQR(d, W, W, { inversionAttempts: "dontInvert" })?.data; };
  check("cada código que se dibuja lo entiende el lector", tr.slice(0, 4).every((x) => lee1(x) === x));
  check("cuidador: la caída con anticoagulante manda a urgencias si hubo golpe en la cabeza; sin él, no", C.consejos({ caida: true }, { sangra: true }).some((x) => x.t === "r_caida_s") && !C.consejos({ caida: true }).some((x) => x.rojo) && C.consejos({ raro: true })[0].rojo && C.consejos({ caida: false }).length === 0);
  const res = C.resumen({ como: "mi madre", ses: 3, min: 95, sem: { mareo: true } }); check("el resumen para la familia no lleva medicamentos ni enfermedades", /mi madre/.test(res) && /3/.test(res) && /mareado/.test(res) && !/bisoprolol|diabetes/i.test(res), res);
  const d = S.datosRecordatorio({ aviso: { on: true, hora: "18:00" }, plan: { 0: "descanso", 1: "fuerza_eq", 2: "aerobico" }, hecho: false, hoy: "2026-12-21", textoDe: (t) => ({ t: "x", c: t }) }); check("lo que se deja para el aviso no lleva nada clínico: días, hora y texto", d.dias[0] === null && d.dias[1].c === "fuerza_eq" && Object.keys(d).sort().join() === "dias,hecho,hora,on", d);
  check("reconoce el iPhone, el iPad y Android", M.sistema("Mozilla (iPhone; CPU)", 5) === "ios" && M.sistema("Mozilla (Macintosh; Intel)", 5) === "ios" && M.sistema("Mozilla (Macintosh; Intel)", 0) === "orde" && M.sistema("Mozilla (Linux; Android 15)", 5) === "andr");
  const man = JSON.parse(leer("manifest.webmanifest")); check("manifiesto: atajos, compartir hacia la app y capturas para instalar", man.shortcuts?.length >= 4 && man.share_target?.action === "./compartir" && man.share_target.params.files[0].accept.includes("application/pdf") && (man.screenshots || []).every((x) => fs.existsSync(path.join(APP, x.src))), man.screenshots?.length);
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
const abre = async (p, m, arg = null) => { await p.evaluate(([m, a]) => { const b = document.createElement("button"); b.dataset.abre = m; if (a) b.dataset.arg = a; document.body.append(b); b.click(); b.remove(); }, [m, arg]); await p.waitForSelector(`#${m}[open]`, { timeout: 25000 }); await p.waitForTimeout(350); };
async function pagina({ meds = ["bisoprolol", "enalapril", "metformina", "acenocumarol", "atorvastatina", "lorazepam", "furosemida"], conds = ["hipertension", "diabetes"], edad = 74, ls = {}, perms = [], idioma = "es-ES", ancho = 390, alto = 844, antes = null, extra = {} } = {}) {
  if (!nav) {
    serv = spawn("python3", ["-m", "http.server", String(PORT), "--directory", APP], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
    let pw; try { pw = await import("playwright"); } catch { pw = await import(process.env.PLAYWRIGHT_PATH || "/opt/npm-tools/node_modules/playwright/index.mjs"); }
    nav = await pw.chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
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
bloque("En su móvil, pasar los datos y cuidador (pantalla)", async () => {
  const p = await pagina({ ls: { "medex.diario": [{ fecha: "2026-12-14", tipo: "aerobico", min: 30 }] } }); await abre(p, "movil");
  check("explica cómo instalar y tiene copia interna", (await p.$$("#mv-inst li")).length >= 2 && /Copia interna en este dispositivo/.test(await p.textContent("#mv-cop"))); check("cabe en el móvil", await cabe(p, "movil"));
  await p.fill("#mv-pass", "contrasena1"); await p.click("#mv-form button"); await p.waitForSelector('#movil [data-a="ahora"]'); const [dl] = await Promise.all([p.waitForEvent("download"), p.click('#movil [data-a="ahora"]')]); const f = fs.readFileSync(await dl.path(), "utf8");
  const paq = await p.evaluate(async (t) => { const v = [...document.querySelectorAll("link[rel=modulepreload]")][0].href.split("?")[1], O = await import(`./js/ocasional.js?${v}`); return O.descifrarCopia(t, "contrasena1"); }, f); check("la copia automática se abre con la contraseña y lleva todo", paq.app === "pauta-activa" && JSON.parse(paq.datos["medex.estado"]).meds.length === 7 && !f.includes("bisoprolol"));
  await p.evaluate(() => { document.querySelector("#movil").close(); }); await p.waitForTimeout(4200); await p.evaluate(() => { for (const k of Object.keys(localStorage)) localStorage.removeItem(k); });
  const quedo = await p.evaluate(async () => { const v = [...document.querySelectorAll("link[rel=modulepreload]")][0].href.split("?")[1], S = await import(`./js/segundo.js?${v}`), q = await S.perdido(); await S.recuperar(); return [q?.n, JSON.parse(localStorage.getItem("medex.estado") || "{}").meds?.length]; }); check("si el almacén se vacía, la copia interna devuelve los 7 medicamentos", quedo[0] === 7 && quedo[1] === 7, quedo);
  await p.reload({ waitUntil: "load" }); await p.waitForTimeout(700); await abre(p, "pasar"); await p.click('#pasar [data-a="ensenar"]'); await p.waitForSelector("#pasar .pz-qr svg"); check("enseña el código para el otro móvil", /1 de/.test(await p.textContent("#pasar .pz-ley")));
  const trozos = await p.evaluate(async () => { const v = [...document.querySelectorAll("link[rel=modulepreload]")][0].href.split("?")[1], P = await import(`./js/pasar.js?${v}`), O = await import(`./js/ocasional.js?${v}`); return P.trocear(await O.comprimir(JSON.stringify(O.empaquetarTodo())), 200); });
  const q = await pagina({ meds: [], conds: [], perms: ["camera"] }); await abre(q, "pasar"); await q.click('#pasar [data-a="leer"]'); await q.waitForFunction(() => window.__paPasar && window.jsQR, null, { timeout: 15000 }); q.on("dialog", (d) => d.accept()); const nav1 = q.waitForNavigation({ timeout: 8000 }).catch(() => {}); for (const x of trozos.reverse()) await q.evaluate((s) => window.__paPasar(s), x).catch(() => {}); await nav1; await q.waitForTimeout(600);
  check(`el otro móvil recibe los ${trozos.length} códigos y se queda con todo`, (await q.evaluate(() => JSON.parse(localStorage.getItem("medex.estado")).meds.length)) === 7);
  await abre(p, "cuidador"); await p.fill("#cd-como", "mi <b>madre</b>"); await p.press("#cd-como", "Enter"); await p.click('#cuidador [data-q="caida"][data-v="1"]'); await p.waitForTimeout(200); check("cuidador: avisa de urgencias por el Sintrom y lleva la marca de borrador", /urgencias aunque se encuentre bien/.test(await p.textContent("#cuidador")) && (await p.$$("#cuidador .vn-borr")).length === 2);
  await p.click('#cuidador [data-a="apuntar"]'); await p.waitForTimeout(300); check("se apunta en las preguntas para la consulta", /caído/.test(await p.evaluate(() => localStorage.getItem("medex.preguntas") || ""))); check("cabe en el móvil", await cabe(p, "cuidador")); await p.evaluate(() => document.querySelector("#cuidador").close()); check("banda en «Hoy» con el nombre escrito tal cual, sin interpretar etiquetas", /mi <b>madre<\/b>/.test(await p.textContent("#cui-banda b"))); check("sin errores", !p.errores.length && !q.errores.length, [...p.errores, ...q.errores]);
});
bloque("Con la aplicación cerrada (service worker)", async () => {
  const p = await pagina({ perms: ["notifications"], extra: { serviceWorkers: "allow" } });
  await p.evaluate(async () => { await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready; }); await p.reload({ waitUntil: "load" }); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  await p.evaluate(() => { const f = document.createElement("form"); f.method = "POST"; f.action = "./compartir"; f.enctype = "multipart/form-data"; f.innerHTML = '<input name="text"><input type="file" name="archivos">'; f.elements.text.value = "Bisoprolol 5 mg 1-0-0\nSintrom 4 mg"; const d = new DataTransfer(); d.items.add(new File(["Enalapril 20 mg"], "lista.txt", { type: "text/plain" })); f.elements.archivos.files = d.files; document.body.append(f); f.submit(); });
  await p.waitForSelector("#recibir[open]", { timeout: 15000 }); check("lo compartido desde otra app llega: el texto y el archivo", /Bisoprolol 5 mg/.test(await p.textContent("#recibir")) && /lista\.txt/.test(await p.textContent("#recibir")));
  await p.click('#recibir [data-a="leer"]'); await p.waitForTimeout(1500); check("y se lee con el lector de siempre", /Bisoprolol/.test(await p.textContent("#lista-meds")));
  // el Chromium de las pruebas se cae al poner el punto del icono desde un service worker (también con una página vacía): se sustituye y se comprueba que se pide
  const r = await p.context().serviceWorkers()[0].evaluate(async () => { let puntos = 0; Object.defineProperty(self.navigator, "setAppBadge", { configurable: true, value: async () => { puntos++; } }); const S = []; self.registration.showNotification = async (t, o) => { S.push([t, o.body]); }; const dia = new Date(2026, 11, 21, 19, 0), reg = { on: true, hora: "18:00", hecho: null, ultimo: null, dias: Array(7).fill({ t: "Hoy toca", c: "Fuerza, 39 min" }) }; const pon = (v) => idb("readwrite", (s) => s.put(v, "recordatorio")); const out = []; await pon(reg); out.push(await recordar(new Date(2026, 11, 21, 17, 0))); out.push(await recordar(dia)); out.push(await recordar(dia)); await pon({ ...reg, hecho: "2026-12-21" }); out.push(await recordar(dia)); await pon({ ...reg, on: false }); out.push(await recordar(dia)); return [out, S.length, puntos]; });
  check("el aviso sale una sola vez: ni antes de la hora, ni repetido, ni si ya entrenó, ni apagado", r[0].join() === "false,true,false,false,false" && r[1] === 1 && r[2] === 1, r); check("sin errores", !p.errores.length, p.errores);
});
bloque("En pocas palabras", async () => {
  const F = await imp("faciltxt.js"), kb = json("kb.json"), fila = (f) => leer("../data/facil/" + f).trim().split("\n").map((l) => l.split("|"));
  check(`las ${kb.clases.length} familias tienen sus tres frases, y el módulo es el de data/facil/es.txt`, kb.clases.every((c) => F.FACIL[c.id]?.length === 3) && fila("es.txt").every((f) => JSON.stringify(F.FACIL[f[0]]) === JSON.stringify(f.slice(1))));
  const frases = Object.values(F.FACIL).flat().flatMap((t) => t.split(/(?<=[.:?])\s+/)), larga = frases.filter((x) => x.split(/\s+/).length > 18); check("frases cortas: ninguna pasa de 18 palabras", larga.length === 0, larga);
  const jerga = Object.entries(F.FACIL).filter(([, t]) => /\b(hipotensi|bradicardi|hiperpotasemi|hipoglucemi|QT|miopat|rabdomi|anticolin[eé]rgic|ortost|isqu[eé]mi|farmacocin|nefro|hepatotox)/i.test(t.join(" "))); check("sin palabras técnicas", jerga.length === 0, jerga.map((x) => x[0]));
  const p = await pagina(); await abre(p, "facil"); check("una tarjeta por familia de la lista, con la marca de borrador mientras no esté revisada", (await p.$$("#facil .fc-t")).length === 7 && (await p.$$("#facil .vn-borr")).length === 7 - ["betabloqueantes", "ieca_ara2", "metformina", "anticoagulantes", "estatinas", "benzodiacepinas", "diureticos_asa"].filter((k) => F.REVISADAS.has(k)).length);
  await p.fill("#fc-q", "voltaren"); await p.waitForSelector("#fc-r button"); await p.click("#fc-r button"); check("se puede consultar otro medicamento por su marca", /iclofenaco/.test(await p.textContent("#facil .fc-t h3")) && /por si acaso/.test(await p.textContent("#facil .fc-t"))); check("cabe en el móvil", await cabe(p, "facil"));
  await p.evaluate(() => { window.print = () => { window.__imp = document.querySelector("#fc-hoja")?.innerText.length; }; }); await p.evaluate(() => document.querySelector('#facil [data-a="imprimir"]').click()); await p.waitForTimeout(400); check("se imprime en grande", (await p.evaluate(() => window.__imp)) > 0 || (await p.$$("#fc-hoja section")).length === 8);
  const en = await pagina({ idioma: "en-GB", ls: { "medex.idioma": "en" } }); await abre(en, "facil"); check("en inglés, todo en inglés", /protects the heart/.test(await en.textContent("#facil")) && !/Para qué|corazón/.test(await en.textContent("#facil"))); check("sin errores", !p.errores.length && !en.errores.length, [...p.errores, ...en.errores]);
});
bloque("Figura en 3D (cálculo)", async () => {
  const F = await imp("figura.js"), P = await imp("poses.js"), Vi = await imp("visor.js"), M = await imp("movimiento.js"), ids = Object.keys(P.POSES), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  check(`los ${M.IDS.length} ejercicios de la biblioteca tienen su figura`, ids.length === 45 && M.IDS.every((x) => ids.includes(x)), M.IDS.filter((x) => !ids.includes(x)));
  const mal = [], suelo = [], pies = []; for (const id of ids) for (let i = 0; i <= 12; i++) { const Q = Vi.en(id, i / 12), S = F.esqueleto(Q); for (const k of ["n", "f"]) { const g = S["pierna_" + k], b = S["brazo_" + k]; if (Math.abs(d(g.r, g.m) - F.MED.muslo) > 0.012 || Math.abs(d(g.m, g.b) - F.MED.pierna) > 0.012 || Math.abs(d(b.r, b.m) - F.MED.brazo) > 0.012 || Math.abs(d(b.m, b.b) - F.MED.antebrazo) > 0.012) mal.push(id); if (Math.min(g.m[1], g.b[1] - 0.05, b.b[1], S.cad[1], S.cabeza[1]) < -0.02) suelo.push(id + " " + k); if (d(g.b, Q[k].f) > 0.075) pies.push(`${id} ${k} ${d(g.b, Q[k].f).toFixed(2)}`); } }
  check("los huesos no se estiran ni se encogen en ningún momento", !mal.length, [...new Set(mal)]); check("nada atraviesa el suelo", !suelo.length, [...new Set(suelo)]); check("los pies llegan a donde se apoyan", !pies.length, [...new Set(pies)].slice(0, 8));
  const pl = F.esqueleto(P.secuencia("plancha").at(-1)), rec = (a, b, c) => { const u = F.V.n(F.V.r(b, a)), w = F.V.n(F.V.r(c, b)); return Math.acos(Math.min(1, F.V.p(u, w))) * 180 / Math.PI; }; check("la plancha es una línea recta de hombros a tobillos (menos de 12°)", rec(pl.cue, pl.cad, pl.pierna_n.b) < 12, rec(pl.cue, pl.cad, pl.pierna_n.b));
  check("ritmos: empieza abajo, llega arriba y vuelve", ids.filter((x) => P.POSES[x].r !== "ciclo").every((x) => { const e = P.POSES[x], v = Array.from({ length: 200 }, (_, i) => Vi.fase(e, i * 0.1)); return v[0] < 0.01 && Math.max(...v) > 0.99 && v.every((q) => q >= 0 && q <= 1); }));
});
bloque("Figura en 3D (pantalla)", async () => {
  const p = await pagina({ antes: () => { window.__pa3d = true; } }); await p.evaluate(() => { const b = document.createElement("button"); b.dataset.ejercicio = "Sentadilla a la silla"; document.body.append(b); b.click(); b.remove(); }); await p.waitForSelector("#ejercicio .v3 canvas", { timeout: 25000 }); await p.waitForTimeout(500);
  check("la ficha del ejercicio enseña la figura, los músculos y los mandos", /delante del muslo y los glúteos/.test(await p.textContent("#ejercicio .v3-m")) && (await p.$$("#ejercicio .v3-b button")).length === 3 && !(await p.$("#ejercicio .ej-escena")));
  const foto = async () => (await (await p.$("#ejercicio .v3 canvas")).screenshot()).toString("base64");
  await p.fill("#ejercicio .v3-p input", "0"); await p.waitForTimeout(300); const a = await foto(); await p.fill("#ejercicio .v3-p input", "100"); await p.waitForTimeout(300); const b = await foto(); check("paso a paso: la postura cambia con el mando", a !== b && a.length > 8000, a.length);
  await p.click('#ejercicio [data-v="vista"]'); await p.waitForTimeout(1500); const c = await foto(); check("se ve de frente", c !== b); check("cabe en el móvil", await cabe(p, "ejercicio")); await p.evaluate(() => document.querySelector("#ejercicio").close()); await p.waitForTimeout(300); check("sin errores", !p.errores.length, p.errores);
});
bloque("Su medicación en el cuerpo, en 3D (pantalla)", async () => {
  const p = await pagina({ antes: () => { window.__pa3d = true; } }); await abre(p, "cuerpo"); await p.waitForSelector("#cuerpo .cp-3d canvas", { timeout: 25000 }); await p.waitForTimeout(900);
  const q = await p.$$eval("#cuerpo .cp-fig .cp-p", (l) => l.map((b) => { const r = b.getBoundingClientRect(), c = b.closest(".cp-fig").getBoundingClientRect(); return { v: b.dataset.v, x: r.left - c.left, y: r.top - c.top, w: c.width, h: c.height }; }));
  check("los once puntos están dentro de la figura y no se pisan", q.length === 11 && q.every((b) => b.x >= -2 && b.y >= -14 && b.x < b.w && b.y < b.h) && q.every((a, i) => q.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 26)), q);
  await p.click('#cuerpo .cp-fig .cp-p[data-v="rinon"]', { force: true }); await p.waitForTimeout(1200); check("al tocar un punto se abre su zona y la figura sigue ahí", (await p.getAttribute('.cp-zonas [data-v="rinon"]', "aria-pressed")) === "true" && !!(await p.$("#cuerpo .cp-3d canvas"))); check("cabe en el móvil", await cabe(p, "cuerpo"));
  await p.evaluate(() => document.querySelector("#cuerpo").close()); await p.waitForTimeout(200); await abre(p, "cuerpo"); await p.waitForSelector("#cuerpo .cp-3d canvas", { timeout: 15000 }); check("se puede volver a abrir, y sin errores", !p.errores.length, p.errores);
});
/* NUEVOS BLOQUES */
for (const [t, fn] of bloques) { if (SOLO && !t.toLowerCase().includes(SOLO)) continue; console.log(t); try { await fn(); } catch (e) { fallos++; total++; console.log(`  ✘ excepción: ${e.message.split("\n").slice(0, 3).join(" ")}`); } }
await nav?.close(); serv?.kill();
console.log(`\n${total - fallos}/${total} pruebas de la tercera tanda correctas`);
process.exit(fallos ? 1 : 0);
