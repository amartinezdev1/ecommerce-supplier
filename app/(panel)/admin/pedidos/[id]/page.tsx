import { OrderDetail } from '@/features/manage-orders';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetail key={id} id={id} />;
}
