'use client';
import { useRef, useState, type ReactNode } from 'react';
import type { Product } from '@/entities/product';
import { ProductCard } from '@/widgets/product-card';
import { ScrollButtons } from '@/shared/ui';

/**
 * Carrusel de productos (relacionados, vistos recientemente). En computadora se ven varias tarjetas con flechas;
 * en móvil, una tarjeta por pantalla con puntos para saber cuántas hay y saltar entre ellas.
 */
export function ProductCarousel({ id, title, action, products, className = '' }: { id: string; title: string; action?: ReactNode; products: Product[]; className?: string }) {
  const row = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const cards = () => Array.from(row.current?.children || []) as HTMLElement[];
  // Las tarjetas se comparan por su centro: en móvil cada una ocupa la pantalla y queda centrada.
  const centerOf = (c: HTMLElement) => c.offsetLeft + c.offsetWidth / 2;
  const onScroll = () => {
    const el = row.current;
    if (!el) return;
    const middle = el.offsetLeft + el.scrollLeft + el.clientWidth / 2;
    let closest = 0;
    cards().forEach((c, i) => { if (Math.abs(centerOf(c) - middle) < Math.abs(centerOf(cards()[closest]) - middle)) closest = i; });
    setActive(closest);
  };
  const goTo = (i: number) => {
    const el = row.current, card = cards()[i];
    if (!el || !card) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: centerOf(card) - el.offsetLeft - el.clientWidth / 2, behavior: smooth ? 'smooth' : 'instant' });
  };

  return (
    <section id={id} className={`rpm-detail-section rpm-product-related ${className}`} aria-labelledby={`${id}-title`}>
      <div>
        <h2 id={`${id}-title`}>{title}</h2>
        <div className="rpm-related-tools">
          {action}
          {products.length > 3 && <ScrollButtons target={`${id}-row`} label={title.toLowerCase()} />}
        </div>
      </div>
      <div className="r7-row">
        <div ref={row} className="r7-row-scroller rpm-related-row" id={`${id}-row`} onScroll={onScroll}>
          {products.map(p => <ProductCard key={p.id} product={p} />)}
        </div>
      </div>
      {products.length > 1 && (
        <div className="rpm-related-dots" role="group" aria-label={`Elegir: ${title.toLowerCase()}`}>
          {products.map((p, i) => (
            <button key={p.id} type="button" aria-label={`Ver ${p.name} (${i + 1} de ${products.length})`} aria-current={i === active ? 'true' : undefined} onClick={() => goTo(i)} />
          ))}
        </div>
      )}
    </section>
  );
}
