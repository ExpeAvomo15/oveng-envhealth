import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

/**
 * Esqueleto de una publicación (F5.3), el de Instagram: avatar, dos líneas y
 * el cuadrado de la foto, en #EFEFEF y pulsando. Mejor que un spinner: dice la
 * forma de lo que viene.
 */
export function PostSkeleton() {
  const pulse = usePulse();
  return (
    <Animated.View style={[styles.post, { opacity: pulse }]} accessibilityLabel="Cargando publicación">
      <View style={styles.headerRow}>
        <View style={styles.avatar} />
        <View style={styles.headerText}>
          <View style={[styles.line, { width: '40%' }]} />
          <View style={[styles.line, { width: '25%' }]} />
        </View>
      </View>
      <View style={styles.image} />
      <View style={styles.inset}>
        <View style={[styles.line, { width: '60%' }]} />
      </View>
    </Animated.View>
  );
}

/** Opacidad que va y viene entre 1 y 0,5: el pulso de un esqueleto. */
export function usePulse() {
  const [value] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 0.5, duration: 700, useNativeDriver: true }),
        Animated.timing(value, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return value;
}

const styles = StyleSheet.create({
  post: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
  },
  headerText: {
    flex: 1,
    gap: 6,
  },
  image: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.surfaceMuted,
  },
  inset: {
    paddingHorizontal: spacing.md,
  },
  line: {
    height: 10,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
});
