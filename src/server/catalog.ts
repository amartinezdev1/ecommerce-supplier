import { cache } from 'react';
import { storefrontCatalog } from '../../lib/storefront.mjs';
import { database } from '../../lib/server/database.mjs';
import type { Catalog } from '@/entities/catalog';

/**
 * Catálogo público (mismos datos que GET /api/catalog), leído en el servidor para la primera vista.
 * Devuelve null si la base de datos no está disponible. Se consulta una sola vez por visita.
 */
export const loadCatalog = cache(async (): Promise<Catalog | null> => {
  try {
    const db = database();
    const settings = (await db.query("SELECT * FROM rpm.settings WHERE id='store'")).rows[0];
    if (!settings) return null;
    const rows = (await db.query('SELECT * FROM rpm.products ORDER BY id DESC')).rows;
    const products = rows.map((r: any) => ({ ...r.data, id: r.id, version: r.version })).filter((p: any) => p.active);
    // Más cotizados de la semana: unidades por producto en las cotizaciones de los últimos 7 días.
    const popular = (await db.query(
      "SELECT (l->>'id')::int AS id,SUM((l->>'qty')::int)::int AS units FROM rpm.quotes q CROSS JOIN LATERAL jsonb_array_elements(COALESCE(q.data->'lines','[]'::jsonb)) l WHERE q.created_at>now()-interval '7 days' GROUP BY 1 ORDER BY units DESC LIMIT 12",
    ).catch(() => ({ rows: [] }))).rows;
    return storefrontCatalog({ config: { ...settings.data, version: settings.version }, products, popular, initialized: true });
  } catch {
    return null;
  }
});
