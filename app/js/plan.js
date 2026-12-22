/* «Mi plan»: semana, objetivo, sesión del día, racha y progresión. Sale de app.js en la v1.14.0 (así el arranque pesa menos) y
   estrena las mejoras visuales 926-940: anillos con degradado y destello, mapa con ejemplo, mini anillos en la tira de días, la
   sesión del día como billete, la planta de la racha y las medallas. Las cuentas son las de engine.js y semana.js: aquí solo se dibuja.
   pintar(cont, A): A trae de app.js lo que necesita (apiPlan). Textos nuevos, en los cinco idiomas, en TXT. */
import { t, idioma } from "./i18n.js?v=202612221705";
import { objetivoSemanal, rachaSemanas, progresion, minutosPorSemana, constantesRelevantes } from "./engine.js?v=202612221705";
import { prescripcion } from "./informes.js?v=202612221705";
import { textos } from "./ventana.js?v=202612221705";

const TXT = {
  es: { ejercicios: "Ejercicios", minutos: "Minutos", hora: "Mejor hora", cualquiera: "Cualquiera", planta: "Su planta", planta0: "Se planta con su primera sesión.", planta_x: "Crece con cada semana activa seguida.", planta_sig: "Cambia a las {n} semanas.", planta_fin: "En flor: doce semanas activas seguidas.", vitrina: "Sus medallas", m_racha: "semanas seguidas", m_racha1: "semana seguida", m_ses: "sesiones", m_ok: "semanas con el objetivo", m_ok1: "semana con el objetivo", lograda: "conseguida", falta: "va por {n}", aqui: "Aquí se pintará su primera sesión.", obj: "objetivo" },
  en: { ejercicios: "Exercises", minutos: "Minutes", hora: "Best time", cualquiera: "Any time", planta: "Your plant", planta0: "It is planted with your first session.", planta_x: "It grows with every active week in a row.", planta_sig: "It changes at {n} weeks.", planta_fin: "In bloom: twelve active weeks in a row.", vitrina: "Your medals", m_racha: "weeks in a row", m_racha1: "week in a row", m_ses: "sessions", m_ok: "weeks on target", m_ok1: "week on target", lograda: "earned", falta: "{n} so far", aqui: "Your first session will show up here.", obj: "target" },
  ca: { ejercicios: "Exercicis", minutos: "Minuts", hora: "Millor hora", cualquiera: "Qualsevol", planta: "La vostra planta", planta0: "Es planta amb la primera sessió.", planta_x: "Creix amb cada setmana activa seguida.", planta_sig: "Canvia a les {n} setmanes.", planta_fin: "En flor: dotze setmanes actives seguides.", vitrina: "Les vostres medalles", m_racha: "setmanes seguides", m_racha1: "setmana seguida", m_ses: "sessions", m_ok: "setmanes amb l'objectiu", m_ok1: "setmana amb l'objectiu", lograda: "aconseguida", falta: "en porta {n}", aqui: "Aquí es pintarà la primera sessió.", obj: "objectiu" },
  gl: { ejercicios: "Exercicios", minutos: "Minutos", hora: "Mellor hora", cualquiera: "Calquera", planta: "A súa planta", planta0: "Plántase coa súa primeira sesión.", planta_x: "Medra con cada semana activa seguida.", planta_sig: "Cambia ás {n} semanas.", planta_fin: "En flor: doce semanas activas seguidas.", vitrina: "As súas medallas", m_racha: "semanas seguidas", m_racha1: "semana seguida", m_ses: "sesións", m_ok: "semanas co obxectivo", m_ok1: "semana co obxectivo", lograda: "conseguida", falta: "leva {n}", aqui: "Aquí pintarase a súa primeira sesión.", obj: "obxectivo" },
  eu: { ejercicios: "Ariketak", minutos: "Minutuak", hora: "Ordurik onena", cualquiera: "Edozein", planta: "Zure landarea", planta0: "Lehen saioarekin landatzen da.", planta_x: "Jarraian aktibo egindako aste bakoitzarekin hazten da.", planta_sig: "{n} astera aldatzen da.", planta_fin: "Loretan: hamabi aste aktibo jarraian.", vitrina: "Zure dominak", m_racha: "aste jarraian", m_racha1: "aste jarraian", m_ses: "saio", m_ok: "aste helburuarekin", m_ok1: "aste helburuarekin", lograda: "lortuta", falta: "{n} orain arte", aqui: "Hemen margotuko da zure lehen saioa.", obj: "helburua" },
};
const tx = textos(TXT);
let diaPlan = null; // día seleccionado en la tira semanal (ISO)
function lunesDe(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
/** Etapa de la planta según las semanas activas seguidas: 1, 4, 8 y 12 (937). */
export const etapaPlanta = (semanas) => (semanas >= 12 ? 4 : semanas >= 8 ? 3 : semanas >= 4 ? 2 : 1);
/** Medallas en tres materiales: semanas activas seguidas (la mejor racha), sesiones y semanas con el objetivo cumplido (936). */
export const MEDALLAS = [["racha", [4, 8, 12]], ["ses", [10, 25, 50]], ["ok", [1, 4, 12]]];
const FIG = { racha: "M12 21c-3.6 0-6-2.3-6-5.4 0-3.3 2.6-4.7 3.4-8.1 2.4 1 3.3 2.9 3.2 4.5.9-.5 1.3-1.3 1.4-2.2 2.5 1.6 4 3.7 4 5.9 0 3.1-2.4 5.3-6 5.3z", ses: "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12", ok: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.2l2.8 2.8L16.2 9.5" };
function medalla(k, i, meta, valor) {
  const ok = valor >= meta, un = meta === 1 ? tx(`m_${k}1`) : tx("m_" + k), mat = ["lavanda", "plata", "oro"][i];
  return `<li class="med ${ok ? "ok m-" + mat : ""}"><svg viewBox="0 0 64 72" aria-hidden="true" focusable="false"><path class="cinta" d="M20 2h10l6 16H26zM44 2H34l-6 16h10z"/><circle class="canto" cx="32" cy="43" r="26"/><circle class="cara" cx="32" cy="43" r="21"/><g transform="translate(18.5 29.5) scale(1.125)"><path class="fig" d="${FIG[k]}"/></g></svg><b>${meta}</b><span>${un}</span><small>${ok ? tx("lograda") : tx("falta", { n: valor })}</small></li>`;
}
export function vitrina({ racha, mejor, sesiones, cumplidas }) {
  const v = { racha: mejor, ses: sesiones, ok: cumplidas }, e = etapaPlanta(racha), sig = [4, 8, 12].find((n) => n > racha);
  return `<section class="vitrina"><div class="planta${racha ? "" : " semilla"}"><img src="assets/img/racha-${e}.webp" alt="" width="336" height="414" loading="lazy" decoding="async"><div><h4>${tx("planta")}</h4><p>${!racha ? tx("planta0") : racha >= 12 ? tx("planta_fin") : `${tx("planta_x")} ${tx("planta_sig", { n: sig })}`}</p></div></div>
    <h4>${tx("vitrina")}</h4><ul class="medallas">${MEDALLAS.flatMap(([k, ms]) => ms.map((m, i) => [k, i, m])).sort((a, b) => a[1] - b[1]).map(([k, i, m]) => medalla(k, i, m, v[k])).join("")}</ul></section>`;
}

/** Tendencia de las últimas 8 semanas: barras redondeadas, la de ahora resaltada y el objetivo en línea punteada (939). */
function tendenciaSemanas(diario, objMin) {
  const sem = minutosPorSemana(diario, 8);
  if (!sem.some((x) => x.min)) return "";
  const max = Math.max(objMin * 1.12, ...sem.map((x) => x.min)), act = sem[sem.length - 1].min, ant = sem[sem.length - 2]?.min || 0, dif = act - ant;
  const txt = !ant && act ? t("tend.primera") : dif > 0 ? t("tend.mas", { n: dif }) : dif < 0 ? t("tend.menos", { n: -dif }) : t("tend.igual"), H = 74, y = (m) => 80 - (m / max) * H;
  return `<div class="tend-cab"><h4>${t("tend.titulo")}</h4><span class="${dif > 0 ? "t-ok" : dif < 0 ? "t-menos" : ""}">${dif ? `<i aria-hidden="true">${dif > 0 ? "↑" : "↓"}</i> ` : ""}${txt}</span><small class="tend-ley"><i aria-hidden="true"></i>${objMin} min · ${tx("obj")}</small></div>
    <svg class="tend" viewBox="0 0 320 98" role="img" aria-label="${t("tend.titulo")}: ${sem.map((x) => x.min).join(", ")} min"><line x1="0" x2="320" y1="${y(objMin).toFixed(1)}" y2="${y(objMin).toFixed(1)}" class="linea-obj"/>${sem.map((x, i) => { const h = Math.max(4, (x.min / max) * H), cx = i * 40 + 20; return `<rect x="${cx - 11}" y="${(80 - h).toFixed(1)}" width="22" height="${h.toFixed(1)}" rx="${Math.min(11, h / 2).toFixed(1)}" class="${x.min >= objMin ? "obj" : x.min ? "con" : "sin"}${i === sem.length - 1 ? " ahora" : ""}"><title>${x.desde}: ${x.min} min</title></rect><text x="${cx}" y="95" class="${i === sem.length - 1 ? "g" : ""}">${x.min || ""}</text>`; }).join("")}</svg>`;
}

/** Lo que se ha cumplido por primera vez esta semana: el anillo destella y, con los tres, chispas (927, 928). Se recuerda para no repetirlo. */
function festejar(cab, r, o, lunes) {
  let g = {}; try { g = JSON.parse(localStorage.getItem("medex.anillos") || "{}"); } catch { /* sin almacenamiento */ }
  if (g.lunes !== lunes) g = { lunes, ya: [] };
  const ahora = [["a1", r.min >= o.min], ["a2", r.fuerza >= o.fuerza], ["a3", r.equilibrio >= o.equilibrio]].filter((x) => x[1]).map((x) => x[0]), nuevos = ahora.filter((k) => !g.ya.includes(k));
  if (!nuevos.length) return;
  for (const k of nuevos) cab.querySelector(`.anillos .v.${k}`)?.classList.add("recien");
  document.dispatchEvent(new CustomEvent("pa-tacto", { detail: "completar" }));
  if (ahora.length === 3) document.dispatchEvent(new CustomEvent("pa-chispas", { detail: cab }));
  try { localStorage.setItem("medex.anillos", JSON.stringify({ lunes, ya: ahora })); } catch { /* sin almacenamiento */ }
}

export function pintar(cont, A) {
  const { hoyISO, icono, mini, glosar, estado, sesionDe, registrarSesion, celebrar, toast, guardar, render, res, ctx } = A;
  const diario = A.leerDiario(), fragil = A.esFragil(), plan = A.planActual();
  // con el programa de 12 semanas en marcha, el objetivo de la semana es el suyo; la racha y el mapa siguen con el objetivo de salud
  const oficial = objetivoSemanal({ fragil }), objProg = A.objetivoPrograma(), obj = objProg ? { min: objProg.min, sesiones: objProg.ses } : oficial;
  const lunes = lunesDe(), hoy = hoyISO(), dias = [...Array(7)].map((_, i) => { const d = new Date(lunes); d.setDate(lunes.getDate() + i); return d; });
  const semana = diario.filter((x) => { const d = new Date(x.fecha + "T12:00"); return d >= lunes && d < new Date(lunes.getTime() + 7 * 864e5); });
  const minSem = semana.reduce((n, x) => n + (x.min || 0), 0), nSem = semana.length, racha = rachaSemanas(diario, oficial.min), prog = progresion(diario);
  if (!diaPlan) diaPlan = hoy;
  const sel = dias.find((d) => hoyISO(d) === diaPlan) || new Date(), tipoSel = plan[sel.getDay()] || "descanso", esHoy = hoyISO(sel) === hoy;
  const hechoSel = diario.filter((x) => x.fecha === hoyISO(sel)), minAer = fragil ? 10 : 30, sesDe = (tipo) => (tipo === "descanso" ? null : sesionDe(tipo, { fragil, minutosAer: minAer })), ses = sesDe(tipoSel);
  const P = prescripcion(res, ctx), franja = ses ? A.franjaHoy() : null;
  const fmtDia = (d) => d.toLocaleDateString(idioma(), { weekday: "short" }).replace(".", "");
  const sec = document.createElement("section"); sec.className = "plan";
  sec.innerHTML = `
    <div class="plan-cab con-anillos"><div class="anillos-caja"></div><div class="plan-obj"><h3>${t("plan.objetivo")}</h3><p>${t("plan.objetivo_txt", { m: obj.min, s: obj.sesiones })}</p></div></div>
    <div class="metas-plan" hidden></div>
    <div class="prg-plan">${A.prg?.leer() ? A.prg.tarjeta({ obj: objProg, hechas: nSem }) : A.hayPrograma ? "" : `<div class="aprende-tile prg-tile">${mini(0, "12", "puntos")}<span><b>${t("prg.tile")}</b><small>${t("prg.tile_txt")}</small></span><button type="button" class="btn-sec sm" data-programa="" aria-label="${t("prg.empezar")}: ${t("prg.tile")}">${t("prg.empezar")}</button></div>`}</div>
    <div class="tira" role="group" aria-label="${t("hoy.esta_semana")}">${dias.map((d) => { const iso = hoyISO(d), tipo = plan[d.getDay()] || "descanso", min = diario.filter((x) => x.fecha === iso).reduce((n, x) => n + (x.min || 0), 0), prev = sesDe(tipo)?.min || 20; const clase = ["dia", iso === hoy ? "hoy" : "", iso < hoy ? "pasado" : "", iso === diaPlan ? "sel" : "", min ? "hecho" : "", tipo === "descanso" ? "descanso" : ""].filter(Boolean).join(" "); return `<button type="button" class="${clase}" data-iso="${iso}" aria-pressed="${iso === diaPlan}"><span class="d">${fmtDia(d)}</span>${mini(min / prev, "")}<span class="n">${d.getDate()}</span><span class="tipo">${{ aerobico: t("sesion.aerobico"), fuerza: t("sesion.fuerza"), fuerza_eq: t("plan.fuerza_eq_corto"), descanso: t("plan.descanso_corto") }[tipo]}</span>${min ? `<span class="ok">✓</span>` : ""}</button>`; }).join("")}</div>
    <div class="plan-dia billete">
      <div class="bi-cab"><img class="plan-banda" src="${A.imgHoy(tipoSel === "equilibrio" ? "fuerza_eq" : tipoSel)}" alt="" width="960" height="480" loading="lazy" decoding="async">
        <div class="plan-dia-cab"><h3>${sel.toLocaleDateString(idioma(), { weekday: "long", day: "numeric", month: "long" })}${esHoy ? ` · ${t("hoy.titulo").toLowerCase()}` : ""}</h3>${hechoSel.length ? `<span class="chip chip-ok">${t("plan.hecho", { m: hechoSel.reduce((n, x) => n + (x.min || 0), 0) })}</span>` : ""}</div>
        <p class="plan-dia-tit"><b>${ses ? ses.titulo : t("plan.descanso_corto")}</b></p></div>
      ${ses ? `
        <dl class="bi-datos"><div><dt>${tx("minutos")}</dt><dd>${ses.min}</dd></div><div><dt>${tx("ejercicios")}</dt><dd>${ses.bloques.length}</dd></div><div><dt>${tx("hora")}</dt><dd>${franja ? franja.replace(/:00/g, "") + " h" : tx("cualquiera")}</dd></div></dl>
        <div class="acciones"><button type="button" class="btn" id="btn-sesion">${icono("reanudar")} ${esHoy ? t("plan.empezar") : t("plan.ver_sesion")}</button><button type="button" class="btn-sec" id="btn-marcar">${t("plan.marcar")}</button><button type="button" class="btn-sec" id="btn-hoja-sesion">${t("hoja.imprimir")}</button></div>
        <i class="bi-corte" aria-hidden="true"></i>
        <ol class="bloques con-picto">${ses.bloques.map((b, i) => A.bloqueHtml(b, i)).join("")}</ol>
        <p class="plan-fitt">${glosar(tipoSel === "aerobico" ? P.aer.int : P.fue.int)}</p>`
      : `<p class="vacio">${t("plan.descanso_txt")}</p>`}
      <p class="rato-enlaces"><button type="button" class="btn-sec sm" data-abre="rato">${t("rato.btn")}</button><button type="button" class="btn-sec sm" data-abre="rato" data-arg="pildoras">${t("rato.pildoras")}</button><button type="button" class="btn-sec sm" data-abre="paseo">${t("paseo.btn")}</button><button type="button" class="btn-sec sm" data-abre="dolor">${t("dolor.btn")}</button>${diario.length && Date.now() - new Date(diario.at(-1).fecha + "T12:00") >= 10 * 864e5 ? `<button type="button" class="btn-sec sm" data-abre="vuelta">${t("vuelta.btn")}</button>` : ""}</p>
    </div>
    <details class="bloque mis-dias"${estado.secciones?.misdias ? " open" : ""}><summary><span class="sub-label">${t("plan.dias")} <span class="dias-resumen">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<b class="${estado.plan.dias.includes(d) ? "on" : "off"}">${new Date(2024, 0, 7 + d).toLocaleDateString(idioma(), { weekday: "narrow" })}</b>`).join("")}</span></span><span class="flecha" aria-hidden="true">⌄</span></summary>
      <div class="dias-chips" role="group" aria-label="${t("plan.dias")}">${[1, 2, 3, 4, 5, 6, 0].map((d) => { const on = estado.plan.dias.includes(d), nombre = new Date(2024, 0, 7 + d).toLocaleDateString(idioma(), { weekday: "short" }).replace(".", ""); return `<button type="button" class="chip chip-btn${on ? " activo" : ""}" data-dia="${d}" aria-pressed="${on}">${nombre}</button>`; }).join("")}<button type="button" class="btn-sec sm" data-dias="tipo">${t("plan.restablecer")}</button></div>
      <small>${t("plan.dias_nota")}</small>
      ${"Notification" in window ? `<div class="aviso-plan"><label class="check"><input type="checkbox" id="aviso-on"${A.leerAviso().on ? " checked" : ""}> <span>${t("aviso.toggle")}</span></label><label class="aviso-hora"><span>${t("aviso.hora")}</span><input type="time" id="aviso-hora" value="${A.leerAviso().hora}"></label><small class="muted">${t("aviso.nota")}</small></div>` : ""}
    </details>
    <div class="plan-prog ${prog.clave}"><b>${t("prog.titulo")}</b> ${t("prog." + prog.clave, { n: prog.n, r: prog.rpe || "" })}</div>
    <div class="mapa-semanas" hidden></div>
    <div class="tendencia">${tendenciaSemanas(diario, obj.min)}</div>
    <div class="vitrina-plan" hidden></div>
    <div class="aprende-tile"><span class="apr-ic-t" aria-hidden="true">?</span><span><b>${t("apr.tile")}</b><small class="apr-n">${t("apr.tile_n", { n: A.leccionesHechas() })}</small></span><button type="button" class="btn-sec sm" data-aprende="">${t("apr.abrir")}</button></div>
    <div class="aprende-tile bib-tile"><span class="apr-ic-t" aria-hidden="true">${icono("cambiar")}</span><span><b>${t("bib.tile")}</b><small>${t("bib.tile_n")}</small></span><button type="button" class="btn-sec sm" data-biblioteca="" aria-label="${t("apr.abrir")}: ${t("bib.tile")}">${t("apr.abrir")}</button></div>
    ${A.tileSft()}
    <div class="acciones"><button type="button" class="btn-sec sm" id="btn-cal2">${icono("calendario")} ${t("plan.calendario")}</button><button type="button" class="btn-sec sm" id="btn-semana-wa">${icono("whatsapp")} ${t("plan.compartir_semana")}</button><button type="button" class="btn-sec sm" id="btn-mes" data-mes="">${icono("calendario")} ${t("mes.btn")}</button>${constantesRelevantes(res, ctx).length || diario.some((x) => x.const) ? `<button type="button" class="btn-sec sm" id="btn-constantes" data-constantes="">${icono("grafica")} ${t("ct.btn")}</button>` : ""}<button type="button" class="btn-sec sm" id="btn-diario-csv">${icono("guardar")} ${t("diario.csv")}</button></div>
    <p class="esencial-nota">${t("plan.nota")}</p>`;
  cont.append(sec);
  // Tres anillos (moverse, fuerza, equilibrio), racha amable, mapa de 12 semanas, planta y medallas (js/semana.js)
  A.cargarSemana().then((S) => {
    if (!sec.isConnected) return;
    const l = S.lunesDe(), r = S.resumen(diario, l, new Date(l.getFullYear(), l.getMonth(), l.getDate() + 7)), o = S.objetivos({ fragil, eq: P.eq.n }), minOficial = o.min, ra = S.rachaAmable(diario, minOficial);
    if (objProg) o.min = objProg.min;
    const cab = sec.querySelector(".plan-cab");
    cab.innerHTML = `<div class="anillos-caja">${S.htmlAnillos(r, o)}</div>
      <div class="plan-obj"><h3>${t("plan.objetivo")} <button type="button" class="btn-ayuda" data-ayuda="semana" aria-label="${t("sem.ayuda_aria")}">?</button></h3>${S.htmlLeyenda(r, o)}<p class="plan-racha">${S.textoRacha(ra)}</p><button type="button" class="btn-sec sm ds-btn" data-dosis="">${icono("grafica")} ${t("ds.btn")}</button></div>`;
    const m = sec.querySelector(".mapa-semanas"), mapa = S.mapaSemanas(diario, minOficial), vacio = !mapa.some((w) => w.min);
    m.innerHTML = `<h4 class="m12-tit">${t("sem.mapa")}</h4>${S.htmlMapa(mapa)}`; m.hidden = false; S.activarMapa(m);
    if (vacio) { m.classList.add("fantasma"); m.querySelector(".m12-dato").textContent = tx("aqui"); } // 930: sin datos, un ejemplo en punteado
    const v = sec.querySelector(".vitrina-plan"); v.innerHTML = vitrina({ racha: ra.semanas, mejor: ra.mejor, sesiones: diario.length, cumplidas: S.mapaSemanas(diario, minOficial, new Date(), 104).filter((w) => w.cumplida).length }); v.hidden = false;
    festejar(cab, r, o, hoyISO(l));
  }).catch(() => { A.cargarSemana.p = null; });
  // «Mis metas» arriba del plan e insignias en los ejercicios del día que las trabajan
  Promise.all([A.cargarMetas(), A.cargarPruebas()]).then(([M, S]) => {
    if (!sec.isConnected) return;
    const c = A.ctxMetas(S), box = sec.querySelector(".metas-plan");
    box.innerHTML = M.tarjeta(c, { recien: A.metaRecien() }); box.hidden = false;
    M.insignias(sec.querySelector(".plan-dia"), c);
  }).catch(() => { A.cargarMetas.p = null; });
  { const tira = sec.querySelector(".tira"); A.centrarEnFila(tira, tira.querySelector(".dia.sel") || tira.querySelector(".dia.hoy")); A.bordesDesplazables(tira); } // mejora 201
  sec.querySelectorAll(".tira .dia").forEach((b) => b.addEventListener("click", () => { if (diaPlan === b.dataset.iso) return; A.conTransicion("vt-dia", () => { diaPlan = b.dataset.iso; render(); }); })); // mejoras 693-694
  sec.querySelectorAll(".dias-chips [data-dia]").forEach((b) => b.addEventListener("click", () => {
    const d = Number(b.dataset.dia), set = new Set(estado.plan.dias);
    if (set.has(d)) { if (set.size === 1) { toast(t("plan.dias_min"), { ms: 3000 }); return; } set.delete(d); } else set.add(d);
    estado.plan = { dias: [...set] }; guardar(); render();
  }));
  sec.querySelector(".mis-dias").addEventListener("toggle", (ev) => { (estado.secciones ||= {}).misdias = ev.target.open; });
  sec.querySelector("#aviso-on")?.addEventListener("change", async (ev) => {
    if (ev.target.checked) { const ok = await A.pedirPermisoAviso(); if (!ok) { ev.target.checked = false; toast(t("aviso.permiso_no"), { ms: 6000 }); return; } }
    A.escribirAviso({ ...A.leerAviso(), on: ev.target.checked }); A.programarAviso(); toast(t(ev.target.checked ? "aviso.activado" : "aviso.desactivado"), { ms: 3000 });
  });
  sec.querySelector("#aviso-hora")?.addEventListener("change", (ev) => { A.escribirAviso({ ...A.leerAviso(), hora: ev.target.value || "18:00" }); A.programarAviso(); });
  sec.querySelector('[data-dias="tipo"]').addEventListener("click", () => { estado.plan = { dias: [1, 2, 3, 4, 5, 6] }; guardar(); render(); });
  sec.querySelector("#btn-diario-csv").addEventListener("click", A.exportarDiarioCsv);
  A.activarVariantes(sec);
  sec.querySelector("#btn-sesion")?.addEventListener("click", () => A.abrirSesion(tipoSel, hoyISO(sel)));
  sec.querySelector("#btn-hoja-sesion")?.addEventListener("click", () => A.imprimirSesion(tipoSel));
  sec.querySelector("#btn-marcar")?.addEventListener("click", () => { registrarSesion({ fecha: hoyISO(sel), tipo: tipoSel, min: ses.min, rpe: 5, sintomas: [] }); celebrar(); });
  sec.querySelector("#btn-cal2").addEventListener("click", () => document.querySelector("#btn-calendario").click());
  sec.querySelector("#btn-semana-wa").addEventListener("click", async () => {
    const txt = `*${t("meta.titulo")}* · ${t("plan.semana_txt", { n: nSem, m: minSem, o: obj.min })}${racha ? " · " + t("plan.racha", { n: racha }) : ""}\n${dias.map((d) => `${fmtDia(d)} ${diario.some((x) => x.fecha === hoyISO(d)) ? "✅" : (plan[d.getDay()] === "descanso" ? "—" : "·")}`).join("  ")}\n${t("compartir.pie")}`;
    if (navigator.share) { try { await navigator.share({ text: txt }); return; } catch { /* cancelado */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank", "noopener");
  });
}
