import { notFound } from 'next/navigation';
import { QuoteTrackingPage } from '@/features/send-quote';
export const metadata = { title: 'Seguimiento de cotización · RPM', robots: { index: false, follow: false }, referrer: 'no-referrer' as const };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(id)) notFound();
  return <QuoteTrackingPage id={id} />;
}
