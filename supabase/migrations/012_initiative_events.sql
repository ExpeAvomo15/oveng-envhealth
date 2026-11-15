-- 012 — Iniciativas como eventos concretos (F5.2)
--
-- Una iniciativa de OVENG es una ACCIÓN AMBIENTAL PRÁCTICA Y CONCRETA —limpiar
-- una playa, plantar árboles, proteger animales—, con fecha, hora y lugar, y no
-- monetaria: OVENG conecta manos, no dinero (docs/00_VISION.md).
--
-- - `starts_at`: cuándo empieza. **Obligatorio** en las de la comunidad y
--   siempre en el futuro al crearla. Las curadas del seed (organizaciones, sin
--   `created_by`) no lo llevan.
-- - Guardarraíl anti-monetario: ni enlaces ni lenguaje de pago o donación en el
--   nombre ni en la descripción. Es un filtro grueso, a propósito: lo fino es
--   reportar páginas (backlog obligatorio antes de abrir al público).
--
-- Va después de la 011 (usa `created_by` y sus políticas). Día de migraciones:
-- docs/DIA_DE_MIGRACIONES.md.

begin;

alter table public.entities add column starts_at timestamptz;

comment on column public.entities.starts_at is
  'F5.2: cuándo es la iniciativa (fecha y hora). Obligatorio en las creadas por la comunidad.';

-- Las de la comunidad, siempre con fecha. Las curadas (created_by nulo), no.
alter table public.entities
  add constraint entities_community_has_date check (created_by is null or starts_at is not null);

create index entities_upcoming_idx
  on public.entities (starts_at)
  where created_by is not null and starts_at is not null;

-- Crear: lo de la 011 y, además, con fecha futura.
drop policy "entities_insert_community_initiative" on public.entities;
create policy "entities_insert_community_initiative"
  on public.entities for insert
  to authenticated
  with check (
    type = 'iniciativa'
    and created_by = (select auth.uid())
    and verified = false
    and website is null
    and starts_at > now()
  );

-- Editar la fecha también, como el resto de su ficha.
grant update (starts_at) on public.entities to authenticated;

/**
 * Lo que no puede ser una iniciativa: una colecta, una venta, un enlace.
 * Solo en las de la comunidad, y al crear o cambiar nombre, descripción o fecha.
 */
create function public.check_community_initiative()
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

create trigger entities_check_community
  before insert or update on public.entities
  for each row execute function public.check_community_initiative();

revoke execute on function public.check_community_initiative() from public, anon, authenticated;

commit;
