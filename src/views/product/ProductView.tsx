'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useCatalog } from '@/entities/catalog';
import { inventoryOf, tiersOf, type Faq } from '@/entities/product';
import { categoryHref } from '@/entities/category';
import type { ProductReviews as ReviewData } from '@/entities/review';
import { Photo } from '@/shared/ui';
import { routes } from '@/shared/config/routes';
import { PurchasePanel } from './ui/PurchasePanel';
import { ProductDetails } from './ui/ProductDetails';
import { ProductFaq } from './ui/ProductFaq';
import { ProductReviews } from './ui/ProductReviews';
import { RelatedProducts } from './ui/RelatedProducts';
import { ProductTabs, type ProductTab } from './ui/ProductTabs';

const VOLUME_FAQ: Faq = { q: '¿Cómo se aplica el precio por volumen?', a: 'El precio por unidad depende de la cantidad de este producto en tu selección. Al llegar a un escalón, todas las unidades pasan a ese precio.' };

/** Página de producto: compra, descripción y ficha técnica, preguntas, opiniones y productos relacionados. */
export function ProductView({ id, initialReviews }: { id: number; initialReviews: ReviewData }) {
  const { products, branchId, branch, config } = useCatalog();
  const banner = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = banner.current, root = document.getElementById('rpm-reference-home');
    const header = root?.querySelector('.r5-header'), bar = root?.querySelector('.r5-utility');
    if (!el || !root || !header) return;
    const layout = () => {
      const top = bar?.getClientRects().length ? bar.getBoundingClientRect().bottom : header.getBoundingClientRect().top;
      const zoom = parseFloat(getComputedStyle(root).zoom) || 1;
      el.style.setProperty('--rpm-detail-lift', `${Math.max(0,(el.getBoundingClientRect().top - top)/zoom)}px`);
    };
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(header);
    window.addEventListener('resize', layout);
    return () => { observer.disconnect(); window.removeEventListener('resize', layout); };
  }, []);

  const p = products.find(p => p.id === id && p.active);
  if (!p) return <div className="r5-container rpm-empty"><h1>Producto no disponible</h1><Link href={routes.shop}>Volver a la tienda</Link></div>;

  const tiers = tiersOf(p, branchId);
  const faq = [...(p.faq || []), ...(tiers.length ? [VOLUME_FAQ] : []), ...(config.faq || [])];
  const askHref = branch?.phone ? `https://wa.me/${branch.phone}?text=${encodeURIComponent(`Hola, tengo una consulta sobre ${p.sku} · ${p.name}`)}` : null;
  const related = products.filter(x => x.id !== id && x.active && x.cat === p.cat && inventoryOf(x, branchId)?.enabled).slice(0, 4);
  const tabs: ProductTab[] = [
    { id: 'descripcion', label: 'Descripción y ficha técnica', content: <ProductDetails product={p} /> },
    ...(faq.length ? [{ id: 'preguntas', label: 'Preguntas frecuentes', content: <ProductFaq items={faq} askHref={askHref} /> }] : []),
    { id: 'opiniones', label: initialReviews.summary.count ? `Opiniones (${initialReviews.summary.count})` : 'Opiniones', content: <ProductReviews productId={p.id} productName={p.name} volumeFrom={tiers[0]?.min ?? null} initial={initialReviews} /> },
    ...(related.length ? [{ id: 'relacionados', label: 'Productos relacionados', content: <RelatedProducts category={p.cat} products={related} /> }] : []),
  ];

  return <div className="rpm-wholesale-detail">
    <section ref={banner} className="rpm-detail-banner" aria-label="Categoría del producto">
      <div className="rpm-detail-banner-bg" aria-hidden="true" /><div className="r5-container"><p className="rpm-detail-banner-title">{p.cat}</p><nav aria-label="Ruta del producto"><Link href={routes.home}>Inicio</Link><span aria-hidden>›</span><Link href={categoryHref(p.cat)}>{p.cat}</Link><span aria-hidden>›</span><span aria-current="page">{p.name}</span></nav></div>
    </section>
    <div className="rpm-detail-body r5-container">
      <div className="rpm-detail-columns">
        <div className="rpm-detail-gallery"><div className="rpm-detail-visual"><Photo src={p.photo} label={p.name} className="rpm-detail-image" /></div></div>
        <PurchasePanel product={p} />
      </div>
      <ProductTabs tabs={tabs} />
    </div>
  </div>;
}
