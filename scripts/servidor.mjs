/* Servidor de archivos para las pruebas con navegador.
   Va dentro del propio proceso de la prueba y en un puerto libre que elige el sistema, así que:
   - está listo en cuanto se devuelve (antes se arrancaba Python y se esperaban 0,8 s a ojo: con la máquina cargada no bastaba);
   - dos pruebas a la vez no pueden pisarse el puerto ni apagarse el servidor la una a la otra.
   Se comporta como `python3 -m http.server`, que es lo que había: portada de las carpetas, redirección a la barra final,
   tipos por extensión, Last-Modified y 304, y nada fuera de su carpeta.
   Uso:  const s = await sirve(carpeta);  s.url  →  "http://localhost:54321/";  await s.cierra(); */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const TIPOS = {
  html: "text/html", htm: "text/html", js: "text/javascript", mjs: "text/javascript", css: "text/css", json: "application/json", map: "application/json",
  webmanifest: "application/manifest+json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  ico: "image/vnd.microsoft.icon", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", wasm: "application/wasm", mp4: "video/mp4", webm: "video/webm",
  wav: "audio/x-wav", mp3: "audio/mpeg", txt: "text/plain", xml: "text/xml", pdf: "application/pdf", csv: "text/csv", md: "text/markdown",
};

/** Sirve `raiz`. `puerto` 0 (por defecto) deja elegir uno libre al sistema; `host` es el nombre que llevará `url`. */
export function sirve(raiz, { puerto = 0, host = "localhost" } = {}) {
  const base = path.resolve(raiz);
  const servidor = http.createServer((pet, res) => {
    const fin = (estado, cab = {}, cuerpo = "") => { res.writeHead(estado, cab); res.end(pet.method === "HEAD" ? "" : cuerpo); };
    if (pet.method !== "GET" && pet.method !== "HEAD") return fin(501);
    let ruta; try { ruta = decodeURIComponent(pet.url.split(/[?#]/)[0]); } catch { return fin(400); }
    let f = path.join(base, path.normalize("/" + ruta)); // normalizada desde la raíz: «..» no puede salir de la carpeta
    if (f !== base && !f.startsWith(base + path.sep)) return fin(404, { "Content-Type": "text/plain" }, "No encontrado");
    let st = fs.statSync(f, { throwIfNoEntry: false });
    if (st?.isDirectory()) {
      if (!ruta.endsWith("/")) return fin(301, { Location: pet.url.replace(/^([^?#]*)/, "$1/") });
      f = path.join(f, "index.html"); st = fs.statSync(f, { throwIfNoEntry: false });
    }
    if (!st?.isFile()) return fin(404, { "Content-Type": "text/plain" }, "No encontrado");
    const mod = new Date(Math.floor(st.mtimeMs / 1000) * 1000), desde = Date.parse(pet.headers["if-modified-since"] || "");
    if (!Number.isNaN(desde) && mod.getTime() <= desde) return fin(304);
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(f).slice(1).toLowerCase()] || "application/octet-stream", "Content-Length": st.size, "Last-Modified": mod.toUTCString() });
    if (pet.method === "HEAD") return res.end();
    fs.createReadStream(f).on("error", () => res.destroy()).pipe(res);
  });
  servidor.keepAliveTimeout = 1000; // las pruebas abren y cierran muchas páginas: que las conexiones en reposo no retrasen el cierre
  return new Promise((ok, mal) => {
    servidor.once("error", mal);
    servidor.listen(puerto, () => {
      const p = servidor.address().port;
      ok({ puerto: p, url: `http://${host}:${p}/`, cierra: () => new Promise((r) => { servidor.close(() => r()); servidor.closeAllConnections?.(); }) });
    });
  });
}
