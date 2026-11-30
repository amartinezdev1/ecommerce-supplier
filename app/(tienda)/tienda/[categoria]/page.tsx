import { ShopView } from '@/views/shop';

export default async function CategoryPage({ params }: { params: Promise<{ categoria: string }> }) {
  const { categoria } = await params;
  return <ShopView section="all" categorySlug={categoria} />;
}
