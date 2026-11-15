import { Platform, Share } from 'react-native';

/**
 * Compartir un enlace fuera de OVENG (F4.7).
 *
 * En el móvil, la hoja nativa del sistema: en web es la Web Share API
 * (`navigator.share`), que abre WhatsApp, Telegram, el correo…; en iOS y
 * Android, `Share` de React Native. En un escritorio sin Web Share no hay hoja
 * que abrir, y se copia el enlace.
 */

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

type WebNavigator = Navigator & {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
};

/** ¿Hay hoja nativa de compartir? En web, solo si el navegador tiene Web Share. */
export function canShareNatively(): boolean {
  if (Platform.OS !== 'web') return true;
  return typeof navigator !== 'undefined' && typeof (navigator as WebNavigator).share === 'function';
}

export async function copyLink(url: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}

export async function shareLink({ url, title, text }: { url: string; title: string; text?: string }): Promise<ShareOutcome> {
  if (Platform.OS !== 'web') {
    try {
      const result = await Share.share({ title, message: text ? `${text}\n\n${url}` : url, url });
      return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
    } catch {
      return 'failed';
    }
  }

  if (canShareNatively()) {
    try {
      await (navigator as WebNavigator).share!({ title, text, url });
      return 'shared';
    } catch (error) {
      // Cerrar la hoja sin elegir no es un fallo.
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
      // Cualquier otro rechazo (permisos, contexto inseguro): se copia.
    }
  }
  return (await copyLink(url)) ? 'copied' : 'failed';
}

/** El texto que acompaña al enlace: el inicio de la publicación. */
export function shareSnippet(content: string, max = 120): string {
  const flat = content.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

// --- Tarjetas con marca (F5.5) -------------------------------------------------------------

export type CardShareOutcome = 'shared' | 'cancelled' | 'downloaded-copied' | 'downloaded' | 'failed';

/**
 * ¿El navegador comparte **archivos**? Es lo que hace que WhatsApp o Instagram
 * reciban la tarjeta como imagen. Un móvil sí; un escritorio, casi nunca.
 */
export function canShareFiles(file: File): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  const nav = navigator as WebNavigator;
  if (typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return false;
  try {
    return nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/** Descarga un archivo desde el navegador, con un enlace temporal. */
export function downloadFile(file: File): boolean {
  try {
    const href = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = file.name;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30_000);
    return true;
  } catch {
    return false;
  }
}

/**
 * Comparte la tarjeta **con** el enlace. Con soporte de archivos, la hoja del
 * sistema recibe la imagen y, en el texto, la URL —el campo `url` suelto lo
 * descartan varias apps cuando va con un archivo—. Sin él (escritorio), se
 * descarga la imagen y se copia el enlace.
 *
 * Hay que llamarla **dentro del gesto** de quien toca: Safari solo abre la hoja
 * así, y por eso la tarjeta se dibuja antes, al abrir la vista previa.
 */
export async function shareCard({
  file,
  url,
  title,
  text,
}: {
  file: File;
  url: string;
  title: string;
  text: string;
}): Promise<CardShareOutcome> {
  if (canShareFiles(file)) {
    try {
      await (navigator as WebNavigator).share!({ files: [file], title, text: `${text}\n${url}` });
      return 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
      // Otro rechazo (permisos, gesto caducado): se descarga y se copia.
    }
  }
  // Primero copiar, mientras dura el gesto; luego descargar.
  const copied = await copyLink(url);
  if (!downloadFile(file)) return 'failed';
  return copied ? 'downloaded-copied' : 'downloaded';
}
