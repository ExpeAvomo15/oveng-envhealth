# Día de migraciones

Desde la `010`, las migraciones se escriben numeradas y se aplican **todas
juntas** aquí, en este orden (regla de AGENTS.md). Cada tarea añade sus pasos y
lo que queda por verificar contra la base real. Hasta este día la app funciona
sin ellas: no ofrece lo que fallaría.

Todas se han probado encadenadas (001 → 015) en un Postgres en memoria (PGlite)
con sus casos de RLS en los dos sentidos antes de entregarse.

## Antes de empezar

1. **Copia de seguridad**: *Database → Backups* (o un `pg_dump`). Ninguna es
   re-ejecutable: si una falla a medias, su transacción se deshace sola, pero
   las anteriores ya están dentro.
2. Comprobar que ninguna fila de `profiles` se pasa de los topes de la `010`
   (60 el nombre, 150 la biografía, 80 la ubicación):

   ```sql
   select username from public.profiles
   where char_length(display_name) > 60 or char_length(bio) > 150 or char_length(location) > 80;
   ```

   Si sale alguna, recortarla antes.

## Aplicar, en orden

En *SQL Editor → New query*, **una por query**, pegando el archivo entero de
`supabase/migrations/` y pulsando *Run*. Cada una debe acabar en `Success`.

| # | Archivo | Qué hace | Tarea |
| - | ------- | -------- | ----- |
| 1 | `010_profile_guards.sql` | `verified` solo desde el servidor; topes de los textos de `profiles` | F5.0 |
| 2 | `011_community_initiatives.sql` | Crear iniciativas: solo ese tipo, en nombre propio, tres al día, administradora automática, no se reclaman | F5.1 |
| 3 | `012_initiative_events.sql` | `starts_at` obligatorio y futuro; guardarraíl anti-monetario | F5.2 |
| 4 | `013_initiative_participants.sql` | Unirse: `initiative_participants` | F5.2 |
| 5 | `014_initiative_reminders.sql` | Recordatorios en la campana: `sync_my_reminders()`, `sync_all_reminders()` | F5.2 |
| 6 | `015_profile_zones.sql` | La zona de cada persona: `profile_zones` y la vista `public_profile_zones` | F5.2 |

**Opcional, `014`:** los recordatorios llegan sin programar nada —la app los
genera al abrirse con `sync_my_reminders()`—. pg_cron solo hará falta cuando
haya email o push, que tienen que salir con la app cerrada: activarlo en
*Integrations → Cron* y ejecutar

```sql
select cron.schedule('oveng-recordatorios', '*/15 * * * *', 'select public.sync_all_reminders()');
```

La documentación de Supabase no limita pg_cron por plan; que esté disponible
en el plan gratuito **se comprueba ese día**. Con el proyecto pausado no corre
nada, y por eso no es la vía principal.

## Después: verificar contra la base real

```bash
export SUPABASE_SERVICE_ROLE_KEY='sb_secret_…'   # para que se limpie sola
npm run verify:f51
npm run verify:f52
npm run verify:all
```

## La `016` (F5.4): aplicada el 2026-11-15

La aplicó el autor tras F5.4 (encargo de F5.5). Una sola, en *SQL Editor → New query*, pegando
`supabase/migrations/016_initiative_lifecycle.sql` entero. Hasta aplicarla la
app funciona igual: solo cambia qué pasa al **borrar**.

| # | Archivo | Qué hace | Tarea |
| - | ------- | -------- | ----- |
| 7 | `016_initiative_lifecycle.sql` | La iniciativa cae con quien la organiza (`created_by` en cascada); al borrar una iniciativa se retira su anuncio; las de la comunidad necesitan lugar | F5.4 |

Antes, comprobar que no queda ninguna iniciativa de la comunidad sin dueña (la
cascada no las recoge, y el `check` del lugar es `not valid`):

```sql
select slug from public.entities where created_by is null and starts_at is not null;
-- debe salir vacía
```

Probada encadenada (001 → 016) en PGlite con 15 casos: unirse solo en nombre
propio y sin duplicar, retirar el anuncio al borrar la iniciativa, el post de
un **lugar** se queda sin etiqueta, borrar la cuenta borra sus iniciativas y
sus participantes, lo curado no se toca, y sin lugar no entra.

**Después, contra la base real:**
- [x] `npm run verify:f51` y `npm run verify:f54` en verde (sus iniciativas por
      API ya llevan lugar): en la batería de F5.5, con la `016` aplicada.
- [ ] Borrar una cuenta de prueba que organiza una iniciativa con
      participantes: la iniciativa, su anuncio y sus participantes desaparecen
      (lo hace la limpieza de las verificaciones con la clave de servicio;
      `verify:f21` cazaría una huérfana).
- [x] Insertar por API una iniciativa sin lugar falla con
      `entities_community_place` (sonda del 2026-11-15, antes de F5.5:
      `23514 … violates check constraint "entities_community_place"`).

## Hecho el 2026-11-15

El autor aplicó de la `010` a la `015`. Comprobado desde la app con la clave
publicable: existen `entities.created_by` y `starts_at`, `initiative_participants`,
`notifications.entity_id`, `profile_zones`, `public_profile_zones` y las dos
funciones de recordatorio (responden «permission denied» sin cuenta, que es lo
que la `014` quiere). La `010` no se ve con esa clave: se comprueba en el SQL
Editor con la consulta de abajo.

```sql
-- 010: debe devolver 5 filas (el trigger y los cuatro topes)
select 'trigger' as tipo, tgname as nombre from pg_trigger
 where tgrelid = 'public.profiles'::regclass and tgname = 'profiles_protect_verified'
union all
select 'check', conname from pg_constraint
 where conrelid = 'public.profiles'::regclass and conname like 'profiles_%_length';
```

**Resultado: `verify:all` 21 de 21 contra la base completa, `auth.users`
limpio** (tras borrar las cuatro iniciativas huérfanas, `DELETE 4`).

**La primera batería con la base completa dio 15 de 21**, y ninguno era un
fallo de la app:

- `ui`, `mvp`, `demo`: tras registrarse se esperaba el feed y ahora sale
  «¿Dónde estás?» (`/tu-zona`), como diseñó F5.2. Las tres lo saltan con
  «Ahora no» (`scripts/lib/zone-prompt.mjs`).
- `f52`: su paso 1 afirmaba que **no** había migraciones. Ahora mira si están
  y, si están, comprueba de verdad la hoja del «+» y «Tu zona».
- `f21`, `f23`, `demo`: contaban toda entidad como curada y con coordenadas.
  Desde la `011` hay iniciativas de la comunidad (y las de `verify:f51` creadas
  por API no tienen lugar): `f21` comprueba solo lo curado y `f23`/`demo`
  comparan el mapa con las entidades que tienen coordenadas.
- **Residuo que parecía contenido curado:** al borrar una cuenta de prueba, sus
  iniciativas se quedaban **sin dueña** (`created_by` es `on delete set null`)
  e indistinguibles del seed. La limpieza (`scripts/lib/test-users.mjs`) borra
  ahora las iniciativas de la cuenta antes que la cuenta, y `f21` señala
  cualquier iniciativa de la comunidad sin dueña. Las cuatro que dejó la
  batería del autor se borran a mano, una vez:

  ```sql
  delete from public.entities
   where created_by is null and starts_at is not null
     and (slug like 'f51-%' or slug like 'huerto-del-barrio-%');
  -- debe decir DELETE 4
  ```

  Lo mismo le pasaría a una persona real que borre su cuenta: decidirlo es
  parte de F5.4 (qué pasa con una iniciativa cuando desaparece quien la
  organiza).

## La `017` (F6.1): fuera del día de migraciones — **aplicada el 2026-12-08**

`017_keepalive.sql` se aplica **sola y ya**, sin esperar a juntarla con otras:
no toca ninguna tabla existente y el latido contra la pausa de Supabase la
necesita (ver 01_ARQUITECTURA.md). Probada encadenada (001 → 017) en PGlite:
`anon` llama a `keepalive()` y escribe, una sola fila, y no lee ni escribe la
tabla directamente. Tras aplicarla, lanzar a mano el workflow
(`gh workflow run keepalive.yml`) y ver «✓ escritura: latido guardado».

## La `018` (F6.3): fuera del día de migraciones — **aplicada el 2026-12-08**

`018_edit_cancel_own.sql` también se aplica **sola**, porque F6.3 se verifica
contra la demo real (`verify:f63`). Hace tres cosas:

- **Publicaciones: solo el texto.** `revoke update` y `grant update (content,
  hashtags)`: el autor edita el texto, no la foto, la fecha ni la entidad.
- **Cancelar una iniciativa**: `entities.cancelled_at` (la pone la base, no se
  deshace, no en una ya celebrada, una cancelada no se edita), nadie se une a
  una cancelada, sus recordatorios no se crean.
- **Avisos** `initiative_updated` (cambian fecha, hora o lugar; uno sin leer por
  persona, el último) e `initiative_cancelled` (y el anuncio sale del feed).
  El índice único de la 014 pasa a ser solo de recordatorios.

Probada encadenada (001 → 018) en PGlite con 30 casos (editar y borrar en
negativo, cascadas, el mensaje que queda sin publicación, avisos, cancelar en
negativo, no deshacer, no unirse, sin recordatorios).

**Cómo se aplicó (con la 017):** Supabase → SQL Editor → New
query → pegar `017_keepalive.sql` entero → Run → otra query → pegar
`018_edit_cancel_own.sql` entero → Run. Las dos van en `begin…commit`: si algo
falla, no queda nada a medias. Después, `npm run verify:f63` en verde.

## Pendiente de verificar contra la base real

Lo que hoy solo está comprobado en PGlite o simulado en el navegador. Cada línea
es una comprobación que hay que ver en verde ese día.

**010 (F5.0)**
- [ ] Una cuenta no puede ponerse `verified = true` (se queda en `false`).
- [ ] Una biografía de 151 caracteres no entra.
  (La consulta de arriba dio **5 filas** el 2026-11-15: el trigger y los
  cuatro topes están. El comportamiento no lo prueba aún ninguna
  verificación contra la base.)

**011 (F5.1)** — `verify:f51`, sección 2 en adelante. **En verde contra la base
real el 2026-11-15.**
- [x] RLS en negativo: anónimo, empresa, lugar, en nombre de otra, sin dueña,
      verificada, con enlace.
- [x] Administradora automática, sola; otra cuenta no edita ni reclama; nadie
      edita una curada; ni su administradora cambia el tipo.
- [x] La cuarta del día no entra.
- [x] Crear por la interfaz → página con «Creada por la comunidad» → Buscar y
      mapa → otra cuenta escribe a quien la organiza.

**012–015 (F5.2)** — `verify:f52` las simula hoy; ese día, comprobar de verdad:
- [ ] Crear una iniciativa sin fecha o en el pasado falla en la base, no solo
      en el formulario; con "bizum", un enlace o "€", también. (Al **editar**,
      un enlace ya lo rechaza la base: `verify:f54`.)
- [x] Unirse: solo en nombre propio (`verify:f54`: nadie une a otra persona,
      ni sin cuenta, ni la organizadora saca a nadie) y el contador real.
      Que solo se una a futuras sigue sin probarse contra la base.
- [ ] Recordatorios: unirse a una de mañana y abrir la app → «Mañana: …» en la
      campana, una sola vez; salirse la borra.
- [ ] `sync_my_reminders` no crea avisos de otra persona; `sync_all_reminders`
      no se puede llamar por RPC.
- [ ] Zona: solo su dueña la lee; la vista pública da «Ciudad, País» y nada
      más, y solo si es visible; una coordenada con más de dos decimales no
      entra.
- [x] Registro → «¿Dónde estás?» → feed («Ahora no», en `ui`, `mvp` y
      `demo`); Editar perfil → «Tu zona» (`verify:f52`, paso 1). Guardar una
      zona de verdad sigue pendiente.
- [x] Una iniciativa creada **por API** sin lugar entraba en la base: la `012`
      exige fecha pero no coordenadas. **Resuelto en la `016`** (F5.4), arriba.
- [x] La hoja del «+» aparece (y el compositor se sigue abriendo desde ella:
      las verificaciones usan `scripts/lib/compose.mjs`).
- [ ] «Iniciativas cerca de ti» con datos reales, en Inicio y en Buscar.

**018 (F6.3)** — `verify:f63`. El 2026-12-08, sin la 018 aplicada: en verde
todo lo que no depende de ella (editar, eliminar, cascadas, Storage, chat, RLS
en negativo de publicaciones, editar la iniciativa).
Con la 018 aplicada (2026-12-08), `verify:f63` entero en verde:
- [x] A no cambia la foto de su publicación (42501).
- [x] Cambiar la hora de una iniciativa → aviso en la campana de quien se unió.
- [x] Cancelar desde el anuncio del feed → aviso, anuncio fuera, ficha
      «Cancelada» sin Unirme, fuera de Buscar; nadie se une ni la edita.
