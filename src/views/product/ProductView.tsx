'use client';
import { StorePageBanner } from '@/shared/ui';
import Link from 'next/link';
import { useCatalog, useCategories } from '@/entities/catalog';
import { mixesCategory, relatedProducts, tiersOf, type Faq, type Product } from '@/entities/product';
import { categoryHref, DEFAULT_PHOTO } from '@/entities/category';
import type { ProductReviews as ReviewData } from '@/entities/review';
import { routes } from '@/shared/config/routes';
import { PurchasePanel } from './ui/PurchasePanel';
import { ProductInfo } from './ui/ProductInfo';
import { ProductReviews } from './ui/ProductReviews';
import { ProductCarousel } from './ui/ProductCarousel';
import { ProductGallery } from './ui/ProductGallery';

const volumeFaq = (p: Product): Faq => ({
  q: '¿Cómo se aplica el precio por volumen?',
  a: mixesCategory(p)
    ? `El escalón se calcula con todas las unidades de ${p.cat} en tu cotización: puedes combinar este producto con otros de la misma categoría. Al llegar a un escalón, todas las unidades de este producto pasan a ese precio.`
    : 'El precio por unidad depende de la cantidad de este producto en tu cotización. Al llegar a un escalón, todas las unidades pasan a ese precio.',
});

/** Página de producto: compra, información, productos relacionados y opiniones. */
export function ProductView({ id, initialReviews }: { id: number; initialReviews: ReviewData }) {
  const { products, branchId, config } = useCatalog();
  const categories = useCategories();

  const p = products.find(p => p.id === id && p.active);
  if (!p) return <div className="r5-container rpm-empty"><h1>Producto no disponible</h1><Link href={routes.shop}>Volver a la tienda</Link></div>;

  const tiers = tiersOf(p, branchId), category = categories.find(c => c.name === p.cat);
  const faq = [...(p.faq || []), ...(tiers.length ? [volumeFaq(p)] : []), ...(config.faq || [])];
  const related = relatedProducts(p, products, branchId);
  return <div className="rpm-wholesale-detail">
    <StorePageBanner photo={category?.photo || DEFAULT_PHOTO} description={category?.note || 'Compra por unidad o al por mayor'} title={p.cat} breadcrumbs={[{ label: 'Inicio', href: routes.home }, { label: p.cat, href: categoryHref(p.cat) }, { label: p.name }]} />
    <div className="rpm-detail-body r5-container">
      <div className="rpm-detail-columns">
        <ProductGallery key={p.id} product={p} />
        <PurchasePanel product={p} rating={initialReviews.summary} />
      </div>
      <ProductInfo product={p} faq={faq} />
      {related.length > 0 && <ProductCarousel id="relacionados" title="Productos relacionados" products={related} action={<Link href={categoryHref(p.cat)}>Ver toda la categoría {p.cat}</Link>} />}
      <ProductReviews productId={p.id} productName={p.name} volumeFrom={tiers[0]?.min ?? null} initial={initialReviews} />
    </div>
  </div>;
}
