# Plan vivo — OVENG EnvHealth

Plan por fases y tareas del MVP demo. Este documento es el estado real del
proyecto: se marca `[x]` en cuanto una tarea queda verificada y commiteada.
Una tarea a la vez; al cerrar cada fase, tag anotado.

Convención de commit: `F<fase>.<tarea>: descripción`.

---

## F0–F2 — Fundación, core social y demo ambiental (cerradas)

El detalle de cada tarea, con sus verificaciones y lo que quedó fuera, está
**íntegro en el [archivo del plan](plan-archivo-f0-f2.md)** (se enlaza, no se
importa).

- [x] **F0** — estructura y docs (F0.1), app Expo y design system (F0.2,
      reconciliado con los mockups en F0.2c), esquema de Supabase y cliente
      (F0.3). Tag `f0-completa`.
- [x] **F1** — auth (F1.1), las cinco pestañas (F1.2), deploy en GitHub
      Pages (F1.2b), perfiles y seguir (F1.3), crear publicaciones (F1.4),
      feed con cursor y "me gusta" (F1.5) y cierre del MVP (F1.6). Cerrada el
      18 de septiembre de 2026, tag `v0.1-mvp`.
- [x] **F2** — entidades y seed curado (F2.1), Buscar y seguir entidades
      (F2.2), mapa ambiental con MapLibre y rutas públicas (F2.3), perfil
      ambiental y valoraciones (F2.4), datos de zona en el feed (F2.5) y cierre
      de la demo con el feed público (F2.6). Cerrada el 27 de septiembre de
      2026, tags `v0.2-demo-ambiental` y `v0.2.1-demo-completa`.

## F3 — Comunidad y lanzamiento (post-demo)

Conseguir que haya gente dentro. La estrategia, con su razonamiento y sus
anti-patrones, está en **@docs/07_CRECIMIENTO.md**; aquí solo van las tareas.

**Desbloqueada:** F2 está cerrada, así que ya hay producto que enseñar. Era la
condición — sin mapa, las conversaciones de validación no miden nada.

**Estado: en curso, en paralelo con F4.1.** F3 no es código y la lleva el autor;
F4.1 se adelantó para que las conversaciones enseñen el aire real de ahora
mismo y no un dato de ejemplo.

- [ ] **F3.1 conversaciones de validación** — 20-30 con la comunidad primaria,
      antes de cualquier lanzamiento.
- [ ] **F3.2 lanzamiento concentrado** — con la comunidad *beachhead*.
- [ ] **F3.3 motor de contenido y tarjetas compartibles**. Las tarjetas se
      construyen en **F4.10**; aquí va el ritmo de publicación que las usa.

El orden no es negociable: F3.1 sirve para confirmar o tumbar la tesis de
producto mientras cambiarla es barato, y adelantar F3.2 la convierte en una
justificación de lo ya lanzado.

## F4 — Datos en vivo (F4.1–F4.7 hechas)

Dato ambiental vivo de cualquier punto del mundo **con su procedencia a la
vista**. Estrategia en [08_DATOS_EN_VIVO.md](08_DATOS_EN_VIVO.md) (se enlaza).
El detalle de cada tarea hecha, con sus verificaciones, está **íntegro en el
[archivo de F4 y F5](archivo/plan-archivo-f4-f5.md)**.

- [x] **F4.1–F4.3** — aire (CAMS), suelo y biodiversidad (GBIF) en vivo con su
      procedencia; búsqueda mundial y «Mi ubicación»; lenguaje para 12 años
      (ⓘ); recuperar contraseña con `/restablecer`.
- [x] **F4.4–F4.5** — páginas administradas por personas, Empleo, Turismo
      Verde por distancia. Migraciones `005`–`007`.
- [x] **F4.6–F4.7** — chat 1 a 1 con solicitud y bloqueo (`008`); comentarios,
      compartir por enlace y por mensaje, y la campana (`009`).
- [ ] **F4.8 procedencia completa + OpenAQ** — lecturas con fuente, método,
      origen e instante (migración); OpenAQ pide clave: va con F4.9.
- [ ] **F4.9 cron en Railway** — lecturas horarias en Supabase: histórico, la
      clave de OpenAQ fuera del cliente. Desbloquea la gráfica de evolución.
- [ ] **F4.10 compartir con marca** — las tarjetas, hechas en F5.5; quedan la
      de una medición y las OG por ruta, que piden servidor
      ([07_CRECIMIENTO.md](07_CRECIMIENTO.md)).

## F5 — Camino a v1 (cerrada, tag `v1.0`)

Pulir lo que había contra el listón del norte de producto antes de enseñarlo.
Detalle íntegro en el [archivo de F4 y F5](archivo/plan-archivo-f4-f5.md).

- [x] **F5.0** auditoría senior pre-v1 (`docs/auditoria-v1.md`) y correcciones.
- [x] **F5.1–F5.2** perfil a lo Instagram; iniciativas de la comunidad como
      eventos (día, hora, lugar, sin dinero), con «Unirme» y recordatorios.
      Migraciones `010`–`015` (día de migraciones, 2026-11-15).
- [x] **F5.3** sistema visual de Instagram en verde (`docs/design/README.md`).
- [x] **F5.4** iniciativas autocontenidas, anuncio en el feed, perfil con
      «Organiza»/«Participa». Migración `016`.
- [x] **F5.5** tarjetas de compartir con marca (historia y cuadrada).
- [x] **F5.6** cierre de v1: correo de recuperación y veredicto. **Tag `v1.0`.**
- [x] **F5.7** elegir foto con un toque (Safari) y compositor a lo Instagram.

## F6 — PWA instalable y camino a nativas

Diagnóstico, estado comprobado y plan completo en
**[F6_PLAN.md](F6_PLAN.md)** (se enlaza, no se importa). Cada fase se aprueba
antes de empezar; tiendas para el público, fuera de F6 y detrás del backlog
obligatorio.

- [x] **F6.0 auditoría de estado y plan PWA + nativas** — sin código;
      Supabase pausado y restaurado, rojos clasificados. [F6_PLAN.md](F6_PLAN.md).
- [x] **F6.1 puesta a punto antes de Android** — arranque de sesión bajo
      100.000 caracteres (F4–F5 a `docs/archivo/`, `08` enlazado, lo operativo
      aparte); latido diario con **escritura** (`017`) e issue si falla;
      `f14`, `f46` y `f52` esperan a la condición; error de correo en español;
      SDK 57 al día. Recuperar contraseña en el iPhone instalado, comprobado
      por el autor. Detalle en notas.md.
- [x] **F6.2 PWA instalable completa** (F6.2–F6.4 del plan, y `f43`) —
      manifest e iconos de la tortuga (maskable), service worker con «Hay una
      versión nueva · Actualizar», «Sin conexión», invitación a instalar, la
      app instalada de iPhone explicada, y el token fuera de la URL por el
      router. `verify:f62`; batería 23/24 (`f14`). Detalle en notas.md.
- [x] **F6.2b la invitación a instalar siempre hace algo** — toda la fila es
      un botón: diálogo de Chrome si lo hay; si no, hoja con el menú ⋮; dentro
      de otra app, «Abrir en Chrome»; iPhone en Safari, hoja con Compartir →
      Añadir; en Chrome o dentro de otra app, «Abre este enlace en Safari».
      `verify:f62` con cada navegador. Detalle en notas.md.
- [x] **F6.2c la invitación sale a quien no la tiene instalada** — no salía
      en los móviles del autor: F6.2 la escondía 14 días al tocar «Instalar»
      (aceptado o no) o la ×. Clave nueva, la × la esconde 7 días, y entrada
      fija «Instalar OVENG en tu móvil» en Perfil y en su menú ☰.
      `verify:f62` con la clave vieja y con sesión. Detalle en notas.md.
- [x] **F6.3 editar y eliminar lo propio** — «···» de Instagram en las
      publicaciones propias (Editar el texto, Eliminar con confirmación) y en
      las iniciativas propias (Editar, Cancelar con aviso a quien se unió).
      Migración `018`, aplicada con la `017` el 2026-12-08. `verify:f63` en
      verde; batería 26/26. Detalle en notas.md.
- [x] **F6.4 producción sin datos inventados** — con OK del autor y copia
      previa, fuera 10 entidades, 8 ofertas, 4 publicaciones y 2 cuentas de
      prueba; quedan 3 personas y los 18 lugares. Seeds solo de lugares; las
      pruebas crean sus datos (`prueba-…`). `verify:f64`; batería 24/25
      (`f46`, F6.1). Detalle en notas.md.
- [ ] **F6.5** SDK 58.
- [ ] **F6.6** primer APK interno (EAS, `com.avomo.oveng`).
- [ ] **F6.7** paridad nativa: ubicación y compartir.
- [ ] **F6.8** mapa nativo.
- [ ] **F6.9** TestFlight.

## Backlog post-demo

Todo lo que se dejó fuera **a propósito**, agrupado y sin repetir. Nada de esto
es un olvido: cada línea dice por qué está aquí y no en el producto.

### Antes de abrir a desconocidos: OBLIGATORIO (F5.6)

- **Revisión al reclamar una página**: hoy es instantáneo y permite publicar
  ofertas con el nombre de una empresa. `pending` en la política de INSERT de
  `entity_admins` (migración) y una forma de aprobar.
- **Dominio propio, verificado en Resend, antes de F3 o de Google Play.** Resend y
  la plantilla `token_hash` (ES/EN) están puestos, pero el remitente provisional
  `onboarding@resend.dev` **solo entrega al dueño de la cuenta**: recuperar la
  contraseña falla para cualquier otra persona (Supabase, 500). Comprobado.
- **Base de pruebas separada** de la de producción: las verificaciones corren
  contra la base que ve la gente.

- **Política de privacidad y condiciones**, enlazadas en el registro: qué se
  guarda (correo, zona, mensajes, fotos), dónde (Supabase, Resend, Open-Meteo y
  GBIF con la coordenada redondeada) y cómo se borra. RGPD: hay gente en la UE.
- **«Eliminar mi cuenta»** en Editar perfil. La base ya borra en cascada; falta
  el camino sin `service_role` (una función `security definer` que borre a
  quien llama, o una Edge Function).

### Mensajes: OBLIGATORIO antes de abrir al público general (post-F3)

**No es opcional.** F4.6 se puede enseñar a la comunidad *beachhead* —gente que
se conoce y a la que el autor conoce—; no se puede abrir a desconocidos sin esto:

- **Denunciar un mensaje** (y a quien lo envía), con el mensaje denunciado
  guardado tal cual aunque se borre después.
- **Moderación:** alguien que revise las denuncias, y la capacidad de suspender
  una cuenta. Hoy nadie puede leer una conversación ajena —RLS lo impide, y es
  lo que se quiere—, así que la denuncia es la **única** forma de que un abuso
  llegue a ojos de alguien.
- **Límite de solicitudes** por cuenta y día, contra el envío masivo.

- **Reportar páginas** (F5.1; con F5.2, también iniciativas-evento): con iniciativas creadas por cualquiera, una
  página falsa o abusiva tiene que poder denunciarse y retirarse.

Fuera de esta lista, y sin prisa: imágenes y grupos.

- **Publicar solo una foto, sin texto** (F5.7), como en Instagram: hoy
  `posts.content` exige al menos un carácter y la app lo dice al elegir la
  foto. Una migración (`017`) que lo permita si hay `image_url`.
- **Recordatorios por email y push** (F5.2): la base ya tiene
  `sync_all_reminders()` para pg_cron; falta el SMTP (Resend con dominio) y la
  PWA con service worker. Hoy los avisos van solo a la campana.
- **F-i18n: la app en ES/FR/EN** según el idioma del móvil, con los correos en el
  idioma de cada persona (hoy, plantilla ES/EN). A decidir con datos de F3.
- **Iniciativas que se repiten** ("todos los sábados") y **lista de asistentes
  exportable** para quien organiza (F5.2). Post-F3.
- **Compartir, fase 2** (F5.5, decidir post-F3): **vídeo** y **marca de agua
  de salida** a lo TikTok sobre lo que se descarga. El Storage gratuito
  (~1 GB en total) no da para vídeo hoy.
- **OG por iniciativa y por publicación** (F5.5): título, foto y fecha de cada
  una en la vista previa del enlace. Pide algo que responda en el servidor
  —HTML pre-renderizado o una función en el borde—; va con el cron (F4.9) y
  F4.10. Hoy las OG son genéricas, con el logo.
- **Tarjetas en nativo** (F5.5): se dibujan con el canvas del navegador; en
  iOS y Android haría falta `react-native-view-shot` o Skia. Y la **tarjeta
  de una medición** de aire ("Calidad del aire en Malabo hoy: Buena").
- **Notificaciones push de verdad** (post-F3): el service worker y la PWA
  instalable ya existen (F6.2); faltan VAPID, la tabla de suscripciones
  (migración), quien las envíe desde la campana (Edge Function) y, en iOS,
  16.4+ con la app instalada. Un solo emisor para web y nativo. Diseño en
  [F6_PLAN.md](F6_PLAN.md) §2.4. Hipótesis a contrastar en F3: ¿la gente
  vuelve sin que la empujen? Si vuelve, la campana basta.

- **Mensajes de audio en el chat** (grabación con permisos del navegador,
  subida a Storage con RLS privada de los dos participantes, reproductor en la
  burbuja). Hipótesis a contrastar en F3, y bloqueada además por denunciar
  mensajes y moderación: un audio no se puede revisar de un vistazo. Anotada
  en F4.6b, sin construir.

### Datos ambientales

- **Capas sobre el territorio.** El mapa enseña entidades, no superficies de
  aire, agua o suelo. La **fuente** ya está decidida en F4 (Open-Meteo y
  OpenAQ); lo que queda abierto es pintarla como superficie, porque una rejilla
  de decenas de kilómetros vista como mancha de color promete una precisión que
  no tiene. Probablemente PostGIS: `location` de `posts` es hoy texto libre.
- **Series temporales y la gráfica de "Evolución de la calidad ambiental"**
  (mockup 1). `entity_metrics` guarda un valor por métrica con su `updated_at`,
  no un histórico. Llega con el cron de **F4.9**, que acumula lecturas reales;
  dibujar cinco puntos inventados sería lo contrario de la trazabilidad que
  costó conseguir en F2.1.
- **Proveedor de teselas propio.** Las de openstreetmap.org son un servicio
  donado: su política pide atribución, prohíbe la descarga masiva y avisa de que
  un uso intenso se mueva a otro proveedor. Va sobrada para la demo y **no para
  un lanzamiento**. Con ello llega la estética de satélite de los mockups.
- **El worker de MapLibre no carga** (`Worker failed to load`). Con teselas
  raster no afecta —el mapa funciona—, pero hay que resolverlo antes de usar
  teselas vectoriales.
- **Huella ecológica y puntos OVENG de las personas.** F2.4 construyó el perfil
  ambiental de una **entidad**; las tarjetas del perfil propio siguen recibiendo
  sus valores por props. Necesita decidir de qué se calcula una huella y qué la
  mueve.

### Producto social

- **Publicaciones en el perfil.** El perfil (propio y ajeno) enseña el
  contador real pero la lista dice "Todavía no hay publicaciones": nunca se
  construyó. Con el perfil ajeno ya público y enlazable, el contrasentido se ve
  más; es lo primero del producto social.
- ~~**Comentarios en las publicaciones.**~~ **Hechos en F4.7.** Quedan, para
  después de F3: **respuestas anidadas** y **"me gusta" en comentarios**.
- **Reenviar una publicación a varias conversaciones a la vez** (hoy se envía
  una a una desde la hoja de compartir), y a alguien con quien aún no hablas.
  Post-F3, como las respuestas anidadas.
- **Buscar publicaciones por etiqueta.** Hoy tocar una etiqueta busca en el
  **directorio** de entidades y personas, no publicaciones con esa etiqueta:
  eso es consultar `posts`, que no está en la capa de datos de Buscar.
- ~~**Notificaciones.**~~ **La campana, hecha en F4.7.** Las push, arriba.
- **Fila de historias** en Inicio, que aparece en los dos mockups.
- **Modo oscuro** (F5.3 no lo construyó: no existía). Valores ya fijados en
  `docs/design/README.md`: negro #000, texto #F5F5F5, hairlines #262626, el
  mismo verde.
- **Los emoji de procedencia** (🛰️ 📡 📋) son el único emoji que queda en la
  interfaz tras F5.3: decidir si pasan a iconos outline (toca
  08_DATOS_EN_VIVO.md y las verificaciones que los miran).
- **Filtros avanzados en Buscar.** El icono está y avisa.
- **Verificación real de cuentas:** hoy `verified` lo puede cambiar su dueño.

### Páginas y empleo (post-F3)

Lo que F4.4 dejó a propósito para después de validar con la comunidad:

- **Verificación de administradores.** Hoy reclamar una página la da al
  instante. Hace falta comprobar que quien reclama trabaja allí (email
  corporativo, revisión manual) y poder **revocar**. `entity_admins` ya tiene
  `status` (`pending`, `approved`, `revoked`); falta el proceso y cambiar la
  política de INSERT para que nazca `pending`.
- **Roles diferenciados:** Super Admin (gestiona administradores) y Content
  Admin (publica). La columna `role` ya existe; las políticas solo admiten
  `admin`.
- ~~**Crear entidades nuevas desde la app.**~~ **Iniciativas, hechas en
  F5.1.** Empresas y lugares siguen curados.
- **Lista completa de participantes** para quien organiza (hoy, el número y
  las primeras caras), **borrar una iniciativa** desde la app (la `016` ya
  retira su anuncio cuando se borra) y **pasar su administración** a otra
  persona. Post-F3.
- **La web oficial de una entidad** (F5.4: el único enlace externo
  permitido). `entities.website` existe, pero ninguna pantalla la enseña y el
  seed solo trae direcciones de ejemplo (`*.example`): enseñarlas como web
  oficial sería inventar un dato. Va con las webs reales, al editar la ficha.
- **Publicar como entidad.** Las publicaciones son siempre de una persona; una
  página no publica en el feed con su nombre.
- **Editar la ficha** (descripción, web, imagen) para quien administra.
- **Proponer lugares de verdad.** Hoy "Proponer un rincón verde" abre el
  compositor con #TurismoVerde; falta el formulario de propuesta, la cola de
  revisión y el alta en el directorio.
- **Rellenar zonas con OpenStreetMap: descartado por ahora.** Sería fácil y
  llenaría el mapa, pero curación es marca: un lugar de OVENG es uno que
  alguien ha elegido y revisado. Si algún día se usa, como sugerencia para
  proponer, nunca como lugar publicado.

### Plataforma

- **Mapa en nativo.** MapLibre GL JS es de navegador. En iOS y Android hay un
  marcador de posición; hace falta `@maplibre/maplibre-react-native` o
  `react-native-maps`.
- ~~**Geolocalización.**~~ **Hecha en F4.2** en web: "Mi ubicación" en el mapa
  y en el feed, solo con permiso. Queda la distancia en las tarjetas del mapa y
  el nativo, que necesita `expo-location`.
- **Búsqueda sin acentos.** `ilike` resuelve las mayúsculas y no los acentos:
  "malaga" y "alen" devuelven **cero** resultados contra el seed actual. En una
  app en español es lo primero que arreglaría de Buscar, y pide la extensión
  `unaccent` o una columna normalizada — es decir, una migración. Medido en el
  [archivo de notas, F2.2](notas-archivo-f0-f2.md#2026-09-27--f22-el-directorio-de-buscar-y-seguir-entidades).
