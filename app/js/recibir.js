/* «Compartir» hacia la aplicación (tercera tanda, 26): la foto de la caja, el PDF de la hoja de medicación o el texto que llegan desde otra
   app del móvil. El service worker los deja en IndexedDB y esta ventana los pasa a los lectores de siempre (foto, PDF y lista pegada). */
import { textos, esc, ventana } from "./ventana.js?v=202612221203";
import { lee, quita } from "./almacen.js?v=202612221203";
const TXT = {
  es: { titulo: "Le ha llegado esto", intro: "Es lo que ha compartido desde otra aplicación. Se lee en su dispositivo y no se envía a nadie.", leer: "Leer los medicamentos", texto: "Texto", foto: "Foto", pdf: "PDF", descartar: "Descartar", nada: "No ha llegado nada. En otra aplicación, elija «Compartir» y después Pauta Activa. Funciona en Android con la aplicación instalada.", otro: "Este tipo de archivo no se puede leer: comparta una foto, un PDF o un texto." },
  en: { titulo: "You have received this", intro: "This is what you shared from another app. It is read on your device and is not sent to anyone.", leer: "Read the medicines", texto: "Text", foto: "Photo", pdf: "PDF", descartar: "Discard", nada: "Nothing has arrived. In another app, choose “Share” and then Pauta Activa. It works on Android with the app installed.", otro: "This type of file cannot be read: share a photo, a PDF or some text." },
  ca: { titulo: "Us ha arribat això", intro: "És el que heu compartit des d'una altra aplicació. Es llegeix al vostre dispositiu i no s'envia a ningú.", leer: "Llegeix els medicaments", texto: "Text", foto: "Foto", pdf: "PDF", descartar: "Descarta", nada: "No ha arribat res. En una altra aplicació, trieu «Comparteix» i després Pauta Activa. Funciona a Android amb l'aplicació instal·lada.", otro: "Aquest tipus de fitxer no es pot llegir: compartiu una foto, un PDF o un text." },
  gl: { titulo: "Chegoulle isto", intro: "É o que compartiu desde outra aplicación. Lese no seu dispositivo e non se envía a ninguén.", leer: "Ler os medicamentos", texto: "Texto", foto: "Foto", pdf: "PDF", descartar: "Descartar", nada: "Non chegou nada. Noutra aplicación, escolla «Compartir» e despois Pauta Activa. Funciona en Android coa aplicación instalada.", otro: "Este tipo de ficheiro non se pode ler: comparta unha foto, un PDF ou un texto." },
  eu: { titulo: "Hau iritsi zaizu", intro: "Beste aplikazio batetik partekatu duzuna da. Zure gailuan irakurtzen da eta ez zaio inori bidaltzen.", leer: "Irakurri sendagaiak", texto: "Testua", foto: "Argazkia", pdf: "PDFa", descartar: "Baztertu", nada: "Ez da ezer iritsi. Beste aplikazio batean, aukeratu «Partekatu» eta gero Pauta Activa. Android-en funtzionatzen du, aplikazioa instalatuta.", otro: "Fitxategi mota hau ezin da irakurri: partekatu argazki bat, PDF bat edo testu bat." },
};
const tx = textos(TXT);
const CSS = `.rc-l { display: grid; gap: 10px; } .rc-l img { max-width: 100%; max-height: 40dvh; border-radius: var(--r-md); display: block; } .rc-l pre { margin: 0; max-height: 30dvh; overflow: auto; white-space: pre-wrap; font: inherit; }`;
let V = null, A = null, D = null, urls = [];
const tipo = (f) => (f.type.startsWith("image/") ? "foto" : f.type === "application/pdf" || /\.pdf$/i.test(f.name) ? "pdf" : f.type.startsWith("text/") ? "texto" : null);
function pintar() {
  urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
  const L = [...(D?.texto ? [{ k: "texto", x: D.texto }] : []), ...(D?.archivos || []).map((f) => ({ k: tipo(f), f }))];
  V.cu.innerHTML = L.length ? `<p class="vn-intro">${tx("intro")}</p><div class="rc-l">${L.map((o, i) => { let v = ""; if (o.k === "foto") { const u = URL.createObjectURL(o.f); urls.push(u); v = `<img src="${u}" alt="${tx("foto")}">`; } else if (o.k === "texto" && o.x) v = `<pre>${esc(o.x)}</pre>`; else v = `<p>${esc(o.f?.name || "")}</p>`; return `<div class="vn-caja"><b>${o.k ? tx(o.k) : ""}</b>${v}${o.k ? `<div class="vn-acc"><button type="button" class="btn" data-a="leer" data-i="${i}">${tx("leer")}</button></div>` : `<p class="vn-nota">${tx("otro")}</p>`}</div>`; }).join("")}</div><div class="vn-acc"><button type="button" class="btn-sec" data-a="fuera">${tx("descartar")}</button></div>` : `<p>${tx("nada")}</p>`;
  V.lista = L;
}
/** Entrega el archivo al selector de siempre, como si se hubiera elegido a mano. */
function entrega(sel, f) { const i = document.querySelector(sel), dt = new DataTransfer(); dt.items.add(f); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); }
async function clic(ev, b) {
  if (b.dataset.a === "fuera") { D = null; await quita("compartido"); V.d.close(); return; }
  const o = V.lista[Number(b.dataset.i)], txt = o.k === "texto" ? o.x ?? (await o.f.text()) : null; V.d.close(); await quita("compartido");
  if (txt != null) { document.querySelector("#pegar-wrap").hidden = false; const p = document.querySelector("#pegar"); p.value = txt; A.desplazar(p); document.querySelector("#btn-importar").click(); }
  else entrega(o.k === "pdf" ? "#pdf-input" : "#foto-input", o.f);
}
export async function abrir(api) { A = api; V ||= ventana({ id: "recibir", css: CSS, clic, alCerrar: () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; } }); D = await lee("compartido"); if (D && Date.now() - D.f > 864e5) { D = null; quita("compartido"); } pintar(); V.abre(tx("titulo"), A.cerrar()); }
