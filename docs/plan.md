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

## F4 — Datos en vivo

Dato ambiental vivo de cualquier punto del mundo, **con su procedencia
siempre a la vista**: Open-Meteo (modelo CAMS de Copernicus, sin clave) como
base mundial y OpenAQ (estaciones) donde haya una cerca. Objetivo, fuentes,
arquitectura híbrida y principios en **@docs/08_DATOS_EN_VIVO.md**.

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
      @docs/01_ARQUITECTURA.md; el SMTP propio necesita un dominio.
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
      propio después. Detalle en @docs/07_CRECIMIENTO.md.

## F5 — Camino a v1

El listón lo fija el norte de producto (AGENTS.md y @docs/00_VISION.md):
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
      lo que sale" de @docs/07_CRECIMIENTO.md. La hoja de compartir gana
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
      configuración está en la checklist de @docs/01_ARQUITECTURA.md.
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

## F6 — PWA instalable y camino a nativas

Diagnóstico, estado comprobado y plan completo en
**[F6_PLAN.md](F6_PLAN.md)** (se enlaza, no se importa). Cada fase se aprueba
antes de empezar; tiendas para el público, fuera de F6 y detrás del backlog
obligatorio.

- [x] **F6.0 auditoría de estado y plan PWA + nativas** — sin código.
      Supabase **estaba pausado** (NXDOMAIN, keepalive en rojo desde el
      29-nov aunque corría); restaurado por el autor. 001–015 comprobadas
      contra la base; restos de prueba aún a la vista; JS de Android e iOS
      compila, nunca un build nativo. `verify:all` **21/23** sin residuo:
      `f14` es defecto de la prueba (`.first()` coge una foto oculta del
      feed) y `f43` es real e intermitente (el router vuelve a escribir el
      `token_hash` en la URL). Clasificados en F6_PLAN.md §1.2.
- [ ] **F6.1** base viva (latido reforzado, limpieza, selector de `f14`,
      parches SDK 57, notas de F5 al archivo). El token de `f43`, hecho en
      F6.2.
- [x] **F6.2 PWA instalable completa** (junta F6.2–F6.4 del plan y el rojo
      de `f43`) — manifest blanco con `id`, iconos de la tortuga-O blanca
      sobre verde (192, 512, **maskable** 512, táctil 180: el mismo en iPhone
      y Android), meta de iOS en `index.html` y `404.html`. **Service worker**
      generado tras el export (`scripts/build-sw.mjs`): carcasa precacheada,
      HTML red primero, nada fuera del origen; **«Hay una versión nueva ·
      Actualizar»**; **«Sin conexión»** llana con «Reintentar» (y
      `offline.html` de último recurso). **Invitación** solo en el feed:
      botón en Chrome/Android, gesto de Safari en iPhone, 14 días tras la ×,
      nunca ya instalada. **iPhone instalada:** «Entrar» y el feed dicen que
      hay que entrar una vez; recuperar contraseña avisa de que el enlace se
      abre en Safari. **`f43`:** el token sale de la URL por el router (el
      `replaceState` lo deshacía expo-router). Verificado con
      `npm run verify:f62` (manifest servido, iconos, SW, cero errores de
      instalabilidad de Chrome, nada de terceros en caché, sin red, versión
      nueva, invitaciones, token y enlaces en frío) y `verify:all` **23 de
      24** sin residuo: `f43` en verde, `f14` sigue rojo (la prueba). Lighthouse
      12 ya no tiene categoría PWA. Capturas en `docs/verificacion/f62/`.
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
- **Correo con Resend y la plantilla con `token_hash`** (checklist de Auth).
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
