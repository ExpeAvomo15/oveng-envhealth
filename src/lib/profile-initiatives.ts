import type { SupabaseClient } from '@supabase/supabase-js';

import { supabase } from './supabase';

/**
 * Las iniciativas de una persona, para la pestaña "Iniciativas" de su perfil
 * (F5.4): las que **organiza** (las creó: `created_by`, `011`) y en las que
 * **participa** (se unió: `initiative_participants`, `013`).
 *
 * Las dos son públicas, como todo lo que se lee en OVENG: crear una iniciativa
 * ya es público, y unirse también —su ficha enseña quién se ha unido desde
 * F5.2—. El perfil solo las reúne.
 */

// Sin tipos generados para la tabla de participantes, como lib/participants.ts.
const db = supabase as unknown as SupabaseClient;

export type ProfileInitiative = {
  id: string;
  slug: string;
  name: string;
  startsAt: string;
  locationName: string | null;
  category: string;
  joinedCount: number;
  /** F6.3: cancelada por quien la organiza. Falso sin la `018`. */
  cancelled: boolean;
};

type Raw = {
  id: string;
  slug: string;
  name: string;
  starts_at: string | null;
  location_name: string | null;
  category: string;
  joined_count?: { count: number }[];
  cancelled_at?: string | null;
};

const BASE_COLUMNS = 'id, slug, name, starts_at, location_name, category, joined_count:initiative_participants ( count )';
/** ¿Está la `018`? Se supone que sí; si la columna falta, se pide sin ella y se recuerda. */
let withCancelled = true;
const columns = () => (withCancelled ? `${BASE_COLUMNS}, cancelled_at` : BASE_COLUMNS);

async function withFallback<T extends { error: { code?: string; message?: string } | null }>(run: () => PromiseLike<T>): Promise<T> {
  const result = await run();
  if (withCancelled && result.error && /cancelled_at/.test(result.error.message ?? '')) {
    withCancelled = false;
    return run();
  }
  return result;
}

function toItem(row: Raw | null): ProfileInitiative | null {
  if (!row || !row.starts_at) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    startsAt: row.starts_at,
    locationName: row.location_name,
    category: row.category,
    joinedCount: row.joined_count?.[0]?.count ?? 0,
    cancelled: Boolean(row.cancelled_at),
  };
}

/**
 * Las próximas primero (la más cercana arriba) y después las ya celebradas, de
 * la más reciente a la más antigua: lo que va a pasar es lo que interesa.
 */
export function sortForProfile(items: ProfileInitiative[], now = Date.now()): ProfileInitiative[] {
  const time = (item: ProfileInitiative) => new Date(item.startsAt).getTime();
  const upcoming = items.filter((item) => time(item) > now).sort((a, b) => time(a) - time(b));
  const past = items.filter((item) => time(item) <= now).sort((a, b) => time(b) - time(a));
  return [...upcoming, ...past];
}

export async function fetchOrganized(userId: string): Promise<ProfileInitiative[]> {
  const { data, error } = await withFallback(() =>
    db
      .from('entities')
      .select(columns())
      .eq('created_by', userId)
      .eq('type', 'iniciativa')
      .not('starts_at', 'is', null)
      .limit(60),
  );
  if (error) throw error;
  return sortForProfile(((data ?? []) as unknown as Raw[]).map(toItem).filter((item): item is ProfileInitiative => item !== null));
}

export async function fetchParticipating(userId: string): Promise<ProfileInitiative[]> {
  const { data, error } = await withFallback(() =>
    db
      .from('initiative_participants')
      .select(`entity:entities!initiative_participants_entity_id_fkey ( ${columns()} )`)
      .eq('user_id', userId)
      .limit(60),
  );
  if (error) throw error;
  return sortForProfile(
    ((data ?? []) as unknown as { entity: Raw | null }[]).map((row) => toItem(row.entity)).filter((item): item is ProfileInitiative => item !== null),
  );
}
