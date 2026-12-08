# Archivo de la bitácora — F6

Entradas de [notas.md](../notas.md) de la fase F6 que dejaron de ser de las dos
últimas sesiones. Íntegras; se enlaza, **nunca se importa con `@`**. Lo de F4 y
F5 está en [notas-archivo-post-demo.md](../notas-archivo-post-demo.md).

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
