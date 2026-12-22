#!/usr/bin/env python3
"""Empaqueta app/ en dist/artifact.html (CSS y JS en línea) para publicarlo como artefacto de claude.ai.
Los JSON de app/data se publican como ficheros adjuntos (data/*.json) y se cargan con fetch relativo."""
import re, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(ROOT / "scripts" / "bump_version.py")], check=True)
app = ROOT / "app"
WEB = "https://medicacionyejercicio.fuerzabasadaenevidencia.com"
html = (app / "index.html").read_text(encoding="utf-8")
html = re.sub(r'<link rel="apple-touch-startup-image"[^>]*>\n?', "", html)  # las pantallas de arranque son de la aplicación instalada
# la precarga de la bienvenida (js/tour.js) es de la web: aquí los módulos van en línea y ese archivo no existe
html, n = re.subn(r'var q=document\.createElement\("link"\);q\.rel="modulepreload";q\.href="js/tour\.js[^"]*";document\.head\.appendChild\(q\);', "", html)
if n != 1: sys.exit("build_artifact: no encuentro la precarga de js/tour.js en el script en línea de index.html")
# la web reparte los estilos en varias hojas (lo primero que se ve, papel, reserva para navegadores antiguos y capa de diseño); aquí van todas en línea y en ese orden
hoja = lambda n: (app / "css" / n).read_text(encoding="utf-8").replace('url("../assets/', 'url("assets/') if (app / "css" / n).exists() else ""
css = hoja("style.css") + "\n@media print {\n" + hoja("papel.css") + "\n}\n" + hoja("reserva.css") + hoja("capa.css")
mods = []
# idiomas: en la web se descargan al elegirlos (js/i18n/xx.js); aquí van en línea como constantes
for f in sorted((app / "js" / "i18n").glob("*.js")):
    js = f.read_text(encoding="utf-8").replace("export default {", f"const I18N_{f.stem.upper()} = {{", 1)
    mods.append(js)
# módulos bajo demanda (v1.2): en la web se piden con import(); aquí cada uno va en su propio ámbito (sus nombres no chocan).
# Desde la v1.3 también el lector de listas (parser) y el de fotos (ocr), que usan nombres de libs.js y engine.js, ya en línea antes.
LAZY = [f.stem for f in sorted((app / "js").glob("*.js")) if re.search(r'import\("\./' + f.stem + r'\.js', (app / "js/app.js").read_text(encoding="utf-8"))]
FIJOS = ["version", "libs", "i18n", "tr", "engine", "pictos", "informes"]  # van en línea tal cual, antes que los demás
# pdf.js va como los demás módulos bajo demanda, en su propio ámbito: en línea chocaba con app.js (PQ_SENAL y PQ_ORDEN están en los dos
# desde la v1.2.18) y el artefacto no arrancaba. scripts/artifact_test.mjs lo comprueba desde la v1.3.0.
# Desde la v1.4 hay módulos compartidos (ventana, sonido) y módulos que piden otros módulos (la sesión pide los mandos): entran también, y
# cada uno detrás de los que importa, porque se evalúan en orden.
def importados(n): return re.findall(r'(?:from |import\()"\./([a-z0-9]+)\.js', (app / "js" / f"{n}.js").read_text(encoding="utf-8"))
def estaticos(n): return re.findall(r'^import .*? from "\./([a-z0-9]+)\.js', (app / "js" / f"{n}.js").read_text(encoding="utf-8"), flags=re.M)
cola = list(LAZY)
while cola:
    for m in importados(cola.pop()):
        if m not in LAZY and m not in FIJOS and m != "app": LAZY.append(m); cola.append(m)
orden = []
def pon(n):
    if n in orden or n in FIJOS: return
    for m in estaticos(n): pon(m)
    orden.append(n)
for n in LAZY: pon(n)
def reexporta(m):
    """import { a, b as c } from "./x.js" entre módulos bajo demanda → const { a, b: c } = MOD_X (lo que viene de FIJOS ya está en línea)."""
    nombres, mod = m.group(1), m.group(2)
    return "" if mod in FIJOS else f"const {{ {re.sub(r' as ', ': ', nombres.strip())} }} = MOD_{mod.upper()};\n"
for nombre in [*FIJOS, *orden, "app"]:
    js = (app / "js" / f"{nombre}.js").read_text(encoding="utf-8")
    if nombre in LAZY:
        exp = re.findall(r"^export (?:async function|function|const|class) ([A-Za-z0-9_$]+)", js, flags=re.M)
        js = re.sub(r"^export (async function|const|function|class) ", r"\1 ", js, flags=re.M)
        js = re.sub(r'^import \{(.*?)\} from "\./([a-z0-9]+)\.js[^"]*";\n', reexporta, js, flags=re.M)
        js = re.sub(r"^import .*?;\n", "", js, flags=re.M)
        js = re.sub(r'import\("\./([a-z0-9]+)\.js(\?v=\d+)?"\)', lambda m: f"Promise.resolve(MOD_{m.group(1).upper()})" if m.group(1) in LAZY else m.group(0), js)
        mods.append(f"const MOD_{nombre.upper()} = (() => {{\n{js}\nreturn {{ {', '.join(exp)} }};\n}})();")
        continue
    js = re.sub(r"^export (async function|const|function|class) ", r"\1 ", js, flags=re.M)
    js = re.sub(r"^import .*?;\n", "", js, flags=re.M)
    # import() dinámicos: todo está ya en el mismo módulo
    js = re.sub(r'import\("\./i18n/([a-z]+)\.js(\?v=\d+)?"\)', lambda m: f"Promise.resolve({{ default: I18N_{m.group(1).upper()} }})", js)
    js = re.sub(r'import\("\./([a-z0-9]+)\.js(\?v=\d+)?"\)', lambda m: f"Promise.resolve(MOD_{m.group(1).upper()})" if m.group(1) in LAZY else m.group(0), js)
    mods.append(js)
engine = "\n".join(mods[:-1]); appjs = mods[-1]
# quedarnos con el contenido de <head> útil y el <body>
head = re.search(r"<head>(.*?)</head>", html, re.S).group(1)
head = re.sub(r"<meta charset[^>]*>|<meta name=\"viewport\"[^>]*>|<link rel=\"stylesheet\" href=\"css/[a-z]+\.css(?:\?v=\d+)?\"[^>]*>", "", head)
body = re.search(r"<body[^>]*>(.*?)</body>", html, re.S).group(1)
body = re.sub(r'<script type="module" src="js/app\.js[^"]*"></script>', "", body)
# Documento completo desde la v1.8.0: claude.ai ya no envuelve el archivo. Fuera nuestra política de seguridad (la de claude.ai manda allí y la
# nuestra bloquearía el guion en línea), dentro el margen de las zonas seguras del móvil y la ficha para el buscador de artefactos.
head = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', "", head)
FICHA = ("Pauta Activa: se apunta la medicación habitual con su dosis y dice qué tener en cuenta para hacer ejercicio aeróbico, de fuerza y de equilibrio, "
         "qué fármacos interactúan y qué plan seguir. Aplicación con informe, plan semanal, sesión guiada, diario y herramientas, morada y clara, en cinco idiomas. "
         "También: medicación y ejercicio, interacciones entre fármacos.")
head = re.sub(r"(</title>)", lambda m: m.group(1) + f'\n<meta name="claude:search" content="{FICHA}">', head, count=1)
MARCO = ":root{box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0}"
# la enciclopedia no viaja con el artefacto: el enlace va a la web
appjs, engine = (x.replace('url: "enciclopedia/"', f'url: "{WEB}/enciclopedia/"') for x in (appjs, engine))
out = (f'<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<style>{MARCO}</style>\n'
       f"{head.strip()}\n<style>\n{css}\n</style>\n</head>\n<body>\n{body}\n<script type=\"module\">\n{engine}\n{appjs}\n</script>\n</body>\n</html>\n")
(ROOT / "dist").mkdir(exist_ok=True)
(ROOT / "dist/artifact.html").write_text(out, encoding="utf-8")
print("dist/artifact.html", len(out), "bytes")
