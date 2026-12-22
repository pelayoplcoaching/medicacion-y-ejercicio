#!/usr/bin/env python3
"""Validación externa de las cuatro partes (22/12/2026): lo que toca a los datos, el parche de lidocaína (L2, L3 y L13 de la hoja). Se puede repetir.
Uso: python3 scripts/validacion_externa_cuatro_partes.py
La hoja está en data/revision/validacion_externa_20261222_cuatro-partes.xlsx; lo del diario, el cuidador y los ejercicios va en su propio código."""
import json
from pathlib import Path
R = Path(__file__).resolve().parent.parent; lee = lambda f: json.loads((R / f).read_text(encoding="utf-8")); FT = "FT AEMPS 4.2, 4.5 y 4.9 (Versatis)"; n = 0
def guarda(f, o, crudo):
    s = json.dumps(o, ensure_ascii=False, separators=(",", ":")) if "\n" not in crudo.strip() else json.dumps(o, ensure_ascii=False, indent=crudo.split("\n")[1].count(" ", 0, len(crudo.split("\n")[1]) - len(crudo.split("\n")[1].lstrip())) or 1)
    (R / f).write_text(s + ("\n" if crudo.endswith("\n") else ""), encoding="utf-8")
# L2 · amiodarona, dronedarona y sotalol son de clase III y la ficha no los nombra; propafenona (clase I) se queda en «menor»
f = "app/data/ddi.json"; crudo = (R / f).read_text(encoding="utf-8"); d = json.loads(crudo); fuera = {("amiodarona", "lidocaina_parche"), ("dronedarona", "lidocaina_parche"), ("lidocaina_parche", "sotalol")}
q = [p for p in d["pares"] if (p[0], p[1]) not in fuera]; n += len(d["pares"]) - len(q); d["pares"] = q; guarda(f, d, crudo)
# L3 · flecainida, el otro antiarrítmico de clase I, con el mismo nivel y el mismo texto que propafenona
f = "app/data/ddi_curated.json"; crudo = (R / f).read_text(encoding="utf-8"); c = json.loads(crudo)
for pid, nom in (("flecainida", "flecainida"), ("propafenona", "propafenona")):
    x = {"a": pid, "b": "lidocaina_parche", "nivel": "menor", "efecto": f"Toma {nom}, un medicamento para el ritmo del corazón. Del parche de lidocaína pasa muy poca cantidad a la sangre si la piel está sana.",
         "accion": "Úselo como le han indicado: como mucho 3 parches, 12 horas puestos y 12 sin ellos. Si nota mareo, mucho sueño o palpitaciones, quíteselo y consulte.", "fuente": FT, "revisado": True}
    i = next((i for i, y in enumerate(c["interacciones"]) if {y["a"], y["b"]} == {pid, "lidocaina_parche"}), None)
    if i is None: c["interacciones"].append(x); n += 1
    elif c["interacciones"][i] != x: c["interacciones"][i] = x; n += 1
guarda(f, c, crudo)
# L13 · consejo para el ejercicio
f = "app/data/kb.json"; crudo = (R / f).read_text(encoding="utf-8"); kb = json.loads(crudo); l = next(k for k in kb["clases"] if k["id"] == "analgesicos_topicos")["general"]
r = next(x for x in l if x.get("si") == {"principio": "lidocaina_parche"})
nuevo = {"texto": "Lleve el parche como mucho 12 horas y descanse otras 12: procure entrenar en las horas de descanso. Si lo lleva puesto y va a sudar mucho o a mojarse, quíteselo antes y tírelo doblado. No ponga calor encima (manta eléctrica, bolsa caliente, sauna): puede pasar más medicamento a la sangre. Después puede ponerse uno nuevo con la piel seca y fría, sin pasar de 12 horas al día.", "fuente": "FT AEMPS 4.2 y 6.6 (Versatis); el calor, por criterio clínico (la ficha española no lo menciona)"}
if any(r[k] != v for k, v in nuevo.items()): r.update(nuevo); n += 1
guarda(f, kb, crudo); print(n, "cambios")
