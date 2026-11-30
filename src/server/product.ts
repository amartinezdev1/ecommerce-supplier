import { cache } from 'react';
import { notFound } from 'next/navigation';
import { loadCatalog } from './catalog';

/** El identificador permanece estable aunque cambien el nombre o la categoría. */
export const findProduct = cache(async (id: string) => {
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) notFound();
  const catalog = await loadCatalog();
  if (!catalog) return null;
  const product = catalog.products.find(p => p.id === Number(id));
  if (!product) notFound();
  return product;
});
