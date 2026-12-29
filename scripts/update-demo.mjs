// Actualiza los productos de demostración (código DEMO-) con los datos de lib/seed.mjs:
// categoría, existencias, precios por cantidad, nombre del precio (mayorista o emprendedor) y fotos de detalle
// (solo si el producto conserva su foto de muestra y no tiene fotos adicionales).
// Conserva el precio por unidad de cada sucursal y no toca productos reales.
// Uso: npm run db:demo            -> muestra lo que cambiaría, sin escribir.
//      npm run db:demo -- --apply  -> guarda los cambios.
import { database, transaction, closeDatabase } from '../lib/server/database.mjs';
import { initialProducts } from '../lib/seed.mjs';
import { validateProduct } from '../lib/pricing.mjs';

const apply = process.argv.includes('--apply');
try {
  const summary = await transaction(database(), async tx => {
    const config = (await tx.query("SELECT data FROM rpm.settings WHERE id='store'")).rows[0]?.data;
    if (!config) throw new Error('La base no está preparada: ejecuta npm run db:migrate primero.');
    const rows = (await tx.query("SELECT id,sku,data,version FROM rpm.products WHERE sku LIKE 'DEMO-%' ORDER BY sku FOR UPDATE")).rows;
    const lines = [];
    for (const row of rows) {
      const seed = initialProducts.find(p => p.sku === row.sku);
      if (!seed) { lines.push(`${row.sku}: no está en la semilla, se omite`); continue; }
      const next = structuredClone(row.data), ref = Object.values(seed.inventory)[0];
      next.cat = seed.cat;
      if (seed.priceLabel) next.priceLabel = seed.priceLabel; else delete next.priceLabel;
      if (next.photo === seed.photo && !next.photos?.length) next.photos = [...seed.photos];
      // Colores y tallas de muestra, si el producto aún no los tiene; existencias por combinación.
      if (seed.colors && !next.colors && !next.sizes) { next.colors = structuredClone(seed.colors); next.sizes = [...seed.sizes]; }
      for (const branch of config.branches) {
        const v = next.inventory?.[branch.id];
        if (!v) continue;
        v.stock = ref.stock;
        if (ref.stocks) v.stocks = { ...ref.stocks };
        // Solo escalas más baratas que el precio por unidad actual de esa sucursal.
        v.tiers = ref.tiers.filter(t => t.priceCents < v.priceCents).map(t => ({ ...t }));
      }
      try { validateProduct(structuredClone(next), config); }
      catch (error) { lines.push(`${row.sku}: se omite (${error.message})`); continue; }
      const tiers = Object.values(next.inventory).reduce((n, v) => Math.max(n, v.tiers.length), 0);
      lines.push(`${row.sku} ${next.name}: ${next.cat} · existencias ${ref.stock ?? 'por confirmar'} · ${tiers} escalas · ${next.priceLabel || 'sin nombre de precio'}`);
      if (apply) await tx.query('UPDATE rpm.products SET data=$1::jsonb,version=version+1 WHERE id=$2 AND version=$3', [JSON.stringify(next), row.id, row.version]);
    }
    if (!rows.length) lines.push('No hay productos DEMO- en esta base.');
    return lines;
  });
  console.log(summary.join('\n'));
  console.log(apply ? '\nCambios guardados.' : '\nVista previa: no se guardó nada. Agrega --apply para guardar.');
} catch (error) {
  console.error('No se pudo actualizar la demostración:', error.message);
  process.exitCode = 1;
} finally { await closeDatabase(); }
