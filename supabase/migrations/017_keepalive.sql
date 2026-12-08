-- 017 — Latido con escritura real (F6.1)
--
-- El plan gratuito de Supabase pausa un proyecto tras una semana con poca
-- actividad de base de datos. En noviembre de 2026 se pausó aunque
-- keepalive.yml hacía cada dos días una lectura anónima con éxito: una lectura
-- mínima no bastó. Desde F6.1 el latido hace además una **transacción de
-- escritura**: llama a public.keepalive(), que actualiza una sola fila.
--
-- - Una tabla de una fila (id = 1) con la hora y el número de latidos. RLS
--   activado y **sin políticas**: nadie la lee ni la escribe directamente.
-- - public.keepalive() es `security definer` y solo hace eso: no recibe
--   argumentos, no lee datos de nadie y no puede crecer (siempre la misma
--   fila). Por eso se puede llamar con la clave anónima, como hace el
--   workflow, sin secretos nuevos. Llamarla mil veces es inofensivo.
--
-- Se aplica sola, fuera del día de migraciones: no toca nada de lo que hay y
-- el latido la necesita ya. Hasta aplicarla, keepalive.yml avisa y sigue con
-- las lecturas.

begin;

create table public.keepalive_beats (
  id smallint primary key default 1 check (id = 1),
  beat_at timestamptz not null default now(),
  beats bigint not null default 0
);

alter table public.keepalive_beats enable row level security;
-- Sin políticas: RLS deniega todo acceso directo. Solo la función escribe.

create function public.keepalive()
returns timestamptz
language sql
security definer
set search_path = ''
as $$
  insert into public.keepalive_beats as k (id, beat_at, beats)
  values (1, now(), 1)
  on conflict (id) do update set beat_at = now(), beats = k.beats + 1
  returning k.beat_at;
$$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;

commit;
