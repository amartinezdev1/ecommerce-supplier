import { Suspense } from 'react';
import { QuoteList } from '@/features/manage-quotes';

export default function Page() {
  return <Suspense><QuoteList /></Suspense>;
}
