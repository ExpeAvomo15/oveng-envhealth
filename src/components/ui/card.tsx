import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

export type CardProps = {
  children: ReactNode;
  /** Si se pasa, la card entera es pulsable (publicación, perfil, punto del mapa). */
  onPress?: () => void;
  /** Padding interior estándar. Desactivar cuando la card lleva una imagen a sangre. */
  padded?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

/**
 * Bloque con hairline (F5.3): sin sombra, blanco sobre blanco, separado por su
 * borde de 1 px. Va a sangre en el feed —`flush`— y con radio de 8 en una ficha.
 */
export function Card({ children, onPress, padded = true, style, accessibilityLabel }: CardProps) {
  const cardStyle = [styles.card, padded && styles.padded, style];

  if (!onPress) {
    return <View style={cardStyle}>{children}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [...cardStyle, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  padded: {
    padding: spacing.lg,
  },
  pressed: {
    opacity: 0.6,
  },
});
