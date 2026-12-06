# Archivo de la bitácora — después de la demo

Entradas de la bitácora posteriores al cierre de F2, sacadas de
[notas.md](notas.md) cuando dejaron de ser de las dos últimas sesiones. Se
conservan íntegras y no se editan. Se enlaza, **nunca se importa con `@`**.

---

## 2026-12-06 — F6.0: auditoría de estado y plan PWA + nativas

Sin código; todo en [F6_PLAN.md](F6_PLAN.md). Supabase estaba **pausado**
(NXDOMAIN, ~28-nov) con el latido en verde: no basta; restaurado por el
autor; Pro, a decidir. 001–015 comprobadas contra la base. Restos de prueba a
la vista (bloqueante de v1 abierto). Nativo: compila el JS, nunca un build;
no funcionarían mapa, ubicación, tarjetas y `/restablecer`. `verify:all`
21/23: `f14`, la prueba (`.first()` coge una foto oculta del feed); `f43`,
real (arreglado en F6.2). Identificador **`com.avomo.oveng`**, confirmado.
SDK 58 antes del primer build nativo.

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

## 2026-11-15 — F5.5: compartir con marca, tarjetas OVENG

Encargo del autor, con las decisiones tomadas: compartir genera una
**imagen-tarjeta** con marca y el enlace va con ella; vídeo y marca de agua de
salida, a la fase 2. Prerrequisito: la `016` aplicada. **Comprobado contra la
base antes de empezar**: una iniciativa sin lugar la rechaza
`entities_community_place` (la sonda dejó una cuenta `probe016-…@ovengtest.dev`,
que borra la próxima limpieza con la clave).

### Decisiones

- **La tarjeta se dibuja al abrir la vista previa, no al pulsar Compartir.**
  Safari solo abre la hoja del sistema si `navigator.share` se llama dentro
  del gesto; cargar la foto y dibujar entre medias lo rompería. Por eso
  «Compartir tarjeta» abre una vista previa con el formato a elegir, y
  «Compartir imagen» ya tiene el archivo. Cada formato se dibuja una vez.
- **El enlace va en el `text`, no en `url`**: varias apps descartan el campo
  `url` cuando llega con un archivo.
- **«Te invita» es de quien comparte.** Si comparte quien organiza, «@ella
  organiza»; otra persona con cuenta, «@tú te invita»; sin cuenta, «Organiza
  @ella». El criterio de cierre pedía «mi @».
- **El anuncio de una iniciativa comparte la iniciativa**: su tarjeta y el
  enlace a la **ficha**, que es donde la gente se une. «Enviar por mensaje»
  sigue enviando el post.
- **Sin foto, fondo de marca plano**: el verde y la tortuga-O blanca, sin
  degradado (regla 1 de F5.3). Si la foto no se deja leer (CORS), igual.
- **La URL de la tarjeta, entera**, en dos líneas si hace falta y partida por
  `/` o `-`. Cortarla con «…» quitaba el camino de vuelta: en producción,
  `expeavomo15.github.io/oveng-envhealth/entidad/<slug>` no cabe en una línea.
- **JPEG al 90 %**: 50–230 KB por tarjeta, frente a varios MB en PNG con foto.
- **Solo web**: la hoja ofrece la tarjeta donde hay canvas. En nativo,
  backlog.
- **OG**: lo que Pages permite es la imagen genérica, ahora el lockup a
  1200×630 con `summary_large_image`. Las de cada iniciativa, con el servidor.

### Comprobado

- `verify:f55` contra la base real; las ocho tarjetas guardadas tal cual en
  `docs/verificacion/f55/`, con la foto medida por píxel (naranja en la
  iniciativa, azul en el post) y el logo contado en el pie.
- En la revisión a ojo salieron dos fallos que la prueba no veía: «@anate
  invita» (el corte de línea se comía el espacio) y la URL partida en mitad de
  una palabra. Arreglados.
- `verify:all` con 23: **21 a la primera**. `f15` y `mvp` fallaron, y era
  culpa de `verify:f55`: no borraba sus publicaciones y, sin la clave de
  servicio, cinco pasadas dejaron 17 posts de la última hora encima del feed
  «Para ti», por delante de lo que esas dos siembran con 45–100 minutos de
  antigüedad. Ahora `f55` borra lo suyo al terminar, las 17 se borraron
  entrando con sus cuentas, y `f55`, `f15` y `mvp` pasan seguidas.
- **Lección**: una verificación que publica tiene que borrar sus publicaciones
  ella misma, sin esperar a la clave de servicio, como hacen `f15` y `mvp`.

## 2026-11-15 — F5.4: iniciativas con «Unirme», anuncio en el feed y perfil

Encargo del autor, con sus decisiones de producto ya tomadas: con una
iniciativa la relación es una (Unirme), crearla la publica, el perfil enseña
las que organiza y en las que participa, y son autocontenidas. Antes, el **día
de migraciones**: el autor aplicó 010–015.

### Día de migraciones (antes de empezar)

- **La primera batería con la base completa dio 15 de 21, sin ningún fallo de
  la app**: pruebas que suponían la base sin migraciones (`f52`), que tras
  registrarse se llegaba al feed (ahora pregunta «¿Dónde estás?»: `ui`, `mvp`,
  `demo`) y que toda entidad es curada y tiene coordenadas (`f21`, `f23`,
  `demo`). Actualizadas en `0e51b62`.
- **Un fallo real de la limpieza de pruebas:** al borrar una cuenta de prueba,
  sus iniciativas se quedaban **sin dueña** (`created_by` en `set null`) y
  pasaban por contenido curado. La limpieza las borra antes; `f21` señala
  cualquier huérfana; las cuatro que había las borró el autor a mano. Lo mismo
  le pasaría a una persona real: lo cierra la `016`.

### Decisiones

- **El anuncio reutiliza `posts.entity_id`** (la etiqueta de lugar de F4.4),
  sin columna nueva: lo que lo distingue es el tipo de la entidad. Lo crea la
  app justo después de la iniciativa —dos escrituras—; si la segunda falla, la
  iniciativa se queda y se dice, porque perderla por no poder anunciarla sería
  peor. Un trigger lo haría atómico, pero exigiría migración para algo que la
  app resuelve.
- **«Unirme» en el post**, como el «me gusta»: optimista, guardado con la
  iniciativa a la que pertenece (FlatList recicla), sin salir del feed; un
  doble toque no hace dos escrituras y la clave primaria tampoco lo permitiría.
  El estado sale de la base en la misma consulta del feed (`my_join`, filtrado
  por el lector como `my_like`).
- **Quien organiza no se une a la suya**: en su post pone «Organizas» y en la
  ficha «La organizas tú». Ya está; su perfil la enseña bajo «Organiza».
- **Sin foto, un módulo plano** (gris, glifo, título, cuándo y dónde) ocupa el
  sitio de la foto: la regla 1 de F5.3, no un degradado de marca.
- **Seguir iniciativas: se retira de la interfaz, no de la base.** Las filas de
  `entity_follows` que hubiera se conservan sin efecto —nadie las lee para
  iniciativas— en vez de borrar algo que alguien hizo. Valorar sigue.
- **Participar es público**, como pedía el encargo. No veo razón de privacidad
  nueva: la ficha ya enseñaba quién se ha unido desde F5.2. La que sí hay —que
  unirse dice dónde estará alguien un día concreto— ya existía allí.
- **«Guardados» solo en el perfil propio**: en uno ajeno era una pestaña que
  solo decía que es privado.
- **Enlaces: el aviso es más ancho que la base.** La `012` rechaza `http` y
  `www.`; la app avisa también de un dominio suelto (`wa.me/…`, `bit.ly/…`)
  al pegarlo, al crear y al editar. Pulsar Crear con un enlace no repite el
  aviso abajo: se quedaba aunque se quitara el enlace (lo cazó `verify:f54`).
- **`016`, escrita y sin aplicar**: iniciativa en cascada con su organizadora,
  retirar su anuncio al borrarla («Iniciativa ya no disponible» habría dejado
  posts anunciando nada, y sin migración no se distingue un anuncio de una
  publicación normal una vez perdido el enlace) y lugar obligatorio en la base.
  Probada 001→016 en PGlite, instalado solo en el scratchpad.
- **El plan de F0–F2 pasa a su archivo** (`docs/plan-archivo-f0-f2.md`,
  íntegro y enlazado): con F5.4 lo que arranca cada sesión pasaba de 150k
  caracteres (156k); queda en 140k.
- **La web oficial de una entidad no se enseña**: el campo existe, pero el seed
  solo tiene direcciones `*.example`. Backlog.

### Comprobado

- **Paso 1, en la demo publicada** y con la base completa: el «+» ofrece
  Publicación e Iniciativa y crear funciona de punta a punta
  (`docs/verificacion/f54/00-*`).
- `verify:f54` contra la base real. `verify:all` (ya con 22): veinte a la
  primera; `f22` seguía la primera entidad del chip Iniciativas (ahora sigue
  EcoGuinea) y la simulación de `f52` no devolvía el id al crear ni tenía otra
  organizadora. Puestas al día y en verde por separado. Sin la clave de
  servicio en el shell, las cuentas de prueba de esta sesión siguen en Auth.

## 2026-10-17 — F4.6b: pasada visual "Instagram en verde"

Solo presentación: ni lógica, ni rutas, ni RLS. De Instagram se toman
**patrones** —layout, densidad, jerarquía—; los colores, Inter y los radios
siguen siendo los del design system. Encargo del autor.

### Auditoría antes de tocar nada

`npm run capture:f46b -- antes` recorre 24 pantallas con tres cuentas
sembradas (un chat con mensajes de ayer y de hoy, una solicitud, una
publicación con foto) y las deja en `docs/verificacion/f46b/antes/`;
`-- despues` repite exactamente las mismas en `despues/`.

**Ya seguían el patrón y no se reescriben:** el feed (a sangre desde F4.4,
cabecera con logo, mensajes y campana), la barra inferior (cinco iconos con
etiqueta mínima, activo en verde y Crear centrado: quitar las etiquetas iría
contra los mockups de F0.2c, y el encargo lo dejaba elegir), la bienvenida,
entrar, registrarse y recuperar contraseña (campos de relleno sin borde,
etiqueta pequeña, botón a ancho completo), el compositor de Crear y la barra
de Buscar en píldora con chips deslizables.

**Desalineadas, y es lo que se tocó:**

- **Chat.** Filas dentro de tarjetas, contador numérico, cada burbuja con su
  hora, las recibidas blancas con borde y sin agrupar, campo rectangular con un
  botón redondo aparte.
- **Solicitudes.** Para aceptar había que abrir la conversación.
- **Perfiles.** Portada verde lisa que ocupaba un tercio de la pantalla, avatar
  de 96 px solapado y los contadores debajo de los botones.
- **Buscar.** Cada resultado y cada sugerencia, una tarjeta flotante.
- **Detalle de publicación.** La tarjeta con borde y la imagen con margen.
- **Editar perfil.** "Cambiar foto" salía a la izquierda bajo un avatar
  centrado (`Button` lleva `alignSelf: flex-start`).

**Fuera por diseño:** mapa, Turismo Verde, Empleo y el perfil de entidad no
tienen equivalente en Instagram; conservan su estructura y solo heredan las
filas, chips y botones comunes (las ofertas del perfil de entidad son las
mismas filas que en Buscar).

### Lo que cambió en el sistema

- `Button` gana la variante **`tonal`** (relleno gris, texto oscuro): el botón
  secundario de Instagram —Editar perfil, Siguiendo, Enviar mensaje,
  Rechazar—. El verde queda para la acción principal.
- `Avatar` gana `xs` (28, junto a las burbujas) y `list` (56, la fila de la
  bandeja).
- Tipografía: `captionStrong` (14 semibold) para lo no leído. Con Inter el peso
  es un archivo; un `fontWeight` suelto no cambia nada en nativo.
- `chatStamp` en `lib/time.ts`: "Hoy 16:45", "Ayer 14:58", "lunes 10:02".
- `ProfileTopBar`: el @usuario como título del perfil, como en Instagram. El
  @usuario se sigue viendo, que es lo que comprueban `verify:f13` y `verify:mvp`.

### Decisiones de la conversación

- **Un bloque nuevo cada 20 minutos** de silencio: ahí sale la hora centrada,
  y ahí se corta también el grupo de burbujas aunque escriba la misma persona.
- **Esquinas:** 18 px, y 4 en el lado de quien escribe salvo la de arriba del
  primer mensaje del grupo. Así los seguidos se leen pegados y un mensaje suelto
  sigue apuntando a su autor.
- **La hora sale del texto visible pero no se pierde:** cada burbuja tiene
  nombre accesible "Tú, 16:53: …".
- **"Visto"** debajo de tu último mensaje, si se ha leído, en vez de en cada
  burbuja.
- **Solo lo que llega después de abrir entra deslizándose.** La lista guarda
  los ids que había al montarse; lo cargado al entrar se pinta quieto.
- **Aceptar desde la fila lleva a la conversación**; rechazar se queda en la
  lista con el aviso de siempre ("no se lo diremos"). Es la misma llamada que ya
  hacía la conversación, no lógica nueva.
- **Contraste:** blanco sobre verde 5,1:1 en las burbujas propias; el texto
  oscuro sobre el gris de las ajenas pasa de sobra. "Solicitud enviada" sigue
  en `warningText` (ámbar #A16207).

### "Ver más" en el feed

Un texto de más de 180 caracteres se corta a cuatro líneas con "ver más"
**dentro** del cuerpo de la tarjeta, que ya lleva al detalle, donde se lee
entero. No es un botón aparte: un pulsable dentro de otro hace que en web el
toque navegue además (la lección de las fichas de Buscar).

### Lo que se vio y no se tocó

- **Editar perfil, abierto con la URL directa**, arranca con el nombre vacío y
  el aviso "no puede quedar vacío": el formulario se inicializa antes de que
  llegue el perfil. Es lógica, no presentación; anotado.
- El perfil sigue sin lista de publicaciones (backlog). La rejilla de Instagram
  necesita esa consulta, así que espera a que exista.

### Verificación

La lección del texto duplicado volvió por otro lado: los botones Aceptar y
Rechazar están ahora también en la fila de Solicitudes, y esa lista sigue
montada debajo de la conversación. `verify:f46` pulsa solo el visible y
comprueba además que la fila ofrece las dos acciones. Y en `verify:f13`, el
primer texto «Siguiendo» de la página ya no es el botón sino la etiqueta del
contador, que ahora va arriba: se busca por rol. Las dieciocho en verde.

---

## 2026-10-06 — F4.6: chat 1 a 1

Mensajes privados entre dos personas: texto, solicitud, bloqueo, no leídos y
tiempo real. Alcance confirmado por el autor: **sin imágenes, grupos ni push**.

### Solicitud, como Instagram

El primer mensaje no abre una conversación: llega a **Solicitudes**, quien lo
recibe lo lee y decide. Hasta que acepta, solo escribe quien pidió; quien
recibe no puede responder sin aceptar antes, y rechazar **no se le dice** a
quien pidió (se entera solo porque ya no puede escribir; eso es honesto y no
se esconde). Es la defensa más barata contra que cualquiera te escriba: el
coste de abrir la puerta lo decide quien la tiene.

Entre dos personas hay **una sola conversación**: la pareja se guarda ordenada
(`user_low < user_high`) con `unique`, la empiece quien la empiece. "Enviar
mensaje" abre la que haya o crea la solicitud; una solicitud **sin mensajes**
no se le enseña a quien la recibe, porque todavía no le han dicho nada.

### La privacidad la impone la base, y Realtime la respeta

Es lo primero privado del producto —todo lo demás se lee sin cuenta— y por eso
no hay ni una regla de acceso en el cliente que no esté también en RLS:

- Leer: solo las dos personas. Un tercero, ni por enlace directo: la pantalla
  dice "No encontramos esta conversación", que es exactamente lo que ve.
- Escribir: en nombre propio, en conversación aceptada (o pendiente si la
  pediste) y **sin bloqueo en ningún sentido**.
- Cambiar: la política dice **quién** y `grant update (columna)` dice **qué**.
  En `conversations` solo `status` y solo el destinatario; en `messages` solo
  `read_at` y solo quien recibe. Sin el permiso por columna, el destinatario
  podría haber movido `requested_by` y convertirse en quien pidió.
- El bloqueo se consulta con una función `security definer` porque la política
  tiene que saberlo aunque escriba el bloqueado, que no puede leer `blocks` —
  y solo responde a una de las dos personas, para no servir de oráculo.

Realtime (`postgres_changes`) aplica la RLS de quien escucha: supabase-js le
pasa el token de la sesión al entrar y al refrescarlo. Así que **no hay canal
privado que montar**: se escucha la tabla y a cada uno le llega lo suyo.

### Que se vea que se puede chatear

La primera versión solo tenía un botón de texto en el perfil y el icono de la
cabecera, este solo con sesión. El autor lo cazó: **no se veía** que con
alguien se puede hablar. Ahora hay un bocadillo 💬 —el gesto de WhatsApp e
Instagram— allí donde aparece una persona: junto al autor de cada publicación,
en cada persona de Buscar, al lado de "Seguir" en el perfil y siempre en la
cabecera. Un único `ChatButton` y un único `useStartChat`; sin cuenta llevan a
la bienvenida, que es la regla de siempre: se ve que se puede, se pide la
cuenta al actuar. `Button` gana un `icon`, con el texto como nombre accesible
para que el glifo no se lea.

### No leídos, sin contadores guardados

Los no leídos se **cuentan** (`read_at is null` y no soy quien envía), no se
guardan en un contador que haya que mantener. Se marcan al tener la
conversación delante —con la pantalla enfocada, no debajo de otra— y la
cabecera de Inicio se refresca sola con los eventos de Realtime. El nombre
accesible del icono dice cuánto es cada cosa: "Mensajes, 2 sin leer, 1
solicitud".

Contar en el cliente con hasta mil mensajes recientes vale para la demo; con
volumen, una vista o un RPC. Anotado, no resuelto.

### Lo que falta es obligatorio, no opcional

Un chat privado sin forma de denunciar es un canal de acoso que nadie ve: RLS
impide —a propósito— que nadie lea conversaciones ajenas, así que la denuncia
es la **única** vía por la que un abuso llega a alguien. Denunciar mensajes,
moderación y un límite de solicitudes van en el plan como **obligatorios antes
de abrir al público general (post-F3)**. Para la comunidad *beachhead*, que se
conoce, vale con bloquear.

### Migración 008

La aplicó el autor en el SQL Editor (instrucciones en @docs/03_MODELO_DATOS.md,
paso 10). Antes de aplicarla se comprobó que la app **degrada**: la bandeja
sale vacía, el icono sin números y "Enviar mensaje" dice que los mensajes
todavía no están disponibles, sin errores de página. Una segunda ejecución da
`already exists` y no cambia nada: la migración no es re-ejecutable, como todas.

**Realtime no pidió nada en el dashboard**: la propia migración añade las dos
tablas a `supabase_realtime`, y en la verificación un mensaje llegó a la otra
sesión en **0,8 s** sin recargar.

**Un localizador, otra vez.** El primer `verify:f46` falló con la pantalla
correcta delante: el texto del mensaje salía dos veces porque la lista de Chats
sigue montada debajo de la conversación, con el mensaje como vista previa. Las
esperas por texto miran ahora solo lo visible.

En la batería completa, `verify:f24` falló una vez esperando el botón
"Valorar" (30 s) y pasó entero al repetirlo, sin cambios: lentitud de la red,
no del código. Si se repite, es el primero al que mirar.

---

## 2026-10-04 — F4.5: Turismo Verde por ubicación

**Pantalla propia, no un modo de Buscar.** `/turismo-verde` tiene un buscador
de ciudades; dentro de Buscar habría dos campos de búsqueda distintos a la
vez. El chip y el "Ver todo" de Buscar llevan a ella. `verify:f22` comprueba
ahora el filtro por tipo con Iniciativas.

**Coordenadas comprobadas, no recordadas.** Los 13 lugares nuevos salen de
OpenStreetMap (Nominatim, pocas consultas espaciadas). Se descartaron los que
no aparecían o aparecían mal: Arena Blanca, las cascadas de Ilachi, Moraka y
Utonde, y "Acantilados de Maro", que devolvía un apartamento turístico con ese
nombre (se usó la reserva natural). Sin métricas: no hay fuente.

**Distancia en línea recta, y se dice así.** Haversine en el cliente, radio de
150 km. "A X km", no "a X km en coche": la ruta la calcula Google Maps al pulsar
"Cómo llegar" (`?q=lat,lng`, las coordenadas exactas de la entidad).

**Curación es marca.** Donde no hay lugares no se rellena con OpenStreetMap: se
dice, se enseñan los tres más cercanos y se invita a proponer (#TurismoVerde en
el compositor). La propuesta formal es post-F3.

---

## 2026-10-04 — F4.4: feed denso, Turismo Verde y Empleo

**Modelo LinkedIn adaptado.** Solo hay cuentas de personas; una entidad es una
página que gestionan personas (`entity_admins`, migración `005`). Reclamar da
admin **al instante**: la política de INSERT obliga a `role = admin` y `status
= approved`, así que nadie se da un rol mayor escribiendo el campo. La tabla
nace con `role` y `status` para la verificación y los roles de después de F3.

**Ofertas de ejemplo con `created_by` nulo.** El encargo dejaba elegir. Nulo es
lo más limpio con la RLS: escribir exige `created_by = auth.uid()`, así que
nadie las edita desde la app —son curadas, como `entities`— y la app las marca
"Oferta de ejemplo" y no ofrece aplicar. Inventadas, sí: por eso se dice.

**El feed sobrevive sin la migración 007.** Pide el lugar etiquetado y, si
PostgREST dice que la relación no existe (`PGRST200`/`42703`), repite sin él y
lo recuerda. Es la ventana de F2.2 otra vez: se despliega antes de aplicar.

**Una consulta HEAD a una tabla que no existe no da error**: `count: null` y
204. Para detectar una migración sin aplicar, `select` normal.

**Renumerado otra vez:** procedencia + OpenAQ, cron y compartir pasan a F4.5,
F4.6 y F4.7.

**Los seeds escribían como anónimos y no lo decían.** `seed:jobs` falló con
"new row violates row-level security policy" y `seed:entities` "entró" sin
cambiar nada. No era la `006`: `service_role` tiene `BYPASSRLS` y ese error
solo sale si la petición llega como anónima, o sea, con la clave equivocada
—el proyecto usa las claves nuevas, y la publicable y la secreta están juntas
en el dashboard—. Ahora los dos seeds comprueban la clave **antes** de escribir
(`scripts/lib/service-role.mjs`) y paran diciendo cuál han recibido.

**Una carrera en el respaldo del feed:** dos peticiones a la vez, la primera
apagaba el lugar y la segunda ya no reintentaba. Se reintenta según el `select`
que usó cada una. Lo cazó `verify:f15`.

---

<!-- Enlaces al archivo. Son enlaces, no imports: no llevan @. -->

[F0.2]: notas-archivo-f0-f2.md#2026-09-18--f02-app-expo-y-design-system
[F0.3]: notas-archivo-f0-f2.md#2026-09-18--f03-esquema-de-supabase-y-cliente
[verif-f11]: notas-archivo-f0-f2.md#2026-09-18--verificación-de-f11-y-f12-contra-el-entorno-real
[F1.2b]: notas-archivo-f0-f2.md#2026-09-18--f12b-despliegue-en-github-pages
[F1.3]: notas-archivo-f0-f2.md#2026-09-18--f13-perfiles-completos-y-seguimiento
[F1.4]: notas-archivo-f0-f2.md#2026-09-18--f14-composición-de-publicaciones
[F1.5]: notas-archivo-f0-f2.md#2026-09-18--f15-feed-de-inicio
[F1.6]: notas-archivo-f0-f2.md#2026-09-18--f16-cierre-del-mvp-social
[F2.1]: notas-archivo-f0-f2.md#2026-09-19--f21-entidades-ambientales
[diag-0927]: notas-archivo-f0-f2.md#2026-09-27--sesión-de-diagnóstico-el-seed-las-pruebas-caducas-y-las-capturas
[crecimiento]: notas-archivo-f0-f2.md#2026-09-27--estrategia-de-crecimiento-y-una-tensión-con-la-visión
[F2.2]: notas-archivo-f0-f2.md#2026-09-27--f22-el-directorio-de-buscar-y-seguir-entidades
[F2.3]: notas-archivo-f0-f2.md#2026-09-27--f23-el-mapa-ambiental-y-las-rutas-públicas
[F2.4]: notas-archivo-f0-f2.md#2026-09-27--f24-el-perfil-ambiental-y-una-regla-en-vez-de-dos-pantallas
[F2.5]: notas-archivo-f0-f2.md#2026-09-27--f25-el-dato-ambiental-dentro-del-feed
[F2.6]: notas-archivo-f0-f2.md#2026-09-27--f26-cierre-de-la-demo

---

## 2026-10-04 — F4.1: aire en vivo de Open-Meteo

Adelantada a F3 —que sigue en curso, en paralelo— para que las conversaciones
enseñen el aire real de ahora mismo.

**El contrato, comprobado antes de construir** (Bata, 1,8639 · 9,7658):

```json
{ "latitude": 1.9000015, "longitude": 9.800003, "timezone": "GMT",
  "current_units": { "time": "iso8601", "interval": "seconds",
    "european_aqi": "EAQI", "pm2_5": "μg/m³", "pm10": "μg/m³" },
  "current": { "time": "2026-10-04T12:00", "interval": 3600,
    "european_aqi": 16, "pm2_5": 3.0, "pm10": 5.0 } }
```

Ajusta la coordenada a la rejilla (0,1°), `time` llega **sin zona** aunque se
pida GMT, el error es `{ "error": true, "reason": … }` y el CORS está abierto
(`access-control-allow-origin: *`). Málaga dio 28 y Douala 21 a la misma hora.

**Seis tramos, no cinco.** El AQI europeo oficial tiene seis; el sexto,
"Extremadamente mala" (más de 100), no se funde con "Muy mala".

**Málaga gana aire.** No tiene lugar medido, pero su aire existe: se pide en el
centro de la ciudad y la tarjeta deja de decir "todavía no hay mediciones".
`verify:f25` acepta ahora las dos cosas.

**Lo curado dice que es curado.** "📋 Dato de referencia" bajo cada bloque de
métricas del perfil, y el aire curado como "Referencia del perfil", aparte del
vivo: ni están en la misma escala.

**Dos tropiezos de verificación.** `.first()` volvió a coger un nodo oculto (la
tarjeta del feed bajo el mapa): los scripts de aire filtran por visibles. Y el
Chromium de aquí no tenía fuente de emojis —🛰️ salía como un recuadro en las
capturas—; se instaló Noto Color Emoji en `~/.local/share/fonts`.

**Los pines del mapa no se movían, desde F2.3.** Comprobando el cierre en
producción, los marcadores seguían sobre Douala con el mapa ya movido. React
Compiler descartaba el `void tick` de su `useMemo` y memorizaba la proyección
solo por `entities` y `map`: se calculaban al cargar y nunca más. Comprobado
en el bundle y en un build de F2.6 —ya pasaba ahí—. Ahora `tick` es argumento
de la función que proyecta, y `verify:f41` mide que un pin viaje con el
arrastre. Ninguna verificación arrastraba el mapa.

**Fuentes por tema** para lo que sigue, probadas donde se pudo, en
@docs/08_DATOS_EN_VIVO.md. La calidad del agua no tiene fuente mundial en vivo.

---

## 2026-10-04 — Diagnóstico y cierre post-demo

**El diagnóstico.** Lint y typecheck limpios, Pages en verde, la demo abre
feed, mapa y entidad sin sesión, y la base sigue íntegra (14 entidades, 25
métricas). **11 de 12 verificaciones en verde.**

**`verify:f15` suponía el estado de la base**, contra la regla de F2.6: tras
doce golpes de scroll buscaba la publicación sembrada más antigua, y con 77 en
la base el scroll pasaba de largo. Ahora baja hasta ver el pie "No hay más
publicaciones", que con 28 sembradas prueba que se cargó más de una página.

**Higiene.** El autor borró las cuentas de prueba (había 29 de 31 perfiles). Las
capturas regeneradas por el diagnóstico se descartan, y el tag
`v0.2.1-demo-completa` se queda en `8bb2670`: lo que vino después es
documentación.

**Recuentos que no cuadraban.** Hay **doce** scripts de verificación, no trece;
el número iba uno por encima desde F2.4. Corregido en el plan.

**La bitácora pesaba 103k** y el arranque de sesión 176k, por encima del
límite de 150k. Se archiva y la regla queda en AGENTS.md.

**Lectura libre, cuenta para participar.** Buscar, el perfil ajeno y el
detalle de una publicación pasan a públicos: son lo que se comparte por enlace.
`(tabs)` queda solo con el perfil propio. Fallo de F2.6 de paso: sin sesión, la
pestaña Inicio llevaba a la bienvenida. `verify:demo` lo recorre todo sin cuenta.

**Estado:** lint, typecheck y las doce verificaciones en verde.

**F4 documentada** en @docs/08_DATOS_EN_VIVO.md, con las APIs probadas: la
marca fuera de la app (F4.6) y el dato vivo con procedencia.

**Marca.** Los logos oficiales (lockup y tortuga-O, verde y blanco, con
transparencia real) están en `docs/design/brand/`, que es la fuente de verdad y
no se toca. `npm run brand:derivatives` saca los derivados a 3x de su tamaño en
pantalla: el lockup en la cabecera (32 px) y la bienvenida, la tortuga-O en la
carga, el favicon y los iconos de la webapp, con fondo blanco porque iOS rellena
de negro lo transparente. El export pasa de 5,4 a 5,9 MB.

---

## 2026-10-04 — F4.2: el mapa busca el mundo, y "Mi ubicación"

Adelantada como F4.1. El plan se renumeró: esta es F4.2 (absorbe la
geolocalización), los datos por categoría F4.3, y procedencia + OpenAQ, cron y
compartir con marca pasan a F4.4, F4.5 y F4.6.

**El contrato de Open-Meteo Geocoding**, comprobado antes de construir:

```json
{ "results": [{ "id": 2232593, "name": "Duala", "latitude": 4.04827,
  "longitude": 9.70428, "feature_code": "PPLA", "country": "Camerún",
  "country_code": "CM", "admin1": "Región del Litoral", "admin2": null,
  "population": 1338082, "timezone": "Africa/Douala" }] }
```

Nombres **en español** ("Douala" → "Duala"), sin coincidencias **no hay clave
`results`**, un carácter vuelve vacío, CORS abierto y **sin geocodificación
inversa**: tu punto se llama "Tu ubicación". El zoom sale del `feature_code`
(país 5, región 6,5, ciudad 10–11).

**Privacidad.** La ubicación vive en memoria. Ni base ni dispositivo: del feed
se guarda `mi-ubicacion`, no las coordenadas, y al volver se re-pide solo si el
permiso sigue concedido. Hacia Open-Meteo sale redondeada a dos decimales
—también el aire de cualquier punto—: la rejilla es de 0,1° y no cambia nada.
El aviso va **antes** del diálogo del navegador. `verify:f42` lo comprueba.

**Nunca sin permiso.** `permissions.query` decide la primera carga sin abrir
el diálogo; el diálogo solo sale al pulsar. Denegado: un aviso y nada se mueve.

**Un fallo del script, no del producto:** el paso de "permiso denegado"
empezaba con la tarjeta de Monte Alén abierta del paso anterior.

---

## 2026-10-04 — F4.3: cada capa su dato, lenguaje llano y la contraseña

**Contratos, comprobados antes de construir.**

```json
// Open-Meteo Forecast · current=soil_moisture_0_to_1cm (Bata)
{ "latitude": 1.8629, "longitude": 9.8013, "elevation": 24.0,
  "current_units": { "soil_moisture_0_to_1cm": "m³/m³" },
  "current": { "time": "2026-10-04T14:45", "interval": 900,
    "soil_moisture_0_to_1cm": 0.160 } }
// GBIF · occurrence/search?geoDistance=1.86,9.77,10km&facet=speciesKey…
{ "count": 2792, "results": [], "facets": [{ "field": "SPECIES_KEY",
  "counts": [{ "name": "2494058", "count": 63 }] }] }
```

Suelo cada 15 min, en volumen (0,16 = 16 %); **en el mar, 0 con elevación 0**,
y se dice "aquí es mar". GBIF sin clave y con CORS; las especies son las
entradas del facet (tope 1.000: "más de 1.000"). **`hasGeospatialIssue=false`
es obligatorio**: sin él, el 0,0 del océano tiene 1,4 millones de registros.

**La leyenda elige, no apaga.** Con interruptores, tocar "Suelo" para ver su
dato escondía el suelo. `verify:f23` y `verify:demo` se ajustaron.

**Lenguaje para 12 años, regla en AGENTS.md.** Palabra primero, cifra después,
ⓘ al lado y nunca dentro de otro pulsable (el bloque del aire del feed dejó de
ser un enlace entero; el perfil tiene su propio botón). Las escalas sin bordes
repetidos: "0 a 20, 21 a 40", porque la app cuenta el 20 como Excelente.

**Contraseña: tres causas, dos arregladas.** El `redirectTo` era el origen sin
el subpath, y no había pantalla de destino: ahora `/restablecer`. La tercera
es de Supabase: **su correo integrado solo entrega a direcciones del equipo, 2
por hora** (documentación oficial). Hace falta SMTP propio, y Resend y
compañía piden dominio verificado. El enlace PKCE solo vale en el navegador
que lo pidió. `verify:f43` intercepta el envío —para no gastar el cupo— y
cambia la contraseña de verdad.

**Tropiezos de la prueba:** `TextField` no asocia su etiqueta al campo —se usa
el `placeholder` o un `accessibilityLabel`—, y el error con "after N seconds"
llega con un código que ya tenía mensaje genérico: ahora se mira antes.

---

## 2026-10-17 — F4.7: comentarios y compartir

Encargo del autor: completar el vocabulario de Instagram del feed reutilizando
lo que ya funcionaba (likes optimistas, RLS de posts, el chat, la pasada
visual de F4.6b). Renumerado: lo que era F4.7–F4.9 pasa a F4.8–F4.10.

### Decisiones

- **El número de comentarios no es una columna.** El encargo pedía columna con
  trigger "o lo que ya funcione"; lo que funciona son los "me gusta", contados
  con un agregado de PostgREST en la misma consulta. Se hace igual: sin
  trigger que mantener ni número que se pueda desincronizar.
- **Sin tiempo real en comentarios.** El canal del chat es genérico, pero
  reutilizarlo no sale gratis: obliga a meter una tabla **pública** en la
  publicación de Realtime y a abrir un canal por cada visitante que lee, con
  cuenta o sin ella. Se cargan al abrir y lo propio aparece al instante. Si los
  comentarios se convierten en conversación, se replantea.
- **La ruta es `/publicacion/[id]`** y `/post/[id]` redirige: los enlaces que
  ya se compartieron siguen funcionando. El detalle y el enlace compartido son
  la misma pantalla —la publicación con sus comentarios—.
- **Borrar, con confirmación en la fila** ("···" → "Sí, borrar"), no con un
  diálogo del sistema, que en web no existe. Lo ofrece la app a quien RLS deja:
  autor del comentario o de la publicación.
- **Compartir abre una hoja**, como Instagram: dentro, "Enviar por mensaje" a
  las conversaciones **aceptadas** (una a una; varias a la vez, al backlog);
  fuera, "Compartir en otras apps" solo si el navegador tiene Web Share —en un
  escritorio no la hay y el botón no se enseña— y "Copiar enlace" siempre.
- **La publicación compartida es un mensaje con texto.** El `check` de
  `messages` exige cuerpo, así que lleva "Publicación compartida" y
  `shared_post_id`: la bandeja enseña ese texto de vista previa, la burbuja la
  mini-tarjeta, y si la publicación se borra (`on delete set null`) queda el
  texto. La mini-tarjeta es blanca con borde en los dos lados: es contenido,
  no lo que escribe quien la envía.
- **Sin la `009` no se rompe nada**, como el feed sin la `007`: cada consulta
  que la necesita lo detecta por el error de PostgREST y se repite sin ella.
  Con dos migraciones opcionales en el feed ya no vale cualquier `PGRST200`:
  se mira **qué** relación falta.

### Notificaciones: la campana

Encargo añadido a la misma tarea, y en la misma `009` (no estaba aplicada).

- **Las escribe la base, no la app.** Un trigger por acción (seguir, "me
  gusta", comentar, enviar una publicación por mensaje) llama a `notify()`.
  Si las creara el cliente, cualquiera podría fabricarlas con la clave
  anónima; sin política de INSERT, no hay por dónde.
- **`notify()` sin EXECUTE para `anon` ni `authenticated`.** Supabase lo da por
  defecto a toda función nueva de `public`: con un `revoke … from public` a
  secas, cualquiera la habría llamado por RPC y notificado a quien quisiera.
  `verify:f47` lo prueba.
- **Dedupe:** el mismo actor, tipo y publicación no se repite en 24 h; en
  comentarios, 10 minutos —cada uno es contenido nuevo, pero una ráfaga se lee
  como una—. Tampoco se notifica con un bloqueo de por medio.
- **Compartir avisa al autor de la publicación**, sin decirle a quién se
  envió: la conversación es privada.
- **Tiempo real, aquí sí:** reutiliza el canal del chat, y la tabla es privada
  —Realtime aplica su RLS—, así que no abre nada a quien lee sin cuenta. Es lo
  que en los comentarios no salía barato.
- **Abrir la pantalla las marca todas leídas**; las filas guardan cómo
  llegaron, para que "Nuevas" se vea en esa visita.
- Los mensajes **no** van a la campana: tienen su bocadillo. Push reales, al
  backlog (post-F3).

### OG tags

Genéricas de OVENG en `+html.tsx` y en `public/404.html`, por donde entra en
Pages el enlace de una publicación. Por publicación (su texto y su foto) **no
se puede en Pages**: los rastreadores no ejecutan JavaScript y la ruta no
tiene HTML propio. Llega con un servidor (F4.9 o una función en el borde;
@docs/07_CRECIMIENTO.md).

### Verificación

`verify:f47` está escrito —comentarios, compartir y notificaciones— y **no se
ha pasado**: necesita la `009`, que se
aplica a mano. Sin ella, `verify:f15`, `verify:f46`, `verify:mvp` y
`verify:demo` en verde, y probado en el navegador lo que no la necesita: el
enlace en frío sin cuenta (entra por el 404 y aterriza en la publicación), la
hoja sin cuenta, "Copiar enlace" con su aviso, el id que no existe y la
redirección de `/post/`. Tres verificaciones cambian de localizador, no de
intención: el detalle ya no dice "Los comentarios llegan pronto" sino
"Comentarios", y la ruta es `/publicacion/`.

De paso: `verify:mvp` deja su publicación en el feed público hasta que corre la
limpieza con la clave (borra el perfil, y la publicación cae en cascada). Sin
la clave exportada, se queda a la vista.

---

## 2026-10-17 — Cierre: latido anti-pausa y editar perfil

Dos arreglos, sin funcionalidad nueva.

### Supabase se pausó, y con él la app entera

**Causa.** El plan gratuito de Supabase **pausa un proyecto tras unos siete
días sin actividad**. Esta semana pasó: sin visitas ni sesiones de trabajo, el
proyecto quedó pausado y la demo publicada se quedó sin nada que leer —feed,
mapa, perfiles, todo sale de ahí—. El autor lo reanudó a mano desde el
dashboard. Durante una fase sin código (F3 son conversaciones) es justo lo que
va a volver a pasar.

**Remedio.** `.github/workflows/keepalive.yml`: cada dos días (06:17 UTC; un
minuto suelto porque en punto GitHub retrasa los cron) hace
`GET /rest/v1/entities?select=slug&limit=1` con la clave publicable de
Variables, la misma que lleva el bundle. Es una lectura pública y legítima
—lo que pide cualquier visitante al abrir el mapa—, sin secretos nuevos. Si no
responde 200 con una fila, **el job falla**: GitHub avisa por correo, y uno se
entera por ahí y no por la app caída. Dos días deja margen para que fallen dos
latidos seguidos antes de la pausa.

**Lo que no cubre.** GitHub **desactiva los cron de un repositorio sin
actividad durante 60 días** (avisa por correo antes). Mientras haya commits no
pasa; si el repositorio se queda quieto dos meses, hay que reactivarlo en
Actions. Y si el proyecto ya está pausado, el latido no lo despierta —eso
solo se hace desde el dashboard—: falla y avisa.

### Editar perfil por URL directa

El bug anotado en F4.6b: abierta con la URL, la pantalla se pintaba antes de
que llegara el perfil y el formulario inicializaba sus campos vacíos, que ya no
cambiaban. Ahora la pantalla enseña "Cargando tu perfil…" hasta tener el
perfil y solo entonces monta el formulario (`EditProfileForm`, con `key` por
cuenta), que nace relleno. `verify:f13` lo recorre recargando
`/editar-perfil`; contra el código anterior da tres fallos (nombre, biografía
y aviso), así que la comprobación caza el bug.

### Las cuentas de prueba se recogen solas

Cada script de verificación y de capturas llama a `preCleanTestUsers()`
(`scripts/lib/test-users.mjs`) **antes de crear nada**: lo que dejó una batería
cortada a mitad se borra al empezar la siguiente. `cleanup:test-users` usa las
mismas funciones y queda como herramienta de emergencia, con su simulacro.

**La clave sigue solo en el shell.** Borrar de `auth.users` exige
`service_role`, y esa clave no entra en `.env` —la limpieza se niega si la
encuentra ahí—. Se exporta una vez por terminal antes de la batería. Sin ella,
o con una clave pública por error, la verificación lo dice ("Limpieza previa
omitida") y sigue: no poder barrer no es motivo para no verificar.

**Y también al terminar** (`finishTestRun(código)`, en lugar del
`process.exit` final): una verificación que acaba bien no deja **ninguna**
cuenta @ovengtest.dev, no solo ninguna acumulada. Sale con el mismo código:
limpiar no cambia el resultado. La limpieza previa se queda porque un script
que se corta a mitad (Ctrl+C, un error al preparar) no llega a su final, pero
el siguiente siempre llega a su principio. El precio de las dos es que **dos
baterías a la vez se pisan**.

`npm run verify:all` pasa las dieciocho con un solo build y termina
consultando `auth.users`: falla si alguna verificación falla o si queda una
sola cuenta de prueba.

Probado sin clave (avisa y pasa), con la clave pública (avisa y pasa) y con un
cliente simulado de 450 usuarios en tres páginas: lista los 150 de prueba, no
toca ninguno real, vacía su storage y se niega a borrar un correo ajeno. El
borrado contra Supabase real necesita la clave, que esta sesión no tiene.

---

## 2026-11-08 — Incidente: registro roto en el proyecto de Supabase nuevo

**Causa.** El proyecto de Supabase se reconstruyó desde cero y el nuevo trae
**"Confirm email" activado por defecto**. El anterior lo tenía desactivado
desde F1. Las migraciones y los seeds reconstruyen el esquema y los datos, pero
**no** la configuración de Auth, que vive en el dashboard. Con la confirmación
activada, el registro no devuelve sesión y el correo integrado solo entrega al
equipo del proyecto.

**Remedio.** El autor la desactivó en el dashboard.

**Para que no se repita.** Checklist de Auth (Confirm email OFF, Site URL y
Redirect URLs, y `verify:auth` para comprobarlo) en
[01_ARQUITECTURA.md](01_ARQUITECTURA.md#checklist-de-auth-al-crear-o-reconstruir-el-proyecto-de-supabase).
Se repasa entera cada vez que se crea o se rehace un proyecto.

**La batería tras la reconstrucción.** Con "Confirm email" activado, 1 de 19;
desactivado, 17 de 19 en la pasada del autor y 18 de 19 en la siguiente. El
único fallo que se repitió es de la **prueba**, no de la app: `verify:f42`
exigía que «monte» devolviera lugares de España, Francia o EE. UU., y
Open-Meteo ha cambiado su orden (ahora Colombia, México, Uruguay). Ahora
comprueba la forma —«nombre, región, país»— y no el país. El segundo fallo de
la pasada del autor no se reprodujo.

**El deploy, pendiente.** Cambiar las *Variables* del repositorio no
redespliega: Pages siguió sirviendo un bundle con el proyecto viejo
(`xkglhfeqfpxjzkxrolom`) y la demo daba "no hay conexión". Se arregla con
cualquier push a `main` o `gh workflow run deploy.yml`, y se comprueba en el
bundle publicado. **Va en la checklist**: tras cambiar las Variables, redesplegar.

---

---

## 2026-11-08 — F5.0: auditoría senior pre-v1

Encargo del autor: auditar la demo publicada contra el norte **"el Instagram
de las causas y amantes del medioambiente"** (añadido a AGENTS.md y a
00_VISION.md) y, después, corregir. El informe con cada hallazgo, su gravedad
y su estado es `docs/auditoria-v1.md`; aquí solo las decisiones.

### Decisiones

- **Medir antes de opinar.** `capture:f50` (todas las rutas × móvil y
  escritorio × con y sin sesión, consola, peticiones y red lenta) y
  `journey:f50` (el recorrido de una persona nueva y los casos feos) quedan en
  el repositorio: la siguiente auditoría compara con los mismos números.
- **Pines que se tapan: se separan, no se agrupan.** Con catorce pines, una
  burbuja con número esconde nombres y obliga a un toque más; separarlos en
  corro deja cada uno tocable y vuelven a su sitio al acercarse. Agrupar se
  replantea cuando haya cientos.
- **Mapa sin botón de cuenta.** No correspondía a nada del mapa; la cuenta está
  en Perfil y en cada acción que la pide. `verify:f23` cambia de intención en
  ese punto: comprueba la pestaña Perfil, no el botón.
- **Encuadre por límites, no por centro.** El centro fijo dejaba Malabo fuera
  en un móvil. `verify:f42` ya no exige "2,10 N · 9,90 E" sino un centro dentro
  del país.
- **Atribución del mapa propia**, en una línea fija: el control de MapLibre
  quedaba debajo de la tarjeta, y OSM exige que se vea.
- **MapLibre se carga al abrir el mapa** (`import()` dinámico) y su worker se
  copia en `postinstall` a `public/vendor/maplibre/` (no se commitea).
- **Feed vacío: datos de zona primero.** La regla de no encabezar el feed con
  datos protege a las publicaciones; sin ninguna, el dato es lo único útil.
  Al final de un feed corto, "Estás al día" y adónde ir, en vez de "No hay más
  publicaciones".
- **El id de quien mira sale de la sesión, no del perfil.** Con `profile.id`
  cada pantalla pública se cargaba dos veces.
- **`textMuted` pasa AA** (#9AA4B2 → #6B7480): lo usa la línea de procedencia.
- **Migración `010` escrita, sin aplicar**: `verified` solo desde el servidor y
  topes en los textos de `profiles`. Es lo único de seguridad que no podía
  esperar a abrir a desconocidos.
- **Ningún botón se llama igual que el central de la barra.** "Crear
  publicación" en el feed vacío chocaba con él: confunde al lector de pantalla
  y tumbaba `verify:ui` y `verify:f14` con la base vacía.

---

## 2026-11-08 — F5.1: perfil a nivel Instagram e iniciativas de la comunidad

### Por qué no se podía poner foto ni bio

**Causa.** `handlePickAvatar` ponía "Subiendo…" **antes** de abrir la galería.
En web, `expo-image-picker` solo se entera de que la galería se cerró sin elegir
si el navegador emite `cancel`, y los navegadores integrados (WhatsApp,
Instagram) y los iOS antiguos no lo emiten: la promesa no se resolvía nunca, el
botón se quedaba en "Subiendo…" y, como Guardar espera a la subida, **tampoco se
podía guardar la bio**. La única cuenta real del proyecto nuevo no tenía ni bio,
ni avatar, ni un solo archivo en Storage. Storage estaba bien (buckets de la 002
correctos, la subida funcionaba en Chromium).

**Remedio.** La galería se abre sin marcar nada; "Subiendo…" solo durante la
subida. `verify:f51` lo prueba y, pasado contra la demo publicada con el código
viejo, **falla** en ese punto: la prueba caza el fallo.

### Decisiones

- **Tocar el avatar lo cambia**, en el perfil propio y en la edición (con su
  insignia de cámara, o un "+" si no hay foto). La foto se **recorta cuadrada**
  al centro: en web la galería no recorta.
- **Bio de 150, como Instagram**, con contador siempre visible. La `010` (aún
  sin aplicar) baja de 160 a 150 a juego.
- **Iniciativas: solo eso.** Lugares y empresas siguen curados, y lo impone la
  política, no la app. Tres al día, sin enlaces, sin verificar.
- **Quien la crea la administra, y no se reclama.** Con el claim abierto de
  F4.4, cualquiera podría quedarse con una iniciativa ajena. Tampoco puede
  dejar de administrarla: se quedaría huérfana sin que nadie pudiera
  reclamarla.
- **"Quiero participar" es un chat, no una lista.** Abre (o reutiliza) la
  conversación con quien la administra desde hace más tiempo, con el mensaje
  **precargado y sin enviar**. Sin administradora no se enseña.
- **Sin la `011`, la app no ofrece crear** (comprueba la columna una vez). Se
  probó la cadena 001→011 en PGlite (Postgres en memoria, solo en el
  scratchpad) con 20 casos de RLS antes de entregarla.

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
