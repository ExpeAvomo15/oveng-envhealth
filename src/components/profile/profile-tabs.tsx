import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

export type ProfileTab = 'publicaciones' | 'guardados';

const TABS: { key: ProfileTab; label: string; icon: 'grid' | 'bookmark' }[] = [
  { key: 'publicaciones', label: 'Publicaciones', icon: 'grid' },
  { key: 'guardados', label: 'Guardados', icon: 'bookmark' },
];

/**
 * Pestañas internas del perfil (F5.3), las de Instagram: iconos sin texto
 * —rejilla y guardados—, el activo relleno con una línea negra de 1 px encima
 * del icono. El nombre de cada pestaña es su nombre accesible.
 */
export function ProfileTabs({
  active,
  onChange,
}: {
  active: ProfileTab;
  onChange: (tab: ProfileTab) => void;
}) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {TABS.map((tab) => {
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
