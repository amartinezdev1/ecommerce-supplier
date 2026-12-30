import { Suspense } from 'react';
import { AdminProducts } from '@/widgets/admin-products';

export default function Page() {
  return <Suspense><AdminProducts /></Suspense>;
}
