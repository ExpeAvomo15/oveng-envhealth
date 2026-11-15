import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { EntityResult } from '@/lib/entities';
import { colors, environmentalCategories, radius, spacing } from '@/theme';

export type FeaturedCardProps = {
  entity: EntityResult;
  onPress: () => void;
};

/**
 * El hero "DESTACADO" del mockup 2, en versión ligera.
 *
 * Ligera porque el mockup la pinta con una foto grande y `cover_image_url` va
 * nulo en todo el seed: se usa el degradado de la categoría con su icono, igual
 * que la portada de la ficha, para que las dos se reconozcan como la misma
 * familia.
 *
 * Es una **iniciativa** de la zona activa, elegida por la misma categoría que la
 * medición de arriba (ver `loadZoneData`). Aparece una vez y en un sitio fijo:
 * sin rotaciones ni sorpresas al recargar.
 */
export function FeaturedCard({ entity, onPress }: FeaturedCardProps) {
  const style = environmentalCategories[entity.category];
  const place = entity.location_name ?? entity.country;

  /*
   * F5.3: un módulo de Instagram ("Sugerido para ti"), no un cartel. Blanco,
   * hairlines arriba y abajo, y el único color es el del dato: el glifo de la
   * categoría. Sin degradado.
   */
  return (
    <View style={styles.module}>
      <Text variant="subtitle" style={styles.title}>
        Destacado
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="link"
        accessibilityLabel={`Destacado: ${entity.name}${place ? `, en ${place}` : ''}`}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={[styles.mark, { borderColor: style.color }]}>
          <Ionicons name={style.icon} size={26} color={style.color} />
        </View>

        <View style={styles.texts}>
          <Text variant="subtitle" numberOfLines={1}>
            {entity.name}
          </Text>
          {entity.description ? (
            <Text variant="body" color="textSecondary" numberOfLines={2}>
              {entity.description}
            </Text>
          ) : null}
          {place ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {place}
            </Text>
          ) : null}
        </View>

        <Ionicons name="chevron-forward" size={18} color={colors.icon} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  module: {
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: {
    paddingHorizontal: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  mark: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.5,
  },
});
