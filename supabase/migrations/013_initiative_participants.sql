-- 013 — Unirse a una iniciativa (F5.2)
--
-- "Unirme" es la acción estrella de una iniciativa: quién va. Una fila por
-- persona e iniciativa (clave primaria compuesta: unirse dos veces no duplica).
--
-- - Se lee sin cuenta: "12 personas se han unido" y sus avatares son públicos,
--   como seguir (F2.2). Unirse es un gesto público.
-- - Te unes y te sales **solo tú**.
-- - Solo a iniciativas de la comunidad con fecha **futura**: a una ya celebrada
--   no se une nadie.
--
-- Va después de la 012 (usa `starts_at`). Día de migraciones:
-- docs/DIA_DE_MIGRACIONES.md.

begin;

create table public.initiative_participants (
  entity_id  uuid not null references public.entities (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entity_id, user_id)
);

comment on table public.initiative_participants is
  'F5.2: quién se ha unido a cada iniciativa. Público; se une y se sale cada cual.';

-- "Mis iniciativas" (los recordatorios) pregunta por persona.
create index initiative_participants_user_idx on public.initiative_participants (user_id);

alter table public.initiative_participants enable row level security;

create policy "initiative_participants_select_public"
  on public.initiative_participants for select
  to anon, authenticated
  using (true);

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
    )
  );

create policy "initiative_participants_delete_own"
  on public.initiative_participants for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Sin UPDATE: una fila de "me uno" no tiene nada que cambiar.

commit;
