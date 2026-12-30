import { Suspense } from 'react';
import { ReviewsPanel } from '@/features/moderate-reviews';

export default function Page() {
  return <Suspense><ReviewsPanel /></Suspense>;
}
