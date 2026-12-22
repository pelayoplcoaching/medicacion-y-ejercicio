/* Service worker: la aplicación y la base de conocimiento funcionan sin conexión.
   El nombre de la caché cambia con cada despliegue (scripts/bump_version.py lo sella), de modo que
   una versión nueva se descarga en segundo plano y se activa cuando el usuario pulsa "Actualizar".
   - Se precarga solo lo que hace falta para usar la app sin conexión, ilustraciones incluidas; las capturas
     de la guía y de la presentación se guardan cuando se visitan esas páginas.
   - Lo que la página pide con ?v= se precarga con esa misma dirección: el navegador lo toma de su caché
     y no se descarga dos veces. Lo demás se revalida con el servidor (si no ha cambiado, no se descarga).
   - Datos (data/*.json): se sirven de la caché al instante y se actualizan en segundo plano. */
const VERSION = "202612221332";
const CACHE = "medex-" + VERSION;
// la página los pide con ?v=VERSION (incluye los que se cargan al elegir idioma o al pedir un PDF)
const SELLADOS = ["css/style.css", "css/capa.css", "css/papel.css", "css/reserva.css", "js/app.js", "js/version.js", "js/libs.js", "js/i18n.js", "js/pictos.js", "js/laminas.js", "js/engine.js", "js/parser.js", "js/informes.js", "js/ocr.js", "js/pdf.js", "js/semana.js", "js/voz.js", "js/porque.js", "js/movimiento.js", "js/aprende.js", "js/pruebas.js", "js/metas.js", "js/mes.js", "js/calor.js", "js/constantes.js", "js/pastillero.js", "js/fhir.js", "js/mapa.js", "js/simula.js", "js/consulta.js", "js/beneficios.js", "js/dosis.js", "js/habitos.js", "js/conversa.js", "js/sesion.js", "js/ocasional.js", "js/pro.js", "js/tour.js", "js/centro.js", "js/biblioteca.js", "js/programa.js", "js/rato.js", "js/paseo.js", "js/dolor.js", "js/vuelta.js", "js/primeros.js", "js/cuerpo.js", "js/preguntas.js", "js/mitos.js", "js/cien.js", "js/numeros.js", "js/enfermedad.js", "js/frid.js", "js/escalas.js", "js/receta.js", "js/contenido.js", "js/tr.js",
  "js/ventana.js", "js/capa.js", "js/plan.js", "js/fin.js", "js/historia.js", "js/compartir.js", "js/reloj.js", "js/cuaderno.js", "js/patrones.js", "js/rasgos.js", "js/traducir.js", "js/salud.js", "js/ean.js", "js/anio.js", "js/aspecto.js", "js/nevera.js", "js/panel.js", "js/visitas.js", "js/derivacion.js", "js/docente.js", "js/sonido.js", "js/pregunta.js", "js/sensores.js", "js/camara.js", "js/pulso.js", "js/mandos.js", "js/almacen.js", "js/segundo.js", "js/movil.js", "js/pasar.js", "js/recibir.js", "js/cuidador.js", "js/facil.js", "js/faciltxt.js", "js/figura.js", "js/poses.js", "js/visor.js", "js/cuerpo3d.js",
  "js/i18n/en.js", "js/i18n/ca.js", "js/i18n/gl.js", "js/i18n/eu.js"];
// imprescindibles sin sello: si alguno falla, la instalación falla y sigue funcionando la versión anterior
const NUCLEO = ["./", "index.html", "novedades.html", "acerca.html", "legal.html", "guia.html", "css/paginas.css", "manifest.webmanifest",
  "data/kb.json", "data/ddi_curated.json", "data/ddi.json", "data/marcas.json", "data/fichas.json",
  "assets/fonts/Archivo-latin.woff2", "assets/fonts/Archivo-latin-ext.woff2", "assets/fbe.svg", "assets/lobo.svg",
  "assets/silencio.wav", "assets/qr/leer.js", "assets/qr/escribir.js", "assets/logo-app-152.png", "assets/logo-80.png", "assets/logo-pdf.png", "assets/favicon.png", "assets/icon-192.png"];
// ilustraciones de la app: se intentan todas, pero una que falle no impide instalar
const IMAGENES = ["racha-1", "racha-2", "racha-3", "racha-4", "doc-medico", "doc-paciente", "doc-entrenador", "doc-tarjeta", "doc-preguntas", "copia", "cribado", "herr-beneficios", "herr-biblioteca", "herr-calor", "herr-cien", "herr-cuerpo", "centro-nada", "herr-conversa", "herr-dolor", "herr-dosis", "herr-enfermedad", "herr-escalas", "herr-frid", "herr-habitos", "herr-mapa", "herr-metas", "herr-pastillero", "herr-preguntas", "herr-simula", "programa-fin", "sintoma-dolor_pecho", "herr-mitos", "herr-numeros", "herr-paseo", "herr-pildoras", "herr-primeros", "herr-programa", "herr-rato", "herr-receta", "herr-vuelta", "herr-anio", "herr-aprende", "herr-aspecto", "herr-camara", "herr-constantes", "herr-cuaderno", "herr-cuidador", "herr-derivacion", "herr-docente", "herr-facil", "herr-movil", "herr-nevera", "herr-panel", "herr-pasar", "herr-patrones", "herr-pregunta", "herr-pruebas", "herr-pulso", "herr-salud", "herr-sensores", "herr-traducir", "herr-visitas",
  "inicio-escritorio", "inicio-vacio", "plan-aerobico", "plan-equilibrio", "plan-fuerza", "plan-paseo", "sesion-antes", "sesion-fin",
  "sintoma-calambres", "sintoma-calor", "sintoma-cansancio", "sintoma-hipoglucemia", "sintoma-inestabilidad", "sintoma-mareo", "sintoma-palpitaciones", "sintoma-piel", "sintoma-sangrado", "sintoma-tendon",
  "sppb-lado", "sppb-marcha", "sppb-semitandem", "sppb-silla", "sppb-tandem", "tour-datos", "tour-informe", "tour-medicacion", "tour-plan",
  // los 45 ejercicios: la ilustración y su miniatura (la de papel, «-p», se guarda la primera vez que se imprime)
  ...["abduccion-pie", "curl-femoral", "extension-cadera", "talones", "tandem", "unpie", "zancada", "abduccion-sentado", "agarre", "giro-sentado", "marcha-sentado", "rodilla", "sentadilla", "silla-rapida", "silla", "talones-sentado", "bisagra", "brazo", "elevacion-lateral", "hombro", "jalon-banda", "press-sentado", "remo-mancuerna", "remo-sentado", "remo", "triceps", "escalon", "estirar-gemelo", "flexion-inclinada", "pared", "sentadilla-pared", "bocaarriba", "cuadrupedia", "levantarse-suelo", "plancha", "puente", "bici", "estirar", "giro", "marcha", "paseo-carga", "paso-lateral", "puntillas", "respirar", "talonpunta"].flatMap((x) => [`ej-${x}`, `ej-${x}-m`])].map((n) => `assets/img/${n}.webp`);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll([...SELLADOS.map((u) => `${u}?v=${VERSION}`), ...NUCLEO.map((u) => new Request(u, { cache: "no-cache" }))]);
    await Promise.all(IMAGENES.map((u) => c.add(new Request(u, { cache: "no-cache" })).catch(() => {})));
  }));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("medex-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "activar") self.skipWaiting(); });
// recordatorios locales: al tocar la notificación se abre (o se enfoca) la aplicación
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => { const c = cs.find((x) => "focus" in x); return c ? c.focus() : self.clients.openWindow("./"); }));
});

/* ---------- IndexedDB (la misma base que js/almacen.js): recordatorio y lo que llega compartido ---------- */
const idb = (modo, f) => new Promise((ok, ko) => {
  const r = indexedDB.open("pauta-activa", 1); r.onupgradeneeded = () => r.result.createObjectStore("cosas"); r.onerror = () => ko(r.error);
  r.onsuccess = () => { const db = r.result, t = db.transaction("cosas", modo), q = f(t.objectStore("cosas")); t.oncomplete = () => { db.close(); ok(q.result); }; t.onerror = () => { db.close(); ko(t.error); }; };
});
/** Hoy toca, ha pasado la hora, no se ha hecho y no se ha avisado ya: se avisa una vez y se pone el punto en el icono. */
async function recordar(ahora = new Date()) {
  const r = await idb("readonly", (s) => s.get("recordatorio")); if (!r?.on) return false;
  const hoy = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`, x = r.dias?.[ahora.getDay()], [h, m] = String(r.hora).split(":").map(Number);
  if (!x || r.hecho === hoy || r.ultimo === hoy || ahora.getHours() * 60 + ahora.getMinutes() < h * 60 + m) return false;
  await self.registration.showNotification(x.t, { body: x.c, tag: "sesion-" + hoy, icon: "assets/icon-192.png", badge: "assets/icon-192.png" });
  try { await self.navigator.setAppBadge?.(1); } catch { /* sin punto en el icono */ }
  await idb("readwrite", (s) => s.put({ ...r, ultimo: hoy }, "recordatorio")); return true;
}
self.addEventListener("periodicsync", (e) => { if (e.tag === "recordatorio") e.waitUntil(recordar()); });
/** «Compartir» desde otra app (Android, con la app instalada): lo recibido se queda en el dispositivo y se abre la pantalla que lo lee. */
async function recibir(req) {
  const f = await req.formData(), archivos = f.getAll("archivos").filter((x) => x && typeof x !== "string" && x.size).slice(0, 5);
  await idb("readwrite", (s) => s.put({ f: Date.now(), texto: ["title", "text", "url"].map((k) => f.get(k)).filter((x) => typeof x === "string" && x.trim()).join("\n").slice(0, 20000), archivos }, "compartido"));
  return Response.redirect("./#abre=recibir", 303);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method === "POST" && new URL(req.url).origin === location.origin && /\/compartir$/.test(new URL(req.url).pathname)) { e.respondWith(recibir(req).catch(() => Response.redirect("./", 303))); return; }
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const propio = url.origin === location.origin;
  const cdn = /cdnjs\.cloudflare\.com|tessdata\.projectnaptha\.com|fonts\.(googleapis|gstatic)\.com/.test(url.host);
  if (!propio && !cdn) return;
  // datos: de la caché al instante; en segundo plano se pide la versión del servidor para la próxima apertura
  if (propio && /\/data\/[^/]+\.json$/.test(url.pathname)) {
    const red = fetch(req, { cache: "no-cache" }).then((resp) => {
      if (!resp.ok) return resp;
      const copia = resp.clone();
      return caches.open(CACHE).then((c) => c.put(req, copia)).catch(() => {}).then(() => resp);
    });
    e.waitUntil(red.catch(() => {}));
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || red));
    return;
  }
  // propio: caché primero (la caché es de esta versión, así que da igual el ?v=); CDN: caché primero, se guarda al descargar
  e.respondWith(
    caches.match(req, { ignoreSearch: propio }).then((hit) => hit || fetch(req).then((resp) => {
      if (resp.ok || resp.type === "opaque") { const copia = resp.clone(); caches.open(CACHE).then((c) => c.put(req, copia)).catch(() => {}); }
      return resp;
    }).catch(() => (propio && req.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});
