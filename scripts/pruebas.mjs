/* Todas las pruebas (mejora grande 20): unitarias, de interfaz, del artefacto, de accesibilidad y visuales, cada una con su
   propio servidor. Se lanzan tantos grupos a la vez como núcleos tiene la máquina, los más largos primero.
   Hasta la v1.15.2 iban los siete a la vez: en noviembre de 2026, con pruebas pequeñas, salía a cuenta; con las de hoy, en una
   máquina de 2 núcleos se quitaban el procesador unas a otras, alguna espera se quedaba corta y casi siempre había que repetir un
   grupo (de 8 a 15 minutos). De dos en dos pasan a la primera y tardan menos.
   Uso:  node scripts/pruebas.mjs [--sin-axe] [--sin-visual] [--base <commit>] [--estricto] [--a-la-vez <n>]
   - --base:     versión con la que se comparan las pantallas (HEAD por defecto).
   - --estricto: los cambios visuales por encima del umbral también cuentan como fallo.
   - --a-la-vez: cuántos grupos corren a la vez (por defecto, los núcleos de la máquina).
   Cada salida completa queda en .pruebas/ (el informe visual, en .visual/); aquí se resume y se muestran solo los fallos. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : null; };
const ESTRICTO = process.argv.includes("--estricto");
const A_LA_VEZ = Math.max(1, Number(arg("--a-la-vez")) || (os.availableParallelism?.() || os.cpus().length) + 1); // uno más que núcleos: las pruebas con navegador pasan parte del tiempo esperando
const REG = path.join(ROOT, ".pruebas"); // aparte de .visual/, que visual_test.mjs vacía al empezar
fs.mkdirSync(REG, { recursive: true });

const PRUEBAS = [
  { n: "Unitarias", seg: 30, f: "unitarias", args: ["scripts/test.mjs"], res: (t) => t.match(/(\d+\/\d+) pruebas correctas/)?.[1] },
  { n: "Pacientes", seg: 100, f: "pacientes", args: ["scripts/pacientes.mjs", "--n", "3000"], res: (t) => t.match(/✔ Ningún hallazgo/) && "sin hallazgos graves" },
  { n: "Interfaz", seg: 180, f: "interfaz", args: ["scripts/ui_test.mjs"], res: (t) => t.match(/(\d+\/\d+) pruebas de interfaz correctas/)?.[1] },
  { n: "Tercera tanda", seg: 150, f: "nuevas", args: ["scripts/nuevas_test.mjs"], res: (t) => t.match(/(\d+\/\d+) pruebas de la tercera tanda correctas/)?.[1] },
  { n: "Artefacto", seg: 15, f: "artefacto", args: ["scripts/artifact_test.mjs", "--sin-empaquetar"], res: (t) => t.match(/(\d+\/\d+) pruebas del artefacto correctas/)?.[1] },
  !process.argv.includes("--sin-axe") && { n: "Accesibilidad", seg: 290, f: "accesibilidad", args: ["scripts/axe_test.mjs"], res: (t) => { const m = t.match(/(\d+) escenarios .* violaciones de accesibilidad: (\d+)/); return m && `${m[1]} escenarios, ${m[2]} fallos`; } },
  !process.argv.includes("--sin-visual") && { n: "Visuales", seg: 200, f: "visuales", args: ["scripts/visual_test.mjs", ...(arg("--base") ? ["--base", arg("--base")] : []), ...(ESTRICTO ? ["--estricto"] : []), "--salida", path.join(ROOT, ".visual")], res: (t) => t.match(/(\d+ con cambios, \d+ mínimos y \d+ iguales)/)?.[1], informativa: !ESTRICTO },
].filter(Boolean).sort((a, b) => b.seg - a.seg); // seg: lo que tarda cada grupo a solas; los largos, primero

// El artefacto se empaqueta una sola vez, antes de lanzar nada: empaquetar sella de nuevo los archivos, y hacerlo con las pruebas en marcha las confundiría
if (spawnSync("python3", [path.join(ROOT, "scripts/build_artifact.py")], { cwd: ROOT, stdio: "ignore" }).status !== 0) { console.log("✘ No se ha podido empaquetar el artefacto (scripts/build_artifact.py)."); process.exit(1); }
const t0 = Date.now();
console.log(`Lanzando ${PRUEBAS.length} grupos de pruebas, de ${A_LA_VEZ} en ${A_LA_VEZ}…\n`);
const corre = (p, intento = 1) => new Promise((ok) => {
  const ini = Date.now(), salida = [];
  const h = spawn(process.execPath, p.args, { cwd: ROOT, env: process.env });
  h.stdout.on("data", (d) => salida.push(d)); h.stderr.on("data", (d) => salida.push(d));
  h.on("close", (codigo) => {
    const txt = Buffer.concat(salida).toString();
    fs.writeFileSync(path.join(REG, `${p.f}${intento > 1 ? "-2" : ""}.log`), txt);
    const fallos = txt.split("\n").filter((l) => /^\s*✘/.test(l));
    const bien = codigo === 0 || p.informativa;
    console.log(`${bien ? "✔" : "✘"} ${p.n.padEnd(14)} ${p.res(txt) || (codigo === 0 ? "terminado" : "sin resumen")} · ${Math.round((Date.now() - ini) / 1000)} s${intento > 1 ? " (segundo intento, a solas)" : ""}`);
    for (const l of fallos.slice(0, 12)) console.log("     " + l.trim());
    if (!bien && !fallos.length) console.log("     " + txt.trim().split("\n").slice(-4).join("\n     "));
    ok({ p, bien });
  });
});
const res = [], cola = [...PRUEBAS];
await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, cola.length) }, async () => { while (cola.length) res.push(await corre(cola.shift())); }));
// Red de seguridad: lo que falle se repite una vez, a solas. Si pasa a la segunda, se dice bien claro: es una prueba poco firme que hay que mirar
for (const r of res) if (!r.bien && r.p.f !== "unitarias") { console.log(`\nRepitiendo «${r.p.n}» a solas…`); r.bien = (await corre(r.p, 2)).bien; r.repetida = true; }
const malos = res.filter((r) => !r.bien);
const sueltas = res.filter((r) => r.repetida && r.bien).map((r) => r.p.n);
console.log(`\n${malos.length ? `✘ ${malos.length} grupo(s) con fallos` : "✔ Todo correcto"}${sueltas.length ? ` (${sueltas.join(", ")}: pasó al segundo intento)` : ""} en ${Math.round((Date.now() - t0) / 1000)} s. Salidas completas en ${REG}${PRUEBAS.some((p) => p.f === "visuales") ? `; informe visual en ${path.join(ROOT, ".visual", "index.html")}` : ""}.`);
process.exit(malos.length ? 1 : 0);
