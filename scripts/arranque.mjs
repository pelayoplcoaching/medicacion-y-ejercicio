/* Pantallas de arranque de iPhone y iPad (mejora 1016): una imagen por tamaño de pantalla, con el logotipo sobre fondo noche.
   Uso: node scripts/arranque.mjs   (escribe app/assets/arranque/*.png y las etiquetas <link> de app/index.html) */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../app"), DIR = path.join(APP, "assets/arranque");
const PANT = [[375, 667, 2], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3], [744, 1133, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1112, 2], [834, 1194, 2], [1024, 1366, 2], [1032, 1376, 2]];
let pw; try { pw = await import("playwright"); } catch { pw = await import(process.env.PLAYWRIGHT_PATH || "/opt/npm-tools/node_modules/playwright/index.mjs"); }
const b = await (pw.chromium || pw.default.chromium).launch(), b64 = (f) => fs.readFileSync(path.join(APP, f)).toString("base64");
const html = (l) => `<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${b64("assets/fonts/Archivo-latin.woff2")});font-weight:400 800;font-stretch:75% 125%}body{margin:0;height:100vh;display:grid;place-content:center;justify-items:center;gap:${l * .16}px;background:#140b3a;color:#fff;font:700 ${l * .2}px/1.1 A;font-stretch:112%}img{width:${l}px;height:${l}px;padding:${l * .09}px;box-sizing:border-box;border-radius:24%;background:#fff}</style><img src="data:image/png;base64,${b64("assets/logo-app-152.png")}"><div>Pauta Activa</div>`;
fs.mkdirSync(DIR, { recursive: true }); const links = [];
for (const [w, h, d] of PANT) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d }), p = await c.newPage(); await p.setContent(html(Math.min(170, w * .3))); await p.waitForTimeout(150); const f = `${w * d}x${h * d}.png`;
  await p.screenshot({ path: path.join(DIR, f) }); await c.close(); links.push(`<link rel="apple-touch-startup-image" media="(device-width:${w}px) and (device-height:${h}px) and (-webkit-device-pixel-ratio:${d}) and (orientation:portrait)" href="assets/arranque/${f}">`);
}
await b.close();
const I = path.join(APP, "index.html"); let s = fs.readFileSync(I, "utf8"); s = s.replace(/<link rel="apple-touch-startup-image"[^>]*>\n?/g, ""); s = s.replace(/(<link rel="apple-touch-icon"[^>]*>\n)/, `$1${links.join("")}\n`); fs.writeFileSync(I, s); console.log(`${links.length} pantallas de arranque`);
