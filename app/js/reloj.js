/* «¿Cuándo?» como reloj de 24 horas (mejora 919): las mismas franjas que la tira de horas (engine.js: ventanaEntrenamiento), en un
   círculo con las 0 arriba y las 12 abajo, las tomas en su hora y la aguja de ahora. Es un dibujo de lo que ya dice el texto. */
import { textos, num } from "./ventana.js?v=202612241626";
const TXT = {
  es: { aria: "Reloj de 24 horas con las franjas para entrenar y las tomas", ahora: "ahora", bien: "Momento preferible", ojo: "Mejor evitar", no: "No entrene", toma: "Toma de medicación" },
  en: { aria: "24-hour clock with training windows and doses", ahora: "now", bien: "Preferable time", ojo: "Better avoided", no: "Do not train", toma: "Medication dose" },
  ca: { aria: "Rellotge de 24 hores amb les franges per entrenar i les preses", ahora: "ara", bien: "Moment preferible", ojo: "Millor evitar", no: "No entreneu", toma: "Presa de medicació" },
  gl: { aria: "Reloxo de 24 horas coas franxas para adestrar e as tomas", ahora: "agora", bien: "Momento preferible", ojo: "Mellor evitar", no: "Non adestre", toma: "Toma de medicación" },
  eu: { aria: "24 orduko erlojua, entrenatzeko tarteekin eta hartualdiekin", ahora: "orain", bien: "Une hobetsia", ojo: "Hobe saihestea", no: "Ez entrenatu", toma: "Botiken hartualdia" },
};
const tx = textos(TXT);
const pt = (h, r) => { const a = (h / 24) * 2 * Math.PI - Math.PI / 2; return [(110 + r * Math.cos(a)).toFixed(2), (110 + r * Math.sin(a)).toFixed(2)]; };
const arco = (a, b, r) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return `M${x1} ${y1}A${r} ${r} 0 ${b - a > 12 ? 1 : 0} 1 ${x2} ${y2}`; };
/** horas: [{ h, nivel }]; tomas: [{ h, n }]; ahora: hora con decimales. Devuelve el HTML del reloj con su leyenda. */
export function reloj({ horas, tomas, ahora }) {
  const tramos = []; // horas seguidas del mismo nivel, juntas
  for (const x of horas) { const u = tramos.at(-1); if (u && u.nivel === x.nivel && u.b === x.h) u.b = x.h + 1; else tramos.push({ nivel: x.nivel, a: x.h, b: x.h + 1 }); }
  const niveles = new Set(tramos.map((x) => x.nivel)), ley = [["verde", "bien"], ["ambar", "ojo"], ["rojo", "no"]].filter(([n]) => niveles.has(n));
  const [ax, ay] = pt(ahora, 66), [bx, by] = pt(ahora, 104);
  return `<svg class="r24" viewBox="0 0 220 220" role="img" aria-label="${tx("aria")}"><circle class="via" cx="110" cy="110" r="86"/>
    ${tramos.map((x) => `<path class="t-${x.nivel}" d="${arco(x.a + .12, x.b - .12, 86)}"/>`).join("")}
    ${[0, 3, 6, 9, 12, 15, 18, 21].map((h) => { const [x, y] = pt(h, 60); return `<text class="${h % 6 ? "" : "g"}" x="${x}" y="${y}" dy=".35em">${h}</text>`; }).join("")}
    ${tomas.map((x) => { const [cx, cy] = pt(x.h, 86); return `<g class="toma"><circle cx="${cx}" cy="${cy}" r="12"/><text x="${cx}" y="${cy}" dy=".35em">${x.n}</text></g>`; }).join("")}
    <line class="aguja" x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}"/><text class="hora" x="110" y="106">${String(Math.floor(ahora)).padStart(2, "0")}:${String(Math.floor((ahora % 1) * 60)).padStart(2, "0")}</text><text class="sub" x="110" y="124">${tx("ahora")}</text></svg>
    <ul class="r24-ley">${ley.map(([n, k]) => `<li class="t-${n}"><i></i>${tx(k)}</li>`).join("")}${tomas.length ? `<li class="t-toma"><i>${num(tomas[0].n)}</i>${tx("toma")}</li>` : ""}</ul>`;
}
