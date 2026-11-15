/**
 * Fechas de las iniciativas (F5.2), en la hora local de quien mira.
 *
 * El formulario trabaja con dos textos —día `AAAA-MM-DD` y hora `HH:MM`, que es
 * lo que dan los selectores nativos del navegador— y la base con un instante
 * (`timestamptz`). Aquí se convierten, sin librerías.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** `Date` → "2026-11-15" (local). */
export function toDayInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `Date` → "10:30" (local). */
export function toTimeInput(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** "2026-11-15" + "10:30" → `Date` local, o `null` si falta o no es válido. */
export function fromInputs(day: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const date = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Sábado, 15 de noviembre, 10:30". */
export function formatEventDate(date: Date): string {
  const day = date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  // "Sábado 15 de noviembre": solo la primera, como se escribe en español.
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${toTimeInput(date)}`;
}

/**
 * La cuenta atrás en llano: "hoy, dentro de 2 horas", "mañana", "en 3 días",
 * "en 2 semanas"; `null` si ya pasó.
 */
export function countdown(date: Date, now = new Date()): string | null {
  const ms = date.getTime() - now.getTime();
  if (ms <= 0) return null;
  const hours = ms / 3_600_000;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.floor((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - startOfToday.getTime()) / 86_400_000);
  if (days === 0) {
    if (hours < 1) return 'en menos de una hora';
    const h = Math.round(hours);
    return `hoy, dentro de ${h} ${h === 1 ? 'hora' : 'horas'}`;
  }
  if (days === 1) return 'mañana';
  if (days < 14) return `en ${days} días`;
  const weeks = Math.round(days / 7);
  if (days < 60) return `en ${weeks} semanas`;
  const months = Math.round(days / 30);
  return `en ${months} meses`;
}

/**
 * La fecha corta de una tarjeta para compartir (F5.5): "Sáb 22 nov · 10:00".
 * Sin puntos de abreviatura, que en una imagen sobran.
 */
export function formatCardDate(date: Date): string {
  const weekday = date.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '');
  const month = date.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${date.getDate()} ${month} · ${toTimeInput(date)}`;
}
