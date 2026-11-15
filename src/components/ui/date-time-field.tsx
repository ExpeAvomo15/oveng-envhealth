import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Text } from './text';
import { TextField } from './text-field';

export type DateTimeFieldProps = {
  label: string;
  /** "AAAA-MM-DD" y "HH:MM", en hora local. */
  day: string;
  time: string;
  onChangeDay: (day: string) => void;
  onChangeTime: (time: string) => void;
  /** Primer día elegible, "AAAA-MM-DD". */
  minDay?: string;
  error?: string | null;
};

/**
 * Día y hora (F5.2). En nativo, dos campos de texto con su formato: la app
 * vive en web, y un selector nativo pediría `@react-native-community/
 * datetimepicker`, una dependencia nueva para una plataforma que hoy no se
 * publica. La versión web (`.web.tsx`) usa los selectores del navegador.
 */
export function DateTimeField({ label, day, time, onChangeDay, onChangeTime, error }: DateTimeFieldProps) {
  return (
    <View style={styles.wrapper}>
      <Text variant="label" color="textSecondary">
        {label}
      </Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField label="Día" value={day} onChangeText={onChangeDay} placeholder="2026-11-15" />
        </View>
        <View style={styles.flex}>
          <TextField label="Hora" value={time} onChangeText={onChangeTime} placeholder="10:30" />
        </View>
      </View>
      {error ? <Text variant="caption">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
