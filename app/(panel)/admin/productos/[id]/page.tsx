import { notFound } from 'next/navigation';
import { ProductEditor } from '@/features/edit-product';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== 'nuevo' && !/^\d{1,9}$/.test(id)) notFound();
  return <ProductEditor id={id === 'nuevo' ? id : Number(id)} />;
}
