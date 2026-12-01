'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import type { Product } from '@/entities/product';
import { addToQuote } from '../model/addToQuote';
import { cardQty, clampQty } from '../model/cardQty';

/** Cantidad (− / campo / +) y botón "Agregar" de la tarjeta de producto. */
export function BuyBox({ product, branchId, q, left, min = 1, name, addLabel = 'Agregar' }: { product: Product; branchId: string; q: number; left: number | null; min?: number; name: string; addLabel?: string }) {
  // Sin existencias suficientes para la compra mínima también se cierra.
  const closed = left === 0 || (left !== null && left < min);
  const [draft, setDraft] = useState(String(q));
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => setDraft(String(q)), [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const commit = (value: number) => { const next = clampQty(value, left, min); cardQty.set(product.id, next); setDraft(String(next)); return next; };
  const add = () => {
    const qty = commit(Number(draft));
    if (!addToQuote(product, branchId, qty)) return;
    cardQty.reset(product.id);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1400);
  };

  return (
    <div className="r7-card-buy">
      <div className="r7-qty">
        <button aria-label="Quitar una unidad" disabled={closed || q <= min} onClick={() => commit(Number(draft) - 1)}><Minus size={16} aria-hidden /></button>
        <input
          data-card-qty={product.id} type="number" inputMode="numeric" min={min} max={left !== null ? Math.max(min, left) : undefined}
          value={closed ? 0 : draft} aria-label={`Cantidad de ${name}`} disabled={closed}
          onChange={e => setDraft(e.target.value)}
          onBlur={() => commit(Number(draft))}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(Number(draft)); } }}
        />
        <button aria-label="Agregar una unidad" disabled={closed || (left !== null && q >= left)} onClick={() => commit(Number(draft) + 1)}><Plus size={16} aria-hidden /></button>
      </div>
      <button className={`r7-card-add${added ? ' is-added' : ''}`} disabled={closed} onClick={add}>
        {closed ? 'Sin disponibilidad' : added ? <><Check size={16} aria-hidden /> Agregado</> : addLabel}
      </button>
    </div>
  );
}
