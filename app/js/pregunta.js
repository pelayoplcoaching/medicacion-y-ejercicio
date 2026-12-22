/* Pregunte a su plan (tercera tanda, 13). Se carga bajo demanda (data-abre="pregunta", data-arg con la pregunta ya escrita).
   La persona escribe una duda con sus palabras y la aplicación busca la respuesta entre los textos que ya están revisados: los avisos
   de su informe, las interacciones, los mitos, las lecciones, las explicaciones y las herramientas. NO redacta nada: enseña el texto
   tal cual, dice de dónde sale y, si no lo tiene, lo dice y ofrece apuntar la pregunta para la consulta. Nada sale del dispositivo.
   Lo urgente (dolor en el pecho, no poder respirar…) se reconoce antes de buscar nada. Interfaz en cinco idiomas; el contenido, como
   en el resto de la aplicación, en español o en inglés. */
import { idioma } from "./i18n.js?v=202612221420";
import { normalizar, ALARMA, unidadPorDia } from "./engine.js?v=202612221420";
import { tL } from "./tr.js?v=202612221420";
import { textos, esc, ventana } from "./ventana.js?v=202612221420";

const TXT = {
  es: { titulo: "Pregunte a su plan", intro: "Escriba su duda con sus palabras. La aplicación busca la respuesta entre sus textos revisados y se la enseña tal cual: no se inventa nada y nada sale de su teléfono.", campo: "Su pregunta", ph: "Por ejemplo: ¿puedo tomar ibuprofeno para las agujetas?", buscar: "Buscar", ejemplos: "Pruebe con", de: "De su informe", de_mito: "Mitos", de_lecc: "Lecciones", de_pq: "¿Por qué?", de_herr: "Herramienta", de_ddi: "Interacción", de_base: "No está en su lista", abrir: "Abrir", ficha: "Ver la ficha",
    n1: "1 respuesta", n: "{n} respuestas", nada: "No tengo un texto revisado que responda a eso.", nada_x: "Prefiero decírselo a inventarme algo. Puede apuntarla para su próxima consulta.", apuntar: "Apuntarla para mi médico", apuntada: "Apuntada en «Mis preguntas para la consulta».", ya: "Esa ya estaba apuntada.", quizas: "Quizá le sirva:", menos: "Se parece poco a lo que pregunta; por si le sirve:",
    urg_t: "Si le está pasando ahora, no busque aquí: llame al 112", urg_x: "Deje el ejercicio y no conduzca. Mientras llega la ayuda, siéntese o túmbese y no se quede solo.", urg_ya: "Si ya se le ha pasado, no vuelva a entrenar hasta consultarlo con su médico.", dano_t: "No está solo", dano_x: "Si está pensando en hacerse daño, llame ahora al 024 (gratuito, a cualquier hora) o al 112.", llamar: "Llamar al {n}",
    med_t: "La aplicación no decide cambios de medicación", med_x: "No deje, reduzca ni doble ningún medicamento por su cuenta. Abajo tiene lo que hay escrito sobre su medicación; la decisión es de su médico.", nota: "Textos revisados de la aplicación, copiados tal cual. Ninguna inteligencia artificial redacta estas respuestas.", nota_idioma: "" },
  en: { titulo: "Ask your plan", intro: "Write your question in your own words. The app looks for the answer in its reviewed texts and shows it to you as it is: nothing is made up and nothing leaves your phone.", campo: "Your question", ph: "For example: can I take ibuprofen for sore muscles?", buscar: "Search", ejemplos: "Try", de: "From your report", de_mito: "Myths", de_lecc: "Lessons", de_pq: "Why?", de_herr: "Tool", de_ddi: "Interaction", de_base: "Not on your list", abrir: "Open", ficha: "See the sheet",
    n1: "1 answer", n: "{n} answers", nada: "I do not have a reviewed text that answers that.", nada_x: "I would rather tell you than make something up. You can note it down for your next appointment.", apuntar: "Note it for my doctor", apuntada: "Added to “My questions for the appointment”.", ya: "That one was already noted.", quizas: "This may help:", menos: "Not a close match; in case it helps:",
    urg_t: "If this is happening now, do not search here: call 112", urg_x: "Stop exercising and do not drive. While help arrives, sit or lie down and do not stay alone.", urg_ya: "If it has already passed, do not exercise again until you have talked to your doctor.", dano_t: "You are not alone", dano_x: "If you are thinking of harming yourself, call 024 now (free, at any time, in Spain) or 112.", llamar: "Call {n}",
    med_t: "The app does not decide medication changes", med_x: "Do not stop, reduce or double any medicine on your own. Below is what is written about your medicines; the decision is your doctor's.", nota: "Reviewed texts from the app, copied as they are. No artificial intelligence writes these answers.", nota_idioma: "" },
  ca: { titulo: "Pregunteu al vostre pla", intro: "Escriviu el dubte amb les vostres paraules. L'aplicació busca la resposta entre els textos revisats i us l'ensenya tal qual: no s'inventa res i res no surt del telèfon.", campo: "La vostra pregunta", ph: "Per exemple: ¿puedo tomar ibuprofeno para las agujetas?", buscar: "Cerca", ejemplos: "Proveu amb", de: "Del vostre informe", de_mito: "Mites", de_lecc: "Lliçons", de_pq: "Per què?", de_herr: "Eina", de_ddi: "Interacció", de_base: "No és a la vostra llista", abrir: "Obre", ficha: "Veure la fitxa",
    n1: "1 resposta", n: "{n} respostes", nada: "No tinc cap text revisat que respongui a això.", nada_x: "Prefereixo dir-ho que inventar-me res. Podeu apuntar-la per a la propera consulta.", apuntar: "Apunta-la per al metge", apuntada: "Apuntada a «Les meves preguntes per a la consulta».", ya: "Aquesta ja hi era.", quizas: "Potser us serveix:", menos: "S'hi assembla poc; per si us serveix:",
    urg_t: "Si us està passant ara, no busqueu aquí: truqueu al 112", urg_x: "Deixeu l'exercici i no conduïu. Mentre arriba l'ajuda, seieu o estireu-vos i no us quedeu sols.", urg_ya: "Si ja us ha passat, no torneu a entrenar fins que ho consulteu amb el metge.", dano_t: "No esteu sols", dano_x: "Si penseu a fer-vos mal, truqueu ara al 024 (gratuït, a qualsevol hora) o al 112.", llamar: "Truca al {n}",
    med_t: "L'aplicació no decideix canvis de medicació", med_x: "No deixeu, reduïu ni dobleu cap medicament pel vostre compte. A sota teniu el que hi ha escrit sobre la vostra medicació; la decisió és del metge.", nota: "Textos revisats de l'aplicació, copiats tal qual. Cap intel·ligència artificial no redacta aquestes respostes.", nota_idioma: "Els textos són en castellà: si pregunteu en castellà, trobareu més coses." },
  gl: { titulo: "Pregúntelle ao seu plan", intro: "Escriba a súa dúbida coas súas palabras. A aplicación busca a resposta entre os seus textos revisados e ensínalla tal cal: non se inventa nada e nada sae do seu teléfono.", campo: "A súa pregunta", ph: "Por exemplo: ¿puedo tomar ibuprofeno para las agujetas?", buscar: "Buscar", ejemplos: "Probe con", de: "Do seu informe", de_mito: "Mitos", de_lecc: "Leccións", de_pq: "Por que?", de_herr: "Ferramenta", de_ddi: "Interacción", de_base: "Non está na súa lista", abrir: "Abrir", ficha: "Ver a ficha",
    n1: "1 resposta", n: "{n} respostas", nada: "Non teño un texto revisado que responda a iso.", nada_x: "Prefiro dicirllo a inventar algo. Pode apuntala para a súa próxima consulta.", apuntar: "Apuntala para o meu médico", apuntada: "Apuntada en «As miñas preguntas para a consulta».", ya: "Esa xa estaba apuntada.", quizas: "Quizais lle sirva:", menos: "Parécese pouco ao que pregunta; por se lle serve:",
    urg_t: "Se lle está pasando agora, non busque aquí: chame ao 112", urg_x: "Deixe o exercicio e non conduza. Mentres chega a axuda, sente ou déitese e non quede só.", urg_ya: "Se xa lle pasou, non volva adestrar ata consultalo co seu médico.", dano_t: "Non está só", dano_x: "Se está pensando en facerse dano, chame agora ao 024 (gratuíto, a calquera hora) ou ao 112.", llamar: "Chamar ao {n}",
    med_t: "A aplicación non decide cambios de medicación", med_x: "Non deixe, reduza nin dobre ningún medicamento pola súa conta. Abaixo ten o que hai escrito sobre a súa medicación; a decisión é do seu médico.", nota: "Textos revisados da aplicación, copiados tal cal. Ningunha intelixencia artificial redacta estas respostas.", nota_idioma: "Os textos están en castelán: se pregunta en castelán, atopará máis cousas." },
  eu: { titulo: "Galdetu zure planari", intro: "Idatzi zalantza zure hitzekin. Aplikazioak berrikusitako testuen artean bilatzen du erantzuna eta dagoen bezala erakusten dizu: ez du ezer asmatzen eta ezer ez da zure telefonotik ateratzen.", campo: "Zure galdera", ph: "Adibidez: ¿puedo tomar ibuprofeno para las agujetas?", buscar: "Bilatu", ejemplos: "Probatu honekin", de: "Zure txostenetik", de_mito: "Mitoak", de_lecc: "Ikasgaiak", de_pq: "Zergatik?", de_herr: "Tresna", de_ddi: "Interakzioa", de_base: "Ez dago zure zerrendan", abrir: "Ireki", ficha: "Ikusi fitxa",
    n1: "Erantzun 1", n: "{n} erantzun", nada: "Ez daukat horri erantzuten dion testu berrikusirik.", nada_x: "Nahiago dut hori esan zerbait asmatu baino. Hurrengo kontsultarako apunta dezakezu.", apuntar: "Apuntatu nire medikuarentzat", apuntada: "«Nire galderak kontsultarako» atalean apuntatuta.", ya: "Hori apuntatuta zegoen.", quizas: "Agian balioko dizu:", menos: "Ez dator oso bat; badaezpada:",
    urg_t: "Orain gertatzen ari bazaizu, ez bilatu hemen: deitu 112ra", urg_x: "Utzi ariketa eta ez gidatu. Laguntza iritsi bitartean, eseri edo etzan eta ez geratu bakarrik.", urg_ya: "Dagoeneko pasatu bazaizu, ez entrenatu berriro medikuarekin hitz egin arte.", dano_t: "Ez zaude bakarrik", dano_x: "Zure buruari min egitea pentsatzen ari bazara, deitu orain 024ra (doan, edozein ordutan) edo 112ra.", llamar: "Deitu {n}ra",
    med_t: "Aplikazioak ez du botika-aldaketarik erabakitzen", med_x: "Ez utzi, murriztu edo bikoiztu botikarik zure kabuz. Behean duzu zure botikei buruz idatzita dagoena; erabakia zure medikuarena da.", nota: "Aplikazioaren testu berrikusiak, dauden bezala kopiatuta. Ez dago adimen artifizialik erantzun hauek idazten.", nota_idioma: "Testuak gaztelaniaz daude: gaztelaniaz galdetuz gero, gehiago aurkituko duzu." },
};
export const tx = textos(TXT);

/* ---------- lenguaje: raíces, palabras vacías y sinónimos de la calle ---------- */
const VACIAS = new Set("a al algo ahora ante antes aqui asi aun cada como con cual cuales cuando de del desde donde dos e el ella ellos en entre era es esa ese eso esta estar este esto estos estoy fue ha hace hacer hago han hasta hay he la las le les lo los mas me mi mis mucho muy nada ni no nos o os otra otro para pero poco por porque pues que quien quiero se ser si sin sobre solo son soy su sus tal tambien tan tanto te tengo ti tiene tienen toda todo todos tu tus un una uno unos usted va voy vas ir ven y ya yo puedo puede pueda podria debo debe deberia tomo toma tomar tomando pasa sirve bueno buena malo mejor hacerlo doy dar "
  .concat("the an and are be can could do does for from have how if in is it my not of on or should the this to what when which with you your i am take taking it's").split(" "));
/** Raíz sencilla: quita plurales, género y las terminaciones verbales más comunes (suficiente para comparar, no para gramática). */
export function raiz(w) {
  if (w.length <= 3) return w;
  let x = w.replace(/(amientos?|imientos?|aciones|acion|mente|idades|idad)$/, "").replace(/(andome|iendome|andose|iendose|arme|erme|irme|arse|erse|irse|ando|iendo|aban|aba|aria|eria|iria|aron|ieron|amos|emos|imos|ados|adas|idos|idas|ado|ada|ido|ida|ar|er|ir|an|en|as|es|os|a|e|o|s)$/, "");
  return x.length >= 3 ? x : w.slice(0, 4);
}
/* Cada grupo son palabras que la gente usa para lo mismo: buscar una encuentra las demás (con algo menos de peso). */
const SINONIMOS = [
  "pulso pulsaciones corazon latidos frecuencia cardiaca lpm reloj pulsometro", "mareo marear mareado vertigo tambaleo desmayo vahido incorporarse levantarse",
  "azucar glucosa glucemia hipoglucemia bajon diabetes diabetico sudor temblor tiembla tiemblo tiemblan sudo temblando", "tension presion arterial hipertension hipertenso", "sangrado sangrar hematoma moraton moratones golpe golpes anticoagulante",
  "agujetas dolor muscular musculo", "ibuprofeno antiinflamatorio antiinflamatorios naproxeno nolotil enantyum dolor analgesico pastilla", "calor verano sudar bochorno playa", "agua beber hidratacion hidratarse deshidratacion liquidos",
  "caida caidas caerse caer equilibrio tropezar", "sueno somnolencia dormido adormilado sedacion cansado", "cansancio fatiga agotado agotamiento cansado", "sol quemadura quemaduras fotosensibilidad piel",
  "alcohol vino cerveza copa beber", "tabaco fumar cigarrillo", "cafe cafeina te energetica", "pesas fuerza gimnasio gym mancuernas musculacion levantar", "andar caminar paseo pasear marcha", "correr carrera trotar running",
  "bici bicicleta ciclismo pedalear", "nadar natacion piscina", "yoga pilates estiramientos estirar", "embarazo embarazada", "fiebre gripe catarro resfriado enfermo infeccion", "ayunas desayunar comer comida comido",
  "hora horario manana tarde noche momento", "minutos tiempo cuanto cantidad semana pasos", "parar alarma urgencias peligro", "tendon talon aquiles", "hueso huesos osteoporosis fractura", "rodilla cadera artrosis articulacion",
  "sexo relaciones viagra", "viaje viajar avion vacaciones", "operacion operado cirugia hospital ingreso", "futbol padel tenis rugby boxeo contacto deportes deporte", "creatina proteina suplemento suplementos batido", "calambre calambres potasio magnesio", "ahogo ahogarse asfixia disnea respirar aire",
].map((g) => [...new Set(g.split(" ").map(raiz))]);
const DE_RAIZ = new Map(); SINONIMOS.forEach((g, i) => g.forEach((r) => { if (!DE_RAIZ.has(r)) DE_RAIZ.set(r, []); DE_RAIZ.get(r).push(i); }));
export const palabras = (s) => normalizar(s).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 1 && !VACIAS.has(w)).map(raiz);

/* ---------- lo que no se busca: se atiende ---------- */
const URGENTE = /((duele|dolor|opresion|presion|pinchazo|quemazon).{0,25}(pecho|brazo izquierdo|mandibula))|(pecho.{0,20}(duele|oprime|aprieta))|no puedo respirar|me ahogo|me estoy ahogando|me falta (mucho )?el aire|(perd|he perdido).{0,12}(conocimiento|consciencia)|me he desmayad|me desmayo|(golpe|caida).{0,20}cabeza|no (para|deja) de sangrar|vomit\w* sangre|labios? (azul|morad)|(cara|boca) torcida|no puedo mover (un|el|la) (brazo|pierna|lado)|convulsion|chest pain|can ?not breathe|can't breathe|passed out/;
const DANO = /suicid|quitarme la vida|matarme|no quiero (seguir )?vivir|hacerme dano|kill myself|end my life/;
const CAMBIO = /\b(dejar|dejo|dejarl[ao]|suspender|suspendo|quitar(me|la|lo)?|parar (de tomar|el|la|los|las)|bajar(me)? la dosis|reducir|doblar|saltar(me)?|olvidad[oa]|olvide|se me olvido|cambiar(me)? (de|la) (pastilla|medic|dosis)|stop taking|skip)\b/;
export function clasifica(q) { const n = normalizar(q); return DANO.test(n) ? "dano" : URGENTE.test(n) ? "urgente" : CAMBIO.test(n) ? "cambio" : null; }

/* ---------- índice (BM25 con peso al título, a lo propio y a los avisos importantes) ---------- */
const K1 = 1.3, B = 0.6;
/** docs = [{ id, t (título), x (texto), o (origen), pid?, propio?, nivel?, abre?, extra? (palabras que ayudan a encontrarlo y no se enseñan) }] */
export function indexar(docs) {
  const D = docs.map((d) => { const tf = new Map(), pon = (s, p) => { for (const w of palabras(s || "")) tf.set(w, (tf.get(w) || 0) + p); }; pon(d.t, 2.2); pon(d.x, 1); pon(d.extra, 1.2); let n = 0; for (const v of tf.values()) n += v; return { d, tf, n }; });
  const df = new Map(); for (const x of D) for (const w of x.tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  return { D, df, N: D.length, media: D.reduce((s, x) => s + x.n, 0) / (D.length || 1) };
}
/** Busca. pids = medicamentos nombrados en la pregunta. Devuelve { res: [{ d, p, c }], buena } — c es la parte de la pregunta que cubre. */
export function responder(q, I, { pids = [], max = 4 } = {}) {
  const queEs = /\b(que es|que son|para que (sirve|es)|que hace)\b|\bwhat (is|are|does)\b/.test(normalizar(q));
  const ws = [...new Set(palabras(q))]; if (!ws.length) return { res: [], buena: false };
  const idf = (w) => Math.log(1 + (I.N - (I.df.get(w) || 0) + 0.5) / ((I.df.get(w) || 0) + 0.5));
  // cada palabra de la pregunta, con sus sinónimos a 0,55
  const term = ws.map((w) => ({ w, eq: [[w, 1], ...(DE_RAIZ.get(w) || []).flatMap((g) => SINONIMOS[g].filter((s) => s !== w).map((s) => [s, 0.55]))] }));
  // la palabra que no existe en ningún texto ni por sinónimo cuenta en contra: así «¿puedo hacer esgrima?» no se contesta con cualquier cosa
  const peso = term.map((x) => (x.eq.some(([w]) => I.df.has(w)) ? Math.max(...x.eq.filter(([w]) => I.df.has(w)).map(([w, k]) => k * idf(w))) : 5));
  const total = peso.reduce((a, b) => a + b, 0) || 1, set = new Set(pids), out = [];
  for (const { d, tf, n } of I.D) {
    let p = 0, c = 0;
    term.forEach((x, i) => {
      let mejor = 0; for (const [w, k] of x.eq) { const f = tf.get(w); if (f) mejor = Math.max(mejor, k * idf(w) * (f * (K1 + 1)) / (f + K1 * (1 - B + B * n / I.media))); }
      if (mejor) { p += mejor; c += peso[i]; }
    });
    const nombrado = d.pid && [].concat(d.pid).some((y) => set.has(y));
    if (!p && !nombrado) continue;
    if (nombrado) { p = p * 1.7 + 1.2; } else if (set.size && d.pid) p *= 0.35;
    if (nombrado && d.id.endsWith(":r")) p *= queEs || ws.length <= 1 ? 2.4 : 1; // «¿qué es…?»: primero, qué es
    if (d.x.length < 60 && d.o !== "de_herr") p *= 0.35; // «Sin limitación.» no puede ser la primera respuesta
    if (d.cruce) p += d.nivel === "mayor" ? 60 : d.nivel === "moderada" ? 30 : 4; // pregunta por algo que no toma y choca con lo suyo: eso, lo primero
    if (d.propio) p *= 1.35; if (d.nivel === "alerta" || d.nivel === "mayor") p *= 1.12;
    out.push({ d, p, c: c / total, nombrado });
  }
  out.sort((a, b) => b.p - a.p);
  const vistos = new Set(), res = [];
  for (const r of out) { const k = r.d.x.slice(0, 80); if (vistos.has(k)) continue; vistos.add(k); if (!r.d.cruce && r.p < (out.find((y) => !y.d.cruce)?.p || 0) * 0.42) break; res.push(r); if (res.length >= max) break; }
  return { res, buena: !!res[0] && (res[0].c >= 0.5 || (res[0].nombrado && res[0].c >= 0.25) || (res[0].nombrado && ws.length <= 2)) };
}
/** Medicamentos nombrados en la pregunta (nombre del principio, marca o alias de una o dos palabras). */
export function nombrados(q, indice) {
  const n = " " + normalizar(q).replace(/[^a-z0-9ñ]+/g, " ") + " ", s = new Set();
  for (const e of indice.entradas) { let x = e.norm.replace(/\s*\(.*$/, "").replace(/[^a-z0-9ñ]+/g, " ").trim(); if (e.tipo === "principio" && /^[a-z]{7,} /.test(x) && !/^(insulina|extracto|suplemento|inhibidor|anticonceptivo|vitamina|antihistaminico|progestageno|analogo)/.test(x)) x = x.split(" ")[0]; if (x.length < 4 || x.length > 26 || /\d/.test(x)) continue; if (n.includes(" " + x + " ")) for (const p of e.componentes ? e.componentes.map((c) => c.pid) : [e.pid]) s.add(p); }
  return [...s];
}

/* ---------- los textos ---------- */
const AMB = () => ({ general: tL("antes de empezar"), aerobico: tL("aeróbico"), fuerza: tL("fuerza"), equilibrio: tL("equilibrio") });
/** Los documentos de su informe (y los de los medicamentos nombrados que no están en su lista). */
export function docsInforme(res, extras = []) {
  const A = AMB(), out = [];
  for (const r of [res, ...extras]) {
    if (!r) continue; const propio = r === res;
    for (const [amb, gs] of Object.entries(r.ambitos)) for (const g of gs) for (const [i, x] of g.reglas.entries()) out.push({ id: `${g.item.principio.id}:${amb}:${i}`, t: `${g.item.principio.nombre} · ${A[amb]}`, x: x.texto, o: propio ? "de" : "de_base", pid: g.item.principio.id, propio, nivel: x.nivel, extra: [g.item.clase.nombre, ...(g.item.principio.marcas || [])].join(" ") });
    for (const it of r.items) out.push({ id: it.principio.id + ":r", t: it.principio.nombre, x: it.clase.resumen + (it.principio.nota ? " " + it.principio.nota : ""), o: propio ? "de" : "de_base", pid: it.principio.id, propio, extra: it.clase.nombre + " para que sirve que es" });
    if (!propio) continue;
    for (const c of r.combinadas) out.push({ id: "+" + c.regla.id, t: c.regla.titulo, x: c.texto, o: "de", pid: c.implicados.map((i) => i.principio.id), propio, nivel: c.regla.nivel });
    for (const x of r.interacciones) out.push({ id: `x:${x.a.principio.id}:${x.b.principio.id}`, t: `${x.a.principio.nombre} + ${x.b.principio.nombre}`, x: `${x.efecto} ${x.accion || ""}`.trim(), o: "de_ddi", pid: [x.a.principio.id, x.b.principio.id], propio, nivel: x.nivel, extra: "interaccion juntos mezclar combinar" });
  }
  return out;
}
/** Los de siempre: mitos, lecciones, explicaciones y herramientas. */
export function docsFijos({ mitos = [], lecciones = [], porques = {}, herramientas = [] } = {}) {
  return [
    ...mitos.map((m) => ({ id: "m:" + m.id, t: m.mito, x: `${m.x} ${m.hacer || ""}`.trim(), o: "de_mito", abre: { abre: "mitos", arg: m.id } })),
    ...lecciones.flatMap((l) => l.tarjetas.map((x, i) => ({ id: `l:${l.id}:${i}`, t: l.titulo, x, o: "de_lecc", abre: { aprende: l.id } }))),
    ...Object.entries(porques).map(([id, p]) => ({ id: "p:" + id, t: p.titulo, x: p.hacer.join(" "), extra: p.pasos.join(" "), o: "de_pq", abre: { porque: id } })),
    ...herramientas.map((h) => ({ id: "h:" + h.id, t: h.nombre, x: h.que, extra: h.p, o: "de_herr", abre: { herr: h.id } })),
  ];
}
/** Ejemplos que se ofrecen: los de su medicación primero. [clave de señal o null, pregunta] */
const EJ = [["fc_no_valida", "¿Por qué no me sube el pulso?"], ["sangrado", "¿Qué deportes evito si tomo anticoagulante?"], ["hipoglucemia", "¿Puedo entrenar en ayunas?"], ["hipotension", "¿Qué hago si me mareo al levantarme?"], ["miopatia", "¿Son agujetas o es la pastilla del colesterol?"], ["sedacion", "¿Puedo hacer ejercicio si la pastilla me da sueño?"], [null, "¿Puedo tomar ibuprofeno para las agujetas?"], [null, "¿Cuánto tengo que andar?"], [null, "¿Es malo hacer pesas a mi edad?"], [null, "¿Y si hace mucho calor?"], [null, "¿Cuándo tengo que parar?"]];
const EJ_EN = { "¿Por qué no me sube el pulso?": "Why doesn't my pulse go up?", "¿Qué deportes evito si tomo anticoagulante?": "Which sports should I avoid on a blood thinner?", "¿Puedo entrenar en ayunas?": "Can I exercise before breakfast?", "¿Qué hago si me mareo al levantarme?": "What if I get dizzy when I stand up?", "¿Son agujetas o es la pastilla del colesterol?": "Muscle soreness or my cholesterol pill?", "¿Puedo hacer ejercicio si la pastilla me da sueño?": "Can I exercise if my pill makes me drowsy?", "¿Puedo tomar ibuprofeno para las agujetas?": "Can I take ibuprofen for sore muscles?", "¿Cuánto tengo que andar?": "How much do I need to walk?", "¿Es malo hacer pesas a mi edad?": "Are weights bad at my age?", "¿Y si hace mucho calor?": "What if it is very hot?", "¿Cuándo tengo que parar?": "When should I stop?" };
export const ejemplos = (senales = new Set(), en = false) => { const l = [...EJ.filter(([s]) => s && senales.has(s)), ...EJ.filter(([s]) => !s)].slice(0, 6).map(([, q]) => q); return en ? l.map((q) => EJ_EN[q]) : l; };

const CSS = `
.pr-form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; margin: 0 0 12px; }
.pr-form label { grid-column: 1 / -1; font-size: var(--t2); font-weight: 700; }
.pr-ej { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 14px; }
.pr-ej small { flex: 1 1 100%; color: var(--muted); }
.pr-res { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.pr-res > li { padding: 14px; border: 1px solid var(--line); border-left: 4px solid var(--accent); border-radius: var(--r-md); background: var(--surface); }
.pr-res > li.alerta, .pr-res > li.mayor { border-left-color: var(--alerta); } .pr-res > li.precaucion, .pr-res > li.moderada { border-left-color: var(--precaucion); }
.pr-res h4 { margin: 4px 0 6px; font: inherit; font-weight: 700; font-size: var(--t4); line-height: 1.3; letter-spacing: 0; text-transform: none; color: var(--fg); }
.pr-res p { margin: 0; line-height: 1.5; }
.pr-de { font-family: var(--mono); font-size: var(--t1); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.pr-res mark { background: var(--accent-soft); color: inherit; border-radius: 4px; padding: 0 2px; }
.pr-res .vn-acc { margin-top: 10px; }
.pr-n { margin: 0 0 8px; font-weight: 700; }
.pr-112 { padding: 14px; border-radius: var(--r-md); border: 2px solid var(--alerta); background: var(--alerta-soft); color: var(--alerta-ink); margin: 0 0 14px; }
.pr-112 h4 { margin: 0 0 6px; font: inherit; font-weight: 800; font-size: var(--t5); line-height: 1.25; letter-spacing: 0; text-transform: none; color: inherit; } .pr-112 p { margin: 0 0 8px; } .pr-112 ul { margin: 8px 0 0; padding-left: 20px; }
:root[data-theme="contrast"] .pr-res mark { outline: 1px solid var(--fg); }
`;
let V = null, A = null, FIJOS = null, ultima = "";
const marcar = (x, q) => { const s = new Set(palabras(q)); return esc(x).replace(/[\p{L}\p{N}]+/gu, (w) => (w.length > 3 && s.has(raiz(normalizar(w))) ? `<mark>${w}</mark>` : w)); };
async function fijos() {
  if (FIJOS) return FIJOS;
  const [m, l, p, c] = await Promise.all([import("./mitos.js?v=202612221420"), import("./aprende.js?v=202612221420"), import("./porque.js?v=202612221420"), import("./centro.js?v=202612221420")]);
  A.datos?.en?.trObj(m); A.datos?.en?.trObj(l); A.datos?.en?.trObj(p);
  return (FIJOS = { docs: docsFijos({ mitos: m.MITOS, lecciones: l.LECCIONES, porques: p.PORQUE, herramientas: c.HERRAMIENTAS.filter((h) => h.g !== "ajustes" && h.id !== "pregunta").map((h) => ({ id: h.id, nombre: c.nombreDe(h), que: c.queHace(h), p: h.p })) }), centro: c });
}
function apuntar(q) {
  try {
    const o = JSON.parse(localStorage.getItem("medex.preguntas") || "null") || {}, l = Array.isArray(o.propias) ? o.propias : [];
    if (l.some((x) => normalizar(x.t) === normalizar(q))) return A.toast(tx("ya"), { ms: 3000 });
    localStorage.setItem("medex.preguntas", JSON.stringify({ sel: [], lista: true, ...o, propias: [...l, { t: q.slice(0, 240), s: true }].slice(-8) }));
    A.toast(tx("apuntada"), { accion: tx("abrir"), onAccion: () => { V.d.close(); A.abrir("preguntas"); }, ms: 6000 });
  } catch { /* sin almacenamiento */ }
}
const caja = (cls, t, x, tel, mas = "") => `<div class="${cls}" role="alert"><h4>${t}</h4><p>${x}</p>${tel ? `<a class="btn" href="tel:${tel}">${tx("llamar", { n: tel })}</a>` : ""}${mas}</div>`;
async function buscarYPintar(q) {
  const out = V.cu.querySelector("#pr-out"), tipo = clasifica(q); ultima = q;
  V.cu.querySelector(".pr-ej").hidden = true;
  let h = "";
  if (tipo === "dano") { out.innerHTML = caja("pr-112", tx("dano_t"), tx("dano_x"), "024"); return; }
  if (tipo === "urgente") h += caja("pr-112", tx("urg_t"), tx("urg_x"), "112", `<ul>${ALARMA.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>`) + `<p>${tx("urg_ya")}</p><div class="vn-acc"><button type="button" class="btn-sec" data-a="apuntar">${tx("apuntar")}</button></div>`;
  if (tipo === "urgente") { out.innerHTML = h; return; } // con una señal de alarma no se ofrecen textos: se atiende
  if (tipo === "cambio") h += `<div class="vn-aviso rojo"><b>${tx("med_t")}.</b> ${tx("med_x")}</div>`;
  const F = await fijos(), res = A.res(), enLista = new Set(res.items.map((i) => i.principio.id)), pids = nombrados(q, A.indice);
  const fuera = pids.filter((p) => !enLista.has(p)).slice(0, 2).map((pid) => A.evaluar([{ pid, tomas: 1 }]));
  // si pregunta por un medicamento que no toma, también se mira cómo se llevaría con los suyos
  const cruces = pids.filter((p) => !enLista.has(p)).slice(0, 2).flatMap((pid) => A.evaluar([...A.medsActivos(), { pid, tomas: 1 }]).interacciones.filter((x) => (x.a.principio.id === pid || x.b.principio.id === pid) && x.fuente === "curada")).map((x) => ({ id: `y:${x.a.principio.id}:${x.b.principio.id}`, t: `${x.a.principio.nombre} + ${x.b.principio.nombre}`, x: `${x.efecto} ${x.accion || ""}`.trim(), o: "de_ddi", pid: [x.a.principio.id, x.b.principio.id], propio: true, nivel: x.nivel, cruce: true }));
  const R = responder(q, indexar([...docsInforme(res, fuera), ...cruces, ...F.docs]), { pids });
  if (!R.buena) h += `<div class="vn-caja"><p class="pr-n">${tx("nada")}</p><p class="vn-nota" style="margin-top:0">${tx("nada_x")}</p><div class="vn-acc"><button type="button" class="btn" data-a="apuntar">${tx("apuntar")}</button></div></div>${R.res.length ? `<h3>${tx("menos")}</h3>` : ""}`;
  else h += `<p class="pr-n" role="status">${R.res.length === 1 ? tx("n1") : tx("n", { n: R.res.length })}</p>`;
  const L = R.buena ? R.res : R.res.slice(0, 2);
  h += `<ol class="pr-res">${L.map(({ d }) => `<li class="${d.nivel || ""}"><span class="pr-de">${tx(d.o)}</span><h4>${esc(d.t)}</h4><p>${marcar(d.x, q)}</p><div class="vn-acc">${d.abre ? `<button type="button" class="btn-sec sm" data-a="abrir" data-v='${esc(JSON.stringify(d.abre))}'>${tx("abrir")}</button>` : `<button type="button" class="btn-sec sm" data-a="ficha" data-v="${[].concat(d.pid)[0]}">${tx("ficha")}</button>`}</div></li>`).join("")}</ol>`;
  if (R.buena) h += `<div class="vn-acc"><button type="button" class="btn-sec sm" data-a="apuntar">${tx("apuntar")}</button></div>`;
  out.innerHTML = h;
}
/** Abre una herramienta del catálogo (los mismos atajos que usa el centro de herramientas). */
function lanzar(h) {
  const pulsa = (k, v, arg) => { const x = document.createElement("button"); x.setAttribute("data-" + k, v); if (arg) x.dataset.arg = arg; document.body.append(x); x.click(); x.remove(); };
  const seccion = (sel) => { const d = document.querySelector(sel); if (d) { d.open = true; A.desplazar(d); } };
  if (h.d) pulsa(h.d, h.dv ?? "", h.arg); else if (h.tab) A.irTab(h.tab); else if (h.clic) document.querySelector(h.clic)?.click(); else if (h.url) location.href = h.url;
  else if (h.f === "sesionHoy") { const x = A.planDeHoy(); if (x.tipo === "descanso") A.irTab("plan"); else A.abrirSesion(x.tipo); }
  else if (h.f === "irCribado") seccion("#bloque-cribado"); else if (h.f === "irDescargas") seccion("#descargas");
  else if (h.f === "irBeneficios" || h.f === "irHabitos") { A.irTab("general"); seccion(`details[data-sec="${h.f === "irHabitos" ? "habitos" : "beneficios"}"]`); }
  else pulsa("centro", "");
}
function clic(ev, b) {
  const v = b.dataset.v;
  if (b.dataset.a === "ej") { V.cu.querySelector("#pr-q").value = b.textContent; buscarYPintar(b.textContent); }
  else if (b.dataset.a === "apuntar") apuntar(ultima);
  else if (b.dataset.a === "ficha") { V.d.close(); A.verFicha(v); }
  else if (b.dataset.a === "abrir") { const o = JSON.parse(v); V.d.close(); if (o.abre) A.abrir(o.abre, o.arg); else if (o.herr) lanzar(FIJOS.centro.HERRAMIENTAS.find((h) => h.id === o.herr)); else { const x = document.createElement("button"); if (o.aprende) x.dataset.aprende = o.aprende; else x.dataset.porque = o.porque; document.body.append(x); x.click(); x.remove(); } }
}
export function abrir(api, pregunta = null) {
  A = api; FIJOS = null;
  V ||= ventana({ id: "pregunta", css: CSS, clic });
  const en = idioma() === "en", sen = new Set(A.res().items.flatMap((i) => [...i.senales]));
  V.cu.innerHTML = `<p class="vn-intro">${tx("intro")}${tx("nota_idioma") ? ` ${tx("nota_idioma")}` : ""}</p>
    <form class="pr-form" id="pr-form"><label for="pr-q">${tx("campo")}</label><input class="vn-campo" id="pr-q" type="search" autocomplete="off" enterkeyhint="search" maxlength="200" placeholder="${esc(tx("ph"))}"><button type="submit" class="btn">${tx("buscar")}</button></form>
    <div class="pr-ej"><small>${tx("ejemplos")}</small>${ejemplos(sen, en).map((q) => `<button type="button" class="chip chip-btn" data-a="ej">${esc(q)}</button>`).join("")}</div>
    <div id="pr-out" aria-live="polite"></div><p class="vn-nota">${tx("nota")}</p>`;
  V.cu.querySelector("#pr-form").addEventListener("submit", (ev) => { ev.preventDefault(); const q = V.cu.querySelector("#pr-q").value.trim(); if (q.length > 2) buscarYPintar(q); });
  V.abre(tx("titulo"), A.cerrar());
  if (pregunta) { V.cu.querySelector("#pr-q").value = pregunta; buscarYPintar(pregunta); }
}
