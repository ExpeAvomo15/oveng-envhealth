import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

export type ImpactCardProps = {
  icon: 'leaf' | 'star';
  title: string;
  /** Valor destacado. Hoy son marcadores; en F2 llegan de la base de datos. */
  value: string;
  note: string;
  /**
   * Acento de la tarjeta. En los mockups la huella va en verde y los puntos en
   * amarillo: cada métrica tiene su color, no todas el del producto.
   */
  tone?: 'accent' | 'warning';
};

/**
 * Tarjeta de métrica del perfil.
 *
 * Recibe los valores por props a propósito: la huella ecológica y los puntos se
 * calculan en F2, y cuando lleguen solo cambia quién los pasa, no esto.
 */
export function ImpactCard({ icon, title, value, note, tone = 'accent' }: ImpactCardProps) {
  // F5.3: blanco con hairline; el tono queda solo en el icono.
  const accent = tone === 'warning' ? colors.warningText : colors.accent;

  return (
    <View style={styles.card}>
      <Ionicons name={`${icon}-outline`} size={22} color={accent} />

      <View style={styles.text}>
        {/*
          Dos líneas fijas: sin esto, un título que cabe en una línea y otro que
          ocupa dos dejan los valores de las tarjetas a distinta altura.
        */}
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="title">{value}</Text>
        <Text variant="caption" color="textSecondary">
          {note}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 150,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  text: {
    gap: 2,
  },
});
