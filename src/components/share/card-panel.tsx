import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import { canShareFiles, shareCard } from '@/lib/share';
import { renderCard, type CardData, type CardFormat, type RenderedCard } from '@/lib/share-card';
import type { ShareTarget } from '@/lib/share-targets';
import { colors, radius, spacing } from '@/theme';

type Drawn = { card: RenderedCard; preview: string };

const FORMATS: [CardFormat, string][] = [
  ['historia', 'Historia'],
  ['cuadrada', 'Cuadrada'],
];

/**
 * "Compartir tarjeta" (F5.5): elige formato, ve la tarjeta tal como saldrá y
 * la comparte.
 *
 * La tarjeta se dibuja **al abrir** (o al cambiar de formato), no al pulsar
 * Compartir: Safari solo abre la hoja del sistema si `navigator.share` se
 * llama dentro del gesto, y dibujar —cargar la foto— lo rompería. Cada formato
 * se dibuja una vez y se guarda; un doble toque en Compartir no hace nada más.
 */
export function CardPanel({ target, onDone }: { target: ShareTarget; onDone: () => void }) {
  const [format, setFormat] = useState<CardFormat>('historia');
  const [drawn, setDrawn] = useState<Partial<Record<CardFormat, Drawn | 'error'>>>({});
  const [sharing, setSharing] = useState(false);
  const busy = useRef(false);
  const data = useRef<Promise<CardData> | null>(null);
  const pending = useRef(new Map<CardFormat, Promise<void>>());
  const previews = useRef<string[]>([]);

  useEffect(() => {
    if (pending.current.has(format)) return;
    data.current ??= target.card();
    const job = data.current
      .then((card) => renderCard(card, format))
      .then((card) => {
        const preview = URL.createObjectURL(card.blob);
        previews.current.push(preview);
        setDrawn((previous) => ({ ...previous, [format]: { card, preview } }));
      })
      .catch(() => setDrawn((previous) => ({ ...previous, [format]: 'error' })));
    pending.current.set(format, job);
    // `target` es el de la hoja abierta: no cambia mientras está abierta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format]);

  // Las vistas previas son blobs en memoria: se sueltan al cerrar.
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const current = drawn[format];
  const ready = current && current !== 'error' ? current : null;
  const files = ready ? canShareFiles(ready.card.file) : false;

  async function share() {
    if (!ready || busy.current) return;
    busy.current = true;
    setSharing(true);
    try {
      const outcome = await shareCard({
        file: ready.card.file,
        url: target.link.url,
        title: target.link.title,
        text: target.cardText,
      });
      if (outcome === 'cancelled') return;
      if (outcome === 'downloaded-copied') showToast('Imagen descargada y enlace copiado');
      else if (outcome === 'downloaded') showToast('Imagen descargada. El enlace no se ha podido copiar: usa «Copiar enlace».');
      else if (outcome === 'failed') {
        showToast('No se ha podido compartir la tarjeta.');
        return;
      }
      onDone();
    } finally {
      busy.current = false;
      setSharing(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Formato de la tarjeta">
        {FORMATS.map(([value, label]) => {
          const selected = format === value;
          return (
            <Pressable
              key={value}
              onPress={() => setFormat(value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={label}
              style={[styles.chip, selected && styles.chipActive]}>
              <Text variant="captionStrong" color={selected ? 'textInverse' : 'text'}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.stage}>
        {ready ? (
          <Image
            source={{ uri: ready.preview }}
            accessibilityRole="image"
            accessibilityLabel={ready.card.description}
            resizeMode="contain"
            style={[styles.preview, format === 'historia' ? styles.previewStory : styles.previewSquare]}
          />
        ) : current === 'error' ? (
          <Text variant="body" color="textSecondary" style={styles.centered}>
            No se ha podido preparar la tarjeta. Puedes compartir el enlace.
          </Text>
        ) : (
          <View style={styles.loading} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.icon} />
            <Text variant="caption" color="textSecondary">
              Preparando la tarjeta…
            </Text>
          </View>
        )}
      </View>

      <Button
        label={files ? 'Compartir imagen' : 'Descargar imagen y copiar enlace'}
        icon={files ? 'share-social-outline' : 'download-outline'}
        fullWidth
        disabled={!ready}
        loading={sharing}
        onPress={() => void share()}
      />
      <Text variant="caption" color="textSecondary" style={styles.centered}>
        {files
          ? 'Sale como imagen, con el enlace en el texto.'
          : 'Este navegador no comparte imágenes: se descarga y el enlace queda copiado para pegarlo al lado.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  chipActive: {
    backgroundColor: colors.text,
  },
  stage: {
    height: 340,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  previewStory: {
    height: 340,
    width: (340 * 9) / 16,
  },
  previewSquare: {
    height: 300,
    width: 300,
  },
  loading: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});
