# F6 — PWA instalable y camino a nativas

Auditoría de estado y plan propuesto (**F6.0**, 2026-12-06). **No implementa
nada**: diagnostica contra la demo publicada y la base real, y propone fases que
Expe aprueba una a una. Se enlaza desde @docs/plan.md y **no se importa con
`@`** (el arranque de sesión está en 147k de 150k caracteres).

Decisiones que este plan no reabre: Expo + React Native + TS + Supabase
`lutgqjvrxplwjrgtmvfg`; la web sigue en
`https://expeavomo15.github.io/oveng-envhealth/`; nativas con EAS en la nube
(sin Mac); sistema visual F5.3 intacto; lectura libre y cuenta para
participar; moderación obligatoria antes de tiendas para el público general.

---

## 1. Estado real (comprobado el 2026-12-06)

| # | Qué | Estado | Hecho comprobado |
| - | --- | ------ | ---------------- |
| 1 | Git | 🟢 | `main` = `origin/main`, árbol limpio, sin ramas ni *stash*. Último commit `11ca0c3` (F5.7). Tag anotado **`v1.0`** sobre `a9e5988`; **un commit posterior** (F5.7). `app.json` y `package.json` siguen en versión `0.0.1`. |
| 2 | Versiones | 🟡 | Expo SDK **57** (`expo` 57.0.24), React Native **0.86.3**, React 19.2.3, expo-router 57.0.22, TypeScript 6.0.3, Node **22.22.1**, npm 9.2. `expo-doctor`: 20/21, **siete parches de SDK 57 sin aplicar** (expo 57.0.34, expo-router 57.0.32…). Ya existe **SDK 58** (expo 58.1.1, RN 0.88). |
| 2b | Seguridad | 🟡 | `npm audit`: 18 avisos (2 críticos, 8 altos), **casi todos en herramientas de build** (`@expo/cli`→zod, `cross-spawn`, `shell-quote`, `node-forge`, `ws`, `source-map-js`), no en lo que descarga el navegador. Lo único que viaja al cliente: `query-string`/`decode-uri-component` dentro de expo-router (DoS con una URL malformada en el propio navegador; el arreglo pide expo-router 58). Typecheck y lint limpios. |
| 3 | Deploy | 🟢 | Último *Deploy web* en verde (15-nov, commit `11ca0c3`). La demo responde 200 y su bundle es F5.7 («Cambiar imagen», `token_hash`) apuntando a `lutgqjvrxplwjrgtmvfg`. El hash del bundle local difiere del publicado (entorno de build distinto); el contenido coincide. |
| 4 | **Supabase** | 🔴→🟡 | **Estaba caído.** El dominio del proyecto no resolvía (NXDOMAIN) y el **keepalive fallaba desde el 29-nov** (cuatro rojos seguidos; el último verde, el 27-nov). Expe lo restauró durante esta auditoría y la API responde. **El latido corría y aun así se pausó**: causa sin confirmar (ver §1.1). |
| 4b | Migraciones | 🟢 | Contra la base real, con la clave anónima: existen las tablas y columnas de **001–015** (`entity_follows`, `entity_admins`, `jobs`, `posts.entity_id`, `messages`, `comments`, `messages.shared_post_id`, `profiles.verified`, `entities.created_by`, `starts_at`, `initiative_participants`, `notifications.entity_id`, `public_profile_zones`). La **016** no se ve por REST (es una FK, un trigger y un `check`): F5.5 la comprobó aplicada el 15-nov y una pausa no toca el esquema; la consulta para confirmarlo está en §5. |
| 4c | **Restos de prueba** | 🔴 | **El único bloqueante de v1 sigue abierto.** A la vista de cualquiera: los perfiles `mvp_mwib0rnd`, `vecina_mwib0rnd`, `smtpmwi6q3iv` y `218536ju` (4 de 6) y la iniciativa **«Test»** (creada el 15-nov a las 21:15, después de F5.7: ¿la de la prueba en el iPhone?). Personas reales: `salva` y `salva_`. |
| 5 | verify:all | 🟡 | **21 de 23** contra la base restaurada (Expe, con la clave; log en `/tmp/verify-all.log` de WSL), **cero residuo** en `auth.users`. Rojos: `f14` (defecto de la prueba) y `f43` (defecto real e intermitente de la app). Ver §1.2. |
| 6 | Cabos sueltos | 🟡 | Ver §1.3. |
| — | Nativo | 🟡 | **Solo se ha probado en web.** Los bundles JS de Android (6,7 MB) e iOS (5,5 MB) **compilan** (`expo export --platform android/ios`); nunca se ha hecho un build nativo ni hay `eas.json`. |

### 1.1 Por qué se pausó Supabase con el latido funcionando

`keepalive.yml` leyó una entidad con éxito cada dos días hasta el 27-nov, y el
proyecto estaba pausado el 29. O el plan gratuito ya no cuenta como actividad
una lectura anónima mínima, o la pausa vino por otra vía. **No se puede saber
desde el repositorio**: Supabase suele mandar un correo al pausar con el
motivo. Consecuencias:

- **La demo estuvo una semana sin datos y nadie se enteró.** GitHub mandó el
  aviso del job fallido; nadie lo vio.
- Para F3 con 20–30 personas, y desde luego para tiendas, **el plan gratuito no
  es una base fiable**. Pro (~25 USD/mes) no pausa. Es decisión de Expe (§5).
- Mientras tanto, F6.1 endurece el latido (diario, y que escriba o llame a una
  función, que es actividad de base de datos, no solo de API).

### 1.2 La verificación en rojo

La ejecutó Expe en su terminal, con la clave de servicio, contra la base ya
restaurada: **21 de 23 en verde** y ninguna cuenta `@ovengtest.dev` de residuo.
El log no contiene ninguna clave. Los dos rojos, clasificados:

**`verify:f14` · «✗ la vista previa no es cuadrada: null» — defecto de la
prueba, no de la app. No es el fallo de F5.6 que vuelve.** Aquel era la espera
fija de 6 s tras publicar (paso 6/7, existencia de la publicación), y sigue
arreglado: en este log la publicación con imagen se guarda, se sirve (HTTP 200)
y su etiqueta es correcta. El rojo de hoy es una comprobación que añadió F5.7:

- Busca la vista previa con
  `[aria-label="Imagen de la publicación"]` y se queda con **`.first()`**. Pero
  el compositor es un modal sobre Inicio, y **cada foto del feed lleva la
  misma etiqueta** (`post-card.tsx`). `.first()` coge la primera del documento,
  que es una foto del feed oculta bajo el modal, y su caja es `null`.
- Por qué pasó en F5.7 y no hoy: cuando F5.7 se verificó (20:48 del 15-nov), el
  feed no tenía publicaciones con foto. Después se publicaron **dos con foto
  (21:07 y 21:15)**, la segunda el anuncio de la iniciativa «Test». Desde
  entonces falla **siempre**, no por azar de red.
- La vista previa sí aparece («Cambiar imagen» visible en el mismo paso). La
  prueba rompe la regla «una comprobación no supone el estado de la base».
- **Arreglo (F6.1):** buscarla dentro del modal del compositor, o la imagen
  *visible* con esa etiqueta. Sin cambios en la app. Borrar «Test» no basta:
  queda la de las 21:07.

**`verify:f43`, paso 9 · «✗ el token_hash sigue en la URL» — defecto real de
la app, intermitente y de gravedad baja.** El resto del flujo pasa: el enlace
válido abierto en un navegador limpio lleva al formulario, la contraseña nueva
entra y la antigua no.

- **`/restablecer` ya hace `window.history.replaceState`** justo después de
  `verifyOtp` (`src/app/restablecer.tsx`). El arreglo propuesto, limpiar la URL
  con `replaceState` tras verificar, **es lo que hay**, y no aguanta.
- **Causa probable:** la URL se limpia a espaldas de expo-router, que guarda
  `token_hash` y `type` en su propio estado. `verifyOtp` crea la sesión, cambia
  el estado de autenticación y la navegación se vuelve a pintar; al
  sincronizarse, el router escribe otra vez en la barra la URL que tiene en
  memoria, con el token. Es una carrera: en F5.6 la misma comprobación pasó con
  la clave, y hoy no.
- **Efecto:** el token sirve una sola vez, así que no hay riesgo de que otro lo
  use, pero recargar la página o compartir esa URL lleva a «El enlace ha
  caducado o ya se usó». En la PWA de iPhone, que se reabre en la última URL,
  se notaría.
- **Arreglo propuesto (F6.1):** limpiar **a través del router** y no por detrás:
  `router.setParams({ token_hash: undefined, type: undefined })`, o
  `router.replace('/restablecer')`, una vez verificado el token. Mantener el
  `replaceState` solo como respaldo. Para cerrarlo hay que pasar `verify:f43`
  varias veces seguidas (al menos tres) en verde, porque es intermitente.

### 1.3 Cabos sueltos

- **Restos de prueba en producción** (arriba). Las dos cuentas manuales que
  la limpieza no borra (`smtpmwi6q3iv`, la de mail.tm) las borró Expe el
  2026-12-06; las de `@ovengtest.dev` las limpia F6.1 con la clave.
- **Correo:** Resend no está activo y la plantilla con `token_hash` tampoco
  (F5.6). Con la PWA esto **sube de prioridad** (§2.3).
- **Icono y splash nativos** son los de Expo; los PNG de marca no van
  cuantizados; falta el SVG (notas, pendientes).
- **Fondo `#F4F6F9`** en `manifest.webmanifest` y en el splash de `app.json`:
  es el token de antes de F5.3, que pide blanco plano.
- Consola: React #418 (esperado por el guard) y un 404 de recurso sin
  identificar (desde F1.2b).
- Worker de MapLibre que no carga (inofensivo con teselas raster).
- **Presupuesto de arranque al límite:** 147k de 150k caracteres. F5 está
  cerrada (`v1.0`) y, por el protocolo, sus notas deberían ir ya al archivo.
- Sin TODO/FIXME en `src/`, sin ramas sueltas.

---

## 2. PWA

### 2.1 Lo que ya hay

| Pieza | Estado |
| ----- | ------ |
| `public/manifest.webmanifest` | Sí: `name`, `short_name` «OVENG», `lang`, `start_url` y `scope` = `/oveng-envhealth/` (correctos), `display: standalone`, iconos 192 y 512 `any`. **Falta**: `id`, iconos `maskable`, colores de F5.3. |
| `<link rel="manifest">`, `theme-color`, `apple-touch-icon` | Sí, en `+html.tsx`, con el subpath. `theme-color` es el verde `#2E7D32`. |
| Meta de iOS en modo app | **No** (`apple-mobile-web-app-capable`, `-status-bar-style`, `-title`). |
| Service worker | **No.** Ni registro, ni `sw.js`. |
| Pantalla sin conexión | **No.** Sin red se ve la app sin datos o en blanco. |
| Invitación a instalar | **No.** |
| `404.html` de Pages | Sí: guarda la ruta en `?/…` y vuelve a la raíz; `index.html` la restaura. Lleva las OG genéricas. |

### 2.2 Plan PWA

**Manifest** (`public/manifest.webmanifest`):

- `"id": "/oveng-envhealth/"`, `"name": "OVENG"`, `"short_name": "OVENG"`,
  `start_url` `"/oveng-envhealth/?source=pwa"` (sirve para medir instalaciones
  sin tocar nada más) y `scope` `"/oveng-envhealth/"`.
- `background_color` y `theme_color` **`#FFFFFF`**: la cabecera de F5.3 es
  blanca, y una barra de estado verde es decoración (regla 1). El verde se
  queda en el icono.
- Iconos: 192 y 512 `any` (los actuales) **y** 192 y 512 **`maskable`**: la
  tortuga-O blanca sobre `#2E7D32` a sangre, dentro del 80 % central (zona
  segura), generados por `npm run brand:derivatives` desde
  `docs/design/brand/` (los originales no se tocan).
- Sin `shortcuts` ni `screenshots` en la primera versión.

**iOS** (`+html.tsx`): `apple-mobile-web-app-capable` = `yes`,
`apple-mobile-web-app-status-bar-style` = `default` (texto negro sobre
blanco), `apple-mobile-web-app-title` = `OVENG`, y `viewport-fit=cover` con
márgenes seguros. **Sin pantallas de arranque de Apple**: piden una imagen por
tamaño de dispositivo (más de diez) para un fondo blanco que iOS ya pinta; no
compensa.

**Service worker** (`sw.js` en la raíz de la app, ámbito `/oveng-envhealth/`):

- **Escrito a mano y generado tras el export** por un script
  (`scripts/build-sw.mjs`) que lista los ficheros de `dist/` y les pone la
  versión del build. Sin Workbox: nada que instalar y unas 100 líneas que se
  pueden leer.
- **Se precachea la carcasa**: `index.html`, `_expo/static/**` (con hash en el
  nombre: caché primero, inmutables), fuentes de iconos, `icon-*.png`,
  `manifest.webmanifest` y `offline.html`.
- **Nunca se cachea**: nada fuera del origen —`*.supabase.co` (REST, Auth,
  Storage, Realtime), `api.open-meteo.com`, `air-quality-api.open-meteo.com`,
  `geocoding-api.open-meteo.com`, `api.gbif.org`, teselas de
  `tile.openstreetmap.org`, Google Maps—, ni ninguna petición que no sea
  `GET`. El SW **solo** intercepta peticiones de su origen bajo el ámbito; lo
  demás pasa sin tocar (los WebSocket de Realtime no pasan nunca por un SW).
- **Navegación: red primero.** Con red, todo funciona como hoy (incluido el
  rodeo del `404.html`). Sin red, sirve la carcasa en caché, y expo-router pinta
  la ruta pedida con su estado sin conexión; si ni eso hay, `offline.html`.
- **Actualizaciones sin dejar a nadie atrás:** el SW nuevo se instala y
  **espera** (sin `skipWaiting` automático). La app lo detecta
  (`registration.waiting`, y comprueba al volver a primer plano) y enseña una
  barra discreta: **«Hay una versión nueva · Actualizar»**. Tocar Actualizar
  manda `SKIP_WAITING`, y al cambiar de controlador la página se recarga una
  vez. Si la persona no toca nada, la versión nueva entra en la siguiente
  apertura en frío.
- **Interruptor de emergencia:** si un SW sale mal, publicar un `sw.js` que se
  desregistra y borra sus cachés. Documentado antes de publicar el primero.

**Sin conexión, con dignidad:** `offline.html` en el sistema visual (blanco,
tortuga, «No hay conexión. Cuando vuelva, OVENG se pone al día solo.» y
«Reintentar»), y dentro de la app un aviso fino bajo la cabecera cuando
`navigator.onLine` es falso o Supabase no responde: «Sin conexión: lo que ves
puede no estar al día.»

**Invitación a instalar:**

- **Android y Chrome:** se guarda el `beforeinstallprompt` y se ofrece **un
  botón propio**. Nunca en la primera visita: tras una acción con cuenta
  (publicar, unirse) o en la segunda sesión.
- **iPhone (Safari, no instalada):** una hoja pequeña con el dibujo del gesto:
  «Toca Compartir y luego "Añadir a pantalla de inicio"».
- **Navegadores dentro de WhatsApp o Instagram:** no se puede instalar desde
  ahí; se dice «Abre OVENG en Safari/Chrome para instalarla», o no se enseña.
- **Discreta y con memoria:** se cierra con una ×, y **no vuelve en 14 días**
  (`preferences.ts`, como lo demás). Nunca sale ya instalada
  (`display-mode: standalone` o `navigator.standalone`). Y queda un sitio fijo,
  «Instalar la app» en el menú del perfil, para quien la cerró.

**Enlaces en frío y `404.html`:** nada cambia con red. `/publicacion/[id]`,
`/entidad/…` y `/restablecer` siguen entrando por el `404.html`, que vuelve a
`/?/ruta` y la restaura. Con el SW instalado y sin red, la navegación a
cualquier ruta del ámbito recibe la carcasa y la ruta se pinta directamente.
`/restablecer` **nunca** se sirve de caché con su `?code=` o `?token_hash=`:
el SW no guarda respuestas de navegación, solo la carcasa precacheada.

### 2.3 Dos trampas de iOS que hay que saber antes

- **La PWA instalada en iPhone no comparte la sesión con Safari.** Es otro
  almacenamiento: quien instala tiene que entrar otra vez dentro de la app. Se
  dice en la invitación («Tendrás que iniciar sesión una vez dentro»).
- **El correo de «recuperar contraseña» abre Safari, no la PWA.** Con el enlace
  PKCE (`?code=`, el que llega hoy) el verificador vive en otro
  almacenamiento, y la pantalla dirá «abierto en otro navegador». La plantilla
  con **`token_hash`** (F5.6, pendiente de Resend) lo arregla: vale en
  cualquier navegador. **Con la PWA, Resend y la plantilla dejan de ser
  opcionales.**

### 2.4 Push web: qué haría falta (no se implementa)

- **Claves VAPID**: la pública en el bundle; la privada solo en el servidor
  (secreto de la Edge Function).
- **Tabla `push_subscriptions`** (`user_id`, `endpoint`, `p256dh`, `auth`,
  `user_agent`, `created_at`), solo legible y borrable por su dueña: una
  **migración nueva, sin aplicar hasta el día de migraciones**. El backlog ya
  reserva la `017` para «publicar solo una foto»: el número se asigna al
  escribirla, y quien llegue antes se queda la `017`.
- **Quién envía:** un *Database Webhook* sobre `notifications` (las crean ya
  los triggers de F4.7 y los recordatorios de F5.2) que llama a una **Supabase
  Edge Function** con `web-push`. Las suscripciones caducadas (410) se borran.
  Los chats, que no van a la campana, quedan fuera o como decisión aparte.
- **Límites de iOS:** solo **iOS 16.4 o posterior**, solo con la PWA
  **instalada**, y el permiso solo se puede pedir desde un toque. En Android y
  escritorio funciona en el navegador.
- **Recomendación: fase aparte y después de F3.** El backlog la deja como
  hipótesis («¿la gente vuelve sin que la empujen? Si vuelve, la campana
  basta»), las nativas necesitan además su propio canal (`expo-notifications`)
  y conviene diseñar **un solo emisor** para web y nativo. No va en la fase
  PWA.

---

## 3. Nativas

### 3.1 Qué funciona fuera de la web

Hoy **solo se ha probado web**. El JS compila para Android e iOS; lo que pasa
en un dispositivo, pieza a pieza:

| Pieza | En nativo | Qué haría falta |
| ----- | --------- | --------------- |
| Sesión | **Lista**: `expo-secure-store` en trozos de 2 KB (`session-storage.ts`); preferencias igual. | Nada. |
| Elegir foto | **Lista**: `image-pick-target.tsx` usa la galería del sistema. | Textos de permiso. |
| Recorte cuadrado y reducción | **Lista**: `expo-image-manipulator` es multiplataforma. | Nada. |
| Fecha y hora de una iniciativa | **Lista**: `date-time-field.tsx` tiene versión nativa. | Probarla. |
| Mini-mapa de la ficha | Probablemente bien (`expo-image` con teselas). | Probarlo. |
| **Mapa** | **Marcador de posición.** MapLibre GL JS es de navegador. | `@maplibre/maplibre-react-native` (exige *development build*). La pieza más grande. |
| **Mi ubicación** | **No.** `geolocation.ts` usa `navigator.geolocation`. | `expo-location`. |
| **Tarjetas de compartir** | **No**: canvas del navegador; la hoja ya las esconde fuera de web. | `react-native-view-shot` (o Skia) + `expo-sharing`. |
| Compartir enlace | **Bien**: `Share` de React Native. | Nada. |
| Copiar enlace | Hoy dice que sí sin copiar. | `expo-clipboard`. |
| **`/restablecer`** | **Fallaría**: lee `window.location`, que en React Native **no existe** (`window` sí). | Leer la URL con `expo-linking`, o mandar la recuperación a la web (recomendado, §3.2). |
| URL del sitio | `site.ts` ya tiene rama nativa. | Comprobar que apunta a la web pública. |
| Enlaces profundos | Esquema `ovengenvhealth://` declarado; **sin** *universal links* / *App Links*. | Necesitan un dominio propio con `/.well-known/` en la raíz: en `github.io/oveng-envhealth` no se puede. |
| Iconos, splash | **Los de Expo**, splash `#F4F6F9`. | Derivados de la marca. |

### 3.2 Configuración propuesta

- **Identificador:** `com.avomo.oveng` para iOS (`bundleIdentifier`) y Android
  (`package`), **confirmado por Expe el 2026-12-06**. Una vez publicado no se
  cambia nunca. Nombre visible:
  **OVENG**. Versión `1.0.0`, con `runtimeVersion` por versión de app.
- **Permisos en español llano** (y nada más que estos):
  - Galería: «OVENG usa tus fotos solo cuando eliges una para publicar o para
    tu perfil.»
  - Cámara: **no se pide** mientras no haya «hacer foto» (hoy solo galería).
    El micrófono que añade `expo-image-picker` en Android se quita
    (`microphonePermission: false`).
  - Ubicación (con `expo-location`, solo «mientras se usa»): «Para enseñarte
    el aire que respiras donde estás. No guardamos tu ubicación.»
- **`eas.json`**, tres perfiles:
  - `development`: `developmentClient`, distribución interna, APK.
  - `preview`: distribución interna, Android **APK** (se instala directo); iOS
    va por TestFlight, no por *ad hoc*.
  - `production`: AAB para Play, `autoIncrement` del número de build.
  - Las `EXPO_PUBLIC_SUPABASE_*` como variables de entorno de EAS (públicas,
    como en Pages). Nada de `service_role`.
- **Supabase Auth:** añadir a *Redirect URLs* `ovengenvhealth://**`.
  **Recomendación:** que en nativo «¿Olvidaste tu contraseña?» siga mandando el
  enlace a la **web** (`/restablecer` con `token_hash`, válido en cualquier
  navegador) y luego se entre en la app con la nueva. Es lo que funciona sin
  dominio propio.

### 3.3 Requisitos externos (dependen de Expe)

Cifras a fecha de esta auditoría; se confirman al darse de alta.

| Qué | Coste | Plazo realista | Para qué |
| --- | ----- | -------------- | -------- |
| Cuenta **Expo / EAS** | Gratis (el plan gratuito da unas decenas de builds al mes, con cola lenta) | Minutos | Todo build nativo. |
| **Google Play Console** | 25 USD, una vez | 1–3 días de verificación de identidad | Publicar en Play. **Cuentas personales nuevas: prueba cerrada con al menos 12 personas durante 14 días antes de producción.** |
| **Apple Developer Program** | 99 USD al año | 1–2 días (persona física), más si es empresa (D-U-N-S) | TestFlight y App Store. |
| Revisión de tiendas | — | Apple: ~1–2 días; Google: horas a una semana (más la primera vez) | Cada versión. |

**Políticas que tocan a OVENG**, y que ya están en el backlog obligatorio:

- **Borrar la cuenta desde la app** (Apple 5.1.1(v); Google lo exige también,
  con un enlace web para pedirlo).
- **Política de privacidad pública**, enlazada en la ficha de la tienda y en la
  app; formularios de *Data safety* (Google) y etiquetas de privacidad (Apple).
- **Contenido generado por usuarios** (Apple 1.2): filtrar, **denunciar**,
  **bloquear** (ya está en el chat) y retirar en 24 h, con contacto visible.
  Sin moderación, Apple rechaza.
- **Funcionalidad mínima** (Apple 4.2): una app que es una web envuelta y con
  el mapa sustituido por un marcador de posición tiene riesgo de rechazo. El
  mapa nativo va antes de la App Store.

### 3.4 Ruta por pasos

1. **APK interno de Android** (`preview`): instalable directamente, sin
   tiendas, para Expe y la gente de confianza de F3. **Se puede hacer en cuanto
   Expe tenga cuenta de Expo.**
2. **TestFlight**: con la cuenta de Apple. Interno (hasta 100 personas del
   equipo) sin revisión; externo, con una revisión ligera.
3. **Play (prueba cerrada → producción) y App Store**: solo con la moderación,
   borrar cuenta y privacidad hechas (backlog obligatorio).

**Hoy no se puede:** nada nativo sin cuenta de Expo, TestFlight sin la de
Apple, ni tiendas para el público sin la moderación.

---

## 4. Fases propuestas

Una tarea = un commit. Cada una se aprueba antes de empezar.

| Fase | Alcance | Riesgo | Cierre |
| ---- | ------- | ------ | ------ |
| **F6.1 Base viva y deuda de arranque** | Latido diario que cuente como actividad (escritura mínima o RPC) y aviso visible; limpiar los restos de prueba con la clave; **`/restablecer` limpia el token a través del router** (§1.2); **selector de `verify:f14` acotado al compositor**; parches de SDK 57 (`npx expo install --check`) y `npm audit fix` sin cambios mayores; archivar las notas de F5 (presupuesto de 150k). | Bajo | `verify:all` 23/23 sin residuo, `verify:f43` tres veces seguidas en verde, keepalive verde lanzado a mano, ningún perfil de prueba a la vista. |
| **F6.2 PWA instalable** | Manifest completo (blanco, `id`, maskable), meta de iOS, iconos derivados. Sin service worker. | Bajo | Chrome Android ofrece «Instalar»; en iPhone, «Añadir a inicio» abre a pantalla completa en `/oveng-envhealth/` con el icono de la tortuga. Verificación con Playwright del manifest y las meta. |
| **F6.3 Service worker, actualizar y sin conexión** | `sw.js` generado tras el export, carcasa precacheada, nada de terceros, barra «Hay una versión nueva · Actualizar», `offline.html`, aviso sin conexión, interruptor de emergencia documentado. | **Medio-alto**: un SW mal hecho deja a la gente en una versión vieja. | Playwright: segundo deploy simulado → aparece la barra → actualiza; sin red → carcasa u `offline.html`; ninguna petición a Supabase/Open-Meteo/GBIF servida por el SW; enlace en frío a `/publicacion/[id]` y `/restablecer` intactos. |
| **F6.4 Invitación a instalar** | Botón en Android, hoja con el gesto en iOS, nada en navegadores integrados, 14 días de silencio, «Instalar la app» en el perfil. | Bajo | Playwright con `beforeinstallprompt` simulado y agente de iPhone; cerrar y no volver. |
| **F6.5 Subir a SDK 58** | Antes de lo nativo: los builds se atan al SDK y empezar en uno saliente es trabajo doble. Arregla el aviso de expo-router. | Medio | `expo-doctor` 21/21, `verify:all` en verde. |
| **F6.6 Primer APK interno** | `app.json` (identificador, nombre, permisos, icono y splash de marca), `eas.json`, `/restablecer` sin `window.location`, redirect nativo en Supabase, lo web-only escondido o avisado en nativo. Dependencias nuevas, avisadas: `expo-dev-client`. | Medio | APK instalado en un Android real: feed sin cuenta, entrar, publicar con foto, unirse, chat. |
| **F6.7 Paridad nativa: ubicación y compartir** | `expo-location`, `expo-clipboard`, tarjetas con `react-native-view-shot` + `expo-sharing`. | Medio | En el APK: «Mi ubicación» con permiso, tarjeta compartida a WhatsApp como imagen. |
| **F6.8 Mapa nativo** | `@maplibre/maplibre-react-native` con las mismas capas, pines y tarjeta. | **Alto** (la pieza más grande; *config plugin*). | El mapa del APK hace lo que el de la web (verify:f41/f42 como guion manual). |
| **F6.9 TestFlight** | Perfil iOS, credenciales en EAS, primer build a TestFlight interno. | Medio (firma sin Mac, la lleva EAS) | La app abre en el iPhone de Expe desde TestFlight. |

**Cómo quedó (2026-12-06):** Expe juntó F6.2, F6.3 y F6.4 en una sola tarea,
**F6.2, hecha** antes que F6.1, con el arreglo de `f43` (por el router, no con
`history.replaceState`, que ya existía y lo deshacía expo-router). Dos
cambios sobre lo propuesto: `start_url` sin `?source=pwa` (decisión de Expe) y
los iconos `any` también en verde, para que el de iPhone y el de Android sean el
mismo. F6.1 sigue pendiente; la numeración de F6.5 en adelante no cambia.
Detalle en notas.md, 2026-12-06.

Después, **fuera de F6**: tiendas para el público (Play producción, App Store),
detrás del backlog obligatorio.

---

## 5. LO QUE TIENE QUE HACER EXPE

Cada línea, un paso.

**Hecho (2026-12-06):** `verify:all` ejecutada (§1.2); cuentas `smtpmwi6q3iv`
y la de mail.tm borradas a mano; identificador **`com.avomo.oveng`
confirmado**.

**Antes de F6.1 (sin responder todavía)**

1. Buscar en tu correo el aviso de Supabase de la pausa (finales de noviembre)
   y decirme qué motivo da.
2. Decidir el plan de Supabase: seguir gratis con el latido reforzado, o **Pro
   (~25 USD/mes)** antes de F3:
   <https://supabase.com/dashboard/org/_/billing>
3. Decirme si la iniciativa **«Test»** (15-nov, 21:15) se borra o se conserva.
   Y la publicación con foto de las 21:07, igual.
4. Confirmar la `016` con esta consulta en
   <https://supabase.com/dashboard/project/lutgqjvrxplwjrgtmvfg/sql/new>
   (debe devolver una fila, `convalidated = false` es lo esperado por el
   `not valid`):

   ```sql
   select conname, convalidated from pg_constraint
   where conname = 'entities_community_place';
   ```

**Antes de F6.2–F6.4:** nada.

**Antes de F6.6 (nativo)**

5. Crear la cuenta de Expo: <https://expo.dev/signup>, y decirme el nombre de
   usuario (va en `app.json` como `owner`).
6. Añadir `ovengenvhealth://**` en *Redirect URLs*:
   <https://supabase.com/dashboard/project/lutgqjvrxplwjrgtmvfg/auth/url-configuration>

**Antes de F6.9 y de tiendas**

7. Apple Developer Program (99 USD/año):
   <https://developer.apple.com/programs/enroll/>
8. Google Play Console (25 USD):
   <https://play.google.com/console/signup>, y reunir **12 personas** para la
   prueba cerrada de 14 días.
9. **Resend con dominio propio** y la plantilla `token_hash` (checklist de
    @docs/01_ARQUITECTURA.md): con la PWA en iPhone deja de ser opcional
    (§2.3).

---

## 6. Lo que propongo aplazar

- **Push (web y nativo)**: después de F3, como fase aparte y con un solo
  emisor para los dos (§2.4). La campana existe; la hipótesis está sin
  contrastar.
- **Universal links / App Links**: necesitan dominio propio. Mientras tanto,
  esquema propio y recuperación por la web.
- **Pantallas de arranque de iOS para la PWA**: más de diez imágenes para un
  fondo blanco.
- **Tiendas para el público general**: hasta moderación, borrar cuenta,
  privacidad y revisión de páginas (backlog obligatorio). APK interno y
  TestFlight sí pueden ir antes, con la gente de confianza de F3.
- **Cámara en el compositor**: no se pide el permiso hasta que haya «hacer
  foto».
- **Subir a TypeScript 7, ESLint 10 o gesture-handler 3**: mayores, sin
  necesidad; van con el SDK que los pida.

---

## Pendiente para F6.1 tras F6.4 (2026-12-06)

- **Archivar F4 y F5** (plan y notas): el arranque de sesión quedó en 149.967 de
  150.000 caracteres.
- **Pruebas frágiles:** `f14` (selector `.first()`; hoy pasa porque el feed no
  tiene fotos), `f46` (espera fija de 3 s antes de contar los no leídos) y `f52`
  (el buscador de lugares de Open-Meteo sin simular).
- `journey-f50` y `capture-screens` (fuera de la batería) aún buscan «EcoGuinea»:
  pasarlos a los datos de prueba de `scripts/lib/fixtures.mjs`.
- Recuperar contraseña: el error de envío («Error sending recovery email») sale
  en inglés; traducirlo. La prueba en el iPhone instalado sigue pendiente.

**Hecho en F6.1 (2026-12-06):** todo lo de la lista de arriba. Arranque de
sesión en 98.729 caracteres; latido diario con escritura (`017`) e issue si
falla; `f14`, `f46` y `f52` sin esperas fijas; `journey-f50` con datos de
prueba; error de correo en español; SDK 57 al día. La prueba de recuperar
contraseña en el iPhone instalado la hizo Expe: funciona de punta a punta.
Siguiente: **F6.5, SDK 58**, antes del primer APK (F6.6).
