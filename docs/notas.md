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
- `verified` solo desde el servidor y topes en los textos de `profiles`: migración `010`. [F5.0]
- Iniciativas de la comunidad: solo tipo iniciativa, en nombre propio, tres al día, administradora automática, no se reclaman: `011`. [F5.1]
- Una iniciativa es un **evento**: fecha futura obligatoria, sin dinero ni enlaces, se une la gente, avisos en la campana el día antes; la zona de cada persona es una localidad a dos decimales, privada. `012`–`015`. [F5.2]
- **Día de migraciones**: desde la `010` se escriben y se aplican juntas; lista en `docs/DIA_DE_MIGRACIONES.md`. [F5.2]
- Con una iniciativa la relación es **Unirme**, no Seguir; crearla publica su anuncio (`posts.entity_id` a la iniciativa); el perfil enseña «Organiza» y «Participa», públicas. [F5.4]
- Iniciativas **autocontenidas**: sin enlaces externos (aviso al pegar, `012` en la base); el único enlace externo es la web de una entidad. [F5.4]
- La iniciativa **cae con su organizadora** y su anuncio con ella; las de la comunidad, con lugar: `016`. [F5.4]
- 010–016 **aplicadas el 2026-11-15**; 017 y 018, **el 2026-12-08**. [F5.4] [F5.5] [F6.1] [F6.3]
- **Lo propio se edita y se borra como en Instagram**: de una publicación, solo el texto (`018`); borrarla se lleva comentarios, «me gusta», avisos y su foto. Una iniciativa **se cancela**, no se borra: `cancelled_at` lo pone la base, no se deshace, avisa a quien se unió y retira su anuncio; cambiar fecha, hora o lugar también avisa. [F6.3]

### Interfaz

- **Sistema visual de Instagram en verde** (`docs/design/README.md`): la interfaz no decora —blanco, hairlines #DBDBDB, sin sombras salvo lo que flota, sin degradados—; fuente del sistema; iconos outline monocromos; radio 8. Los mockups pasan a históricos. [F5.3]
- Tokens semánticos y solo modo claro. Gris secundario **#737373**, no #8E8E8E (3,3:1 no pasa AA); #8E8E8E solo para iconos. [F0.2] [F5.3]
- Barra inferior **sin etiquetas** (sustituye F0.2c); el nombre accesible de cada pestaña es la garantía. [F5.3]
- Todo control que no hace nada **avisa**: nada pulsable sin respuesta. [F1.6] [F2.6]
- **PWA:** SW generado tras el export, solo la carcasa del propio origen, HTML red primero, «Actualizar» sin `skipWaiting` automático; blanco, icono verde; invitación en el feed (la × la esconde 7 días) y entrada fija en Perfil y su menú ☰. [F6.2] [F6.2c]
- En la web, **la URL se toca por el router** (`setParams`), nunca con `history` a sus espaldas: lo deshace. [F6.2]
- **Elegir una foto la abre el toque** (`ImagePickTarget`: `<label>` + `<input type="file">`), nunca un clic por código: Safari lo bloquea. [F5.7]
- **Compartir con marca:** tarjeta-imagen (historia y cuadrada) dibujada en canvas, entregada como **archivo** con el enlace en el texto; sin archivos, descarga + enlace copiado. Se dibuja **antes** del gesto de compartir (Safari). Vídeo y marca de agua, fase 2. [F5.5]
- Una publicación se comparte por **`/publicacion/[id]`** (pública, en frío por el `404.html`) o **por mensaje** como mini-tarjeta. OG tags solo genéricas mientras no haya servidor. [F4.7]
- El dato ambiental va **entre** publicaciones (tras la tercera), no encabezando el feed. [F2.5]
- **Norte: "el Instagram de las causas y amantes del medioambiente"** (AGENTS.md); última auditoría en `docs/auditoria-v1.md`. [F5.0]
- Mapa: chips bajo el buscador, pines que se tapan **se separan**, encuadre por límites del país, tarjeta plegable y atribución propia. [F5.0]
- Ningún botón repite el nombre del central de la barra ("Crear publicación"). [F5.0]
- **«···» solo en lo propio** (Editar/Eliminar; en una iniciativa, Editar/Cancelar); lo ajeno lleva el chat. Hoja inferior `Sheet` y aviso centrado `ConfirmDialog` para lo que no se deshace; doble toque = una operación. [F6.2b] [F6.3]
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
- OG **genéricas con el lockup** (1200×630, `summary_large_image`) en `+html.tsx` y `404.html`; las de cada ruta piden servidor. [F4.7] [F5.5]

### Verificación y entorno

- Se comprueba **por rol y nombre accesible**, no por texto. [diag-0927]
- Una comprobación **no supone el estado de la base**; lo que crea, lo crea tarde y lo limpia aunque falle. [F2.6]
- Al cambiar una pantalla se pasan también las verificaciones que la atraviesan. [F2.3]
- Cada script limpia solo su subdirectorio de capturas; lo manual va en `docs/verificacion/produccion/`. [diag-0927]
- `service_role` solo en el shell; la limpieza borra solo `@ovengtest.dev`, fijo en el código. [F1.6]
- La limpieza borra las **iniciativas** de una cuenta de prueba antes que la cuenta: sin dueña parecerían curadas. [F5.4]
- Lo que una verificación **publica**, lo borra ella misma al acabar, sin esperar a la clave. [F5.5]
- Cada verificación **termina** borrando sus cuentas de prueba y **empieza** borrando las que queden (red de seguridad). `verify:all` **no arranca sin la clave** (la base es la de producción) y falla si queda residuo. Nunca dos baterías a la vez. [cierre-1017] [F5.6]
- **Latido anti-pausa**: `keepalive.yml` lee una entidad cada dos días; el plan gratuito de Supabase pausa a los ~7 días sin actividad. [cierre-1017] **No bastó**: pausado a finales de noviembre con el latido en verde. [F6.0]
- Supabase: URL base sin `/rest/v1`; "Confirm email" desactivado (reactivarlo exige SMTP propio); rechaza `@example.com`. [verif-f11]
- **Un proyecto de Supabase nuevo no hereda la config de Auth**: se repasa [01b_CHECKLIST_AUTH.md](01b_CHECKLIST_AUTH.md) (Confirm email OFF, Site URL, Redirect URLs, SMTP). [incidente-1108, archivo]
- Chromium usa librerías de `~/.local/chromium-deps`; un `git push` con `HTTP 408` se arregla con `http.postBuffer` y HTTP/1.1. [verif-f11] [F2.4]

- Chromium sin interfaz necesita Noto Color Emoji en `~/.local/share/fonts` para pintar 🛰️ y 📋.

### Datos en vivo

- **Procedencia siempre visible**: 🛰️ estimación, 📡 estación, 📋 curado. Nunca un dato sin su origen. [08_DATOS_EN_VIVO.md](08_DATOS_EN_VIVO.md)
- Aire en **AQI europeo**, seis tramos oficiales; el curado de los mockups es otra escala y no se mezcla.
- **Ubicación solo con permiso, pedido por un gesto**; vive en memoria, nunca en base ni dispositivo, y sale a dos decimales.
- Una API externa caída **no rompe** nada: se cae al dato curado con su etiqueta. Claves de API, nunca en el bundle (F4.9).

- La leyenda del mapa **elige una capa** y la tarjeta enseña su dato; energía y residuos solo cuentan entidades.
- **Lenguaje para 12 años** (AGENTS.md): palabra primero, cifra después, ⓘ al lado y nunca dentro de otro pulsable.
- **Criterio de fuentes**: en vivo solo lo mundial, público y sin clave; lo demás, curado y etiquetado, o nada.
- Contraseña: `/restablecer` acepta `?code=` (PKCE) y `token_hash` (plantilla puesta). Resend activo con remitente provisional: **solo entrega al dueño** hasta el dominio. «Confirm email» OFF. [F5.6] [F6.4]
- **v1.0 = lista para F3** con personas de confianza, no abierta al mundo. `docs/auditoria-v1.md`. [F5.6]

- **Personas y páginas:** solo hay cuentas de personas; las entidades son páginas que administran (claim al instante por ahora).
- En la interfaz, `lugar` se llama **Turismo Verde**; el chip de Buscar es **Empleo**, no Empresas.
- **En producción, solo lugares reales y lo que crea la gente.** Lo que necesita una prueba lo crea ella (`prueba-…`) y lo borra. [F6.4]

### Producto

- La tesis de @docs/07_CRECIMIENTO.md (mapa y directorio primero) **contradice** a la visión; manda la visión hasta F3.1. [crecimiento]

---

## Pendientes post-demo

La lista mantenida es el **backlog de @docs/plan.md**. Fuera de ella, sueltos:

- Consola: React #418 (hidratación, esperado por el guard) y un 404 de recurso sin identificar. [F1.2b]
- Las capturas de pantalla completa pesan ~275 KB cada una en el historial. [F2.4]
- El clima (temperatura, lluvia) está a una llamada de Open-Meteo, sin clave, y no se enseña en ningún sitio.
- Marca: falta el **SVG vectorial** (hoy son PNG), los PNG no van cuantizados y
  el icono y el splash nativos siguen siendo los de Expo.

---

## 2026-12-08 — F6.2c: la invitación no salía en los móviles del autor

- **Reproducido contra la demo publicada** (Android Chrome, iPhone Safari y
  WhatsApp de Android emulados): sin estado guardado, la invitación **sí**
  sale, con o sin sesión. Pages servía el último commit (mismo bundle) y el
  service worker no era la causa: el HTML va red primero.
- **Causa raíz:** el estado guardado en el móvil. F6.2 guardaba
  `oveng.notice.install-invite` (14 días) al cerrarla con la × **y al tocar
  «Instalar» en Android, aceptado o rechazado**; F6.2b mantuvo la clave, así
  que quien ya la había visto no volvía a verla hasta ~20 de diciembre.
  Reproducido: con esa clave guardada, cero invitaciones en los dos.
- **Arreglo:** clave nueva `install-invite-v2` (lo guardado antes no cuenta);
  solo la × la esconde, y 7 días; acción compartida (`useInstallAction`) entre
  la invitación del feed y la **entrada fija «Instalar OVENG en tu móvil»**
  de Perfil y de su menú ☰ (como el «Descargar la app» de Instagram y TikTok
  en la web). Instalada, no aparece en ningún sitio.
- `verify:f62` añade la clave vieja (Android e iPhone) y una cuenta de prueba:
  feed con sesión, entrada de Perfil (hoja y diálogo), menú ☰, iPhone y
  ya instalada.

## 2026-12-08 — F6.3: editar y eliminar lo propio, cancelar iniciativas

- **Cierre:** 017 y 018 aplicadas por el autor el 2026-12-08 (un primer
  intento no llegó a la base: la API seguía sin `cancelled_at` ni
  `keepalive()`; se comprobó con `to_regclass` en el SQL Editor). Tras
  aplicarlas: `rpc/keepalive` responde 200 con la clave anónima, la tabla no
  se lee ni se escribe directamente, y el workflow a mano dice «✓ escritura:
  latido guardado». **Batería 26/26 en verde**, sin residuo en Auth.

- **No existía**: ni F6.3 en el historial ni «···» en ninguna publicación.
  Editar una iniciativa sí (F5.1, «Editar página»), sin avisar a nadie.
- **Publicaciones:** «···» solo en las propias (feed y detalle; el perfil es la
  rejilla que abre el detalle) con Editar y Eliminar. Editar, en una hoja: solo
  el texto, límite y contador de siempre, etiquetas recalculadas. Eliminar con
  «¿Eliminar publicación? No se puede deshacer», una sola operación aunque se
  toque dos veces, y la foto fuera de Storage. Un almacén (`lib/post-edits.ts`)
  hace que feed, detalle y rejilla cambien a la vez, sin recargar ni pasar
  callbacks por cada lista.
- **Iniciativas:** «···» en la ficha y en su anuncio, solo para quien la
  organiza y mientras esté por llegar. Editar reescribe también el anuncio
  (decía la fecha vieja). Cancelar pregunta con el número de personas a las
  que avisará. Se **cancela, no se borra**: la ficha queda («Cancelada»), los
  avisos siguen enlazando a ella y el perfil la enseña tachada en rojo.
- **Migración `018`**, probada 001→018 en PGlite (30 casos). Aplicarla sola,
  con la 017: ver DIA_DE_MIGRACIONES.md. Sin ella la app degrada: editar y
  borrar publicaciones funcionan (RLS de la 001), y «Cancelar iniciativa» dice
  que llegará pronto.
- Aviso de cambio y de cancelación **aunque haya un bloqueo** de por medio: es
  logística del evento al que te uniste, no contacto.
- `verify:f63` contra la base real, a 390 px; sin la 018, en verde todo lo que
  no depende de ella.

## 2026-12-08 — F6.2b: la invitación a instalar siempre hace algo

- **Causa raíz**, reproducida en la demo publicada con los agentes de iPhone y
  Android: en iPhone la invitación era **texto** con los pasos, sin nada
  pulsable; en Android solo se pintaba si Chrome había emitido
  `beforeinstallprompt`, que no emite si ya se rechazó, ya está instalada o
  no le parece aún (criterio de uso): la fila desaparecía.
- **Arreglo:** toda la fila es un botón («Instalar OVENG») y cada navegador
  tiene su acción: diálogo de Chrome; si no está, hoja con ⋮ → «Instalar
  app»; Android dentro de otra app, «Abrir en Chrome» (`intent:`) y «Copiar
  enlace»; Safari de iPhone, hoja con Compartir → Añadir a pantalla de inicio
  → Añadir; Chrome de iPhone o dentro de otra app, «Abre este enlace en Safari
  para instalar OVENG». Rechazar el diálogo no retira la fila: el siguiente
  toque da los pasos. Escritorio sin el evento, sin invitación.
- **`Sheet`** (`src/components/ui/sheet.tsx`): la hoja inferior de Instagram,
  con `SheetAction` y `SheetStep`. La reutiliza el «···» de F6.3.
- **Regla de la casa en AGENTS.md:** se comporta como cualquier app social
  conocida; ante la duda, el patrón de Instagram.

## 2026-12-06 — F6.1: puesta a punto antes de Android

- **Arranque de sesión por debajo de 100.000 caracteres** (149.967 → la cifra
  del cierre, en plan.md): F4 y F5 de plan.md a
  [archivo/plan-archivo-f4-f5.md](archivo/plan-archivo-f4-f5.md); la sesión
  F6.2, a [archivo/notas-archivo-f6.md](archivo/notas-archivo-f6.md);
  `08_DATOS_EN_VIVO.md` **se enlaza** (es de F4 y sus reglas están aquí); lo
  operativo sale a [03c_OPERACION_BASE.md](03c_OPERACION_BASE.md) y
  [01b_CHECKLIST_AUTH.md](01b_CHECKLIST_AUTH.md). Los archivos viejos siguen en
  `docs/` para no romper enlaces.
- **Latido con escritura real**, diario: migración `017` (`keepalive()`,
  una fila, RLS sin políticas), probada 001→017 en PGlite. Si falla, issue
  mencionando al dueño. Se aplica sola, fuera del día de migraciones.
- **Pruebas a la condición, no al reloj:** `f14` (la vista previa visible),
  `f46` (espera a `read_at`, hasta 15 s) y `f52` (buscador de Open-Meteo
  simulado). La app del chat marca bien como leído; `markRead` calla un error
  de Supabase (anotado, sin tocar). `journey-f50` usa la empresa de prueba.
- El error de envío de correo, en español; `verify:f43` lo comprueba.
- SDK 57 al día (`expo` 57.0.34, `expo-router` 57.0.32): `expo-doctor` 21/21.
- **Recuperar contraseña desde la app instalada en iPhone: hecho por el
  autor**, de punta a punta (correo bilingüe, `token_hash`, entrar con la nueva).

## 2026-12-06 — F6.4: producción sin datos inventados

- **Borrado** con el plan aprobado por el autor y copia previa en
  `~/oveng-backups/f64/copia-c4d2481d225e/` (fuera del repo: `filas.json` y las
  2 imágenes): 10 entidades (5 empresas y 4 iniciativas del seed, y «Test»), 8
  ofertas, 4 publicaciones, 1 comentario, 1 «me gusta», 1 administradora, 1
  perfil, 2 cuentas de Auth y 2 ficheros. Sin huérfanos. Quedan 3 personas
  reales (@salva y @salva_, del autor; @218536ju), 18 lugares, 25 métricas.
  El script es **idempotente**: lo que ya no está se anota y se sigue.
- **Datos de prueba, no de producción:** empresa, iniciativas y oferta que
  necesitan `f22`, `f25`, `f44`, `f54` y `demo` las crean ellas con la clave
  (`prueba-…`) y la limpieza las barre al empezar y al acabar. Sin clave,
  `f25`, `f44` y `demo` no arrancan; `f22` y `f54` saltan ese tramo.
- `verify:f64` no exige que todo esté vacío: exige que **nada sea inventado**.
- **Resend activo** con el remitente provisional: solo entrega al dueño de la
  cuenta. Sonda en producción: recuperar para otra dirección → 500 «Error sending
  recovery email», y la app lo enseña en inglés. Dominio propio, al backlog; la
  prueba en el iPhone instalado sigue pendiente.
- Batería 24/25: `f46` («quedan 2 sin leer tras abrirla») espera 3 s fijos;
  probable tiempo, no limpieza. `f14` pasa porque el feed no tiene fotos: su
  defecto sigue. Las dos, F6.1.
