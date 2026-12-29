'use client';
import { useEffect, useState } from 'react';
import { useCatalog } from '@/entities/catalog';
import { unitPrice, type Product } from '@/entities/product';
import { money } from '@/shared/lib/format';
import type { Filters } from '../model/filters';

type Props = { base: Product[]; filters: Filters; onChange: (f: Filters) => void; /** Agrega campos para escribir el mínimo y el máximo. */ fields?: boolean };

/** Precio por unidad: mínimo y máximo entre los productos de `base`. */
export function PriceRange({ base, filters: f, onChange, fields = false }: Props) {
  const { branchId } = useCatalog();
  const prices = base.map(p => unitPrice(p, branchId));
  const lo = prices.length ? Math.floor(Math.min(...prices)) : 0, hi = prices.length ? Math.ceil(Math.max(...prices)) : 0;
  const clamp = (v: number) => Math.max(lo, Math.min(hi, v));
  const from = clamp(f.minPrice ?? lo), to = clamp(f.maxPrice ?? hi);
  const [range, setRange] = useState<[number, number]>([from, to]);
  useEffect(() => setRange([from, to]), [from, to]);
  const commit = (x: number, y: number) => {
    const a = clamp(Math.min(x, y)), b = clamp(Math.max(x, y));
    setRange([a, b]);
    onChange({ ...f, minPrice: a <= lo ? null : a, maxPrice: b >= hi ? null : b });
  };
  const commitRange = () => commit(range[0], range[1]);
  const pct = (v: number) => `${((v - lo) / (hi - lo || 1)) * 100}%`;
  return (
    <fieldset>
      <legend>Precio por unidad</legend>
      {hi > lo ? (
        <>
          <div className="rpm-shop-range" style={{ ['--a' as string]: pct(Math.min(...range)), ['--b' as string]: pct(Math.max(...range)) }}>
            <input type="range" min={lo} max={hi} step={1} value={range[0]} aria-label="Precio mínimo" onChange={e => setRange([Number(e.target.value), range[1]])} onPointerUp={commitRange} onKeyUp={commitRange} />
            <input type="range" min={lo} max={hi} step={1} value={range[1]} aria-label="Precio máximo" onChange={e => setRange([range[0], Number(e.target.value)])} onPointerUp={commitRange} onKeyUp={commitRange} />
          </div>
          {fields ? (
            <div className="rpm-shop-price-fields">
              <PriceField label="Mínimo" value={Math.min(...range)} onCommit={v => commit(v, Math.max(...range))} />
              <PriceField label="Máximo" value={Math.max(...range)} onCommit={v => commit(Math.min(...range), v)} />
            </div>
          ) : <p className="rpm-shop-range-labels"><span>{money(Math.min(...range))}</span><span>{money(Math.max(...range))}</span></p>}
        </>
      ) : <p className="rpm-shop-muted">Un solo precio en esta selección.</p>}
    </fieldset>
  );
}

/** Precio en dólares enteros; se aplica al salir del campo o con Enter. */
function PriceField({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const v = Math.floor(Number(draft));
    if (!draft.trim() || !Number.isFinite(v) || v < 0) setDraft(String(value));
    else if (v !== value) { setDraft(String(value)); onCommit(v); }
  };
  return <label>{label}<span>$<input type="number" inputMode="numeric" min={0} value={draft} onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></span></label>;
}
