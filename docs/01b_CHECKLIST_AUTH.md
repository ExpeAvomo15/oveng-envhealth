# 01b — Checklist de Auth de Supabase

Sacada de [01_ARQUITECTURA.md](01_ARQUITECTURA.md) en F6.1. Se enlaza, **no se
importa con `@`**.

## Checklist de Auth al crear o reconstruir el proyecto de Supabase

**La configuración de Auth no vive en las migraciones**: es del dashboard, y un
proyecto nuevo nace con los valores por defecto de Supabase, que no son los de
OVENG. Aplicar las migraciones y los seeds no basta. Pasó al reconstruir el
proyecto en noviembre de 2026 (ver [notas.md](notas.md)): "Confirm email" venía
activado y el registro dejó de devolver sesión.

En *Authentication*, y **antes** de dar el proyecto por bueno:

- [ ] **Confirm email: OFF** (*Sign In / Providers → Email*). Un proyecto nuevo
      lo trae **activado**. Con él, registrarse no inicia sesión, y el correo
      integrado solo entrega al equipo del proyecto, dos por hora: nadie más
      puede completar el alta. Reactivarlo exige SMTP propio (abajo).
- [ ] **Site URL** (*URL Configuration*):
      `https://expeavomo15.github.io/oveng-envhealth/`
- [ ] **Redirect URLs** (*URL Configuration*), las dos:
      `https://expeavomo15.github.io/oveng-envhealth/**` y, para desarrollo,
      `http://localhost:8081/**`. Sin ellas, Supabase ignora el `redirectTo` y
      el enlace de recuperar contraseña manda a la Site URL. **Pasó** (F5.6):
      el enlace iba a `localhost:3000` y ninguna verificación lo vio.
- [ ] **Variables del repositorio** (*Settings → Secrets and variables →
      Actions → Variables*): `EXPO_PUBLIC_SUPABASE_URL` y
      `EXPO_PUBLIC_SUPABASE_ANON_KEY` del proyecto nuevo, y **redesplegar**
      (`gh workflow run deploy.yml` o un push): cambiar una Variable no
      reconstruye el bundle, y la demo sigue apuntando al proyecto viejo.
- [ ] **Comprobarlo:** `npm run verify:auth` dice explícitamente si "Confirm
      email" sigue activado (el registro no devuelve sesión). `verify:f43`
      comprueba el `redirect_to` de recuperar contraseña.

- [ ] **SMTP propio: Resend** (*Authentication → Emails → SMTP Settings*).
      **Pendiente** (F5.6: dos intentos sin que se aplicara; comprobar al
      recargar que *Enable custom SMTP* sigue activado). Sin él, pocos correos
      por hora para todo el proyecto, remitente «Supabase Auth» y riesgo de
      spam. **Un proyecto nuevo de Supabase no lo hereda**: se rellena otra
      vez con una API key nueva.
      - **En Resend, primero el dominio** (*Domains → Add Domain*, región
        Ireland `eu-west-1`): sin dominio propio verificado, el remitente de
        pruebas `onboarding@resend.dev` **solo entrega al correo del dueño de
        la cuenta**. Registros DNS: DKIM (TXT en `resend._domainkey`), MX y
        SPF (TXT) en `send`, y por nuestra cuenta DMARC (TXT en `_dmarc`,
        `v=DMARC1; p=none;`). Esperar a *Verified*.
      - **API key** (*API Keys → Create*): `supabase-smtp`, permiso *Sending
        access*, limitada al dominio. Se enseña una vez y va **directa** al
        dashboard de Supabase: ni `.env`, ni el repositorio, ni Variables, ni
        un chat.
      - *Enable custom SMTP*: activado · *Sender email*
        `no-reply@<dominio>` · *Sender name* `OVENG` · *Host*
        `smtp.resend.com` · *Port* `465` · *Username* `resend` · *Password*:
        la API key · *Minimum interval*: 60 s.
      - *Authentication → Rate Limits*: correos por hora **30** (con el SMTP
        integrado no se puede tocar). El plan gratuito de Resend tiene además
        su propio tope diario.
- [ ] **Plantilla «Reset Password»** (*Authentication → Emails →
      Templates*), en español y con **`token_hash`** (F5.6), para que el
      enlace valga en cualquier navegador o dispositivo y los escáneres de
      correo no lo gasten. **Solo con la app ya desplegada** que lo entiende
      (`/restablecer` desde F5.6). Asunto: `Cambia tu contraseña de OVENG`.
      Cuerpo:

      ```html
      <h2>Cambia tu contraseña de OVENG</h2>
      <p>Has pedido cambiar la contraseña de tu cuenta de OVENG.</p>
      <p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Elegir una contraseña nueva</a></p>
      <p>El enlace vale una hora y una sola vez. Si no lo has pedido tú, ignora este correo: tu contraseña no cambia.</p>
      ```

      `{{ .RedirectTo }}` es el `redirectTo` que manda la app
      (`…/oveng-envhealth/restablecer`, o el de localhost en desarrollo), y
      tiene que estar en *Redirect URLs*. Supabase solo aplica plantillas
      propias con SMTP propio: va después de Resend.
- [ ] **Comprobarlo de verdad:** pedir "¿Olvidaste tu contraseña?" para una
      cuenta real **que no sea del equipo**, recibir el correo (mirar spam y
      que el remitente sea OVENG), abrirlo **en otro dispositivo** y entrar
      con la nueva. **Sin bandeja propia:** pedir la recuperación a un buzón
      de mail.tm y leer el correo por su API —remitente, asunto, enlace y
      cabeceras (`Feedback-ID … postmark` es el correo de Supabase)—. Que
      Supabase **acepte** el envío no prueba por dónde sale (error de F5.6).

