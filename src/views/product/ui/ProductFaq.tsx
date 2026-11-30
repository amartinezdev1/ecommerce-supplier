import type { Faq } from '@/entities/product';

/** Preguntas frecuentes del producto y de la tienda, con enlace para consultar por WhatsApp. */
export function ProductFaq({ items, askHref }: { items: Faq[]; askHref: string | null }) {
  return (
    <section id="preguntas" className="rpm-detail-section rpm-detail-split" aria-labelledby="rpm-faq-title">
      <div className="rpm-detail-aside">
        <h2 id="rpm-faq-title">Preguntas frecuentes</h2>
        <p>¿No encuentras tu respuesta? Escríbenos y te respondemos en horario de tienda.</p>
        {askHref && <a className="rpm-detail-outline-btn" href={askHref} target="_blank" rel="noopener noreferrer">Hacer una pregunta</a>}
      </div>
      <div className="rpm-detail-faq">
        {items.map((f, i) => (
          <details key={i}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
