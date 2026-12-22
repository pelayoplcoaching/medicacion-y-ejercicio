#!/usr/bin/env python3
"""Auditoría con CIMA (22/12/2026), parte que no cambia ningún consejo: solo de dónde se dice que sale.
- Las frases de ejercicio («Sin limitación», «Caminar a diario»…) citaban la ficha técnica, que no habla de ejercicio: pasan a «Criterio clínico».
- Las que citaban un apartado equivocado de la ficha pasan al apartado donde está.
- «renombrados»: las listas guardadas con el fármaco «clasificado por grupo» pasan al de la base.
Uso: python3 scripts/auditoria_cima_citas.py   (se puede repetir: la segunda vez no cambia nada)"""
import json
from pathlib import Path
R = Path(__file__).resolve().parent.parent; F = R / "app/data/kb.json"
kb = json.loads(F.read_text(encoding="utf-8")); C = {c["id"]: c for c in kb["clases"]}; AMB = {"gen": "general", "aer": "aerobico", "fue": "fuerza", "equ": "equilibrio"}
CRIT = "Criterio clínico (la ficha técnica no describe límites para el ejercicio)"
A_CRITERIO = json.loads((R / "data/revision/cima_20261222_citas.json").read_text(encoding="utf-8"))
SECCION = {"ahorradores_potasio·equ0": "4.8", "antihistaminicos_sedantes·aer0": "4.8", "epo_hematinicos·gen3": "4.3/4.8", "litio·gen2": "4.8", "litio·equ0": "4.8", "vertigo·gen3": "4.8", "deshabituacion·gen1": "4.8",
           "melatonina_otros_sueno·gen1": "4.7", "antirretrovirales·gen3": "4.7/4.8", "inmunosupresores_trasplante·gen1": "4.4/4.5", "inmunosupresores_trasplante·gen3": "4.4/4.8", "antiepilepticos_otros·gen3": "4.5/4.7/4.8",
           "resfriado_tos·gen2": "4.5/4.7/4.8", "resfriado_tos·aer0": "4.8"}
def regla(clave): c, r = clave.split("·"); return C[c][AMB[r[:3]]][int(r[3:])]
n = 0
for clave, inicio in A_CRITERIO.items():
    r = regla(clave)
    if not r["texto"].startswith(inicio): raise SystemExit(f"✘ {clave}: la regla ya no es la misma")
    if r["fuente"] != CRIT: r["fuente"] = CRIT; r["evidencia"] = "revision"; n += 1
for clave, s in SECCION.items():
    r = regla(clave); f = f"FT AEMPS {s}"
    if r["fuente"] != f: r["fuente"] = f; r["evidencia"] = "ft"; n += 1
PIDS = json.loads((R / "data/revision/cima_20261222_renombrados.json").read_text(encoding="utf-8"))
for v, nuevo in PIDS.items():
    if kb["renombrados"].get(v) != nuevo: kb["renombrados"][v] = nuevo; n += 1
FIJAS = json.loads((R / "data/fichas_fijas.json").read_text(encoding="utf-8"))["fichas"]
for c in kb["clases"]:
    for p in c["principios"]:
        if p.get("ficha") and p["id"] in FIJAS and p["ficha"] != FIJAS[p["id"]]: p["ficha"] = FIJAS[p["id"]]; n += 1
F.write_text(json.dumps(kb, ensure_ascii=False, indent=1) if "\n" in F.read_text(encoding="utf-8")[:200] else json.dumps(kb, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"{n} cambios de cita, enlace o nombre antiguo")
