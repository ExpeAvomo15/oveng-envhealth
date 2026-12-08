import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { StaticMiniMap } from '@/components/map/static-mini-map';
import { Avatar, Badge, Button, Text } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import { countdown, formatEventDate } from '@/lib/dates';
import type { Profile } from '@/lib/database.types';
import type { EntityResult } from '@/lib/entities';
import { directionsUrl } from '@/lib/geo';
import {
  getParticipation,
  joinedLabel,
  joinInitiative,
  leaveInitiative,
  type Participation,
} from '@/lib/participants';
import { getProfileById, profileName } from '@/lib/profiles';
import { colors, radius, spacing } from '@/theme';

export type InitiativeEventProps = {
  entity: EntityResult & { starts_at: string };
  viewerId: string | null;
  /** Quien la administra y no es quien mira: a quién se escribe. */
  canTalk: boolean;
  talking: boolean;
  onTalk: () => void;
  /** Cancelada por quien la organiza (F6.3): ni Unirme ni cuenta atrás. */
  cancelled?: boolean;
};

/**
 * La iniciativa como evento (F5.2): **cuándo**, **dónde**, **quiénes** y
 * **Unirme**, en el orden en que lo mira cualquiera que piensa ir.
 *
 * - Cuándo: la fecha en llano y la cuenta atrás ("en 3 días"). Pasada, "Ya
 *   celebrada" y no se puede unir nadie (también lo impide RLS).
 * - Dónde: el mini-mapa estático y "Cómo llegar"; los dos abren Google Maps en
 *   las coordenadas **exactas**, el patrón de Turismo Verde (F4.5).
 * - Quiénes: cuántas personas se han unido, sus caras, y quien la organiza.
 * - Unirme es la acción estrella; hablar con quien organiza queda debajo.
 */
export function InitiativeEvent({ entity, viewerId, canTalk, talking, onTalk, cancelled = false }: InitiativeEventProps) {
  const router = useRouter();
  const startsAt = new Date(entity.starts_at);
  // La hora de "ahora" se fija al abrir la ficha: un render no puede leer el
  // reloj (React Compiler), y la cuenta atrás no necesita segundos.
  const [now] = useState(() => Date.now());
  const past = startsAt.getTime() <= now;
  const when = countdown(startsAt, new Date(now));

  const [participation, setParticipation] = useState<{ key: string; value: Participation } | null>(null);
  const [organizer, setOrganizer] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const key = `${entity.id}|${viewerId ?? ''}`;

  useEffect(() => {
    let live = true;
    getParticipation(entity.id, viewerId)
      .then((value) => live && setParticipation({ key, value }))
      .catch(() => live && setParticipation({ key, value: { available: false, count: 0, faces: [], joined: false } }));
    return () => {
      live = false;
    };
    // `key` resume entidad y lector.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!entity.created_by) return;
    let live = true;
    getProfileById(entity.created_by)
      .then((profile) => live && setOrganizer(profile))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [entity.created_by]);

  const current = participation?.key === key ? participation.value : null;
  const hasPlace = entity.lat !== null && entity.lng !== null;
  const place = [entity.location_name, entity.country].filter(Boolean).join(', ');
  const openDirections = () => {
    if (hasPlace) void Linking.openURL(directionsUrl({ lat: entity.lat!, lng: entity.lng! }));
  };

  async function toggleJoin() {
    if (!current) return;
    if (!viewerId) {
      router.push('/welcome');
      return;
    }
    const next = !current.joined;
    setBusy(true);
    // Contador al instante; si la base dice que no, se deshace.
    setParticipation({
      key,
      value: { ...current, joined: next, count: Math.max(0, current.count + (next ? 1 : -1)) },
    });
    try {
      if (next) await joinInitiative(entity.id, viewerId);
      else await leaveInitiative(entity.id, viewerId);
      showToast(next ? 'Te has unido. Te avisaremos aquí el día antes.' : 'Ya no estás en esta iniciativa.');
      // Las caras de verdad, con la tuya.
      const fresh = await getParticipation(entity.id, viewerId);
      setParticipation({ key, value: fresh });
    } catch {
      setParticipation({ key, value: current });
      showToast('No se ha podido completar. Prueba otra vez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap}>
      {/* --- Cuándo --- */}
      <View style={styles.row}>
        <View style={styles.icon}>
          <Ionicons name="calendar-outline" size={20} color={colors.iconPrimary} />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">
            {formatEventDate(startsAt)}
          </Text>
          {cancelled ? (
            <View style={styles.badgeRow}>
              <Badge label="Cancelada" tone="neutral" icon="close-circle-outline" />
            </View>
          ) : past ? (
            <View style={styles.badgeRow}>
              <Badge label="Ya celebrada" tone="neutral" icon="checkmark-done-outline" />
            </View>
          ) : (
            <Text variant="caption" color="accent">
              {when}
            </Text>
          )}
        </View>
      </View>

      {/* --- Dónde --- */}
      {hasPlace ? (
        <View style={styles.block}>
          <StaticMiniMap
            lat={entity.lat!}
            lng={entity.lng!}
            label={`Mapa de ${place || entity.name}. Abre Google Maps, fuera de OVENG`}
            onPress={openDirections}
          />
          <View style={styles.row}>
            <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
            <Text variant="body" style={styles.flex}>
              {place || 'Ubicación en el mapa'}
            </Text>
            <Pressable
              onPress={openDirections}
              accessibilityRole="link"
              accessibilityLabel={`Cómo llegar a ${entity.name}. Abre Google Maps, fuera de OVENG`}
              style={({ pressed }) => [styles.directions, pressed && styles.pressed]}>
              <Ionicons name="navigate-outline" size={16} color={colors.textInverse} />
              <Text variant="bodyStrong" color="textInverse">
                Cómo llegar
              </Text>
              {/* Sale de OVENG: el icono de enlace externo lo dice sin emoji. */}
              <Ionicons name="open-outline" size={14} color={colors.textInverse} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* --- Quiénes --- */}
      {current?.available ? (
        <View style={styles.block}>
          <View style={styles.row}>
            {current.faces.length > 0 ? (
              <View style={styles.faces} accessible={false}>
                {current.faces.slice(0, 5).map((face, index) => (
                  <View key={face.id} style={[styles.face, index > 0 && styles.faceOverlap]}>
                    <Avatar name={face.display_name ?? face.username} uri={face.avatar_url} size="sm" />
                  </View>
                ))}
              </View>
            ) : null}
            <Text variant="body" style={styles.flex} accessibilityLiveRegion="polite">
              {joinedLabel(current.count)}
            </Text>
          </View>
        </View>
      ) : null}

      {organizer ? (
        <Pressable
          onPress={() => router.push(`/user/${organizer.username}`)}
          accessibilityRole="link"
          accessibilityLabel={`Organiza ${profileName(organizer)}. Ver su perfil`}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <Avatar name={profileName(organizer)} uri={organizer.avatar_url} size="sm" />
          <Text variant="body" style={styles.flex}>
            Organiza <Text variant="bodyStrong">{profileName(organizer)}</Text>
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}

      {/*
        --- Unirme ---
        Quien la organiza no se une a la suya (F5.4): ya está, y su perfil la
        enseña bajo «Organiza».
      */}
      {past || cancelled ? null : viewerId !== null && viewerId === entity.created_by ? (
        <Text variant="caption" color="textSecondary" style={styles.centered}>
          La organizas tú. Quien se una aparecerá aquí, y te escribirá por el chat.
        </Text>
      ) : current?.available ? (
        <View style={styles.block}>
          <Button
            label={
              viewerId === null ? 'Inicia sesión para unirte' : current.joined ? 'Te has unido · Salir' : 'Unirme'
            }
            icon={current.joined ? 'checkmark-circle' : 'hand-right-outline'}
            variant={current.joined ? 'tonal' : 'primary'}
            size="lg"
            fullWidth
            loading={busy}
            onPress={toggleJoin}
          />
          <Text variant="caption" color="textSecondary" style={styles.centered}>
            {current.joined ? 'Te avisaremos aquí el día antes.' : 'Al unirte, te avisaremos aquí el día antes.'}
          </Text>
        </View>
      ) : null}

      {canTalk && !cancelled ? (
        <Button
          label={viewerId === null ? 'Inicia sesión para hablar con quien lo organiza' : 'Hablar con quien lo organiza'}
          icon="chatbubble-ellipses-outline"
          variant="secondary"
          fullWidth
          loading={talking}
          onPress={onTalk}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  block: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  directions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
  },
  pressed: {
    opacity: 0.7,
  },
  faces: {
    flexDirection: 'row',
  },
  face: {
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  faceOverlap: {
    marginLeft: -10,
  },
  centered: {
    textAlign: 'center',
  },
});
