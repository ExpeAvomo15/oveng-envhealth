import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { EntityAvatar } from '@/components/search/entity-avatar';
import { Text } from '@/components/ui';
import { useAuth } from '@/hooks/use-auth';
import { countdown } from '@/lib/dates';
import { formatDistance } from '@/lib/geo';
import { fetchUpcomingInitiatives, rankNearby, type NearbyInitiative } from '@/lib/nearby';
import { getMyZone, profileZonesAvailable } from '@/lib/profile-zone';
import { colors, radius, spacing } from '@/theme';

/**
 * "Iniciativas cerca de ti" (F5.2): tarjetas deslizables con lo que pasa
 * pronto, cerca. Las ordena `rankNearby` (lib/nearby.ts): por distancia a tu
 * zona y, a igual distancia, por gente unida. Las ya celebradas no salen.
 *
 * Si no hay ninguna próxima —o falta la migración 012—, no se pinta nada: un
 * carrusel vacío es ruido.
 */
export type NearbyData = { items: NearbyInitiative[]; hasZone: boolean };

/** Las próximas, ordenadas para quien mira. `null` mientras se cargan. */
export function useNearbyInitiatives(): NearbyData | null {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<{ key: string; data: NearbyData } | null>(null);
  const key = userId ?? '';

  useEffect(() => {
    let live = true;
    (async () => {
      const [upcoming, zone] = await Promise.all([
        fetchUpcomingInitiatives(),
        userId && (await profileZonesAvailable()) ? getMyZone(userId).catch(() => null) : Promise.resolve(null),
      ]);
      const items = rankNearby(upcoming, {
        zone: zone ? { lat: zone.lat, lng: zone.lng } : null,
        country: zone?.country ?? null,
      });
      if (live) setState({ key, data: { items, hasZone: zone !== null } });
    })().catch(() => live && setState({ key, data: { items: [], hasZone: false } }));
    return () => {
      live = false;
    };
    // `key` es quien mira.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state?.key === key ? state.data : null;
}

/** El carrusel, con sus propios datos (Buscar). */
export function NearbyInitiatives({ inset = true }: { inset?: boolean }) {
  const data = useNearbyInitiatives();
  return data ? <NearbyInitiativesView data={data} inset={inset} /> : null;
}

/** El carrusel con datos ya cargados (Inicio, que decide si reserva la fila). */
export function NearbyInitiativesView({ data, inset = true }: { data: NearbyData; inset?: boolean }) {
  const router = useRouter();
  const { session } = useAuth();
  const [now] = useState(() => new Date());
  if (data.items.length === 0) return null;

  return (
    <View style={styles.section} accessibilityLabel="Iniciativas cerca de ti">
      <View style={[styles.head, inset && styles.inset]}>
        <Text variant="subtitle">{data.hasZone ? 'Iniciativas cerca de ti' : 'Próximas iniciativas'}</Text>
        {session && !data.hasZone ? (
          <Pressable onPress={() => router.push('/tu-zona')} accessibilityRole="link" hitSlop={8}>
            <Text variant="captionStrong" color="accent">
              Elegir mi zona
            </Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.row, inset && styles.inset]}>
        {data.items.map((item) => (
          <InitiativeCard key={item.id} item={item} now={now} onPress={() => router.push(`/entidad/${item.slug}`)} />
        ))}
      </ScrollView>
    </View>
  );
}

function InitiativeCard({ item, now, onPress }: { item: NearbyInitiative; now: Date; onPress: () => void }) {
  const when = item.starts_at ? countdown(new Date(item.starts_at), now) : null;
  const where = [item.location_name, item.distanceKm === null
      ? null
      : // La zona es el centro de una ciudad: "a 0 m" de ella no significa nada.
        item.distanceKm < 1
        ? 'a menos de 1 km'
        : formatDistance(item.distanceKm)]
    .filter(Boolean)
    .join(' · ');
  const people = item.participants === 1 ? '1 persona' : `${item.participants} personas`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${item.name}, ${when ?? ''}, ${where}, ${people} se han unido`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.cover}>
        {item.cover_image_url ? (
          <Image source={{ uri: item.cover_image_url }} style={styles.coverImage} contentFit="cover" accessible={false} />
        ) : (
          <EntityAvatar category={item.category} size={44} />
        )}
        {when ? (
          <View style={styles.when}>
            <Text variant="micro" color="text">
              {when}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {item.name}
        </Text>
        {where ? (
          <View style={styles.meta}>
            <Ionicons name="location-outline" size={13} color={colors.textSecondary} />
            <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.flex}>
              {where}
            </Text>
          </View>
        ) : null}
        <View style={styles.meta}>
          <Ionicons name="people-outline" size={13} color={colors.accent} />
          <Text variant="caption" color="accent">
            {people}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // F5.3: el módulo "Sugerencias para ti" de Instagram: blanco, hairlines.
  section: {
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inset: { paddingHorizontal: spacing.md },
  row: { gap: spacing.sm },
  card: {
    width: 200,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.6 },
  cover: {
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  coverImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  when: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.xs,
    backgroundColor: colors.surface,
  },
  body: { gap: spacing.xs, padding: spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
});
