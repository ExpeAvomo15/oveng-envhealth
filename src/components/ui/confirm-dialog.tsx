import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { Text } from './text';

/**
 * El aviso de Instagram antes de algo que no se deshace (F6.3): centrado,
 * título, una frase, la acción en rojo y «Cancelar» debajo. Mientras trabaja,
 * la acción no se puede pulsar otra vez: un doble toque es una sola operación.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancelar',
  busy = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal accessibilityRole="alert">
          <View style={styles.text}>
            <Text variant="title" style={styles.centered} accessibilityRole="header">
              {title}
            </Text>
            <Text variant="body" color="textSecondary" style={styles.centered}>
              {message}
            </Text>
          </View>
          <Pressable
            onPress={onConfirm}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
            accessibilityState={{ disabled: busy, busy }}
            style={({ pressed }) => [styles.option, (pressed || busy) && styles.pressed]}>
            <Text variant="bodyStrong" style={styles.danger}>
              {busy ? 'Un momento…' : confirmLabel}
            </Text>
          </Pressable>
          <Pressable
            onPress={onCancel}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={cancelLabel}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
            <Text variant="body">{cancelLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  dialog: {
    width: '100%',
    maxWidth: 320,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  text: { gap: spacing.sm, padding: spacing.xl },
  centered: { textAlign: 'center' },
  option: {
    alignItems: 'center',
    paddingVertical: spacing.md + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  danger: { color: colors.danger },
  pressed: { opacity: 0.5 },
});
