/* Medir con el móvil (tercera tanda, 12 y 22): equilibrio (cuánto se balancea el tronco al estar de pie) y velocidad al andar.
   Usa el acelerómetro del teléfono; nada se graba ni sale del dispositivo. Se carga bajo demanda (data-abre="sensores", arg "marcha").
   - Equilibrio: con el móvil pegado al pecho, el balanceo es la aceleración horizontal eficaz (RMS) en mg (milésimas de la gravedad).
     No hay valores normales para esta medida con un móvil cualquiera: solo sirve para compararse con uno mismo, y así se dice.
   - Marcha: detecta el primer y el último paso de un recorrido de longitud conocida y calcula la velocidad. El corte de 0,8 m/s
     (velocidad habitual en 4 m) es el del consenso europeo de sarcopenia (EWGSOP2 2019), el mismo que usa la prueba SPPB.
   Historial en localStorage («medex.sensores»): { eq: [{ f, p, s, mg }], ma: [{ f, m, s }] }. */
import { idioma } from "./i18n.js?v=202612241626";
import { textos, esc, num, ventana } from "./ventana.js?v=202612241626";
import { prepara, suena } from "./sonido.js?v=202612241626";

const TXT = {
  es: { titulo: "Medir con el móvil", eq: "Equilibrio", ma: "Velocidad al andar", eq_intro: "El teléfono nota cuánto se balancea su cuerpo al estar de pie. Repítalo cada dos o tres semanas, con la misma postura y el mismo calzado, y compárese consigo mismo.", ma_intro: "Mida un recorrido recto en casa o en un pasillo. Ponga el móvil en el bolsillo del pantalón, salga con la señal a su paso de siempre y párese al llegar.",
    postura: "¿Cómo se va a poner?", p_juntos: "Pies juntos", p_semi: "Un pie algo adelantado", p_tandem: "Un pie delante del otro, en línea", p_una: "A la pata coja", seg: "{n} segundos", metros: "Longitud del recorrido", m: "{n} metros",
    seguro: "Hágalo junto a una encimera o con una silla a cada lado y, si puede, con alguien cerca. Si está mareado o se ha caído hace poco, hoy no.", como_eq: "Sujete el móvil plano contra el pecho con las dos manos. Mire a un punto fijo y no hable.",
    empezar: "Empezar", parar: "Parar", preparese: "Colóquese…", quieto: "Quieto", ande: "Ande", esperando: "Esperando el primer paso…", perdido: "Se ha movido: la medida se ha parado aquí. Es un resultado válido.", listo: "Resultado", mg: "balanceo (mg)", aguanto: "segundos aguantados", vel: "metros por segundo", tpo: "segundos",
    menos: "{n} % menos balanceo que la última vez con esta postura.", mas: "{n} % más balanceo que la última vez con esta postura. Un día suelto no dice nada: mire la tendencia.", igual: "Parecido a la última vez.", primera: "Es su primera medida: ya tiene con qué compararse.", nota_eq: "Cuanto más bajo, mejor. No hay valores normales para esta medida con un móvil: solo sirve para compararse con usted mismo.",
    lenta: "Por debajo de 0,8 metros por segundo, el consenso europeo de sarcopenia recomienda estudiarlo. Coméntelo en su próxima consulta y repita la medida otro día.", bien: "Por encima de 0,8 metros por segundo, el punto que usan los estudios para detectar marcha lenta.", nota_ma: "Con un móvil el error puede ser de medio segundo: mejor en 6 o 10 metros que en 4. Para un valor de consulta, use la prueba SPPB.",
    guardar: "Guardar", guardado: "Medida guardada.", repetir: "Repetir", hist: "Sus medidas", borrar: "Borrar las medidas", sin_sensor: "Este dispositivo no tiene sensor de movimiento o no deja usarlo. Pruebe con el teléfono.", permiso: "Falta el permiso del sensor de movimiento. Pulse otra vez «Empezar» y elija «Permitir»; si no se lo pregunta, actívelo en los ajustes del navegador para esta página.", pocos: "No he notado pasos claros. Ponga el móvil en el bolsillo y repita.", fuente: "Corte de 0,8 m/s: Cruz-Jentoft et al., Age Ageing 2019 (EWGSOP2)." },
  en: { titulo: "Measure with your phone", eq: "Balance", ma: "Walking speed", eq_intro: "The phone notices how much your body sways when standing. Repeat it every two or three weeks, in the same position and shoes, and compare with yourself.", ma_intro: "Measure a straight path at home or in a corridor. Put the phone in your trouser pocket, set off at the signal at your usual pace and stop when you arrive.",
    postura: "How will you stand?", p_juntos: "Feet together", p_semi: "One foot slightly ahead", p_tandem: "One foot in front of the other, in line", p_una: "On one leg", seg: "{n} seconds", metros: "Length of the path", m: "{n} metres",
    seguro: "Do it next to a worktop or with a chair on each side and, if you can, with someone nearby. If you are dizzy or have fallen recently, not today.", como_eq: "Hold the phone flat against your chest with both hands. Look at a fixed point and do not talk.",
    empezar: "Start", parar: "Stop", preparese: "Get into position…", quieto: "Still", ande: "Walk", esperando: "Waiting for the first step…", perdido: "You moved: the measurement stopped here. It is a valid result.", listo: "Result", mg: "sway (mg)", aguanto: "seconds held", vel: "metres per second", tpo: "seconds",
    menos: "{n}% less sway than last time in this position.", mas: "{n}% more sway than last time in this position. One single day means nothing: look at the trend.", igual: "Similar to last time.", primera: "This is your first measurement: now you have something to compare with.", nota_eq: "The lower, the better. There are no normal values for this measurement with a phone: it is only useful to compare with yourself.",
    lenta: "Below 0.8 metres per second, the European consensus on sarcopenia recommends looking into it. Mention it at your next appointment and repeat the measurement another day.", bien: "Above 0.8 metres per second, the point studies use to detect slow gait.", nota_ma: "With a phone the error can be half a second: 6 or 10 metres is better than 4. For a clinical value, use the SPPB test.",
    guardar: "Save", guardado: "Measurement saved.", repetir: "Repeat", hist: "Your measurements", borrar: "Delete the measurements", sin_sensor: "This device has no motion sensor or does not allow its use. Try with your phone.", permiso: "The motion sensor needs your permission. Press “Start” again and choose “Allow”; if you are not asked, turn it on in the browser settings for this page.", pocos: "I did not notice clear steps. Put the phone in your pocket and repeat.", fuente: "0.8 m/s cut-off: Cruz-Jentoft et al., Age Ageing 2019 (EWGSOP2)." },
  ca: { titulo: "Mesurar amb el mòbil", eq: "Equilibri", ma: "Velocitat en caminar", eq_intro: "El telèfon nota quant es balanceja el cos quan esteu drets. Repetiu-ho cada dues o tres setmanes, amb la mateixa postura i el mateix calçat, i compareu-vos amb vós mateix.", ma_intro: "Mesureu un recorregut recte a casa o en un passadís. Poseu el mòbil a la butxaca dels pantalons, sortiu amb el senyal al vostre pas de sempre i atureu-vos en arribar.",
    postura: "Com us posareu?", p_juntos: "Peus junts", p_semi: "Un peu una mica avançat", p_tandem: "Un peu davant de l'altre, en línia", p_una: "A peu coix", seg: "{n} segons", metros: "Longitud del recorregut", m: "{n} metres",
    seguro: "Feu-ho al costat d'un taulell o amb una cadira a cada banda i, si podeu, amb algú a prop. Si esteu marejats o heu caigut fa poc, avui no.", como_eq: "Subjecteu el mòbil pla contra el pit amb les dues mans. Mireu un punt fix i no parleu.",
    empezar: "Comença", parar: "Atura", preparese: "Col·loqueu-vos…", quieto: "Quiet", ande: "Camineu", esperando: "Esperant el primer pas…", perdido: "Us heu mogut: la mesura s'ha aturat aquí. És un resultat vàlid.", listo: "Resultat", mg: "balanceig (mg)", aguanto: "segons aguantats", vel: "metres per segon", tpo: "segons",
    menos: "{n} % menys balanceig que l'última vegada amb aquesta postura.", mas: "{n} % més balanceig que l'última vegada amb aquesta postura. Un dia sol no diu res: mireu la tendència.", igual: "Semblant a l'última vegada.", primera: "És la primera mesura: ja teniu amb què comparar-vos.", nota_eq: "Com més baix, millor. No hi ha valors normals per a aquesta mesura amb un mòbil: només serveix per comparar-vos amb vós mateix.",
    lenta: "Per sota de 0,8 metres per segon, el consens europeu de sarcopènia recomana estudiar-ho. Comenteu-ho a la propera consulta i repetiu la mesura un altre dia.", bien: "Per sobre de 0,8 metres per segon, el punt que fan servir els estudis per detectar marxa lenta.", nota_ma: "Amb un mòbil l'error pot ser de mig segon: millor en 6 o 10 metres que en 4. Per a un valor de consulta, feu la prova SPPB.",
    guardar: "Desa", guardado: "Mesura desada.", repetir: "Repeteix", hist: "Les vostres mesures", borrar: "Esborra les mesures", sin_sensor: "Aquest dispositiu no té sensor de moviment o no el deixa fer servir. Proveu amb el telèfon.", permiso: "Falta el permís del sensor de moviment. Premeu un altre cop «Comença» i trieu «Permet»; si no us ho pregunta, activeu-lo a la configuració del navegador per a aquesta pàgina.", pocos: "No he notat passos clars. Poseu el mòbil a la butxaca i repetiu.", fuente: "Tall de 0,8 m/s: Cruz-Jentoft et al., Age Ageing 2019 (EWGSOP2)." },
  gl: { titulo: "Medir co móbil", eq: "Equilibrio", ma: "Velocidade ao andar", eq_intro: "O teléfono nota canto se abanea o seu corpo ao estar de pé. Repítao cada dúas ou tres semanas, coa mesma postura e o mesmo calzado, e compárese consigo mesmo.", ma_intro: "Mida un percorrido recto na casa ou nun corredor. Poña o móbil no peto do pantalón, saia co sinal ao seu paso de sempre e pare ao chegar.",
    postura: "Como se vai poñer?", p_juntos: "Pés xuntos", p_semi: "Un pé algo adiantado", p_tandem: "Un pé diante do outro, en liña", p_una: "Á pata coxa", seg: "{n} segundos", metros: "Lonxitude do percorrido", m: "{n} metros",
    seguro: "Fágao xunto a unha mesa de cociña ou cunha cadeira a cada lado e, se pode, con alguén preto. Se está mareado ou caeu hai pouco, hoxe non.", como_eq: "Suxeite o móbil plano contra o peito coas dúas mans. Mire a un punto fixo e non fale.",
    empezar: "Comezar", parar: "Parar", preparese: "Colóquese…", quieto: "Quieto", ande: "Ande", esperando: "Agardando o primeiro paso…", perdido: "Moveuse: a medida parou aquí. É un resultado válido.", listo: "Resultado", mg: "abaneo (mg)", aguanto: "segundos aguantados", vel: "metros por segundo", tpo: "segundos",
    menos: "{n} % menos abaneo ca a última vez con esta postura.", mas: "{n} % máis abaneo ca a última vez con esta postura. Un día solto non di nada: mire a tendencia.", igual: "Parecido á última vez.", primera: "É a súa primeira medida: xa ten con que compararse.", nota_eq: "Canto máis baixo, mellor. Non hai valores normais para esta medida cun móbil: só serve para compararse con vostede mesmo.",
    lenta: "Por debaixo de 0,8 metros por segundo, o consenso europeo de sarcopenia recomenda estudalo. Coménteo na súa próxima consulta e repita a medida outro día.", bien: "Por riba de 0,8 metros por segundo, o punto que usan os estudos para detectar marcha lenta.", nota_ma: "Cun móbil o erro pode ser de medio segundo: mellor en 6 ou 10 metros ca en 4. Para un valor de consulta, use a proba SPPB.",
    guardar: "Gardar", guardado: "Medida gardada.", repetir: "Repetir", hist: "As súas medidas", borrar: "Borrar as medidas", sin_sensor: "Este dispositivo non ten sensor de movemento ou non deixa usalo. Probe co teléfono.", permiso: "Falta o permiso do sensor de movemento. Prema outra vez «Comezar» e escolla «Permitir»; se non llo pregunta, actíveo nos axustes do navegador para esta páxina.", pocos: "Non notei pasos claros. Poña o móbil no peto e repita.", fuente: "Corte de 0,8 m/s: Cruz-Jentoft et al., Age Ageing 2019 (EWGSOP2)." },
  eu: { titulo: "Mugikorrarekin neurtu", eq: "Oreka", ma: "Ibiltzeko abiadura", eq_intro: "Telefonoak zutik zaudela gorputza zenbat kulunkatzen den nabaritzen du. Errepikatu bi edo hiru astean behin, jarrera eta oinetako berekin, eta alderatu zeure buruarekin.", ma_intro: "Neurtu ibilbide zuzen bat etxean edo korridore batean. Jarri mugikorra prakako poltsikoan, abiatu seinalearekin zure ohiko erritmoan eta gelditu iristean.",
    postura: "Nola jarriko zara?", p_juntos: "Oinak elkartuta", p_semi: "Oin bat pixka bat aurreratuta", p_tandem: "Oin bat bestearen aurrean, lerroan", p_una: "Hanka baten gainean", seg: "{n} segundo", metros: "Ibilbidearen luzera", m: "{n} metro",
    seguro: "Egin ezazu mahai baten ondoan edo aulki bat alde banatan duzula eta, ahal bada, norbait gertu dela. Zorabiatuta bazaude edo duela gutxi erori bazara, gaur ez.", como_eq: "Eutsi mugikorrari lau bularraren kontra bi eskuekin. Begiratu puntu finko bati eta ez hitz egin.",
    empezar: "Hasi", parar: "Gelditu", preparese: "Jarri zaitez…", quieto: "Geldi", ande: "Ibili", esperando: "Lehen urratsaren zain…", perdido: "Mugitu zara: neurketa hemen gelditu da. Emaitza baliozkoa da.", listo: "Emaitza", mg: "kulunka (mg)", aguanto: "eutsitako segundoak", vel: "metro segundoko", tpo: "segundo",
    menos: "% {n} kulunka gutxiago jarrera honetan azken aldian baino.", mas: "% {n} kulunka gehiago jarrera honetan azken aldian baino. Egun solte batek ez du ezer esaten: begiratu joera.", igual: "Azken aldiaren antzekoa.", primera: "Zure lehen neurketa da: badaukazu zerekin alderatu.", nota_eq: "Zenbat eta txikiagoa, orduan eta hobea. Neurketa honek ez du balio normalik mugikor batekin: zeure buruarekin alderatzeko bakarrik balio du.",
    lenta: "0,8 metro segundoko baino gutxiago bada, sarkopeniari buruzko Europako adostasunak aztertzea gomendatzen du. Aipatu hurrengo kontsultan eta errepikatu neurketa beste egun batean.", bien: "0,8 metro segundoko baino gehiago, azterlanek ibilera motela detektatzeko erabiltzen duten puntua.", nota_ma: "Mugikor batekin errorea segundo erdikoa izan daiteke: hobe 6 edo 10 metrotan 4tan baino. Kontsultako balio baterako, erabili SPPB proba.",
    guardar: "Gorde", guardado: "Neurketa gordeta.", repetir: "Errepikatu", hist: "Zure neurketak", borrar: "Ezabatu neurketak", sin_sensor: "Gailu honek ez du mugimendu-sentsorerik edo ez du erabiltzen uzten. Probatu telefonoarekin.", permiso: "Mugimendu-sentsorearen baimena falta da. Sakatu berriro «Hasi» eta aukeratu «Baimendu»; galdetzen ez badizu, aktibatu orri honetarako nabigatzailearen ezarpenetan.", pocos: "Ez dut urrats argirik nabaritu. Jarri mugikorra poltsikoan eta errepikatu.", fuente: "0,8 m/s-ko muga: Cruz-Jentoft et al., Age Ageing 2019 (EWGSOP2)." },
};
export const tx = textos(TXT);
export const POSTURAS = [["juntos", 30], ["semi", 30], ["tandem", 30], ["una", 20]];
export const CORTE_MARCHA = 0.8;
export const G = 9.81;

/* ---------- cálculo (sin pantalla, para poder probarlo) ---------- */
/** Balanceo: aceleración horizontal eficaz en mg. La dirección de la gravedad sale de la media de la propia medida, así que da igual
    cómo se sujete el teléfono mientras no se gire. muestras = [{ t (ms), x, y, z (m/s², con gravedad) }]. */
export function balanceo(ms) {
  if (ms.length < 40) return null;
  const n = ms.length, m = ms.reduce((a, s) => [a[0] + s.x / n, a[1] + s.y / n, a[2] + s.z / n], [0, 0, 0]), g = Math.hypot(...m) || G, u = m.map((v) => v / g);
  let s2 = 0; for (const s of ms) { const v = s.x * u[0] + s.y * u[1] + s.z * u[2], h2 = Math.max(0, s.x ** 2 + s.y ** 2 + s.z ** 2 - v * v); s2 += h2; }
  return Math.round(Math.sqrt(s2 / n) / g * 1000 * 10) / 10;
}
/** ¿Ha perdido la postura? Un golpe seco (paso, agarrarse) da un pico muy por encima del balanceo de estar quieto. */
export const pierde = (s, ref) => Math.abs(Math.hypot(s.x, s.y, s.z) - ref) > 2.6;
/** Primer y último paso de un recorrido: picos de la aceleración separados ≥ 250 ms. Devuelve { ini, fin, pasos } en ms o null.
    Al tiempo entre picos se le suma medio paso por cada extremo: el primer pico llega cuando ya se ha dado el primer apoyo. */
export function tramoAndado(ms) {
  if (ms.length < 60) return null;
  let g = Math.hypot(ms[0].x, ms[0].y, ms[0].z), s = 0, alto = false, ult = -1e9; const picos = [];
  for (const m of ms) { const mag = Math.hypot(m.x, m.y, m.z); g = g * 0.94 + mag * 0.06; s = s * 0.55 + (mag - g) * 0.45; if (!alto && s > 0.85 && m.t - ult >= 250) { alto = true; ult = m.t; picos.push(m.t); } else if (alto && s < 0.2) alto = false; }
  // fuera los picos sueltos (sacar el móvil, sentarse): se queda la racha más larga con menos de 1,4 s entre pasos
  let mejor = [], act = []; for (const p of picos) { if (act.length && p - act.at(-1) > 1400) act = []; act.push(p); if (act.length > mejor.length) mejor = [...act]; }
  if (mejor.length < 4) return null;
  const paso = (mejor.at(-1) - mejor[0]) / (mejor.length - 1);
  return { ini: mejor[0] - paso / 2, fin: mejor.at(-1) + paso / 2, pasos: mejor.length };
}
export function velocidad(metros, seg) { return Math.round(metros / seg * 100) / 100; }
/** Comparación con la última medida de la misma postura: null si no hay; ±15 % se considera igual. */
export function compara(hist, p, mg) { const u = [...hist].reverse().find((x) => x.p === p); if (!u) return null; const d = Math.round((mg - u.mg) / u.mg * 100); return { d, clave: Math.abs(d) < 15 ? "igual" : d < 0 ? "menos" : "mas" }; }

const CLAVE = "medex.sensores";
export function leer() { try { const o = JSON.parse(localStorage.getItem(CLAVE) || "null") || {}; return { eq: (Array.isArray(o.eq) ? o.eq : []).filter((x) => x && x.mg > 0).slice(-60), ma: (Array.isArray(o.ma) ? o.ma : []).filter((x) => x && x.s > 0).slice(-60) }; } catch { return { eq: [], ma: [] }; } }
const guardar = (o) => { try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch { /* sin almacenamiento */ } };

const CSS = `
.sn-op { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 8px 0 12px; }
.sn-op button { min-height: 52px; padding: 8px 12px; border: 1.5px solid var(--line-strong); border-radius: var(--r-md); background: var(--surface); color: var(--fg); font: inherit; font-weight: 600; line-height: 1.25; text-align: left; cursor: pointer; }
.sn-op button small { display: block; font-weight: 400; color: var(--muted); }
.sn-op button[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); }
.sn-vivo { display: grid; justify-items: center; gap: 10px; padding: 18px 0; text-align: center; }
.sn-diana { width: min(240px, 62vw); aspect-ratio: 1; }
.sn-diana circle { fill: none; stroke: var(--line-strong); stroke-width: 1; } .sn-diana .sn-bola { fill: var(--accent); stroke: none; }
.sn-diana .sn-prog { stroke: var(--accent); stroke-width: 5; stroke-linecap: round; }
.sn-diana text { font: 700 30px var(--mono); fill: var(--fg); text-anchor: middle; }
.sn-seg { font: 700 2.2rem/1 var(--mono); }
.sn-gr { width: 100%; height: 120px; display: block; } .sn-gr path { fill: none; stroke: var(--accent); stroke-width: 2.5; } .sn-gr circle { fill: var(--accent); } .sn-gr line { stroke: var(--precaucion); stroke-dasharray: 4 4; } .sn-gr text { font: 11px var(--mono); fill: var(--muted); }
`;
let V = null, A = null, modo = "eq", post = "juntos", metros = 6, S = null, R = null, falta = null; // falta: por qué no se ha podido medir (se queda escrito, no solo en un aviso que pasa)
const cu = () => V.cu;
async function permiso() {
  if (typeof DeviceMotionEvent === "undefined") return "sin_sensor";
  if (typeof DeviceMotionEvent.requestPermission === "function") { try { if ((await DeviceMotionEvent.requestPermission()) !== "granted") return "permiso"; } catch { return "permiso"; } }
  return null;
}
function para() { if (!S) return; removeEventListener("devicemotion", S.oye); clearInterval(S.reloj); clearTimeout(S.sin); S.bloqueo?.release?.().catch?.(() => {}); S = null; }
async function empezar() {
  prepara();
  falta = await permiso(); if (falta) return pintar();
  R = null; S = { fase: "cuenta", n: modo === "eq" ? 5 : 3, ms: [], ref: 9.81, vistos: 0 };
  try { S.bloqueo = await navigator.wakeLock?.request?.("screen"); } catch { /* sin bloqueo de pantalla */ }
  S.oye = (ev) => { const a = ev.accelerationIncludingGravity; if (!S || !a || a.x == null) return; S.vistos++; const m = { t: performance.now(), x: a.x, y: a.y, z: a.z }; S.ult = m; if (S.fase === "mide") mide(m); else S.ref = S.ref * 0.9 + Math.hypot(m.x, m.y, m.z) * 0.1; };
  addEventListener("devicemotion", S.oye);
  S.sin = setTimeout(() => { if (S && !S.vistos) { para(); falta = "sin_sensor"; pintar(); } }, 2500);
  pintar(); suena("cuenta");
  S.reloj = setInterval(() => {
    if (!S) return;
    if (S.fase === "cuenta") { if (--S.n > 0) { suena("cuenta"); vivo(); return; } S.fase = "mide"; S.t0 = performance.now(); suena("empieza"); vivo(); return; }
    const s = (performance.now() - S.t0) / 1000;
    if (modo === "eq") { const d = POSTURAS.find(([p]) => p === post)[1]; if (s >= d) return acabar(); if (Math.round(s * 2) === d) suena("mitad"); }
    else if (s > 60) return acabar();
    vivo();
  }, modo === "eq" ? 1000 : 1000);
}
function mide(m) {
  S.ms.push(m);
  const t = m.t - S.t0;
  if (modo === "eq") { if (t > 1000 && pierde(m, S.ref)) { S.perdido = true; acabar(); } return; }
  // andando: se da por terminado cuando, tras al menos 4 pasos, pasan 1,8 s sin ninguno
  if (t > 2500 && S.ms.length % 15 === 0) { const a = tramoAndado(S.ms); if (a && m.t - a.fin > 1800) acabar(); }
}
function acabar() {
  const s = S; if (!s) return; const seg = (performance.now() - s.t0) / 1000; para();
  if (modo === "eq") {
    const util = s.ms.filter((m) => m.t - s.t0 > 800 && (!s.perdido || m.t < s.ms.at(-1).t - 400)), mg = balanceo(util.length >= 40 ? util : s.ms);
    if (mg == null) { falta = "sin_sensor"; return pintar(); }
    R = { tipo: "eq", p: post, s: Math.min(Math.round(seg), POSTURAS.find(([p]) => p === post)[1]), mg, perdido: !!s.perdido, cmp: compara(leer().eq, post, mg) };
  } else {
    const a = tramoAndado(s.ms); if (!a) { suena("aviso"); A.toast(tx("pocos"), { ms: 6000 }); return pintar(); }
    const t = Math.round((a.fin - a.ini) / 100) / 10; R = { tipo: "ma", m: metros, s: t, v: velocidad(metros, t) };
  }
  suena("fin"); pintar();
}
function vivo() {
  const c = cu().querySelector("#sn-vivo"); if (!c || !S) return;
  const d = POSTURAS.find(([p]) => p === post)[1], s = S.fase === "mide" ? (performance.now() - S.t0) / 1000 : 0, u = S.ult;
  const dx = u ? Math.max(-40, Math.min(40, (u.x - (S.ms[0]?.x ?? u.x)) * 14)) : 0, dy = u ? Math.max(-40, Math.min(40, (u.z - (S.ms[0]?.z ?? u.z)) * 14)) : 0;
  const n = S.fase === "cuenta" ? S.n : modo === "eq" ? Math.max(0, Math.ceil(d - s)) : Math.floor(s);
  c.innerHTML = `<svg class="sn-diana" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle cx="60" cy="60" r="36"/><circle cx="60" cy="60" r="18"/>${modo === "eq" && S.fase === "mide" ? `<circle class="sn-prog" cx="60" cy="60" r="54" stroke-dasharray="${(s / d * 339).toFixed(0)} 339" transform="rotate(-90 60 60)"/><circle class="sn-bola" cx="${60 + dx}" cy="${60 + dy}" r="6"/>` : ""}${modo === "eq" && S.fase === "mide" ? "" : `<text x="60" y="71">${n}</text>`}</svg>${modo === "eq" && S.fase === "mide" ? `<span class="sn-seg" aria-hidden="true">${n}</span>` : ""}<b role="timer" aria-live="assertive">${S.fase === "cuenta" ? tx("preparese") : modo === "eq" ? tx("quieto") : tx("ande")}</b><button type="button" class="btn-sec" data-a="parar">${tx("parar")}</button>`;
}
function grafica(l, y, corte = null) {
  if (l.length < 2) return "";
  const W = 320, H = 110, vs = l.map(y), max = Math.max(...vs, corte || 0) * 1.12, min = Math.min(...vs, corte || Infinity) * 0.85, X = (i) => 12 + i * (W - 24) / (l.length - 1), Y = (v) => H - 16 - (v - min) / (max - min || 1) * (H - 32);
  return `<svg class="sn-gr" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(vs.map((v) => num(v, 2)).join(", "))}">${corte ? `<line x1="0" x2="${W}" y1="${Y(corte)}" y2="${Y(corte)}"/>` : ""}<path d="M${vs.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("L")}"/>${vs.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.5"/>`).join("")}</svg>`;
}
const fecha = (f) => new Date(f).toLocaleDateString(idioma(), { day: "numeric", month: "short" });
function historial() {
  const H = leer(), l = modo === "eq" ? H.eq.filter((x) => x.p === post) : H.ma; if (!l.length) return "";
  return `<h3>${tx("hist")}</h3>${modo === "eq" ? grafica(l.slice(-12), (x) => x.mg) : grafica(l.slice(-12).map((x) => ({ ...x, v: velocidad(x.m, x.s) })), (x) => x.v, CORTE_MARCHA)}<ul class="vn-nota" style="padding-left:18px">${[...l].reverse().slice(0, 6).map((x) => `<li>${fecha(x.f)} · ${modo === "eq" ? `${num(x.mg, 1)} mg · ${tx("seg", { n: x.s })}` : `${num(velocidad(x.m, x.s), 2)} m/s · ${tx("m", { n: x.m })}`}</li>`).join("")}</ul><button type="button" class="btn-sec sm" data-a="borrar">${tx("borrar")}</button>`;
}
function pintar() {
  const seg = `<div class="vn-segm" role="group" aria-label="${tx("titulo")}">${["eq", "ma"].map((m) => `<button type="button" data-a="modo" data-v="${m}" aria-pressed="${modo === m}">${tx(m)}</button>`).join("")}</div>`;
  if (S) { cu().innerHTML = `<div class="sn-vivo" id="sn-vivo"></div>`; vivo(); return; }
  let r = "";
  if (R?.tipo === "eq") r = `<div class="vn-caja" role="status"><b>${tx("listo")}</b><div class="vn-cifras"><div><b>${num(R.mg, 1)}</b><small>${tx("mg")}</small></div><div><b>${R.s}</b><small>${tx("aguanto")}</small></div></div><p>${R.perdido ? tx("perdido") + " " : ""}${R.cmp ? tx(R.cmp.clave, { n: Math.abs(R.cmp.d) }) : tx("primera")}</p>`;
  else if (R?.tipo === "ma") r = `<div class="vn-caja" role="status"><b>${tx("listo")}</b><div class="vn-cifras"><div><b>${num(R.v, 2)}</b><small>${tx("vel")}</small></div><div><b>${num(R.s, 1)}</b><small>${tx("tpo")}</small></div></div><p>${tx(R.v <= CORTE_MARCHA ? "lenta" : "bien")}</p>`;
  if (R) r += `<div class="vn-acc">${R.ok ? "" : `<button type="button" class="btn" data-a="guardar">${tx("guardar")}</button>`}<button type="button" class="btn-sec" data-a="empezar">${tx("repetir")}</button></div></div>`;
  const op = modo === "eq" ? `<h3>${tx("postura")}</h3><div class="sn-op">${POSTURAS.map(([p, s]) => `<button type="button" data-a="post" data-v="${p}" aria-pressed="${post === p}">${tx("p_" + p)}<small>${tx("seg", { n: s })}</small></button>`).join("")}</div><p>${tx("como_eq")}</p>`
    : `<h3>${tx("metros")}</h3><div class="sn-op">${[4, 6, 10].map((m) => `<button type="button" data-a="metros" data-v="${m}" aria-pressed="${metros === m}">${tx("m", { n: m })}</button>`).join("")}</div>`;
  if (falta) r = `<p class="vn-aviso rojo" role="alert">${tx(falta)}</p>` + r;
  cu().innerHTML = `${seg}<p class="vn-intro" style="margin-top:12px">${tx(modo + "_intro")}</p>${r}${R ? "" : `<p class="vn-aviso">${tx("seguro")}</p>${op}<div class="vn-acc"><button type="button" class="btn" data-a="empezar">${tx("empezar")}</button></div>`}<p class="vn-nota">${tx(modo === "eq" ? "nota_eq" : "nota_ma")}</p>${historial()}${modo === "ma" ? `<p class="vn-nota"><a href="https://doi.org/10.1093/ageing/afy169" target="_blank" rel="noopener noreferrer">${tx("fuente")}</a></p>` : ""}`;
}
function clic(ev, b) {
  const a = b.dataset.a, v = b.dataset.v;
  if (a === "modo") { modo = v; R = null; falta = null; pintar(); }
  else if (a === "post") { post = v; pintar(); } else if (a === "metros") { metros = Number(v); pintar(); }
  else if (a === "empezar") empezar(); else if (a === "parar") { para(); pintar(); }
  else if (a === "guardar") { const o = leer(); if (R.tipo === "eq") o.eq.push({ f: Date.now(), p: R.p, s: R.s, mg: R.mg }); else o.ma.push({ f: Date.now(), m: R.m, s: R.s }); guardar(o); R.ok = true; A.toast(tx("guardado"), { ms: 3000 }); pintar(); }
  else if (a === "borrar") { const o = leer(), antes = JSON.stringify(o); if (modo === "eq") o.eq = o.eq.filter((x) => x.p !== post); else o.ma = []; guardar(o); pintar(); A.toast(tx("borrar"), { accion: "↩", onAccion: () => { guardar(JSON.parse(antes)); pintar(); }, ms: 6000 }); }
}
export function abrir(api, arg = null) {
  A = api; V ||= ventana({ id: "sensores", css: CSS, clic, alCerrar: () => { para(); R = null; } });
  modo = arg === "marcha" ? "ma" : "eq"; R = null; falta = null; pintar(); V.abre(tx("titulo"), A.cerrar());
}
