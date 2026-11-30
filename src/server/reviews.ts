import { database } from '../../lib/server/database.mjs';
import { publishedReviews } from '../../lib/server/reviews.mjs';
import type { ProductReviews } from '@/entities/review';

const empty: ProductReviews = { summary: { count: 0, average: 0, dist: [0, 0, 0, 0, 0] }, reviews: [] };

/** Opiniones publicadas para la primera vista del producto. Si la tabla aún no existe, la sección se muestra vacía. */
export async function loadReviews(productId: number): Promise<ProductReviews> {
  try { return await publishedReviews(database(), productId); }
  catch { return empty; }
}
