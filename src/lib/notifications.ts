import type { SupabaseClient } from '@supabase/supabase-js';

import { isMissingTableError } from './entities';
import type { FeedAuthor } from './feed';
import { supabase } from './supabase';

/**
 * Notificaciones de la campana (F4.7, migración `009`).
 *
 * Las escribe la base con triggers —seguir, "me gusta", comentar, enviar una
 * publicación por mensaje—, nunca la app: no hay política de INSERT. Solo las
 * lee y las marca su destinatario. Los mensajes de chat no van aquí: tienen su
 * propio bocadillo, como en Instagram.
 */

export type NotificationType =
  | 'follow'
  | 'like'
  | 'comment'
  | 'share_to_chat'
  | 'reminder_day'
  | 'reminder_soon'
  /** F6.3, `018`: quien organiza cambió la fecha, la hora o el lugar. */
  | 'initiative_updated'
  /** F6.3, `018`: quien organiza la canceló. */
  | 'initiative_cancelled';

/** Una iniciativa a la que te uniste, en un recordatorio (F5.2, migración `014`). */
export type ReminderEntity = { id: string; slug: string; name: string; starts_at: string | null };

export type AppNotification = {
  id: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  /** Nulo en los recordatorios: no los "hace" nadie. */
  actor: Pick<FeedAuthor, 'id' | 'username' | 'display_name' | 'avatar_url'> | null;
  post: { id: string; image_url: string | null; content: string } | null;
  comment: { id: string; content: string } | null;
  entity: ReminderEntity | null;
};

type Raw = {
  id: string;
  type: NotificationType;
  read: boolean;
  created_at: string;
  actor: AppNotification['actor'] | null;
  post: AppNotification['post'];
  comment: AppNotification['comment'];
  entity?: ReminderEntity | null;
};

const BASE_SELECT = `id, type, read, created_at,
  actor:profiles!notifications_actor_id_fkey ( id, username, display_name, avatar_url ),
  post:posts!notifications_post_id_fkey ( id, image_url, content ),
  comment:comments!notifications_comment_id_fkey ( id, content )`;
const SELECT = `${BASE_SELECT},
  entity:entities!notifications_entity_id_fkey ( id, slug, name, starts_at )`;

/** ¿Está la `014`? Si la relación con `entities` falta, se pide sin ella. */
let withEntity = true;

// Sin tipos generados para la tabla, como en lib/messages.ts.
const db = supabase as unknown as SupabaseClient;

export const NOTIFICATIONS_LIMIT = 50;

/** Las últimas, la más reciente primero. Vacío si la `009` no está aplicada. */
export async function listNotifications(me: string): Promise<AppNotification[]> {
  const query = (select: string) =>
    db.from('notifications').select(select).eq('user_id', me).order('created_at', { ascending: false }).limit(NOTIFICATIONS_LIMIT);
  let { data, error } = await query(withEntity ? SELECT : BASE_SELECT);
  // Sin la 014 no hay `entity_id`: PostgREST no encuentra la relación (PGRST200)
  // o la columna (42703). Se repite sin ella, como el feed sin la 007 (F4.4).
  if (error && withEntity && (error.code === 'PGRST200' || error.code === '42703' || /entit/i.test(error.message))) {
    withEntity = false;
    ({ data, error } = await query(BASE_SELECT));
  }
  if (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
  return ((data ?? []) as unknown as Raw[])
    // Sin actor solo se entienden los recordatorios, que llevan su iniciativa.
    .filter((row) => row.actor !== null || (row.entity ?? null) !== null)
    .map((row) => ({
      id: row.id,
      type: row.type,
      read: row.read,
      createdAt: row.created_at,
      actor: row.actor ?? null,
      post: row.post ?? null,
      comment: row.comment ?? null,
      entity: row.entity ?? null,
    }));
}

/**
 * Crea los recordatorios que ya tocan (F5.2): la base los calcula de las
 * iniciativas a las que te uniste y los deja en la campana. La app la llama al
 * abrirse; sin la `014` no hace nada. Ver supabase/migrations/014.
 */
let lastSync = 0;
export async function syncMyReminders(): Promise<void> {
  // Como mucho una vez cada cinco minutos: el contador se refresca con cada
  // evento de tiempo real, y los avisos van por horas, no por segundos.
  if (Date.now() - lastSync < 5 * 60 * 1000) return;
  lastSync = Date.now();
  await db.rpc('sync_my_reminders').then(
    () => undefined,
    () => undefined,
  );
}

/** Cuántas sin leer: el número de la campana. */
export async function countUnreadNotifications(me: string): Promise<number> {
  const { count, error } = await db
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', me)
    .eq('read', false);
  if (error) return 0;
  return count ?? 0;
}

/** Al abrir la pantalla, todas quedan leídas. */
export async function markAllNotificationsRead(me: string): Promise<void> {
  await db.from('notifications').update({ read: true }).eq('user_id', me).eq('read', false);
}

/** La frase de cada fila, en llano: "comentó tu publicación: «…»". */
export function notificationText(notification: AppNotification): string {
  switch (notification.type) {
    case 'follow':
      return 'empezó a seguirte';
    case 'like':
      return 'le gustó tu publicación';
    case 'comment':
      return notification.comment ? `comentó: «${clip(notification.comment.content)}»` : 'comentó tu publicación';
    case 'share_to_chat':
      return 'envió tu publicación por mensaje';
    case 'reminder_day':
      return `Mañana: ${notification.entity?.name ?? 'tu iniciativa'}. ¡Te esperan!`;
    case 'reminder_soon':
      return `Dentro de un rato: ${notification.entity?.name ?? 'tu iniciativa'}.`;
    case 'initiative_updated':
      return `cambió la fecha, la hora o el lugar de «${notification.entity?.name ?? 'una iniciativa'}». Míralo antes de ir.`;
    case 'initiative_cancelled':
      return `canceló «${notification.entity?.name ?? 'una iniciativa'}». Ya no se celebrará.`;
  }
}

/** "Notificaciones, 3 sin leer": el nombre accesible de la campana. */
export function bellLabel(unread: number): string {
  return unread > 0 ? `Notificaciones, ${unread} sin leer` : 'Notificaciones';
}

function clip(text: string, max = 80): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}
