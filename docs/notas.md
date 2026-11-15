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
- 010–016 **aplicadas el 2026-11-15**. [F5.4] [F5.5]

### Interfaz

- **Sistema visual de Instagram en verde** (`docs/design/README.md`): la interfaz no decora —blanco, hairlines #DBDBDB, sin sombras salvo lo que flota, sin degradados—; fuente del sistema; iconos outline monocromos; radio 8. Los mockups pasan a históricos. [F5.3]
- Tokens semánticos y solo modo claro. Gris secundario **#737373**, no #8E8E8E (3,3:1 no pasa AA); #8E8E8E solo para iconos. [F0.2] [F5.3]
- Barra inferior **sin etiquetas** (sustituye F0.2c); el nombre accesible de cada pestaña es la garantía. [F5.3]
- Todo control que no hace nada **avisa**: nada pulsable sin respuesta. [F1.6] [F2.6]
- **Elegir una foto la abre el toque** (`ImagePickTarget`: `<label>` + `<input type="file">`), nunca un clic por código: Safari lo bloquea. [F5.7]
- **Compartir con marca:** tarjeta-imagen (historia y cuadrada) dibujada en canvas, entregada como **archivo** con el enlace en el texto; sin archivos, descarga + enlace copiado. Se dibuja **antes** del gesto de compartir (Safari). Vídeo y marca de agua, fase 2. [F5.5]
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
- Contraseña: `/restablecer` acepta `?code=` (PKCE, hoy) y `token_hash` (cualquier navegador, cuando la plantilla esté puesta). Correo aún por Supabase; Resend pendiente. «Confirm email» OFF. [F5.6]
- **v1.0 = lista para F3** con personas de confianza, no abierta al mundo. `docs/auditoria-v1.md`. [F5.6]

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
- El clima (temperatura, lluvia) está a una llamada de Open-Meteo, sin clave, y no se enseña en ningún sitio.
- Marca: falta el **SVG vectorial** (hoy son PNG), los PNG no van cuantizados y
  el icono y el splash nativos siguen siendo los de Expo.

---

## 2026-11-15 — F5.7: elegir fotos en el móvil y compositor a lo Instagram

El autor: «en las publicaciones no deja poner una imagen; que sea como en
Instagram».

- **Causa:** en web, `expo-image-picker` espera a
  `requestMediaLibraryPermissionsAsync` y abre un `<input>` con
  `display: none` disparándole un clic sintético. Safari de iPhone y los
  navegadores integrados lo bloquean sin error; Chromium lo permite, y por eso
  `verify:f14` pasaba. Comprobado contra la demo publicada: bloqueando las
  aperturas por código, el toque no abre nada (una apertura bloqueada).
- **Decisión: el toque abre la galería**, con un `<label>` que envuelve un
  `<input type="file">` escondido fuera de la vista (no `display: none`):
  `ImagePickTarget`, con versión nativa que usa la galería del sistema. Para
  publicación, portada de iniciativa y avatar. Es lo que el avatar necesitaba
  ya en F5.1.
- **Compositor:** foto primero y cuadrada (lo que sale en el feed), sin
  autofocus para que el teclado no tape el hueco, texto como pie. El texto
  sigue siendo obligatorio porque la base lo exige: publicar solo una foto,
  backlog (`017`).
- **Lección:** una prueba en Chromium no vale para gestos que Safari trata
  distinto; `verify:f14` simula ahora a Safari bloqueando las aperturas por
  código. No hay WebKit en esta máquina.

## 2026-11-15 — F5.6: correo de recuperación y veredicto de v1

Encargo del autor: SMTP fiable para Auth, repaso de la auditoría de F5.0 y
veredicto, cerrando sin preguntar lo que se pueda comprobar.

### Lo que pasó con el correo

- **Me equivoqué al darlo por bueno.** Que Supabase **aceptara** un envío a la
  dirección de prueba de Resend no decía por dónde salía. Con un buzón real
  (mail.tm, por su API) se vio el correo de verdad: remitente
  `noreply@mail.app.supabase.io`, plantilla por defecto y **enlace a
  `localhost:3000`**: la Site URL seguía en el valor por defecto desde la
  reconstrucción, y recuperar contraseña estaba **roto en producción**.
  `verify:f43` no lo veía: mira el `redirect_to` que pide la app, no el que
  usa Supabase.
- Tras corregir el autor la URL Configuration, el flujo entero pasa en
  producción. **Resend y la plantilla siguen sin aplicarse** tras dos intentos
  (el remitente sigue siendo Supabase). Probable: el SMTP no llega a guardarse
  activado, y Supabase solo aplica plantillas propias con SMTP propio.
- **Método que queda:** pedir la recuperación a un buzón de mail.tm y leer el
  correo por su API (remitente, asunto, enlace y cabeceras). Comprueba lo que
  llega, no lo que se pidió.

### Decisiones

- **Enlace con `token_hash`** y `verifyOtp` en `/restablecer`, además del
  `?code=` de PKCE: vale en cualquier navegador y los escáneres no lo gastan.
  Espera a la plantilla.
- **«Confirm email» sigue OFF**: añade un paso al registro.
- **`verify:all` exige la clave de servicio.** La base de pruebas es la de
  producción, y sin la clave nadie borra iniciativas ni cuentas: dos baterías
  dejaron restos a la vista. Sustituye a «sin ella avisa y sigue».
- **v1 = lista para F3** (listón del autor: 20–30 personas de confianza). Un
  solo bloqueante —limpiar los restos con la clave—; lo de abrir a
  desconocidos (moderación, privacidad, borrar cuenta, revisión de páginas,
  Resend) va al backlog obligatorio. **Tag `v1.0`.**

### Comprobado

- Recuperar contraseña de punta a punta **en producción**, con buzón real.
- `verify:f43`: un `token_hash` falso lo rechaza Supabase y la pantalla lo
  explica; el válido se prueba si la clave está en el shell.
- `verify:all`: 22 de 23; `f14` esperaba 6 s fijos tras publicar con imagen y
  ahora espera a que la publicación exista.
- Restos: dos cuentas fuera de `@ovengtest.dev` que la limpieza no borra
  (`smtpmwi6q3iv` con `delivered+oveng-smtp@resend.dev` y la de mail.tm, sin
  perfil), a borrar a mano en Authentication → Users.
