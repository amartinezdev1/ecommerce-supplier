'use client';
import Link from 'next/link';
import { useListedProducts } from '@/entities/catalog';
import { allCategories, categoryColors, categoryHref, categoryNotes, categoryTiles } from '@/entities/category';
import { ScrollButtons, SectionHead } from '@/shared/ui';

/** "Compra por categoría": fotos de estudio con fondo de color, desplazables. */
export function CategoryTiles() {
  const list = allCategories(useListedProducts().map(p => p.cat));
  return (
    <section className="r7-section" aria-labelledby="r7-cats-title">
      <SectionHead id="r7-cats-title" kicker="Categorías" title="Compra por categoría" extra={<ScrollButtons target="r7-cats-row" label="categorías" />} />
      <div className="r7-row">
        <div className="r7-row-scroller r7-cats" id="r7-cats-row">
          {list.map((c, i) => {
            const t = categoryTiles[c];
            return (
              <Link key={c} className="r7-cat rpm-link" href={categoryHref(c)} style={{ ['--cat' as string]: t ? t.color : categoryColors[i % categoryColors.length] }}>
                {t && <img src={`/images/rpm/${t.img}.webp`} alt="" width={720} height={900} loading="lazy" decoding="async" />}
                <span className="r7-cat-name">{c}{categoryNotes[c] && <small>{categoryNotes[c]}</small>}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
