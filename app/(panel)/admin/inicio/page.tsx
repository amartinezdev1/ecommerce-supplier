import { Suspense } from 'react';
import { HomeEditor } from '@/features/edit-home';

export default function Page() {
  return <Suspense><HomeEditor /></Suspense>;
}
