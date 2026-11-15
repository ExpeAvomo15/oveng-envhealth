import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing, type ColorToken } from '@/theme';

import { Text } from './text';

/**
 * Tonos disponibles. El mapeo de categoría ambiental (aire, agua, suelo,
 * biodiversidad, residuos) a tono se define con el modelo de datos en F0.3,
 * no aquí: este componente solo conoce tonos, no dominio.
 */
export type BadgeTone = 'accent' | 'info' | 'warning' | 'neutral';

const tones: Record<BadgeTone, { background: ColorToken; label: ColorToken }> = {
  // F5.3: badges planos en el gris suave de Instagram. El tono queda en el
  // icono (verde, ámbar), no en un fondo de color.
  accent: { background: 'surfaceMuted', label: 'text' },
  info: { background: 'surfaceMuted', label: 'text' },
  warning: { background: 'surfaceMuted', label: 'text' },
  neutral: { background: 'surfaceMuted', label: 'text' },
};

const ICON_COLOR: Record<BadgeTone, ColorToken> = {
  accent: 'accent',
  info: 'text',
  warning: 'warningText',
  neutral: 'text',
};

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  /** Icono delante del texto (F4.4: el tipo de entidad, como Turismo Verde). */
  icon?: ComponentProps<typeof Ionicons>['name'];
};

/** Etiqueta compacta: categoría, tipo de cuenta, estado. */
export function Badge({ label, tone = 'neutral', icon }: BadgeProps) {
  const { background, label: labelColor } = tones[tone];

  return (
    <View style={[styles.badge, { backgroundColor: colors[background] }]}>
      {icon ? <Ionicons name={icon} size={13} color={colors[ICON_COLOR[tone]]} /> : null}
      <Text variant="label" color={labelColor} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
});
