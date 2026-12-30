'use client';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Dialog } from '@/shared/ui';
import { SlidersHorizontal } from 'lucide-react';
import { useCatalog, useCategories } from '@/entities/catalog';
import { useCartUnits } from '@/entities/cart';
import { categoryHref } from '@/entities/category';
import type { Product } from '@/entities/product';
import { cardQty } from '@/features/add-to-quote';
import { FilterChips, FilterSidebar, SortSelect, activeCount, applyFilters, emptyFilters, readFilters, sortProducts, writeFilters, type Filters, type SortKey } from '@/features/filter-catalog';
import { routes } from '@/shared/config/routes';
import { ShopStrip } from './ShopStrip';

const PAGE = 30;

/**
 * Botones de categoría con cantidad, filtros laterales, orden, productos (4 por fila) y beneficios.
 * Filtros y orden viven en la dirección: se conservan al volver, al cambiar de categoría y al compartir el enlace.
 */
export function ShopListing({ base, category, allActive, renderCard }: { base: Product[]; category: string | null; allActive: boolean; renderCard: (p: Product) => ReactNode }) {
  const { branchId } = useCatalog();
  const categories = useCategories();
  const cart = useCartUnits();
  const params = useSearchParams();
  const { filters, sort } = useMemo(() => readFilters(params), [params]);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 901px)');
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  const inCats = useMemo(() => applyFilters(base, filters, branchId, cart), [base, filters, branchId, cart]);
  const list = useMemo(() => {
    const l = category ? inCats.filter(p => p.cat === category) : inCats;
    // Sin orden ni cantidad elegidos se respeta el orden de la sección (novedades, búsqueda…).
    return sort === 'recommended' && !filters.need ? l : sortProducts(l, sort, branchId, filters.need);
  }, [inCats, category, filters.need, sort, branchId]);

  // "¿Cuántas vas a llevar?": cada tarjeta toma esa cantidad.
  useEffect(() => {
    cardQty.reset();
    if (filters.need) cardQty.setMany(base.map(p => p.id), filters.need);
  }, [filters.need]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cardQty.reset(), []);

  const save = (f: Filters, order: SortKey) => {
    window.history.replaceState(null, '', window.location.pathname + writeFilters(f, order, window.location.search) + window.location.hash);
    setPage(0);
  };
  const change = (f: Filters) => save(f, sort);
  // Los enlaces de categoría llevan los filtros activos, pero no la búsqueda.
  const kept = writeFilters(filters, sort);
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), current = Math.min(page, pages - 1);
  const slice = list.slice(current * PAGE, current * PAGE + PAGE);
  const cats = categories.map(c => c.name).filter(c => c === category || base.some(p => p.cat === c));
  const n = activeCount(filters);
  const pill = (key: string, href: string, label: string, count: number, on: boolean) => (
    <Link key={key} href={href} className={`rpm-shop-pill rpm-link${on ? ' is-on' : ''}${count ? '' : ' is-empty'}`} aria-current={on || undefined}>
      {label}<span aria-label={`${count} ${count === 1 ? 'artículo' : 'artículos'}`}>{count}</span>
    </Link>
  );

  const filterPanel = (mobile: boolean) => (
        <FilterSidebar base={category ? base.filter(p => p.cat === category) : base} filters={filters} onChange={change} cart={cart} open={mobile} id={mobile ? 'rpm-shop-mobile-filters' : 'rpm-shop-filters'}>
        </FilterSidebar>
  );

  return (
    <div className="rpm-shop-main">
      <div className="rpm-shop-pills" role="group" aria-label="Categorías">
        {pill('all', routes.shop + kept, 'Todas', inCats.length, allActive)}
        {cats.map(c => pill(c, categoryHref(c) + kept, c, inCats.filter(p => p.cat === c).length, category === c))}
      </div>
      <div className="rpm-shop-mobile-toolbar">
        <label className="rpm-shop-category-select">Categoría
          <select aria-label="Categoría de productos" value={category ? categoryHref(category) + kept : routes.shop + kept} onChange={e => router.push(e.target.value)}>
            <option value={routes.shop + kept}>Todas ({inCats.length})</option>
            {cats.map(c => <option key={c} value={categoryHref(c) + kept}>{c} ({inCats.filter(p => p.cat === c).length})</option>)}
          </select>
        </label>
        <button className="rpm-shop-filter-toggle" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? 'rpm-shop-mobile-filters' : undefined} onClick={() => setOpen(true)}>
          <SlidersHorizontal size={18} aria-hidden /> Filtros{n > 0 && <span className="rpm-shop-filter-count">{n}</span>}
        </button>
      </div>
      {open && <Dialog title="Filtrar productos" eyebrow="TU SELECCIÓN" subtitle="Ajusta tu selección y consulta los resultados." drawer onClose={() => setOpen(false)} footer={<button className="rpm-btn rpm-shop-show-results" onClick={() => setOpen(false)}>Ver {list.length} {list.length === 1 ? 'producto' : 'productos'}</button>}>
        <div className="rpm-shop-mobile-filter-content">
          {filterPanel(true)}
        </div>
      </Dialog>}
      <div className="rpm-shop-layout">
        {filterPanel(false)}
        <div className="rpm-shop-results">
          <div className="rpm-shop-bar">
            <p role="status"><b>{list.length}</b> {list.length === 1 ? 'producto' : 'productos'}</p>
            <SortSelect value={sort} onChange={order => save(filters, order)} />
          </div>
          <FilterChips filters={filters} onChange={change} />
          {slice.length ? (
            <div className="r7-grid rpm-shop-grid">{slice.map(p => <Fragment key={p.id}>{renderCard(p)}</Fragment>)}</div>
          ) : (
            <div className="rpm-shop-empty">
              <h2>No encontramos artículos</h2>
              <p>Prueba otra categoría o cambia los filtros.</p>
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
