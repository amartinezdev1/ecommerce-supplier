'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { useCatalog } from '@/entities/catalog';
import { priceKind, stockKind, tiersOf, unitPrice, type Product } from '@/entities/product';
import { money } from '@/shared/lib/format';
import { applyFilters, emptyFilters, type FilterGroup, type Filters } from '../model/filters';

type Props = { base: Product[]; filters: Filters; onChange: (f: Filters) => void; cart: Record<string, number>; open: boolean; id?: string; children?: ReactNode };

const quick = [1, 6, 12, 24];
const tierOptions: [number, string][] = [[0, 'Cualquier cantidad'], [3, '3 u. o más'], [6, '6 u. o más'], [12, '12 u. o más'], [24, '24 u. o más']];
const priceOptions: [Filters['priceKinds'][number], string][] = [['mayorista', 'Precio mayorista'], ['emprendedor', 'Precio emprendedor'], ['unidad', 'Solo por unidad']];
const stockOptions: [Filters['stockKinds'][number], string][] = [['existencia', 'Con existencia'], ['confirmar', 'Por confirmar'], ['agotado', 'Agotado']];

/** Barra lateral de filtros de la tienda. */
export function FilterSidebar({ base, filters: f, onChange, cart, open, id = 'rpm-shop-filters', children }: Props) {
  const { branchId } = useCatalog();
  const count = (group: FilterGroup, test: (p: Product) => boolean) => applyFilters(base, f, branchId, cart, group).filter(test).length;
  const toggle = <K extends 'priceKinds' | 'stockKinds'>(key: K, value: Filters[K][number]) => {
    const now = f[key] as string[];
    onChange({ ...f, [key]: now.includes(value) ? now.filter(x => x !== value) : [...now, value] });
  };

  const prices = base.map(p => unitPrice(p, branchId));
  const lo = prices.length ? Math.floor(Math.min(...prices)) : 0, hi = prices.length ? Math.ceil(Math.max(...prices)) : 0;
  const [range, setRange] = useState<[number, number]>([f.minPrice ?? lo, f.maxPrice ?? hi]);
  useEffect(() => setRange([f.minPrice ?? lo, f.maxPrice ?? hi]), [f.minPrice, f.maxPrice, lo, hi]);
  const commitRange = () => {
    const [a, b] = [Math.min(...range), Math.max(...range)];
    onChange({ ...f, minPrice: a <= lo ? null : a, maxPrice: b >= hi ? null : b });
  };
  const pct = (v: number) => `${((v - lo) / (hi - lo || 1)) * 100}%`;
  const [otherQty, setOtherQty] = useState(f.need && !quick.includes(f.need) ? String(f.need) : '');
  useEffect(() => { if (!f.need || quick.includes(f.need)) setOtherQty(''); }, [f.need]);

  return (
    <aside className={`rpm-shop-side${open ? ' is-open' : ''}`} id={id} aria-label="Filtros">
      <div className="rpm-shop-side-head"><h2>Filtros</h2><button onClick={() => onChange(emptyFilters)}>Limpiar todo</button></div>
      <fieldset>
        <legend>¿Cuántas unidades necesitas?</legend>
        <div className="rpm-shop-qty">
          {quick.map(n => <button key={n} className={f.need === n ? 'is-on' : ''} aria-pressed={f.need === n} onClick={() => onChange({ ...f, need: f.need === n ? 0 : n })}>{n}</button>)}
        </div>
        <input className="rpm-shop-qty-other" type="number" inputMode="numeric" min={1} max={999999} placeholder="Otra cantidad…" aria-label="Otra cantidad de unidades"
          value={otherQty} onChange={e => setOtherQty(e.target.value)}
          onBlur={() => onChange({ ...f, need: Math.max(0, Math.min(999999, Math.floor(Number(otherQty)) || 0)) })}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
      </fieldset>
      <fieldset>
        <legend>Precio mayorista para</legend>
        {tierOptions.map(([v, l]) => (
          <label key={v} className="rpm-shop-check is-radio">
            <input type="radio" name={`${id}-tier`} checked={f.tierMin === v} onChange={() => onChange({ ...f, tierMin: v })} />
            <span>{l}</span><em>{count('tier', p => !v || (tiersOf(p, branchId).at(-1)?.min ?? 0) >= v)}</em>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Tipo de precio</legend>
        {priceOptions.map(([v, l]) => (
          <label key={v} className="rpm-shop-check"><input type="checkbox" checked={f.priceKinds.includes(v)} onChange={() => toggle('priceKinds', v)} /><span>{l}</span><em>{count('priceKinds', p => priceKind(p, branchId) === v)}</em></label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Disponibilidad</legend>
        {stockOptions.map(([v, l]) => (
          <label key={v} className="rpm-shop-check"><input type="checkbox" checked={f.stockKinds.includes(v)} onChange={() => toggle('stockKinds', v)} /><span>{l}</span><em>{count('stockKinds', p => stockKind(p, branchId) === v)}</em></label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Precio por unidad</legend>
        {hi > lo ? (
          <>
            <div className="rpm-shop-range" style={{ ['--a' as string]: pct(Math.min(...range)), ['--b' as string]: pct(Math.max(...range)) }}>
              <input type="range" min={lo} max={hi} step={1} value={range[0]} aria-label="Precio mínimo" onChange={e => setRange([Number(e.target.value), range[1]])} onPointerUp={commitRange} onKeyUp={commitRange} />
              <input type="range" min={lo} max={hi} step={1} value={range[1]} aria-label="Precio máximo" onChange={e => setRange([range[0], Number(e.target.value)])} onPointerUp={commitRange} onKeyUp={commitRange} />
            </div>
            <p className="rpm-shop-range-labels"><span>{money(Math.min(...range))}</span><span>{money(Math.max(...range))}</span></p>
          </>
        ) : <p className="rpm-shop-muted">Un solo precio en esta selección.</p>}
      </fieldset>
      {children}
    </aside>
  );
}
