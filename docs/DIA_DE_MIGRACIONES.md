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

## Pendiente de verificar contra la base real

Lo que hoy solo está comprobado en PGlite o simulado en el navegador. Cada línea
es una comprobación que hay que ver en verde ese día.

**010 (F5.0)**
- [ ] Una cuenta no puede ponerse `verified = true` (se queda en `false`).
- [ ] Una biografía de 151 caracteres no entra.

**011 (F5.1)** — `verify:f51`, sección 2 en adelante
- [ ] RLS en negativo: anónimo, empresa, lugar, en nombre de otra, sin dueña,
      verificada, con enlace.
- [ ] Administradora automática, sola; otra cuenta no edita ni reclama; nadie
      edita una curada; ni su administradora cambia el tipo.
- [ ] La cuarta del día no entra.
- [ ] Crear por la interfaz → página con «Creada por la comunidad» → Buscar y
      mapa → otra cuenta escribe a quien la organiza.

**012–015 (F5.2)** — `verify:f52` las simula hoy; ese día, comprobar de verdad:
- [ ] Crear una iniciativa sin fecha o en el pasado falla en la base, no solo
      en el formulario; con "bizum", un enlace o "€", también.
- [ ] Unirse: solo en nombre propio, solo a futuras; el contador real.
- [ ] Recordatorios: unirse a una de mañana y abrir la app → «Mañana: …» en la
      campana, una sola vez; salirse la borra.
- [ ] `sync_my_reminders` no crea avisos de otra persona; `sync_all_reminders`
      no se puede llamar por RPC.
- [ ] Zona: solo su dueña la lee; la vista pública da «Ciudad, País» y nada
      más, y solo si es visible; una coordenada con más de dos decimales no
      entra.
- [ ] Registro → «¿Dónde estás?» → feed; Editar perfil → «Tu zona».
- [ ] La hoja del «+» aparece (y el compositor se sigue abriendo desde ella:
      las verificaciones usan `scripts/lib/compose.mjs`).
- [ ] «Iniciativas cerca de ti» con datos reales, en Inicio y en Buscar.
