/* Qué hay en la lista de medicación que cambia el consejo en «Lo que dice su diario» y en «Ayudo a otra persona» (validación externa, 22/12/2026).
   res: el resultado de evaluar(); sin medicación, todo es falso. */
const ANTIAGREGA = ["antiagregantes", "antiagregantes_vasculares"];
export function rasgos(res) {
  const I = res?.items || [], clase = (...l) => I.some((it) => l.includes(it.clase?.id)), senal = (...l) => I.some((it) => l.some((s) => it.senales.has(s))), pid = (it) => it.principio?.id;
  // insulina, sulfonilurea o glinida (la acarbosa comparte familia con la repaglinida, pero sola no baja el azúcar de más)
  const hipo = clase("insulina", "sulfonilureas") || I.some((it) => pid(it) === "repaglinida");
  return {
    hipo,
    sangra: senal("sangrado"),
    // golpe en la cabeza sin síntomas → urgencias: anticoagulantes y antiagregantes, salvo la aspirina sola (NICE NG232). La pentoxifilina no cuenta como antiagregante
    golpe: clase("anticoagulantes", "heparinas") || I.some((it) => ANTIAGREGA.includes(it.clase?.id) && !["aas", "pentoxifilina"].includes(pid(it))),
    // comer o beber poco con esto puede dañar el riñón, bajar el azúcar o acumular el fármaco (NHS SPS, diciembre de 2026; la insulina, por criterio clínico)
    seco: hipo || senal("diuretico", "ieca_ara", "aine") || clase("metformina", "isglt2", "litio", "digoxina"),
    heces: senal("sangrado", "aine"),
  };
}
