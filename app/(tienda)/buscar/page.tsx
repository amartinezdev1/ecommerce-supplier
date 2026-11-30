import { ShopView } from '@/views/shop';

export const metadata = { title: 'Búsqueda · RPM' };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  return <ShopView section="search" query={q.trim().slice(0, 80)} />;
}
