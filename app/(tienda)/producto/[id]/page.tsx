import { permanentRedirect } from 'next/navigation';
import { findProduct } from '@/server/product';
import { routes } from '@/shared/config/routes';

/** Compatibilidad con los enlaces de producto anteriores. */
export default async function LegacyProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = await findProduct((await params).id);
  if (product) permanentRedirect(routes.product(product));
  return null;
}
