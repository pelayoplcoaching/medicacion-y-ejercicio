#!/usr/bin/env node
/* Pacientes inventados: miles de listas de medicación realistas (y al azar) pasadas por el motor para cazar fallos que
   una prueba escrita a mano no busca: textos rotos, avisos repetidos, consejos que chocan entre sí, listas corrientes que
   dan falsa «duplicidad», días sin ninguna hora buena para entrenar…
   Uso:  node scripts/pacientes.mjs [--n 4000] [--semilla 1] [--detalle]
   Sale con error si algún hallazgo es de los que no pueden pasar (GRAVES). Los demás se listan para mirarlos.
   Con --corto (el que usan las pruebas) mira menos y solo habla si falla.
   No hay datos de nadie: todo sale de un generador con semilla, así que el mismo número da siempre los mismos pacientes. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? Number(process.argv[i + 1]) : d; };
const N = arg("--n", 4000), DETALLE = process.argv.includes("--detalle");
const E = await import(pathToFileURL(path.join(ROOT, "app/js/engine.js")).href);
const lee = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, "app/data", f), "utf8"));
const kb = lee("kb.json"), ddiCurado = lee("ddi_curated.json"), ddi = fs.existsSync(path.join(ROOT, "app/data/ddi.json")) ? lee("ddi.json") : { pares: [] };
const indice = E.construirIndice(kb, []), datos = { kb, ddiCurado, ddi, indice };

let s = arg("--semilla", 1) >>> 0;
const azar = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const p = (x) => azar() < x, uno = (a) => a[Math.floor(azar() * a.length)];
const principios = [...indice.porId].filter(([pid, x]) => x.principio.id === pid).map(([pid]) => pid); // sin los nombres antiguos
const deClase = (id) => kb.clases.find((c) => c.id === id)?.principios.map((x) => x.id) || [];

// Qué suele tomar quien tiene cada cosa: [probabilidad de la situación según edad, condición de la app, familias o principios con su probabilidad]
const SITUACIONES = [
  { id: "hipertension", pr: (e) => (e < 40 ? 0.05 : e < 60 ? 0.35 : 0.65), da: [["ieca_ara2", 0.7], ["calcioantagonistas_dhp", 0.35], ["tiazidas", 0.35], ["betabloqueantes", 0.12], ["=doxazosina", 0.06]] },
  { id: "diabetes", pr: (e) => (e < 40 ? 0.03 : e < 60 ? 0.15 : 0.28), da: [["metformina", 0.75], ["isglt2", 0.35], ["idpp4", 0.2], ["aglp1", 0.2], ["sulfonilureas", 0.12], ["=insulina_basal", 0.25], ["=insulina_rapida", 0.1], ["=repaglinida", 0.05]] },
  { id: "insuficiencia_cardiaca", pr: (e) => (e < 60 ? 0.01 : e < 75 ? 0.06 : 0.18), da: [["betabloqueantes", 0.85], ["diureticos_asa", 0.8], ["=sacubitrilo_valsartan", 0.3], ["ahorradores_potasio", 0.5], ["=dapagliflozina", 0.5], ["digoxina", 0.1], ["ivabradina", 0.07]] },
  { id: "fibrilacion_auricular", pr: (e) => (e < 60 ? 0.01 : e < 75 ? 0.06 : 0.2), da: [["anticoagulantes", 0.95], ["betabloqueantes", 0.65], ["amiodarona", 0.12], ["=flecainida", 0.08], ["digoxina", 0.12]] },
  { id: "cardiopatia_isquemica", pr: (e) => (e < 50 ? 0.01 : 0.1), da: [["=aas", 0.85], ["=clopidogrel", 0.25], ["betabloqueantes", 0.75], ["estatinas", 0.95], ["ezetimiba_otros_lipidos", 0.35], ["nitratos", 0.2], ["=ranolazina", 0.08]] },
  { id: "epoc_asma", pr: () => 0.11, da: [["=laba_ics", 0.7], ["=lama", 0.4], ["=salbutamol", 0.7], ["=montelukast", 0.1]] },
  { id: "artrosis", pr: (e) => (e < 50 ? 0.04 : 0.4), da: [["paracetamol", 0.6], ["aines", 0.25], ["=aine_topico", 0.2], ["=tramadol", 0.15], ["metamizol", 0.2]] },
  { id: "osteoporosis", pr: (e) => (e < 55 ? 0.01 : 0.2), da: [["bifosfonatos", 0.7], ["=calcio_vitd", 0.7], ["=vitamina_d", 0.4]] },
  { id: "renal", pr: (e) => (e < 60 ? 0.02 : 0.16), da: [["alopurinol", 0.2], ["=finerenona", 0.05], ["=epoetina", 0.03]] },
  { id: "ictus", pr: (e) => (e < 60 ? 0.005 : 0.05), da: [["antiagregantes", 0.8], ["estatinas", 0.9]] },
  { id: "epilepsia", pr: () => 0.015, da: [["=levetiracetam", 0.5], ["=lamotrigina", 0.25], ["=valproato", 0.25]] },
  { id: "obesidad", pr: () => 0.2, da: [["=semaglutida", 0.06], ["orlistat", 0.02]] },
  { id: "cancer", pr: (e) => (e < 50 ? 0.01 : 0.05), da: [["hormonoterapia_cancer_mama", 0.3], ["=analogo_lhrh", 0.2]] },
];
const SUELTOS = [["estatinas", 0.35], ["ibp", 0.4], ["benzodiacepinas", 0.18], ["isrs_isrsn", 0.17], ["=mirtazapina", 0.04], ["=trazodona", 0.05], ["levotiroxina", 0.1], ["=tamsulosina", 0.08], ["anticolinergicos_urinarios", 0.05], ["antiepilepticos", 0.06], ["opioides", 0.06], ["=prednisona", 0.04], ["antihistaminicos_sedantes", 0.03], ["=betahistina", 0.04], ["fluoroquinolonas", 0.02], ["=amoxicilina", 0.03], ["=donepezilo", 0.03], ["=memantina", 0.02], ["=quetiapina", 0.04], ["=levodopa", 0.02], ["=magnesio_oral", 0.06], ["=creatina", 0.04], ["=omega3", 0.05], ["=anticonceptivo_combinado", 0.03], ["pde5", 0.05], ["=hierro_oral", 0.06], ["laxantes", 0.05], ["=melatonina", 0.06], ["=valeriana", 0.04]];
const elige = (k) => (k[0] === "=" ? [k.slice(1)] : deClase(k)).filter((x) => indice.porId.has(x));
function dosisDe(pid) {
  const u = indice.porId.get(pid).principio.umbral_mg?.alta;
  if (u == null) return { dosis: p(0.7) ? uno([1, 5, 10, 20, 40, 100, 500]) : null, tomas: uno([1, 1, 1, 2, 3]) };
  const f = /^mcg/.test(indice.porId.get(pid).principio.unidad || "") ? 1000 : 1;
  return { dosis: Math.round(u * f * uno([0.25, 0.5, 0.5, 1]) * 1000) / 1000, tomas: uno([1, 1, 2]) };
}
function realista() {
  const edad = Math.round(35 + azar() * 57), cond = new Set(), pids = new Set();
  const mete = (l) => { for (const [k, x] of l) if (p(x)) { const o = elige(k); if (!o.length) continue; if (k[0] !== "=" && o.some((y) => pids.has(y))) continue; pids.add(uno(o)); } };
  for (const x of SITUACIONES) if (p(x.pr(edad))) { cond.add(x.id); mete(x.da); }
  mete(SUELTOS);
  if (cond.has("renal") && p(0.2)) cond.add("renal_grave");
  if (cond.has("insuficiencia_cardiaca") && p(0.4)) cond.add("fevi_baja");
  if (edad > 75 && p(0.35)) cond.add("fragil"); else if (edad > 70 && p(0.3)) cond.add("prefragil");
  return { tipo: "realista", edad, caidas: edad > 65 && p(0.25), condiciones: cond, meds: [...pids].map((pid) => ({ pid, ...dosisDe(pid), aDemanda: p(0.05) })) };
}
const COND = ["epoc_asma", "marcapasos", "aneurisma_aorta", "prefragil", "embarazo", "fragil", "osteoporosis", "ictus", "nyha34", "cardiopatia_isquemica", "hipertension", "insuficiencia_cardiaca", "diabetes", "fevi_baja", "artrosis", "epilepsia", "hepatopatia", "obesidad", "renal_grave", "fibrilacion_auricular", "oxigeno", "renal", "cancer"];
const alAzar = () => ({ tipo: "azar", edad: p(0.9) ? Math.round(18 + azar() * 80) : null, caidas: p(0.3), condiciones: new Set(COND.filter(() => p(0.12))), meds: Array.from({ length: 1 + Math.floor(azar() * 14) }, () => { const pid = uno(principios); return { pid, ...dosisDe(pid), aDemanda: p(0.1) }; }) });

const hall = new Map(); // tipo → { n, claves: Map(clave → veces), ej }
const GRAVES = new Set(["fallo", "texto-roto", "esencial-vacio", "pulso-contradictorio", "aviso-repetido", "esencial-cortado", "esencial-repetido", "ninguna-hora-buena"]);
const anota = (tipo, clave, pac) => { const h = hall.get(tipo) || { n: 0, claves: new Map(), ej: pac }; h.n++; h.claves.set(clave, (h.claves.get(clave) || 0) + 1); hall.set(tipo, h); };
const ROTO = /undefined|\bNaN\b|\[object|\{[a-z_]*\}|null\b/;
const frases = (t) => t.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.length > 25);
let tomadas = 0;
function mira(pac) {
  const ctx = { edad: pac.edad, caidas: pac.caidas, condiciones: pac.condiciones };
  let res; try { res = E.evaluar(datos, pac.meds, ctx); } catch (e) { return anota("fallo", e.message, pac); }
  tomadas += res.items.length;
  const textos = [];
  for (const [amb, gs] of Object.entries(res.ambitos)) for (const g of gs) for (const r of g.reglas) textos.push({ de: g.item.principio.id, clase: g.item.clase.id, amb, t: r.texto, nivel: r.nivel });
  for (const c of res.combinadas) textos.push({ de: "+" + c.regla.id, amb: "comb", t: c.regla.titulo + ". " + c.texto, nivel: c.regla.nivel });
  for (const x of res.interacciones) textos.push({ de: x.a.principio.id + "+" + x.b.principio.id, amb: "ddi", t: x.efecto + " " + (x.accion || ""), nivel: x.nivel });
  for (const x of textos) if (ROTO.test(x.t)) anota("texto-roto", x.de + ": " + x.t.slice(0, 90), pac);
  // el mismo aviso dos veces para el mismo fármaco
  const porF = new Map(); for (const x of textos.filter((x) => x.amb !== "ddi")) for (const f of frases(x.t)) { const k = x.amb + "|" + x.de + "|" + f; if (porF.has(k) && pac.meds.filter((m) => m.pid === x.de).length < 2) anota("aviso-repetido", k.slice(0, 160), pac); porF.set(k, 1); }
  // guiarse por el pulso cuando algo lo invalida
  const zona = E.zonaIntensidad(res, ctx);
  if (zona.metodo === "rpe") for (const x of textos) for (const f of frases(x.t)) if (/(use|guíese por|vigile|mantenga|controle).{0,40}(pulso|frecuencia card)/i.test(f) && !/\bno (use|se guíe|sirve)|no sirve|no es fiable|en vez del pulso|desfibrilador|sensación de esfuerzo/i.test(x.t)) anota("pulso-y-farmaco", x.de + ": " + f.slice(0, 140), pac);
  if (zona.zonas && Object.values(zona.zonas).some(([a, b]) => a > b || b > 220 || a < 40)) anota("pulso-contradictorio", JSON.stringify(zona.zonas), pac);
  // beber mucho cuando hay insuficiencia cardíaca o riñón grave
  if (["insuficiencia_cardiaca", "nyha34", "renal_grave"].some((c) => pac.condiciones.has(c))) for (const x of textos) for (const f of frases(x.t)) if (/beba (mucha|abundante|al menos|2|dos)|2 litros|abundante agua|1,5 l|dos litros/i.test(f) && !/restric|salvo|si su médico|límite de líquidos/i.test(x.t)) anota("beber-con-corazon-o-rinon", x.de + ": " + f.slice(0, 150), pac);
  // lo esencial
  const es = E.loEsencial(res), alertas = res.resumen.alerta;
  if (alertas && !es.length) anota("esencial-vacio", "", pac);
  const te = es.map((x) => x.texto); if (new Set(te).size < te.length) anota("esencial-repetido", te.find((x, i) => te.indexOf(x) !== i).slice(0, 120), pac);
  for (const x of es) if (/…$/.test(x.texto)) anota("esencial-cortado", x.titulo + ": " + x.texto.slice(-60), pac);
  if (pac.tipo === "realista") {
    for (const x of res.interacciones) if (x.fuente === "duplicidad") anota("duplicidad-en-lista-corriente", [x.a.principio.id, x.b.principio.id].sort().join(" + "), pac);
    const v = E.ventanaEntrenamiento(indice, pac.meds); if (!v.mejores.length) anota("ninguna-hora-buena", pac.meds.map((m) => m.pid).sort().join(", ").slice(0, 160), pac);
    if (res.interacciones.length > 14) anota("mas-de-14-interacciones", String(res.interacciones.length), pac);
    if (res.interacciones.filter((x) => x.nivel === "mayor").length > 5) anota("mas-de-5-mayores", "", pac);
  }
  // una acción recomienda un fármaco que la propia lista desaconseja con otro
  const SUG = [["paracetamol", /\b(use|usar|prefiera|mejor|elija) paracetamol/i, "paracetamol"], ["ibuprofeno", /\b(use|usar|prefiera|elija) (un antiinflamatorio|ibuprofeno)/i, "ibuprofeno"]];
  for (const [n, re, pid] of SUG) for (const x of textos) if (re.test(x.t)) { const c = E.evaluar(datos, [...pac.meds.filter((m) => m.pid !== pid), { pid }], ctx).interacciones.find((y) => y.nivel === "mayor" && (y.a.principio.id === pid || y.b.principio.id === pid)); if (c) anota("recomienda-lo-que-choca", `${x.de} recomienda ${n}, que choca con ${c.a.principio.id === pid ? c.b.principio.id : c.a.principio.id}`, pac); }
  // chequeo previo y otras salidas
  for (const f of ["chequeoPrevio", "constantesRelevantes", "sintomasPosibles", "impactoPorFarmaco"]) { let o; try { o = JSON.stringify(E[f](res, ctx)); } catch (e) { anota("fallo", f + ": " + e.message, pac); continue; } if (/undefined|NaN/.test(o || "")) anota("texto-roto", f, pac); }
  try { if (ROTO.test(E.informeTexto(kb, res, ctx))) anota("texto-roto", "informeTexto", pac); } catch (e) { anota("fallo", "informeTexto: " + e.message, pac); }
}
// 1) cada principio, solo, a dosis baja y alta, con cada situación; 2) realistas; 3) al azar
for (const pid of principios) for (const dosis of [null, 0.001, 1e5]) for (const c of [null, ...COND]) mira({ tipo: "solo", edad: 72, caidas: c === "fragil", condiciones: new Set(c ? [c] : []), meds: [{ pid, dosis, tomas: 1 }] });
const solos = principios.length * 3 * (COND.length + 1);
for (let i = 0; i < N; i++) mira(realista());
for (let i = 0; i < N; i++) mira(alAzar());

console.log(`${solos.toLocaleString("es-ES")} casos de un solo producto, ${N} pacientes realistas y ${N} listas al azar (${(tomadas / 1000).toFixed(0)} mil fármacos evaluados)\n`);
let malos = 0;
for (const [t, h] of [...hall].sort((a, b) => GRAVES.has(b[0]) - GRAVES.has(a[0]) || b[1].n - a[1].n)) {
  if (GRAVES.has(t)) malos++;
  console.log(`${GRAVES.has(t) ? "✘" : "·"} ${t}: ${h.n} veces, ${h.claves.size} distintas`);
  for (const [k, n] of [...h.claves].sort((a, b) => b[1] - a[1]).slice(0, DETALLE ? 60 : 6)) console.log(`     ${n} × ${k}`);
}
if (!malos) console.log("\n✔ Ningún hallazgo de los que no pueden pasar");
process.exit(malos ? 1 : 0);
