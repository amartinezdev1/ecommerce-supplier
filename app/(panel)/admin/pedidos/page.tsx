import { Suspense } from 'react';
import { OrderList } from '@/features/manage-orders';

export default function Page() {
  return <Suspense><OrderList /></Suspense>;
}
