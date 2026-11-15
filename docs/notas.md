# Bitácora de decisiones y aprendizajes

Cada decisión no trivial se anota aquí con fecha (formato `YYYY-MM-DD`), qué se
decidió y por qué. Lo más reciente arriba.

Se carga en cada sesión: solo guarda decisiones vigentes, pendientes y las dos
últimas sesiones. Lo anterior va al archivo al cerrar cada fase; el de F0–F2 es
[notas-archivo-f0-f2.md](notas-archivo-f0-f2.md); lo posterior, en
[notas-archivo-post-demo.md](notas-archivo-post-demo.md). Se enlazan y **nunca
se importan con `@`**.

---

## Decisiones vigentes

El porqué de cada una, enlazado.

### Modelo de datos

- `profiles` son **personas**; empresas e iniciativas son `entities`. Sin `account_type`. [F1.3]
- `posts` no lleva `category`: la clasifican sus hashtags, que conservan las tildes. Las categorías son de entidades y mapa. [F1.4]
- `entities` y `entity_metrics` son **contenido curado**: sin políticas de escritura, las escribe el seed con `service_role`. [F2.1]
- Las métricas solo las llevan los **lugares**; empresas e iniciativas se juzgan por su valoración. [F2.1]
- **Ningún dato sin fuente**: lo que no sale de un mockup o una medición no se siembra, y `verify:f21` compara el conjunto exacto. [diag-0927]
- `aire` (AQI, baja al mejorar) e `indice_aire` (/10, sube) son métricas distintas; la unidad se enseña siempre. [diag-0927] [F2.4]
- Las valoraciones no se siembran: sin valorar se dice "Nuevo", nunca 0,0. Valorar es `upsert` y sustituye. [F2.2] [F2.4]
- Seguir entidades va en `entity_follows`, no en `follows`. [F2.2]
- Seis categorías (unión de los mockups) con color fijo; una guarda de tipos rompe la compilación si base y theme divergen. [F2.1]
- Migraciones a mano en el SQL Editor, `begin…commit`, no re-ejecutables. Una preferencia de vista no justifica una migración. [F0.3] [F2.5]
- Feed: `select` anidado y cursor por `created_at`; sin lector no se pide `my_like`. [F1.5] [F2.6]
- El id de quien mira sale de **la sesión**, no del perfil: si no, cada pantalla se carga dos veces. [F5.0]
- Notificaciones: las crean **triggers** (sin INSERT desde la app, `notify()` sin EXECUTE para `anon`/`authenticated`); solo las lee su destinatario; los chats no van a la campana. [F4.7]
- Comentarios: lectura libre; borra su autor **o el de la publicación**; nadie edita. El número es un agregado, como los "me gusta", no una columna. [F4.7]
- Mensajes: lo **único privado**. RLS dice quién y `grant update (columna)` dice qué; Realtime aplica la misma RLS. Solicitud antes de conversar; denunciar y moderar, obligatorios antes de abrir al público. [F4.6]
- "Tu zona" es **elegida**, no detectada, y una zona es un recuadro de coordenadas, no un país. [F2.5]
- `verified` solo desde el servidor y topes en los textos de `profiles`: migración `010`, **pendiente de aplicar**. [F5.0]
- Iniciativas de la comunidad: solo tipo iniciativa, en nombre propio, tres al día, administradora automática, no se reclaman: `011`, **pendiente de aplicar**. [F5.1]
- Una iniciativa es un **evento**: fecha futura obligatoria, sin dinero ni enlaces, se une la gente, avisos en la campana el día antes; la zona de cada persona es una localidad a dos decimales, privada. `012`–`015`, pendientes. [F5.2]
- **Día de migraciones**: desde la `010` se escriben y se aplican juntas; lista en `docs/DIA_DE_MIGRACIONES.md`. [F5.2]

### Interfaz

- **Sistema visual de Instagram en verde** (`docs/design/README.md`): la interfaz no decora —blanco, hairlines #DBDBDB, sin sombras salvo lo que flota, sin degradados—; fuente del sistema; iconos outline monocromos; radio 8. Los mockups pasan a históricos. [F5.3]
- Tokens semánticos y solo modo claro. Gris secundario **#737373**, no #8E8E8E (3,3:1 no pasa AA); #8E8E8E solo para iconos. [F0.2] [F5.3]
- Barra inferior **sin etiquetas** (sustituye F0.2c); el nombre accesible de cada pestaña es la garantía. [F5.3]
- Todo control que no hace nada **avisa**: nada pulsable sin respuesta. [F1.6] [F2.6]
- Una publicación se comparte por **`/publicacion/[id]`** (pública, en frío por el `404.html`) o **por mensaje** como mini-tarjeta. OG tags solo genéricas mientras no haya servidor. [F4.7]
- El dato ambiental va **entre** publicaciones (tras la tercera), no encabezando el feed. [F2.5]
- **Norte: "el Instagram de las causas y amantes del medioambiente"** (AGENTS.md); última auditoría en `docs/auditoria-v1.md`. [F5.0]
- Mapa: chips bajo el buscador, pines que se tapan **se separan**, encuadre por límites del país, tarjeta plegable y atribución propia. [F5.0]
- Ningún botón repite el nombre del central de la barra ("Crear publicación"). [F5.0]
- Lo secundario es el botón gris (`secondary` = `tonal`); el verde, la acción principal; el chip activo, negro. [F4.6b] [F5.3]

### Rutas y despliegue

- **Toda vista de lectura nace pública**; solo las acciones piden cuenta (AGENTS.md, @docs/07_CRECIMIENTO.md).
- Las rutas públicas viven fuera de `(tabs)` y se declaran **al final**; entrar y salir de sesión dicen a dónde van. [F2.3] [F2.6]
- El mapa se monta y desmonta con el foco. [F2.3]
- Con React Compiler, **un valor que fuerza un recálculo va como argumento**, nunca como `void x` en un `useMemo`: lo descarta.
- `experiments.baseUrl` está atado al nombre del repo; `404.html` y `+html.tsx` van a juego. Credenciales como *Variables*. [F1.2b]
- Export siempre con `--clear` y comprobando la URL de Supabase dentro del bundle. [verif-f11]
- El export estático no pinta contenido (guard de sesión): aceptado mientras el SEO no importe. [F1.2b]
- Teselas OSM y worker de MapLibre sin vendorizar: válidos para la demo, no para un lanzamiento. [F2.3]

### Verificación y entorno

- Se comprueba **por rol y nombre accesible**, no por texto. [diag-0927]
- Una comprobación **no supone el estado de la base**; lo que crea, lo crea tarde y lo limpia aunque falle. [F2.6]
- Al cambiar una pantalla se pasan también las verificaciones que la atraviesan. [F2.3]
- Cada script limpia solo su subdirectorio de capturas; lo manual va en `docs/verificacion/produccion/`. [diag-0927]
- `service_role` solo en el shell; la limpieza borra solo `@ovengtest.dev`, fijo en el código. [F1.6]
- Cada verificación **termina** borrando sus cuentas de prueba y **empieza** borrando las que queden (red de seguridad), si la clave está exportada en el shell; sin ella avisa y sigue. `verify:all` falla si queda residuo. Nunca dos baterías a la vez. [cierre-1017]
- **Latido anti-pausa**: `keepalive.yml` lee una entidad cada dos días; el plan gratuito de Supabase pausa a los ~7 días sin actividad. [cierre-1017]
- Supabase: URL base sin `/rest/v1`; "Confirm email" desactivado (reactivarlo exige SMTP propio); rechaza `@example.com`. [verif-f11]
- **Un proyecto de Supabase nuevo no hereda la config de Auth**: se repasa la checklist de @docs/01_ARQUITECTURA.md (Confirm email OFF, Site URL, Redirect URLs). [incidente-1108, archivo]
- Chromium usa librerías de `~/.local/chromium-deps`; un `git push` con `HTTP 408` se arregla con `http.postBuffer` y HTTP/1.1. [verif-f11] [F2.4]

- Chromium sin interfaz necesita Noto Color Emoji en `~/.local/share/fonts` para pintar 🛰️ y 📋.

### Datos en vivo

- **Procedencia siempre visible**: 🛰️ estimación, 📡 estación, 📋 curado. Nunca un dato sin su origen. @docs/08_DATOS_EN_VIVO.md
- Aire en **AQI europeo**, seis tramos oficiales; el curado de los mockups es otra escala y no se mezcla.
- **Ubicación solo con permiso, pedido por un gesto**; vive en memoria, nunca en base ni dispositivo, y sale a dos decimales.
- Una API externa caída **no rompe** nada: se cae al dato curado con su etiqueta. Claves de API, nunca en el bundle (F4.9).

- La leyenda del mapa **elige una capa** y la tarjeta enseña su dato; energía y residuos solo cuentan entidades.
- **Lenguaje para 12 años** (AGENTS.md): palabra primero, cifra después, ⓘ al lado y nunca dentro de otro pulsable.
- **Criterio de fuentes**: en vivo solo lo mundial, público y sin clave; lo demás, curado y etiquetado, o nada.
- Contraseña: enlace PKCE a `/restablecer`, válido solo en el navegador que lo pidió; el correo integrado de Supabase solo llega al equipo.

- **Personas y páginas:** solo hay cuentas de personas; las entidades son páginas que administran (claim al instante por ahora).
- En la interfaz, `lugar` se llama **Turismo Verde**; el chip de Buscar es **Empleo**, no Empresas.
- Contenido de ejemplo sin autor (`created_by` nulo) se **marca como ejemplo** y no se puede editar desde la app.

### Producto

- La tesis de @docs/07_CRECIMIENTO.md (mapa y directorio primero) **contradice** a la visión; manda la visión hasta F3.1. [crecimiento]

---

## Pendientes post-demo

La lista mantenida es el **backlog de @docs/plan.md**. Fuera de ella, sueltos:

- Consola: React #418 (hidratación, esperado por el guard) y un 404 de recurso sin identificar. [F1.2b]
- Las capturas de pantalla completa pesan ~275 KB cada una en el historial. [F2.4]
- Contraseña entre dispositivos: plantilla de email con `token_hash` + `verifyOtp`. Y el SMTP propio pide un dominio.
- El clima (temperatura, lluvia) está a una llamada de Open-Meteo, sin clave, y no se enseña en ningún sitio.
- Marca: falta el **SVG vectorial** (hoy son PNG), los PNG no van cuantizados y
  el icono y el splash nativos siguen siendo los de Expo.

---

## 2026-11-15 — F5.3: el sistema visual de Instagram, en verde OVENG

Encargo del autor: calcar el acabado de Instagram —blanco plano, hairlines,
tipografía del sistema, iconos outline— con el verde OVENG en el papel del
azul. **Solo presentación**: ni lógica, ni rutas, ni RLS, ni migraciones. La
fuente de verdad visual es ahora `docs/design/README.md`; los mockups pasan a
históricos.

### Decisiones

- **Gris secundario #737373, no #8E8E8E.** El encargo pedía #8E8E8E para
  tiempos y metadatos, y da 3,3:1 sobre blanco: no pasa AA, que F5.0 dejó
  cumplido. #737373 (4,7:1) es además el que usa hoy Instagram. #8E8E8E queda
  para iconos, donde basta 3:1. El verde pasa en los dos sentidos (5,1:1); el
  verde sobre #EFEFEF se queda en 4,46:1, así que ahí el texto va en #262626.
- **Ionicons, no Lucide.** Ya estaba en el proyecto y tiene la pareja
  outline/relleno de cada icono: añadir un set nuevo era una dependencia sin
  ganancia.
- **Fuera Inter y `expo-linear-gradient`.** La fuente del sistema no se
  descarga; el único degradado de la interfaz (portada de ficha y destacado)
  desaparece. Las dos dependencias, desinstaladas.
- **Ojo con la pila de fuentes:** meter `'Noto Color Emoji'` en ella hacía que
  dígitos y espacios se pintaran con la fuente de emoji ("2 7 MIN"). Fuera:
  los emoji salen igual por la reserva del sistema.
- **Barra inferior sin etiquetas**, como pidió el autor: sustituye la decisión
  de F0.2c. Las pestañas conservan su nombre accesible, que es lo que miran
  las verificaciones.
- **El avatar sale de la cabecera de Inicio:** Instagram tiene ahí solo la
  campana y los mensajes; el perfil es la quinta pestaña.
- **Publicación con la anatomía de Instagram:** foto **cuadrada** (antes
  16:10), acciones sin números, "X Me gusta" debajo, pie "nombre texto" y el
  tiempo en 10 px. El bocadillo de "Enviar mensaje" sigue a la derecha de la
  cabecera en vez de un "···": el "···" sin menú sería un control mudo, y el
  bocadillo junto a cada autor es una función de F4.6 que se conserva.
- **La cabecera enseña el nombre, no el @usuario.** Instagram pone el usuario;
  aquí el nombre visible ayuda más en una comunidad que se conoce. El perfil sí
  lleva el usuario arriba, sin arroba.
- **Rejilla de tres columnas en el perfil.** Una publicación sin foto —que en
  Instagram no existe— se pinta como su texto sobre el gris suave, para que la
  rejilla no tenga huecos.
- **Emoji de procedencia (🛰️ 📡 📋), conservados a propósito.** El encargo
  quita los emoji como iconos de interfaz, y se quitaron (📍, 🌿, 🌱, ↗); pero
  estos son una regla de marca de 08_DATOS_EN_VIVO.md y los comprueban varias
  verificaciones. Cambiarlos es decisión del autor, no de una pasada visual.
- **Sin modo oscuro**: no existía, así que no se construye (backlog, con sus
  valores).

### Lo que no se pudo cerrar

- **Comparativa lado a lado con Instagram:** no se capturó Instagram. Sacar
  pantallas de Instagram exige una cuenta y automatizar su web, que sus
  condiciones prohíben. Las capturas de OVENG están en
  `docs/verificacion/f53/despues/`; la comparación con el móvil del autor
  queda como comprobación manual.
- Las capturas sin interfaz usan DejaVu Sans (es lo que hay en el entorno),
  más ancha que la fuente de un móvil: en un teléfono el texto ocupa menos.

## 2026-11-08 — F5.2: iniciativas como eventos concretos

Encargo del autor: una iniciativa es una **acción práctica con día, hora y
lugar**, no monetaria (00_VISION.md). Y una regla nueva de flujo: el **día de
migraciones** (AGENTS.md).

### Decisiones

- **Recordatorios: los genera la app al abrirse**, no pg_cron. La campana
  solo se ve con la app abierta, así que `sync_my_reminders()` al arrancar
  basta, funciona en el plan gratuito sin nada que programar y no depende de
  que el proyecto esté despierto. `sync_all_reminders()` queda lista para
  pg_cron, que hará falta con email o push. Que pg_cron esté en el plan
  gratuito se comprueba el día de migraciones.
- **Un recordatorio no tiene actor**: `actor_id` pasa a nullable solo para
  ellos (el `check` lo exige por tipo). Los tipos nuevos del enum se comparan
  como texto en el `check`: un valor recién añadido no se puede usar como enum
  en la misma transacción.
- **Mini-mapa estático, no MapLibre**: las teselas de OSM colocadas a mano,
  con el marcador en su píxel. Cero WebGL, cero gestos, no roba el scroll, y
  no descarga el trozo de 1,1 MB de MapLibre para enseñar un punto.
- **La zona, en su propia tabla**: `profiles` se lee entera sin cuenta (RLS
  filtra filas, no columnas). `profile_zones` es privada y la vista pública
  solo deja salir "Ciudad, País". Dos decimales impuestos por la base.
- **Fecha con los selectores del navegador** (`<input type="date">` y
  `"time"`): en el móvil abren el calendario del sistema, sin dependencias.
  En nativo, dos campos de texto (la app no se publica en nativo).
- **«Unirme» sustituye a «Quiero participar»** en las iniciativas con fecha;
  el chat queda como «Hablar con quien lo organiza». Las curadas (sin fecha)
  conservan el chat de F5.1.
- **El «+» abre la hoja solo si se pueden crear iniciativas**; si no, va
  directo al compositor como siempre. Las verificaciones lo abren con
  `scripts/lib/compose.mjs`, que vale para los dos casos.
- **Verificar sin base, simulando**: `verify:f52` intercepta en el navegador
  las tablas nuevas y comprueba interfaz y lógica; lo que solo la base puede
  decir está en `docs/DIA_DE_MIGRACIONES.md`.
