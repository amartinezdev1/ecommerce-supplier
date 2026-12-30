'use client';
import Link from 'next/link';
import { useCategories, useHome } from '@/entities/catalog';
import { categoryHref } from '@/entities/category';
import { imageSrc } from '@/shared/lib/image';
import { ScrollButtons, SectionHead } from '@/shared/ui';

/** "Compra por categoría": fotos de estudio con fondo de color, desplazables. */
export function CategoryTiles() {
  const list = useCategories(), t = useHome().text.categories;
  return (
    <section className="r7-section" aria-labelledby="r7-cats-title">
      <SectionHead id="r7-cats-title" kicker={t.kicker} title={t.title} extra={<ScrollButtons target="r7-cats-row" label="categorías" />} />
      <div className="r7-row">
        <div className="r7-row-scroller r7-cats" id="r7-cats-row">
          {list.map(c => (
            <Link key={c.id} className="r7-cat rpm-link" href={categoryHref(c.name)} style={{ ['--cat' as string]: c.color }}>
              {c.tile && <img src={imageSrc(c.tile)} alt="" width={720} height={900} loading="lazy" decoding="async" />}
              <span className="r7-cat-name">{c.name}{c.note && <small>{c.note}</small>}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
