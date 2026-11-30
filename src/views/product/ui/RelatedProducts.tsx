import Link from 'next/link';
import { categoryHref } from '@/entities/category';
import type { Product } from '@/entities/product';
import { ProductCard } from '@/widgets/product-card';

/** Otros productos de la misma categoría disponibles en la sucursal. */
export function RelatedProducts({ category, products }: { category: string; products: Product[] }) {
  return (
    <section id="relacionados" className="rpm-detail-section rpm-product-related" aria-labelledby="rpm-related-title">
      <div><h2 id="rpm-related-title">Productos relacionados</h2><Link href={categoryHref(category)}>Ver toda la categoría {category}</Link></div>
      <div className="r7-grid rpm-product-related-grid">{products.map(p => <ProductCard key={p.id} product={p} />)}</div>
    </section>
  );
}
