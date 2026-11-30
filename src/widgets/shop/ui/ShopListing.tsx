'use client';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { SlidersHorizontal } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { useCart } from '@/entities/cart';
import { allCategories, categoryHref } from '@/entities/category';
import { unitAt, type Product } from '@/entities/product';
import { cardQty } from '@/features/add-to-quote';
import { useChangeBranch } from '@/features/change-branch';
import { FilterSidebar, activeCount, applyFilters, emptyFilters, type Filters } from '@/features/filter-catalog';
import { routes } from '@/shared/config/routes';
import { ShopStrip } from './ShopStrip';

const PAGE = 30;

/** Botones de categoría con cantidad, filtros laterales, productos (4 por fila) y beneficios. */
export function ShopListing({ base, category, allActive, renderCard }: { base: Product[]; category: string | null; allActive: boolean; renderCard: (p: Product) => ReactNode }) {
  const { products, branchId, config, branchIndex } = useCatalog();
  const cart = useCart();
  const changeBranch = useChangeBranch();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);

  const inCats = useMemo(() => applyFilters(base, filters, branchId, cart), [base, filters, branchId, cart]);
  const list = useMemo(() => {
    const l = category ? inCats.filter(p => p.cat === category) : [...inCats];
    if (filters.need) l.sort((a, b) => unitAt(a, branchId, filters.need) - unitAt(b, branchId, filters.need));
    return l;
  }, [inCats, category, filters.need, branchId]);

  // "¿Cuántas unidades necesitas?": cada tarjeta toma esa cantidad.
  useEffect(() => {
    cardQty.reset();
    if (filters.need) cardQty.setMany(list.map(p => p.id), filters.need);
  }, [filters.need]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cardQty.reset(), []);

  const change = (f: Filters) => { setFilters(f); setPage(0); };
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), current = Math.min(page, pages - 1);
  const slice = list.slice(current * PAGE, current * PAGE + PAGE);
  const cats = allCategories(products.map(p => p.cat));
  const n = activeCount(filters);
  const pill = (key: string, href: string, label: string, count: number, on: boolean) => (
    <Link key={key} href={href} className={`rpm-shop-pill rpm-link${on ? ' is-on' : ''}${count ? '' : ' is-empty'}`} aria-current={on || undefined}>
      {label}<span aria-label={`${count} ${count === 1 ? 'artículo' : 'artículos'}`}>{count}</span>
    </Link>
  );

  return (
    <div className="rpm-shop-main">
      <div className="rpm-shop-pills" role="group" aria-label="Categorías">
        {pill('all', routes.shop, 'Todas', inCats.length, allActive)}
        {cats.map(c => pill(c, categoryHref(c), c, inCats.filter(p => p.cat === c).length, category === c))}
      </div>
      <button className="rpm-shop-filter-toggle" aria-expanded={open} aria-controls="rpm-shop-filters" onClick={() => setOpen(o => !o)}>
        <SlidersHorizontal size={16} aria-hidden /> Filtros{n ? ` · ${n}` : ''}
      </button>
      <div className="rpm-shop-layout">
        <FilterSidebar base={category ? base.filter(p => p.cat === category) : base} filters={filters} onChange={change} cart={cart} open={open}>
          <fieldset>
            <legend>Sucursal</legend>
            {config.branches.map((b, i) => (
              <label key={b.id} className="rpm-shop-check is-radio"><input type="radio" name="rpm-shop-branch" checked={i === branchIndex} onChange={() => changeBranch(i)} /><span>{b.name}</span></label>
            ))}
          </fieldset>
        </FilterSidebar>
        <div className="rpm-shop-results">
          {slice.length ? (
            <div className="r7-grid rpm-shop-grid">{slice.map(p => <Fragment key={p.id}>{renderCard(p)}</Fragment>)}</div>
          ) : (
            <div className="rpm-shop-empty">
              <h2>No encontramos artículos</h2>
              <p>Prueba otra categoría, cambia los filtros o consulta otra sucursal.</p>
              <button className="rpm-shop-pill" onClick={() => change(emptyFilters)}>Limpiar filtros</button>
            </div>
          )}
          {list.length > PAGE && (
            <div className="rpm-pagination">
              <button disabled={current === 0} onClick={() => setPage(current - 1)}>Anterior</button>
              <span>Página {current + 1} de {pages}</span>
              <button disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Siguiente</button>
            </div>
          )}
        </div>
      </div>
      <ShopStrip />
    </div>
  );
}
