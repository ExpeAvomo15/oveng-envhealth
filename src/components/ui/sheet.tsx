import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { Text } from './text';

/**
 * Hoja inferior (F6.2b), la de Instagram: sube desde abajo, se cierra
 * tocando fuera o con la ×. La usan la invitación a instalar y el menú «···»
 * de lo propio (F6.3).
 *
 * Sin título, es una hoja de acciones (el «···» de Instagram): solo filas.
 */
export function Sheet({
  visible,
  title,
  onClose,
  children,
  testID,
}: {
  visible: boolean;
  title?: string;
  onClose: () => void;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="Cerrar" />
        <View style={styles.sheet} accessibilityViewIsModal testID={testID}>
          {title ? (
            <View style={styles.header}>
              <Text variant="title" style={styles.fill} accessibilityRole="header">
                {title}
              </Text>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                hitSlop={8}
                style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.grabber} />
          )}
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Una fila de acción de la hoja. `destructive` la pinta en rojo, como Instagram. */
export function SheetAction({
  icon,
  label,
  onPress,
  destructive = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const tint = destructive ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.action, (pressed || disabled) && styles.pressed]}>
      <Ionicons name={icon} size={22} color={tint} />
      <Text variant="bodyStrong" style={{ color: tint }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Un paso numerado con su icono: lo que se ve en pantalla, dibujado. */
export function SheetStep({ n, icon, children }: { n: number; icon?: IconName; children: ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepNumber}>
        <Text variant="captionStrong">{n}</Text>
      </View>
      <View style={styles.stepBody}>{children}</View>
      {icon ? (
        <View style={styles.stepIcon}>
          <Ionicons name={icon} size={22} color={colors.iconPrimary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  fill: { flex: 1 },
  sheet: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surface,
    width: '100%',
    maxWidth: 640,
    maxHeight: '85%',
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.md },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  close: { padding: spacing.xs },
  scroll: { flexGrow: 0 },
  content: { gap: spacing.md },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBody: { flex: 1, gap: 2 },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.5 },
});
