import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Logo } from '@/components/brand/logo';
import { Text } from '@/components/ui';
import { colors, screenPadding, spacing } from '@/theme';

import { useAuth } from '@/hooks/use-auth';
import { useInboxCounts } from '@/hooks/use-messages';
import { useUnreadNotifications } from '@/hooks/use-notifications';
import { inboxLabel } from '@/lib/messages';
import { bellLabel } from '@/lib/notifications';

/**
 * Cabecera de Inicio, la de Instagram (F5.3): blanca, hairline debajo, la marca
 * a la izquierda y dos iconos outline a la derecha —la campana, lo que hacen
 * con lo tuyo; el bocadillo, lo que te escriben (F4.7)— con su número en verde.
 * El avatar ya no está aquí: el perfil es la quinta pestaña, como en Instagram.
 * Sin cuenta, "Entrar" en verde, como un enlace de acción.
 */
export function HomeHeader() {
  const router = useRouter();
  const { session } = useAuth();

  const inbox = useInboxCounts();
  const pending = inbox.unread + inbox.requests;
  const unreadNotifications = useUnreadNotifications();

  return (
    <View style={styles.header}>
      <Logo variant="inline" />

      <View style={styles.actions}>
        {/* Notificaciones (F4.7): seguidores, "me gusta", comentarios y envíos. */}
        <Pressable
          onPress={() => router.push(session === null ? '/welcome' : '/notificaciones')}
          accessibilityRole="button"
          accessibilityLabel={bellLabel(unreadNotifications)}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Ionicons name="notifications-outline" size={26} color={colors.iconPrimary} />
          {unreadNotifications > 0 ? (
            <View style={styles.badge}>
              <Text variant="micro" color="textInverse">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </Text>
            </View>
          ) : null}
        </Pressable>

        {/*
          Mensajes (F4.6). El número suma lo sin leer y las
          solicitudes nuevas; el nombre accesible dice cuánto es cada cosa.
        */}
        {/* Siempre a la vista: sin cuenta, lleva a entrar (se ve que se puede). */}
        <Pressable
          onPress={() => router.push(session === null ? '/welcome' : '/mensajes')}
          accessibilityRole="button"
          accessibilityLabel={inboxLabel(inbox)}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Ionicons name="chatbubble-ellipses-outline" size={26} color={colors.iconPrimary} />
          {pending > 0 ? (
            <View style={styles.badge}>
              <Text variant="micro" color="textInverse">
                {pending > 9 ? '9+' : pending}
              </Text>
            </View>
          ) : null}
        </Pressable>

        {/*
          El feed es público desde F2.6, así que aquí puede no haber cuenta. El
          avatar solo se enseña si hay a quién enseñar; si no, la puerta de
          entrada a la cuenta.
        */}
        {session === null ? (
          <Pressable
            onPress={() => router.push('/welcome')}
            accessibilityRole="button"
            accessibilityLabel="Iniciar sesión o crear cuenta"
            style={({ pressed }) => [styles.signIn, pressed && styles.pressed]}>
            <Text variant="bodyStrong" color="accent">
              Entrar
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: screenPadding,
    minHeight: 56,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl - spacing.xs,
  },
  iconButton: {
    padding: spacing.xs,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  signIn: {
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
});
