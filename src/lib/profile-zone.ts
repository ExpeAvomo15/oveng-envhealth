import type { SupabaseClient } from '@supabase/supabase-js';

import { isMissingTableError } from './entities';
import type { Place } from './geocoding';
import { supabase } from './supabase';

/**
 * La zona de cada persona (F5.2, migración `015`): "¿Dónde estás?", para
 * enseñarte las iniciativas de tu zona.
 *
 * Se guarda una **localidad**, no una posición: su nombre, su país y las
 * coordenadas de su centro tal como las da el buscador, **redondeadas a dos
 * decimales** (~1 km). La tabla solo la lee su dueña; los demás solo ven
 * "Ciudad, País", y solo si ella quiere (`visible`), a través de una vista sin
 * coordenadas.
 */

const db = supabase as unknown as SupabaseClient;

export type ProfileZone = { name: string; country: string | null; lat: number; lng: number; visible: boolean };

/** ¿Está la `015`? Una vez por sesión de la app. */
let available: Promise<boolean> | null = null;
export function profileZonesAvailable(): Promise<boolean> {
  available ??= (async () => {
    const { error } = await db.from('profile_zones').select('user_id').limit(1);
    return error === null;
  })();
  return available;
}

export async function getMyZone(userId: string): Promise<ProfileZone | null> {
  const { data, error } = await db
    .from('profile_zones')
    .select('name, country, lat, lng, visible')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
  return (data as ProfileZone | null) ?? null;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** El país es lo último del detalle del lugar: "Litoral, Guinea Ecuatorial". */
export function countryFromDetail(detail: string): string | null {
  const parts = detail.split(',').map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1]! : null;
}

export async function saveMyZone(userId: string, place: Pick<Place, 'name' | 'detail' | 'lat' | 'lng'>, visible: boolean): Promise<void> {
  const { error } = await db.from('profile_zones').upsert({
    user_id: userId,
    name: place.name.slice(0, 120),
    country: countryFromDetail(place.detail)?.slice(0, 80) ?? null,
    lat: round2(place.lat),
    lng: round2(place.lng),
    visible,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function setZoneVisible(userId: string, visible: boolean): Promise<void> {
  const { error } = await db.from('profile_zones').update({ visible }).eq('user_id', userId);
  if (error) throw error;
}

export async function deleteMyZone(userId: string): Promise<void> {
  const { error } = await db.from('profile_zones').delete().eq('user_id', userId);
  if (error) throw error;
}

/** "Bata, Guinea Ecuatorial" de otra persona, solo si lo ha hecho visible. */
export async function getPublicZone(userId: string): Promise<string | null> {
  // Sin la 015 no se pregunta: sería una petición fallida en cada perfil.
  if (!(await profileZonesAvailable())) return null;
  const { data, error } = await db.from('public_profile_zones').select('name, country').eq('user_id', userId).maybeSingle();
  if (error || !data) return null;
  const row = data as { name: string; country: string | null };
  return row.country ? `${row.name}, ${row.country}` : row.name;
}
