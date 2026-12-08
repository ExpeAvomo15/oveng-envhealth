import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { usePathname, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChatButton } from '@/components/chat/chat-button';
import { InitiativeOptions } from '@/components/entity/initiative-options';
import { Avatar, Text } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/use-auth';
import { likePost, unlikePost, type FeedPost } from '@/lib/feed';
import { applyOverrides, forgetPost, usePostOverrides } from '@/lib/post-edits';
import { postShareTarget } from '@/lib/share-targets';
import { relativeTime } from '@/lib/time';
import { colors, radius, spacing } from '@/theme';

import { InitiativeBar, InitiativeCover } from './initiative-attachment';
import { PostOptions } from './post-options';
import { PostText } from './post-text';
import { ShareSheet } from './share-sheet';

export type PostCardProps = {
  post: FeedPost;
  /** Si se pasa, el cuerpo de la tarjeta lleva al detalle. */
  onPressBody?: () => void;
  /**
   * `feed` (F4.4): a sangre, como en el mockup 1 —sin radio, borde ni margen,
   * y la imagen de lado a lado—, para que las publicaciones se encadenen sin
   * huecos; también es el detalle desde F4.6b, con la imagen a sangre como en
   * Instagram. `card`: la tarjeta con borde, para donde va sola entre otros
   * bloques.
   */
  variant?: 'feed' | 'card';
  /**
   * Qué hace el 💬. Por defecto abre la publicación con sus comentarios; el
   * propio detalle lo usa para llevar al campo de escribir.
   */
  onPressComments?: () => void;
  /** Tras eliminarla desde su «···» (F6.3): el detalle vuelve atrás. */
  onDeleted?: () => void;
};

/**
 * La publicación tal como está **ahora** (F6.3): si su autor la editó, con el
 * texto nuevo; si la borró, nada. Lo lee de `lib/post-edits`, así que el
 * feed, el detalle y el perfil cambian a la vez sin recargar.
 */
export function PostCard(props: PostCardProps) {
  const shown = applyOverrides(props.post, usePostOverrides());
  if (!shown) return null;
  return <PostCardBody {...props} post={shown} />;
}

function PostCardBody({ post, onPressBody, variant = 'card', onPressComments, onDeleted }: PostCardProps) {
  const flush = variant === 'feed';
  const router = useRouter();
  const pathname = usePathname();
  const { session, profile } = useAuth();
  // De la sesión, que llega antes que el perfil (F5.0).
  const viewerId = session?.user.id ?? profile?.id ?? null;
  const own = viewerId !== null && viewerId === post.author.id;
  const [sharing, setSharing] = useState(false);

  const openComments =
    onPressComments ?? (() => router.push({ pathname: '/publicacion/[id]', params: { id: post.id } }));
  const comments = post.commentsCount;

  /**
   * Estado optimista del "me gusta", con la publicación a la que pertenece.
   *
   * Guardarlos juntos permite **derivarlo**: si la tarjeta pasa a mostrar otra
   * publicación —FlatList recicla componentes— el estado deja de coincidir y se
   * vuelve solo al valor del servidor, sin sincronizar con un efecto.
   */
  const [optimistic, setOptimistic] = useState<{
    postId: string;
    liked: boolean;
    likes: number;
  } | null>(null);

  const current = optimistic?.postId === post.id ? optimistic : null;
  const liked = current?.liked ?? post.likedByViewer;
  const likes = current?.likes ?? post.likesCount;

  const [busy, setBusy] = useState(false);

  const authorName = post.author.display_name?.trim() || post.author.username;

  async function toggleLike() {
    // Sin cuenta el feed se ve pero no se valora: se dice a dónde ir en vez de
    // no responder al toque. El feed es público desde F2.6.
    if (!profile) {
      router.push('/welcome');
      return;
    }
    if (busy) return;

    const next = !liked;
    setBusy(true);
    setOptimistic({
      postId: post.id,
      liked: next,
      likes: Math.max(0, likes + (next ? 1 : -1)),
    });

    try {
      if (next) {
        await likePost(profile.id, post.id);
      } else {
        await unlikePost(profile.id, post.id);
      }
    } catch (cause) {
      // Revertir es lo único honesto: el número que se ve tiene que ser el real.
      setOptimistic({ postId: post.id, liked: !next, likes });
      // Una sesión caducada se dice como tal: "no se ha podido" a secas no
      // explica qué hacer (F5.0, I-8).
      const expired = /jwt|token|401/i.test(String((cause as { message?: string })?.message ?? ''));
      showToast(
        expired
          ? 'Tu sesión ha caducado. Vuelve a entrar para dar "me gusta".'
          : 'No se ha podido guardar tu "me gusta".',
      );
    } finally {
      setBusy(false);
    }
  }

  const hasImage = Boolean(post.imageUrl);
  const initiative = post.initiative;
  // Una iniciativa sin foto ocupa el sitio de la foto con su módulo (F5.4), así
  // que su texto va como pie, igual que con foto.
  const hasMedia = hasImage || initiative !== null;
  const caption = (
    <PostText
      content={post.content}
      collapsed={flush && Boolean(onPressBody)}
      // Con foto, el texto es su pie: "usuario texto". Sin foto, el texto es
      // la publicación y va solo, arriba.
      author={hasMedia ? authorName : undefined}
    />
  );

  /**
   * F5.3, la anatomía de una publicación de Instagram: cabecera (avatar 32,
   * nombre semibold, lugar debajo), foto a todo el ancho, fila de acciones
   * outline, "X Me gusta", pie "usuario texto", "Ver los N comentarios" y el
   * tiempo. Sin tarjeta, sin radio, sin sombra.
   */
  return (
    <View style={flush ? styles.flush : styles.card}>
      <View style={[styles.headerRow, flush && styles.inset]}>
        <View style={styles.author}>
          <Pressable
            onPress={() => router.push(`/user/${post.author.username}`)}
            accessibilityRole="link"
            accessibilityLabel={`Perfil de ${authorName}`}
            style={({ pressed }) => [styles.authorLink, pressed && styles.pressed]}>
            <Avatar name={authorName} uri={post.author.avatar_url} size="sm" />
            <Text variant="subtitle" numberOfLines={1} style={styles.authorName}>
              {authorName}
            </Text>
            {post.author.verified ? (
              <Ionicons
                name="checkmark-circle"
                size={14}
                color={colors.accent}
                accessibilityLabel="Cuenta verificada"
              />
            ) : null}
          </Pressable>

          {/*
            Lugar de Turismo Verde etiquetado (F4.4), bajo el nombre como la
            ubicación en Instagram. Pulsable propio, hermano del autor.
          */}
          {/* La iniciativa anunciada (F5.4): su lugar bajo el nombre, hacia la ficha. */}
          {initiative?.locationName ? (
            <Pressable
              onPress={() => router.push(`/entidad/${initiative.slug}`)}
              accessibilityRole="link"
              accessibilityLabel={`En ${initiative.locationName}. Ver la iniciativa`}
              style={({ pressed }) => [styles.place, pressed && styles.pressed]}>
              <Text variant="caption" numberOfLines={1}>
                {initiative.locationName}
              </Text>
            </Pressable>
          ) : null}

          {post.place ? (
            <Pressable
              onPress={() => router.push(`/entidad/${post.place!.slug}`)}
              accessibilityRole="link"
              accessibilityLabel={`En ${post.place.name}. Ver el lugar`}
              style={({ pressed }) => [styles.place, pressed && styles.pressed]}>
              <Text variant="caption" numberOfLines={1}>
                {post.place.name}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {/*
          Lo propio lleva el «···» de Instagram (F6.3): editar y eliminar, o
          editar y cancelar si anuncia tu iniciativa. Lo ajeno, hablar con
          quien publica, sin pasar por su perfil (F4.6).
        */}
        {own && initiative ? (
          <InitiativeOptions
            initiative={{ ...initiative, createdBy: initiative.createdBy }}
            viewerId={viewerId}
            onCancelled={() => forgetPost(post.id)}
            size={22}
          />
        ) : own ? (
          <PostOptions post={post} onDeleted={onDeleted} />
        ) : (
          <ChatButton personId={post.author.id} personName={authorName} size={32} />
        )}
      </View>

      {/*
        La iniciativa sin foto: su módulo va fuera del pulsable del cuerpo,
        porque es un pulsable propio (lleva a la ficha) y en web el clic
        burbujearía.
      */}
      {initiative && !hasImage ? <InitiativeCover initiative={initiative} /> : null}

      <Pressable
        onPress={onPressBody}
        disabled={!onPressBody}
        accessibilityRole={onPressBody ? 'link' : undefined}
        accessibilityLabel={onPressBody ? 'Ver la publicación' : undefined}
        style={[styles.body, initiative && !hasImage && styles.hidden]}>
        {hasImage ? (
          <Image
            source={{ uri: post.imageUrl! }}
            style={[styles.image, flush && styles.imageFlush]}
            contentFit="cover"
            transition={150}
            accessibilityLabel="Imagen de la publicación"
          />
        ) : hasMedia ? null : (
          <View style={flush && styles.inset}>{caption}</View>
        )}
      </Pressable>

      {/* "Unirme" sin salir del feed (F5.4). */}
      {initiative ? <InitiativeBar initiative={initiative} viewerId={profile?.id ?? null} /> : null}

      <View style={[styles.actions, flush && styles.inset]}>
        <Action
          icon={liked ? 'heart' : 'heart-outline'}
          color={liked ? colors.like : colors.iconPrimary}
          accessibilityLabel={liked ? 'Quitar me gusta' : 'Me gusta'}
          onPress={toggleLike}
        />

        <Action
          icon="chatbubble-outline"
          color={colors.iconPrimary}
          accessibilityLabel={comments === 0 ? 'Comentar' : `Comentarios, ${comments}`}
          onPress={openComments}
        />

        <Action
          icon="paper-plane-outline"
          color={colors.iconPrimary}
          accessibilityLabel="Compartir"
          onPress={() => setSharing(true)}
        />
      </View>

      <View style={[styles.meta, flush && styles.inset]}>
        {likes > 0 ? (
          <Text variant="bodyStrong">{likes === 1 ? '1 Me gusta' : `${likes} Me gusta`}</Text>
        ) : null}

        {hasMedia ? (
          <Pressable onPress={onPressBody} disabled={!onPressBody} accessible={false}>
            {caption}
          </Pressable>
        ) : null}

        {/*
          En el feed, "Ver los N comentarios" bajo el pie, como Instagram. En el
          detalle no hace falta: los comentarios están justo debajo.
        */}
        {onPressBody && comments > 0 ? (
          <Pressable
            onPress={openComments}
            accessibilityRole="link"
            accessibilityLabel={comments === 1 ? 'Ver el comentario' : `Ver los ${comments} comentarios`}
            style={({ pressed }) => pressed && styles.pressed}>
            <Text variant="body" color="textSecondary">
              {comments === 1 ? 'Ver 1 comentario' : `Ver los ${comments} comentarios`}
            </Text>
          </Pressable>
        ) : null}

        <Text variant="timestamp" color="textSecondary" style={styles.time}>
          {relativeTime(post.createdAt)}
        </Text>
      </View>

      {/* Montada solo al abrirla: dentro carga tus conversaciones. */}
      {sharing ? (
        <ShareSheet
          target={postShareTarget(post, profile ? { id: profile.id, username: profile.username } : null, pathname)}
          post={post}
          visible
          onClose={() => setSharing(false)}
        />
      ) : null}
    </View>
  );
}

function Action({
  icon,
  color,
  accessibilityLabel,
  onPress,
}: {
  icon: 'heart' | 'heart-outline' | 'chatbubble-outline' | 'paper-plane-outline';
  color: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={spacing.sm}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <Ionicons name={icon} size={24} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  /** Fuera del feed (perfil de un lugar): el mismo bloque con hairline y radio 8. */
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  /** En el feed: a sangre, sin radio ni sombra. Las separa el aire. */
  flush: {
    backgroundColor: colors.surface,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  /** Cabecera, texto y acciones llevan margen lateral; la foto no. */
  inset: {
    paddingHorizontal: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 40,
  },
  author: {
    flexShrink: 1,
  },
  authorLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  authorName: {
    flexShrink: 1,
  },
  place: {
    // Bajo el nombre, alineado con él y no con el avatar (32 + 10).
    marginLeft: 42,
    marginTop: -4,
  },
  body: {
    gap: spacing.sm,
  },
  image: {
    width: '100%',
    // Cuadrada, el formato de Instagram.
    aspectRatio: 1,
    backgroundColor: colors.surfaceMuted,
  },
  imageFlush: {
    borderRadius: 0,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  action: {
    paddingVertical: spacing.xs,
  },
  meta: {
    gap: spacing.xs,
  },
  time: {
    textTransform: 'uppercase',
    marginTop: 2,
  },
  hidden: {
    display: 'none',
  },
  pressed: {
    opacity: 0.5,
  },
});
