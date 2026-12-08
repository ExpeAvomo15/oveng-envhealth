# Archivo del plan — F4 y F5

Las fases F4 (datos en vivo, hasta F4.7) y F5 (camino a v1, tag `v1.0`) tal
como estaban en [plan.md](../plan.md) al archivarse en F6.1 (2026-12-06),
**íntegras**. Se enlaza, **nunca se importa con `@`**. Las tareas de F4 que
siguen abiertas (F4.8–F4.10) están también, resumidas, en el plan vivo.

---

## F4 — Datos en vivo

Dato ambiental vivo de cualquier punto del mundo, **con su procedencia
siempre a la vista**: Open-Meteo (modelo CAMS de Copernicus, sin clave) como
base mundial y OpenAQ (estaciones) donde haya una cerca. Objetivo, fuentes,
arquitectura híbrida y principios en **../08_DATOS_EN_VIVO.md**.

**Va después de F3**, porque la validación puede cambiar su tamaño.
**Excepción: F4.1** puede adelantarse a F3: enseñar el aire real de la casa de
quien escucha, y no un dato de ejemplo, cambia las conversaciones. Por la misma
razón el autor adelantó también F4.2 y F4.3.

**Renumerada cinco veces** (2026-10-04 a 2026-10-17) al entrar F4.4–F4.7:
procedencia + OpenAQ, cron y compartir con marca son hoy F4.8, F4.9 y F4.10.

- [x] **F4.1 pieza mínima** — aire en vivo de Open-Meteo (modelo CAMS de
      Copernicus) en la tarjeta de zona del feed, en el mapa —el **centro del
      encuadre**, así que moverlo a Douala o a Sevilla cambia el dato— y en el
      perfil de cada lugar, con el curado debajo como referencia. Cada dato dice
      de dónde sale: "🛰️ Estimación satelital Copernicus · hace X min" o
      "📋 Dato de referencia". Escala: **AQI europeo**, con sus seis tramos
      oficiales. Caché por celda de 0,1° durante 30 min; si la API falla, el
      dato curado con su etiqueta. Málaga, sin lugar medido, gana aire en vivo.
      Sin servidor ni migración, y todo se ve sin cuenta.
      Verificado con `npm run verify:f41`: la API para Bata y Málaga, la tarjeta
      del feed coincidiendo con la API, el mapa cambiando al moverlo con **una**
      petición por arrastre y la caché al volver, el perfil de Monte Alén con
      aire vivo y referencia, y la API **bloqueada** cayendo al curado sin
      errores. Capturas en `docs/verificacion/f41/`. Las trece verificaciones
      del repositorio en verde.
      **De paso, un fallo de F2.3:** los pines del mapa no se movían al
      arrastrar ni al hacer zoom —React Compiler memorizaba su proyección sin el
      contador de movimiento—. Arreglado y vigilado por `verify:f41`.
- [x] **F4.2 mapa mundial: búsqueda de lugares y "Mi ubicación"** — el
      buscador del mapa busca a la vez **entidades de OVENG** y **lugares del
      mundo** (Open-Meteo Geocoding, sin clave, en español, con región y país),
      con debounce de 400 ms y estados de carga, vacío y error. Elegir un lugar
      vuela el mapa a un zoom según su tipo y la tarjeta enseña su aire en vivo
      **con su nombre**. Botón **"Mi ubicación"**: pide permiso solo al
      pulsarlo, marca "Estás aquí" y enseña tu aire; si se deniega, un aviso y
      el mapa no se mueve. La primera carga centra en tu zona **solo si ya diste
      permiso antes** (consulta sin abrir el diálogo). En el feed, **"Usar mi
      ubicación"** en el selector de zona. La ubicación no se guarda en la base
      ni en el dispositivo —se recuerda la elección, no las coordenadas— y sale
      hacia Open-Meteo **redondeada a dos decimales**; se dice antes de pedir el
      permiso. Sin geocodificación inversa en Open-Meteo: es "Tu ubicación".
      Solo web: en nativo haría falta `expo-location`.
      Verificado con `npm run verify:f42`, con la ubicación simulada: Duala
      encontrada en una sola petición y con su aire coincidiendo con la API,
      "monte" en los dos grupos, "No encontramos ese lugar", primera carga sin
      permiso en Guinea Ecuatorial y con permiso en Málaga, la coordenada
      redondeada, "Mi ubicación" concedida y denegada, y el feed con su
      ubicación persistiendo sin coordenadas. Capturas en
      `docs/verificacion/f42/`. Las catorce verificaciones del repositorio en
      verde.
- [x] **F4.3 dato vivo por categoría, lenguaje llano y recuperar contraseña**
      — la leyenda del mapa **elige** una capa (antes la apagaba) y la tarjeta
      enseña su dato: **suelo** en vivo (Open-Meteo, "Seco/Normal/Húmedo" y %),
      **biodiversidad** en vivo (GBIF, observaciones y especies en 10 km),
      **agua** como dato de referencia del lugar medido o, si no hay, "Aún no
      hay datos de agua en vivo"; energía y residuos **cuentan** entidades sin
      inventar dato. El perfil de un lugar suma "Suelo ahora" y "Naturaleza
      cerca" con la referencia curada debajo. **Lenguaje para 12 años:** palabra
      primero, cifra después y un ⓘ con explicación en cada término técnico
      (`InfoButton`, textos en `src/lib/explainers.ts`). Nuevas reglas: en
      AGENTS.md la del lenguaje, y en 08_DATOS_EN_VIVO.md el **criterio de
      fuentes** (mundial, pública y sin clave).
      **Contraseña:** el enlace volvía a `https://expeavomo15.github.io`, sin el
      subpath, y no existía pantalla que lo recogiera. Ahora vuelve a
      `/restablecer`, que canjea el enlace (PKCE, evento `PASSWORD_RECOVERY`),
      pide la nueva dos veces (mínimo 8, mostrar/ocultar) y deja la sesión
      iniciada; enlace caducado y "abierto en otro navegador" se dicen. Tras
      enviar, aviso honesto y reenvío con cuenta atrás. **La causa de que el
      email no llegue es de Supabase:** su correo integrado solo entrega a
      direcciones del equipo, dos por hora. Pasos para el dashboard en
      ../01_ARQUITECTURA.md; el SMTP propio necesita un dominio.
      Verificado con `npm run verify:f43`: las tres fuentes para Bata y Málaga,
      cada capa contra su API, el agua honesta en Nairobi, cada ⓘ, las fuentes
      bloqueadas, el perfil, el `redirect_to` correcto, los estados del enlace y
      el cambio real de contraseña entrando luego con la nueva. El correo real
      no se envía en la prueba para no gastar el cupo. Capturas en
      `docs/verificacion/f43/`. Las quince verificaciones del repositorio en
      verde.
- [x] **F4.4 feed denso, Turismo Verde y Empleo** — modelo LinkedIn: solo
      hay cuentas de personas y las entidades son **páginas** que administran
      (claim al instante, por ahora). Ofertas de empleo con el chip **Empleo**,
      "Lugares" pasa a **Turismo Verde**, publicaciones etiquetadas en un
      lugar y feed a sangre. Migraciones `005`–`007` y `seed:jobs` (ofertas de
      ejemplo, marcadas). Verificado con `npm run verify:f44` contra la base
      real, RLS en los dos sentidos incluida. Detalle en el
      [archivo de notas](notas-archivo-post-demo.md#2026-10-04--f44-feed-denso-turismo-verde-y-empleo).
- [x] **F4.5 Turismo Verde orientado a ubicación** — `/turismo-verde`: "¿Dónde
      quieres disfrutar de la naturaleza?", lugares **por distancia** (150 km)
      con "Cómo llegar" a Google Maps, "Cerca de mí" y un vacío honesto que
      invita a proponer un rincón. 13 lugares nuevos en el seed, sin métricas.
      Verificado con `npm run verify:f45`. Detalle en el
      [archivo de notas](notas-archivo-post-demo.md#2026-10-04--f45-turismo-verde-por-ubicación).
- [x] **F4.6 chat 1 a 1** — solo texto, con **solicitud** como Instagram
      (Aceptar o Rechazar, sin avisar del rechazo), **bloqueo** en los dos
      sentidos, **no leídos** y **tiempo real**. El bocadillo 💬 en la cabecera,
      junto a cada autor y en cada perfil. Migración **`008`**: toda la
      privacidad la impone RLS, y Realtime respeta esas políticas. Verificado
      con `npm run verify:f46` (un tercero no lee ni escribe, tiempo real entre
      dos sesiones en 0,8 s). Detalle en el
      [archivo de notas](notas-archivo-post-demo.md#2026-10-06--f46-chat-1-a-1).
      **Denunciar mensajes y moderación son OBLIGATORIOS** antes de abrir al
      público general (ver backlog).
- [x] **F4.6b pasada visual: "Instagram en verde"** — solo presentación,
      sin lógica, rutas ni RLS: patrones de Instagram con la paleta, Inter y
      radios de OVENG. Auditoría de 24 pantallas antes y después
      (`npm run capture:f46b`, `docs/verificacion/f46b/`); se tocó solo lo
      desalineado: chat y Solicitudes, perfiles, Buscar y el detalle de
      publicación. Mapa, Turismo Verde, Empleo y entidades conservan su
      estructura. Las dieciocho verificaciones en verde. Detalle en el
      [archivo de notas](notas-archivo-post-demo.md#2026-10-17--f46b-pasada-visual-instagram-en-verde).
- [x] **F4.7 comentarios y compartir** — migración **`009`**: `comments`
      (lectura libre, comentar en nombre propio, borra su autor o el de la
      publicación, nadie edita; el número es un agregado como los "me gusta")
      y `messages.shared_post_id`. La publicación vive en
      **`/publicacion/[id]`**, pública y en frío por el `404.html` (`/post/`
      redirige): comentarios cronológicos, barra "Añade un comentario…" con
      publicación optimista, "···" para borrar. En el feed, el 💬 con el número
      real y "Ver los N comentarios". Compartir abre una hoja: **enviar por
      mensaje** a una conversación aceptada (mini-tarjeta tocable), Web Share
      donde existe y "Copiar enlace". Sin tiempo real en comentarios y OG tags
      solo genéricas (decisiones en notas). Sin la `009` la app no se rompe:
      `verify:f15`, `f46`, `mvp` y `demo` en verde sin ella.
      **Notificaciones** (en la misma `009`): la campana de la cabecera, con
      contador en tiempo real, y `/notificaciones` con filas a lo Instagram
      ("Nuevas" y "Anteriores", miniatura de la publicación). Las crean
      triggers al seguir, dar "me gusta", comentar o enviar una publicación
      por mensaje: nunca a uno mismo, ni con un bloqueo, ni repetidas. Solo
      las lee y las marca su destinatario. Los chats siguen en su bocadillo.
      Verificado el 2026-11-08 sobre el proyecto de Supabase reconstruido, con
      la `009` aplicada: `npm run verify:f47` en verde (RLS en negativo,
      `notify()` sin RPC, comentarios, compartir por mensaje y la campana) y
      las diecinueve verificaciones de `verify:all` en verde. Capturas en
      `docs/verificacion/f47/`.
- [ ] **F4.8 procedencia completa + OpenAQ** — lecturas con fuente, método,
      origen e instante (migración); OpenAQ donde haya estación; etiqueta del
      dato curado. OpenAQ pide clave: depende del criterio de fuentes de F4.3
      y del servidor de F4.9.
- [ ] **F4.9 cron en Railway** — lecturas horarias en Supabase: histórico, la
      clave de OpenAQ fuera del cliente y sin gastar una llamada por visita.
      Desbloquea la gráfica de evolución.
- [ ] **F4.10 compartir con marca** — **las tarjetas, hechas en F5.5**
      (iniciativas y publicaciones; falta la de una medición); la marca de
      agua pasa a la fase 2 con el vídeo, y queda lo de abajo de OG por ruta.
      Todo lo que sale de la plataforma lleva
      marca y camino de vuelta; dentro, el contenido queda limpio. Tarjetas 9:16
      para estados de WhatsApp (contenido, logo, dato y URL), marca de agua con
      la tortuga-O blanca **solo** al descargar o compartir una imagen como
      fichero, y OG tags por ruta. Las OG tags chocan con el SPA en Pages —los
      rastreadores no ejecutan JS y las rutas dinámicas entran por un 404—:
      entidades pre-renderizadas primero, función en el borde con dominio
      propio después. Detalle en ../07_CRECIMIENTO.md.

## F5 — Camino a v1

El listón lo fija el norte de producto (AGENTS.md y ../00_VISION.md):
**"OVENG es el Instagram de las causas y amantes del medioambiente"**. F5 pule
lo que hay contra ese listón antes de enseñarlo a desconocidos; no construye
funcionalidad nueva.

- [x] **F5.0 auditoría senior pre-v1 y correcciones** — auditoría con
      Playwright contra la demo publicada (`capture:f50`, `journey:f50`) y
      corrección de lo IMPORTANTE: mapa rediseñado (chips, pines separados,
      encuadre con Bioko, tarjeta plegable, atribución visible, worker sin 404,
      MapLibre fuera del bundle principal: 3,07 → 1,95 MB), lista de
      publicaciones en el perfil, feed vacío con salidas, ruta inexistente en
      español, contraste AA, peticiones duplicadas fuera. `verify:all` de 13 a
      **19 de 19**. Migración **`010`** (`verified` y topes de `profiles`)
      **escrita, sin aplicar**. Informe y veredicto en `docs/auditoria-v1.md`:
      **todavía no es v1** (red vacía, denunciar y moderar, `010`, SMTP con
      dominio propio). Pendiente de pulido: arranque en red lenta (fuentes TTF).

- [x] **F5.1 perfil a nivel Instagram e iniciativas de la comunidad** —
      **Perfil:** el fallo era que la app marcaba "Subiendo…" *antes* de abrir
      la galería; si el navegador no avisa de que se cerró sin elegir
      (integrados como WhatsApp, iOS antiguos), se quedaba así y bloqueaba
      Guardar: ni foto ni bio. Reproducido en la demo publicada. Ahora tocar el
      avatar lo cambia, la foto se recorta cuadrada, y la bio cuenta hasta 150.
      **Iniciativas:** "Crea tu iniciativa" en Buscar y en el perfil (nombre,
      qué hacéis, tema, zona con el buscador de lugares, foto), con
      «Creada por la comunidad», "Editar página" para quien la administra y
      **"Quiero participar"**, que abre una solicitud de chat con el mensaje
      precargado. Migración **`011`** (solo iniciativas, en nombre propio, tres
      al día, sin enlaces, administradora automática, no se reclaman)
      **escrita, sin aplicar**; probada con las anteriores en un Postgres en
      memoria. `verify:f51`: perfil en verde contra Supabase real; las
      iniciativas, **pendientes de aplicar la 011**.

- [x] **F5.2 iniciativas como eventos** — una iniciativa es una acción
      práctica con **día, hora y lugar** y sin dinero (00_VISION.md). El «+»
      ofrece Publicación o Iniciativa; formulario de evento con selector de día
      y hora del navegador, rechazos en llano (sin fecha o lugar, en el pasado,
      con pagos o enlaces); ficha con cuenta atrás, **mini-mapa estático** y
      «Cómo llegar» a Google Maps en las coordenadas exactas, **Unirme** con
      contador y caras, organizadora, «Ya celebrada»; recordatorios en la
      campana el día antes y ~3 h antes; «¿Dónde estás?» al registrarse y en
      Editar perfil; «Iniciativas cerca de ti» en Inicio y Buscar. Migraciones
      **`012`–`015`, escritas y sin aplicar**: nueva regla del **día de
      migraciones** (AGENTS.md, `docs/DIA_DE_MIGRACIONES.md`). `verify:f52`:
      sin migraciones en la base real y lo nuevo **simulado**; lo que falta,
      listado en ese documento.

- [x] **F5.3 sistema visual de Instagram en verde OVENG** — solo
      presentación, sin lógica, rutas, RLS ni migraciones. Nueva fuente de
      verdad visual en `docs/design/README.md` (los mockups pasan a
      históricos), con su regla 1: **la interfaz no decora** —blanco plano,
      hairlines #DBDBDB, cero sombras salvo lo que flota, sin degradados—.
      Tokens nuevos (texto #262626/#737373, superficies #EFEFEF, corazón
      #ED4956, radio 8), **fuente del sistema** en vez de Inter e iconos
      outline monocromos de Ionicons. Barra inferior sin etiquetas con Crear
      en cuadrado; cabecera con campana y mensajes; publicación con la
      anatomía de Instagram (foto cuadrada, "X Me gusta", pie en línea);
      Buscar con píldora y chips negros; perfil con avatar de 86 y **rejilla
      de 3 columnas**; módulos ambientales blancos; esqueletos que pulsan.
      Mapa, Turismo Verde, Empleo y fichas conservan su estructura con los
      tokens. Contraste AA medido: el gris secundario es #737373 porque el
      #8E8E8E pedido no pasa. Fuera `@expo-google-fonts/inter` y
      `expo-linear-gradient`. Capturas antes y después, móvil y escritorio, en
      `docs/verificacion/f53/` (`npm run capture:f53`).
      Verificado: lint y typecheck limpios y las **veintiuna** verificaciones
      en verde, con cuatro localizadores actualizados al nuevo acabado (la
      barra sin etiquetas se busca por nombre accesible; el `@usuario` ya no
      se pinta). **Sin comparativa con Instagram**: capturar Instagram exige
      cuenta y automatizar su web, así que esa comparación es manual (ver
      notas).

- [x] **F5.4 iniciativas: unirse, anuncio en el feed y perfil** — con una
      iniciativa la relación es **una: Unirme**; «Seguir» y «N seguidores»
      salen de su ficha y de Buscar (las empresas y lugares los conservan).
      **Crear una iniciativa la publica sola** en el feed de quien la
      organiza, reutilizando `posts.entity_id`: su foto —o, sin foto, un módulo
      plano con título, cuándo y dónde— y una barra con **«Unirme» ↔ «Te has
      unido»** optimista, sin salir del feed; a quien la organiza le pone
      «Organizas». **Perfil** (propio y ajeno): pestañas Publicaciones ·
      **Iniciativas**, con el filtro «Organiza» / «Participa», filas compactas
      con cuenta atrás y unidos, y vacíos en llano; «Guardados» solo en el
      propio. **Autocontenidas** (00_VISION.md): pegar un enlace avisa al
      momento —«Las iniciativas se organizan dentro de OVENG…»— al crear y al
      editar, y la `012` lo rechaza en la base. Migración **`016`, escrita y
      sin aplicar**: la iniciativa cae con su organizadora (antes quedaba
      huérfana y con aspecto de curada), su anuncio se retira con ella y las
      de la comunidad necesitan lugar; probada 001→016 en PGlite. Antes, el
      **día de migraciones** (010–015 aplicadas el 2026-11-15) dejó las
      pruebas al día (`0e51b62`). Verificado con `npm run verify:f54` contra la
      base real —crear desde el «+» con foto, el anuncio en mi feed y en
      «Siguiendo» de quien me sigue, «Organiza», otra cuenta se une desde el
      post y le sale en «Participa», ningún «Seguir», el enlace rechazado y RLS
      en negativo—; `verify:all` con **22**: veinte a la primera y `f22` y
      `f52` tras ponerlas al día (seguían una iniciativa y simulaban crear sin
      devolver el id). Capturas en `docs/verificacion/f54/` (con la demo
      publicada antes del cambio, en `00-*`).

- [x] **F5.5 compartir con marca: tarjetas OVENG** — la línea "marca en
      lo que sale" de ../07_CRECIMIENTO.md. La hoja de compartir gana
      **«Compartir tarjeta»** en la ficha de una iniciativa y en cualquier
      publicación (el anuncio de una iniciativa comparte la iniciativa, con el
      enlace a su ficha): una imagen dibujada en el navegador, **historia
      1080×1920** o **cuadrada 1080×1080**, con la foto —o el fondo de marca,
      verde plano con la tortuga-O blanca—, el título, «Sáb 22 nov · 10:00», el
      lugar, «@tú te invita» / «@tú organiza» / «Organiza @ella» sin cuenta, el
      lockup de OVENG y la URL entera (en dos líneas si hace falta). Una
      publicación lleva su foto o, sin ella, su texto grande, y su @. Se
      entrega como **archivo** con la Web Share API y el enlace en el texto;
      sin soporte de archivos, **se descarga y el enlace se copia** («Imagen
      descargada y enlace copiado»). Se dibuja al abrir la vista previa —Safari
      solo abre la hoja dentro del gesto— y un doble toque no comparte dos
      veces. «Copiar enlace» y «Enviar por mensaje» siguen. **OG estáticas**
      con el lockup a 1200×630 y tarjeta grande. Vídeo y marca de agua: fase 2
      (backlog). La **`016` está aplicada** (comprobado contra la base antes de
      empezar). Verificado con `npm run verify:f55` contra la base real: las
      ocho tarjetas guardadas tal cual, con su tamaño, la foto de verdad
      medida por píxel, el logo, el @, la fecha y la URL; archivo y enlace con
      archivos simulados; descarga y copia sin ellos (escritorio y Web Share
      solo de enlaces); títulos de 80 caracteres y sin foto; el enlace abre la
      ficha. `verify:all` con **23**: veintiuna a la primera; `f15` y `mvp`
      cayeron porque `verify:f55` no borraba sus publicaciones y, sin clave de
      servicio, sus pasadas llenaron la primera página del feed por encima de
      lo que esas dos siembran; ahora `f55` borra lo suyo y las dos pasan.
      Tarjetas y capturas en
      `docs/verificacion/f55/`.

- [x] **F5.6 cierre de v1: correo y veredicto** — **Recuperar contraseña
      funciona en producción, comprobado de punta a punta** con un buzón
      externo real: se pide en la demo, llega en 5 s, `/restablecer` canjea el
      enlace, se guarda la nueva y la antigua deja de entrar. Lo que lo rompía
      era la **Site URL** en `localhost:3000` desde la reconstrucción
      (corregida por el autor). **Resend no está activo** —el remitente sigue
      siendo Supabase— y la plantilla tampoco; el código ya acepta
      `?token_hash=` con `verifyOtp` (cualquier navegador o dispositivo), y la
      configuración está en la checklist de ../01_ARQUITECTURA.md.
      **Restos de prueba en producción:** la batería sin clave de servicio dejó
      perfiles, iniciativas y publicaciones de prueba a la vista; `verify:all`
      ya no arranca sin la clave (`--sin-clave` para saltarlo a sabiendas).
      `verify:f14` espera a que exista la publicación con imagen en vez de 6 s
      fijos. **Veredicto** en `docs/auditoria-v1.md`, con el listón del autor
      (v1 = lista para F3 con 20–30 personas de confianza): un solo bloqueante,
      **limpiar los restos con la clave** (5 min); moderación, privacidad,
      borrar cuenta y revisión de páginas, obligatorios antes de desconocidos.
      **Tag `v1.0`.** Verificado: el flujo de correo en producción,
      `verify:f43` con `token_hash` falso rechazado por Supabase y
      `verify:all` con 22 de 23 a la primera y `f14` en verde tras arreglarla.

- [x] **F5.7 fotos que se pueden poner, y el compositor a lo Instagram** —
      el autor no podía añadir una imagen a una publicación desde el móvil.
      **Causa:** en web, `expo-image-picker` espera a un permiso y abre un
      `<input>` con `display: none` mediante un clic **por código**; Safari de
      iPhone y los navegadores de WhatsApp e Instagram lo bloquean en
      silencio, y Chromium no, así que las pruebas pasaban. Reproducido contra
      la demo publicada bloqueando esas aperturas: el toque no abría nada.
      **Arreglo:** `ImagePickTarget`, un `<label>` con su `<input
      type="file">`: abre la galería el propio toque. Para la publicación, la
      portada de una iniciativa y la foto de perfil (que tenía el mismo fallo).
      **Compositor a lo Instagram:** la foto primero, en un hueco **cuadrado**
      a todo el ancho —el mismo recorte que en el feed—, «Cambiar imagen»
      debajo, la × encima y el texto como pie; sin teclado al abrir. Un
      formato ilegible (HEIC en Chrome) se dice al elegirlo. `verify:f14`
      bloquea ahora las aperturas por código, como Safari, y comprueba hueco y
      vista previa cuadrados; `f14`, `f13` y `mvp` en verde, y la portada y el
      avatar con una sonda local que no crea nada (`f51`/`f54` crean
      iniciativas, que sin la clave quedarían a la vista).

