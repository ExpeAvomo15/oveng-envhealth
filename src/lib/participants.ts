import type { SupabaseClient } from '@supabase/supabase-js';

import { isMissingTableError } from './entities';
import { supabase } from './supabase';

/**
 * Unirse a una iniciativa (F5.2, migración `013`).
 *
 * Público, como seguir: "12 personas se han unido" y sus caras se ven sin
 * cuenta. Te unes y te sales tú, y solo a iniciativas que aún no han pasado:
 * lo impone RLS. Sin la `013`, nadie se ha unido y el botón no se ofrece.
 */

// Sin tipos generados para la tabla, como lib/messages.ts.
const db = supabase as unknown as SupabaseClient;

export type Participant = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

export type Participation = {
  /** `false` si la `013` no está aplicada: no se ofrece unirse. */
  available: boolean;
  count: number;
  /** Las primeras caras, las más recientes primero. */
  faces: Participant[];
  joined: boolean;
};

const FACES = 8;

export async function getParticipation(entityId: string, viewerId: string | null): Promise<Participation> {
  const [list, mine] = await Promise.all([
    db
      .from('initiative_participants')
      .select('created_at, person:profiles!initiative_participants_user_id_fkey ( id, username, display_name, avatar_url )', {
        count: 'exact',
      })
      .eq('entity_id', entityId)
      .order('created_at', { ascending: false })
      .limit(FACES),
    viewerId
      ? db.from('initiative_participants').select('user_id').eq('entity_id', entityId).eq('user_id', viewerId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (list.error) {
    if (isMissingTableError(list.error)) return { available: false, count: 0, faces: [], joined: false };
    throw list.error;
  }
  const faces = ((list.data ?? []) as unknown as { person: Participant | null }[])
    .map((row) => row.person)
    .filter((person): person is Participant => person !== null);
  return { available: true, count: list.count ?? faces.length, faces, joined: mine.data !== null };
}

/** Unirse. Idempotente: si ya estabas, la clave primaria choca y vale igual. */
export async function joinInitiative(entityId: string, userId: string): Promise<void> {
  const { error } = await db.from('initiative_participants').insert({ entity_id: entityId, user_id: userId });
  if (error && error.code !== '23505') throw error;
}

export async function leaveInitiative(entityId: string, userId: string): Promise<void> {
  const { error } = await db.from('initiative_participants').delete().eq('entity_id', entityId).eq('user_id', userId);
  if (error) throw error;
}

/** Cuántas personas se han unido a cada iniciativa, para ordenar "cerca de ti". */
export async function countParticipants(entityIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (entityIds.length === 0) return counts;
  const { data, error } = await db.from('initiative_participants').select('entity_id').in('entity_id', entityIds);
  if (error) return counts;
  for (const row of (data ?? []) as { entity_id: string }[]) {
    counts.set(row.entity_id, (counts.get(row.entity_id) ?? 0) + 1);
  }
  return counts;
}

/** "Se ha unido 1 persona" / "12 personas se han unido". */
export function joinedLabel(count: number): string {
  if (count === 0) return 'Aún no se ha unido nadie. ¡Sé la primera persona!';
  return count === 1 ? '1 persona se ha unido' : `${count} personas se han unido`;
}
