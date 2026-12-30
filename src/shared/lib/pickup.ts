import { addDays, todayInPanama } from '../../../lib/pickup.mjs';
export { pickupDays, todayInPanama, addDays, isClosed } from '../../../lib/pickup.mjs';

const format = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-PA', { ...options, timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
/** "lunes 4 de enero" */
export const longDay = (date: string) => format(date, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
/** "Hoy", "Mañana" o "vie 2 ene". */
export const shortDay = (date: string | null | undefined, today = todayInPanama()) => (!date ? 'Sin fecha' : date === today ? 'Hoy' : date === addDays(today, 1) ? 'Mañana' : format(date, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, ''));
/** "Hoy, 9:05 a. m." o "28 dic, 3:20 p. m.", en hora de Panamá. */
export function dateTime(iso: string) {
  const at = new Date(iso), day = todayInPanama(at.getTime()), today = todayInPanama();
  const time = new Intl.DateTimeFormat('es-PA', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Panama' }).format(at);
  return `${day === today ? 'Hoy' : day === addDays(today, -1) ? 'Ayer' : format(day, { day: 'numeric', month: 'short', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) }).replace(/[.,]/g, '')}, ${time}`;
}
/** Partes para un calendario corto: "lun" y "4". */
export const dayParts = (date: string) => ({ week: format(date, { weekday: 'short' }).replace('.', ''), day: String(Number(date.slice(8))) });
