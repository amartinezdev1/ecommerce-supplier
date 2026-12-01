'use client';
import { Check } from 'lucide-react';
import { baseCents, tiersOf, type Product } from '@/entities/product';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { cardQty, clampQty } from '../model/cardQty';

/** Escalera de precios por cantidad: la fila que aplica se marca y tocar una fila pone esa cantidad. */
export function QuantityLadder({ product, branchId, q, left, min = 1 }: { product: Product; branchId: string; q: number; left: number | null; min?: number }) {
  const rows = [{ min: 1, priceCents: baseCents(product, branchId) }, ...tiersOf(product, branchId)];
  let on = 0;
  rows.forEach((r, i) => { if (q >= r.min) on = i; });
  return (
    <div className="r7-ladder" role="group" aria-label="Precio por cantidad">
      {rows.map((r, i) => (
        <button key={r.min} className={`r7-step${i === on ? ' is-on' : ''}`} aria-pressed={i === on} onClick={() => cardQty.set(product.id, clampQty(r.min, left, min))}>
          <span>{unitsText(r.min)}<Check size={16} aria-hidden /></span>
          <b>{moneyCents(r.priceCents)} <small>c/u</small></b>
        </button>
      ))}
    </div>
  );
}
