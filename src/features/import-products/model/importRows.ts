import type { Branch } from '@/entities/branch';
import { hasVariants, variantKey, type Product } from '@/entities/product';
import { toCents } from '@/shared/lib/cents';
import { normalize } from '@/shared/lib/format';
import type { Workbook } from '../lib/readWorkbook';

export const columns: [string, string][] = [
  ['sku', 'Código'], ['name', 'Nombre'], ['cat', 'Categoría'], ['price', 'Precio por unidad ($)'], ['tierPrice', 'Precio al por mayor ($)'],
  ['tierMin', 'Mayor desde (unidades)'], ['priceLabel', 'Nombre del precio (mayorista o emprendedor)'], ['stock', 'Existencias'],
  ['color', 'Color'], ['size', 'Talla'], ['description', 'Descripción'], ['photo', 'Foto (enlace HTTPS)'],
];
/** Reconoce columnas por su encabezado, aunque se llamen distinto (p. ej. "Precio emprendedor"). */
const patterns: Record<string, RegExp> = {
  sku: /c[oó]digo|sku|code/i, name: /nombre|producto|art[ií]culo/i, cat: /categor/i,
  price: /^(?!.*(mayor|emprendedor|mayoreo)).*(precio|price)/i,
  tierPrice: /(precio|price).*(mayor|emprendedor|mayoreo)|(mayor|emprendedor|mayoreo).*(precio|price)/i,
  tierMin: /m[ií]nim|desde|unidades.*mayor|mayor.*(unidades|cantidad)/i, priceLabel: /nombre del precio|tipo de precio|etiqueta/i,
  stock: /^(?!.*(m[ií]nim|mayor)).*(existencia|stock|cantidad)/i, description: /descrip/i, photo: /foto|imagen|photo/i,
  color: /colou?r/i, size: /talla|tama[ñn]o|size/i,
};
/** Tono aproximado para los colores más comunes; se puede ajustar al editar el artículo. */
const tones: Record<string, string> = { negro: '#191919', blanco: '#ffffff', gris: '#a9b0b5', rojo: '#c62828', azul: '#1f4fa3', celeste: '#7db9e8', verde: '#5c6a42', amarillo: '#f2c230', naranja: '#ef7d22', rosado: '#efa3b8', rosa: '#efa3b8', morado: '#6b3fa0', lila: '#b79ad6', cafe: '#6f4a2f', marron: '#6f4a2f', beige: '#e3d3b8', vino: '#6d1f2c' };
export type Mapping = Record<string, string>;
export const guessMapping = (headers: string[]): Mapping =>
  Object.fromEntries(columns.map(([key]) => { const i = headers.findIndex(h => patterns[key].test(h || '')); return [key, i < 0 ? '' : String(i)]; }));

export type ImportRow = Product & { _image?: { bytes: Blob; type: string } | null };

/**
 * Convierte las filas de la hoja en artículos (crear o actualizar en la sucursal elegida), con errores por fila.
 * Un artículo con colores o tallas ocupa una fila por combinación, todas con el mismo código.
 */
export function buildRows(book: Workbook, sheetIndex: number, map: Mapping, branchId: string, existing: Product[], branches: Branch[]) {
  const sheet = book.sheets[sheetIndex];
  if (map.sku === '' || map.name === '' || map.price === '') throw new Error('Relaciona código, nombre y precio.');
  const result: ImportRow[] = [], errors: string[] = [], seen = new Set<string>(), bySku = new Map<string, ImportRow>();
  sheet.rows.slice(1).forEach((row, idx) => {
    if (!row.some(x => String(x || '').trim())) return;
    try {
      const value = (k: string) => (map[k] === '' ? '' : String(row[Number(map[k])] ?? '').trim());
      const sku = value('sku');
      const color = map.color ? value('color') : '', size = map.size ? value('size') : '', combo = color || size ? variantKey({ color, size }) : '';
      const earlier = bySku.get(sku);
      if (!sku || seen.has(`${sku}\n${combo}`) || (earlier && (!combo || !hasVariants(earlier)))) throw new Error('Código vacío o repetido.');
      if (earlier && (!!earlier.colors?.length !== !!color || !!earlier.sizes?.length !== !!size)) throw new Error('Completa color y talla en todas las filas de este código.');
      const found = existing.find(p => p.sku === sku);
      const p: ImportRow = earlier ? structuredClone({ ...earlier, _image: undefined }) : found ? structuredClone(found) : {
        id: 0, sku, name: '', cat: 'Sin categoría', description: '', photo: 'p1', active: true,
        inventory: Object.fromEntries(branches.map(b => [b.id, { enabled: false, stock: null, priceCents: 0, tiers: [] }])),
      };
      if (!found && !earlier) delete (p as Partial<Product>).id;
      p.name = value('name'); if (!p.name) throw new Error('Falta el nombre.');
      if (map.cat !== '') p.cat = value('cat') || 'Sin categoría';
      if (map.description !== '') p.description = value('description');
      if (map.photo !== '' && value('photo')) { const u = new URL(value('photo')); if (u.protocol !== 'https:') throw new Error('La fotografía debe ser un enlace HTTPS.'); p.photo = u.href; }
      const inv = p.inventory[branchId];
      const price = toCents(value('price'));
      if (earlier && price !== inv.priceCents) throw new Error('El precio debe ser igual en todas las filas de este código.');
      inv.priceCents = price;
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
      if (combo) {
        // La primera fila de un artículo que no llevaba estas opciones empieza su lista de combinaciones.
        if (!earlier && (!!p.colors?.length !== !!color || !!p.sizes?.length !== !!size)) { delete p.colors; delete p.sizes; for (const v of Object.values(p.inventory)) delete v.stocks; }
        if (color && !p.colors?.some(c => c.name === color)) p.colors = [...(p.colors || []), { name: color, hex: tones[normalize(color)] || '#888888' }];
        if (size && !p.sizes?.includes(size)) p.sizes = [...(p.sizes || []), size];
        inv.stocks = { ...inv.stocks, [combo]: inv.stock };
      } else if (hasVariants(p)) throw new Error('Este artículo tiene colores o tallas: agrega esas columnas, con una fila por combinación.');
      p._image = sheet.images[idx + 2] || earlier?._image || null;
      seen.add(`${sku}\n${combo}`); bySku.set(sku, p);
      if (earlier) result[result.indexOf(earlier)] = p; else result.push(p);
    } catch (e) { errors.push(`Fila ${idx + 2}: ${(e as Error).message}`); }
  });
  if (result.length > 500) errors.push('Divide el archivo en lotes de hasta 500 filas.');
  return { result, errors };
}
