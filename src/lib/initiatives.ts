import type { EnvironmentalCategoryName, Entity } from './database.types';
import { formatEventDate } from './dates';
import { shrinkToJpeg, uploadImage, type PickedImage } from './images';
import { supabase } from './supabase';

/**
 * Iniciativas creadas por la comunidad (F5.1, migración `011`).
 *
 * "El Instagram de las causas" exige que la gente pueda crear las suyas. Solo
 * iniciativas: lugares y empresas siguen siendo curados, y **lo impone RLS**,
 * no esta capa. Quien la crea queda como administradora al instante (trigger de
 * la `011`), así que publica ofertas y edita su página como cualquier admin.
 */

/** Topes de la interfaz, dentro de los `check` de la `011`. */
export const INITIATIVE_LIMITS = { name: 80, description: 1000 } as const;
/** Mínimo de caracteres del nombre (el `check` pide 3). */
export const INITIATIVE_NAME_MIN = 3;

export type InitiativeDraft = {
  name: string;
  description: string;
  category: EnvironmentalCategoryName;
  /** La zona elegida en el buscador de lugares (Open-Meteo, F4.2). */
  place: { name: string; detail: string; lat: number; lng: number };
  /** Foto de portada opcional, ya elegida. */
  cover: PickedImage | null;
  /** Cuándo empieza (F5.2): obligatorio y en el futuro. */
  startsAt: Date | null;
};

/**
 * Una iniciativa es una **acción práctica y concreta** (F5.2): los temas se
 * presentan como tipos de acción, en llano. Por debajo siguen siendo las seis
 * categorías del mapa, para que salgan con su color y su capa.
 */
export const ACTION_TYPES: { category: EnvironmentalCategoryName; label: string }[] = [
  { category: 'residuos', label: 'Limpieza y reciclaje' },
  { category: 'biodiversidad', label: 'Plantas y animales' },
  { category: 'agua', label: 'Ríos, mar y playas' },
  { category: 'suelo', label: 'Huertos y suelo' },
  { category: 'aire', label: 'Aire limpio' },
  { category: 'energia', label: 'Energía' },
];

/**
 * El guardarraíl anti-monetario, el mismo filtro grueso que la `012` en la
 * base: OVENG conecta manos, no dinero. Aquí solo adelanta el aviso.
 */
const MONEY =
  /(https?:\/\/|www\.|bizum|paypal|gofundme|kickstarter|verkami|\biban\b|transferencia|cuenta bancaria|donativo|donaci[oó]n|\bdonad\b|dona ya|crowdfunding|€|\$|\beuros?\b|\bprecio\b|\bpaga[rd]?\b|\bpago\b|\bcuota\b|\bentradas? a la venta)/i;

/**
 * Las iniciativas son **autocontenidas** (F5.4, 00_VISION.md): ni enlaces ni
 * webs. Más ancho que el filtro de la `012` (que mira `http` y `www.`): aquí
 * también un dominio suelto, "wa.me/…" o "bit.ly/…", para avisar al pegarlo.
 */
const LINK =
  /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|org|net|es|me|ly|io|gq|info|app|link|site|online|co|eu|fr|uk)\b)/i;

export const LINK_MESSAGE =
  'Las iniciativas se organizan dentro de OVENG: la gente se une aquí y habláis por el chat.';

/** ¿Lleva un enlace? Para avisar mientras se escribe o al pegar. */
export function hasLink(text: string): boolean {
  return LINK.test(text);
}

export const VAGUE_MESSAGE = 'Las iniciativas son acciones con día y lugar. ¿Cuándo y dónde será la vuestra?';

/** Lo que falta o sobra, en llano; `null` si se puede guardar. */
export function validateInitiative(
  draft: Pick<InitiativeDraft, 'name' | 'description' | 'startsAt'> & {
    category: EnvironmentalCategoryName | null;
    place: InitiativeDraft['place'] | null;
  },
  now = new Date(),
): string | null {
  if (draft.name.trim().length < INITIATIVE_NAME_MIN) return 'Ponle un título de al menos 3 letras.';
  if (hasLink(`${draft.name} ${draft.description}`)) return LINK_MESSAGE;
  if (MONEY.test(`${draft.name} ${draft.description}`)) {
    return 'Las iniciativas son acciones voluntarias: sin pagos, donaciones ni enlaces.';
  }
  if (!draft.place || !draft.startsAt) return VAGUE_MESSAGE;
  if (draft.startsAt.getTime() <= now.getTime()) return 'Esa fecha ya ha pasado. Elige un día y una hora que estén por llegar.';
  if (draft.category === null) return 'Elige qué tipo de acción es.';
  return null;
}

/** ¿Está aplicada la `011`? Se pregunta una vez por sesión de la app. */
let available: Promise<boolean> | null = null;

export function communityInitiativesAvailable(): Promise<boolean> {
  available ??= (async () => {
    // La 011 (`created_by`) y la 012 (`starts_at`): desde F5.2 una iniciativa
    // sin fecha no se puede crear, así que hacen falta las dos.
    const { error } = await supabase.from('entities').select('created_by, starts_at').limit(1);
    // Sin la columna, PostgREST responde 42703 ("column does not exist").
    return error === null;
  })();
  return available;
}

/** "Limpieza del Ntem" → "limpieza-del-ntem-k3f9": legible y sin choques. */
export function initiativeSlug(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base.length >= 3 ? base : 'iniciativa'}-${suffix}`;
}

/** El país es lo último del detalle del lugar: "Litoral, Guinea Ecuatorial". */
function countryOf(detail: string): string | null {
  const parts = detail.split(',').map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1]!.slice(0, 80) : null;
}

async function uploadCover(userId: string, image: PickedImage): Promise<string> {
  const bytes = await shrinkToJpeg(image, { maxSize: 1600, quality: 0.8 });
  // En la carpeta propia de `post-images`: sus políticas ya exigen `{uid}/`.
  return uploadImage('post-images', `${userId}/iniciativa-${Date.now()}.jpg`, bytes);
}

/** Traduce los errores de la base a algo que se pueda leer. */
export function initiativeErrorMessage(error: unknown): string {
  const message = String((error as { message?: string })?.message ?? '');
  if (/tres iniciativas hoy/i.test(message)) return 'Ya has creado tres iniciativas hoy. Vuelve mañana.';
  if (/sin pagos, donaciones ni enlaces/i.test(message)) return 'Las iniciativas son acciones voluntarias: sin pagos, donaciones ni enlaces.';
  if (/sin lugar|entities_community_place/i.test(message)) return VAGUE_MESSAGE;
  if (/fecha tiene que ser futura/i.test(message)) return 'Esa fecha ya ha pasado. Elige un día y una hora que estén por llegar.';
  if (/entities_name_length/.test(message)) return 'El nombre tiene que tener entre 3 y 80 caracteres.';
  if (/está cancelada/i.test(message)) return 'Esta iniciativa está cancelada: ya no se puede cambiar.';
  if (/ya se celebró/i.test(message)) return 'Esta iniciativa ya se celebró: no se puede cancelar.';
  if (/cancelar-no-disponible/.test(message)) return 'Cancelar iniciativas llegará muy pronto. Mientras, avisa por el chat a quienes se unieron.';
  if (/row-level security|permission denied/i.test(message)) return 'No tienes permiso para hacer esto con tu cuenta.';
  return 'No se ha podido guardar. Prueba otra vez.';
}

/**
 * El texto de la publicación que anuncia una iniciativa (F5.4): qué, cuándo y
 * dónde, en llano. Sin `#`: no son etiquetas, y sin enlaces (las iniciativas
 * son autocontenidas).
 */
export function initiativePostText(name: string, startsAt: Date, place: string): string {
  return `Nueva iniciativa: ${name.trim()}. ${formatEventDate(startsAt)}, en ${place}. ¡Únete!`.slice(0, 500);
}

export type CreatedInitiative = {
  slug: string;
  /** `false` si la iniciativa se creó pero su publicación no: se avisa. */
  posted: boolean;
};

/**
 * Crea la iniciativa y **publica sola** su anuncio en el feed de quien la
 * organiza (F5.4), con su foto si la tiene. Son dos escrituras: si la segunda
 * falla, la iniciativa ya existe y no se deshace —se dice—, porque perder la
 * iniciativa por no poder anunciarla sería peor.
 */
export async function createInitiative(userId: string, draft: InitiativeDraft): Promise<CreatedInitiative> {
  const coverUrl = draft.cover ? await uploadCover(userId, draft.cover) : null;
  const slug = initiativeSlug(draft.name);

  const { data: created, error } = await supabase.from('entities').insert({
    slug,
    name: draft.name.trim(),
    type: 'iniciativa',
    category: draft.category,
    description: draft.description.trim() || null,
    location_name: draft.place.name.slice(0, 120),
    country: countryOf(draft.place.detail),
    lat: draft.place.lat,
    lng: draft.place.lng,
    cover_image_url: coverUrl,
    created_by: userId,
    starts_at: draft.startsAt!.toISOString(),
  }).select('id').single();
  if (error) throw error;

  const { error: postError } = await supabase.from('posts').insert({
    author_id: userId,
    content: initiativePostText(draft.name, draft.startsAt!, draft.place.name),
    image_url: coverUrl,
    hashtags: [],
    entity_id: created.id,
  });
  return { slug, posted: !postError };
}

export type InitiativeChanges = Omit<InitiativeDraft, 'cover' | 'place'> & {
  place: InitiativeDraft['place'] | null;
  cover: PickedImage | null;
};

/** Edita la página (solo sus administradoras: lo decide RLS). */
export async function updateInitiative(
  userId: string,
  entity: Pick<Entity, 'id'>,
  changes: InitiativeChanges,
): Promise<void> {
  const coverUrl = changes.cover ? await uploadCover(userId, changes.cover) : undefined;

  const { data, error } = await supabase
    .from('entities')
    .update({
      name: changes.name.trim(),
      description: changes.description.trim() || null,
      category: changes.category,
      ...(changes.startsAt ? { starts_at: changes.startsAt.toISOString() } : {}),
      ...(changes.place
        ? {
            location_name: changes.place.name.slice(0, 120),
            country: countryOf(changes.place.detail),
            lat: changes.place.lat,
            lng: changes.place.lng,
          }
        : {}),
      ...(coverUrl ? { cover_image_url: coverUrl } : {}),
    })
    .eq('id', entity.id)
    .select('id');
  if (error) throw error;
  // RLS no da error al filtrar: si no ha cambiado ninguna fila, no era tuya.
  if (!data || data.length === 0) throw new Error('row-level security');

  // El anuncio del feed dice qué, cuándo y dónde (F5.4): con la fecha o el
  // lugar nuevos, se reescribe para que no diga lo viejo (F6.3). Si falla, la
  // iniciativa ya está guardada y el anuncio sigue enlazando a ella.
  if (changes.startsAt) {
    const placeName = changes.place?.name ?? null;
    const { data: current } = await supabase.from('entities').select('location_name').eq('id', entity.id).maybeSingle();
    const where = placeName ?? current?.location_name ?? '';
    await supabase
      .from('posts')
      .update({ content: initiativePostText(changes.name, changes.startsAt, where) })
      .eq('entity_id', entity.id)
      .eq('author_id', userId)
      .then(
        () => undefined,
        () => undefined,
      );
  }
}

// --- Cancelar (F6.3, migración `018`) -----------------------------------------------

/** ¿Está la `018` (`entities.cancelled_at`)? Se pregunta una vez por sesión. */
let cancellable: Promise<boolean> | null = null;

export function initiativeCancellationAvailable(): Promise<boolean> {
  cancellable ??= (async () => {
    const { error } = await supabase.from('entities').select('cancelled_at').limit(1);
    return error === null;
  })();
  return cancellable;
}

/** Cancelada: tiene hora de cancelación. Sin la `018` no llega el campo y nada lo está. */
export function isCancelled(entity: { cancelled_at?: string | null }): boolean {
  return Boolean(entity.cancelled_at);
}

/**
 * Cancela la iniciativa. La base pone la hora, avisa en la campana a cada
 * persona que se unió, borra sus recordatorios y retira el anuncio del feed
 * (`018`). No se deshace.
 */
export async function cancelInitiative(entityId: string): Promise<void> {
  if (!(await initiativeCancellationAvailable())) throw new Error('cancelar-no-disponible');
  const { data, error } = await supabase
    .from('entities')
    .update({ cancelled_at: new Date().toISOString() })
    .eq('id', entityId)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('row-level security');
}
