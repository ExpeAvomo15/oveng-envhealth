-- 016 — Ciclo de vida de una iniciativa de la comunidad (F5.4)
--
-- Tres huecos que la app sola no puede cerrar:
--
-- 1. **Sin organizadora, no hay iniciativa.** La 011 puso `created_by` con
--    `on delete set null`: al borrarse la cuenta, su iniciativa quedaba sin
--    dueña y **indistinguible del contenido curado** (pasó con cuentas de
--    prueba el día de migraciones). Ahora cae con la cuenta, y con ella sus
--    participantes y recordatorios (cascadas de la 013 y la 014). Lo curado
--    (`created_by` nulo) no se ve afectado.
-- 2. **Si la iniciativa desaparece, su anuncio también.** Crear una
--    iniciativa publica sola un post enlazado por `posts.entity_id` (007), que
--    es `on delete set null`: el post quedaría anunciando un evento que ya no
--    existe, sin forma de saber que era un anuncio. Un trigger borra las
--    publicaciones que apuntan a una iniciativa cuando esta se borra. Lo más
--    simple y honesto: retirarlo. Las publicaciones etiquetadas en un **lugar**
--    siguen como estaban (se quedan sin etiqueta).
-- 3. **Día, hora y lugar, también en la base.** La 012 exige la fecha; el
--    lugar solo lo exigía el formulario. `not valid`: no revisa lo que ya hay.
--
-- Hoy la app no borra iniciativas (backlog post-F3): esto cubre borrar una
-- cuenta y la retirada por moderación con `service_role`.
--
-- Va después de la 015. No es re-ejecutable. Hasta aplicarla, la app funciona
-- igual: solo cambia qué pasa al borrar. Día de migraciones:
-- docs/DIA_DE_MIGRACIONES.md.

begin;

-- --- 1. La iniciativa cae con quien la organiza ---------------------------------

alter table public.entities
  drop constraint entities_created_by_fkey,
  add constraint entities_created_by_fkey
    foreign key (created_by) references public.profiles (id) on delete cascade;

comment on column public.entities.created_by is
  'F5.1: quién creó la iniciativa desde la app. Nulo = contenido curado del seed. F5.4: borrar la cuenta borra sus iniciativas.';

-- --- 2. Retirar su anuncio --------------------------------------------------------

create function public.retire_initiative_posts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.type = 'iniciativa' then
    delete from public.posts where entity_id = old.id;
  end if;
  return old;
end;
$$;

comment on function public.retire_initiative_posts() is
  'F5.4: al borrar una iniciativa se retiran las publicaciones que la anuncian.';

create trigger entities_retire_initiative_posts
  before delete on public.entities
  for each row execute function public.retire_initiative_posts();

revoke execute on function public.retire_initiative_posts() from public, anon, authenticated;

-- --- 3. Las de la comunidad, con lugar ---------------------------------------------

alter table public.entities
  add constraint entities_community_place
    check (created_by is null or (lat is not null and lng is not null)) not valid;

commit;
