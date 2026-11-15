import { useRef, type ChangeEvent, type KeyboardEvent } from 'react';
import { View } from 'react-native';

import type { PickedImage } from '@/lib/images';

import type { ImagePickTargetProps } from './image-pick-target';

const UNREADABLE = 'Este navegador no puede leer esa foto. Prueba con una JPG o PNG.';

/** Mide la foto elegida. Un formato que el navegador no sabe leer (HEIC en Chrome) falla aquí, al elegirla. */
function readPicked(file: File): Promise<PickedImage> {
  const uri = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        resolve({ uri, width: image.naturalWidth, height: image.naturalHeight });
      } else {
        URL.revokeObjectURL(uri);
        reject(new Error(UNREADABLE));
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(uri);
      reject(new Error(UNREADABLE));
    };
    image.src = uri;
  });
}

/**
 * Web: un `<label>` que envuelve lo que se ve y un `<input type="file">`
 * escondido (F5.6). Tocar el label abre la galería por el comportamiento
 * nativo del navegador —la acción es del dedo, no un clic por código—, que es
 * lo único que funciona igual en Safari de iPhone, Chrome de Android y los
 * navegadores integrados de WhatsApp e Instagram.
 *
 * El input no va con `display: none` (Safari no lo abre así): se esconde
 * fuera de la vista. Con teclado, Intro o Espacio lo abren.
 */
export function ImagePickTarget({ onPick, onError, accessibilityLabel, disabled, style, children }: ImagePickTargetProps) {
  const input = useRef<HTMLInputElement>(null);

  function change(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    // Vaciarlo deja volver a elegir la misma foto (si no, no hay `change`).
    event.currentTarget.value = '';
    if (!file) return;
    readPicked(file).then(onPick, (cause: unknown) =>
      onError(cause instanceof Error ? cause.message : UNREADABLE),
    );
  }

  function key(event: KeyboardEvent<HTMLLabelElement>) {
    if (disabled || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    input.current?.click();
  }

  return (
    <label
      role="button"
      aria-label={accessibilityLabel}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={key}
      style={{ display: 'block', cursor: disabled ? 'default' : 'pointer', WebkitTapHighlightColor: 'transparent' }}>
      <View style={style}>
        {children}
      </View>
      <input
        ref={input}
        type="file"
        accept="image/*"
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        onChange={change}
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', clipPath: 'inset(50%)', pointerEvents: 'none' }}
      />
    </label>
  );
}
