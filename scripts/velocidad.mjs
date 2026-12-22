#!/usr/bin/env node
/* Cuánto tarda en verse la aplicación en un móvil lento: 4G lento (1,6 Mbit/s, 150 ms), procesador 4 veces más lento y nada en caché.
   Mide la primera visita (primera pintura y lo principal a la vista) y la de quien vuelve con su lista (cuándo ve su informe).
   Es la medida que importa antes y después de tocar el arranque: el peso de los archivos (scripts/test.mjs) solo la aproxima.
   Referencias (22/12/2026, mediana de 5): v1.15.2, primera visita 2,4 s y 3,8 s, e informe de quien vuelve a los 3,2 s; v1.15.3, 2,4 s y 2,4 s, e informe a los 3,0 s.
   Uso:  node scripts/velocidad.mjs [carpeta app] [repeticiones] */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
let pw; try { pw = await import("playwright"); } catch { pw = await import(process.env.PLAYWRIGHT_PATH || "/opt/npm-tools/node_modules/playwright/index.mjs"); }
const RAIZ = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "app")), N = Number(process.argv[3] || 5);
const TIPOS = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", webp: "image/webp", png: "image/png", woff2: "font/woff2", webmanifest: "application/manifest+json" };
const cache = new Map();
const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u.endsWith("/")) u += "index.html"; const f = path.join(RAIZ, u); if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } const tipo = TIPOS[f.split(".").pop()] || "application/octet-stream"; const cab = { "content-type": tipo, "cache-control": "max-age=600" }; let b = cache.get(f); if (!b) { b = fs.readFileSync(f); if (/text|json|svg|manifest/.test(tipo)) b = zlib.gzipSync(b); cache.set(f, b); } if (/text|json|svg|manifest/.test(tipo)) cab["content-encoding"] = "gzip"; r.writeHead(200, cab); r.end(b); });
await new Promise((ok) => s.listen(0, "127.0.0.1", ok)); const PT = s.address().port; // servidor propio con gzip, como GitHub Pages
const b = await pw.chromium.launch(); const U = `http://127.0.0.1:${PT}/`;
// estado de quien vuelve, sacado de la propia app
const c0 = await b.newContext({ serviceWorkers: "block" }), p0 = await c0.newPage(); await p0.goto(U, { waitUntil: "load" }); await p0.waitForTimeout(1500);
const EST = await p0.evaluate(() => { const k = "medex.estado", o = JSON.parse(localStorage.getItem(k) || "{}"); Object.assign(o, { meds: ["bisoprolol", "enalapril", "metformina", "atorvastatina"].map((pid) => ({ pid, dosis: 10, tomas: 1 })), edad: 74, condiciones: ["hipertension"], ejemplo: false, informeVisto: true }); return JSON.stringify(o); }); await c0.close();
const una = async (vuelve) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", serviceWorkers: "block" });
  if (vuelve) await c.addInitScript(`try{if(!localStorage.getItem("medex.estado")){localStorage.setItem("medex.estado",${JSON.stringify(EST)});localStorage.setItem("medex.guia","1");localStorage.setItem("medex.visto","1")}}catch(e){}`);
  await c.addInitScript(() => { window.__l = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__l = Math.round(e.startTime); }).observe({ type: "largest-contentful-paint", buffered: true }); window.__fcp = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__fcp = Math.round(e.startTime); }).observe({ type: "paint", buffered: true }); window.__v = 0; const mira = () => { const v = document.querySelector(".veredicto, #hoy .hoy-cab"); if (v && v.getBoundingClientRect().height > 0 && !window.__v) window.__v = Math.round(performance.now()); else requestAnimationFrame(mira); }; requestAnimationFrame(mira); });
  const p = await c.newPage(), cdp = await c.newCDPSession(p); await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.goto(U, { waitUntil: "load", timeout: 120000 }); await p.waitForTimeout(4500);
  const r = await p.evaluate(() => ({ fcp: window.__fcp, lcp: window.__l, informe: window.__v })); await c.close(); return r;
};
const med = (xs, k) => xs.map((f) => f[k]).sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const P = [], V = []; for (let i = 0; i < N; i++) { P.push(await una(false)); V.push(await una(true)); }
console.log(`${RAIZ}\n  primera visita: primera pintura ${med(P, "fcp")} ms · lo principal a la vista ${med(P, "lcp")} ms\n  quien vuelve:   primera pintura ${med(V, "fcp")} ms · lo principal ${med(V, "lcp")} ms · su informe ${med(V, "informe")} ms`);
await b.close(); s.close();
