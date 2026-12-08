import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { usePulse } from '@/components/feed/post-skeleton';
import { Button, Text } from '@/components/ui';
import { fetchAuthorPosts, type FeedPost } from '@/lib/feed';
import { applyOverrides, usePostOverrides } from '@/lib/post-edits';
import { colors, radius, spacing } from '@/theme';

export type ProfilePostsProps = {
  authorId: string;
  viewerId: string | null;
  /** Es el perfil propio: el vacío invita a publicar. */
  own: boolean;
  onCreate?: () => void;
  /**
   * Cambia cuando cambia el número de publicaciones (el contador del perfil):
   * al volver de publicar, la lista se recarga sola.
   */
  version?: number;
};

/**
 * La lista de publicaciones de un perfil (F5.0).
 *
 * El contador decía "1 Publicaciones" y la lista "Todavía no hay
 * publicaciones": nunca se había construido. Desde F5.3 es la rejilla de
 * Instagram, tres columnas a sangre; cada celda abre la publicación.
 */
export function ProfilePosts({ authorId, viewerId, own, onCreate, version = 0 }: ProfilePostsProps) {
  const key = `${authorId}|${viewerId ?? ''}|${version}`;
  const [loaded, setLoaded] = useState<{ key: string; posts: FeedPost[] | null } | null>(null);

  useEffect(() => {
    let active = true;
    fetchAuthorPosts(authorId, viewerId)
      .then((posts) => {
        if (active) setLoaded({ key, posts });
      })
      .catch(() => {
        if (active) setLoaded({ key, posts: null });
      });
    return () => {
      active = false;
    };
    // Solo la clave decide: `authorId` y `viewerId` viajan dentro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Lo borrado desde su «···» sale de la rejilla al instante (F6.3).
  const overrides = usePostOverrides();
  const raw = loaded?.key === key ? loaded : null;
  const current = raw
    ? { ...raw, posts: raw.posts?.map((post) => applyOverrides(post, overrides)).filter((post): post is FeedPost => post !== null) ?? null }
    : null;

  if (current === null) {
    return <GridSkeleton />;
  }

  if (current.posts === null || current.posts.length === 0) {
    const failed = current.posts === null;
    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <Ionicons name="camera-outline" size={34} color={colors.iconPrimary} />
        </View>
        <Text variant="display" style={styles.centered}>
          {failed
            ? 'No se han podido cargar las publicaciones'
            : own
              ? 'Comparte lo que haces'
              : 'Todavía no hay publicaciones'}
        </Text>
        <Text variant="body" color="textSecondary" style={styles.centered}>
          {failed
            ? 'Comprueba la conexión y vuelve a abrir el perfil.'
            : own
              ? 'Cuenta qué está pasando en tu entorno: una limpieza, un paseo, algo que te preocupa.'
              : 'Cuando esta cuenta publique, lo verás aquí.'}
        </Text>
        {own && !failed && onCreate ? (
          <Button label="Escribir tu primera publicación" variant="ghost" onPress={onCreate} style={styles.cta} />
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {current.posts.map((post) => (
        <PostTile key={post.id} post={post} />
      ))}
    </View>
  );
}

/**
 * Una celda de la rejilla (F5.3): la foto, cuadrada. Una publicación sin foto
 * —en Instagram no existe— se enseña como su texto sobre el gris suave, para
 * que la rejilla no tenga huecos. Toca y abre la publicación.
 */
function PostTile({ post }: { post: FeedPost }) {
  const router = useRouter();
  const excerpt = post.content.length > 90 ? `${post.content.slice(0, 90).trimEnd()}…` : post.content;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/publicacion/[id]', params: { id: post.id } })}
      accessibilityRole="link"
      accessibilityLabel={`Publicación: ${excerpt}`}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <View style={styles.cell}>
        {post.imageUrl ? (
          <Image source={{ uri: post.imageUrl }} style={styles.fill} contentFit="cover" transition={120} accessible={false} />
        ) : (
          <View style={styles.textTile}>
            <Text variant="caption" numberOfLines={5}>
              {excerpt}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

function GridSkeleton() {
  const pulse = usePulse();
  return (
    <Animated.View style={[styles.grid, { opacity: pulse }]} accessibilityLabel="Cargando publicaciones">
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={styles.tile}>
          <View style={styles.cell} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Tres columnas a sangre con 2 px entre celdas (1 px de margen por lado),
  // la rejilla de Instagram.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    margin: -1,
    backgroundColor: colors.surface,
  },
  tile: {
    width: '33.3333%',
    aspectRatio: 1,
    padding: 1,
  },
  cell: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  textTile: {
    flex: 1,
    padding: spacing.sm,
  },
  pressed: {
    opacity: 0.7,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.lg,
  },
  emptyIcon: {
    width: 72,
    height: 72,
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
  cta: {
    alignSelf: 'center',
    marginTop: spacing.xs,
  },
});
