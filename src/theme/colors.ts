/**
 * Colores de OVENG EnvHealth — sistema visual de Instagram en verde (F5.3).
 *
 * Regla 1 del design system (docs/design/README.md): **la interfaz no decora**.
 * Blanco plano, sin sombras, sin degradados, sin fondos grises tras el
 * contenido. La jerarquía se hace con hairlines, espacio y tipografía; el único
 * color grande es el contenido (fotos, mapas, categorías ambientales).
 *
 * El verde OVENG ocupa el papel del azul de Instagram: enlaces, botón
 * primario, estados activos y no leídos. Y el corazón activo es el rojo de
 * Instagram tal cual.
 *
 * Contraste (WCAG AA, 4.5:1 para texto normal, 3:1 para iconos) — medido:
 * - `text` #262626 sobre blanco ............. 15.1:1 ✓
 * - `textSecondary` #737373 sobre blanco ....  4.7:1 ✓
 * - `textSecondary` sobre `surfaceMuted` ....  4.1:1 — solo texto ≥ 14 semibold
 * - `accent` sobre blanco ...................  5.1:1 ✓ enlaces y texto activo
 * - `textInverse` sobre `accent` ............  5.1:1 ✓ botón primario
 * - `accent` sobre `surfaceMuted` ...........  4.5:1 ✗ por poco: ahí el texto va en `text`
 * - `icon` #8E8E8E sobre blanco .............  3.3:1 ✓ solo iconos (3:1)
 * - `like` #ED4956 sobre blanco .............  3.7:1 ✓ es un icono
 *
 * **Por qué el gris secundario no es #8E8E8E**: daba 3,3:1 y F5.0 dejó la app
 * en AA. #737373 es el gris de texto secundario que usa Instagram hoy y pasa.
 * #8E8E8E queda para iconos y glifos decorativos, donde basta 3:1.
 *
 * Azul y amarillo de la paleta antigua siguen existiendo como **color de
 * dato** (categorías, capas del mapa, valoraciones), nunca como decoración de
 * la interfaz ni como color de texto.
 */

const palette = {
  green: '#2E7D32',
  greenLight: '#A5D6A7',
  blue: '#02B8D1',
  yellow: '#FFC107',
  white: '#FFFFFF',
} as const;

/** Neutros de Instagram. */
const neutral = {
  ink: '#262626',
  secondary: '#737373',
  icon: '#8E8E8E',
  disabled: '#C7C7C7',
  line: '#DBDBDB',
  fill: '#EFEFEF',
} as const;

export const colors = {
  // --- Superficies: todo blanco ---
  /** Fondo de pantalla. Blanco puro: nada de gris tras el contenido. */
  background: palette.white,
  /** Fondo de hoja, barra o elemento flotante. */
  surface: palette.white,
  /** Campos, buscador, botón secundario, burbuja recibida, esqueletos. */
  surfaceMuted: neutral.fill,

  // --- Texto ---
  /** Texto principal. */
  text: neutral.ink,
  /** Secundario: tiempos, contadores, metadatos. */
  textSecondary: neutral.secondary,
  /** Terciario legible (procedencia, pistas). Igual que el secundario: AA. */
  textMuted: neutral.secondary,
  /** Deshabilitado y placeholder. No es texto que haya que leer. */
  textDisabled: neutral.disabled,
  /** Texto sobre `accent` o sobre `text` (chip activo). */
  textInverse: palette.white,

  // --- Iconos ---
  /** Icono en reposo: monocromo, el color del texto. */
  iconPrimary: neutral.ink,
  /** Icono secundario: lupa del buscador, estados vacíos. Solo glifos (3:1). */
  icon: neutral.icon,

  // --- Acento: el verde OVENG en el papel del azul de Instagram ---
  /** Enlaces, botón primario, estado activo, no leídos. */
  accent: palette.green,
  /** Verde claro: relleno de avatar sin foto. */
  accentSoft: palette.greenLight,
  /** Tinte del verde para badges que llevan texto `accent`. */
  accentTint: '#2E7D3214',

  /** Corazón activo. El rojo de Instagram: solo icono, nunca texto. */
  like: '#ED4956',

  // --- Colores de dato (categorías, capas, valoraciones) ---
  /** Azul de dato. Lleva texto `text` encima, nunca `textInverse`. */
  info: palette.blue,
  infoTint: '#02B8D11F',
  /** Amarillo de dato: estrellas de valoración. Lleva texto `text` encima. */
  warning: palette.yellow,
  warningTint: '#FFC1071A',
  /** Ámbar oscuro para **texto** de aviso: 4.9:1 sobre blanco. */
  warningText: '#A16207',

  /** Rojo de error: 5.6:1 sobre blanco. Solo para lo que ya está mal. */
  danger: '#C62828',

  // --- Estructura ---
  /** Hairline de 1 px. La única línea del sistema. */
  border: neutral.line,
} as const;

export type ColorToken = keyof typeof colors;
