import { redirect } from 'next/navigation';
import { categoryBySlug, categoryHref } from '@/entities/category';
import { loadCatalog } from '@/server/catalog';
import { ShopView } from '@/views/shop';

export default async function CategoryPage({ params }: { params: Promise<{ categoria: string }> }) {
  const { categoria } = await params;
  // Una categoría que cambió de nombre conserva su dirección anterior.
  const found = categoryBySlug((await loadCatalog())?.config.categories || [], categoria);
  if (found && categoryHref(found.name) !== `/tienda/${categoria}`) redirect(categoryHref(found.name));
  return <ShopView section="all" categorySlug={categoria} />;
}
