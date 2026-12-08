import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button, Sheet, SheetStep, Text } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import { isNoticeSnoozed, snoozeNotice, type DismissibleNotice } from '@/lib/preferences';
import { chromeIntentUrl, installPlatform, isIos, PWA_BASE, promptInstall, usePwa, type InstallPlatform } from '@/lib/pwa';
import { copyLink } from '@/lib/share';
import { colors, radius, screenPadding, spacing } from '@/theme';

/**
 * Días que la invitación cerrada con la × tarda en volver (F6.2c: eran 14).
 * Instalar sigue a mano siempre en Perfil (`InstallEntry`).
 */
const INVITE_SNOOZE_DAYS = 7;
/** El aviso de la app instalada sin sesión. */
const LOGIN_SNOOZE_DAYS = 14;

/**
 * La invitación a instalar OVENG (F6.2, rehecha en F6.2b), en el feed y solo
 * en el feed: quien no ha llegado a ver nada todavía no tiene por qué instalar.
 *
 * **Regla de F6.2b: tocarla siempre hace algo.** Toda la fila es un botón:
 *
 * - **Android con el diálogo de Chrome disponible:** lo abre.
 * - **Android sin él** (ya rechazado, ya instalada, otro navegador): hoja con
 *   los pasos del menú ⋮.
 * - **Android dentro de otra app** (Instagram, Facebook…): hoja con «Abrir en
 *   Chrome» y «Copiar enlace».
 * - **iPhone en Safari:** hoja con los pasos de Compartir → Añadir a pantalla
 *   de inicio. iOS no deja instalar con un botón: la hoja **es** la acción.
 * - **iPhone en Chrome o dentro de otra app:** «Abre este enlace en Safari».
 * - **Ya instalada:** nada. Si es iPhone y no hay sesión, avisa de que la app
 *   instalada no comparte la sesión con Safari.
 *
 * Discreta: una fila con una ×, y cerrada no vuelve en 7 días; **solo la ×
 * la esconde** (F6.2c: rechazar el diálogo ya no). Para instalar después, la
 * entrada fija de Perfil. En nativo no existe.
 */
export function InstallInvite({ hasSession }: { hasSession: boolean }) {
  const pwa = usePwa();
  const platform = installPlatform(pwa);
  const standaloneLogin = pwa.standalone && !hasSession && isIos();
  const notice: DismissibleNotice | null = standaloneLogin ? 'standalone-login' : platform ? 'install-invite-v2' : null;

  // Hasta saber si se cerró hace poco, no se pinta: evita que aparezca y
  // desaparezca de golpe.
  const [snoozed, setSnoozed] = useState<boolean | null>(null);
  useEffect(() => {
    if (!notice) return;
    let active = true;
    void isNoticeSnoozed(notice, notice === 'standalone-login' ? LOGIN_SNOOZE_DAYS : INVITE_SNOOZE_DAYS).then((value) => {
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
  if (!platform) return null;
  return <Invite platform={platform} onClose={close} />;
}

const TITLES: Record<Exclude<InstallPlatform, null>, string> = {
  android: 'Instala OVENG en tu móvil',
  'android-inapp': 'Instala OVENG en tu móvil',
  ios: 'Instala OVENG en tu iPhone',
  'ios-other': 'Instala OVENG en tu iPhone',
  desktop: 'Instala OVENG en tu ordenador',
};

const SUBTITLES: Record<Exclude<InstallPlatform, null>, string> = {
  android: 'Ábrela desde la pantalla de inicio, a pantalla completa y sin el navegador.',
  'android-inapp': 'Ábrela desde la pantalla de inicio, a pantalla completa y sin el navegador.',
  ios: 'Dos toques en Safari y la tendrás en tu pantalla de inicio.',
  'ios-other': 'Se instala desde Safari: te decimos cómo.',
  desktop: 'Ábrela como una app, en su propia ventana.',
};

/**
 * Instalar OVENG, la acción (F6.2c): la comparten la invitación del feed y la
 * entrada fija de Perfil. `act` se llama **dentro del toque**: el diálogo de
 * Chrome solo se abre en un gesto. `sheet` es la hoja con los pasos, que quien
 * la usa pinta una vez. `platform` es `null` donde no hay nada que instalar
 * (ya instalada, nativo, escritorio sin el evento de Chrome).
 */
export function useInstallAction({ onAccepted }: { onAccepted?: () => void } = {}) {
  const pwa = usePwa();
  const platform = installPlatform(pwa);
  const [sheet, setSheet] = useState(false);
  const [installing, setInstalling] = useState(false);

  async function act() {
    if (installing || !platform) return;
    if (platform === 'android' || platform === 'desktop') {
      setInstalling(true);
      const outcome = await promptInstall();
      setInstalling(false);
      if (outcome === 'accepted') {
        showToast('OVENG está en tu pantalla de inicio.');
        onAccepted?.();
        return;
      }
      // Rechazado: Chrome no lo vuelve a ofrecer en esta visita; el siguiente
      // toque enseña los pasos del menú.
      if (outcome === 'dismissed') return;
      if (platform === 'desktop') {
        showToast('Instálala desde el icono de instalar de la barra de direcciones.');
        return;
      }
    }
    setSheet(true);
  }

  const sheetElement = platform ? (
    <InstallSheet platform={platform} visible={sheet} onClose={() => setSheet(false)} />
  ) : null;
  return { platform, act, installing, sheet: sheetElement };
}

function Invite({ platform, onClose }: { platform: Exclude<InstallPlatform, null>; onClose: () => void }) {
  const install = useInstallAction({ onAccepted: onClose });
  return (
    <>
      <Row title={TITLES[platform]} onClose={onClose} onPress={() => void install.act()} busy={install.installing}>
        <Text variant="caption" color="textSecondary">
          {SUBTITLES[platform]}
        </Text>
      </Row>
      {install.sheet}
    </>
  );
}

/** El texto de la entrada fija: «en tu móvil» o «en tu ordenador». */
export function installEntryLabel(platform: Exclude<InstallPlatform, null>): string {
  return platform === 'desktop' ? 'Instalar OVENG en tu ordenador' : 'Instalar OVENG en tu móvil';
}

/**
 * La entrada fija de Perfil (F6.2c), como el «Descargar la app» de Instagram o
 * TikTok en la web: siempre ahí aunque se cierre la invitación del feed. Abre
 * el mismo diálogo o la misma hoja. No se pinta donde no hay nada que instalar.
 */
export function InstallEntry({ install }: { install: ReturnType<typeof useInstallAction> }) {
  if (Platform.OS !== 'web' || !install.platform) return null;
  const label = installEntryLabel(install.platform);
  return (
    <Pressable
      onPress={() => void install.act()}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.entry, pressed && styles.pressed]}>
      <Image
        source={require('../../assets/brand/tortuga-verde.png')}
        style={styles.entryMark}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.body}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="caption" color="textSecondary">
          A pantalla completa, desde tu pantalla de inicio.
        </Text>
      </View>
      {install.installing ? null : <Ionicons name="chevron-forward" size={18} color={colors.icon} />}
    </Pressable>
  );
}

/** La hoja con los pasos de cada navegador. */
export function InstallSheet({
  platform,
  visible,
  onClose,
}: {
  platform: Exclude<InstallPlatform, null>;
  visible: boolean;
  onClose: () => void;
}) {
  const home = typeof window !== 'undefined' ? `${window.location.origin}${PWA_BASE}` : PWA_BASE;
  const copy = async () => showToast((await copyLink(home)) ? 'Enlace copiado' : 'No se ha podido copiar el enlace.');

  if (platform === 'ios') {
    return (
      <Sheet visible={visible} title="Instala OVENG en tu iPhone" onClose={onClose} testID="install-sheet">
        <Text variant="body" color="textSecondary">
          En iPhone se instala desde Safari, con dos toques:
        </Text>
        <SheetStep n={1} icon="share-outline">
          <Text variant="bodyStrong">Toca Compartir</Text>
          <Text variant="caption" color="textSecondary">
            El cuadrado con la flecha, abajo en la barra de Safari.
          </Text>
        </SheetStep>
        <SheetStep n={2} icon="add-circle-outline">
          <Text variant="bodyStrong">Elige «Añadir a pantalla de inicio»</Text>
          <Text variant="caption" color="textSecondary">
            Si no la ves, desliza la lista hacia arriba.
          </Text>
        </SheetStep>
        <SheetStep n={3}>
          <Text variant="bodyStrong">Toca «Añadir»</Text>
          <Text variant="caption" color="textSecondary">
            Aparecerá la tortuga de OVENG entre tus apps.
          </Text>
        </SheetStep>
        <Text variant="caption" color="textSecondary">
          Dentro tendrás que iniciar sesión una vez: no comparte la sesión con Safari.
        </Text>
        <Button label="Entendido" variant="tonal" fullWidth onPress={onClose} />
      </Sheet>
    );
  }

  if (platform === 'ios-other') {
    return (
      <Sheet visible={visible} title="Abre este enlace en Safari para instalar OVENG" onClose={onClose} testID="install-sheet">
        <Text variant="body" color="textSecondary">
          En iPhone, las apps como OVENG solo se instalan desde Safari.
        </Text>
        <SheetStep n={1} icon="link-outline">
          <Text variant="bodyStrong">Copia el enlace</Text>
        </SheetStep>
        <SheetStep n={2} icon="compass-outline">
          <Text variant="bodyStrong">Abre Safari y pégalo arriba</Text>
        </SheetStep>
        <SheetStep n={3} icon="share-outline">
          <Text variant="bodyStrong">Compartir → «Añadir a pantalla de inicio»</Text>
        </SheetStep>
        <Button label="Copiar enlace" icon="link-outline" fullWidth onPress={copy} />
      </Sheet>
    );
  }

  if (platform === 'android-inapp') {
    return (
      <Sheet visible={visible} title="Abre este enlace en Chrome" onClose={onClose} testID="install-sheet">
        <Text variant="body" color="textSecondary">
          Desde el navegador de esta app no se puede instalar. En Chrome, sí.
        </Text>
        <Button
          label="Abrir en Chrome"
          icon="open-outline"
          fullWidth
          onPress={() => void Linking.openURL(chromeIntentUrl(home)).catch(copy)}
        />
        <Button label="Copiar enlace" icon="link-outline" variant="tonal" fullWidth onPress={copy} />
        <Text variant="caption" color="textSecondary">
          O toca ⋮ arriba a la derecha y elige «Abrir en el navegador».
        </Text>
      </Sheet>
    );
  }

  // Android (o escritorio) sin el diálogo de Chrome.
  return (
    <Sheet visible={visible} title="Instala OVENG en tu móvil" onClose={onClose} testID="install-sheet">
      <SheetStep n={1} icon="ellipsis-vertical">
        <Text variant="bodyStrong">Toca el menú ⋮</Text>
        <Text variant="caption" color="textSecondary">
          Arriba a la derecha, en Chrome.
        </Text>
      </SheetStep>
      <SheetStep n={2} icon="download-outline">
        <Text variant="bodyStrong">Elige «Instalar app»</Text>
        <Text variant="caption" color="textSecondary">
          En algunos móviles se llama «Añadir a pantalla de inicio».
        </Text>
      </SheetStep>
      <SheetStep n={3}>
        <Text variant="bodyStrong">Confirma con «Instalar»</Text>
      </SheetStep>
      <Text variant="caption" color="textSecondary">
        Si en el menú ves «Abrir app», ya la tienes instalada: ábrela desde ahí. ¿No usas Chrome? Abre este enlace
        en Chrome.
      </Text>
      <Button label="Copiar enlace" icon="link-outline" variant="tonal" fullWidth onPress={copy} />
    </Sheet>
  );
}

function StandaloneLogin({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  return (
    <Row
      title="Ya tienes OVENG en tu pantalla de inicio"
      onClose={onClose}
      onPress={() => router.push('/login')}
      actionLabel="Iniciar sesión">
      <Text variant="caption" color="textSecondary">
        Para publicar o unirte, inicia sesión una vez aquí dentro: la app instalada no comparte la sesión con
        Safari.
      </Text>
    </Row>
  );
}

function Row({
  title,
  onClose,
  onPress,
  actionLabel = 'Instalar',
  busy = false,
  children,
}: {
  title: string;
  onClose: () => void;
  onPress: () => void;
  /** El texto del botón; el nombre accesible de la fila es «Instalar OVENG» o este. */
  actionLabel?: string;
  busy?: boolean;
  children: React.ReactNode;
}) {
  const content = (
    <>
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
      {/* El aspecto del botón, sin ser otro botón: el botón es toda la fila. */}
      <View style={[styles.pill, busy && styles.pressed]}>
        <Text variant="bodyStrong" color="textInverse">
          {actionLabel}
        </Text>
      </View>
    </>
  );
  return (
    <View style={styles.row} accessibilityRole="summary" accessibilityLabel={title}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={actionLabel === 'Instalar' ? 'Instalar OVENG' : actionLabel}
        accessibilityHint={title}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
        {content}
      </Pressable>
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
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: screenPadding,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mark: { width: 36, height: 36 },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
  },
  body: { flex: 1, gap: spacing.xs },
  close: { padding: spacing.xs },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  entryMark: { width: 28, height: 28 },
  pressed: { opacity: 0.6 },
});
