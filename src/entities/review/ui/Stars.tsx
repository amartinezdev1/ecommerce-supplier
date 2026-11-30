import { Star } from 'lucide-react';

/** Calificación de 1 a 5 estrellas (solo lectura). */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const label = `${value.toLocaleString('es-PA', { maximumFractionDigits: 1 })} de 5 estrellas`;
  return (
    <span className="rpm-stars" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map(n => <Star key={n} size={size} aria-hidden fill={n <= Math.round(value) ? 'currentColor' : 'none'} />)}
    </span>
  );
}
