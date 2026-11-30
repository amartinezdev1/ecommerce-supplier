import type { ReactNode } from 'react';

/** Encabezado de sección: antetítulo, título y, opcionalmente, acciones a la derecha. */
export function SectionHead({ id, kicker, title, extra }: { id: string; kicker: ReactNode; title: ReactNode; extra?: ReactNode }) {
  return (
    <div className="r7-section-head">
      <div><p className="r7-hero-kicker">{kicker}</p><h2 id={id}>{title}</h2></div>
      {extra}
    </div>
  );
}
