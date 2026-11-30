import { permanentRedirect } from 'next/navigation';
import { findProduct } from '@/server/product';
import { loadReviews } from '@/server/reviews';
import { routes } from '@/shared/config/routes';
import { ProductView } from '@/views/product';

type Props = { params: Promise<{ categoria: string; nombre: string; id: string }> };
export async function generateMetadata({ params }: Props) {
  const product = await findProduct((await params).id);
  return { title: product ? `${product.name} · RPM` : 'Producto · RPM', description: product?.description, ...(product ? { alternates: { canonical: routes.product(product) } } : {}) };
}
export default async function ProductPage({ params }: Props) {
  const { categoria, nombre, id } = await params;
  const product = await findProduct(id);
  if (!product) return null;
  const canonical = routes.product(product);
  if (`/${categoria}/${nombre}/${id}` !== canonical) permanentRedirect(canonical);
  return <ProductView key={product.id} id={product.id} initialReviews={await loadReviews(product.id)} />;
}
