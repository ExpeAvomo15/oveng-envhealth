/**
 * Radios (F5.3, sistema de Instagram). Lo que va a sangre —publicaciones del
 * feed, filas de lista, módulos— no lleva radio. 8 px es el radio de lo
 * pequeño y de lo que flota: botones, campos, miniaturas, tarjetas sobre el
 * mapa. Las hojas inferiores, 12 arriba.
 */
export const radius = {
  /** 4 — miniaturas diminutas. */
  xs: 4,
  /** 8 — botones, campos, chips cuadrados, badges. */
  sm: 8,
  /** 8 — alias de `sm`: lo que antes era botón o input de 12. */
  md: 8,
  /** 8 — elementos flotantes (tarjeta del mapa, toast). Antes 16. */
  lg: 8,
  /** 12 — hojas inferiores y modales. */
  xl: 12,
  /** Circular: avatares, buscador en píldora, chips. */
  full: 9999,
} as const;

export type RadiusToken = keyof typeof radius;
