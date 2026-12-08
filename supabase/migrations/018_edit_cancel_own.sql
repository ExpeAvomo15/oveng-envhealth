-- 018 — Editar y eliminar lo propio, cancelar iniciativas (F6.3)
--
-- Lo de Instagram: el «···» de lo tuyo. La app ya podía editar y borrar sus
-- publicaciones (políticas de la 001); esta migración **acota** lo que se
-- edita y añade lo que no existía:
--
-- 1. **Publicaciones: solo el texto.** Hasta ahora la política de UPDATE de la
--    001 dejaba cambiar cualquier columna de una publicación propia (la foto,
--    la fecha, a qué entidad apunta). Como en los mensajes (F4.6) y en las
--    iniciativas (F5.1), la política dice **quién** y el permiso de columna
--    dice **qué**: `content` y `hashtags`. La foto no cambia, como en
--    Instagram. Borrar sigue igual: lo hace su autor y caen en cascada
--    comentarios, «me gusta» y avisos; el mensaje que la compartió se queda
--    con `shared_post_id` nulo (009) y la app dice «ya no está disponible».
--
-- 2. **Cancelar una iniciativa** (`entities.cancelled_at`). Quien la
--    administra la cancela una vez y no se deshace; la hora la pone la base.
--    Al cancelarla: se avisa en la campana a cada persona que se había unido,
--    se borran sus recordatorios, se retira su anuncio del feed (como al
--    borrarla, 016) y nadie más puede unirse. Una cancelada no se edita.
--
-- 3. **Avisar de los cambios**: si cambia la fecha, la hora o el lugar de una
--    iniciativa, la campana avisa a quienes se unieron, y sus recordatorios se
--    rehacen con la fecha nueva.
--
-- Tipos nuevos de aviso, `initiative_updated` e `initiative_cancelled`: como
-- en la 014, se comparan como texto en el `check` (un valor de enum recién
-- añadido no se puede usar como enum en la misma transacción).
--
-- Va después de la 017. Fuera del día de migraciones a petición del autor
-- (F6.3 se verifica contra la demo real): se aplica en el SQL Editor.

begin;

-- --- 1. Publicaciones: editar solo el texto ---------------------------------------

revoke update on public.posts from anon, authenticated;
grant update (content, hashtags) on public.posts to authenticated;

-- --- 2. Iniciativas canceladas -------------------------------------------------------

alter table public.entities add column cancelled_at timestamptz;

comment on column public.entities.cancelled_at is
  'F6.3: cuándo se canceló la iniciativa (la pone la base). Nula = en pie. No se deshace.';

grant update (cancelled_at) on public.entities to authenticated;

-- Unirse, solo a las futuras **y en pie**.
drop policy "initiative_participants_insert_own_upcoming" on public.initiative_participants;
create policy "initiative_participants_insert_own_upcoming"
  on public.initiative_participants for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.entities e
      where e.id = entity_id
        and e.type = 'iniciativa'
        and e.created_by is not null
        and e.starts_at > now()
        and e.cancelled_at is null
    )
  );

/**
 * Las reglas de una iniciativa de la comunidad (012), más las de cancelar:
 * una cancelada no cambia, cancelar no se deshace, no se cancela una ya
 * celebrada y la hora de cancelar es la del servidor.
 */
create or replace function public.check_community_initiative()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  money constant text :=
    '(https?://|www\.|bizum|paypal|gofundme|kickstarter|verkami|iban\M|transferencia|'
    || 'cuenta bancaria|donativo|donaci[oó]n|donad\M|dona ya|crowdfunding|€|\$|'
    || '\meuros?\M|\mprecio\M|\mpaga[rd]?\M|\mpago\M|\mcuota\M|\mentradas?\M a la venta)';
begin
  if new.created_by is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.cancelled_at is not null then
    raise exception 'Esta iniciativa está cancelada.'
      using errcode = 'P0001', hint = 'iniciativa_cancelada';
  end if;

  if tg_op = 'INSERT' then
    new.cancelled_at := null;
  elsif new.cancelled_at is not null then
    if old.starts_at <= now() then
      raise exception 'Esta iniciativa ya se celebró: no se puede cancelar.'
        using errcode = 'P0001', hint = 'iniciativa_pasada';
    end if;
    new.cancelled_at := now();
  end if;

  if (new.name || ' ' || coalesce(new.description, '')) ~* money then
    raise exception 'Las iniciativas son acciones voluntarias: sin pagos, donaciones ni enlaces.'
      using errcode = 'P0001', hint = 'iniciativa_monetaria';
  end if;

  -- Cambiar la fecha a una ya pasada no: una iniciativa celebrada no se "mueve".
  if tg_op = 'UPDATE' and new.starts_at is distinct from old.starts_at and new.starts_at <= now() then
    raise exception 'La fecha tiene que ser futura.'
      using errcode = 'P0001', hint = 'iniciativa_pasada';
  end if;

  return new;
end;
$$;

-- --- 3. Avisos de cambio y de cancelación -------------------------------------------

alter type public.notification_type add value 'initiative_updated';
alter type public.notification_type add value 'initiative_cancelled';

alter table public.notifications drop constraint notifications_shape;
alter table public.notifications
  add constraint notifications_shape check (
    (type::text = 'follow' and post_id is null and comment_id is null and entity_id is null and actor_id is not null)
    or (type::text in ('like', 'share_to_chat') and post_id is not null and comment_id is null and entity_id is null and actor_id is not null)
    or (type::text = 'comment' and post_id is not null and comment_id is not null and entity_id is null and actor_id is not null)
    or (type::text in ('reminder_day', 'reminder_soon') and entity_id is not null and post_id is null and comment_id is null and actor_id is null)
    or (type::text in ('initiative_updated', 'initiative_cancelled') and entity_id is not null and post_id is null and comment_id is null)
  );

-- El índice de la 014 impedía **cualquier** segundo aviso de la misma
-- iniciativa y tipo: con dos cambios de fecha, el segundo no llegaría. Queda
-- solo para los recordatorios, que son los que no se repiten. (Sus dos valores
-- son de la 014, ya confirmados: aquí se pueden usar como enum, y tienen que
-- serlo, porque `::text` no es inmutable y un índice parcial lo exige.)
drop index public.notifications_reminder_once;
create unique index notifications_reminder_once
  on public.notifications (user_id, entity_id, type)
  where entity_id is not null and type in ('reminder_day', 'reminder_soon');

/**
 * Tras cambiar una iniciativa de la comunidad: si se cancela, aviso a cada
 * participante, fuera sus recordatorios y su anuncio; si cambian fecha, hora o
 * lugar, aviso y recordatorios rehechos. `security definer`: escribe avisos
 * de otras personas, que la app no puede.
 */
create function public.notify_initiative_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := coalesce((select auth.uid()), new.created_by);
  kind text;
begin
  if new.created_by is null or new.type <> 'iniciativa' then
    return new;
  end if;

  if new.cancelled_at is not null and old.cancelled_at is null then
    kind := 'initiative_cancelled';
    delete from public.posts where entity_id = new.id;
  elsif new.starts_at is distinct from old.starts_at
     or new.lat is distinct from old.lat
     or new.lng is distinct from old.lng
     or new.location_name is distinct from old.location_name then
    kind := 'initiative_updated';
  else
    return new;
  end if;

  -- Los recordatorios ya creados dicen la fecha vieja (o ya no hay evento).
  delete from public.notifications
  where entity_id = new.id and type::text in ('reminder_day', 'reminder_soon');

  -- Un solo aviso de cambio sin leer por persona: el último manda.
  if kind = 'initiative_updated' then
    delete from public.notifications
    where entity_id = new.id and type::text = 'initiative_updated' and not read;
  end if;

  insert into public.notifications (user_id, actor_id, type, entity_id)
  select p.user_id, actor, kind::public.notification_type, new.id
  from public.initiative_participants p
  where p.entity_id = new.id
    and p.user_id is distinct from actor;

  return new;
end;
$$;

create trigger entities_notify_initiative_change
  after update on public.entities
  for each row execute function public.notify_initiative_change();

revoke execute on function public.notify_initiative_change() from public, anon, authenticated;

-- Los recordatorios, solo de las que siguen en pie. `create or replace`
-- conserva los permisos de la 014.
create or replace function public.create_due_reminders(p_user uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  created integer := 0;
  n integer;
begin
  insert into public.notifications (user_id, actor_id, type, entity_id)
  select p.user_id, null, 'reminder_day'::public.notification_type, e.id
  from public.initiative_participants p
  join public.entities e on e.id = p.entity_id
  where (p_user is null or p.user_id = p_user)
    and e.cancelled_at is null
    and e.starts_at > now() + interval '3 hours'
    and e.starts_at <= now() + interval '24 hours'
  on conflict do nothing;
  get diagnostics n = row_count;
  created := created + n;

  insert into public.notifications (user_id, actor_id, type, entity_id)
  select p.user_id, null, 'reminder_soon'::public.notification_type, e.id
  from public.initiative_participants p
  join public.entities e on e.id = p.entity_id
  where (p_user is null or p.user_id = p_user)
    and e.cancelled_at is null
    and e.starts_at > now()
    and e.starts_at <= now() + interval '3 hours'
  on conflict do nothing;
  get diagnostics n = row_count;
  return created + n;
end;
$$;

commit;
