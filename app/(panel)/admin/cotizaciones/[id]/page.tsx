import { QuoteDetail, SpecialDetail } from '@/features/manage-quotes';

/** Una cotización, o una solicitud de precio especial ("precio-12"). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, special = id.match(/^precio-(\d{1,15})$/);
  return special ? <SpecialDetail id={Number(special[1])} /> : <QuoteDetail key={id} id={id} />;
}
