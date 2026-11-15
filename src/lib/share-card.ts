import { Asset } from 'expo-asset';

import { formatCardDate } from './dates';
import { environmentalCategories, type EnvironmentalCategory } from '@/theme/categories';
import { colors } from '@/theme/colors';

/**
 * Tarjetas para compartir con marca (F5.5): lo que sale de OVENG lleva la marca
 * y el camino de vuelta (@docs/07_CRECIMIENTO.md, "Marca en todo lo que sale").
 *
 * Se dibujan **en el navegador**, en un `<canvas>`, sin servidor: la foto, el
 * texto en llano, quién invita, el logo y la URL. Dos formatos:
 *
 * - **historia**, 1080 × 1920: estados de WhatsApp e historias de Instagram.
 * - **cuadrada**, 1080 × 1080: un chat, el feed de Instagram.
 *
 * Estética del sistema F5.3: blanco plano, tipografía del sistema, verde solo
 * como acento. Sin foto —o si la foto no se deja leer— se pinta el **fondo de
 * marca**: verde plano con la tortuga-O blanca. Ningún texto se sale de su
 * sitio: se parte por palabras y lo que no cabe acaba en "…".
 *
 * Solo web: en iOS y Android no hay canvas (la demo es web; anotado).
 */

export type CardFormat = 'historia' | 'cuadrada';

export const CARD_SIZES: Record<CardFormat, { width: number; height: number }> = {
  historia: { width: 1080, height: 1920 },
  cuadrada: { width: 1080, height: 1080 },
};

export type InitiativeCard = {
  kind: 'iniciativa';
  slug: string;
  title: string;
  startsAt: string;
  place: string | null;
  category: string;
  coverUrl: string | null;
  /** "@ana te invita", "@ana organiza" u "Organiza @ana" (ver `inviteLine`). */
  invite: InviteLine | null;
  url: string;
};

export type PostCard = {
  kind: 'publicacion';
  id: string;
  username: string;
  displayName: string | null;
  content: string;
  imageUrl: string | null;
  url: string;
};

export type CardData = InitiativeCard | PostCard;

/** Una línea con el @ en negrita: `before` + `@usuario` + `after`. */
export type InviteLine = { before: string; handle: string; after: string };

export type RenderedCard = {
  format: CardFormat;
  blob: Blob;
  file: File;
  width: number;
  height: number;
  /** Lo que dice la tarjeta, tal como quedó dibujado (truncado incluido). */
  description: string;
};

/**
 * Quién la comparte, en llano. Si la comparte quien la organiza, "organiza";
 * si es otra persona con cuenta, "te invita" —es su invitación, no la de la
 * organizadora—; sin cuenta, se nombra a quien la organiza.
 */
export function inviteLine(
  viewer: { id: string; username: string } | null,
  organizer: { id: string; username: string } | null,
): InviteLine | null {
  if (viewer && organizer && viewer.id === organizer.id) return { before: '', handle: `@${viewer.username}`, after: ' organiza' };
  if (viewer) return { before: '', handle: `@${viewer.username}`, after: ' te invita' };
  if (organizer) return { before: 'Organiza ', handle: `@${organizer.username}`, after: '' };
  return null;
}

export function inviteText(line: InviteLine): string {
  return `${line.before}${line.handle}${line.after}`;
}

/** La URL como se lee en una imagen: sin `https://`. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, '');
}

export function cardFileName(data: CardData, format: CardFormat): string {
  const id = data.kind === 'iniciativa' ? data.slug : data.id.slice(0, 8);
  return `oveng-${data.kind}-${id}-${format}.jpg`;
}

// --- Dibujo --------------------------------------------------------------------------------

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const INK = colors.text;
const SECONDARY = colors.textSecondary;
const ACCENT = colors.accent;
const HAIRLINE = colors.border;
const WHITE = '#FFFFFF';

const font = (size: number, weight: 400 | 600 | 700 = 400) => `${weight} ${size}px ${FONT}`;

type Ctx = CanvasRenderingContext2D;

/**
 * Parte un texto en líneas que caben en `maxWidth`, como mucho `maxLines`. Una
 * palabra más ancha que la línea (una URL, un "aaaaaa…") se parte por letras;
 * si sobra texto, la última línea acaba en "…".
 */
export function wrapLines(ctx: Ctx, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let line = '';
  let overflow = false;

  const fits = (s: string) => ctx.measureText(s).width <= maxWidth;

  for (const original of words) {
    let word = original;
    const candidate = line ? `${line} ${word}` : word;
    if (fits(candidate)) {
      line = candidate;
      continue;
    }
    if (line) {
      lines.push(line);
      line = '';
      if (lines.length === maxLines) {
        overflow = true;
        break;
      }
    }
    // La palabra sola no cabe: por letras.
    while (!fits(word)) {
      let cut = word.length - 1;
      while (cut > 1 && !fits(word.slice(0, cut))) cut -= 1;
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
      if (lines.length === maxLines) {
        overflow = true;
        break;
      }
    }
    if (overflow) break;
    line = word;
  }
  if (!overflow && line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    overflow = true;
  }

  if (overflow && lines.length > 0) {
    let last = lines[lines.length - 1] ?? '';
    while (last.length > 0 && !fits(`${last}…`)) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}

/**
 * Una URL en líneas, partida **por `/` o `-`** cuando se puede —no en mitad de
 * una palabra—; lo que no quepa en `maxLines`, con "…".
 */
export function wrapUrl(ctx: Ctx, url: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let rest = url;
  while (rest && lines.length < maxLines) {
    if (ctx.measureText(rest).width <= maxWidth) {
      lines.push(rest);
      rest = '';
      break;
    }
    let cut = rest.length - 1;
    while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxWidth) cut -= 1;
    // Mejor tras el último separador, si no deja la línea a medias.
    const slice = rest.slice(0, cut);
    const sep = Math.max(slice.lastIndexOf('/'), slice.lastIndexOf('-'));
    if (sep > cut * 0.5) cut = sep + 1;
    lines.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest && lines.length > 0) {
    let last = lines[lines.length - 1] ?? '';
    while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

/** Una línea que no cabe se corta con "…". */
function fitLine(ctx: Ctx, text: string, maxWidth: number): string {
  return wrapLines(ctx, text, maxWidth, 1)[0] ?? '';
}

function drawLines(ctx: Ctx, lines: string[], x: number, y: number, lineHeight: number): number {
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return y + (lines.length - 1) * lineHeight;
}

function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** La foto recortada para llenar el hueco (como `object-fit: cover`). */
function drawCover(ctx: Ctx, image: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (image.naturalWidth - sw) / 2;
  const sy = (image.naturalHeight - sh) / 2;
  ctx.save();
  if (r > 0) {
    roundedRect(ctx, x, y, w, h, r);
    ctx.clip();
  }
  ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

/** El fondo de marca: verde plano y la tortuga-O blanca, sin degradados (F5.3). */
function drawBrandBlock(ctx: Ctx, turtle: HTMLImageElement | null, x: number, y: number, w: number, h: number, r: number) {
  ctx.save();
  if (r > 0) {
    roundedRect(ctx, x, y, w, h, r);
    ctx.clip();
  }
  ctx.fillStyle = ACCENT;
  ctx.fillRect(x, y, w, h);
  if (turtle) {
    const size = Math.min(w, h) * 0.5;
    ctx.drawImage(turtle, x + (w - size) / 2, y + (h - size) / 2, size, size);
  }
  ctx.restore();
}

/** "@ana te invita", con el @ en negrita y lo demás en gris. */
function drawInvite(ctx: Ctx, line: InviteLine, x: number, y: number, size: number, maxWidth: number) {
  const parts: [string, string, string][] = [
    [line.before, font(size, 400), SECONDARY],
    [line.handle, font(size, 700), INK],
    [line.after, font(size, 400), SECONDARY],
  ];
  let cursor = x;
  for (const [text, f, color] of parts) {
    if (!text) continue;
    ctx.font = f;
    ctx.fillStyle = color;
    // Los espacios de los bordes son parte de la frase ("@ana" + " te invita"):
    // el corte de línea los quitaría.
    if (text.startsWith(' ')) cursor += ctx.measureText(' ').width;
    const room = x + maxWidth - cursor;
    if (room <= 0) break;
    const shown = fitLine(ctx, text.trim(), room);
    ctx.fillText(shown, cursor, y);
    cursor += ctx.measureText(shown).width;
    if (text.endsWith(' ')) cursor += ctx.measureText(' ').width;
  }
}

/**
 * El pie, igual en todas: hairline, el lockup de OVENG y la URL **entera** —es
 * el camino de vuelta, así que no se corta: si no cabe, va en dos líneas—. En
 * la historia la URL va debajo del logo; en la cuadrada, a su derecha.
 */
function drawFooter(ctx: Ctx, logo: HTMLImageElement | null, format: CardFormat, url: string): string {
  const { width, height } = CARD_SIZES[format];
  const m = format === 'historia' ? 80 : 64;
  const shown = displayUrl(url);
  ctx.fillStyle = HAIRLINE;

  if (format === 'historia') {
    ctx.fillRect(m, height - 290, width - 2 * m, 2);
    const logoH = 96;
    if (logo) ctx.drawImage(logo, m, height - 240, (logo.naturalWidth / logo.naturalHeight) * logoH, logoH);
    ctx.font = font(30, 400);
    ctx.fillStyle = SECONDARY;
    const lines = wrapUrl(ctx, shown, width - 2 * m, 2);
    drawLines(ctx, lines, m, height - 100, 40);
    return lines.join('');
  }

  ctx.fillRect(m, height - 150, width - 2 * m, 2);
  const logoH = 64;
  const logoW = logo ? (logo.naturalWidth / logo.naturalHeight) * logoH : 0;
  if (logo) ctx.drawImage(logo, m, height - 108, logoW, logoH);
  ctx.font = font(24, 400);
  ctx.fillStyle = SECONDARY;
  const lines = wrapUrl(ctx, shown, width - 2 * m - logoW - 40, 2);
  ctx.textAlign = 'right';
  // Centradas con el logo, sean una o dos líneas.
  drawLines(ctx, lines, width - m, lines.length === 1 ? height - 66 : height - 82, 32);
  ctx.textAlign = 'left';
  return lines.join('');
}

type Images = { photo: HTMLImageElement | null; logo: HTMLImageElement | null; turtle: HTMLImageElement | null };

function drawInitiative(ctx: Ctx, data: InitiativeCard, format: CardFormat, images: Images): string[] {
  const { width } = CARD_SIZES[format];
  const said: string[] = [];
  const date = formatCardDate(new Date(data.startsAt));
  const category = environmentalCategories[data.category as EnvironmentalCategory]?.label ?? null;

  if (format === 'historia') {
    const m = 80;
    const inner = width - 2 * m;
    // Antetítulo: qué es.
    ctx.font = font(34, 700);
    ctx.fillStyle = ACCENT;
    const kicker = ['INICIATIVA', category?.toUpperCase()].filter(Boolean).join(' · ');
    ctx.fillText(kicker, m, 128);

    const photoY = 170;
    const photoH = 820;
    if (images.photo) drawCover(ctx, images.photo, m, photoY, inner, photoH, 24);
    else drawBrandBlock(ctx, images.turtle, m, photoY, inner, photoH, 24);

    let y = photoY + photoH + 100;
    ctx.font = font(80, 700);
    ctx.fillStyle = INK;
    const title = wrapLines(ctx, data.title, inner, 3);
    y = drawLines(ctx, title, m, y, 92);
    said.push(title.join(' '));

    y += 80;
    ctx.font = font(48, 600);
    ctx.fillStyle = ACCENT;
    ctx.fillText(fitLine(ctx, date, inner), m, y);
    said.push(date);

    if (data.place) {
      y += 64;
      ctx.font = font(44, 400);
      ctx.fillStyle = INK;
      const place = wrapLines(ctx, data.place, inner, title.length >= 3 ? 1 : 2);
      y = drawLines(ctx, place, m, y, 56);
      said.push(place.join(' '));
    }

    if (data.invite) {
      y += 72;
      drawInvite(ctx, data.invite, m, y, 42, inner);
      said.push(inviteText(data.invite));
    }
  } else {
    const m = 64;
    const inner = width - 2 * m;
    const photoH = 500;
    if (images.photo) drawCover(ctx, images.photo, 0, 0, width, photoH, 0);
    else drawBrandBlock(ctx, images.turtle, 0, 0, width, photoH, 0);

    let y = photoH + 84;
    ctx.font = font(60, 700);
    ctx.fillStyle = INK;
    const title = wrapLines(ctx, data.title, inner, 2);
    y = drawLines(ctx, title, m, y, 70);
    said.push(title.join(' '));

    y += 62;
    ctx.font = font(38, 600);
    ctx.fillStyle = ACCENT;
    ctx.fillText(fitLine(ctx, date, inner), m, y);
    said.push(date);

    if (data.place) {
      y += 52;
      ctx.font = font(36, 400);
      ctx.fillStyle = INK;
      const place = fitLine(ctx, data.place, inner);
      ctx.fillText(place, m, y);
      said.push(place);
    }

    if (data.invite) {
      y += 54;
      drawInvite(ctx, data.invite, m, y, 34, inner);
      said.push(inviteText(data.invite));
    }
  }
  return said;
}

function drawPost(ctx: Ctx, data: PostCard, format: CardFormat, images: Images): string[] {
  const { width } = CARD_SIZES[format];
  const said: string[] = [];
  const handle = `@${data.username}`;
  const story = format === 'historia';
  const m = story ? 80 : 64;
  const inner = width - 2 * m;

  // Cabecera: el @ de quien la escribió, como en el feed.
  ctx.font = font(story ? 44 : 36, 700);
  ctx.fillStyle = INK;
  const head = fitLine(ctx, handle, inner);
  ctx.fillText(head, m, story ? 130 : 96);
  said.push(head);

  if (images.photo) {
    const photoY = story ? 180 : 130;
    const photoH = story ? 920 : 560;
    drawCover(ctx, images.photo, m, photoY, inner, photoH, story ? 24 : 16);
    ctx.font = font(story ? 44 : 34, 400);
    ctx.fillStyle = INK;
    const text = wrapLines(ctx, data.content, inner, story ? 5 : 2);
    drawLines(ctx, text, m, photoY + photoH + (story ? 90 : 70), story ? 58 : 46);
    said.push(text.join(' '));
  } else {
    // Sin foto: el texto es el contenido, grande, con un filete verde a la
    // izquierda como única marca de color.
    const top = story ? 260 : 170;
    ctx.fillStyle = ACCENT;
    const size = story ? 64 : 50;
    const lineHeight = story ? 84 : 66;
    const maxLines = story ? 14 : 9;
    ctx.font = font(size, 600);
    const text = wrapLines(ctx, data.content, inner - 40, maxLines);
    ctx.fillRect(m, top - size, 8, (text.length - 1) * lineHeight + size + 20);
    ctx.fillStyle = INK;
    drawLines(ctx, text, m + 40, top, lineHeight);
    said.push(text.join(' '));
  }
  return said;
}

// --- Imágenes ------------------------------------------------------------------------------

function loadImage(src: string, { cors }: { cors: boolean }): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    if (cors) image.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 10_000);
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    image.src = src;
  });
}

let brandImages: Promise<Pick<Images, 'logo' | 'turtle'>> | null = null;

function loadBrand(): Promise<Pick<Images, 'logo' | 'turtle'>> {
  brandImages ??= Promise.all([
    loadImage(Asset.fromModule(require('../assets/brand/lockup-verde-lg.png')).uri, { cors: false }),
    loadImage(Asset.fromModule(require('../assets/brand/tortuga-blanca-card.png')).uri, { cors: false }),
  ]).then(([logo, turtle]) => ({ logo, turtle }));
  return brandImages;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/jpeg', 0.9);
    } catch (error) {
      // Una foto sin CORS "ensucia" el lienzo y toBlob lanza SecurityError.
      reject(error);
    }
  });
}

/**
 * Dibuja la tarjeta y la devuelve como JPEG (pesa la décima parte que un PNG
 * con foto, y WhatsApp e Instagram lo reciben igual).
 */
export async function renderCard(data: CardData, format: CardFormat): Promise<RenderedCard> {
  const photoUrl = data.kind === 'iniciativa' ? data.coverUrl : data.imageUrl;
  const [brand, photo] = await Promise.all([loadBrand(), photoUrl ? loadImage(photoUrl, { cors: true }) : null]);

  const draw = async (withPhoto: boolean): Promise<RenderedCard> => {
    const { width, height } = CARD_SIZES[format];
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, 0, width, height);

    const images: Images = { ...brand, photo: withPhoto ? photo : null };
    const said = data.kind === 'iniciativa' ? drawInitiative(ctx, data, format, images) : drawPost(ctx, data, format, images);
    const urlShown = drawFooter(ctx, brand.logo, format, data.url);

    const blob = await toBlob(canvas);
    const name = cardFileName(data, format);
    const label = format === 'historia' ? 'historia' : 'cuadrada';
    return {
      format,
      blob,
      file: new File([blob], name, { type: 'image/jpeg' }),
      width,
      height,
      description: `Tarjeta ${label} de OVENG: ${[...said, urlShown].join('. ')}`,
    };
  };

  try {
    return await draw(true);
  } catch (error) {
    // Sin poder leer la foto, la tarjeta sale con el fondo de marca.
    if (photo) return draw(false);
    throw error;
  }
}
