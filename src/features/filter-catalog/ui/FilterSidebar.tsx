'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { useCatalog } from '@/entities/catalog';
import { priceKind, stockKind, type Product } from '@/entities/product';
import { applyFilters, emptyFilters, type FilterGroup, type Filters } from '../model/filters';
import { PriceRange } from './PriceRange';

type Props = { base: Product[]; filters: Filters; onChange: (f: Filters) => void; cart: Record<string, number>; open: boolean; id?: string; children?: ReactNode };

export const quick = [1, 6, 12, 24];
export const priceOptions: [Filters['priceKinds'][number], string][] = [['mayorista', 'Precio mayorista'], ['emprendedor', 'Precio emprendedor'], ['unidad', 'Solo por unidad']];

/** Barra lateral de filtros de la tienda. */
export function FilterSidebar({ base, filters: f, onChange, cart, open, id = 'rpm-shop-filters', children }: Props) {
  const { branchId } = useCatalog();
  const count = (group: FilterGroup, test: (p: Product) => boolean) => applyFilters(base, f, branchId, cart, group).filter(test).length;
  const toggle = <K extends 'priceKinds' | 'stockKinds'>(key: K, value: Filters[K][number]) => {
    const now = f[key] as string[];
    onChange({ ...f, [key]: now.includes(value) ? now.filter(x => x !== value) : [...now, value] });
  };

  const [otherQty, setOtherQty] = useState(f.need && !quick.includes(f.need) ? String(f.need) : '');
  useEffect(() => { if (!f.need || quick.includes(f.need)) setOtherQty(''); }, [f.need]);

  return (
    <aside className={`rpm-shop-side${open ? ' is-open' : ''}`} id={id} aria-label="Filtros">
      <div className="rpm-shop-side-head"><h2>Filtros</h2><button onClick={() => onChange(emptyFilters)}>Limpiar todo</button></div>
      <fieldset>
        <legend>¿Cuántas vas a llevar?</legend>
        <div className="rpm-shop-qty">
          {quick.map(n => <button key={n} className={f.need === n ? 'is-on' : ''} aria-pressed={f.need === n} onClick={() => onChange({ ...f, need: f.need === n ? 0 : n })}>{n}</button>)}
        </div>
        <input className="rpm-shop-qty-other" type="number" inputMode="numeric" min={1} max={999999} placeholder="Otra cantidad…" aria-label="Otra cantidad de unidades"
          value={otherQty} onChange={e => setOtherQty(e.target.value)}
          onBlur={() => onChange({ ...f, need: Math.max(0, Math.min(999999, Math.floor(Number(otherQty)) || 0)) })}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
      </fieldset>
      <fieldset>
        <legend>Tipo de precio</legend>
        {priceOptions.map(([v, l]) => (
          <label key={v} className="rpm-shop-check"><input type="checkbox" checked={f.priceKinds.includes(v)} onChange={() => toggle('priceKinds', v)} /><span>{l}</span><em>{count('priceKinds', p => priceKind(p, branchId) === v)}</em></label>
        ))}
      </fieldset>
      <PriceRange base={base} filters={f} onChange={onChange} fields />
      <fieldset>
        <legend>Disponibilidad</legend>
        <label className="rpm-shop-check"><input type="checkbox" checked={f.stockKinds.includes('existencia')} onChange={() => toggle('stockKinds', 'existencia')} /><span>Solo con existencias</span><em>{count('stockKinds', p => stockKind(p, branchId) === 'existencia')}</em></label>
      </fieldset>
      {children}
    </aside>
  );
}
