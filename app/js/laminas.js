/* Ilustraciones de los 45 ejercicios (v1.10.0), para la ficha, la pantalla grande y las hojas impresas. De cada una hay tres archivos en assets/img:
   ej-<id>.webp (la escena entera, fondo morado), ej-<id>-m.webp (miniatura cuadrada de la postura que mejor lo explica; la pone js/pictos.js)
   y ej-<id>-p.webp (para papel: fondo blanco, todas las posturas en una tira de cuadros iguales). */
import { rutaLamina } from "./pictos.js?v=202612220957";

/** De cada una: cuántas posturas trae, cuál la explica mejor, ancho y alto de cada cuadro de la tira, y alto de la escena entera (960 de ancho). */
export const LAMINAS = { abduccion_pie: [2, 1, 307, 531, 624], curl_femoral: [2, 1, 386, 545, 640], extension_cadera: [2, 1, 427, 521, 626], talones: [2, 1, 319, 543, 640], tandem: [1, 0, 551, 692, 676], unpie: [1, 0, 505, 700, 676], zancada: [2, 1, 354, 542, 637], abduccion_sentado: [2, 1, 273, 522, 627], agarre: [1, 0, 448, 725, 676], giro_sentado: [2, 1, 260, 580, 640], marcha_sentado: [2, 1, 369, 511, 616], rodilla: [2, 1, 380, 484, 589], sentadilla: [2, 1, 434, 536, 638], silla_rapida: [2, 1, 322, 535, 638], silla: [3, 1, 267, 476, 580], talones_sentado: [2, 1, 335, 529, 632], bisagra: [2, 1, 268, 558, 640], brazo: [2, 1, 198, 568, 640], elevacion_lateral: [2, 1, 443, 522, 626], hombro: [2, 1, 179, 571, 640], jalon_banda: [2, 1, 352, 540, 628], press_sentado: [2, 1, 331, 492, 596], remo_mancuerna: [2, 1, 363, 420, 525], remo_sentado: [2, 1, 383, 473, 577], remo: [2, 1, 380, 481, 585], triceps: [2, 1, 342, 562, 640], escalon: [3, 1, 233, 506, 611], estirar_gemelo: [1, 0, 567, 716, 676], flexion_inclinada: [2, 1, 448, 418, 522], pared: [2, 1, 357, 560, 640], sentadilla_pared: [1, 0, 496, 700, 676], bocaarriba: [2, 1, 491, 210, 457], cuadrupedia: [2, 1, 489, 241, 457], levantarse_suelo: [4, 1, 345, 352, 936], plancha: [1, 0, 739, 247, 457], puente: [2, 1, 444, 164, 457], bici: [1, 0, 392, 683, 676], estirar: [3, 1, 399, 493, 598], giro: [2, 1, 303, 580, 640], marcha: [1, 0, 402, 669, 676], paseo_carga: [1, 0, 306, 706, 676], paso_lateral: [2, 1, 530, 580, 640], puntillas: [2, 1, 361, 520, 617], respirar: [2, 0, 135, 557, 640], talonpunta: [1, 0, 738, 682, 936] };
/** Dirección de la ilustración entera de un ejercicio (null si no tiene). */
export const lamina = (id) => (LAMINAS[id] ? rutaLamina(id) : null);
/** Una postura (o la que mejor lo explica) sobre blanco, para las hojas impresas. Se comporta como una imagen que cabe entera en su hueco. */
export function papel(id, i = null, clase = "ej-papel") {
  const L = LAMINAS[id]; if (!L) return ""; const [n, k, w, h] = L, x = i ?? k;
  // el svg de dentro recorta: sin él asomarían las posturas vecinas cuando el hueco es más ancho que el cuadro
  return `<svg class="${clase}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false"><svg style="width:${w}px;height:${h}px" viewBox="${x * w} 0 ${w} ${h}"><image href="${rutaLamina(id, "-p")}" width="${n * w}" height="${h}"/></svg></svg>`;
}
export const posturas = (id) => LAMINAS[id]?.[0] || 0;
export const altoLamina = (id) => LAMINAS[id]?.[4] || 640;
/** Descarga las ilustraciones de papel que hacen falta y dice cuáles han llegado (sin conexión puede faltar alguna). */
export async function traerPapel(ids) {
  const r = await Promise.all([...new Set(ids)].filter((x) => LAMINAS[x]).map((id) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(id); i.onerror = () => ok(null); i.src = rutaLamina(id, "-p"); setTimeout(() => ok(null), 8000); })));
  return new Set(r.filter(Boolean));
}
