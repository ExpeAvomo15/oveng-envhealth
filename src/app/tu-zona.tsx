import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button, Callout, Screen, Text, TextField } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/use-auth';
import { usePlaceSearch } from '@/hooks/use-place-search';
import type { Place } from '@/lib/geocoding';
import {
  countryFromDetail,
  deleteMyZone,
  getMyZone,
  profileZonesAvailable,
  saveMyZone,
  type ProfileZone,
} from '@/lib/profile-zone';
import { colors, radius, spacing } from '@/theme';

type Chosen = Pick<Place, 'name' | 'detail' | 'lat' | 'lng'>;

/**
 * "¿Dónde estás?" (F5.2): la localidad de cada persona, para enseñarle las
 * iniciativas de su zona.
 *
 * Opcional pero sugerido: sale una vez al registrarse (`?primera=1`, con
 * "Ahora no") y se cambia desde Editar perfil. Se dice en llano qué se guarda
 * —una ciudad, no una posición— y quién la ve: nadie, salvo que se quiera
 * enseñar "Ciudad, País" en el perfil.
 */
export default function ZoneScreen() {
  const router = useRouter();
  const { primera } = useLocalSearchParams<{ primera?: string }>();
  const first = primera === '1';
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [state, setState] = useState<'loading' | 'unavailable' | 'ready'>('loading');
  const [current, setCurrent] = useState<ProfileZone | null>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [visible, setVisible] = useState(false);
  const [term, setTerm] = useState('');
  const places = usePlaceSearch(term);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    (async () => {
      if (!(await profileZonesAvailable())) return live && setState('unavailable');
      const zone = await getMyZone(userId).catch(() => null);
      if (!live) return;
      setCurrent(zone);
      setVisible(zone?.visible ?? false);
      setState('ready');
    })();
    return () => {
      live = false;
    };
  }, [userId]);

  const leave = () => (first || !router.canGoBack() ? router.replace('/') : router.back());

  async function save() {
    if (!userId) return;
    const place: Chosen | null =
      chosen ?? (current ? { name: current.name, detail: current.country ?? '', lat: current.lat, lng: current.lng } : null);
    if (!place) {
      setError('Busca tu ciudad o tu pueblo y elígelo de la lista.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveMyZone(userId, place, visible);
      showToast(`Listo: te enseñaremos lo que pasa cerca de ${place.name}.`);
      leave();
    } catch {
      setError('No se ha podido guardar. Prueba otra vez.');
      setSaving(false);
    }
  }

  async function remove() {
    if (!userId) return;
    await deleteMyZone(userId).catch(() => undefined);
    showToast('Tu zona se ha borrado.');
    leave();
  }

  if (state !== 'ready') {
    return (
      <Screen background="surface">
        <View style={styles.centered}>
          {state === 'loading' ? (
            <ActivityIndicator color={colors.icon} />
          ) : (
            <>
              <Callout tone="info">Elegir tu zona todavía no está disponible. Vuelve pronto.</Callout>
              <Button label="Continuar" variant="secondary" onPress={leave} />
            </>
          )}
        </View>
      </Screen>
    );
  }

  const shown = chosen ?? (current ? { name: current.name, detail: current.country ?? '' } : null);

  return (
    <Screen background="surface" avoidKeyboard>
      <View style={styles.header}>
        <Text variant="display">¿Dónde estás?</Text>
        {first ? null : (
          <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={8}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        )}
      </View>

      <Text variant="body" color="textSecondary">
        Para enseñarte las iniciativas de tu zona: limpiezas, plantaciones y quedadas cerca de ti.
      </Text>

      <View style={styles.form}>
        {shown ? (
          <View style={styles.zone}>
            <Ionicons name="location" size={18} color={colors.iconPrimary} />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{shown.name}</Text>
              {shown.detail ? (
                <Text variant="caption" color="textSecondary">
                  {shown.detail}
                </Text>
              ) : null}
            </View>
            <Button
              label="Cambiar"
              size="sm"
              variant="ghost"
              onPress={() => {
                setChosen(null);
                setCurrent(null);
              }}
            />
          </View>
        ) : (
          <>
            <TextField
              label="Tu ciudad o tu pueblo"
              value={term}
              onChangeText={setTerm}
              placeholder="Bata, Malabo, Málaga…"
              autoFocus={!first}
            />
            {places.status === 'loading' ? <ActivityIndicator color={colors.icon} /> : null}
            {places.status === 'done' && places.places.length === 0 ? (
              <Text variant="caption" color="textSecondary">
                No encontramos ese lugar.
              </Text>
            ) : null}
            {places.status === 'done'
              ? places.places.slice(0, 5).map((place) => (
                  <Pressable
                    key={place.id}
                    onPress={() => {
                      setChosen(place);
                      setTerm('');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${place.name}, ${place.detail}`}
                    style={({ pressed }) => [styles.placeRow, pressed && styles.pressed]}>
                    <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
                    <View style={styles.flex}>
                      <Text variant="body">{place.name}</Text>
                      <Text variant="caption" color="textSecondary">
                        {place.detail}
                      </Text>
                    </View>
                  </Pressable>
                ))
              : null}
          </>
        )}

        <View style={styles.toggle}>
          <View style={styles.flex}>
            <Text variant="bodyStrong">Enseñarla en mi perfil</Text>
            <Text variant="caption" color="textSecondary">
              Se verá así: «{shown ? [shown.name, countryFromDetail(shown.detail)].filter(Boolean).join(', ') : 'Ciudad, País'}».
            </Text>
          </View>
          <Switch
            value={visible}
            onValueChange={setVisible}
            accessibilityLabel="Enseñar mi ciudad en mi perfil"
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>

        <View style={styles.privacy}>
          <Ionicons name="lock-closed-outline" size={16} color={colors.textSecondary} />
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            Guardamos tu ciudad, no dónde estás: un punto aproximado del centro de la localidad. Nadie ve
            coordenadas, y si no activas lo de arriba, nadie ve tu zona.
          </Text>
        </View>

        {error ? <Callout tone="error">{error}</Callout> : null}

        <Button label="Guardar mi zona" size="lg" fullWidth loading={saving} onPress={save} />
        {first ? (
          <Button label="Ahora no" variant="ghost" fullWidth onPress={leave} />
        ) : current ? (
          <Button label="Borrar mi zona" variant="ghost" fullWidth onPress={remove} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', gap: spacing.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  form: { gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.xxxl },
  zone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
});
