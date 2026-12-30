import { Suspense } from 'react';
import { NewQuote } from '@/features/create-quote';

export default function Page() {
  return <Suspense><NewQuote /></Suspense>;
}
