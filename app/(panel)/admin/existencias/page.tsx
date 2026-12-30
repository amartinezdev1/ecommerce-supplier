import { Suspense } from 'react';
import { StockTable } from '@/features/manage-stock';

export default function Page() {
  return <Suspense><StockTable /></Suspense>;
}
