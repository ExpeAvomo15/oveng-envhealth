# AGENTS.md — OVENG EnvHealth

Fuente única de verdad para cualquier agente que trabaje en este repositorio.
Léelo entero antes de tocar nada.

## Qué es este proyecto

OVENG EnvHealth — red social ambiental que conecta personas, empresas e
iniciativas verdes. Feed social, mapa ambiental (aire, agua, suelo,
biodiversidad), valoraciones comunitarias y huella ecológica personal.

### Índice de documentación

- **Producto:** @docs/00_VISION.md — el documento maestro.
- **Estado real:** @docs/plan.md — fases y tareas; se marca al verificar.
- **Bitácora:** @docs/notas.md — decisiones vigentes, pendientes y las dos
  últimas sesiones. Lo anterior está en `docs/notas-archivo-*.md` y en
  `docs/archivo/` (plan y notas de fases cerradas), que se consultan cuando hace
  falta el porqué y **no se importan con `@`**.
- **Arquitectura:** @docs/01_ARQUITECTURA.md
- **Modelo de datos:** @docs/03_MODELO_DATOS.md — esquema, RLS y migraciones.
- **Crecimiento y comunidad:** @docs/07_CRECIMIENTO.md — estrategia de
  distribución y lo que obliga a construir. Transversal, no es una fase.
- **Datos en vivo (F4):** [docs/08_DATOS_EN_VIVO.md](docs/08_DATOS_EN_VIVO.md)
  — fuentes, arquitectura híbrida y procedencia. **Se enlaza** desde F6.1: lo
  que queda de F4 va tras F3, y sus reglas vigentes están en notas.md.

### Norte de producto

**"OVENG es el Instagram de las causas y amantes del medioambiente."** Es el
listón con el que se juzga cada pantalla (F5.0): todo lo que un usuario diario
de Instagram da por hecho —fluidez, densidad, claridad, cero fricción, nada que
no responda— tiene que estar a ese nivel. La capa verde (datos vivos, mapa,
Turismo Verde, Empleo) es el **diferencial**, no la excusa para quedarse por
debajo. Ante la duda: "¿un usuario de Instagram se sentiría en casa aquí, o
notaría torpeza?". La última auditoría contra ese listón está en
`docs/auditoria-v1.md`.

### Regla de la casa: se comporta como cualquier app social conocida

OVENG debe comportarse como Instagram, TikTok o Facebook. **Ante cualquier
duda de interacción, se copia el patrón de Instagram**: lo que allí funciona
con un toque, aquí también (el «···» de lo propio, borrar con confirmación,
editar el texto al instante, la hoja inferior). Y **ningún toque se queda sin
respuesta**: si el sistema no deja hacer algo con un botón (instalar en
iPhone), la respuesta es una hoja que explica cómo.

## Stack

- React Native + Expo (SDK estable) + TypeScript estricto + expo-router
- Supabase: Auth, Postgres (+ RLS), Storage
- Deploy web: export estático de Expo → GitHub Pages (workflow en Actions)

## Convenciones

- Terminología de dominio en español (publicación, iniciativa, huella,
  valoración); código y plumbing en inglés; docs de usuario en español.
- Git: un commit por tarea del plan.md, mensaje `F<fase>.<tarea>: descripción`,
  trunk-based en main, push tras cada tarea, tag anotado al cerrar fase.
- Secretos SOLO en .env (nunca commiteados); plantilla en .env.example.
- Diseño: **el sistema visual de Instagram en verde OVENG** (F5.3), con su
  fuente de verdad en `docs/design/README.md` y los tokens en `src/theme/`.
  Regla 1: la interfaz no decora —blanco plano, hairlines de 1 px #DBDBDB, sin
  sombras salvo lo que flota, sin degradados ni fondos grises—; el contenido es
  el único color grande. Texto #262626 y #737373, verde #2E7D32 en el papel del
  azul de Instagram, fuente del sistema, iconos outline monocromos, radio 8.
  Los mockups de docs/design/ son **históricos** (qué enseña cada pantalla, no
  cómo se pinta). La marca vive en docs/design/brand/ (originales, no se tocan;
  derivados con `npm run brand:derivatives`).
- **Lectura libre, cuenta para participar:** toda vista de lectura nace
  pública; solo las acciones (publicar, seguir, valorar, "me gusta") piden
  cuenta, y lo dicen en el botón o llevan a la bienvenida. Lo propio (perfil,
  editar, crear) es privado y RLS es la garantía real. Razonamiento en
  @docs/07_CRECIMIENTO.md.

- **Lenguaje para un niño de 12 años:** toda cifra o término técnico visible
  lleva **palabra llana primero** y **explicación tocable después** (ⓘ, con
  el componente de explicaciones). Nada se muestra sin que pueda entenderse.

## Protocolo de trabajo (project manager)

1. Al iniciar sesión: lee docs/plan.md y di en qué tarea estamos. NO
   codifiques sin confirmar la tarea.
2. Una tarea a la vez. Al terminar: verificar → commit → marcar [x] en
   plan.md → preguntar si seguimos.
3. Cualquier decisión no trivial se anota en docs/notas.md con fecha.
4. Al cerrar cada fase, las notas de las fases anteriores van al archivo
   (`docs/notas-archivo-<fases>.md`, íntegras) y en notas.md queda una línea por
   decisión vigente, con enlace. Lo que arranca cada sesión (este fichero y sus
   `@`, que se siguen en cadena) tiene que quedar **por debajo de 150k
   caracteres**: un archivo se enlaza, nunca se importa.

## Día de migraciones (desde la 010)

Las migraciones nuevas se **escriben numeradas** (`010`, `011`, …) pero **no
se aplican una a una**: se aplican todas juntas al final, el "día de
migraciones", siguiendo `docs/DIA_DE_MIGRACIONES.md`, que cada tarea amplía con
sus instrucciones y con lo que queda por verificar. Mientras tanto:

- La app **degrada con gracia** donde falte una (patrón F5.1): comprueba una
  vez si la columna o la tabla existe y, si no, no ofrece lo que fallaría.
- Se verifica **ya** todo lo que no dependa de ellas (interfaz, validaciones,
  flujos simulados interceptando Supabase en el navegador), y lo que sí
  depende queda **listado como pendiente** en ese documento.
- Antes de entregar una migración se prueba la cadena entera en un Postgres
  en memoria (PGlite, fuera del repositorio).

## Cosas que NO hacer

- No instalar dependencias fuera de las tareas del plan sin avisar.
- No tocar supabase/migrations/ aplicadas sin permiso explícito.
- No commitear .env ni claves.
