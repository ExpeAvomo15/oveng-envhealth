import { Platform, type TextStyle } from 'react-native';

import '@/global.css';

/**
 * Tipografía (F5.3): **la fuente del sistema**, como Instagram, que no usa
 * webfont. -apple-system en iOS y macOS, Segoe UI en Windows, Roboto en
 * Android. Se acabó Inter: ni descarga, ni salto de forma al cargar.
 *
 * Escala de Instagram: 14 base, 12 secundario, 16 títulos. Semibold (600) para
 * nombres de usuario y botones; nunca bold pesado salvo los números del perfil
 * y la cabecera de una pantalla.
 */

export type FontWeight = '400' | '500' | '600' | '700';

/** Familia del sistema. En web, la pila de `--font-display` de global.css. */
export const systemFontFamily = Platform.select({
  ios: 'System',
  web: 'var(--font-display)',
  default: 'sans-serif',
}) as string;

export const monoFontFamily = Platform.select({
  ios: 'ui-monospace',
  web: 'var(--font-mono)',
  default: 'monospace',
}) as string;

/**
 * Variantes de texto. La UI usa `<Text variant="...">` y nunca fontSize suelto,
 * para que un cambio de escala sea un cambio en un solo sitio.
 */
export const typography = {
  /** 22/28 bold — cabecera grande de pantalla (Buscar, Mensajes) y cifras del perfil. */
  display: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  /** 16/20 semibold — título de pantalla, de sección o nombre en un perfil. */
  title: { fontSize: 16, lineHeight: 20, fontWeight: '600' },
  /** 14/18 semibold — nombre de usuario, cabecera de módulo. */
  subtitle: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  /** 14/18 regular — cuerpo: texto de publicaciones, comentarios, mensajes. */
  body: { fontSize: 14, lineHeight: 18, fontWeight: '400' },
  /** 14/18 semibold — cuerpo enfatizado, botones. */
  bodyStrong: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  /** 12/16 regular — secundario: metadatos, tiempos, descripciones. */
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  /** 12/16 semibold — lo no leído en una bandeja, etiquetas fuertes. */
  captionStrong: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  /** 12/16 semibold — badges, chips, botones pequeños. */
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  /** 11/14 regular — procedencia, contadores diminutos. */
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '400' },
  /** 10/12 regular — el tiempo bajo una publicación ("HACE 2 HORAS"). */
  timestamp: { fontSize: 10, lineHeight: 12, fontWeight: '400', letterSpacing: 0.2 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

/** Peso declarado por una variante. */
export function weightOf(variant: TypographyVariant): FontWeight {
  return typography[variant].fontWeight as FontWeight;
}
