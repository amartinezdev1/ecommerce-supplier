'use client';
import { Fragment, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useCatalog, useListedProducts } from '@/entities/catalog';
import { allCategories, categoryHref } from '@/entities/category';
import { tiersOf, type Product } from '@/entities/product';
import { routes } from '@/shared/config/routes';
import { SectionHead } from '@/shared/ui';

/** "Catálogo mayorista" del inicio: botones de categoría que filtran sin salir de la página. */
export function HomeCatalog({ renderCard }: { renderCard: (p: Product) => ReactNode }) {
  const { branchId } = useCatalog();
  const items = useListedProducts();
  const cats = allCategories(items.map(p => p.cat));
  const [chosen, setChosen] = useState('all');
  const cat = chosen !== 'all' && !cats.includes(chosen) ? 'all' : chosen;
  if (!items.length) return null;
  const list = items.filter(p => cat === 'all' || p.cat === cat)
    .sort((a, b) => Number(tiersOf(b, branchId).length > 0) - Number(tiersOf(a, branchId).length > 0)).slice(0, 8);

  return (
    <section className="r7-section r7-list" aria-labelledby="r7-grid-title">
      <SectionHead id="r7-grid-title" kicker="Catálogo mayorista" title="Compra por unidad o al por mayor"
        extra={<Link className="r7-link rpm-link" href={cat === 'all' ? routes.shop : categoryHref(cat)}>Ver todos los productos <ArrowRight size={16} aria-hidden /></Link>} />
      <div id="r7-list-body">
        <div className="r7-pills" role="group" aria-label="Filtrar por categoría">
          {['all', ...cats].map(c => <button key={c} className={`r7-pill${c === cat ? ' is-on' : ''}`} aria-pressed={c === cat} onClick={() => setChosen(c)}>{c === 'all' ? 'Todos' : c}</button>)}
        </div>
        {list.length ? <div className="r7-grid">{list.map(p => <Fragment key={p.id}>{renderCard(p)}</Fragment>)}</div> : (
          <div className="r7-list-empty"><p>Pronto tendremos productos de <b>{cat}</b> en esta sucursal.</p><button className="r7-pill" onClick={() => setChosen('all')}>Ver todos los productos</button></div>
        )}
      </div>
    </section>
  );
}
