/** Tiempo transcurrido, corto: "25 min", "3 h", "2 días". */
export function waiting(since: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60000)), hours = Math.floor(minutes / 60), days = Math.floor(hours / 24);
  return minutes < 60 ? `${Math.max(1, minutes)} min` : hours < 24 ? `${hours} h` : days === 1 ? '1 día' : `${days} días`;
}
export const isLate = (since: string, now = Date.now()) => now - Date.parse(since) >= 86400000;
