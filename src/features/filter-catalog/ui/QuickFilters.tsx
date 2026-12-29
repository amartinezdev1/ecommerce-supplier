'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { priceKind, type Product } from '@/entities/product';
import { money, unitsText } from '@/shared/lib/format';
import { activeCount, applyFilters, emptyFilters, type Filters } from '../model/filters';
import { sortLabels, type SortKey } from '../model/sort';
import { priceOptions, quick } from './FilterSidebar';
import { PriceRange } from './PriceRange';

type Props = { base: Product[]; filters: Filters; onChange: (f: Filters) => void; sort: SortKey; onSort: (s: SortKey) => void; cart: Record<string, number>; results: number };

/** "Filtrar" (panel pequeño; en celular sube desde abajo) y "Ordenar", para el catálogo de la portada. */
export function QuickFilters({ base, filters: f, onChange, sort, onSort, cart, results }: Props) {
  const { branchId } = useCatalog();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const n = activeCount(f);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); toggle.current?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const inStock = f.stockKinds.includes('existencia');
  const count = (kind: Filters['priceKinds'][number]) => applyFilters(base, f, branchId, cart, 'priceKinds').filter(p => priceKind(p, branchId) === kind).length;

  return (
    <div className="r7-tools">
      <div ref={root} className="r7-filter">
        <button ref={toggle} type="button" className="r7-pill r7-tool" aria-expanded={open} aria-controls="r7-filter-panel" onClick={() => setOpen(o => !o)}>
          <SlidersHorizontal size={17} aria-hidden />Filtrar{n > 0 && <span className="r7-tool-count" aria-label={`${n} activos`}>{n}</span>}
        </button>
        {open && <>
          <div className="r7-filter-shade" aria-hidden onClick={() => setOpen(false)} />
          <div id="r7-filter-panel" className="r7-filter-panel rpm-shop-side" role="group" aria-label="Filtros del catálogo">
            <div className="rpm-shop-side-head"><h3>Filtrar</h3><button type="button" disabled={!n} onClick={() => onChange(emptyFilters)}>Limpiar todo</button></div>
            <fieldset>
              <legend>¿Cuántas vas a llevar?</legend>
              <div className="rpm-shop-qty">
                {quick.map(q => <button key={q} type="button" className={f.need === q ? 'is-on' : ''} aria-pressed={f.need === q} aria-label={unitsText(q)} onClick={() => onChange({ ...f, need: f.need === q ? 0 : q })}>{q}</button>)}
              </div>
            </fieldset>
            <fieldset>
              <legend>Tipo de precio</legend>
              {priceOptions.map(([v, l]) => (
                <label key={v} className="rpm-shop-check">
                  <input type="checkbox" checked={f.priceKinds.includes(v)} onChange={() => onChange({ ...f, priceKinds: f.priceKinds.includes(v) ? f.priceKinds.filter(x => x !== v) : [...f.priceKinds, v] })} />
                  <span>{l}</span><em>{count(v)}</em>
                </label>
              ))}
            </fieldset>
            <PriceRange base={base} filters={f} onChange={onChange} />
            <fieldset>
              <legend>Disponibilidad</legend>
              <label className="rpm-shop-check"><input type="checkbox" checked={inStock} onChange={() => onChange({ ...f, stockKinds: inStock ? [] : ['existencia'] })} /><span>Solo con existencias</span></label>
            </fieldset>
            <button type="button" className="r7-filter-done" onClick={() => { setOpen(false); toggle.current?.focus(); }}>Ver resultados ({results})</button>
          </div>
        </>}
      </div>
      <SortSelect value={sort} onChange={onSort} />
    </div>
  );
}

/** "Ordenar", para la portada y el catálogo. */
export function SortSelect({ value, onChange }: { value: SortKey; onChange: (s: SortKey) => void }) {
  return (
    <label className="r7-pill r7-tool r7-sort">
      <span>Ordenar:</span>
      <select value={value} onChange={e => onChange(e.target.value as SortKey)}>
        {(Object.entries(sortLabels) as [SortKey, string][]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden />
    </label>
  );
}

/** Filtros activos, cada uno con su botón para quitarlo. */
export function FilterChips({ filters: f, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  const chips: [string, Filters][] = [];
  if (f.need) chips.push([`Llevo ${unitsText(f.need)}`, { ...f, need: 0 }]);
  for (const [v, l] of priceOptions) if (f.priceKinds.includes(v)) chips.push([l, { ...f, priceKinds: f.priceKinds.filter(x => x !== v) }]);
  if (f.minPrice !== null || f.maxPrice !== null) {
    const label = f.minPrice === null ? `Hasta ${money(f.maxPrice!)}` : f.maxPrice === null ? `Desde ${money(f.minPrice)}` : `${money(f.minPrice)} a ${money(f.maxPrice)}`;
    chips.push([label, { ...f, minPrice: null, maxPrice: null }]);
  }
  if (f.stockKinds.length) chips.push(['Con existencias', { ...f, stockKinds: [] }]);
  if (!chips.length) return null;
  return (
    <div className="r7-chips" role="group" aria-label="Filtros activos">
      {chips.map(([label, next]) => <button key={label} type="button" aria-label={`Quitar filtro: ${label}`} onClick={() => onChange(next)}>{label}<X size={14} aria-hidden /></button>)}
      {chips.length > 1 && <button type="button" className="is-clear" onClick={() => onChange(emptyFilters)}>Limpiar todo</button>}
    </div>
  );
}
