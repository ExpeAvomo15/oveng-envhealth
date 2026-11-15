import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { colors, environmentalCategories, radius, screenPadding, shadows, spacing } from '@/theme';
import type { EnvironmentalCategoryName } from '@/lib/database.types';

export type EntityCoverProps = {
  category: EnvironmentalCategoryName;
  average: number | null;
  count: number;
  onBack: () => void;
  onShare: () => void;
  /** Valorar: es lo que promete la píldora cuando todavía no hay opiniones. */
  onRate: () => void;
  /** Foto propia (F5.1: la sube quien crea una iniciativa). Sin ella, el degradado. */
  imageUrl?: string | null;
};

/**
 * Portada de la ficha.
 *
 * `cover_image_url` va nulo en el seed —no se enlazan fotos de terceros,
 * decidido en F2.1—; las iniciativas de la comunidad pueden traer la suya
 * (F5.1). Sin foto, desde F5.3, un gris plano con el glifo de la categoría en
 * su color: el degradado era decoración y Instagram no decora. Los botones y la
 * píldora son blancos con sombra mínima de overlay, así que se leen sobre la
 * foto o sobre el gris sin velo.
 */
export function EntityCover({
  category,
  average,
  count,
  onBack,
  onShare,
  onRate,
  imageUrl = null,
}: EntityCoverProps) {
  const style = environmentalCategories[category];

  return (
    <View style={styles.cover}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={styles.fill} contentFit="cover" transition={150} accessibilityLabel="Foto de portada" />
      ) : (
        // Sin foto: gris plano con el glifo de la categoría en su color (F5.3,
        // sin degradado). El color es el del dato, no decoración.
        <View style={styles.placeholder}>
          <Ionicons name={style.icon} size={72} color={style.color} />
        </View>
      )}

      <View style={styles.topRow}>
        <CoverButton icon="chevron-back" label="Volver" onPress={onBack} />
        <CoverButton icon="share-outline" label="Compartir" onPress={onShare} />
      </View>

      <Pressable
        onPress={onRate}
        accessibilityRole="button"
        accessibilityLabel={
          count === 0
            ? 'Todavía sin valoraciones. Valorar'
            : `Valoración ${average} de 5 con ${count} opiniones. Valorar`
        }
        style={({ pressed }) => [styles.ratingPill, pressed && styles.pressed]}>
        {count === 0 ? (
          <Text variant="label" color="text">
            Sé el primero en valorar
          </Text>
        ) : (
          <>
            <Ionicons name="star" size={13} color={colors.warning} />
            <Text variant="label" color="text">
              {String(average).replace('.', ',')} · {count}{' '}
              {count === 1 ? 'opinión' : 'opiniones'}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

function CoverButton({
  icon,
  label,
  onPress,
}: {
  icon: 'chevron-back' | 'share-outline';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.coverButton, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={colors.iconPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cover: {
    height: 190,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  fill: {
    ...StyleSheet.absoluteFill,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  mark: {
    position: 'absolute',
    right: spacing.lg,
    bottom: -spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
  },
  coverButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.floating,
  },
  placeholder: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    marginLeft: screenPadding,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    ...shadows.floating,
  },
  pressed: {
    opacity: 0.7,
  },
});
