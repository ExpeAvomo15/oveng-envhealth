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
- **PWA:** SW generado tras el export, solo la carcasa del propio origen, HTML red primero, «Actualizar» sin `skipWaiting` automático; blanco, icono verde; invitación solo en el feed, 14 días. [F6.2]
- En la web, **la URL se toca por el router** (`setParams`), nunca con `history` a sus espaldas: lo deshace. [F6.2]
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
- **Latido anti-pausa**: `keepalive.yml` lee una entidad cada dos días; el plan gratuito de Supabase pausa a los ~7 días sin actividad. [cierre-1017] **No bastó**: pausado a finales de noviembre con el latido en verde. [F6.0]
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

## 2026-12-06 — F6.2: PWA instalable, service worker e invitación

Junta F6.2–F6.4 del plan de F6.0 y el rojo de `f43`. F6.1 sigue pendiente.

- **SW escrito a mano y generado tras el export** (`build-sw.mjs` sobre
  `sw-template.js`): versión = hash de la carcasa, así que un deploy con
  cambios da otro `sw.js` y aparece «Hay una versión nueva · Actualizar».
  HTML red primero; `_expo/static/` y `assets/` caché primero; **nada fuera
  del origen ni que no sea GET**. Sin `skipWaiting` automático; al volver a la
  app se busca versión. Interruptor: `build-sw.mjs --kill`.
- **Todo export de los scripts genera `sw.js`**: la batería prueba lo que se
  publica.
- Manifest y `theme-color` **blancos**; el icono, la tortuga-O blanca sobre
  verde, **el mismo** en iPhone (180) y Android (maskable 512, zona segura).
- Sin red: pantalla que **tapa sin desmontar** (lo escrito sigue); si la app
  arrancó sin red, al volver se recarga. `offline.html` si no hay carcasa.
- Invitación **solo en el feed**, 14 días tras la ×, nunca instalada ni en
  navegadores de Instagram/Facebook.
- **`f43`, causa confirmada:** expo-router deshacía el `history.replaceState`
  al repintar con la sesión (6 de 6 en una sonda con `verifyOtp` simulado).
  Arreglo: `router.setParams`. Verde en la batería.
- **Lecciones de prueba:** abrir una sesión CDP anula `context.setOffline`;
  Lighthouse 12 ya no tiene categoría PWA (se usa
  `Page.getInstallabilityErrors`); `beforeinstallprompt` no sale sin
  interfaz y se simula.

### Recuperar contraseña con la app instalada en iPhone

La app instalada y Safari **no comparten almacenamiento**. Quien pide el
cambio desde la app recibe un correo cuyo enlace **abre Safari**:

- **Hoy (enlace PKCE, `?code=`)**: Safari no tiene el verificador, y
  `/restablecer` dice «se abrió en un navegador distinto» con «Pedir un enlace
  nuevo». Pidiéndolo **desde Safari**, funciona allí; luego se entra en la app
  con la nueva. La pantalla de recuperar lo avisa antes de mandarlo («El enlace
  se abrirá en Safari»).
- **Con la plantilla de `token_hash`** (pendiente de Resend): el enlace vale en
  Safari directamente; se elige la nueva allí y se entra en la app con ella.
- En los dos casos la app instalada sigue sin sesión hasta entrar en ella:
  «Entrar» lo dice («Solo esta vez») y el feed también, sin sesión.

Comprobado: `verify:f62` en verde; `verify:all` **23 de 24** sin residuo,
`f14` sigue rojo (la prueba, F6_PLAN §1.2; no se toca aquí).

## 2026-12-06 — F6.0: auditoría de estado y plan PWA + nativas

Sin código; todo en [F6_PLAN.md](F6_PLAN.md). Supabase estaba **pausado**
(NXDOMAIN, ~28-nov) con el latido en verde: no basta; restaurado por el
autor; Pro, a decidir. 001–015 comprobadas contra la base. Restos de prueba a
la vista (bloqueante de v1 abierto). Nativo: compila el JS, nunca un build;
no funcionarían mapa, ubicación, tarjetas y `/restablecer`. `verify:all`
21/23: `f14`, la prueba (`.first()` coge una foto oculta del feed); `f43`,
real (arreglado en F6.2). Identificador **`com.avomo.oveng`**, confirmado.
SDK 58 antes del primer build nativo.
