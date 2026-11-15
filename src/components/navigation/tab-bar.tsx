import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';
import { useAuth } from '@/hooks/use-auth';
import { communityInitiativesAvailable } from '@/lib/initiatives';
import { colors, radius, spacing } from '@/theme';

/**
 * Barra de navegación principal.
 *
 * Las cuatro secciones normales son pestañas; **Crear no lo es**: abre la
 * composición (o la hoja de F5.2) sobre la pestaña actual.
 *
 * **F5.3, patrón de Instagram puro:** cinco iconos outline **sin etiquetas**,
 * el activo relleno y en negro, y Crear como un "+" dentro de un cuadrado
 * redondeado con contorno. Sustituye la decisión de F0.2c (etiquetas mínimas y
 * disco verde). La accesibilidad no depende del texto visible: cada pestaña
 * tiene su nombre accesible (`aria-label` en web).
 *
 * La pestaña activa se deduce de la ruta (`usePathname`) y la navegación se
 * hace con el router de expo-router, en vez de con el estado y los eventos del
 * navegador de react-navigation. Es mucho menos código y funciona igual en web
 * y en nativo; lo único que se pierde es el gesto de "volver a pulsar la
 * pestaña activa para subir al principio", que llegará con el feed (F1.5).
 */

type TabDefinition = {
  /** Ruta de la pestaña. */
  href: '/' | '/buscar' | '/mapa' | '/perfil';
  label: string;
  /** Nombre base del icono en Ionicons; el sufijo `-outline` es el inactivo. */
  icon: 'home' | 'search' | 'location' | 'person';
};

/**
 * Rutas que se ven sin cuenta: toda vista de lectura es pública y solo el
 * perfil propio la pide, así que esa pestaña manda a la bienvenida, que es
 * donde se decide crear cuenta o entrar. Ver @docs/07_CRECIMIENTO.md.
 *
 * Inicio faltaba aquí desde F2.6: el feed ya era público, pero pulsar la
 * pestaña sin sesión llevaba a la bienvenida.
 */
const PUBLIC_HREFS = new Set<TabDefinition['href']>(['/', '/buscar', '/mapa']);

const TABS: readonly TabDefinition[] = [
  { href: '/', label: 'Inicio', icon: 'home' },
  { href: '/buscar', label: 'Buscar', icon: 'search' },
  { href: '/mapa', label: 'Mapa', icon: 'location' },
  { href: '/perfil', label: 'Perfil', icon: 'person' },
];

/** El cuadrado de Crear: del tamaño de un icono, como en Instagram. */
const CREATE_SIZE = 24;
const BAR_HEIGHT = 50;

export function TabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [initiatives, setInitiatives] = useState(false);
  useEffect(() => {
    let live = true;
    void communityInitiativesAvailable().then((ok) => live && setInitiatives(ok));
    return () => {
      live = false;
    };
  }, []);

  const [inicio, buscar, mapa, perfil] = TABS;

  /**
   * Sin sesión, lo que exige cuenta lleva a la bienvenida en vez de a una
   * pantalla que no existe en el árbol. Se navega, no se esconde la pestaña: un
   * menú que cambia de forma según quién mire desorienta más de lo que protege.
   */
  const go = (href: TabDefinition['href']) => {
    if (session === null && !PUBLIC_HREFS.has(href)) {
      router.navigate('/welcome');
      return;
    }
    router.navigate(href);
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <View style={styles.row}>
        <TabItem tab={inicio} pathname={pathname} onPress={go} />
        <TabItem tab={buscar} pathname={pathname} onPress={go} />

        <Pressable
          onPress={() => {
            if (session === null) router.push('/welcome');
            else if (initiatives) setSheetOpen(true);
            else router.push('/crear');
          }}
          accessibilityRole="button"
          // Con iniciativas, el "+" abre la hoja y se llama "Crear"; sin ellas,
          // va directo al compositor y dice a qué.
          accessibilityLabel={initiatives && session !== null ? 'Crear' : 'Crear publicación'}
          style={({ pressed }) => [styles.createSlot, pressed && styles.pressed]}>
          <View style={styles.createSquare}>
            <Ionicons name="add" size={18} color={colors.iconPrimary} />
          </View>
        </Pressable>

        <TabItem tab={mapa} pathname={pathname} onPress={go} />
        <TabItem tab={perfil} pathname={pathname} onPress={go} />
      </View>

      {sheetOpen ? (
        <CreateSheet
          onClose={() => setSheetOpen(false)}
          onPick={(href) => {
            setSheetOpen(false);
            router.push(href);
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * "¿Qué quieres crear?" (F5.2), la hoja de Instagram: una publicación o una
 * iniciativa. Solo aparece cuando se pueden crear iniciativas (migraciones
 * 011 y 012); si no, el "+" va directo al compositor, como siempre.
 */
function CreateSheet({ onClose, onPick }: { onClose: () => void; onPick: (href: '/crear' | '/iniciativa') => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar">
        <Pressable
          style={[styles.sheet, { paddingBottom: spacing.xl + insets.bottom }]}
          onPress={() => undefined}
          accessible={false}>
          <View style={styles.handle} />
          <Text variant="subtitle" style={styles.sheetTitle}>
            ¿Qué quieres crear?
          </Text>
          <SheetOption
            icon="create-outline"
            title="Publicación"
            detail="Una foto o unas líneas sobre lo que pasa en tu entorno."
            label="Crear publicación"
            onPress={() => onPick('/crear')}
          />
          <SheetOption
            icon="people-outline"
            title="Iniciativa"
            detail="Una acción con día y lugar: limpiar, plantar, cuidar. Y que se una la gente."
            label="Crear iniciativa"
            onPress={() => onPick('/iniciativa')}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function SheetOption({
  icon,
  title,
  detail,
  label,
  onPress,
}: {
  icon: 'create-outline' | 'people-outline';
  title: string;
  detail: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <View style={styles.optionIcon}>
        <Ionicons name={icon} size={24} color={colors.iconPrimary} />
      </View>
      <View style={styles.optionTexts}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" color="textSecondary">
          {detail}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.icon} />
    </Pressable>
  );
}

function TabItem({
  tab,
  pathname,
  onPress,
}: {
  tab: TabDefinition | undefined;
  pathname: string;
  onPress: (href: TabDefinition['href']) => void;
}) {
  if (!tab) {
    return null;
  }

  const active = pathname === tab.href;

  return (
    <Pressable
      onPress={() => onPress(tab.href)}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={tab.label}
      style={styles.tabItem}>
      <Ionicons
        name={active ? tab.icon : (`${tab.icon}-outline` as const)}
        size={26}
        color={colors.iconPrimary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    marginBottom: spacing.sm,
  },
  sheetTitle: {
    marginBottom: spacing.xs,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTexts: {
    flex: 1,
    gap: 2,
  },
  container: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: BAR_HEIGHT,
    // En pantalla ancha la barra no se estira: sigue el ancho del contenido.
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  tabItem: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createSlot: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createSquare: {
    width: CREATE_SIZE,
    height: CREATE_SIZE,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.iconPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
