import type { Entity } from './database.types';
import { withRatingsOf, type EntityResult } from './entities';
import { distanceKm, type Point } from './geo';
import { communityInitiativesAvailable } from './initiatives';
import { countParticipants } from './participants';
import { supabase } from './supabase';

/**
 * "Iniciativas cerca de ti" (F5.2).
 *
 * Solo las que **aún no han pasado** y las creó la comunidad (las curadas son
 * organizaciones, no citas). El orden:
 *
 * 1. Con zona declarada: por distancia a tu localidad y, a igual distancia
 *    (redondeada a 5 km), por gente unida: más gente, más arriba.
 * 2. Sin zona, pero con país: las de tu país primero, por gente unida.
 * 3. Sin nada: las que más gente reúnen.
 */

export type NearbyInitiative = EntityResult & { participants: number; distanceKm: number | null };

export type Viewer = { zone: Point | null; country: string | null };

const NEARBY_LIMIT = 6;
/** Lo que se considera "a la misma distancia" al desempatar. */
const BUCKET_KM = 5;

/** Puro, para poder probarlo: ordena y recorta. */
export function rankNearby(
  items: (EntityResult & { participants: number })[],
  viewer: Viewer,
  limit = NEARBY_LIMIT,
): NearbyInitiative[] {
  const withDistance = items.map((item) => ({
    ...item,
    distanceKm:
      viewer.zone && item.lat !== null && item.lng !== null
        ? distanceKm(viewer.zone, { lat: item.lat, lng: item.lng })
        : null,
  }));

  const byPeople = (a: NearbyInitiative, b: NearbyInitiative) => b.participants - a.participants;

  if (viewer.zone) {
    return withDistance
      .sort((a, b) => {
        const da = Math.floor((a.distanceKm ?? Infinity) / BUCKET_KM);
        const db = Math.floor((b.distanceKm ?? Infinity) / BUCKET_KM);
        return da !== db ? da - db : byPeople(a, b);
      })
      .slice(0, limit);
  }
  if (viewer.country) {
    const country = viewer.country.toLowerCase();
    const mine = (item: NearbyInitiative) => (item.country ?? '').toLowerCase() === country;
    return withDistance
      .sort((a, b) => (mine(a) === mine(b) ? byPeople(a, b) : mine(a) ? -1 : 1))
      .slice(0, limit);
  }
  return withDistance.sort(byPeople).slice(0, limit);
}

/**
 * Las próximas de la comunidad, con su gente. Vacío si falta la `012` (sin
 * `starts_at` no hay "próximas").
 */
export async function fetchUpcomingInitiatives(limit = 60): Promise<(EntityResult & { participants: number })[]> {
  // Sin las migraciones 011 y 012 no hay "próximas": ni se pregunta.
  if (!(await communityInitiativesAvailable())) return [];
  const { data, error } = await supabase
    .from('entities')
    .select('*')
    .eq('type', 'iniciativa')
    .not('created_by', 'is', null)
    .gt('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: true })
    .limit(limit);
  if (error || !data) return [];
  // Las canceladas (F6.3), fuera de «cerca de ti».
  const entities = await withRatingsOf((data as Entity[]).filter((entity) => !entity.cancelled_at));
  const counts = await countParticipants(entities.map((entity) => entity.id));
  return entities.map((entity) => ({ ...entity, participants: counts.get(entity.id) ?? 0 }));
}
