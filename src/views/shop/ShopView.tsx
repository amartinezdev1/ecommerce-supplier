'use client';
import { useMemo } from 'react';
import { useCatalog, useCategories, useListedProducts } from '@/entities/catalog';
import { categoryBySlug, DEFAULT_PHOTO } from '@/entities/category';
import { useFavorites } from '@/entities/favorite';
import { searchProducts, tiersOf } from '@/entities/product';
import { ShopHero, ShopListing, type ShopHeroProps } from '@/widgets/shop';
import { ProductCard } from '@/widgets/product-card';
import { routes } from '@/shared/config/routes';

export type ShopSection = 'all' | 'offers' | 'news' | 'best' | 'favorites' | 'search';

const copy: Record<Exclude<ShopSection, 'search'>, [string, string, string, string, string | null]> = {
  all: ['Todos los', 'productos', 'Compra por unidad o al por mayor. Cotiza en línea y retira en {tienda}.', 'cat-hogar', null],
  offers: ['Precios por', 'cantidad', 'Mientras más llevas, menos pagas por unidad. Precios mayoristas y de emprendedor en cada producto.', 'cat-moda', 'Precios por cantidad'],
  news: ['', 'Novedades', 'Lo último que llegó a nuestra tienda.', 'cat-decoracion', 'Novedades'],
  best: ['Selección', 'RPM', 'Los productos que más eligen nuestros clientes.', 'cat-electronica', 'Selección RPM'],
  favorites: ['Tus', 'favoritos', 'Los productos que guardaste para cotizar después.', 'cat-belleza', 'Favoritos'],
};

/** Tienda: todas las secciones (todos, categoría, ofertas, novedades, más vendidos, favoritos y búsqueda). */
export function ShopView({ section, categorySlug, query = '' }: { section: ShopSection; categorySlug?: string; query?: string }) {
  const { branchId, branch } = useCatalog();
  const categories = useCategories();
  const listed = useListedProducts();
  const favs = useFavorites();
  const found = categorySlug ? categoryBySlug(categories, categorySlug) : null, category: string | null = found?.name ?? null;

  const base = useMemo(() => {
    if (section === 'favorites') return listed.filter(p => favs.includes(p.id));
    if (section === 'offers') return listed.filter(p => tiersOf(p, branchId).length);
    if (section === 'news') return [...listed].sort((a, b) => b.id - a.id);
    if (section === 'search') return query.trim() ? searchProducts(listed, query) : listed;
    return listed;
  }, [section, listed, favs, branchId, query]);

  let hero: ShopHeroProps;
  if (section === 'search') {
    hero = { pre: 'Resultados para', word: `“${query}”`, desc: 'Productos que coinciden con tu búsqueda en el catálogo.', img: 'cat-hogar', crumb: 'Búsqueda', cta: { label: 'Ver precios por cantidad', href: routes.offers } };
  } else if (category) {
    const words = category.split(' '), word = words.length > 1 ? words.pop()! : category;
    hero = {
      pre: words.length && category.includes(' ') ? words.join(' ') : '', word,
      desc: found?.note || `Encuentra lo que necesitas en ${category.toLowerCase()}, por unidad o al por mayor.`,
      img: found?.photo || DEFAULT_PHOTO, crumb: category, cta: { label: 'Ver precios por cantidad', href: routes.offers },
    };
  } else {
    const [pre, word, desc, img, crumb] = copy[section];
    hero = { pre, word, desc: desc.replace('{tienda}', branch?.name || 'tienda'), img, crumb, cta: section === 'offers' ? { label: 'Ver todos los productos', href: routes.shop } : { label: 'Ver precios por cantidad', href: routes.offers } };
  }

  return (
    <div className="rpm-shop">
      <ShopHero {...hero} />
      <ShopListing key={`${section}:${category}:${query}`} base={base} category={category} allActive={section === 'all' && !category} renderCard={p => <ProductCard product={p} />} />
    </div>
  );
}
