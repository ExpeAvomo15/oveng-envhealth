import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { Text } from './text';

export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'ghost';
/**
 * `sm` es el botón de una fila de lista —Seguir en una ficha de resultado—,
 * donde el de `md` se come el ancho del nombre. Los mockups lo pintan así en la
 * pantalla de Buscar.
 */
export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  /**
   * Botones de Instagram en verde (F5.3): `primary` verde lleno con texto
   * blanco · `secondary` y `tonal` #EFEFEF con texto oscuro (el secundario de
   * Instagram; `secondary` era un contorno verde y se unifica) · `ghost`, un
   * enlace de acción en verde semibold, sin fondo ni subrayado.
   */
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  /** Icono delante del texto, para que la acción se reconozca sin leer. */
  icon?: ComponentProps<typeof Ionicons>['name'];
  style?: ViewStyle;
  /** Nombre accesible cuando el texto solo no basta: "Enviar" en una lista de personas. */
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  fullWidth = false,
  icon,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const isInactive = disabled || loading;
  const filled = variant === 'secondary' || variant === 'tonal';
  const labelColor = variant === 'primary' ? 'textInverse' : filled ? 'text' : 'accent';
  // Instagram escribe todos sus botones en 14 semibold, también los compactos.
  const labelVariant = 'bodyStrong';

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      // El nombre es el texto: el glifo del icono no debe leerse.
      accessibilityLabel={accessibilityLabel ?? (icon ? label : undefined)}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        styles[size],
        styles[variant],
        fullWidth && styles.fullWidth,
        isInactive && styles.inactive,
        pressed && !isInactive && styles.pressed,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? colors.textInverse : colors.accent}
        />
      ) : (
        <View style={styles.labelWrap}>
          {icon ? (
            <Ionicons
              name={icon}
              size={size === 'sm' ? 16 : 18}
              color={colors[labelColor]}
            />
          ) : null}
          <Text variant={labelVariant} color={labelColor} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    // F5.3: el botón de Instagram, rectángulo de radio 8. Antes, píldora.
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },

  // Tamaños: de 32 a 44 de alto, el rango de Instagram.
  sm: {
    minHeight: 32,
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
  },
  md: {
    minHeight: 36,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  lg: {
    minHeight: 44,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },

  primary: {
    backgroundColor: colors.accent,
  },
  // `secondary` y `tonal` son el mismo botón gris de Instagram.
  secondary: {
    backgroundColor: colors.surfaceMuted,
  },
  tonal: {
    backgroundColor: colors.surfaceMuted,
  },
  // Enlace de acción: verde semibold, sin fondo.
  ghost: {
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
  },

  fullWidth: {
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.7,
  },
  // Como Instagram: el botón deshabilitado es el mismo, desvaído.
  inactive: {
    opacity: 0.4,
  },
});
