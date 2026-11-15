-- 015 — La zona de cada persona (F5.2)
--
-- "¿Dónde estás?" para enseñarte las iniciativas de tu zona. Lo que se guarda
-- es una **localidad**, no una posición: el nombre ("Bata"), el país y las
-- coordenadas del centro de esa localidad tal como las da el buscador de
-- lugares, redondeadas a dos decimales (~1 km). Nunca la ubicación del
-- dispositivo.
--
-- Va en su propia tabla y no en `profiles`, porque `profiles` se lee entera sin
-- cuenta (RLS por filas, no por columnas) y las coordenadas no deben salir de
-- aquí:
--
-- - `profile_zones` la lee y la escribe **solo su dueña**.
-- - `public_profile_zones` (vista) enseña a cualquiera "Ciudad, País" y nada
--   más, y solo si la dueña lo ha querido (`visible`). Es una vista con los
--   permisos de quien la creó, a propósito: es la única puerta pública a esta
--   tabla, y no deja pasar coordenadas.
--
-- Día de migraciones: docs/DIA_DE_MIGRACIONES.md.

begin;

create table public.profile_zones (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  name       text not null,
  country    text,
  lat        double precision not null,
  lng        double precision not null,
  visible    boolean not null default false,
  updated_at timestamptz not null default now(),

  constraint profile_zones_name_length check (char_length(btrim(name)) between 1 and 120),
  constraint profile_zones_country_length check (country is null or char_length(country) <= 80),
  -- Aproximada por construcción: dos decimales, ~1 km. La app ya las redondea;
  -- la base no acepta más precisión.
  constraint profile_zones_lat_rounded check (lat between -90 and 90 and lat = round(lat::numeric, 2)::double precision),
  constraint profile_zones_lng_rounded check (lng between -180 and 180 and lng = round(lng::numeric, 2)::double precision)
);

comment on table public.profile_zones is
  'F5.2: la localidad declarada de cada persona (aproximada). Privada; ver public_profile_zones.';

alter table public.profile_zones enable row level security;

create policy "profile_zones_select_own"
  on public.profile_zones for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "profile_zones_insert_own"
  on public.profile_zones for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "profile_zones_update_own"
  on public.profile_zones for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "profile_zones_delete_own"
  on public.profile_zones for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- La única cara pública: "Ciudad, País", si su dueña quiere. Sin coordenadas.
create view public.public_profile_zones as
  select user_id, name, country
  from public.profile_zones
  where visible;

comment on view public.public_profile_zones is
  'F5.2: "Ciudad, País" de quien lo ha hecho visible. Nunca coordenadas.';

grant select on public.public_profile_zones to anon, authenticated;

commit;
