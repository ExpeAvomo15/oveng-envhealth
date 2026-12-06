import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import { isNoticeSnoozed, snoozeNotice, type DismissibleNotice } from '@/lib/preferences';
import { installPlatform, isIos, isMobile, promptInstall, usePwa } from '@/lib/pwa';
import { colors, screenPadding, spacing } from '@/theme';

/** Días que un aviso cerrado tarda en volver. */
const SNOOZE_DAYS = 14;

/**
 * La invitación a instalar OVENG (F6.2), en el feed y solo en el feed: quien
 * no ha llegado a ver nada todavía no tiene por qué instalar nada.
 *
 * - **Chrome y Android:** botón propio que abre el diálogo de instalar.
 * - **iPhone y iPad:** instalar es un gesto de Safari; se enseña cuál.
 * - **Ya instalada en iPhone y sin sesión:** en vez de invitar, avisa de que
 *   la app instalada no comparte la sesión con Safari y hay que entrar una vez.
 *
 * Discreta: una fila con una ×, y cerrada no vuelve en 14 días. No sale en la
 * app instalada, ni en navegadores dentro de otra app, ni en nativo.
 */
export function InstallInvite({ hasSession }: { hasSession: boolean }) {
  const pwa = usePwa();
  const platform = installPlatform(pwa);
  const standaloneLogin = pwa.standalone && !hasSession && isIos();
  const notice: DismissibleNotice | null = standaloneLogin ? 'standalone-login' : platform ? 'install-invite' : null;

  // Hasta saber si se cerró hace poco, no se pinta: evita que aparezca y
  // desaparezca de golpe.
  const [snoozed, setSnoozed] = useState<boolean | null>(null);
  useEffect(() => {
    if (!notice) return;
    let active = true;
    void isNoticeSnoozed(notice, SNOOZE_DAYS).then((value) => {
      if (active) setSnoozed(value);
    });
    return () => {
      active = false;
    };
  }, [notice]);

  if (Platform.OS !== 'web' || !notice || snoozed !== false) return null;

  const close = () => {
    setSnoozed(true);
    void snoozeNotice(notice);
  };

  if (standaloneLogin) return <StandaloneLogin onClose={close} />;
  if (platform === 'ios') return <IosInvite onClose={close} />;
  return <PromptInvite onClose={close} />;
}

function PromptInvite({ onClose }: { onClose: () => void }) {
  const [installing, setInstalling] = useState(false);
  const title = isMobile() ? 'Instala OVENG en tu móvil' : 'Instala OVENG en tu ordenador';

  async function install() {
    setInstalling(true);
    const accepted = await promptInstall();
    setInstalling(false);
    if (accepted) showToast('OVENG está en tu pantalla de inicio.');
    // Aceptado o no, el diálogo de Chrome ya no se puede volver a abrir: se
    // retira la fila, y vuelve en 14 días si Chrome lo vuelve a ofrecer.
    onClose();
  }

  return (
    <Row title={title} onClose={onClose}>
      <Text variant="caption" color="textSecondary">
        Ábrela desde la pantalla de inicio, a pantalla completa y sin el navegador.
      </Text>
      <Button label="Instalar" size="sm" onPress={install} loading={installing} style={styles.action} />
    </Row>
  );
}

function IosInvite({ onClose }: { onClose: () => void }) {
  return (
    <Row title="Instala OVENG en tu iPhone" onClose={onClose}>
      {/* El gesto, dibujado: los dos iconos son los que se ven en Safari. */}
      <View style={styles.steps} accessible accessibilityLabel="Toca Compartir y luego Añadir a pantalla de inicio.">
        <Text variant="caption" color="textSecondary">
          Toca
        </Text>
        <Ionicons name="share-outline" size={16} color={colors.iconPrimary} />
        <Text variant="captionStrong">Compartir</Text>
        <Text variant="caption" color="textSecondary">
          y luego
        </Text>
        <Ionicons name="add-circle-outline" size={16} color={colors.iconPrimary} />
        <Text variant="captionStrong">Añadir a pantalla de inicio</Text>
      </View>
      <Text variant="caption" color="textSecondary">
        Dentro tendrás que iniciar sesión una vez: no comparte la sesión con Safari.
      </Text>
    </Row>
  );
}

function StandaloneLogin({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  return (
    <Row title="Ya tienes OVENG en tu pantalla de inicio" onClose={onClose}>
      <Text variant="caption" color="textSecondary">
        Para publicar o unirte, inicia sesión una vez aquí dentro: la app instalada no comparte la sesión con
        Safari.
      </Text>
      <Button label="Iniciar sesión" size="sm" onPress={() => router.push('/login')} style={styles.action} />
    </Row>
  );
}

function Row({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <View style={styles.row} accessibilityRole="summary" accessibilityLabel={title}>
      <Image
        source={require('../../assets/brand/tortuga-verde.png')}
        style={styles.mark}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.body}>
        <Text variant="subtitle">{title}</Text>
        {children}
      </View>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Cerrar la invitación"
        hitSlop={10}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
        <Ionicons name="close" size={20} color={colors.icon} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: screenPadding,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  mark: { width: 36, height: 36 },
  body: { flex: 1, gap: spacing.xs },
  steps: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.xs, rowGap: 2 },
  action: { alignSelf: 'flex-start', marginTop: spacing.xs },
  close: { padding: spacing.xs },
  pressed: { opacity: 0.6 },
});
