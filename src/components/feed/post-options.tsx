import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, ConfirmDialog, Sheet, SheetAction, Text } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import type { FeedPost } from '@/lib/feed';
import { deletePost, editPostText, postErrorMessage, validatePostText } from '@/lib/post-edits';
import { POST_COUNTER_THRESHOLD, POST_MAX_LENGTH } from '@/lib/posts';
import { colors, radius, spacing } from '@/theme';

export type PostOptionsProps = {
  post: FeedPost;
  /** Tras borrarla: el detalle vuelve atrás; el feed y el perfil ya la quitan solos. */
  onDeleted?: () => void;
};

/**
 * El «···» de una publicación propia (F6.3), como en Instagram: «Editar» y
 * «Eliminar». Solo se pinta si quien mira es su autor; RLS es la garantía.
 *
 * - **Editar** cambia solo el texto —la foto no, como en Instagram—, con su
 *   límite y su contador; las etiquetas salen del texto nuevo y el cambio se
 *   ve al instante en todas partes.
 * - **Eliminar** pregunta antes («No se puede deshacer»). Se lleva sus
 *   comentarios, «me gusta», avisos y su foto.
 */
export function PostOptions({ post, onDeleted }: PostOptionsProps) {
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      await deletePost({ id: post.id, imageUrl: post.imageUrl, authorId: post.author.id });
      setConfirming(false);
      showToast('Publicación eliminada.');
      onDeleted?.();
    } catch (cause) {
      setConfirming(false);
      showToast(postErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Pressable
        onPress={() => setMenu(true)}
        accessibilityRole="button"
        accessibilityLabel="Más opciones"
        hitSlop={spacing.sm}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Ionicons name="ellipsis-horizontal" size={22} color={colors.iconPrimary} />
      </Pressable>

      <Sheet visible={menu} onClose={() => setMenu(false)} testID="post-options">
        <SheetAction
          icon="create-outline"
          label="Editar"
          onPress={() => {
            setMenu(false);
            setEditing(true);
          }}
        />
        <SheetAction
          icon="trash-outline"
          label="Eliminar"
          destructive
          onPress={() => {
            setMenu(false);
            setConfirming(true);
          }}
        />
      </Sheet>

      {editing ? <EditPost post={post} onClose={() => setEditing(false)} /> : null}

      <ConfirmDialog
        visible={confirming}
        title="¿Eliminar publicación?"
        message="No se puede deshacer. Se borrarán también sus comentarios y «me gusta»."
        confirmLabel="Eliminar"
        busy={busy}
        onConfirm={() => void remove()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

function EditPost({ post, onClose }: { post: FeedPost; onClose: () => void }) {
  const [text, setText] = useState(post.content);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const length = text.trim().length;
  const problem = validatePostText(text);
  const unchanged = text.trim() === post.content.trim();

  async function save() {
    if (saving) return;
    if (problem) {
      setError(problem);
      return;
    }
    if (unchanged) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await editPostText(post.id, text);
      showToast('Publicación actualizada.');
      onClose();
    } catch (cause) {
      setError(postErrorMessage(cause));
      setSaving(false);
    }
  }

  return (
    <Sheet visible title="Editar publicación" onClose={onClose} testID="edit-post">
      <View style={styles.editRow}>
        {post.imageUrl ? (
          <Image
            source={{ uri: post.imageUrl }}
            style={styles.thumb}
            contentFit="cover"
            accessibilityLabel="La foto no cambia"
          />
        ) : null}
        <TextInput
          value={text}
          onChangeText={(value) => {
            setText(value);
            if (error) setError(null);
          }}
          multiline
          autoFocus
          maxLength={POST_MAX_LENGTH + 50}
          accessibilityLabel="Texto de la publicación"
          placeholder="Escribe un pie de foto…"
          placeholderTextColor={colors.textDisabled}
          style={styles.input}
        />
      </View>
      <View style={styles.meta}>
        <Text variant="caption" color={error ? 'danger' : 'textSecondary'} style={styles.flex}>
          {error ?? (post.imageUrl ? 'Puedes cambiar el texto; la foto se queda como está.' : ' ')}
        </Text>
        {length >= POST_COUNTER_THRESHOLD ? (
          <Text variant="caption" color={length > POST_MAX_LENGTH ? 'danger' : 'textSecondary'}>
            {`${length}/${POST_MAX_LENGTH}`}
          </Text>
        ) : null}
      </View>
      <Button label="Guardar" fullWidth loading={saving} disabled={Boolean(problem)} onPress={() => void save()} />
      <Button label="Cancelar" variant="ghost" fullWidth onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  button: { padding: spacing.xs },
  pressed: { opacity: 0.5 },
  editRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  thumb: { width: 56, height: 56, borderRadius: radius.xs, backgroundColor: colors.surfaceMuted },
  input: {
    flex: 1,
    minHeight: 120,
    maxHeight: 260,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
    textAlignVertical: 'top',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.md,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
