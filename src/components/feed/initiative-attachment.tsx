import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import { countdown, formatEventDate } from '@/lib/dates';
import type { EnvironmentalCategoryName } from '@/lib/database.types';
import type { FeedInitiative } from '@/lib/feed';
import { joinInitiative, leaveInitiative } from '@/lib/participants';
import { colors, environmentalCategories, spacing } from '@/theme';

/**
 * Lo que una publicación que anuncia una iniciativa añade a la tarjeta (F5.4):
 *
 * - `InitiativeCover`: cuando la iniciativa no tiene foto, ocupa el sitio de la
 *   foto. Gris plano con el glifo de su tipo, título, cuándo y dónde (regla 1:
 *   la interfaz no decora, F5.3).
 * - `InitiativeBar`: bajo la foto, como la barra de "Ver tienda" de Instagram.
 *   El texto lleva a la ficha; al lado, **Unirme** sin salir del feed.
 */

function categoryOf(initiative: FeedInitiative) {
  return environmentalCategories[initiative.category as EnvironmentalCategoryName] ?? environmentalCategories.biodiversidad;
}

function placeOf(initiative: FeedInitiative): string {
  return [initiative.locationName, initiative.country].filter(Boolean).join(', ');
}

export function InitiativeCover({ initiative }: { initiative: FeedInitiative }) {
  const router = useRouter();
  const startsAt = new Date(initiative.startsAt);
  const place = placeOf(initiative);
  return (
    <Pressable
      onPress={() => router.push(`/entidad/${initiative.slug}`)}
      accessibilityRole="link"
      accessibilityLabel={`Iniciativa ${initiative.name}. ${formatEventDate(startsAt)}${place ? `, en ${place}` : ''}. Ver la iniciativa`}
      style={({ pressed }) => [styles.cover, pressed && styles.pressed]}>
      <View style={styles.coverIcon}>
        <Ionicons name={categoryOf(initiative).icon} size={30} color={colors.iconPrimary} />
      </View>
      <Text variant="label" color="textSecondary" style={styles.centered}>
        INICIATIVA
      </Text>
      <Text variant="display" numberOfLines={3} style={styles.centered}>
        {initiative.name}
      </Text>
      <Text variant="bodyStrong" style={styles.centered}>
        {formatEventDate(startsAt)}
      </Text>
      {place ? (
        <Text variant="body" color="textSecondary" numberOfLines={2} style={styles.centered}>
          {place}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function InitiativeBar({
  initiative,
  viewerId,
}: {
  initiative: FeedInitiative;
  viewerId: string | null;
}) {
  const router = useRouter();
  const startsAt = new Date(initiative.startsAt);
  // La hora de "ahora" se fija al montar: un render no lee el reloj (React Compiler).
  const [now] = useState(() => Date.now());
  const past = startsAt.getTime() <= now;
  const when = countdown(startsAt, new Date(now));
  const own = viewerId !== null && viewerId === initiative.createdBy;

  /**
   * Estado optimista, guardado con la iniciativa a la que pertenece —como el
   * "me gusta" de la tarjeta—: si FlatList recicla la tarjeta para otra
   * publicación, vuelve solo al valor del servidor.
   */
  const [optimistic, setOptimistic] = useState<{ id: string; joined: boolean; count: number } | null>(null);
  const current = optimistic?.id === initiative.id ? optimistic : null;
  const joined = current?.joined ?? initiative.joinedByViewer;
  const count = current?.count ?? initiative.joinedCount;
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!viewerId) {
      router.push('/welcome');
      return;
    }
    // Un doble toque no hace dos escrituras; y aunque las hiciera, la clave
    // primaria de `initiative_participants` no duplica.
    if (busy) return;
    const next = !joined;
    setBusy(true);
    setOptimistic({ id: initiative.id, joined: next, count: Math.max(0, count + (next ? 1 : -1)) });
    try {
      if (next) await joinInitiative(initiative.id, viewerId);
      else await leaveInitiative(initiative.id, viewerId);
      showToast(next ? 'Te has unido. Te avisaremos el día antes.' : 'Ya no estás en esta iniciativa.');
    } catch {
      setOptimistic({ id: initiative.id, joined: !next, count });
      showToast('No se ha podido completar. Prueba otra vez.');
    } finally {
      setBusy(false);
    }
  }

  const place = initiative.locationName;
  const people = count === 1 ? '1 unido' : `${count} unidos`;

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => router.push(`/entidad/${initiative.slug}`)}
        accessibilityRole="link"
        accessibilityLabel={`Ver la iniciativa ${initiative.name}`}
        style={({ pressed }) => [styles.barText, pressed && styles.pressed]}>
        <Ionicons name="calendar-outline" size={22} color={colors.iconPrimary} />
        <View style={styles.flex}>
          <Text variant="subtitle" numberOfLines={1}>
            {initiative.name}
          </Text>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {past ? 'Ya celebrada' : when}
            {place ? ` · ${place}` : ''}
            {initiative.canJoin ? ` · ${people}` : ''}
          </Text>
        </View>
      </Pressable>

      {own ? (
        <Text variant="captionStrong" color="textSecondary" accessibilityLabel="La organizas tú">
          Organizas
        </Text>
      ) : !past && initiative.canJoin ? (
        <Button
          label={joined ? 'Te has unido' : 'Unirme'}
          icon={joined ? 'checkmark' : undefined}
          variant={joined ? 'secondary' : 'primary'}
          size="sm"
          onPress={toggle}
          style={styles.join}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  coverIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: colors.iconPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  barText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  join: {
    // Mismo ancho en los dos estados, como Seguir/Siguiendo.
    minWidth: 120,
  },
  pressed: {
    opacity: 0.5,
  },
});
