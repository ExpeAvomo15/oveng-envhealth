-- 014 — Recordatorios de las iniciativas en la campana (F5.2)
--
-- Al unirte a una iniciativa, la campana te avisa **el día antes** y **unas
-- tres horas antes**. Honesto con la infraestructura que hay:
--
-- - **La app los genera al abrirse** llamando a `sync_my_reminders()`: crea
--   los avisos que ya tocan a quien llama, y solo a quien llama. Funciona en el
--   plan gratuito sin programar nada, y la campana solo se mira con la app
--   abierta, así que llegan cuando se pueden ver.
-- - **`sync_all_reminders()`** hace lo mismo para todo el mundo y está lista
--   para pg_cron (Integrations → Cron), opcional: hará falta cuando haya email
--   (SMTP/Resend) o push (PWA), que tienen que salir sin la app abierta. Con el
--   proyecto pausado no corre nada: por eso no es la vía principal.
-- - Sin repetirse: un índice único por persona, iniciativa y tipo.
-- - Al salirte de una iniciativa, sus avisos pendientes se van.
--
-- `notifications` (009) cambia: `entity_id`, `actor_id` puede ser nulo (un
-- recordatorio no lo "hace" nadie) y dos tipos nuevos. Los tipos nuevos se
-- comparan como texto en el `check`: un valor de enum recién añadido no se
-- puede usar como enum en la misma transacción.
--
-- Va después de la 009 y la 013. Día de migraciones: docs/DIA_DE_MIGRACIONES.md.

begin;

alter type public.notification_type add value 'reminder_day';
alter type public.notification_type add value 'reminder_soon';

alter table public.notifications
  add column entity_id uuid references public.entities (id) on delete cascade,
  alter column actor_id drop not null;

alter table public.notifications drop constraint notifications_not_self;
alter table public.notifications
  add constraint notifications_not_self check (actor_id is null or user_id <> actor_id);

alter table public.notifications drop constraint notifications_shape;
alter table public.notifications
  add constraint notifications_shape check (
    (type::text = 'follow' and post_id is null and comment_id is null and entity_id is null and actor_id is not null)
    or (type::text in ('like', 'share_to_chat') and post_id is not null and comment_id is null and entity_id is null and actor_id is not null)
    or (type::text = 'comment' and post_id is not null and comment_id is not null and entity_id is null and actor_id is not null)
    or (type::text in ('reminder_day', 'reminder_soon') and entity_id is not null and post_id is null and comment_id is null and actor_id is null)
  );

-- Un aviso de cada tipo por persona e iniciativa, nunca dos.
create unique index notifications_reminder_once
  on public.notifications (user_id, entity_id, type)
  where entity_id is not null;

/**
 * Crea los avisos que ya tocan para las iniciativas futuras a las que se ha
 * unido `p_user` (o todo el mundo si es nulo): "mañana" cuando falten menos de
 * 24 h, "dentro de un rato" cuando falten menos de 3 h. Devuelve cuántos creó.
 */
create function public.create_due_reminders(p_user uuid)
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
    and e.starts_at > now()
    and e.starts_at <= now() + interval '3 hours'
  on conflict do nothing;
  get diagnostics n = row_count;
  return created + n;
end;
$$;

/** La que llama la app al abrirse: solo los avisos de quien llama. */
create function public.sync_my_reminders()
returns integer
language sql
security definer
set search_path = ''
as $$
  select case when auth.uid() is null then 0 else public.create_due_reminders(auth.uid()) end;
$$;

/** Para pg_cron (opcional): los avisos de todo el mundo. */
create function public.sync_all_reminders()
returns integer
language sql
security definer
set search_path = ''
as $$
  select public.create_due_reminders(null);
$$;

revoke execute on function public.create_due_reminders(uuid) from public, anon, authenticated;
revoke execute on function public.sync_all_reminders() from public, anon, authenticated;
revoke execute on function public.sync_my_reminders() from public, anon;
grant execute on function public.sync_my_reminders() to authenticated;

/** Salirse de una iniciativa se lleva sus avisos sin leer. */
create function public.drop_reminders_on_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications
  where user_id = old.user_id and entity_id = old.entity_id and not read;
  return old;
end;
$$;

create trigger initiative_participants_drop_reminders
  after delete on public.initiative_participants
  for each row execute function public.drop_reminders_on_leave();

revoke execute on function public.drop_reminders_on_leave() from public, anon, authenticated;

commit;

-- OPCIONAL (cuando haya email o push): con pg_cron activado en Integrations →
-- Cron, cada 15 minutos:
--
--   select cron.schedule('oveng-recordatorios', '*/15 * * * *', 'select public.sync_all_reminders()');
