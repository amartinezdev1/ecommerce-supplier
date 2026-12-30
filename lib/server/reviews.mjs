import { fail, int } from '../pricing.mjs';

/** Opiniones publicadas de un producto (las más recientes) y su resumen: promedio, total y conteo por estrellas (5 a 1). */
export async function publishedReviews(db, productId) {
  const [list, totals] = await Promise.all([
    db.query("SELECT id,author,rating,title,body,units,created_at FROM rpm.reviews WHERE product_id=$1 AND status='publicada' ORDER BY created_at DESC LIMIT 20", [productId]),
    db.query("SELECT rating,COUNT(*)::int AS n FROM rpm.reviews WHERE product_id=$1 AND status='publicada' GROUP BY rating", [productId]),
  ]);
  const dist = [5, 4, 3, 2, 1].map(r => totals.rows.find(x => x.rating === r)?.n || 0);
  const count = dist.reduce((s, n) => s + n, 0);
  const average = count ? dist.reduce((s, n, i) => s + n * (5 - i), 0) / count : 0;
  return {
    summary: { count, average: Math.round(average * 10) / 10, dist },
    reviews: list.rows.map(r => ({ id: Number(r.id), author: r.author, rating: r.rating, title: r.title, body: r.body, units: r.units, createdAt: new Date(r.created_at).toISOString() })),
  };
}

/** Mayor cantidad del producto en una cotización cerrada del cliente; null si nunca lo compró. */
export async function purchasedUnits(db, userId, productId) {
  const r = await db.query("SELECT MAX((l->>'qty')::int)::int AS units FROM rpm.quotes q CROSS JOIN LATERAL jsonb_array_elements(COALESCE(q.data->'lines','[]'::jsonb)) l WHERE q.owner_id=$1 AND q.status IN ('cerrado','entregada') AND (l->>'id')::int=$2", [userId, productId]);
  return r.rows[0]?.units ?? null;
}

const text = (value, min, max, label) => {
  const s = String(value ?? '').trim();
  if (s.length < min || s.length > max) fail(`${label} debe tener entre ${min} y ${max} caracteres.`);
  return s;
};
/** Valida el formulario de opinión. */
export function validateReview(b) {
  return {
    rating: int(b?.rating, 1, 5),
    author: text(b?.author, 2, 60, 'El nombre'),
    title: text(b?.title, 3, 120, 'El título'),
    body: text(b?.body, 10, 2000, 'La opinión'),
  };
}
