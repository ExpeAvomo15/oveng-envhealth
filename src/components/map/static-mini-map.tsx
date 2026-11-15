import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Text } from '@/components/ui';
import { colors, radius, shadows, spacing } from '@/theme';

export type StaticMiniMapProps = {
  lat: number;
  lng: number;
  /** Lo que dice el lector de pantalla, y adónde lleva el toque. */
  label: string;
  onPress: () => void;
  zoom?: number;
  height?: number;
};

const TILE = 256;

/** Coordenadas de píxel "del mundo" a un zoom (Web Mercator, como OSM). */
function worldPixel(lat: number, lng: number, zoom: number) {
  const scale = TILE * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const sin = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  return { x, y };
}

/**
 * Mini-mapa de la ficha de una iniciativa (F5.2): una **imagen**, no un mapa.
 *
 * Son las teselas de OpenStreetMap del sitio, colocadas a mano, con el
 * marcador en el píxel exacto del punto. Sin WebGL, sin gestos: no roba el
 * scroll de la página —el mapa interactivo es el grande— y pesa cuatro o seis
 * imágenes de 256 px. Tocarlo abre Google Maps en esas coordenadas, como
 * "Cómo llegar". Lleva su atribución, que OSM exige.
 */
export function StaticMiniMap({ lat, lng, label, onPress, zoom = 15, height = 168 }: StaticMiniMapProps) {
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width));

  const center = worldPixel(lat, lng, zoom);
  // Esquina superior izquierda del recuadro, en píxeles del mundo.
  const left = center.x - width / 2;
  const top = center.y - height / 2;
  const tiles: { key: string; x: number; y: number; url: string }[] = [];
  if (width > 0) {
    const max = 2 ** zoom;
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx += 1) {
      for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty += 1) {
        if (ty < 0 || ty >= max) continue;
        const wrapped = ((tx % max) + max) % max;
        tiles.push({
          key: `${tx}-${ty}`,
          x: tx * TILE - left,
          y: ty * TILE - top,
          url: `https://tile.openstreetmap.org/${zoom}/${wrapped}/${ty}.png`,
        });
      }
    }
  }

  return (
    <Pressable
      onPress={onPress}
      onLayout={onLayout}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.frame, { height }, pressed && styles.pressed]}>
      {tiles.map((tile) => (
        <Image
          key={tile.key}
          source={{ uri: tile.url }}
          style={[styles.tile, { left: tile.x, top: tile.y }]}
          accessible={false}
        />
      ))}
      {width > 0 ? (
        <View style={[styles.marker, { left: width / 2 - 16, top: height / 2 - 32 }]} pointerEvents="none">
          <Ionicons name="location" size={32} color={colors.danger} />
        </View>
      ) : null}
      <View style={styles.attribution} pointerEvents="none">
        <Text variant="micro" color="textSecondary">
          © OpenStreetMap
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.85,
  },
  tile: {
    position: 'absolute',
    width: TILE,
    height: TILE,
  },
  marker: {
    position: 'absolute',
    ...shadows.floating,
  },
  attribution: {
    position: 'absolute',
    right: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
});
