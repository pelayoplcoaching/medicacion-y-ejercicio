# Arquitectura técnica · Pauta Activa (v1.1)

Documento de referencia para quien mantenga o revise el código. Complementa el `README.md` (uso y flujo de datos clínicos) y `CHANGELOG.md`.

## 1. Principios de diseño

- **Todo en el navegador.** No hay servidor ni backend: la aplicación es un sitio estático (GitHub Pages) y ningún dato del paciente sale del dispositivo. Las únicas peticiones de red son los propios ficheros de la app, las bibliotecas externas cargadas bajo demanda (jsPDF, qrcode-generator, Tesseract, pdf.js, desde cdnjs) y el formulario de sugerencias (Tally) que el usuario abre voluntariamente.
- **Sin dependencias de compilación.** JavaScript ES2022 nativo (módulos), CSS y HTML planos. Lo que hay en `app/` es exactamente lo que se sirve. No hay bundler ni framework; el "build" (`scripts/bump_version.py`) solo re-estampa los parámetros `?v=` de caché.
- **Datos como ficheros JSON versionados.** La base de conocimiento es un JSON generado a partir de bloques fuente (`data/ext/*.json`) por `scripts/merge_kb.py`, y revisable en hoja de cálculo (`export_revision.py` / `import_revision.py`).
- **Instalable y sin conexión.** PWA con `manifest.webmanifest` y `sw.js`: precarga mínima (app, datos, idiomas, maquetador de PDF e ilustraciones de `assets/img`; las capturas de la guía y la presentación se guardan al visitarlas). Lo que la página pide con `?v=` se precarga con esa dirección (no se descarga dos veces); lo demás se revalida. Datos con "caché primero y actualizar por detrás". La app pide almacenamiento persistente cuando hay datos, avisa en iPhone/iPad sin instalar y recuerda la copia cifrada cada 30 días.

## 2. Estructura

```
app/
  index.html            página única (todas las vistas) + marcado inicial estático (SEO, sin JS)
  acerca.html           estado de la base, casos de validación ejecutados en el navegador
  legal.html            aviso legal, privacidad, accesibilidad, metodología, regulatorio
  novedades.html        registro de cambios para usuarios
  manifest.webmanifest, sw.js, robots.txt, sitemap.xml
  css/style.css         sistema de diseño (tokens en :root, claro/oscuro/alto contraste, modo paciente/profesional)
                        (cada mejora numerada lleva solo su número; qué hace cada una, en docs/ESTILOS-MEJORAS.md)
  js/
    version.js          APP_VERSION (semver)
    engine.js           motor puro (sin DOM): índice, búsqueda, evaluación, reglas, ventana horaria, plan, SPPB, zona…
    parser.js           lectura de listas pegadas / PDF (texto) → medicamentos
    ocr.js              foto u hoja escaneada → texto (Tesseract, bajo demanda)
    informes.js         textos derivados que se ven en pantalla (prescripción, vistazo, ritmo, plan) y texto para la historia
    pdf.js              PDF (jsPDF): informe clínico, plan del paciente, evolución, ficha del entrenador, tarjeta A5; infografías (vistazo con QR, fichas de mecanismo, calendario, barra de intensidad) y máximo de 4 caras con detalle decreciente (v1.2.18).
    semana.js           anillos de la semana (moverse, fuerza, equilibrio), racha amable y mapa de 12 semanas (bajo demanda, v1.2)
    voz.js              entrenador por voz de la sesión guiada (síntesis del navegador, bajo demanda, v1.2)
    porque.js           «¿Por qué?»: 15 explicadores animados de mecanismos (escenas SVG con sus estilos, contenido en español con fuentes de la base; bajo demanda, v1.2)
    movimiento.js       ejercicios animados: dos posturas por pictograma que se alternan (SMIL), errores frecuentes y cuidados por ejercicio (bajo demanda, v1.2)
    aprende.js          «Aprende»: 10 lecciones de 2 minutos con 3 preguntas, fuentes con DOI y progreso local (bajo demanda, v1.2)
    pruebas.js          Pruebas de forma física (Senior Fitness Test): baremos por edad y sexo, cronómetro, contador y voz; textos en 5 idiomas dentro del módulo (bajo demanda, v1.2)
    metas.js            Metas de la vida diaria: 8 metas, 4 hitos cada una, pruebas que las miden e insignias en los ejercicios; textos en 5 idiomas (bajo demanda, v1.2)
    mes.js              Resumen del mes: cálculo comparado con el mes anterior e imagen 1080 × 1350 en canvas para compartir (familia o médico); textos en 5 idiomas (bajo demanda, v1.2)
    calor.js            «Hoy hace calor»: consejo por nivel de calor elegido por la persona (sin ubicación), agua, ropa, fármacos con calor y señales de alarma (bajo demanda, v1.2)
    constantes.js       Mis constantes: gráficas SVG de glucosa, tensión y pulso del diario con franjas, lectura al pasar y tabla; valores para comentar con el médico (bajo demanda, v1.2)
    pastillero.js       Mi pastillero: tomas por momentos del día, lo no diario aparte, línea del día con la ventana de entrenamiento y hoja de la semana para imprimir; textos en 5 idiomas (bajo demanda, v1.2)
    fhir.js             exportación FHIR R4 (Bundle de colección); sale de app.js en la v1.2.11 (bajo demanda)
    mapa.js             Mapa de interacciones: tabla de cruces o red de arcos con gravedad por color, forma y trazo, filtros, «Dónde se concentran» y ficha de cada cruce; textos en 5 idiomas (bajo demanda, v1.2)
    simula.js           «¿Qué cambia si…?»: escenarios con el motor que le pasa app.js, comparación antes/después, avisos de retirada por grupo y resumen para copiar; textos en 5 idiomas (bajo demanda, v1.2)
    consulta.js         estadísticas, CSV y resumen de la consulta (modo profesional); sale de app.js en la v1.2.13 (bajo demanda)
    beneficios.js       «Lo que el ejercicio hace por usted»: 21 tarjetas de beneficios por situación con cifra, estudio, certeza y DOI (contenido en borrador); interfaz en 5 idiomas (bajo demanda, v1.2)
    dosis.js            «¿Cuánto movimiento hace falta?»: dosis y respuesta (Arem 2015 por minutos, Paluch 2022 por pasos) con su media del diario, deslizador y gráfica SVG; interfaz en 5 idiomas (bajo demanda, v1.2)
    habitos.js          «Alcohol, tabaco y café con su medicación»: 28 reglas con su fuente (fichas técnicas, EFSA, PubMed) que cruzan tres hábitos con la lista, la edad y la situación (contenido en borrador); interfaz en 5 idiomas (bajo demanda, v1.2)
    conversa.js         «Guía de conversación» (modo profesional): consejo breve en 1, 5 y 20-30 minutos con las 5 Aes, barreras, nota para la historia y hoja imprimible para el paciente (contenido en borrador); interfaz en 5 idiomas (bajo demanda, v1.2)
                        Se carga con import() la primera vez que se pide un PDF (no viaja en la carga inicial)
    ventana.js          tercera tanda (v1.4): lo común de las ventanas nuevas (diálogo, textos en cinco idiomas, iconos, entregar archivos)
    pregunta.js         «Pregunte a su plan»: buscador BM25 en el propio dispositivo sobre el informe y los textos revisados; no redacta nada
    camara.js           cuenta levantadas de la silla y flexiones de codo con la cámara (MediaPipe Pose en assets/pose/, fuera de la precarga); no graba ni envía
    sensores.js         balanceo de pie y velocidad de la marcha con el acelerómetro
    pulso.js            Web Bluetooth: banda de pulso, tensiómetro y glucómetro (perfiles estándar 0x180D, 0x1810 y 0x1808)
    facil.js            «En pocas palabras»: tres frases de lectura fácil por medicamento, para leer, oír o imprimir en grande
    faciltxt.js      sus textos, generados por scripts/facil.py desde data/facil/es.txt (inglés en data/facil/en.txt; revisados, en data/facil/revisado.txt)
    anio.js             «Su año en movimiento»: resumen(diario) y seis pantallas; la imagen para compartir no lleva medicación ni enfermedades
    aspecto.js          color principal (ACENTOS, con contraste AA) y «oscuro de noche»; app.js lo carga al abrir solo si hay algo elegido
    nevera.js           la semana en una hoja A4 apaisada con casillas (imprime #nv-hoja)
    panel.js            panel de la consulta: filas(perfiles) puntúa y ordena los pacientes guardados (modo profesional)
    visitas.js          compara dos visitas; actualizarPerfil() de app.js guarda la anterior en «visitas» de cada perfil (hasta 12)
    derivacion.js       hoja de derivación A4 con QR de solo lectura (imprime #dv-hoja)
    docente.js          los casos de data/casos.json como preguntas; la respuesta la calcula el motor
    patrones.js         «Lo que dice su diario»: buscar(diario) saca coincidencias con mínimos de medidas; avisos(…) saca lo que no espera (dolor en el pecho, cifras extremas…); sin «Borrador» desde la v1.11.1
    rasgos.js           qué hay en la lista de medicación que cambia el consejo del diario y del cuidador (azúcar, sangrado, golpe en la cabeza, comer o beber poco)
    salud.js            trae sesiones de la exportación de Salud (ZIP leído a trozos) y de TCX o GPX; nunca añade sin enseñarlo antes
    traducir.js         lo esencial en otro idioma con el traductor del propio navegador (Translator API); si no lo hay, lo dice
    ean.js              lector propio de EAN-13 para el escáner de cajas donde no hay BarcodeDetector
    cuaderno.js         cuaderno A4 para imprimir: paginas() con portada, semana, ejercicios con foto(id, lado, momento) del visor y registro
    figura.js           maniquí en 3D sin librerías (WebGL): postura → esqueleto con cinemática inversa → malla; músculos encendidos, sombra y modo «cristal»
    poses.js            las 45 posturas de la biblioteca para figura.js, con sus objetos, músculos, ritmo y punto de vista
    visor.js            el visor: girar con el dedo, despacio, paso a paso, de frente; lo usan la ficha del ejercicio y la pantalla grande
    cuerpo3d.js         «Su medicación en el cuerpo»: figura de cristal con los órganos dentro, encendidos según la lista
    almacen.js          IndexedDB («pauta-activa» / «cosas»): lo que también lee sw.js y el espejo de los datos
    segundo.js          en segundo plano: espejo cifrado, copia de la semana con contraseña y datos del recordatorio (se carga a los 4 s)
    movil.js            «En su móvil»: instalar, recordatorios, copias, sonidos y espacio
    pasar.js            pasar todo a otro móvil con códigos QR que van cambiando (assets/qr/, sin internet)
    recibir.js          lo compartido desde otra app (share_target del manifiesto → sw.js → IndexedDB → lectores de siempre)
    cuidador.js         «Ayudo a otra persona»: hoy, qué vigilar, cuatro preguntas de la semana y resumen para la familia
    mandos.js           mandos de la sesión: pantalla grande, manos libres (solo reconocimiento en el dispositivo) y pantalla de bloqueo (Media Session)
    sonido.js           sonidos hechos con Web Audio y vibraciones; se apagan en Ajustes
    sesion.js           sesión guiada: chequeo previo, bloques con cronómetro y entrenador por voz; sale de app.js en la v1.3.0 (bajo demanda)
    ocasional.js        SPPB guiado, escáner de códigos de barras, copia cifrada y paso a otro dispositivo; salen de app.js en la v1.3.0 (bajo demanda)
    pro.js              informe de evolución y casos (exportar, importar, CSV, caso de prueba) del modo profesional; salen de app.js en la v1.3.0 (bajo demanda)
    tour.js             recorrido guiado de la primera visita; sale de app.js en la v1.3.0 (bajo demanda)
    centro.js           centro de herramientas: catálogo de 34 herramientas por grupos, buscador único (herramientas, medicamentos, lecciones, explicaciones, ejercicios, glosario), favoritas y «Para usted hoy»; textos en 5 idiomas (bajo demanda, v1.3). Desde la v1.3.21 lleva también el marco común de las ventanas de herramienta: `decorar(d)` (medallón con el icono, color del grupo, cinta de borrador, fuentes numeradas; estilos en `CSS_MARCO`), que la aplicación llama con un `MutationObserver` cuando se abre un `dialog.ficha`; y las marcas «Nuevo» y «Última» del centro (`medex.herr` = { vistas, ultima })
    biblioteca.js       biblioteca de ejercicios (45 con dibujo), filtros y «Cambiar» un ejercicio del plan; bajo demanda (v1.3.2)
    programa.js         programa de 12 semanas: dosis por nivel y semana, decisiones con el diario, ajuste de las sesiones, tarjeta y ventana; bajo demanda (v1.3.3)
    rato.js             «Hoy tengo…»: sesión a la medida (5-30 min) y píldoras de movimiento con contador; bajo demanda, por data-abre (v1.3.4)
    paseo.js            paseo guiado: metrónomo, voz, prueba del habla, cuenta de pasos con el sensor y programa de 8 semanas; bajo demanda, por data-abre (v1.3.5)
    dolor.js            «Me duele…»: señales de alarma, semáforo del dolor, adaptaciones del plan por zona, cruce con la medicación y diario del dolor; bajo demanda, por data-abre (v1.3.6)
    vuelta.js           volver tras un parón: qué toca hoy, escalones de la vuelta por semanas y enlace con el programa de 12 semanas; bajo demanda, por data-abre (v1.3.7)
    primeros.js         los primeros 14 días: arranque guiado, un paso al día que lleva a cada herramienta; nueve se marcan solos; bajo demanda, por data-abre (v1.3.8)
    cuerpo.js           su medicación en el cuerpo: figura con once zonas que reparte las señales de la base, con cuidados y «¿Por qué?»; bajo demanda, por data-abre (v1.3.9)
    preguntas.js        mis preguntas para la consulta: las genera con avisos, interacciones, señales, cribado y hábitos; elegir, añadir propias, imprimir, compartir o copiar; bajo demanda, por data-abre (v1.3.10)
    mitos.js            mitos sobre medicación y ejercicio: doce, con veredicto, estudio, qué hacer y fuente con DOI; primero los de su medicación; bajo demanda, por data-abre (v1.3.11)
    cien.js             «De cada 100 personas…»: seis cajas de datos en números absolutos con dibujo de 100 puntos, límites y fuente con DOI; bajo demanda, por data-abre (v1.3.12)
    numeros.js          números antes de entrenar: glucosa, tensión, pulso, saturación y temperatura → adelante, suave u hoy no; umbrales en UMBRALES (rev: true/false); bajo demanda, por data-abre (v1.3.13)
    enfermedad.js       plan para los días de enfermedad: qué medicamentos de la lista entran en la pauta (seis grupos y sulfonilureas), lo acordado con el médico y hoja para imprimir; bajo demanda, por data-abre (v1.3.14)
    frid.js             panel de caídas y carga anticolinérgica (modo profesional): clases de STOPPFall con su guía de retirada, escala CRIDECO y señales de la base; bajo demanda, por data-abre (v1.3.15)
    escalas.js          escalas rápidas de cribado: FRAIL, SARC-F, tres preguntas de caídas (STEADI) y constante vital de actividad física, con resultado guardado; bajo demanda, por data-abre (v1.3.16)
    receta.js           receta de ejercicio por enfermedad: tabla FITT de las 18 situaciones (OMS 2020 + reglas revisadas de la base), lo que añade cada guía y hoja para imprimir; bajo demanda, por data-abre (v1.3.17)
    enciclopedia/       enciclopedia pública «X y ejercicio»: 460 páginas estáticas generadas desde la base revisada por scripts/build_enciclopedia.py (repetir cuando cambie kb.json), con enc.css y enc.js propios; fuera de la precarga (v1.3.18)
    js/contenido.js     contenido clínico en inglés, bajo demanda (solo con la interfaz en inglés): descarga data/en/contenido.json (huella del texto en español → inglés) y traduce en sitio la base, las interacciones y el contenido de los módulos de MODULOS; traducción sin revisión clínica, avisada en el aviso de la base (v1.3.19)
    data/en/            contenido.json: diccionario que monta scripts/contenido_en.py desde scripts/trad_en/memoria.json; fuera de la precarga (v1.3.19)
    js/tr.js            marcas del contenido que escribe el código: tC(tabla) y tL("texto") / tL`texto ${x}`; sin traductor no hacen nada, y js/contenido.js lo instala con la interfaz en inglés. tC(tabla, true) = tabla de rótulos (se traducen también las palabras sueltas). En el artefacto va en línea con los módulos fijos (v1.3.20)
    i18n.js             diccionario español (respaldo de todas las claves) y aplicación al DOM
    i18n/en|ca|gl|eu.js diccionarios de los demás idiomas; se descargan solo al elegirlos (index.html precarga el activo)
    libs.js             carga perezosa de bibliotecas externas
    app.js              estado, interfaz, eventos, persistencia (localStorage), PWA
  data/
    kb.json             base de conocimiento (clases, principios, señales, reglas, reglas combinadas, combinaciones)
    ddi_curated.json    interacciones curadas en español (318; las de suplementos y plantas, en borrador)
    ddi.json            interacciones DDInter 2.0 (pares por principio)
    marcas.json         nomenclátor AEMPS (presentaciones comercializadas, dosis, ATC, cn opcional)
    fichas.json         principio → URL de ficha técnica (CIMA)
    casos.json          casos clínicos de validación (viñetas con resultado esperado)
data/ext/               bloques fuente de la base (01…11, ddi_02…04); merge_kb.py los funde en kb.json y add_ddi.py añade las interacciones.
                        El 11 (suplementos y plantas) y el ddi_04 se generan con scripts/gen_suplementos_plantas.py y gen_ddi_suplementos_plantas.py
scripts/                merge_kb, build_cima (nomenclátor), build_ddi, export/import_revision, bump_version, build_artifact, test.mjs, ui_test.mjs, artifact_test.mjs, axe_test.mjs, visual_test.mjs, pruebas.mjs (todas a la vez)
docs/                   auditorías y documentación técnica
```

## 3. Flujo de datos en la aplicación

1. `app.js` carga `kb.json`, `ddi_curated.json`, `marcas.json`, `fichas.json` (en dos fases: lo necesario para el primer render y el resto en `requestIdleCallback`) y construye el índice (`construirIndice`): principio/clase por id, entradas de búsqueda normalizadas (principios, marcas, combinaciones, presentaciones del nomenclátor), dosis habituales por principio y mapa código nacional → presentación.
2. El estado del usuario (`estado`: edad, caídas, situaciones, medicación con dosis y tomas, horas de las tomas, plan, cribado, prescriptor, FC en reposo, SPPB…) vive en memoria y se persiste en `localStorage` (`medex.estado`); listas guardadas en `medex.perfiles`; diario de sesiones en `medex.diario`.
3. Cada cambio llama a `render()`: `evaluar(datos, meds, ctx)` devuelve `res` con los ítems resueltos (principio, clase, dosis diaria, categoría de dosis, señales), las reglas por ámbito (general/aeróbico/fuerza/equilibrio), las reglas combinadas disparadas (situación × señal/clase), las interacciones (curadas + DDInter) y el perfil de señales acumuladas. Sobre `res` se derivan: veredicto, Lo esencial (`loEsencial`), chips de contexto, ventana horaria (`ventanaEntrenamiento`), zona de intensidad (`zonaIntensidad`), carga por fármaco (`impactoPorFarmaco`), plan semanal (`planSemana`, `sesionTipo`), chequeo previo a la sesión (`chequeoPrevio`) y cribado ACSM (`cribadoACSM`).
4. Los PDF se generan en el cliente con jsPDF a partir del mismo `res` + `ctx` (`pdf.js`, cargado bajo demanda, que reutiliza las funciones de `informes.js`); el texto para la historia clínica (`textoHistoria`) usa las mismas funciones.
5. El enlace compartible (`#lista=…`) codifica el estado (sin nombre ni datos identificativos) en base64url; al abrirlo se restaura.

## 4. Modelo de la base de conocimiento (`kb.json`)

- `clases[]`: `{ id, nombre, resumen, atc[], principios[], reglas[] }`. Una regla: `{ ambito, nivel (info|precaucion|alerta), texto, condicion?, fuente?, revisado?, evidencia? }`.
- `principios[]` dentro de cada clase: `{ id, nombre, marcas[], unidad?, umbral_mg?, senales[], ficha?, nota?, reglas? }`.
- `senales`: diccionario id → etiqueta (hipotensión, hipoglucemia, sangrado, sedación, caídas, QT, calor…). Las señales son el vocabulario común entre fármacos, reglas combinadas, chequeo previo, constantes a registrar y ficha del entrenador.
- `reglas_combinadas[]`: `{ id, si: { senal?/senales?, clases?, condicion?, min? }, nivel, titulo, texto, ambitos[], fuente }`. Se disparan por combinación de medicación y situación clínica.
- `combinaciones[]`: presentaciones a dosis fija con varios componentes.
- `condiciones`: las situaciones clínicas que el usuario marca (18) más las derivadas en modo profesional (FG, FEVI, NYHA, DAI, SPPB/Vivifrail → fragilidad).

Suplementos y plantas (v1.1): una clase con `tipo: "suplemento" | "planta"` (un principio puede precisar el suyo con `tipo`) no es un medicamento; la interfaz le pone etiqueta e icono propios (`tipoProducto`). Los principios admiten `alias` (nombres comunes en español e inglés que entran en el buscador y el lector de listas como si fueran marcas, sin mostrarse como marcas), `presets` (dosis habituales cuando no hay presentación en el nomenclátor) y `sinonimos` (nombres botánicos para que `build_cima.py` y `remapear_plantas.py` asignen las presentaciones del nomenclátor). Señales propias: `dopaje` y `hepatotoxico`.

Principios "sintéticos" (`atc:<nombre>`): presentaciones del nomenclátor cuyo principio no está en la base, clasificadas por código ATC en una clase; heredan las reglas del grupo con una nota visible.

## 5. Pruebas y calidad

- `node scripts/test.mjs` — motor, lector, integridad de datos, idiomas (paridad de claves y uso en `app.js`), casos de validación, zona de intensidad, SPPB. Se ejecuta antes de cada commit.
- `node scripts/ui_test.mjs` — flujo completo en Chromium (Playwright) contra un servidor local: medicación, pegar/leer, informe, Mi plan, conciliación, cribado, SPPB, zona, modo profesional, persistencia, idiomas, accesibilidad básica, sin errores de consola.
- `node scripts/axe_test.mjs [prefijo]` — axe-core (WCAG 2.1 A y AA) en 207 escenarios: claro, oscuro y alto contraste, móvil y escritorio, paciente y profesional, cada ventana y las páginas estáticas; servidor propio y 4 escenarios a la vez. Lighthouse (`docs/lighthouse-*.md`).
- `node scripts/artifact_test.mjs` — prueba de humo de `dist/artifact.html` (el artefacto de claude.ai): arranca, sin errores de JavaScript y con el lector de listas, la sesión guiada y el pastillero respondiendo dentro del empaquetado. Servidor propio.
- `node scripts/visual_test.mjs [--base <commit>] [--solo <texto>] [--estricto]` — capturas de 70 pantallas de esta versión y de otra (HEAD por defecto), con fecha, azar y animaciones fijos, comparadas píxel a píxel; informe en `.visual/index.html` (fuera del repositorio). Antes de cada foto espera a que la pantalla esté quieta (red en reposo, nada desplazándose, imágenes descodificadas): una versión comparada consigo misma (`--base HEAD` sin cambios en `app/`) tiene que dar 70 de 70 iguales; si no, la prueba ha perdido firmeza y hay que mirarla antes de fiarse de ella.
- `node scripts/nuevas_test.mjs [--solo <texto>]` — la «tercera tanda»: sensores, cámara y Bluetooth simulados, 3D, diseño y primera visita (261 comprobaciones).
- `scripts/servidor.mjs` — el servidor de todas las pruebas con navegador: dentro del propio proceso, en un puerto libre que da el sistema y listo al momento. Hasta la v1.15.2 cada prueba arrancaba `python3 -m http.server` en un puerto fijo y esperaba 0,8 s a ojo; dos pruebas a la vez podían pisarse el puerto o apagarse el servidor la una a la otra.
- `node scripts/pruebas.mjs [--a-la-vez <n>]` — todas las anteriores y los 3000 pacientes inventados, de tantas en tantas como núcleos tenga la máquina y las largas primero (unos 12 min con 2 núcleos); salidas en `.pruebas/`. Lo que falle se repite una vez a solas y, si pasa, se avisa: es una prueba poco firme que hay que arreglar, no un visto bueno. `ui_test.mjs` corre además en paralelo sus bloques independientes (escritorio e inglés; sin conexión). Las pruebas con navegador desplazan la fecha al lunes si es domingo (descanso del plan tipo).
- GitHub Actions (`.github/workflows/tests.yml`): base coherente, `test.mjs`, `ui_test.mjs`, `nuevas_test.mjs` (desde la v1.15.3), `artifact_test.mjs` y `axe_test.mjs` en cada cambio.
- `acerca.html` ejecuta los casos de validación en el navegador del usuario, de modo que cualquiera puede comprobar que la base publicada supera sus propias viñetas.

## 6. Persistencia y privacidad

Claves de `localStorage`: `medex.estado`, `medex.perfiles`, `medex.diario`, `medex.prescriptor`, `medex.recientes`, `medex.variantes`, `medex.tema`, `medex.letra`, `medex.guia`, `medex.visto`, `medex.util`, `medex.sinresultado`, `medex.ultimoerror`. Nada se envía a ningún servidor; el formulario de sugerencias recibe solo la lista de principios/dosis y la versión (sin edad ni situaciones), y lo abre el usuario. La exportación de casos lleva una huella SHA-256 para detectar alteraciones; no incluye identificadores.

## 7. Versionado y despliegue

`app/js/version.js` (semver con sufijo de fase) + `CHANGELOG.md` + etiqueta git `vX.Y.Z-fase`. La base lleva su propia versión (fecha de regeneración, `kb.version`). `scripts/bump_version.py` actualiza los `?v=`, los `modulepreload`, los `import()` dinámicos (pdf.js, i18n/xx.js), la precarga del idioma del script en línea y su huella sha256 en la CSP; `sw.js` cambia su nombre de caché con cada versión. `test.mjs` vigila el presupuesto de peso, que la precarga esté completa y que el sello y la huella CSP coincidan. Despliegue: push a `main` → GitHub Pages sirve `app/`.
