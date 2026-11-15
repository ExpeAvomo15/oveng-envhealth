import { systemFontFamily, type FontWeight } from '@/theme';

/**
 * Familia de texto. Desde F5.3 es siempre la del sistema, como Instagram: no
 * hay webfont que cargar, así que no hay espera ni salto de forma. Se conserva
 * el hook para que los campos de texto nativos (`TextInput`) sigan pidiendo la
 * familia en un solo sitio; el peso lo da `fontWeight`.
 */
export function useFontFamily(): (weight: FontWeight) => string {
  return () => systemFontFamily;
}
