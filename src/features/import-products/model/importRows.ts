import type { Branch } from '@/entities/branch';
import type { Product } from '@/entities/product';
import { toCents } from '@/shared/lib/cents';
import { normalize } from '@/shared/lib/format';
import type { Workbook } from '../lib/readWorkbook';

export const columns: [string, string][] = [
  ['sku', 'Código'], ['name', 'Nombre'], ['cat', 'Categoría'], ['price', 'Precio por unidad ($)'], ['tierPrice', 'Precio al por mayor ($)'],
  ['tierMin', 'Mayor desde (unidades)'], ['priceLabel', 'Nombre del precio (mayorista o emprendedor)'], ['stock', 'Existencias'],
  ['description', 'Descripción'], ['photo', 'Foto (enlace HTTPS)'],
];
/** Reconoce columnas por su encabezado, aunque se llamen distinto (p. ej. "Precio emprendedor"). */
const patterns: Record<string, RegExp> = {
  sku: /c[oó]digo|sku|code/i, name: /nombre|producto|art[ií]culo/i, cat: /categor/i,
  price: /^(?!.*(mayor|emprendedor|mayoreo)).*(precio|price)/i,
  tierPrice: /(precio|price).*(mayor|emprendedor|mayoreo)|(mayor|emprendedor|mayoreo).*(precio|price)/i,
  tierMin: /m[ií]nim|desde|unidades.*mayor|mayor.*(unidades|cantidad)/i, priceLabel: /nombre del precio|tipo de precio|etiqueta/i,
  stock: /^(?!.*(m[ií]nim|mayor)).*(existencia|stock|cantidad)/i, description: /descrip/i, photo: /foto|imagen|photo/i,
};
export type Mapping = Record<string, string>;
export const guessMapping = (headers: string[]): Mapping =>
  Object.fromEntries(columns.map(([key]) => { const i = headers.findIndex(h => patterns[key].test(h || '')); return [key, i < 0 ? '' : String(i)]; }));

export type ImportRow = Product & { _image?: { bytes: Blob; type: string } | null };

/** Convierte las filas de la hoja en artículos (crear o actualizar en la sucursal elegida), con errores por fila. */
export function buildRows(book: Workbook, sheetIndex: number, map: Mapping, branchId: string, existing: Product[], branches: Branch[]) {
  const sheet = book.sheets[sheetIndex];
  if (map.sku === '' || map.name === '' || map.price === '') throw new Error('Relaciona código, nombre y precio.');
  const result: ImportRow[] = [], errors: string[] = [], seen = new Set<string>();
  sheet.rows.slice(1).forEach((row, idx) => {
    if (!row.some(x => String(x || '').trim())) return;
    try {
      const value = (k: string) => (map[k] === '' ? '' : String(row[Number(map[k])] ?? '').trim());
      const sku = value('sku');
      if (!sku || seen.has(sku)) throw new Error('Código vacío o repetido.');
      seen.add(sku);
      const found = existing.find(p => p.sku === sku);
      const p: ImportRow = found ? structuredClone(found) : {
        id: 0, sku, name: '', cat: 'Sin categoría', description: '', photo: 'p1', active: true,
        inventory: Object.fromEntries(branches.map(b => [b.id, { enabled: false, stock: null, priceCents: 0, tiers: [] }])),
      };
      if (!found) delete (p as Partial<Product>).id;
      p.name = value('name'); if (!p.name) throw new Error('Falta el nombre.');
      if (map.cat !== '') p.cat = value('cat') || 'Sin categoría';
      if (map.description !== '') p.description = value('description');
      if (map.photo !== '' && value('photo')) { const u = new URL(value('photo')); if (u.protocol !== 'https:') throw new Error('La fotografía debe ser un enlace HTTPS.'); p.photo = u.href; }
      const inv = p.inventory[branchId];
      inv.priceCents = toCents(value('price'));
      const tp = map.tierPrice === '' ? '' : value('tierPrice'), tm = map.tierMin === '' ? '' : value('tierMin');
      if (tp !== '' || tm !== '') {
        if (tp === '' || tm === '') throw new Error('Para el precio al por mayor indica el precio y desde cuántas unidades aplica.');
        if (!/^\d+$/.test(tm) || Number(tm) < 2) throw new Error('La cantidad al por mayor debe ser un número entero desde 2.');
        const tc = toCents(tp);
        if (tc > inv.priceCents) throw new Error('El precio al por mayor no puede ser mayor que el precio por unidad.');
        inv.tiers = [{ min: Number(tm), priceCents: tc }];
      }
      if (map.priceLabel !== '' && value('priceLabel')) {
        const l = normalize(value('priceLabel'));
        if (l.includes('emprend')) p.priceLabel = 'emprendedor'; else if (l.includes('mayor')) p.priceLabel = 'mayorista';
        else throw new Error('El nombre del precio debe ser mayorista o emprendedor.');
      }
      inv.enabled = true;
      if (map.stock !== '') { const s = value('stock'); if (s !== '' && !/^\d+$/.test(s)) throw new Error('Existencia inválida.'); inv.stock = s === '' ? null : Number(s); }
      p._image = sheet.images[idx + 2] || null;
      result.push(p);
    } catch (e) { errors.push(`Fila ${idx + 2}: ${(e as Error).message}`); }
  });
  if (result.length > 500) errors.push('Divide el archivo en lotes de hasta 500 filas.');
  return { result, errors };
}
