import { StyleSheet, View } from 'react-native';

import { useFontFamily } from '@/hooks/use-fonts';
import { colors, radius, spacing, typography } from '@/theme';

import type { DateTimeFieldProps } from './date-time-field';
import { Text } from './text';

/**
 * Día y hora con los selectores del propio navegador (F5.2): en un móvil abren
 * el calendario y el reloj del sistema, que es lo más digno que hay y no pesa
 * nada. Dos campos y no `datetime-local`, que Safari de escritorio pintó
 * durante años como texto libre.
 */
export function DateTimeField({ label, day, time, onChangeDay, onChangeTime, minDay, error }: DateTimeFieldProps) {
  const fontFamily = useFontFamily()('400');
  const inputStyle = {
    width: '100%',
    minHeight: 52,
    boxSizing: 'border-box' as const,
    padding: `0 ${spacing.lg}px`,
    borderRadius: radius.md,
    border: `1px solid ${error ? colors.warning : 'transparent'}`,
    background: error ? colors.warningTint : colors.surfaceMuted,
    color: colors.text,
    fontFamily,
    fontSize: typography.body.fontSize,
  };

  return (
    <View style={styles.wrapper}>
      <Text variant="label" color={error ? 'text' : 'textSecondary'}>
        {label}
      </Text>
      <View style={styles.row}>
        <View style={styles.day}>
          <input
            type="date"
            aria-label="Día"
            value={day}
            min={minDay}
            onChange={(event) => onChangeDay(event.currentTarget.value)}
            style={inputStyle}
          />
        </View>
        <View style={styles.time}>
          <input
            type="time"
            aria-label="Hora"
            value={time}
            onChange={(event) => onChangeTime(event.currentTarget.value)}
            style={inputStyle}
          />
        </View>
      </View>
      {error ? (
        <Text variant="caption" color="text">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  day: { flex: 3 },
  time: { flex: 2 },
});
