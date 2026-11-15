import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { pickImage, type PickedImage } from '@/lib/images';

export type ImagePickTargetProps = {
  /** La imagen elegida. No se llama si se cancela. */
  onPick: (image: PickedImage) => void;
  onError: (message: string) => void;
  /** Nombre accesible: es un botón. */
  accessibilityLabel: string;
  disabled?: boolean;
  /** Recorte cuadrado en la galería nativa (avatares). En web se recorta al subir. */
  square?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Lo que se toca para elegir una foto de la galería (F5.6).
 *
 * En nativo, la galería del sistema. En web (`image-pick-target.web.tsx`), un
 * `<label>` con un `<input type="file">` dentro: es **el dedo** quien abre la
 * galería, sin un clic simulado por código, que Safari de iPhone y los
 * navegadores de WhatsApp o Instagram bloquean en silencio.
 */
export function ImagePickTarget({ onPick, onError, accessibilityLabel, disabled, square, style, children }: ImagePickTargetProps) {
  async function press() {
    try {
      const picked = await pickImage({ square });
      if (picked) onPick(picked);
    } catch (cause) {
      onError(cause instanceof Error ? cause.message : 'No se ha podido abrir la galería.');
    }
  }

  return (
    <Pressable
      onPress={() => void press()}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}>
      {children}
    </Pressable>
  );
}
