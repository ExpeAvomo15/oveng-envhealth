import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { countdown, formatEventDate } from '@/lib/dates';
import type { EnvironmentalCategoryName } from '@/lib/database.types';
import { fetchOrganized, fetchParticipating, type ProfileInitiative } from '@/lib/profile-initiatives';
import { colors, environmentalCategories, radius, spacing } from '@/theme';

type Filter = 'organiza' | 'participa';

export type ProfileInitiativesProps = {
  userId: string;
  /** El perfil propio: los vacíos invitan a crear o a buscar. */
  own: boolean;
};

/**
 * La pestaña "Iniciativas" del perfil (F5.4), propio y ajeno: un filtro llano,
 * "Organiza" / "Participa", y filas compactas —título, cuándo con su cuenta
 * atrás, dónde y cuántas personas se han unido— que llevan a la ficha.
 */
export function ProfileInitiatives({ userId, own }: ProfileInitiativesProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('organiza');
  const key = `${userId}|${filter}`;
  const [loaded, setLoaded] = useState<{ key: string; items: ProfileInitiative[] | null } | null>(null);
  // La hora de "ahora" se fija al montar, como en la ficha (React Compiler).
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    (filter === 'organiza' ? fetchOrganized(userId) : fetchParticipating(userId))
      .then((items) => active && setLoaded({ key, items }))
      .catch(() => active && setLoaded({ key, items: null }));
    return () => {
      active = false;
    };
    // `key` resume persona y filtro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = loaded?.key === key ? loaded : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Qué iniciativas ver">
        {(
          [
            ['organiza', 'Organiza'],
            ['participa', 'Participa'],
          ] as const
        ).map(([value, label]) => {
          const selected = filter === value;
          return (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={label}
              style={[styles.chip, selected && styles.chipActive]}>
              <Text variant="captionStrong" color={selected ? 'textInverse' : 'text'}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {current === null ? (
        <ActivityIndicator color={colors.icon} style={styles.loading} />
      ) : current.items === null ? (
        <Empty
          icon="cloud-offline-outline"
          title="No se han podido cargar las iniciativas"
          detail="Comprueba la conexión y vuelve a abrir el perfil."
        />
      ) : current.items.length === 0 ? (
        filter === 'organiza' ? (
          <Empty
            icon="calendar-outline"
            title={own ? 'Aún no organizas ninguna iniciativa' : 'Aún no organiza ninguna iniciativa'}
            detail={
              own
                ? 'Una limpieza, una plantada, un paseo para cuidar algo cerca de ti: ponle día y lugar y la gente se une.'
                : 'Cuando organice una, la verás aquí.'
            }
            action={own ? { label: 'Crear una iniciativa', onPress: () => router.push('/iniciativa') } : undefined}
          />
        ) : (
          <Empty
            icon="people-outline"
            title={own ? 'Aún no participas en ninguna iniciativa' : 'Aún no participa en ninguna iniciativa'}
            detail={
              own
                ? 'Busca una cerca de ti y pulsa «Unirme»: te avisaremos el día antes.'
                : 'Cuando se una a alguna, la verás aquí.'
            }
            action={own ? { label: 'Buscar iniciativas', onPress: () => router.push('/buscar') } : undefined}
          />
        )
      ) : (
        <View accessibilityRole="list" accessibilityLabel={filter === 'organiza' ? 'Iniciativas que organiza' : 'Iniciativas en las que participa'}>
          {current.items.map((item) => (
            <InitiativeRow key={item.id} item={item} now={now} onPress={() => router.push(`/entidad/${item.slug}`)} />
          ))}
        </View>
      )}
    </View>
  );
}

function InitiativeRow({ item, now, onPress }: { item: ProfileInitiative; now: number; onPress: () => void }) {
  const startsAt = new Date(item.startsAt);
  const when = countdown(startsAt, new Date(now));
  const category =
    environmentalCategories[item.category as EnvironmentalCategoryName] ?? environmentalCategories.biodiversidad;
  const people = item.joinedCount === 1 ? '1 unido' : `${item.joinedCount} unidos`;
  const where = [item.locationName, people].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${item.name}. ${formatEventDate(startsAt)}, ${item.cancelled ? 'cancelada' : (when ?? 'ya celebrada')}. ${where}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowIcon}>
        <Ionicons name={category.icon} size={20} color={colors.iconPrimary} />
      </View>
      <View style={styles.rowTexts}>
        <Text variant="subtitle" numberOfLines={2}>
          {item.name}
        </Text>
        <Text variant="caption" color={item.cancelled ? 'danger' : when ? 'accent' : 'textSecondary'} numberOfLines={1}>
          {item.cancelled
            ? `Cancelada · ${formatEventDate(startsAt)}`
            : when
              ? `${formatEventDate(startsAt)} · ${when}`
              : `Ya celebrada · ${formatEventDate(startsAt)}`}
        </Text>
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          {where}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.icon} />
    </Pressable>
  );
}

function Empty({
  icon,
  title,
  detail,
  action,
}: {
  icon: 'calendar-outline' | 'people-outline' | 'cloud-offline-outline';
  title: string;
  detail: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={30} color={colors.iconPrimary} />
      </View>
      <Text variant="subtitle" style={styles.centered}>
        {title}
      </Text>
      <Text variant="body" color="textSecondary" style={styles.centered}>
        {detail}
      </Text>
      {action ? <Button label={action.label} variant="ghost" onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingTop: spacing.md,
  },
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  chipActive: {
    backgroundColor: colors.text,
  },
  loading: {
    marginVertical: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTexts: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: colors.iconPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
});
