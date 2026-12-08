import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import {
  AdministeredPages,
  ImpactCard,
  ProfileHeader,
  ProfileInitiatives,
  ProfilePosts,
  ProfileTabs,
  ProfileTopBar,
  type ProfileTab,
} from '@/components/profile';

import { InstallEntry, installEntryLabel, useInstallAction } from '@/components/pwa/install-invite';
import { CreateInitiativeCta } from '@/components/search/create-initiative-cta';
import { Button, Callout, Screen, Text } from '@/components/ui';
import { useAuth } from '@/hooks/use-auth';
import { EMPTY_COUNTS, getProfileCounts, type ProfileCounts as Counts } from '@/lib/profiles';
import { colors, radius, screenPadding, shadows, spacing } from '@/theme';

/** Perfil propio. El de otras cuentas vive en `/user/[username]`. */
export default function ProfileScreen() {
  const router = useRouter();
  const { profile, profileLoading, refreshProfile, signOut } = useAuth();

  const [counts, setCounts] = useState<Counts>(EMPTY_COUNTS);
  const [countsLoading, setCountsLoading] = useState(true);
  const [tab, setTab] = useState<ProfileTab>('publicaciones');
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  // Instalar OVENG (F6.2c): entrada fija aquí y en el menú ☰.
  const install = useInstallAction();

  const userId = profile?.id ?? null;

  // Al volver de editar el perfil hay que releer: los cambios se guardaron en
  // otra pantalla y esta se quedó con los datos de antes.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      void refreshProfile();

      if (userId) {
        setCountsLoading(true);
        getProfileCounts(userId)
          .then((value) => {
            if (active) setCounts(value);
          })
          .catch(() => {
            if (active) setCounts(EMPTY_COUNTS);
          })
          .finally(() => {
            if (active) setCountsLoading(false);
          });
      }

      return () => {
        active = false;
      };
    }, [userId, refreshProfile]),
  );

  async function handleSignOut() {
    setMenuOpen(false);
    setSigningOut(true);
    setError(null);

    const result = await signOut();
    if (result.error) {
      setError(result.error);
      setSigningOut(false);
      return;
    }

    /*
     * A la bienvenida, y explícitamente.
     *
     * Antes bastaba con que la sesión desapareciera: al salir `(tabs)` del
     * árbol, la única ruta que quedaba era `(auth)`. Desde F2.3 el mapa es
     * público y sigue ahí, así que al cerrar sesión se caía en el mapa — que no
     * es un error, pero tampoco es la puerta de entrada del producto. Se dice a
     * dónde en vez de confiar en cuál sobrevive.
     */
    router.replace('/welcome');
  }

  if (!profile) {
    return (
      <Screen>
        <View style={styles.fallback}>
          {profileLoading ? (
            <Text variant="body" color="textSecondary">
              Cargando tu perfil…
            </Text>
          ) : (
            <Callout tone="error" title="No hay perfil para esta cuenta">
              La sesión existe pero `profiles` no tiene su fila. Suele significar que el trigger
              on_auth_user_created falló al registrarte.
            </Callout>
          )}
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} background="surface">
      <ProfileTopBar
        username={profile.username}
        right={
          <Pressable
            onPress={() => setMenuOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel="Más opciones"
            accessibilityState={{ expanded: menuOpen }}
            style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}>
            <Ionicons name="menu-outline" size={28} color={colors.iconPrimary} />
          </Pressable>
        }
      />

      <ProfileHeader
        profile={profile}
        counts={counts}
        countsLoading={countsLoading}
        onPressAvatar={() => router.push('/editar-perfil')}
      />

      <View style={styles.actions}>
        <Button
          label="Editar perfil"
          variant="tonal"
          size="sm"
          fullWidth
          onPress={() => router.push('/editar-perfil')}
          style={styles.editButton}
        />
      </View>

      {install.platform ? (
        <View style={styles.inset}>
          <InstallEntry install={install} />
        </View>
      ) : null}
      {install.sheet}

      {/*
        El menú va en un Modal, no en una vista absoluta dentro de la cabecera.
        Dentro, la fila de contadores quedaba por encima en el orden de pintado
        y se comía el toque: el menú se veía pero no se podía pulsar. Además, en
        Android un hijo que sobresale de su padre no recibe toques.
      */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel="Cerrar el menú"
          onPress={() => setMenuOpen(false)}>
          <View style={styles.menu}>
            {install.platform ? (
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
                  // En el mismo toque: el diálogo de Chrome solo se abre en un gesto.
                  void install.act();
                }}
                accessibilityRole="menuitem"
                accessibilityLabel={installEntryLabel(install.platform)}
                style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
                <Ionicons name="download-outline" size={20} color={colors.text} />
                <Text variant="body">{installEntryLabel(install.platform)}</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={handleSignOut}
              accessibilityRole="menuitem"
              style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]}>
              <Ionicons name="log-out-outline" size={20} color={colors.text} />
              <Text variant="body">{signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {error ? (
        <View style={styles.inset}>
          <Callout tone="error">{error}</Callout>
        </View>
      ) : null}

      <View style={styles.impact}>
        <ImpactCard
          icon="leaf"
          title="Tu impacto ambiental"
          value="Aún sin medir"
          note="Se medirá cuando puedas registrar lo que haces por el entorno."
        />
        <ImpactCard
          icon="star"
          tone="warning"
          title="Puntos OVENG"
          value="0"
          note="Se ganan participando en iniciativas."
        />
      </View>

      {/* Las páginas que gestiona esta persona (F4.4). */}
      {userId ? <AdministeredPages userId={userId} /> : null}
      <View style={styles.inset}>
        <CreateInitiativeCta />
      </View>

      <ProfileTabs active={tab} onChange={setTab} own />

      {tab === 'iniciativas' ? (
        userId ? <ProfileInitiatives userId={userId} own /> : null
      ) : tab === 'publicaciones' ? (
        // Espera al contador: así, al volver de publicar, el número nuevo recarga
        // la lista, y la primera carga no se pide dos veces.
        userId && !countsLoading ? (
          <ProfilePosts
            authorId={userId}
            viewerId={userId}
            own
            version={counts.posts}
            onCreate={() => router.push('/crear')}
          />
        ) : null
      ) : (
        <View style={styles.tabContent}>
          <EmptyState
            icon="bookmark-outline"
            title="Guardados"
            detail="Próximamente: aquí tendrás las publicaciones que guardes."
          />
        </View>
      )}
    </Screen>
  );
}

function EmptyState({
  icon,
  title,
  detail,
}: {
  icon: 'document-text-outline' | 'bookmark-outline';
  title: string;
  detail: string;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={28} color={colors.iconPrimary} />
      </View>
      <Text variant="subtitle" style={styles.centered}>
        {title}
      </Text>
      <Text variant="caption" color="textSecondary" style={styles.centered}>
        {detail}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
  },
  inset: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
  },
  editButton: {
    flex: 1,
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    alignItems: 'flex-end',
    paddingTop: 56,
    paddingHorizontal: screenPadding,
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
  },
  menu: {
    minWidth: 220,
    padding: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.floating,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  impact: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
  },
  tabContent: {
    paddingHorizontal: screenPadding,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxxl,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.iconPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
});
