#!/usr/bin/env python3
"""Auditoría con CIMA (22/12/2026), segunda parte: los cambios clínicos. Cada uno lleva su número (el de la hoja de revisión); se aplican solo los aprobados.
Uso: python3 scripts/auditoria_cima_clinica.py [--solo A1,A2,…] [--sin B7,…]   (se puede repetir)
Fuente de cada cambio: la ficha técnica del medicamento, por apartados, en data/revision/cima_20261222_clinica.json."""
import json, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent; F = R / "app/data/kb.json"
kb = json.loads(F.read_text(encoding="utf-8")); C = {c["id"]: c for c in kb["clases"]}; P = {p["id"]: p for c in kb["clases"] for p in c["principios"]}
D = json.loads((R / "data/revision/cima_20261222_clinica.json").read_text(encoding="utf-8"))
arg = lambda k: set(sys.argv[sys.argv.index(k) + 1].split(",")) if k in sys.argv else None
solo, sin = arg("--solo"), arg("--sin") or set(); n = 0
def mete(l, x):
    global n
    if x not in l: l.append(x); n += 1
for d in D:
    if d.get("nota") or (solo is not None and d["id"] not in solo) or d["id"] in sin: continue
    for s in d.get("senal", []):
        for q in d["en"]:
            if q in C: mete(C[q]["senales"], s)
            else: mete(P[q].setdefault("senales_extra", []), s)
    for s in d.get("senal_no", []):
        for q in d["en"]:
            ex = P[q].get("senales_extra", [])
            if s in ex: ex.remove(s); n += 1
            elif s in next(c for c in kb["clases"] if P[q] in c["principios"])["senales"]: mete(P[q].setdefault("senales_no", []), s)
            if not ex: P[q].pop("senales_extra", None)
    for r in d.get("reglas", []):
        l = C[r["clase"]][r["ambito"]]; x = {k: v for k, v in r.items() if k in ("nivel", "si", "texto", "fuente", "evidencia")} | {"revisado": True}
        if r.get("sustituye"):
            i = next((i for i, y in enumerate(l) if y["texto"].startswith(r["sustituye"])), None)
            if i is not None and l[i] != x: l[i] = x; n += 1
        elif x not in l: l.append(x); n += 1
    if "umbral" in d:
        p = P[d["en"][0]]; v = d["umbral"]
        if v is None: n += p.pop("umbral_mg", None) is not None
        elif p["umbral_mg"]["alta"] != v: p["umbral_mg"]["alta"] = v; n += 1
    if d["id"] == "A0":  # la regla «corticoide + fluoroquinolona» se disparaba con cualquier otro fármaco que tocara los tendones
        kb["senales"].setdefault("quinolona", "Fluoroquinolona"); r = next(x for x in kb["reglas_combinadas"] if x["id"] == "corticoide_quinolona")
        if r["si"] != {"todas": ["corticoide", "quinolona"]}: r["si"] = {"todas": ["corticoide", "quinolona"]}; n += 1
F.write_text(json.dumps(kb, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(n, "cambios")
