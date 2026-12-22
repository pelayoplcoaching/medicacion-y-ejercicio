/* Mejoras 881-1030: lo que no hace falta para pintar la primera pantalla. Trae css/capa.css y pone los gestos: barra que se
   encoge al bajar, hojas que se arrastran, pestañas con el dedo, riel de secciones, vibraciones y la luz del ratón.
   Todo gesto tiene su botón: con los gestos apagados o sin este archivo, la aplicación funciona igual. Se carga con el
   navegador libre (app.js) y en la copia de claude.ai los estilos ya van dentro de la página. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let A = null, raiz, movil, hojaMovil; // se rellenan en iniciar(): las pruebas de Node leen el módulo sin navegador

/** Tres vibraciones con sentido, iguales en toda la aplicación (mejora 909). Solo Android: el iPhone no se lo permite a las webs. */
const TACTO = { tocar: 8, completar: [14, 50, 26], avisar: [40, 70, 40] };
export function tacto(tipo = "tocar") { try { if (localStorage.getItem("medex.sonido") !== "0" && matchMedia("(pointer: coarse)").matches) navigator.vibrate?.(TACTO[tipo] || TACTO.tocar); } catch { /* sin vibración */ } }

export function iniciar(a) {
  if (A) return; A = a; raiz = document.documentElement; movil = matchMedia("(max-width: 959px)"); hojaMovil = matchMedia("(max-width: 639px)");
  const base = $('link[href*="css/style.css"]');
  if (base) { const l = document.createElement("link"); l.rel = "stylesheet"; l.media = "screen"; l.href = base.getAttribute("href").replace("style.css", "capa.css"); document.head.append(l); }
  barraQueEncoge(); siguiente(); hojas(); pestanas(); riel(); modo(); luz(); avisosConElDedo();
  document.addEventListener("click", (e) => { if (e.target.closest?.(".btn, .barra-inferior button, .tabs [role=tab], .vn-segm button, .modo button")) tacto("tocar"); }, { passive: true });
  document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-amplia]"); if (b) { e.preventDefault(); ampliar(b); } });
  document.addEventListener("click", segmentos, true); document.addEventListener("click", filas, true); document.addEventListener("click", origen, true);
  document.addEventListener("pa-tacto", (e) => tacto(e.detail));
  document.addEventListener("pa-chispas", (e) => chispas(e.detail));
}

/* ---------- 882, 898: al bajar, la cabecera se aparta y la barra se queda en iconos; al subir, vuelven ---------- */
function barraQueEncoge() {
  let y0 = scrollY, acum = 0, raf = 0;
  const mirar = () => {
    raf = 0;
    const y = Math.max(0, scrollY), d = y - y0; y0 = y;
    if (y < 80 || y + innerHeight > raiz.scrollHeight - 40) { raiz.classList.remove("baja"); acum = 0; return; }
    if (Math.sign(d) !== Math.sign(acum)) acum = 0;
    acum += d;
    if (acum > 60) raiz.classList.add("baja"); else if (acum < -40) raiz.classList.remove("baja");
  };
  addEventListener("scroll", () => { if (movil.matches) raf ||= requestAnimationFrame(mirar); }, { passive: true });
  document.addEventListener("focusin", (e) => { if (e.target.matches?.("input, select, textarea")) raiz.classList.remove("baja"); });
}

/** 928: semana cumplida: chispas lila y oro, una vez y dos segundos. No tapan nada ni se pueden tocar. */
export function chispas(el) {
  if (!A?.MOV.ok()) return;
  const r = (el || document.body).getBoundingClientRect(), c = document.createElement("div"); c.className = "chispas"; c.setAttribute("aria-hidden", "true");
  c.style.left = `${Math.round(r.left + r.width / 2)}px`; c.style.top = `${Math.round(Math.max(80, r.top + r.height / 3))}px`;
  c.innerHTML = Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * 2 * Math.PI + Math.random() * .3, d = 70 + Math.random() * 130; return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d - 60)}px;--g:${Math.round(Math.random() * 540 - 270)}deg;--t:${Math.round(Math.random() * 160)}ms" class="c${i % 4}"></i>`; }).join("");
  document.body.append(c); setTimeout(() => c.remove(), 2300);
}

/** 957: una gráfica a toda la pantalla (y en horizontal al girar el móvil). Se mueve la gráfica de verdad, con su lectura al pasar el dedo, y al cerrar vuelve a su sitio. */
function ampliar(boton) {
  const caja = boton.closest(".gr-caja") || boton.parentElement, hueco = document.createComment("grafica"), d = document.createElement("dialog"); d.className = "amplia"; d.setAttribute("aria-label", boton.getAttribute("aria-label"));
  d.innerHTML = `<button type="button" class="btn-sec sm" data-vn-cerrar>${A.t("ficha.cerrar")}</button>`;
  for (const k of ["--ct-1", "--ct-2", "--ds-1"]) d.style.setProperty(k, getComputedStyle(caja).getPropertyValue(k));
  caja.before(hueco); d.append(caja); document.body.append(d); d.showModal(); d.querySelector("[data-vn-cerrar]").focus();
  d.addEventListener("click", (e) => { if (e.target.closest("[data-vn-cerrar]")) d.close(); });
  d.addEventListener("close", () => { if (hueco.isConnected) hueco.replaceWith(caja); d.remove(); });
}

/* ---------- 977: en los controles de dos o tres opciones, el pulgar se desliza de la anterior a la nueva ---------- */
const SEGM = ".vn-segm, .ds-vistas, .im-vista, .ps-tabs, .rt-tabs", ELEGIDA = '[aria-pressed="true"], [aria-selected="true"]';
function segmentos(e) {
  const g = e.target.closest?.(SEGM), b = e.target.closest?.("button"); if (!g || !b || !A.MOV.ok()) return;
  const antes = $(ELEGIDA, g), caja = g.closest("dialog, .panel, main") || document.body, i = $$(SEGM, caja).indexOf(g); if (!antes || antes === b) return;
  const r = antes.getBoundingClientRect(), a = { x: r.left, w: r.width };
  requestAnimationFrame(() => { const n = $(ELEGIDA, $$(SEGM, caja)[i] || g); if (!n || !n.animate) return; const s = n.getBoundingClientRect(); if (Math.abs(s.left - a.x) < 2) return; try { n.animate([{ transform: `translateX(${a.x - s.left}px) scaleX(${a.w / s.width})` }, { transform: "none" }], { pseudoElement: "::before", duration: 280, easing: "cubic-bezier(.3,1.25,.5,1)" }); } catch { /* sin animar */ } });
}
/* ---------- 978: filas de opciones que se deslizan: al volver a pintarse no pierden el sitio y la elegida se centra ---------- */
function filas(e) {
  const f = e.target.closest?.(".bib-chips"); if (!f || !e.target.closest("button")) return;
  const id = f.getAttribute("aria-labelledby"), x = f.scrollLeft;
  requestAnimationFrame(() => { const n = $(`.bib-chips[aria-labelledby="${id}"]`), b = n && $(ELEGIDA, n); if (!b) return; n.scrollLeft = x; n.scrollTo({ left: b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2, behavior: A.MOV.ok() ? "smooth" : "auto" }); });
}
/* ---------- 976: la ventana de una herramienta crece desde la tarjeta que se ha pulsado ---------- */
let salida = null;
function origen(e) { const b = e.target.closest?.(".ce-t .ce-b, .ce-hoy button, .bib-t, .eq-tarjeta, .pr-carta"); if (b && !e.target.closest(".ce-fav")) { const r = b.getBoundingClientRect(); salida = { r, t: performance.now() }; } }
function crecer(d) {
  const s = salida; salida = null; if (!s || performance.now() - s.t > 1500 || !A.MOV.ok() || d.id === "centro" || !d.animate) return;
  const r = d.getBoundingClientRect(), k = (v, max) => Math.max(0, Math.min(max, v)), arriba = k(s.r.top - r.top, r.height - 60), izq = k(s.r.left - r.left, r.width - 60), der = k(r.right - s.r.right, r.width - 60), abajo = k(r.bottom - s.r.bottom, r.height - 60);
  d.classList.add("crece"); d.animate([{ clipPath: `inset(${arriba}px ${der}px ${abajo}px ${izq}px round 18px)`, opacity: .35 }, { opacity: 1, offset: .4 }, { clipPath: "inset(0px 0px 0px 0px round 26px)", opacity: 1 }], { duration: 360, easing: "cubic-bezier(.2,.9,.25,1)" }).finished.finally(() => d.classList.remove("crece"));
}

/** 893: el botón «Siguiente» del pulgar se aparta cuando ya se está en el sitio al que lleva. */
function siguiente() {
  const b = $("#btn-siguiente"), vis = new Set(); if (!b) return;
  const mirar = () => { const a = $("#recorrido-pasos .actual"), i = a ? [...a.parentElement.children].indexOf(a) : -1; b.classList.toggle("ya", vis.has(["panel-datos", "panel-medicacion", "informe"][i])); };
  const o = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? vis.add(e.target.id) : vis.delete(e.target.id); mirar(); }, { rootMargin: "-30% 0px -45% 0px" });
  for (const id of ["panel-datos", "panel-medicacion", "informe"]) o.observe(document.getElementById(id));
  new MutationObserver(mirar).observe($("#recorrido-pasos"), { childList: true });
}

/* ---------- 901-903, 908: hojas que se arrastran, con dos alturas, y pantalla de detrás que se aleja ---------- */
const SIN_ARRASTRE = "#sesion, #sppb, #pruebas"; // con una sesión o una prueba en marcha no se cierra de un tirón
const MEDIA = "#ficha, #porque, #ayuda, #ejercicio"; // abren a media altura y suben al tirar o al desplazarse
function hojas() {
  const dlg = (e) => e.target.closest?.("dialog.ficha[open], dialog.hoja[open]");
  const botonCerrar = (d) => $("[data-vn-cerrar], .ficha-cab button[id$=cerrar], .hoja-cab button[id$=cerrar]", d);
  let g = null;
  document.addEventListener("pointerdown", (e) => {
    if (!hojaMovil.matches || (e.pointerType === "mouse" && e.button)) return;
    const d = dlg(e); if (!d || e.target.closest("button, a, input, select, textarea, .ficha-cuerpo, .hoja-cuerpo, .hoja-opciones, .ce-caja")) return;
    const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.top + 90) return; // solo desde el asa y el título
    g = { d, y: e.clientY, t: e.timeStamp, dy: 0, fijo: d.matches(SIN_ARRASTRE) || !!$('[role="timer"]', d) };
  }, { passive: true });
  document.addEventListener("pointermove", (e) => {
    if (!g) return;
    g.dy = e.clientY - g.y;
    const v = g.dy < 0 ? g.dy * .12 : g.fijo ? g.dy * .16 : g.dy; // hacia arriba, o con algo en marcha, se resiste
    g.d.style.transition = "none"; g.d.style.translate = `0 ${v.toFixed(1)}px`;
    raiz.style.setProperty("--lejos", String(1 - Math.min(1, Math.max(0, v) / g.d.offsetHeight)));
  }, { passive: true });
  const soltar = (e) => {
    if (!g) return; const { d, dy, t, fijo } = g; g = null;
    raiz.style.removeProperty("--lejos"); d.style.transition = "";
    if (dy < -30) d.classList.remove("media");
    const rapido = dy > 40 && dy / Math.max(1, e.timeStamp - t) > .55;
    if (!fijo && e.type === "pointerup" && (dy > d.offsetHeight * .34 || rapido)) {
      const fin = () => { const b = botonCerrar(d); if (b) b.click(); else d.close(); d.style.translate = ""; };
      if (!A.MOV.ok()) return fin();
      d.style.translate = "0 105%"; tacto("tocar"); setTimeout(fin, 240);
    } else d.style.translate = "";
  };
  document.addEventListener("pointerup", soltar); document.addEventListener("pointercancel", soltar);

  const alAbrir = (d) => {
    if (d.open) {
      crecer(d);
      if (hojaMovil.matches && d.matches(MEDIA)) d.classList.add("media");
      if (hojaMovil.matches && A.MOV.ok() && (navigator.deviceMemory || 8) >= 4) { const m = $("main.contenedor"); m.style.setProperty("--oy", `${Math.round(scrollY + innerHeight / 2 - m.offsetTop)}px`); raiz.classList.add("con-hoja"); }
    } else d.classList.remove("media", "pasa");
    if (!$("dialog.ficha[open], dialog.hoja[open]")) raiz.classList.remove("con-hoja");
  };
  new MutationObserver((ms) => { for (const m of ms) if (m.target.nodeName === "DIALOG") alAbrir(m.target); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
  // la línea bajo el título aparece cuando el texto pasa por debajo; y al desplazarse, la hoja de media altura sube sola
  document.addEventListener("scroll", (e) => {
    const c = e.target; if (!c.matches?.(".ficha-cuerpo, .hoja-cuerpo")) return;
    const d = c.closest("dialog"); if (!d) return;
    d.classList.toggle("pasa", c.scrollTop > 6); if (c.scrollTop > 6) d.classList.remove("media");
  }, { passive: true, capture: true });
  document.addEventListener("focusin", (e) => { if (e.target.matches?.("dialog.media input, dialog.media textarea")) e.target.closest("dialog").classList.remove("media"); });
}

/* ---------- 906: pestañas del informe con el dedo, y la pastilla que viaja de una a otra ---------- */
function pestanas() {
  const fila = $(".tabs"), cont = $("#contenido-tab"); if (!fila || !cont) return;
  const past = document.createElement("i"); past.className = "pastilla"; past.setAttribute("aria-hidden", "true"); fila.prepend(past);
  const colocar = () => { const b = $('[aria-selected="true"]', fila); if (!b || !b.offsetWidth) return; past.style.width = b.offsetWidth + "px"; past.style.translate = `${b.offsetLeft}px 0`; if (!fila.classList.contains("con-pastilla")) fila.classList.add("con-pastilla"); };
  new MutationObserver(colocar).observe(fila, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] }); // no la clase: colocar() la toca y se llamaría a sí misma
  new ResizeObserver(colocar).observe(fila); colocar();
  let t = null;
  cont.addEventListener("touchstart", (e) => {
    t = null; if (e.touches.length !== 1) return;
    for (let n = e.target; n && n !== cont; n = n.parentElement) if (n.matches?.("input, select, textarea, svg.con-dedo, .no-desliza") || (n.scrollWidth > n.clientWidth + 8 && /auto|scroll/.test(getComputedStyle(n).overflowX))) return; // lo que ya se desplaza de lado manda
    const p = e.touches[0]; if (p.clientX < 24 || p.clientX > innerWidth - 24) return; // los bordes son del navegador (atrás y adelante)
    t = { x: p.clientX, y: p.clientY };
  }, { passive: true });
  cont.addEventListener("touchend", (e) => {
    if (!t) return; const p = e.changedTouches[0], dx = p.clientX - t.x, dy = p.clientY - t.y; t = null;
    if (Math.abs(dx) < 76 || Math.abs(dx) < Math.abs(dy) * 2.2) return;
    const bs = $$("[role=tab]", fila), i = bs.findIndex((b) => b.getAttribute("aria-selected") === "true"), j = i + (dx < 0 ? 1 : -1);
    if (!bs[j]) return;
    raiz.style.setProperty("--dx", dx < 0 ? "40px" : "-40px");
    bs[j].click(); cont.classList.remove("llega"); void cont.offsetWidth; cont.classList.add("llega");
    const arriba = fila.getBoundingClientRect().top; if (arriba < 0 || cont.getBoundingClientRect().top < arriba) fila.scrollIntoView({ block: "start" });
  }, { passive: true });
}

/* ---------- 907: riel de secciones (adorno que dice por dónde va; el índice con enlaces sigue en pantallas anchas) ---------- */
function riel() {
  const ids = ["veredicto", "esencial", "vistazo", "detalle-t", "descargas"], el = document.createElement("div");
  el.className = "riel"; el.setAttribute("aria-hidden", "true"); el.innerHTML = ids.map(() => "<i></i>").join(""); document.body.append(el);
  let raf = 0, fuera = 0;
  const pintar = () => {
    raf = 0; const inf = $("#informe"); if (!inf || inf.hidden) return el.classList.remove("ve");
    const r = inf.getBoundingClientRect(), dentro = r.top < innerHeight * .5 && r.bottom > innerHeight * .5; el.classList.toggle("ve", dentro); if (!dentro) return;
    let k = 0; ids.forEach((id, i) => { const x = document.getElementById(id); if (x && x.getBoundingClientRect().top < innerHeight * .45) k = i; });
    [...el.children].forEach((x, i) => x.classList.toggle("si", i === k));
    clearTimeout(fuera); fuera = setTimeout(() => el.classList.remove("ve"), 1400);
  };
  addEventListener("scroll", () => { if (movil.matches) raf ||= requestAnimationFrame(pintar); }, { passive: true });
}

/* ---------- 892: «Soy paciente / Soy profesional» en una hoja, desde la etiqueta de la cabecera ---------- */
function modo() {
  const chip = $("#chip-modo"); if (!chip) return;
  let d = null;
  chip.addEventListener("click", () => {
    if (!d) {
      d = document.createElement("dialog"); d.className = "hoja"; d.id = "hoja-modo"; d.setAttribute("aria-labelledby", "hoja-modo-t");
      d.addEventListener("click", (e) => { const b = e.target.closest("[data-m]"); if (b) { d.close(); $(`.modo [data-modo="${b.dataset.m}"]`)?.click(); } else if (e.target === d || e.target.closest("[data-vn-cerrar]")) d.close(); });
      document.body.append(d);
    }
    const act = document.body.dataset.modo;
    d.innerHTML = `<div class="hoja-cab"><p id="hoja-modo-t">${A.t("modo.aria")}</p><button type="button" class="btn-sec sm" data-vn-cerrar>${A.t("ficha.cerrar")}</button></div><div class="hoja-opciones">${[["paciente", "persona"], ["profesional", "estetoscopio"]].map(([m, ic]) => `<button type="button" data-m="${m}" aria-pressed="${m === act}">${A.icono(ic)}<b>${A.t(m === "paciente" ? "modo.paciente" : "modo.pro")}</b></button>`).join("")}</div>`;
    d.showModal();
  });
}

/* ---------- 1000: los avisos breves se apartan con el dedo ---------- */
function avisosConElDedo() {
  const el = $("#toast"); if (!el) return; let x = null;
  el.addEventListener("pointerdown", (e) => { x = e.target.closest("button") ? null : e.clientX; });
  el.addEventListener("pointermove", (e) => { if (x != null) el.style.translate = `${e.clientX - x}px 0`; });
  const fin = (e) => { if (x == null) return; const d = e.clientX - x; x = null; if (Math.abs(d) > 70) el.classList.remove("visible"); setTimeout(() => { el.style.translate = ""; }, 260); if (Math.abs(d) <= 70) el.style.translate = ""; };
  el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin);
}

function luz() {
  const MOV = A.MOV, ondas = new WeakMap();
  /** Mejora 418: luz que sigue al ratón sobre las tarjetas (solo con ratón; no se mueve sola). */
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const SEL = "details.farmaco, .btn-doc, #lista-meds li:not(.libre):not(.pausado):not(.combo-cab), .completitud, .vistazo, .tile, .veredicto, .hoy, .hoja-opciones button";
    let ev = null, raf = 0, previo = null;
    document.addEventListener("pointermove", (e) => {
      ev = e; if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = MOV.ok() ? ev.target.closest?.(SEL) : null;
        if (previo && previo !== el) previo.classList.remove("con-luz"); // la luz se apaga despacio donde estaba el ratón
        previo = el; if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${Math.round(ev.clientX - r.left)}px`); el.style.setProperty("--my", `${Math.round(ev.clientY - r.top)}px`); el.classList.add("con-luz");
        // mejora 543: posición relativa (0 a 1) para inclinar documentos y opciones hacia el puntero
        el.style.setProperty("--px", ((ev.clientX - r.left) / r.width).toFixed(2)); el.style.setProperty("--py", ((ev.clientY - r.top) / r.height).toFixed(2));
      });
    }, { passive: true });
  }
  /** Mejora 542: onda que sale del punto donde se pulsa (botones secundarios, chips, pestañas y menú). */
  document.addEventListener("pointerdown", (e) => {
    if (!MOV.ok()) return;
    const el = e.target.closest?.(".btn-sec, .chip-btn, .tabs button, .menu-lista [role=menuitem]");
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--ox", `${Math.round(e.clientX - r.left)}px`); el.style.setProperty("--oy", `${Math.round(e.clientY - r.top)}px`);
    // con la API de animaciones (no toca la propiedad animation, así no se reinician las entradas del botón)
    ondas.get(el)?.cancel(); el.classList.add("onda");
    const a = el.animate?.([{ "--onda": "0px", "--onda-a": 1 }, { "--onda": "180px", "--onda-a": 0 }], { duration: 600, easing: "ease-out" });
    if (!a) { el.classList.remove("onda"); return; }
    ondas.set(el, a); a.onfinish = () => { el.classList.remove("onda"); ondas.delete(el); };
  }, { passive: true });
}
