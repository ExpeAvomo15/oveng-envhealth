import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { PlacePicker } from '@/components/compose';
import { Avatar, Button, Callout, ImagePickTarget, Screen, Text } from '@/components/ui';
import { useAuth } from '@/hooks/use-auth';
import { refreshFeed } from '@/hooks/use-feed';
import type { EntityResult } from '@/lib/entities';
import { parseHashtags } from '@/lib/hashtags';
import {
  createPost,
  POST_COUNTER_THRESHOLD,
  POST_MAX_LENGTH,
  uploadPostImage,
  type PickedImage,
} from '@/lib/posts';
import { profileName } from '@/lib/profiles';
import { useFontFamily } from '@/hooks/use-fonts';
import { colors, noWebFocusRing, radius, spacing, typography, type ColorToken } from '@/theme';

/** Margen de caracteres a partir del cual el contador pasa de gris a ámbar. */
const AMBER_MARGIN = 40;
const INPUT_MIN_HEIGHT = 140;

export default function CreatePostScreen() {
  const router = useRouter();
  const { profile } = useAuth();

  // `?texto=`: llegar con el texto empezado (F4.5, "Propongo un rincón verde
  // en …"). Solo cuenta para el valor inicial; después manda quien escribe.
  const { texto } = useLocalSearchParams<{ texto?: string }>();
  const [content, setContent] = useState(() => (typeof texto === 'string' ? texto : ''));
  const [inputHeight, setInputHeight] = useState(INPUT_MIN_HEIGHT);
  const inputRef = useRef<TextInput>(null);
  const fontFamily = useFontFamily();
  const [image, setImage] = useState<PickedImage | null>(null);
  /** Lugar de Turismo Verde etiquetado, opcional (F4.4). */
  const [place, setPlace] = useState<EntityResult | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);

  const [publishing, setPublishing] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Crecimiento del campo con el texto.
   *
   * En nativo lo resuelve `onContentSizeChange`. En web no: react-native-web
   * renderiza un `<textarea>` y ese evento no informa del alto real —medido,
   * se quedaba en 140 px con cinco líneas dentro—. Ahí se mide el nodo: se
   * suelta el alto, se lee `scrollHeight` y se vuelve a fijar.
   */
  function growToFitOnWeb() {
    if (Platform.OS !== 'web') return;

    const node = inputRef.current as unknown as HTMLTextAreaElement | null;
    if (!node?.style) return;

    node.style.height = 'auto';
    const next = Math.max(INPUT_MIN_HEIGHT, node.scrollHeight);
    node.style.height = `${next}px`;
    setInputHeight(next);
  }

  const remaining = POST_MAX_LENGTH - content.length;
  const overLimit = remaining < 0;
  const hashtags = useMemo(() => parseHashtags(content), [content]);

  const canPublish = content.trim().length > 0 && !overLimit && !publishing;

  /**
   * Cierra el modal y aterriza en Inicio.
   *
   * `dismissTo` es lo que cierra de verdad una pantalla presentada como modal;
   * `replace` cambiaba la ruta por debajo y dejaba el modal abierto encima.
   */
  function goToFeed() {
    if (router.canDismiss()) {
      router.dismissTo('/');
    } else {
      router.replace('/');
    }
  }

  function close() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  function handlePickedImage(picked: PickedImage) {
    setError(null);
    setImageFailed(false);
    setImage(picked);
    setUploadedImageUrl(null);
  }

  function removeImage() {
    setImage(null);
    setUploadedImageUrl(null);
    setImageFailed(false);
  }

  async function publish({ withoutImage = false } = {}) {
    if (!profile || !canPublish) return;

    setPublishing(true);
    setError(null);
    setImageFailed(false);

    let imageUrl = withoutImage ? null : uploadedImageUrl;

    // La imagen primero: si no sube, no se publica un texto huérfano que el
    // usuario creía que iba con foto.
    if (!withoutImage && image && !imageUrl) {
      try {
        imageUrl = await uploadPostImage(profile.id, image);
        setUploadedImageUrl(imageUrl);
      } catch {
        setImageFailed(true);
        setPublishing(false);
        return;
      }
    }

    try {
      await createPost({ authorId: profile.id, content, imageUrl, placeId: place?.id ?? null });
      // F1.5 escuchará esto para recargar el feed.
      refreshFeed();
      goToFeed();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'No se ha podido publicar. Inténtalo de nuevo.',
      );
      setPublishing(false);
    }
  }

  const counterColor: ColorToken = overLimit
    ? 'danger'
    : remaining <= AMBER_MARGIN
      ? 'warningText'
      : 'textSecondary';

  return (
    <Screen background="surface" scroll={false} avoidKeyboard>
      <View style={styles.header}>
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Ionicons name="close" size={24} color={colors.text} />
        </Pressable>

        <Text variant="subtitle">Crear publicación</Text>

        <Button
          label="Publicar"
          onPress={() => publish()}
          disabled={!canPublish}
          loading={publishing}
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled">
        {profile ? (
          <View style={styles.author}>
            <Avatar name={profileName(profile)} uri={profile.avatar_url} size="md" />
            <View>
              <Text variant="bodyStrong">{profileName(profile)}</Text>
              <Text variant="caption" color="textSecondary">
                @{profile.username}
              </Text>
            </View>
          </View>
        ) : null}

        {/*
          La foto primero y cuadrada, como en Instagram (F5.6): es lo que se ve
          en el feed, recortada igual. Tocar el hueco abre la galería; con foto,
          «Cambiar imagen» debajo y la × para quitarla.
        */}
        {image ? (
          <View style={styles.photoBlock}>
            <View style={styles.photo}>
              <Image
                source={{ uri: image.uri }}
                style={styles.photoImage}
                contentFit="cover"
                accessibilityLabel="Imagen de la publicación"
              />
              {publishing && !uploadedImageUrl ? (
                <View style={styles.photoBusy}>
                  <ActivityIndicator color={colors.textInverse} />
                </View>
              ) : (
                <Pressable
                  onPress={removeImage}
                  accessibilityRole="button"
                  accessibilityLabel="Quitar imagen"
                  style={({ pressed }) => [styles.removeImage, pressed && styles.pressed]}>
                  <Ionicons name="close" size={18} color={colors.textInverse} />
                </Pressable>
              )}
            </View>
            <ImagePickTarget
              onPick={handlePickedImage}
              onError={setError}
              disabled={publishing}
              accessibilityLabel="Cambiar imagen"
              style={styles.change}>
              <Ionicons name="images-outline" size={20} color={colors.iconPrimary} />
              <Text variant="label" color="accent">
                Cambiar imagen
              </Text>
            </ImagePickTarget>
          </View>
        ) : (
          <ImagePickTarget
            onPick={handlePickedImage}
            onError={setError}
            disabled={publishing}
            accessibilityLabel="Añadir imagen"
            style={styles.photoEmpty}>
            <Ionicons name="images-outline" size={44} color={colors.icon} />
            <Text variant="bodyStrong" color="accent">
              Añadir imagen
            </Text>
            <Text variant="caption" color="textSecondary">
              Opcional. Se verá cuadrada en el feed, como aquí.
            </Text>
          </ImagePickTarget>
        )}

        <TextInput
          ref={inputRef}
          value={content}
          onChangeText={(value) => {
            setContent(value);
            setError(null);
            growToFitOnWeb();
          }}
          placeholder="¿Qué está pasando en tu entorno?"
          placeholderTextColor={colors.textMuted}
          multiline
          // Crece con el texto en vez de hacer scroll dentro de una caja fija.
          onContentSizeChange={(event) =>
            setInputHeight(Math.max(INPUT_MIN_HEIGHT, event.nativeEvent.contentSize.height))
          }
          style={[
            styles.input,
            noWebFocusRing,
            { height: inputHeight, fontFamily: fontFamily('400') },
          ]}
          accessibilityLabel="Texto de la publicación"
        />

        {image && content.trim().length === 0 ? (
          <Text variant="caption" color="textSecondary">
            Escribe unas palabras para acompañar la foto: es lo que permite publicar.
          </Text>
        ) : null}

        {content.length >= POST_COUNTER_THRESHOLD ? (
          <Text variant="label" color={counterColor} style={styles.counter}>
            {remaining}
          </Text>
        ) : null}

        {/*
          Las etiquetas son una lista, y se anuncian como tal: sin rol, un
          lector de pantalla las lee como texto suelto pegado al final del
          campo. Cada ficha lleva además su propio nombre accesible. Se usa
          `role` y no `accessibilityRole` porque "listitem" solo existe en el
          prop ARIA.
        */}
        {hashtags.length > 0 ? (
          <View style={styles.hashtags} role="list" accessibilityLabel="Etiquetas detectadas">
            {hashtags.map((tag) => (
              <View key={tag} style={styles.hashtag} role="listitem" accessibilityLabel={`#${tag}`}>
                <Text variant="label" color="text">
                  #{tag}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {imageFailed ? (
          <View style={styles.recovery}>
            <Callout tone="error" title="La imagen no se ha podido subir">
              El texto no se ha publicado todavía. Puedes reintentarlo o publicar sin la imagen.
            </Callout>
            <View style={styles.recoveryActions}>
              <Button label="Reintentar" variant="secondary" onPress={() => publish()} />
              <Button
                label="Publicar sin imagen"
                variant="ghost"
                onPress={() => publish({ withoutImage: true })}
              />
            </View>
          </View>
        ) : null}

        <PlacePicker value={place} onChange={setPlace} disabled={publishing} />

        {error ? <Callout tone="error">{error}</Callout> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  iconButton: {
    padding: spacing.xs,
  },
  pressed: {
    opacity: 0.6,
  },
  scroll: {
    flex: 1,
  },
  body: {
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  input: {
    color: colors.text,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    textAlignVertical: 'top',
  },
  hashtags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  hashtag: {
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  photoBlock: {
    gap: spacing.xs,
  },
  photo: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoBusy: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  photoEmpty: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
  },
  change: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    alignSelf: 'flex-start',
  },
  counter: {
    alignSelf: 'flex-end',
  },
  removeImage: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recovery: {
    gap: spacing.sm,
  },
  recoveryActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
