import { useSyncExternalStore } from 'react';

import type { FeedPost } from './feed';
import { parseHashtags } from './hashtags';
import { POST_MAX_LENGTH } from './posts';
import { supabase } from './supabase';

/**
 * Editar y eliminar lo propio (F6.3), como en Instagram: el «···» de una
 * publicación tuya. RLS es la garantía —solo su autor edita o borra, y desde
 * la `018` solo el texto—; esta capa hace que el cambio **se vea al instante
 * en todas partes** (feed, detalle, rejilla del perfil) sin recargar.
 *
 * Un almacén pequeño con suscriptores, como `lib/pwa.ts`: cada tarjeta lee si
 * su publicación se editó o se borró. Así ninguna lista tiene que saber quién
 * cambió qué.
 */

type Overrides = {
  deleted: ReadonlySet<string>;
  edited: ReadonlyMap<string, { content: string; hashtags: string[] }>;
};

let overrides: Overrides = { deleted: new Set(), edited: new Map() };
const listeners = new Set<() => void>();

function emit(next: Overrides) {
  overrides = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const EMPTY = overrides;

export function usePostOverrides(): Overrides {
  return useSyncExternalStore(subscribe, () => overrides, () => EMPTY);
}

/** La publicación tal como está ahora: editada, o `null` si se borró. */
export function applyOverrides(post: FeedPost, current: Overrides): FeedPost | null {
  if (current.deleted.has(post.id)) return null;
  const edit = current.edited.get(post.id);
  return edit ? { ...post, ...edit } : post;
}

/** Lo que falta para guardar el texto, en llano; `null` si vale. */
export function validatePostText(content: string): string | null {
  const trimmed = content.trim();
  if (trimmed.length === 0) return 'Escribe algo: una publicación no puede quedarse sin texto.';
  if (trimmed.length > POST_MAX_LENGTH) return `Como mucho ${POST_MAX_LENGTH} caracteres.`;
  return null;
}

/**
 * Cambia el texto (y con él las etiquetas, que salen del texto). La foto no
 * cambia, como en Instagram. Si la base no cambia ninguna fila, no era tuya.
 */
export async function editPostText(postId: string, content: string): Promise<{ content: string; hashtags: string[] }> {
  const problem = validatePostText(content);
  if (problem) throw new Error(problem);
  const trimmed = content.trim();
  const hashtags = parseHashtags(trimmed);
  const { data, error } = await supabase
    .from('posts')
    .update({ content: trimmed, hashtags })
    .eq('id', postId)
    .select('id, content, hashtags');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('row-level security');
  const saved = { content: data[0]!.content, hashtags: data[0]!.hashtags ?? [] };
  const edited = new Map(overrides.edited);
  edited.set(postId, saved);
  emit({ ...overrides, edited });
  return saved;
}

/** Retira una publicación que ya no existe (el anuncio de una iniciativa cancelada). */
export function forgetPost(postId: string): void {
  const deleted = new Set(overrides.deleted);
  deleted.add(postId);
  emit({ ...overrides, deleted });
}

/** Operaciones en curso: un doble toque no borra dos veces ni avisa dos veces. */
const inFlight = new Map<string, Promise<void>>();

/**
 * Borra la publicación. La base se lleva en cascada sus comentarios, «me
 * gusta» y avisos; el mensaje que la compartió se queda sin ella y lo dice.
 * Después, su foto en Storage —solo si es una foto de publicación de la
 * carpeta de quien borra: la portada de una iniciativa no se toca—.
 */
export function deletePost(post: Pick<FeedPost, 'id' | 'imageUrl'> & { authorId: string }): Promise<void> {
  const running = inFlight.get(post.id);
  if (running) return running;
  const job = (async () => {
    const { data, error } = await supabase.from('posts').delete().eq('id', post.id).select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('row-level security');
    forgetPost(post.id);
    const path = storagePath(post.imageUrl, post.authorId);
    // Si falla, queda un fichero huérfano en tu carpeta: no se deshace el borrado.
    if (path) await supabase.storage.from('post-images').remove([path]).catch(() => undefined);
  })().finally(() => inFlight.delete(post.id));
  inFlight.set(post.id, job);
  return job;
}

/** `…/post-images/{uid}/post-123.jpg` → `{uid}/post-123.jpg`, solo si es tuya y de una publicación. */
export function storagePath(url: string | null, authorId: string): string | null {
  if (!url) return null;
  const match = /\/post-images\/([^?#]+)/.exec(url);
  if (!match) return null;
  const path = decodeURIComponent(match[1]!);
  const [folder, file] = path.split('/');
  if (folder !== authorId || !file || !file.startsWith('post-')) return null;
  return path;
}

/** Los errores de la base, en llano. */
export function postErrorMessage(error: unknown): string {
  const message = String((error as { message?: string })?.message ?? '');
  if (/row-level security|permission denied/i.test(message)) return 'Solo puedes cambiar tus publicaciones.';
  if (/jwt|token|401/i.test(message)) return 'Tu sesión ha caducado. Vuelve a entrar.';
  if (/caracteres|sin texto/.test(message)) return message;
  return 'No se ha podido guardar. Prueba otra vez.';
}
