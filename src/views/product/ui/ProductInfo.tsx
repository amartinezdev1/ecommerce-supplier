import type { Faq, Product } from '@/entities/product';

/** Descripción y ficha técnica a la izquierda; preguntas frecuentes a la derecha (sin preguntas, la ficha ocupa ese lugar). */
export function ProductInfo({ product: p, faq }: { product: Product; faq: Faq[] }) {
  const specs = [{ label: 'Código', value: p.sku }, { label: 'Categoría', value: p.cat }, ...(p.specs || [])];
  const sheet = <dl className="rpm-detail-specs" aria-label="Ficha técnica">{specs.map((s, i) => <div key={i}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>;
  return (
    <div className="rpm-product-info">
      <section aria-labelledby="rpm-description-title">
        <h2 id="rpm-description-title">Sobre este producto</h2>
        <p>{p.description || 'La descripción de este producto estará disponible próximamente.'}</p>
        {faq.length > 0 && sheet}
      </section>
      {faq.length > 0 ? (
        <section aria-labelledby="rpm-faq-title" className="rpm-detail-faq">
          <h2 id="rpm-faq-title">Preguntas frecuentes</h2>
          {faq.map((f, i) => <details key={i} open={i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>
      ) : <section aria-labelledby="rpm-specs-title"><h2 id="rpm-specs-title">Ficha técnica</h2>{sheet}</section>}
    </div>
  );
}
