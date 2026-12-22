/* «En pocas palabras» (tercera tanda, 3 y 4): cada medicamento de la lista en tres frases de lectura fácil. Para qué sirve, qué notará al
   moverse y qué hacer. Se puede escuchar, imprimir en grande y consultar cualquier otro medicamento. Los textos salen de js/faciltxt.js
   (generado por scripts/facil.py); los que Pelayo aún no ha revisado llevan la marca de borrador. */
import { idioma } from "./i18n.js?v=202612221420";
import { buscar } from "./engine.js?v=202612221420";
import { textos, esc, ventana, borrador } from "./ventana.js?v=202612221420";
import { FACIL, REVISADAS } from "./faciltxt.js?v=202612221420";

const TXT = {
  es: { titulo: "En pocas palabras", intro: "Cada medicamento, en tres frases.", para: "Para qué sirve", nota: "Qué notará al moverse", haga: "Qué hacer", oir: "Escuchar", parar: "Parar", oir_todo: "Escuchar todo", imprimir: "Imprimir en grande", otro: "¿Otro medicamento?", otro_ph: "Escriba su nombre", nada: "No lo encuentro. Pruebe con el nombre de la caja.", vacio: "Todavía no hay medicamentos en su lista. Escriba uno aquí debajo.", mas: "Ver la información completa", pie: "No deje ni cambie ningún medicamento por su cuenta. Pregunte a su médico o a su farmacéutico.", libre: "Este no está en la base. Pregunte a su farmacéutico." },
  en: { titulo: "In a few words", intro: "Each medicine, in three sentences.", para: "What it is for", nota: "What you will notice when moving", haga: "What to do", oir: "Listen", parar: "Stop", oir_todo: "Listen to all", imprimir: "Print in large type", otro: "Another medicine?", otro_ph: "Type its name", nada: "I cannot find it. Try the name on the box.", vacio: "There are no medicines in your list yet. Type one below.", mas: "See the full information", pie: "Do not stop or change any medicine on your own. Ask your doctor or pharmacist.", libre: "This one is not in the database. Ask your pharmacist." },
  ca: { titulo: "En poques paraules", intro: "Cada medicament, en tres frases.", para: "Per a què serveix", nota: "Què notareu en moure-us", haga: "Què cal fer", oir: "Escolta", parar: "Atura", oir_todo: "Escolta-ho tot", imprimir: "Imprimeix en gran", otro: "Un altre medicament?", otro_ph: "Escriviu-ne el nom", nada: "No el trobo. Proveu amb el nom de la capsa.", vacio: "Encara no hi ha medicaments a la vostra llista. Escriviu-ne un aquí sota.", mas: "Veure la informació completa", pie: "No deixeu ni canvieu cap medicament pel vostre compte. Pregunteu al vostre metge o farmacèutic.", libre: "Aquest no és a la base. Pregunteu al vostre farmacèutic." },
  gl: { titulo: "En poucas palabras", intro: "Cada medicamento, en tres frases.", para: "Para que serve", nota: "Que notará ao moverse", haga: "Que facer", oir: "Escoitar", parar: "Parar", oir_todo: "Escoitar todo", imprimir: "Imprimir en grande", otro: "Outro medicamento?", otro_ph: "Escriba o seu nome", nada: "Non o atopo. Probe co nome da caixa.", vacio: "Aínda non hai medicamentos na súa lista. Escriba un aquí debaixo.", mas: "Ver a información completa", pie: "Non deixe nin cambie ningún medicamento pola súa conta. Pregunte ao seu médico ou farmacéutico.", libre: "Este non está na base. Pregunte ao seu farmacéutico." },
  eu: { titulo: "Hitz gutxitan", intro: "Sendagai bakoitza, hiru esalditan.", para: "Zertarako balio du", nota: "Zer nabarituko duzu mugitzean", haga: "Zer egin", oir: "Entzun", parar: "Gelditu", oir_todo: "Entzun dena", imprimir: "Inprimatu handian", otro: "Beste sendagairen bat?", otro_ph: "Idatzi izena", nada: "Ez dut aurkitzen. Saiatu kutxako izenarekin.", vacio: "Oraindik ez dago sendagairik zure zerrendan. Idatzi bat hemen behean.", mas: "Ikusi informazio osoa", pie: "Ez utzi eta ez aldatu sendagairik zure kabuz. Galdetu zure medikuari edo farmazialariari.", libre: "Hau ez dago datu-basean. Galdetu zure farmazialariari." },
};
export const tx = textos(TXT);
const IC = { para: "M7.1 3.1a5 5 0 0 1 7 0l6.8 6.8a5 5 0 0 1-7 7L7.1 10.1a5 5 0 0 1 0-7zM10.500 13.500l7-7", nota: "M13 4.500a1.500 1.500 0 1 1 0 .1M12 8l-3 4 3 2.500V20M12 8l3 2.500 3-.5M9 12l-2 7", haga: "M4 12.500l5 5L20 6.500" };
/** Junta los medicamentos de la misma familia: { clase, nombres }. */
export function fichas(meds, indice) { const m = new Map(); for (const x of meds) { const r = indice.porId.get(x.pid); if (!r) continue; const k = r.clase.id, f = m.get(k) || { clase: k, pid: x.pid, nombres: [] }; if (!f.nombres.includes(r.principio.nombre)) f.nombres.push(r.principio.nombre); m.set(k, f); } return [...m.values()].filter((f) => FACIL[f.clase]); }
const CSS = `
.fc-l { display: grid; gap: 14px; margin: 0 0 16px; }
.fc-t { padding: 16px; border: 1.5px solid var(--line-strong); border-radius: var(--r-md); background: var(--surface); }
.vn-dlg .fc-t h3 { margin: 0 0 6px; font-family: inherit; font-size: var(--t6); font-weight: 800; line-height: 1.2; letter-spacing: 0; text-transform: none; color: var(--fg); } .vn-dlg .fc-t h3::after { display: none; } .fc-t dl { margin: 10px 0 0; display: grid; gap: 14px; }
.fc-t dt { display: flex; align-items: center; gap: 8px; font-weight: 700; color: var(--accent-deep, var(--accent)); } .fc-t dt svg { width: 26px; height: 26px; }
.fc-t dd { margin: 4px 0 0 34px; font-size: var(--t5); line-height: 1.5; } .fc-t.leyendo { outline: 3px solid var(--accent); outline-offset: 2px; }
.fc-b { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 14px; } .fc-pie { font-size: var(--t4); font-weight: 600; } .fc-otro { display: grid; gap: 6px; margin: 0 0 10px; } .fc-otro input { width: 100%; font-size: var(--t5); }
#fc-hoja { display: none; }
@media print { body.fc-imprime > *:not(#fc-hoja) { display: none !important; } body.fc-imprime #fc-hoja { display: block !important; color: #000; background: #fff; } #fc-hoja h1 { font-size: 24pt; margin: 0 0 6pt; } #fc-hoja section { break-inside: avoid; border: 1.5pt solid #000; border-radius: 8pt; padding: 10pt 12pt; margin: 0 0 12pt; } #fc-hoja h2 { font-size: 21pt; margin: 0 0 4pt; } #fc-hoja p { font-size: 16pt; line-height: 1.4; margin: 5pt 0; } }
`;
let V = null, A = null, extra = null, leyendo = 0;
const icono = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[k]}"/></svg>`;
const puedeOir = () => "speechSynthesis" in window;
const lista = () => [...(extra ? fichas([{ pid: extra }], A.indice) : []), ...fichas(A.medsActivos(), A.indice)].filter((f, i, l) => l.findIndex((x) => x.clase === f.clase) === i);
const tarjeta = (f) => { const [p, n, h] = FACIL[f.clase]; return `<article class="fc-t" data-clase="${f.clase}"><h3>${esc(f.nombres.join(", "))}</h3>${REVISADAS.has(f.clase) ? "" : borrador()}<dl><div><dt>${icono("para")}${tx("para")}</dt><dd>${p}</dd></div><div><dt>${icono("nota")}${tx("nota")}</dt><dd>${n}</dd></div><div><dt>${icono("haga")}${tx("haga")}</dt><dd>${h}</dd></div></dl><div class="vn-acc">${puedeOir() ? `<button type="button" class="btn-sec" data-a="oir" data-c="${f.clase}">${tx("oir")}</button>` : ""}<button type="button" class="btn-sec" data-a="mas" data-pid="${f.pid}">${tx("mas")}</button></div></article>`; };
function pintar() {
  const L = lista(), libres = (A.estado.meds || []).filter((m) => m.libre);
  V.cu.innerHTML = `<p class="vn-intro">${tx("intro")}</p>${L.length > 1 ? `<div class="fc-b">${puedeOir() ? `<button type="button" class="btn" data-a="todo">${tx("oir_todo")}</button>` : ""}<button type="button" class="btn-sec" data-a="imprimir">${tx("imprimir")}</button></div>` : ""}
    <div class="fc-otro"><label for="fc-q">${tx("otro")}</label><input class="vn-campo" id="fc-q" type="search" autocomplete="off" placeholder="${tx("otro_ph")}"></div><div id="fc-r" class="fc-b" role="status"></div>
    <div class="fc-l">${L.map(tarjeta).join("")}${libres.map((m) => `<article class="fc-t"><h3>${esc(m.nombre)}</h3><p>${tx("libre")}</p></article>`).join("")}</div>${L.length ? `<p class="fc-pie">${tx("pie")}</p>` : `<p>${tx("vacio")}</p>`}`;
}
const LENGUA = { es: "es-ES", en: "en-GB", ca: "es-ES", gl: "es-ES", eu: "es-ES" }; // el contenido clínico está en español salvo en inglés
export const guion = (f) => `${f.nombres.join(" y ")}. ${tx("para")}: ${FACIL[f.clase][0]} ${tx("nota")}: ${FACIL[f.clase][1]} ${tx("haga")}: ${FACIL[f.clase][2]}`;
function callar() { leyendo++; if (puedeOir()) speechSynthesis.cancel(); V?.cu.querySelectorAll(".leyendo").forEach((x) => x.classList.remove("leyendo")); V?.cu.querySelectorAll("[data-a=oir]").forEach((b) => { b.textContent = tx("oir"); }); const t = V?.cu.querySelector("[data-a=todo]"); if (t) t.textContent = tx("oir_todo"); }
function leer(L) {
  callar(); const yo = leyendo, sig = (i) => { if (yo !== leyendo) return; V.cu.querySelectorAll(".leyendo").forEach((x) => x.classList.remove("leyendo")); if (i >= L.length) { callar(); return; }
    const c = V.cu.querySelector(`[data-clase="${L[i].clase}"]`); c?.classList.add("leyendo"); if (L.length > 1) c?.scrollIntoView({ block: "center" }); const b = c?.querySelector("[data-a=oir]"); if (b) b.textContent = tx("parar");
    const u = new SpeechSynthesisUtterance(guion(L[i])); u.lang = LENGUA[idioma()] || "es-ES"; u.rate = 0.88; u.onend = () => sig(i + 1); u.onerror = () => { if (yo === leyendo) callar(); }; speechSynthesis.speak(u); };
  if (L.length > 1) { const t = V.cu.querySelector("[data-a=todo]"); if (t) t.textContent = tx("parar"); } sig(0);
}
function imprimir() {
  let h = document.querySelector("#fc-hoja"); if (!h) { h = document.createElement("div"); h.id = "fc-hoja"; document.body.append(h); }
  h.innerHTML = `<h1>${tx("titulo")}</h1>${lista().map((f) => `<section><h2>${esc(f.nombres.join(", "))}</h2><p><b>${tx("para")}:</b> ${FACIL[f.clase][0]}</p><p><b>${tx("nota")}:</b> ${FACIL[f.clase][1]}</p><p><b>${tx("haga")}:</b> ${FACIL[f.clase][2]}</p>${REVISADAS.has(f.clase) ? "" : borrador()}</section>`).join("")}<p><b>${tx("pie")}</b></p><p>Pauta Activa · fuerzabasadaenevidencia.com</p>`;
  document.body.classList.add("fc-imprime"); const fin = () => { document.body.classList.remove("fc-imprime"); removeEventListener("afterprint", fin); }; addEventListener("afterprint", fin); setTimeout(() => { try { window.print(); } catch { fin(); } }, 120);
}
function clic(ev, b) {
  const a = b.dataset.a;
  if (a === "oir" || a === "todo") { if (b.textContent === tx("parar")) return callar(); leer(a === "todo" ? lista() : lista().filter((f) => f.clase === b.dataset.c)); }
  else if (a === "imprimir") { V.d.close(); imprimir(); } else if (a === "mas") { V.d.close(); A.verFicha(b.dataset.pid); }
  else if (a === "elige") { extra = b.dataset.pid; pintar(); V.cu.querySelector(".fc-t")?.scrollIntoView({ block: "start" }); }
}
export function abrir(api, arg = null) {
  A = api;
  if (!V) { V = ventana({ id: "facil", css: CSS, clic, alCerrar: callar }); V.cu.addEventListener("input", (ev) => { if (ev.target.id !== "fc-q") return; const q = ev.target.value.trim(), r = V.cu.querySelector("#fc-r"); if (q.length < 2) { r.innerHTML = ""; return; } const v = new Set(), l = buscar(A.indice, q, 12).filter((e) => { const c = A.indice.porId.get(e.pid)?.clase.id; if (!FACIL[c] || v.has(e.pid)) return false; v.add(e.pid); return true; }).slice(0, 6); r.innerHTML = l.length ? l.map((e) => `<button type="button" class="chip chip-btn" data-a="elige" data-pid="${e.pid}">${esc(e.texto)}</button>`).join("") : `<span>${tx("nada")}</span>`; }); }
  extra = arg && A.indice.porId.has(arg) ? arg : null; pintar(); V.abre(tx("titulo"), A.cerrar());
}
