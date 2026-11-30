import type { Product } from '@/entities/product';

/** Descripción y ficha técnica, una al lado de la otra. */
export function ProductDetails({ product: p }: { product: Product }) {
  const specs = [{ label: 'Código', value: p.sku }, { label: 'Categoría', value: p.cat }, ...(p.specs || [])];
  return (
    <div id="descripcion" className="rpm-detail-section rpm-detail-split">
      <section aria-labelledby="rpm-description-title" className="rpm-detail-description">
        <h2 id="rpm-description-title">Descripción</h2>
        <p>{p.description || 'La descripción de este producto estará disponible próximamente.'}</p>
      </section>
      <section aria-labelledby="rpm-specs-title">
        <h2 id="rpm-specs-title">Ficha técnica</h2>
        <dl className="rpm-detail-specs">
          {specs.map((s, i) => <div key={i}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
        </dl>
      </section>
    </div>
  );
}
