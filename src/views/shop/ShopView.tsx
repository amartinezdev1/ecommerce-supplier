'use client';
import { useMemo } from 'react';
import { useCatalog, useListedProducts } from '@/entities/catalog';
import { categoryFromSlug, categoryNotes, categoryScenes } from '@/entities/category';
import { useFavorites } from '@/entities/favorite';
import { tiersOf } from '@/entities/product';
import { ShopHero, ShopListing, type ShopHeroProps } from '@/widgets/shop';
import { ProductCard } from '@/widgets/product-card';
import { routes } from '@/shared/config/routes';
import { normalize } from '@/shared/lib/format';

export type ShopSection = 'all' | 'offers' | 'news' | 'best' | 'favorites' | 'search';

const copy: Record<Exclude<ShopSection, 'search'>, [string, string, string, string, string | null]> = {
  all: ['Todos los', 'productos', 'Compra por unidad o al por mayor. Precios y existencias según tu sucursal.', 'cat-hogar', null],
  offers: ['Precios por', 'cantidad', 'Mientras más llevas, menos pagas por unidad. Precios mayoristas y de emprendedor en cada producto.', 'cat-moda', 'Precios por cantidad'],
  news: ['', 'Novedades', 'Lo último que llegó a nuestras sucursales.', 'cat-decoracion', 'Novedades'],
  best: ['Selección', 'RPM', 'Los productos que más eligen nuestros clientes.', 'cat-electronica', 'Selección RPM'],
  favorites: ['Tus', 'favoritos', 'Los productos que guardaste para cotizar después.', 'cat-belleza', 'Favoritos'],
};

/** Tienda: todas las secciones (todos, categoría, ofertas, novedades, más vendidos, favoritos y búsqueda). */
export function ShopView({ section, categorySlug, query = '' }: { section: ShopSection; categorySlug?: string; query?: string }) {
  const { products, branchId } = useCatalog();
  const listed = useListedProducts();
  const favs = useFavorites();
  const category = categorySlug ? categoryFromSlug(categorySlug, products.map(p => p.cat)) : null;

  const base = useMemo(() => {
    if (section === 'favorites') return listed.filter(p => favs.includes(p.id));
    if (section === 'offers') return listed.filter(p => tiersOf(p, branchId).length);
    if (section === 'news') return [...listed].sort((a, b) => b.id - a.id);
    if (section === 'search') { const q = normalize(query); return listed.filter(p => normalize(`${p.name} ${p.cat} ${p.sku}`).includes(q)); }
    return listed;
  }, [section, listed, favs, branchId, query]);

  let hero: ShopHeroProps;
  if (section === 'search') {
    hero = { pre: 'Resultados para', word: `“${query}”`, desc: 'Productos que coinciden con tu búsqueda en esta sucursal.', img: 'cat-hogar', crumb: 'Búsqueda', cta: { label: 'Ver precios por cantidad', href: routes.offers } };
  } else if (category) {
    const words = category.split(' '), word = words.length > 1 ? words.pop()! : category;
    hero = {
      pre: words.length && category.includes(' ') ? words.join(' ') : '', word,
      desc: categoryNotes[category] || `Encuentra lo que necesitas en ${category.toLowerCase()}, por unidad o al por mayor.`,
      img: categoryScenes.find(s => s.cat === category)?.img || 'cat-hogar', crumb: category, cta: { label: 'Ver precios por cantidad', href: routes.offers },
    };
  } else {
    const [pre, word, desc, img, crumb] = copy[section];
    hero = { pre, word, desc, img, crumb, cta: section === 'offers' ? { label: 'Ver todos los productos', href: routes.shop } : { label: 'Ver precios por cantidad', href: routes.offers } };
  }

  return (
    <div className="rpm-shop">
      <ShopHero {...hero} />
      <ShopListing key={`${section}:${category}:${query}`} base={base} category={category} allActive={section === 'all' && !category} renderCard={p => <ProductCard product={p} />} />
    </div>
  );
}
