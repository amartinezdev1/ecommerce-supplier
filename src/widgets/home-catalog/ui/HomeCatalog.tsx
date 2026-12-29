'use client';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useCartUnits } from '@/entities/cart';
import { useCatalog, useListedProducts } from '@/entities/catalog';
import { allCategories, categoryHref } from '@/entities/category';
import type { Product } from '@/entities/product';
import { cardQty } from '@/features/add-to-quote';
import { FilterChips, QuickFilters, activeCount, applyFilters, emptyFilters, sortProducts, type Filters, type SortKey } from '@/features/filter-catalog';
import { routes } from '@/shared/config/routes';
import { SectionHead } from '@/shared/ui';

const VISIBLE = 8;

/** "Catálogo mayorista" del inicio: categorías, filtros y orden sin salir de la página. */
export function HomeCatalog({ renderCard }: { renderCard: (p: Product) => ReactNode }) {
  const { branchId } = useCatalog();
  const items = useListedProducts();
  const cart = useCartUnits();
  const cats = allCategories(items.map(p => p.cat));
  const [chosen, setChosen] = useState('all');
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [sort, setSort] = useState<SortKey>('recommended');
  const cat = chosen !== 'all' && !cats.includes(chosen) ? 'all' : chosen;
  const inCategory = useMemo(() => (cat === 'all' ? items : items.filter(p => p.cat === cat)), [items, cat]);
  const list = useMemo(() => sortProducts(applyFilters(inCategory, filters, branchId, cart), sort, branchId, filters.need), [inCategory, filters, branchId, cart, sort]);

  // "¿Cuántas vas a llevar?": las tarjetas toman esa cantidad y muestran el precio que le corresponde.
  useEffect(() => {
    if (!filters.need) return;
    cardQty.setMany(items.map(p => p.id), filters.need);
    return () => cardQty.reset();
  }, [filters.need]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!items.length) return null;
  const filtered = activeCount(filters) > 0;

  return (
    <section className="r7-section r7-list" aria-labelledby="r7-grid-title">
      <SectionHead id="r7-grid-title" kicker="Catálogo mayorista" title="Compra por unidad o al por mayor"
        extra={<Link className="r7-link rpm-link" href={cat === 'all' ? routes.shop : categoryHref(cat)}>Ver todos los productos <ArrowRight size={16} aria-hidden /></Link>} />
      <div id="r7-list-body">
        <div className="r7-list-bar">
          <div className="r7-pills" role="group" aria-label="Filtrar por categoría">
            {['all', ...cats].map(c => <button key={c} className={`r7-pill${c === cat ? ' is-on' : ''}`} aria-pressed={c === cat} onClick={() => setChosen(c)}>{c === 'all' ? 'Todos' : c}</button>)}
          </div>
          <QuickFilters base={inCategory} filters={filters} onChange={setFilters} sort={sort} onSort={setSort} cart={cart} results={list.length} />
        </div>
        <FilterChips filters={filters} onChange={setFilters} />
        <p className="r7-list-status" role="status">{filtered ? `${list.length} ${list.length === 1 ? 'producto encontrado' : 'productos encontrados'}${list.length > VISIBLE ? ` · se muestran ${VISIBLE}` : ''}` : ''}</p>
        {list.length ? <div className="r7-grid">{list.slice(0, VISIBLE).map(p => <Fragment key={p.id}>{renderCard(p)}</Fragment>)}</div> : filtered ? (
          <div className="r7-list-empty"><p>Ningún producto{cat === 'all' ? '' : <> de <b>{cat}</b></>} cumple con estos filtros.</p><button className="r7-pill" onClick={() => setFilters(emptyFilters)}>Limpiar filtros</button></div>
        ) : (
          <div className="r7-list-empty"><p>Pronto tendremos productos de <b>{cat}</b> en el catálogo.</p><button className="r7-pill" onClick={() => setChosen('all')}>Ver todos los productos</button></div>
        )}
      </div>
    </section>
  );
}
