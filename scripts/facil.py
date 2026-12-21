#!/usr/bin/env python3
"""«En pocas palabras» (tercera tanda, 3): pasa data/facil/es.txt (familia|para qué sirve|qué notará|qué hacer) a app/js/faciltxt.js y comprueba
que cada familia de la base tiene sus tres frases y que no falta ninguna señal importante de sus reglas ya revisadas.
Uso: python3 scripts/facil.py            escribe el módulo
     python3 scripts/facil.py --hoja X   además, la hoja de revisión en Excel (necesita openpyxl)
REVISADO: familias que Pelayo ya ha dado por buenas (una por línea en data/facil/revisado.txt); el resto lleva la marca de borrador."""
import json, re, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
kb = json.loads((R / "app/data/kb.json").read_text(encoding="utf-8")); clases = {c["id"]: c for c in kb["clases"]}
filas = [l.split("|") for l in (R / "data/facil/es.txt").read_text(encoding="utf-8").strip().split("\n")]
mal = [f[0] for f in filas if len(f) != 4 or not all(x.strip() for x in f)]
if mal or set(clases) != {f[0] for f in filas}: sys.exit(f"✘ faltan o sobran familias, o hay frases vacías: {mal} {set(clases) ^ {f[0] for f in filas}}")
# lo que no puede faltar si la base lo dice de esa familia
PIDE = {"hipoglucemia": "azúcar|glucosa", "fc_no_valida": "pulso|corazón|cardiólogo", "sangrado": "sangr|moratone|golpe|coágulo|estómago|ánimo|piernas", "sedacion": "sueño|adormilad|flojera", "tendon": "tend|poco a poco", "fotosensibilidad": r"\bsol\b|solar|quema", "perdida_muscular": "músculo|fuerza|Muévase", "inmunosupresion": "fiebre|defensas|analít", "dopaje": "positivo|control", "litio": "litio"}
faltan = [(f[0], s) for f in filas for s in clases[f[0]]["senales"] if s in PIDE and not re.search(PIDE[s], " ".join(f[1:]))]
if faltan: sys.exit(f"✘ no se menciona algo importante: {faltan}")
rev = R / "data/facil/revisado.txt"; revisadas = set(rev.read_text(encoding="utf-8").split()) if rev.exists() else set()
js = ",\n".join(f'  {json.dumps(f[0])}: {json.dumps(f[1:], ensure_ascii=False)}' for f in filas)
(R / "app/js/faciltxt.js").write_text(f'''/* Generado por scripts/facil.py a partir de data/facil/es.txt: no editar aquí.
   Tres frases en lectura fácil por familia: para qué sirve, qué notará al moverse y qué hacer. */
import {{ tC }} from "./tr.js?v=0";
export const FACIL = tC({{
{js}
}});
/** Familias que Pelayo ya ha revisado; las demás llevan la marca de borrador. */
export const REVISADAS = new Set({json.dumps(sorted(revisadas), ensure_ascii=False)});
''', encoding="utf-8")
print(f"{len(filas)} familias · {len(revisadas)} revisadas")
if "--hoja" in sys.argv:
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.worksheet.datavalidation import DataValidation
    wb = Workbook(); ws = wb.active; ws.title = "En pocas palabras"
    ws.append(["Clave (no tocar)", "Familia", "Para qué sirve", "Qué notará al hacer ejercicio", "Qué hacer", "¿Está bien? (sí / cambiar)", "Texto corregido o comentario"])
    for f in filas: ws.append([f[0], clases[f[0]]["nombre"], *f[1:], "", ""])
    for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="4A35C0"); c.alignment = Alignment(wrap_text=True, vertical="center")
    for r in ws.iter_rows(min_row=2):
        for c in r: c.alignment = Alignment(wrap_text=True, vertical="top")
    for col, w in zip("ABCDEFG", (24, 34, 38, 44, 52, 18, 50)): ws.column_dimensions[col].width = w
    ws.freeze_panes = "C2"; ws.auto_filter.ref = ws.dimensions
    dv = DataValidation(type="list", formula1='"sí,cambiar"', allow_blank=True); ws.add_data_validation(dv); dv.add(f"F2:F{ws.max_row}")
    wb.save(sys.argv[sys.argv.index("--hoja") + 1])
