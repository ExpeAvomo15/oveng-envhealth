import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

export type ProfileTab = 'publicaciones' | 'iniciativas' | 'guardados';

const TABS: { key: ProfileTab; label: string; icon: 'grid' | 'calendar' | 'bookmark' }[] = [
  { key: 'publicaciones', label: 'Publicaciones', icon: 'grid' },
  { key: 'iniciativas', label: 'Iniciativas', icon: 'calendar' },
  { key: 'guardados', label: 'Guardados', icon: 'bookmark' },
];

/**
 * Pestañas internas del perfil (F5.3), las de Instagram: iconos sin texto, el
 * activo relleno con una línea negra de 1 px encima del icono. El nombre de
 * cada pestaña es su nombre accesible.
 *
 * F5.4: rejilla · **iniciativas** en todos los perfiles; guardados solo en el
 * propio (en uno ajeno era una pestaña que solo decía "son privados").
 */
export function ProfileTabs({
  active,
  onChange,
  own = false,
}: {
  active: ProfileTab;
  onChange: (tab: ProfileTab) => void;
  own?: boolean;
}) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {TABS.filter((tab) => own || tab.key !== 'guardados').map((tab) => {
        const selected = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            style={[styles.tab, selected && styles.tabActive]}>
            <Ionicons
              name={selected ? tab.icon : `${tab.icon}-outline`}
              size={22}
              color={selected ? colors.iconPrimary : colors.icon}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'transparent',
    marginTop: -1,
  },
  tabActive: {
    borderTopColor: colors.iconPrimary,
  },
});
