'use client';
import { Fragment, type ReactNode } from 'react';
import { useCatalog, useListedProducts } from '@/entities/catalog';
import { baseCents, tiersOf, type Product } from '@/entities/product';
import { ScrollButtons, SectionHead } from '@/shared/ui';

/**
 * Populares de la semana: los más cotizados (por unidades) en los últimos 7 días. Mientras no haya al menos 4,
 * la sección se presenta como "Destacados" y se completa con los productos de mayor ahorro al por mayor.
 */
export function PopularProducts({ renderCard }: { renderCard: (p: Product) => ReactNode }) {
  const { popular, branchId } = useCatalog();
  const items = useListedProducts();
  const byId = new Map(items.map(p => [p.id, p]));
  const hot = popular.map(x => byId.get(x.id)).filter((p): p is Product => !!p);
  const real = hot.length >= 4;
  const save = (p: Product) => { const b = baseCents(p, branchId); return Math.max(0, ...tiersOf(p, branchId).map(t => (b > 0 ? 1 - t.priceCents / b : 0))); };
  const list = (real ? hot : [...hot, ...items.filter(p => !hot.includes(p)).sort((a, b) => save(b) - save(a))]).slice(0, 10);
  if (list.length < 2) return null;
  return (
    <section className="r7-section" aria-labelledby="r7-pop-title">
      <SectionHead id="r7-pop-title" kicker={real ? 'Más cotizados' : 'Selección RPM'} title={real ? 'Populares de la semana' : 'Destacados de la semana'} extra={<ScrollButtons target="r7-pop-row" label="productos" />} />
      <div className="r7-row"><div className="r7-row-scroller r7-pop-row" id="r7-pop-row">{list.map(p => <Fragment key={p.id}>{renderCard(p)}</Fragment>)}</div></div>
    </section>
  );
}
