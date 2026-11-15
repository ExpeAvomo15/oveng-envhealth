import { Platform, type ViewStyle } from 'react-native';

/**
 * Sombras (F5.3): **ninguna**, salvo en lo que flota sobre otra cosa —la
 * tarjeta y los controles del mapa, un toast, una hoja o un menú—. Ahí, una
 * sombra difusa mínima que separa del fondo sin decorar. Una card del feed o
 * de una ficha no flota: se separa con una hairline.
 */
export const shadows = {
  /** Overlay: tarjeta sobre el mapa, toast, hoja, menú. */
  floating: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#000000',
      shadowOpacity: 0.08,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
    },
    android: { elevation: 3 },
    web: { boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)' },
    default: {},
  }) as ViewStyle,
} as const;

export type ShadowToken = keyof typeof shadows;
