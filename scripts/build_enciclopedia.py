#!/usr/bin/env python3
"""Genera la enciclopedia pública «X y ejercicio» (app/enciclopedia/): una página estática por cada principio de la base
(fármacos, suplementos y plantas) y por cada situación clínica, más un índice con buscador, y las añade a sitemap.xml.

Solo publica contenido YA REVISADO de la base (reglas con «revisado»: true): no inventa ni resume nada. Cada página invita a
abrir la aplicación con ese medicamento (../#farmaco=<id>) o con la receta de esa situación (../#abre=receta:<id>).
Además (v1.8): interacciones importantes y preguntas frecuentes en cada página (con los mismos textos revisados), comparadores
«A o B» en comparar/ y todo en inglés en en/, con las traducciones de app/data/en/contenido.json y el aviso de que no se han revisado.

Uso: python3 scripts/build_enciclopedia.py     (hay que repetirlo cuando cambie app/data/kb.json; scripts/test.mjs lo vigila)
"""
import html, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "app"
SAL = APP / "enciclopedia"
SITIO = "https://medicacionyejercicio.fuerzabasadaenevidencia.com"
AUTOR = "Dr. Pelayo Fernández Cidón"
kb = json.loads((APP / "data/kb.json").read_text(encoding="utf-8"))
ddi = json.loads((APP / "data/ddi_curated.json").read_text(encoding="utf-8"))["interacciones"]
EN = json.loads((APP / "data/en/contenido.json").read_text(encoding="utf-8"))["h"]
fichas = json.loads((APP / "data/fichas.json").read_text(encoding="utf-8"))
i18n = (APP / "js/i18n.js").read_text(encoding="utf-8")

e = lambda s: html.escape(str(s), quote=True)
FACIL = {l.split("|")[0]: l.split("|")[1:] for l in (ROOT / "data/facil/es.txt").read_text(encoding="utf-8").strip().split("\n")}
FACIL_OK = set((ROOT / "data/facil/revisado.txt").read_text(encoding="utf-8").split()) if (ROOT / "data/facil/revisado.txt").exists() else set()
slug = lambda pid: pid.replace("_", "-")
AMBITOS = [("general", "En general"), ("aerobico", "Ejercicio aeróbico"), ("fuerza", "Ejercicio de fuerza"), ("equilibrio", "Equilibrio y caídas")]
NIVEL = {k: v["etiqueta"] for k, v in kb["niveles"].items()}
MARCADORES = {"ieca_ara", "diuretico", "aine", "estatina", "fibrato", "corticoide", "serotoninergico"}  # señales que nombran una familia, no un efecto
TIPO = {"suplemento": "Suplemento", "planta": "Planta medicinal"}
# situaciones clínicas: id → (clave del nombre en el diccionario, reglas revisadas propias de la situación)
SITUACIONES = [
    ("diabetes", "sit.diabetes", ["diabetes_pies"]), ("insuficiencia_cardiaca", "sit.ic", ["ic_ejercicio"]), ("renal", "sit.renal.pac", ["renal_grave"]),
    ("marcapasos", "sit.marcapasos", ["marcapasos_fc", "dai_fc"]), ("osteoporosis", "sit.osteoporosis", ["osteoporosis_plan"]), ("epoc_asma", "sit.epoc", ["epoc_plan"]),
    ("oxigeno", "sit.oxigeno", ["oxigeno_cond"]), ("embarazo", "sit.embarazo", ["embarazo"]), ("hipertension", "sit.hipertension", ["hipertension_cond"]),
    ("cardiopatia_isquemica", "sit.cardiopatia", ["cardiopatia_isquemica"]), ("fibrilacion_auricular", "sit.fa", ["fibrilacion_auricular"]), ("aneurisma_aorta", "sit.aneurisma", ["aneurisma_aorta"]),
    ("ictus", "sit.ictus", ["ictus"]), ("cancer", "sit.cancer", ["cancer_cond"]), ("artrosis", "sit.artrosis", ["artrosis"]), ("epilepsia", "sit.epilepsia", ["epilepsia_cond"]),
    ("hepatopatia", "sit.hepatopatia", ["hepatopatia_cond"]), ("obesidad", "sit.obesidad", ["obesidad_cond"]),
]
COND_TXT = {"renal": "enfermedad del riñón"}


def nombre_sit(clave):
    m = re.search(r'"' + re.escape(clave) + r'": "((?:[^"\\]|\\.)*)"', i18n)
    assert m, clave
    return json.loads('"' + m.group(1) + '"')


def recorta(txt, n=158):
    txt = " ".join(txt.split()).replace("'", "’")
    if len(txt) <= n:
        return txt
    c = txt[: n - 1]
    return c[: c.rfind(" ")].rstrip(",;:. ") + "…"


def fnv(t):
    h = 0x811C9DC5
    for b in t.encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


IDI = "es"  # idioma que se está generando
EXTRA = {"Cirrosis o hepatopatía avanzada": "Cirrhosis or advanced liver disease", "Oxígeno en casa": "Home oxygen", "somnolencia": "drowsiness"}
SIN = set()  # textos sin traducción (se quedan en español)


def T(t):
    """Texto de la base en el idioma que toca."""
    if IDI == "es" or not t:
        return t
    x = EN.get(fnv(t)) or EXTRA.get(t)
    if x is None:
        SIN.add(t)
        return t
    return x


# textos propios de las páginas
UI = {
    "y_ej": ("{x} y ejercicio físico", "{x} and exercise"), "tit": ("{x} y ejercicio físico: qué tener en cuenta · Pauta Activa", "{x} and exercise: what to keep in mind · Pauta Activa"), "desc": ("{x} y ejercicio: {y}", "{x} and exercise: {y}"), "desc_s": ("{x} y ejercicio físico: {y}", "{x} and physical exercise: {y}"),
    "tambien": ("También como: ", "Also sold as: "), "familia": ("Familia", "Class"), "general": ("En general", "In general"), "aerobico": ("Ejercicio aeróbico", "Aerobic exercise"), "fuerza": ("Ejercicio de fuerza", "Strength exercise"), "equilibrio": ("Equilibrio y caídas", "Balance and falls"),
    "suplemento": ("Suplemento", "Supplement"), "planta": ("Planta medicinal", "Medicinal plant"), "fuente": ("Fuente: ", "Source: "), "hora": ("Mejor no entrenar entre {a} y {b} horas después de la toma: {m}.", "Better not to train between {a} and {b} hours after the dose: {m}."),
    "notar": ("Qué puede notar al moverse", "What you may notice when moving"), "hermanos": ("Otros de la misma familia", "Others in the same class"), "ficha": ("Ficha técnica de {x} (AEMPS, CIMA)", "Summary of product characteristics of {x} (AEMPS, CIMA, in Spanish)"), "fuentes": ("Fuentes", "Sources"), "pocas": ("En pocas palabras", "In a few words"),
    "cta_t": ("¿Toma algo más?", "Do you take anything else?"), "cta_x": ("Esta página habla de un solo medicamento. Pauta Activa cruza toda su lista, con sus dosis y su situación, y le prepara un plan de ejercicio a su medida. Sin registro: sus datos no salen de su dispositivo.", "This page covers a single medicine. Pauta Activa cross-checks your whole list, with your doses and your situation, and prepares an exercise plan for you. No sign-up: your data stay on your device."), "cta_b": ("Abrir {x} en Pauta Activa", "Open {x} in Pauta Activa"),
    "inter": ("Interacciones importantes", "Important interactions"), "inter_x": ("Con lo que más cuidado hay que tener si lo toma a la vez. No deje ni cambie nada por su cuenta: consúltelo.", "What needs most care if taken together. Do not stop or change anything on your own: ask first."),
    "faq": ("Preguntas frecuentes", "Frequently asked questions"), "q_nota": ("¿Qué puedo notar al entrenar si tomo {x}?", "What may I notice when training if I take {x}?"), "a_nota": ("Entre otras cosas: {y}.", "Among other things: {y}."), "q_hora": ("¿A qué hora conviene entrenar si tomo {x}?", "What time is best for training if I take {x}?"), "q_pulso": ("¿Me sirve el pulso para medir el esfuerzo si tomo {x}?", "Can I use my pulse to gauge effort if I take {x}?"), "q_con": ("¿Puedo tomar {x} junto con {y}?", "Can I take {x} together with {y}?"),
    "comp": ("Comparado con otros, para el ejercicio", "Compared with others, for exercise"), "o": ("{a} o {b}", "{a} or {b}"), "c_tit": ("{a} o {b} y ejercicio físico: qué cambia · Pauta Activa", "{a} or {b} and exercise: what changes · Pauta Activa"), "c_h1": ("{a} o {b}: qué cambia al hacer ejercicio", "{a} or {b}: what changes when you exercise"),
    "c_aviso": ("Esta comparación habla solo del ejercicio. No sirve para elegir ni para cambiar de medicamento: eso lo decide con quien se lo receta.", "This comparison is only about exercise. It is not for choosing or switching medicines: decide that with whoever prescribes them."), "c_igual": ("Para el ejercicio, la base de Pauta Activa recoge las mismas precauciones para los dos.", "For exercise, the Pauta Activa base lists the same precautions for both."), "c_dif": ("Lo que cambia", "What changes"), "c_comun": ("Lo que comparten", "What they share"), "c_nada": ("Nada propio que destacar.", "Nothing specific to highlight."), "c_ver": ("Ver todo sobre {x}", "See everything about {x}"),
    "c_desc": ("{a} o {b} al hacer ejercicio: en qué se parecen y en qué cambian las precauciones, con sus fuentes. No sirve para cambiar de medicamento.", "{a} or {b} when exercising: how the precautions are alike and how they differ, with sources. Not for switching medicines."), "c_todos": ("¿Este o este otro? Comparados para el ejercicio", "This one or that one? Compared for exercise"),
    "s_etq": ("Situación clínica", "Condition"), "s_sub": ("Qué cambia al hacer ejercicio", "What changes when exercising"), "s_saber": ("Lo que conviene saber", "What to know"), "s_med": ("Y según su medicación", "And depending on your medicines"), "s_med_x": ("Pauta Activa cruza además esta situación con lo que toma. Entre otras cosas, avisa de:", "Pauta Activa also cross-checks this condition with what you take. Among other things, it warns about:"), "s_cta": ("Su receta de ejercicio", "Your exercise prescription"), "s_cta_x": ("En la aplicación tiene la dosis de referencia para esta situación (frecuencia, intensidad, tiempo y tipo), cruzada con su medicación, y un plan semanal. Sin registro: sus datos no salen de su dispositivo.", "The app has the reference dose for this condition (frequency, intensity, time and type), cross-checked with your medicines, and a weekly plan. No sign-up: your data stay on your device."), "s_cta_b": ("Ver la receta en Pauta Activa", "See the prescription in Pauta Activa"), "s_miga": ("Situaciones clínicas", "Conditions"),
    "enc": ("Enciclopedia", "Encyclopedia"), "abrir": ("Abrir la aplicación", "Open the app"), "pie": ("Contenido de la base de conocimiento de Pauta Activa (versión {v}). Autor: {a}, médico internista. Todas las recomendaciones llevan su fuente y están revisadas.", "Content from the Pauta Activa knowledge base (version {v}). Author: {a}, internal medicine physician. Every recommendation carries its source and has been reviewed in Spanish; the English translation has not been clinically reviewed."), "metodo": ("Fuentes y método", "Sources and method"), "legal": ("Información legal", "Legal information"), "indice": ("Índice de la enciclopedia", "Encyclopedia index"), "otro": ("English", "Español"),
    "i_h1": ("Medicamentos y ejercicio físico", "Medicines and exercise"), "i_tit": ("Medicamentos y ejercicio físico: enciclopedia · Pauta Activa", "Medicines and exercise: encyclopedia · Pauta Activa"), "i_sub": ("Qué tener en cuenta al moverse con cada medicamento y en cada situación clínica. Con sus fuentes.", "What to keep in mind when moving with each medicine and each condition. With sources."), "i_pa": ("principios activos", "active ingredients"), "i_sp": ("suplementos y plantas", "supplements and plants"), "i_sit": ("situaciones clínicas", "conditions"),
    "i_busca": ("<b>Busque su medicamento</b> por el nombre, la marca o la familia", "<b>Search for your medicine</b> by name, brand (in Spain) or class"), "i_ph": ("Por ejemplo: bisoprolol, Sintrom, estatinas…", "For example: bisoprolol, Sintrom, statins…"), "i_az": ("Medicamentos, suplementos y plantas", "Medicines, supplements and plants"), "i_cta": ("¿Toma varios?", "Do you take several?"), "i_cta_x": ("Lo importante suele estar en la combinación. Pauta Activa cruza toda su lista, con sus dosis y su situación, y le prepara un plan de ejercicio a su medida. Sin registro: sus datos no salen de su dispositivo.", "What matters is often the combination. Pauta Activa cross-checks your whole list, with your doses and your situation, and prepares an exercise plan for you. No sign-up: your data stay on your device."), "i_cta_b": ("Abrir Pauta Activa", "Open Pauta Activa"),
    "i_desc": ("Qué tener en cuenta al hacer ejercicio con {a} medicamentos, suplementos y plantas y en {b} situaciones clínicas. Con sus fuentes y buscador.", "What to keep in mind when exercising with {a} medicines, supplements and plants and in {b} conditions. With sources and a search box."), "r1": (" resultado", " result"), "rn": (" resultados", " results"), "r0": ("Sin resultados: pruebe con otro nombre o con la marca.", "No results: try another name or the brand."),
    "dosis_alta": ("con dosis altas", "at high doses"), "desde": ("desde los {n} años", "from age {n}"), "si_tiene": ("si tiene {x}", "if you have {x}"), "rinon": ("enfermedad del riñón", "kidney disease"),
}


def U(k, **v):
    t = UI[k][0 if IDI == "es" else 1]
    for a, b in v.items():
        t = t.replace("{" + a + "}", str(b))
    return t


def condicion(si, nombres):
    """Etiqueta de una regla condicional («Con dosis altas», «Desde los 65 años»…)."""
    if not si:
        return ""
    p = []
    if si.get("dosis") == "alta":
        p.append(U("dosis_alta"))
    if si.get("edad_min"):
        p.append(U("desde", n=si["edad_min"]))
    if si.get("condicion"):
        p.append(U("si_tiene", x=U("rinon") if si["condicion"] == "renal" else nombres.get(si["condicion"], si["condicion"]).lower()))
    t = ", ".join(p)
    return t[:1].upper() + t[1:] if t else ""


def regla_html(r, nombres):
    cond = condicion({k: v for k, v in (r.get("si") or {}).items() if k != "principio"}, nombres)
    return ('<li class="regla n-' + r["nivel"] + '"><span class="niv">' + e(T(NIVEL[r["nivel"]])) + "</span>" + ('<span class="cond">' + e(cond) + "</span>" if cond else "")
            + "<p>" + e(T(r["texto"])) + "</p>" + ("<small>" + U("fuente") + e(r["fuente"]) + "</small>" if r.get("fuente") else "") + "</li>")


CSS = """/* Enciclopedia «X y ejercicio» de Pauta Activa: hoja propia, pequeña y sin dependencias (generada por scripts/build_enciclopedia.py). */
@font-face { font-family: "Archivo"; src: url("../assets/fonts/Archivo-latin.woff2") format("woff2"); font-weight: 400 800; font-stretch: 75% 125%; font-display: swap; }
:root { color-scheme: light dark; --noche: #140B3A; --bg: #f6f6f9; --surface: #fff; --surface-2: #eeecff; --fg: #151423; --muted: #55546a; --line: #dddce6; --line-strong: #c6c3d9; --accent: #593ede; --accent-deep: #462abf; --accent-fg: #fff;
  --alerta: #b4233c; --alerta-soft: #fbeaed; --precaucion: #9a6a12; --precaucion-soft: #fbf1da; --info: #17704a; --info-soft: #e3f3ea; --r: 16px;
  --font: "Archivo", "Segoe UI", system-ui, -apple-system, Helvetica, Arial, sans-serif; --mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace; }
@media (prefers-color-scheme: dark) { :root { --bg: #0e0d15; --surface: #181626; --surface-2: #211f32; --fg: #eeecff; --muted: #a9a7bd; --line: #343249; --line-strong: #4a4766; --accent: #a49cff; --accent-deep: #c9c4ff; --accent-fg: #140b3a;
  --alerta: #ff8fa3; --alerta-soft: #3a1c25; --precaucion: #f0c674; --precaucion-soft: #2e2718; --info: #5fd3a0; --info-soft: #12301f; } }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 1.0625rem/1.6 var(--font); }
a { color: var(--accent-deep); text-underline-offset: 3px; }
a:focus-visible, input:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
.cab { background: var(--noche); color: #fff; }
.cab > div { max-width: 860px; margin: 0 auto; padding: 12px 16px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.cab a { color: #fff; text-decoration: none; font-weight: 700; }
.marca { display: inline-flex; align-items: center; gap: 10px; font-size: 1.05rem; }
.marca img { border-radius: 8px; }
.cab nav { display: flex; align-items: center; gap: 14px; font-size: .95rem; }
.btn { display: inline-block; padding: 10px 18px; border-radius: 999px; background: var(--accent); color: var(--accent-fg) !important; font-weight: 700; text-decoration: none; }
.cab .btn { background: #fff; color: var(--noche) !important; padding: 7px 14px; }
main { max-width: 860px; margin: 0 auto; padding: 20px 16px 48px; }
.miga { margin: 0 0 10px; font-size: .86rem; color: var(--muted); }
.miga a { color: inherit; }
h1 { margin: 0 0 6px; font-size: clamp(1.7rem, 5vw, 2.5rem); line-height: 1.12; letter-spacing: -.01em; text-wrap: balance; }
h2 { margin: 30px 0 10px; font-size: 1.25rem; line-height: 1.25; }
.sub { margin: 0 0 4px; color: var(--muted); }
.sub b { color: var(--fg); }
.etq { display: inline-block; margin: 0 6px 0 0; padding: 2px 10px; border-radius: 999px; border: 1px solid var(--line-strong); font: 700 .74rem/1.5 var(--mono); letter-spacing: .04em; text-transform: uppercase; }
.resumen { margin: 14px 0 0; padding: 14px 16px; border-left: 4px solid var(--accent); border-radius: 0 var(--r) var(--r) 0; background: var(--surface); font-size: 1.1rem; }
.nota { margin: 10px 0 0; color: var(--muted); }
ul.efectos, ul.reglas, ul.lista, ul.indice { list-style: none; margin: 0; padding: 0; }
ul.efectos { display: flex; flex-wrap: wrap; gap: 8px; }
ul.efectos li { padding: 6px 12px; border-radius: 12px; background: var(--surface-2); font-size: .95rem; }
ul.reglas { display: grid; gap: 10px; }
.regla { padding: 12px 14px; border: 1px solid var(--line); border-left-width: 5px; border-radius: var(--r); background: var(--surface); }
.regla p { margin: 4px 0 0; }
.regla small { display: block; margin-top: 6px; color: var(--muted); font-size: .8rem; }
.niv { font: 700 .72rem/1.4 var(--mono); letter-spacing: .05em; text-transform: uppercase; }
.cond { margin-left: 10px; padding: 1px 8px; border-radius: 999px; background: var(--surface-2); font-size: .8rem; font-weight: 700; }
.n-info { border-left-color: var(--info); } .n-info .niv { color: var(--info); }
.n-precaucion { border-left-color: var(--precaucion); } .n-precaucion .niv { color: var(--precaucion); }
.n-alerta { border-left-color: var(--alerta); background: var(--alerta-soft); } .n-alerta .niv { color: var(--alerta); }
.cta { margin: 34px 0 0; padding: 22px 20px; border-radius: 24px; background: var(--noche); color: #fff; }
.cta h2 { margin: 0 0 6px; color: #fff; }
.cta p { margin: 0 0 14px; color: #dcd8ff; }
.cta .btn { background: #fff; color: var(--noche) !important; }
ul.lista { display: flex; flex-wrap: wrap; gap: 8px; }
ul.lista a { display: inline-block; padding: 6px 12px; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--surface); text-decoration: none; font-size: .95rem; }
ul.lista a:hover, ul.indice a:hover { border-color: var(--accent); }
ol.fuentes { margin: 0; padding-left: 1.3em; color: var(--muted); font-size: .92rem; }
.pie { margin-top: 40px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: .86rem; }
.pie p { margin: 0 0 8px; }
.busca { width: 100%; margin: 16px 0 6px; padding: 14px 16px; border: 2px solid var(--line-strong); border-radius: var(--r); background: var(--surface); color: var(--fg); font: inherit; font-size: 1.1rem; }
.cuenta { margin: 0 0 8px; color: var(--muted); font-size: .9rem; min-height: 1.5em; }
.letras { display: flex; flex-wrap: wrap; gap: 4px; margin: 0 0 10px; padding: 0; list-style: none; }
.letras a { display: grid; place-items: center; min-width: 36px; min-height: 36px; border-radius: 10px; background: var(--surface); border: 1px solid var(--line); text-decoration: none; font-weight: 700; }
h2.letra { margin: 22px 0 8px; font: 800 1.5rem/1 var(--mono); color: var(--accent-deep); }
ul.indice { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 8px; }
ul.indice a { display: block; height: 100%; padding: 10px 12px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); text-decoration: none; color: var(--fg); }
ul.indice b { display: block; line-height: 1.3; }
.etq-q { display: block; margin-top: 14px; }
ul.indice small { display: block; color: var(--muted); font-size: .8rem; line-height: 1.35; }
/* Mejoras 877-880 (23/11/2026): cabecera de noche con cifras y buscador, icono del nivel en cada regla, letras fijas con recuento y tarjetas del indice con flecha. */
.hero, .cta { background: radial-gradient(60% 130% at 92% -20%, #4a2fd0 0, transparent 62%), radial-gradient(45% 90% at 0 120%, #2a1a7a 0, transparent 70%), var(--noche); }
.hero { color: #fff; border-radius: 0 0 28px 28px; }
.hero .banda { display: block; width: 100%; height: auto; aspect-ratio: 8 / 3; max-height: 220px; object-fit: cover; margin: 4px 0 16px; border-radius: 16px; box-shadow: 0 0 0 1px #ffffff1f, 0 14px 34px #0006; }
@media (max-width: 520px) { .hero .banda { max-height: 132px; } }
@media print { .hero .banda { display: none; } }
.hero > div { max-width: 860px; margin: 0 auto; padding: 14px 16px 26px; }
.hero .miga, .hero .sub, .hero .cuenta { color: #cfcaf5; } .hero .sub b { color: #fff; }
.hero .etq { border-color: #fff6; color: #fff; }
.hero :focus-visible { outline-color: #fff; }
.cifras { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 0; padding: 0; list-style: none; }
.cifras li { flex: 1 1 96px; padding: 9px 12px; border-radius: 14px; background: #ffffff14; border: 1px solid #ffffff2e; color: #dcd8ff; font-size: .88rem; line-height: 1.3; }
.cifras b { display: block; font: 800 1.6rem/1.1 var(--mono); color: #fff; }
.hero .busca { margin-bottom: 0; padding-left: 48px; border-color: transparent; color: #151423; box-shadow: 0 12px 30px #0006; background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23593ede' stroke-width='2.4' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-4-4'/%3E%3C/svg%3E") 14px 50% / 22px no-repeat; }
.hero .cuenta { margin: 8px 0 0; min-height: 0; }
.niv { display: inline-flex; align-items: center; gap: 6px; vertical-align: middle; }
.niv::before { content: ""; width: 16px; height: 16px; background: currentColor; -webkit-mask: var(--ic) center / contain no-repeat; mask: var(--ic) center / contain no-repeat; }
.n-info { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 8h2v7h-2zm0-4h2v2h-2z'/%3E%3C/svg%3E"); }
.n-precaucion { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='M12 2 1 21h22zm-1 7h2v6h-2zm0 8h2v2h-2z'/%3E%3C/svg%3E"); }
.n-alerta { --ic: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='M8 2h8l6 6v8l-6 6H8l-6-6V8zm3 5h2v7h-2zm0 9h2v2h-2z'/%3E%3C/svg%3E"); }
ul.efectos li { border-left: 3px solid var(--accent); }
.letras { position: sticky; top: 0; z-index: 2; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -16px 10px; padding: 8px 16px; background: color-mix(in srgb, var(--bg) 86%, transparent); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.letras li { flex: none; }
section.grupo { scroll-margin-top: 64px; }
h2.letra { display: flex; align-items: center; gap: 10px; }
h2.letra small { padding: 3px 8px; border-radius: 999px; background: var(--surface-2); color: var(--muted); font: 700 .74rem/1 var(--mono); }
h2.letra::after { content: ""; flex: 1; height: 1px; background: var(--line); }
ul.indice a { position: relative; padding-right: 30px; transition: translate .15s, border-color .15s, box-shadow .15s; }
ul.indice a::after { content: "\\203a"; position: absolute; right: 12px; top: 50%; translate: 0 -55%; color: var(--line-strong); font-size: 1.4rem; line-height: 1; }
ul.indice a:hover { translate: 0 -2px; box-shadow: 0 8px 18px #593ede24; } ul.indice a:hover::after { color: var(--accent); }
#situaciones ul.indice a { border-left: 4px solid var(--accent); }
.tp { display: inline-block; margin: 2px 0; padding: 0 7px; border-radius: 999px; background: var(--info-soft); color: var(--info); font: 700 .66rem/1.7 var(--mono); font-style: normal; letter-spacing: .04em; text-transform: uppercase; }
@media (min-width: 700px) { .letras { overflow: visible; margin-inline: 0; padding-inline: 0; } .letras li { flex: 1 1 0; } .letras a { min-width: 0; } }
@media (prefers-reduced-motion: reduce) { ul.indice a { transition: none; } }
.pie .idi { font-weight: 700; }
ul.inter { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; } ul.inter li { padding: 10px 14px; border-left: 4px solid var(--alerta); border-radius: 0 12px 12px 0; background: var(--surface); } ul.inter p { margin: 2px 0 0; }
.faq details { margin: 0 0 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); } .faq summary { padding: 12px 14px; font-weight: 700; cursor: pointer; } .faq summary:focus-visible { outline: 3px solid var(--accent); } .faq p { margin: 0; padding: 0 14px 14px; }
.dos { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; } .dos h3 { margin: 0 0 10px; font-size: 1.15rem; } .aviso { margin: 16px 0 0; padding: 12px 16px; border-radius: 12px; background: var(--precaucion-soft); font-weight: 600; }
[hidden] { display: none !important; }
@media print { .cab nav, .cta, .busca, .letras, .cifras { display: none; } body, .hero { background: #fff; } .hero, .hero .sub, .hero .sub b, .hero .miga, .hero .etq { color: #000; } }
"""

JS = """// Buscador del índice de la enciclopedia (sin dependencias): por nombre o marca y, si no hay ninguno, por familia. Sin tildes.
const q = document.querySelector("#q"), cuenta = document.querySelector("#cuenta"), items = [...document.querySelectorAll("ul.indice li")];
const norm = (s) => s.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
const propio = items.map((li) => norm(li.dataset.b || li.textContent)), familia = items.map((li) => norm(li.dataset.f || ""));
function filtrar() {
  const t = norm(q.value.trim()); let n = 0;
  const porNombre = !!t && propio.some((x) => x.includes(t));
  items.forEach((li, i) => { const ok = !t || (porNombre ? propio[i].includes(t) : familia[i].includes(t)); li.hidden = !ok; if (ok) n++; });
  document.querySelectorAll("section.grupo").forEach((s) => { s.hidden = !s.querySelector("li:not([hidden])"); });
  document.querySelector(".letras").hidden = !!t;
  const x = cuenta.dataset; cuenta.textContent = t ? (n ? n + (n === 1 ? x.r1 : x.rn) : x.r0) : "";
}
q.addEventListener("input", filtrar);
if (q.value) filtrar();
"""


PAREJAS = [("apixaban", "acenocumarol"), ("bisoprolol", "nebivolol"), ("bisoprolol", "amlodipino"), ("bisoprolol", "diltiazem"), ("enalapril", "losartan"), ("enalapril", "amlodipino"), ("furosemida", "hidroclorotiazida"), ("furosemida", "espironolactona"),
           ("metformina", "gliclazida"), ("metformina", "empagliflozina"), ("semaglutida", "empagliflozina"), ("sitagliptina", "gliclazida"), ("insulina_basal", "semaglutida"), ("atorvastatina", "ezetimiba"), ("atorvastatina", "rosuvastatina"), ("paracetamol", "ibuprofeno"), ("tramadol", "paracetamol"),
           ("sertralina", "mirtazapina"), ("amitriptilina", "duloxetina"), ("pregabalina", "amitriptilina"), ("lorazepam", "melatonina"), ("lorazepam", "zolpidem"), ("clopidogrel", "aas"), ("tamsulosina", "finasterida"), ("omeprazol", "famotidina"), ("alendronato", "denosumab")]


def pagina(ruta, titulo, descripcion, cuerpo, ld, miga, cab, faq=None):
    """ruta: la de la página en español dentro de enciclopedia/ («», «bisoprolol.html», «comparar/a-o-b.html»); en inglés cuelga de en/."""
    d_es, d_en = f"{SITIO}/enciclopedia/{ruta}", f"{SITIO}/enciclopedia/en/{ruta}"
    canon = d_es if IDI == "es" else d_en
    n = ruta.count("/") + (IDI == "en")  # carpetas por debajo de enciclopedia/
    enc, up, ind = "../" * n, "../" * (n + 1), "../" * ruta.count("/") or "./"
    otro = ("../" * ruta.count("/") + "en/" + ruta) if IDI == "es" else ("../" * (ruta.count("/") + 1) + ruta)
    faq_ld = f"""
<script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "inLanguage": IDI, "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}, ensure_ascii=False)}</script>""" if faq else ""
    return f"""<!doctype html>
<html lang="{IDI}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(titulo)}</title>
<meta name="description" content="{e(descripcion)}">
<link rel="canonical" href="{canon}">
<link rel="alternate" hreflang="es" href="{d_es}">
<link rel="alternate" hreflang="en" href="{d_en}">
<link rel="alternate" hreflang="x-default" href="{d_es}">
<meta name="pa-base" content="{e(kb['version'])}">
<meta property="og:type" content="article">
<meta property="og:locale" content="{'es_ES' if IDI == 'es' else 'en_GB'}">
<meta property="og:site_name" content="Pauta Activa">
<meta property="og:title" content="{e(titulo)}">
<meta property="og:description" content="{e(descripcion)}">
<meta property="og:url" content="{canon}">
<meta property="og:image" content="{SITIO}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{up}favicon.ico" sizes="any">
<link rel="preload" href="{up}assets/fonts/Archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{enc}enc.css?v={e(kb['version'])}">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>{faq_ld}
</head>
<body>
<header class="cab"><div><a class="marca" href="{up}"><img src="{up}assets/logo-80.png" alt="" width="32" height="32">Pauta Activa</a><nav><a href="{otro}" hreflang="{'en' if IDI == 'es' else 'es'}" lang="{'en' if IDI == 'es' else 'es'}">{U("otro")}</a><a href="{ind}">{U("enc")}</a><a class="btn" href="{up}">{U("abrir")}</a></nav></div></header>
<div class="hero"><div>
{miga}
{cab}
</div></div>
<main>
{cuerpo}
<footer class="pie">
<p>{e(T(kb['aviso']))}</p>
<p>{e(U("pie", v=kb['version'], a=AUTOR))} <a href="{up}acerca.html">{U("metodo")}</a> · <a href="{up}legal.html">{U("legal")}</a> · <a href="{ind}">{U("indice")}</a> · <a class="idi" href="{otro}" lang="{'en' if IDI == 'es' else 'es'}">{U("otro")}</a></p>
</footer>
</main>
</body>
</html>
"""


def persona():
    return {"@type": "Person", "name": "Pelayo Fernández Cidón", "jobTitle": "Médico internista" if IDI == "es" else "Internal medicine physician", "url": "https://fuerzabasadaenevidencia.com/"}


def ficha_ld(nombre, desc, ruta, about):
    return {"@context": "https://schema.org", "@type": "MedicalWebPage", "name": nombre, "description": desc, "inLanguage": IDI, "url": f"{SITIO}/enciclopedia/{'en/' if IDI == 'en' else ''}{ruta}", "about": about, "audience": {"@type": "Patient"}, "lastReviewed": kb["fecha"], "dateModified": kb["fecha"], "author": persona(),
            **({"reviewedBy": persona()} if IDI == "es" else {}), "publisher": {"@type": "Organization", "name": "Fuerza Basada en Evidencia", "url": "https://fuerzabasadaenevidencia.com/"}, "isPartOf": {"@type": "WebSite", "name": "Pauta Activa", "url": SITIO + "/"}}


CLASE = {c["id"]: c for c in kb["clases"]}
PRIN = {p["id"]: (p, c) for c in kb["clases"] for p in c["principios"]}
FAMILIA_CORTA = lambda t: re.sub(r" \([^)]*\)", "", t)


def reglas_de(c, pid, amb):
    return [r for r in c.get(amb, []) if r.get("revisado") is True and (not (r.get("si") or {}).get("principio") or r["si"]["principio"] == pid)]


def senales_de(p, c):
    return [s for s in dict.fromkeys([*c.get("senales", []), *p.get("senales_extra", [])]) if s not in MARCADORES and s in kb["senales"]]


def horario_de(p):
    coma = lambda v: str(v).replace(".", ",") if IDI == "es" else str(v)
    return [U("hora", a=coma(h["desde"]), b=coma(h["hasta"]), m=T(h["motivo"])) for h in (p.get("horario") or {}).get("evitar", [])]


def interacciones(pid, cid, maximo=6):
    """Interacciones mayores revisadas del principio o de su familia: [(nombre del otro, texto)]."""
    yo, out = {pid, "clase:" + cid}, []
    for x in ddi:
        if x["nivel"] != "mayor" or x.get("revisado") is not True or not (x["a"] in yo or x["b"] in yo):
            continue
        otro = x["b"] if x["a"] in yo else x["a"]
        if otro in yo and otro != "clase:" + cid:
            continue
        nom = FAMILIA_CORTA(T(CLASE[otro[6:]]["nombre"])) if otro.startswith("clase:") and otro[6:] in CLASE else T(PRIN[otro][0]["nombre"]) if otro in PRIN else None
        if nom and all(nom != n for n, _, _ in out):
            out.append((nom, T(x["efecto"]), T(x.get("accion") or "")))
    return out[:maximo]


def generar(idi):
    global IDI
    IDI = idi
    sal = SAL if idi == "es" else SAL / "en"
    (sal / "comparar").mkdir(parents=True, exist_ok=True)
    for f in [*sal.glob("*.html"), *(sal / "comparar").glob("*.html")]:
        f.unlink()
    nombres_sit = {sid: T(nombre_sit(k)) for sid, k, _ in SITUACIONES}
    corto_de = lambda t: t.split(" (")[0]
    raiz = "../" if idi == "es" else "../../"
    urls, entradas = [], []
    en_pareja = {}
    for a, b in PAREJAS:
        for x in (a, b):
            en_pareja.setdefault(x, []).append((a, b))
    arch_par = lambda a, b: f"comparar/{slug(a)}-o-{slug(b)}.html"

    for c in kb["clases"]:
        tipo = c.get("tipo") or "farmaco"
        for p in c["principios"]:
            pid, nom = p["id"], T(p["nombre"])
            ptipo = p.get("tipo") or tipo
            archivo = slug(pid) + ".html"
            marcas = p.get("marcas") or []
            senales = senales_de(p, c)
            secciones = []
            n_reglas = 0
            for amb, _ in AMBITOS:
                rs = reglas_de(c, pid, amb)
                if rs:
                    n_reglas += len(rs)
                    secciones.append(f'<section id="{amb}"><h2>{U(amb)}</h2><ul class="reglas">{"".join(regla_html(r, nombres_sit) for r in rs)}</ul></section>')
            horas = horario_de(p)
            horario = "".join('<p class="nota">' + e(h) + "</p>" for h in horas)
            hermanos = [q for q in c["principios"] if q["id"] != pid]
            ft = fichas.get(pid)
            etq = f'<span class="etq">{U(ptipo)}</span>' if ptipo in TIPO else ""
            corto = corto_de(nom)
            marcas_html = '<p class="sub">' + U("tambien") + e(", ".join(marcas)) + "</p>" if marcas else ""
            nota_html = '<p class="nota">' + e(T(p["nota"])) + "</p>" if p.get("nota") else ""
            efectos_html = '<section id="efectos"><h2>' + U("notar") + '</h2><ul class="efectos">' + "".join("<li>" + e(T(kb["senales"][x])) + "</li>" for x in senales) + "</ul></section>" if senales else ""
            hermanos_html = '<section id="familia"><h2>' + U("hermanos") + '</h2><ul class="lista">' + "".join('<li><a href="' + slug(q["id"]) + '.html">' + e(T(q["nombre"])) + "</a></li>" for q in hermanos) + "</ul></section>" if hermanos else ""
            fuentes_html = "".join("<li>" + e(x) + "</li>" for x in c.get("fuentes", [])) + ('<li><a href="' + e(ft) + '" rel="noopener nofollow">' + e(U("ficha", x=corto)) + "</a></li>" if ft else "")
            inter = interacciones(pid, c["id"])
            inter_html = '<section id="interacciones"><h2>' + U("inter") + "</h2><p>" + e(U("inter_x")) + '</p><ul class="inter">' + "".join("<li><b>" + e(n) + "</b><p>" + e(f"{ef} {ac}".strip()) + "</p></li>" for n, ef, ac in inter) + "</ul></section>" if inter else ""
            # preguntas frecuentes: las respuestas son los mismos textos revisados de la página
            faq = []
            if "fc_no_valida" in senales:
                rp = next((r["texto"] for amb in ("aerobico", "general") for r in reglas_de(c, pid, amb) if re.search(r"pulso|frecuencia card|FC\b|lpm", r["texto"])), None)
                if rp:
                    faq.append((U("q_pulso", x=corto), T(rp)))
            if horas:
                faq.append((U("q_hora", x=corto), " ".join(horas)))
            if senales:
                faq.append((U("q_nota", x=corto), U("a_nota", y="; ".join(T(kb["senales"][x])[:1].lower() + T(kb["senales"][x])[1:] for x in senales[:5]))))
            for n, ef, ac in inter[:2]:
                faq.append((U("q_con", x=corto, y=n[:1].lower() + n[1:] if not re.match(r"[A-ZÁÉÍÓÚ]{2}", n) else n), f"{ef} {ac}".strip()))
            faq_html = '<section class="faq" id="preguntas"><h2>' + U("faq") + "</h2>" + "".join("<details><summary>" + e(q) + "</summary><p>" + e(a) + "</p></details>" for q, a in faq) + "</section>" if faq else ""
            comp_html = '<section id="comparado"><h2>' + U("comp") + '</h2><ul class="lista">' + "".join(f'<li><a href="{arch_par(a, b)}">' + e(U("o", a=corto_de(T(PRIN[a][0]["nombre"])), b=corto_de(T(PRIN[b][0]["nombre"])))) + "</a></li>" for a, b in en_pareja[pid]) + "</ul></section>" if pid in en_pareja else ""
            cab = f"""<h1>{e(U("y_ej", x=nom))}</h1>
{marcas_html}
<p class="sub">{etq}{U("familia")}: <b>{e(T(c['nombre']))}</b></p>"""
            # «En pocas palabras»: solo las familias que Pelayo ya ha revisado (data/facil/revisado.txt), y solo en español
            f3 = FACIL.get(c["id"]) if c["id"] in FACIL_OK and idi == "es" else None
            pocas = f"""<section class="pocas"><h2>{U("pocas")}</h2><ul><li>{e(f3[0])}</li><li>{e(f3[1])}</li><li>{e(f3[2])}</li></ul></section>
""" if f3 else ""
            cuerpo = f"""{pocas}<p class="resumen">{e(T(c['resumen']))}</p>
{nota_html}{horario}
{efectos_html}
{''.join(secciones)}
{inter_html}
{faq_html}
<section class="cta"><h2>{U("cta_t")}</h2><p>{U("cta_x")}</p><a class="btn" href="{raiz}#farmaco={pid}">{e(U("cta_b", x=corto))}</a></section>
{comp_html}
{hermanos_html}
<section id="fuentes"><h2>{U("fuentes")}</h2><ol class="fuentes">{fuentes_html}</ol></section>"""
            # descripción: si el principio tiene regla propia (familias que agrupan productos distintos), esa; si no, el resumen de la familia
            propia = next((r["texto"] for amb, _ in AMBITOS for r in c.get(amb, []) if r.get("revisado") is True and (r.get("si") or {}).get("principio") == pid), None)
            desc = recorta(U("desc", x=nom + (" (" + ", ".join(marcas[:2]) + ")" if marcas else ""), y=T(propia or c["resumen"])))
            ld = ficha_ld(U("y_ej", x=nom), desc, archivo, {"@type": "DietarySupplement" if ptipo in TIPO else "Drug", "name": nom, **({"alternateName": marcas} if marcas else {})})
            miga = f'<p class="miga"><a href="./">{U("enc")}</a> › {e(T(c["nombre"]))} › {e(nom)}</p>'
            (sal / archivo).write_text(pagina(archivo, U("tit", x=nom), desc, cuerpo, ld, miga, cab, faq), encoding="utf-8")
            urls.append(archivo)
            entradas.append({"archivo": archivo, "nombre": nom, "marcas": marcas, "familia": T(c["nombre"]), "tipo": ptipo, "n": n_reglas})

    # comparadores «A o B»: lo que comparten y lo propio de cada uno, sin una palabra que no esté ya en la base
    pares = []
    for a, b in PAREJAS:
        X = []
        for pid in (a, b):
            p, c = PRIN[pid]
            X.append({"id": pid, "nom": corto_de(T(p["nombre"])), "fam": T(c["nombre"]), "sen": senales_de(p, c), "hor": horario_de(p), "nota": T(p.get("nota") or ""), "reg": [(amb, r) for amb, _ in AMBITOS for r in reglas_de(c, pid, amb)]})
        clave = lambda ar: (ar[0], ar[1]["texto"], json.dumps({k: v for k, v in (ar[1].get("si") or {}).items() if k != "principio"}, sort_keys=True))
        com_r = [x for x in X[0]["reg"] if clave(x) in {clave(y) for y in X[1]["reg"]}]
        com_s = [x for x in X[0]["sen"] if x in X[1]["sen"]]
        col = lambda x: ("<div><h3>" + e(x["nom"]) + '</h3><p class="sub">' + U("familia") + ": <b>" + e(x["fam"]) + "</b></p>" + "".join('<p class="nota">' + e(h) + "</p>" for h in [*([x["nota"]] if x["nota"] else []), *x["hor"]])
                         + ('<ul class="efectos">' + "".join("<li>" + e(T(kb["senales"][y])) + "</li>" for y in x["sen"] if y not in com_s) + "</ul>" if any(y not in com_s for y in x["sen"]) else "")
                         + ('<ul class="reglas" style="margin-top:10px">' + "".join(regla_html({**r, "si": {**(r.get("si") or {})}}, nombres_sit) for amb, r in x["reg"] if clave((amb, r)) not in {clave(y) for y in com_r}) + "</ul>")
                         + f'<p class="nota"><a href="../{slug(x["id"])}.html">' + e(U("c_ver", x=x["nom"])) + "</a></p></div>")
        iguales = len(com_r) == len(X[0]["reg"]) == len(X[1]["reg"]) and set(X[0]["sen"]) == set(X[1]["sen"])
        cuerpo = f"""<p class="aviso">{e(U("c_aviso"))}</p>
{'<p class="resumen">' + e(U("c_igual")) + "</p>" if iguales else ""}
{'<ul class="lista" style="margin-top:14px">' + "".join(f'<li><a href="../{slug(x["id"])}.html">' + e(U("c_ver", x=x["nom"])) + "</a></li>" for x in X) + "</ul>" if iguales and not any(x["nota"] or x["hor"] for x in X) else '<section id="cambia"><h2>' + U("c_dif") + '</h2><div class="dos">' + col(X[0]) + col(X[1]) + "</div></section>"}
{'<section id="comun"><h2>' + U("c_comun") + '</h2>' + ('<ul class="efectos">' + "".join("<li>" + e(T(kb["senales"][y])) + "</li>" for y in com_s) + "</ul>" if com_s else "") + ('<ul class="reglas" style="margin-top:10px">' + "".join(regla_html(r, nombres_sit) for _, r in com_r) + "</ul>" if com_r else "") + "</section>" if com_s or com_r else ""}
<section class="cta"><h2>{U("cta_t")}</h2><p>{U("cta_x")}</p><a class="btn" href="{raiz}../">{U("i_cta_b")}</a></section>"""
        ruta = arch_par(a, b)
        v = {"a": X[0]["nom"], "b": X[1]["nom"][:1].lower() + X[1]["nom"][1:]}
        desc = recorta(U("c_desc", **v), 160)
        ld = ficha_ld(U("c_h1", **v), desc, ruta, [{"@type": "Drug", "name": x["nom"]} for x in X])
        miga = f'<p class="miga"><a href="../">{U("enc")}</a> › {e(U("o", **v))}</p>'
        (sal / ruta).write_text(pagina(ruta, U("c_tit", **v), desc, cuerpo, ld, miga, f"<h1>{e(U('c_h1', **v))}</h1>\n<p class=\"sub\">{e(" · ".join(dict.fromkeys(x["fam"] for x in X)))}</p>"), encoding="utf-8")
        urls.append(ruta)
        pares.append((ruta, U("o", **v)))

    reglas = {r["id"]: r for r in kb["reglas_combinadas"] if r.get("revisado") is True}
    sit_entradas = []
    for sid, clave_s, propias in SITUACIONES:
        nom = nombres_sit[sid]
        archivo = f"situacion-{slug(sid)}.html"
        rs = [reglas[r] for r in propias if r in reglas]
        # reglas que cruzan la situación con la medicación: solo se nombran (su texto depende de la lista de cada persona)
        cruces = [r for r in kb["reglas_combinadas"] if r.get("revisado") is True and r["id"] not in propias and (f'"{sid}"' in json.dumps(r["si"]) or (sid == "renal" and '"renal_grave"' in json.dumps(r["si"])))]
        bloque = "".join('<li class="regla n-' + r["nivel"] + '"><span class="niv">' + e(T(NIVEL[r["nivel"]])) + '</span><span class="cond">' + e(T(r["titulo"])) + "</span><p>" + e(T(r["texto"])) + "</p>" + ("<small>" + U("fuente") + e(r["fuente"]) + "</small>" if r.get("fuente") else "") + "</li>" for r in rs)
        cruces_html = ('<section id="cruces"><h2>' + U("s_med") + "</h2><p>" + U("s_med_x") + '</p><ul class="lista">'
                       + "".join(f'<li><a href="{raiz}#abre=receta:' + sid + '">' + e(T(r["titulo"])) + "</a></li>" for r in cruces) + "</ul></section>") if cruces else ""
        fuentes_html = "".join("<li>" + e(x) + "</li>" for x in dict.fromkeys(r["fuente"] for r in rs if r.get("fuente")))
        cab = f"""<h1>{e(U("y_ej", x=nom))}</h1>
<p class="sub"><span class="etq">{U("s_etq")}</span>{U("s_sub")}</p>"""
        cuerpo = f"""<section id="especifico"><h2>{U("s_saber")}</h2><ul class="reglas">{bloque}</ul></section>
{cruces_html}
<section class="cta"><h2>{U("s_cta")}</h2><p>{U("s_cta_x")}</p><a class="btn" href="{raiz}#abre=receta:{sid}">{U("s_cta_b")}</a></section>
<section id="fuentes"><h2>{U("fuentes")}</h2><ol class="fuentes">{fuentes_html}</ol></section>"""
        desc = recorta(U("desc_s", x=nom, y=T(rs[0]["texto"]) if rs else ""))
        ld = ficha_ld(U("y_ej", x=nom), desc, archivo, {"@type": "MedicalCondition", "name": nom})
        miga = f'<p class="miga"><a href="./">{U("enc")}</a> › {U("s_miga")} › {e(nom)}</p>'
        (sal / archivo).write_text(pagina(archivo, U("tit", x=nom), desc, cuerpo, ld, miga, cab), encoding="utf-8")
        urls.append(archivo)
        sit_entradas.append((archivo, nom))

    # índice: situaciones, comparadores y, por orden alfabético, todos los principios
    sin_tilde = lambda s: s.translate(str.maketrans("ÁÉÍÓÚÜáéíóúü", "AEIOUUaeiouu"))
    entradas.sort(key=lambda x: sin_tilde(x["nombre"]).lower())
    grupos = {}
    for x in entradas:
        grupos.setdefault(sin_tilde(x["nombre"])[0].upper(), []).append(x)
    item = lambda x: ("<li data-b=\"" + e(" ".join([x["nombre"], *x["marcas"]])) + "\" data-f=\"" + e(x["familia"]) + "\"><a href=\"" + x["archivo"] + "\"><b>" + e(x["nombre"]) + "</b>" + ('<i class="tp">' + U(x["tipo"]) + "</i>" if x["tipo"] in TIPO else "") + "<small>" + e(x["familia"]) + (" · " + e(", ".join(x["marcas"][:3])) if x["marcas"] else "") + "</small></a></li>")
    n_f = sum(1 for x in entradas if x["tipo"] == "farmaco")
    sit_html = "".join('<li data-b="' + e(n) + '"><a href="' + a + '"><b>' + e(n) + "</b><small>" + U("s_sub") + "</small></a></li>" for a, n in sit_entradas)
    letras_html = "".join('<li><a href="#l-' + k + '">' + k + "</a></li>" for k in sorted(grupos))
    grupos_html = "".join('<section class="grupo" id="l-' + k + '"><h2 class="letra">' + k + " <small>" + str(len(grupos[k])) + '</small></h2><ul class="indice">' + "".join(item(x) for x in grupos[k]) + "</ul></section>" for k in sorted(grupos))
    cab = f"""<img class="banda" src="{raiz}assets/img/enc-portada.webp" alt="" width="960" height="360" fetchpriority="high">
<h1>{U("i_h1")}</h1>
<p class="sub">{U("i_sub")}</p>
<ul class="cifras"><li><b>{n_f}</b> {U("i_pa")}</li><li><b>{len(entradas) - n_f}</b> {U("i_sp")}</li><li><b>{len(sit_entradas)}</b> {U("i_sit")}</li></ul>
<label for="q" class="sub etq-q">{U("i_busca")}</label>
<input class="busca" id="q" type="search" placeholder="{e(U("i_ph"))}" autocomplete="off">
<p class="cuenta" id="cuenta" role="status" aria-live="polite" data-r1="{U("r1")}" data-rn="{U("rn")}" data-r0="{U("r0")}"></p>"""
    cuerpo = f"""<section class="grupo" id="situaciones"><h2>{U("s_miga")}</h2><ul class="indice">{sit_html}</ul></section>
<section id="comparar"><h2>{U("c_todos")}</h2><ul class="lista">{"".join(f'<li><a href="{a}">{e(n)}</a></li>' for a, n in pares)}</ul></section>
<h2 id="az">{U("i_az")}</h2>
<ul class="letras">{letras_html}</ul>
{grupos_html}
<section class="cta"><h2>{U("i_cta")}</h2><p>{U("i_cta_x")}</p><a class="btn" href="{raiz}">{U("i_cta_b")}</a></section>
<script src="{'' if idi == 'es' else '../'}enc.js?v={e(kb['version'])}" defer></script>"""
    desc = U("i_desc", a=len(entradas), b=len(sit_entradas))
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": U("i_h1"), "description": desc, "inLanguage": idi, "url": f"{SITIO}/enciclopedia/{'en/' if idi == 'en' else ''}", "author": persona(),
          "isPartOf": {"@type": "WebSite", "name": "Pauta Activa", "url": SITIO + "/"}}
    (sal / "index.html").write_text(pagina("", U("i_tit"), desc, cuerpo, ld, f'<p class="miga"><a href="{raiz}">Pauta Activa</a> › {U("enc")}</p>', cab), encoding="utf-8")
    print(f"enciclopedia ({idi}): {len(entradas)} principios + {len(sit_entradas)} situaciones + {len(pares)} comparadores + índice · base {kb['version']}")
    return urls


def main():
    SAL.mkdir(exist_ok=True)
    (SAL / "enc.css").write_text(CSS, encoding="utf-8")
    (SAL / "enc.js").write_text(JS, encoding="utf-8")
    todas = [("es", generar("es")), ("en", generar("en"))]
    if SIN:
        print(f"  sin traducir: {len(SIN)} · " + " | ".join(list(SIN)[:4]))
    # sitemap: se quitan las direcciones anteriores de la enciclopedia y se vuelven a poner
    sm = APP / "sitemap.xml"
    x = re.sub(r"\s*<url><loc>[^<]*/enciclopedia/[^<]*</loc>.*?</url>", "", sm.read_text(encoding="utf-8"))
    nuevas = "".join(f"\n  <url><loc>{SITIO}/enciclopedia/{'en/' if idi == 'en' else ''}{u}</loc><lastmod>{kb['fecha']}</lastmod></url>" for idi, us in todas for u in ["", *us])
    sm.write_text(x.replace("\n</urlset>", nuevas + "\n</urlset>"), encoding="utf-8")


if __name__ == "__main__":
    main()
