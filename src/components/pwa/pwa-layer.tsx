import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/brand/logo';
import { Button, Text } from '@/components/ui';
import { applyUpdate, registerServiceWorker, retryConnection, syncConnection, usePwa } from '@/lib/pwa';
import { colors, radius, screenPadding, shadows, spacing } from '@/theme';

/**
 * Lo que la PWA pinta por encima de todas las pantallas (F6.2): el aviso de
 * versión nueva y la pantalla sin conexión. Solo web; el layout raíz la monta
 * después de la navegación para que quede encima.
 */
export function PwaLayer() {
  const pwa = usePwa();

  useEffect(() => {
    syncConnection();
    registerServiceWorker();
  }, []);

  return (
    <>
      {pwa.updateReady && !pwa.offline ? <UpdateBar /> : null}
      {pwa.offline ? <OfflineScreen /> : null}
    </>
  );
}

/**
 * «Hay una versión nueva · Actualizar». Flota sobre la barra de pestañas, como
 * el aviso breve, y no se va sola: actualizar recarga la pantalla, y eso lo
 * decide la persona (puede estar escribiendo).
 */
function UpdateBar() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.updateWrap, { bottom: 64 + insets.bottom }]} pointerEvents="box-none">
      <View style={styles.updateBar} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Text variant="caption" color="textInverse" style={styles.updateText}>
          Hay una versión nueva
        </Text>
        <Pressable
          onPress={applyUpdate}
          accessibilityRole="button"
          accessibilityLabel="Actualizar a la versión nueva"
          hitSlop={8}
          style={({ pressed }) => pressed && styles.pressed}>
          <Text variant="label" color="textInverse" style={styles.updateAction}>
            Actualizar
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Sin red: una pantalla llana, nunca en blanco ni un error del navegador. Tapa
 * la app sin desmontarla, así que lo escrito a medias sigue ahí al volver.
 */
function OfflineScreen() {
  const [checking, setChecking] = useState(false);
  const [stillOffline, setStillOffline] = useState(false);

  async function retry() {
    setChecking(true);
    const back = await retryConnection();
    setChecking(false);
    setStillOffline(!back);
  }

  return (
    <View style={styles.offline} accessibilityViewIsModal>
      <View style={styles.offlineBody}>
        <Logo variant="mark" />
        <Text variant="title" style={styles.center} accessibilityRole="header">
          Sin conexión
        </Text>
        <Text variant="body" color="textSecondary" style={styles.center}>
          Cuando vuelva la red, OVENG se pondrá al día.
        </Text>
        <Button label="Reintentar" variant="secondary" onPress={retry} loading={checking} style={styles.retry} />
        {stillOffline ? (
          <Text variant="caption" color="textSecondary" style={styles.center} accessibilityLiveRegion="polite">
            Todavía no hay red. Prueba otra vez en un momento.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  updateWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: screenPadding,
  },
  updateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    maxWidth: 420,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.text,
    ...shadows.floating,
  },
  updateText: { flexShrink: 1 },
  updateAction: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
  offline: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: screenPadding,
  },
  offlineBody: {
    alignItems: 'center',
    gap: spacing.lg,
    maxWidth: 320,
  },
  center: { textAlign: 'center' },
  retry: { alignSelf: 'center' },
});
