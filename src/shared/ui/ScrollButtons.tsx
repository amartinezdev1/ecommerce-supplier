'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Flechas para desplazar una fila horizontal (por id). */
export function ScrollButtons({ target, label }: { target: string; label: string }) {
  const go = (dir: number) => {
    const el = document.getElementById(target);
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };
  return (
    <div className="r7-row-arrows">
      <button aria-label={`${label} anteriores`} onClick={() => go(-1)}><ChevronLeft size={16} aria-hidden /></button>
      <button aria-label={`Siguientes ${label}`} onClick={() => go(1)}><ChevronRight size={16} aria-hidden /></button>
    </div>
  );
}
