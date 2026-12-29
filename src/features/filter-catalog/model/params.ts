import type { PriceKind } from '@/entities/product';
import { emptyFilters, type Filters } from './filters';
import { sortLabels, type SortKey } from './sort';

const kinds: PriceKind[] = ['mayorista', 'emprendedor', 'unidad'];
const whole = (v: string | null, max: number) => (v && /^\d{1,7}$/.test(v) && Number(v) <= max ? Number(v) : null);

/** Lee filtros y orden de la dirección (?llevo=12&tipo=mayorista&min=10&max=50&existencias=1&orden=price-asc). Ignora valores inválidos. */
export function readFilters(params: { get: (key: string) => string | null }): { filters: Filters; sort: SortKey } {
  const type = params.get('tipo')?.split(',') || [], order = params.get('orden');
  return {
    filters: {
      ...emptyFilters,
      need: whole(params.get('llevo'), 999999) ?? 0,
      priceKinds: kinds.filter(k => type.includes(k)),
      minPrice: whole(params.get('min'), 1000000),
      maxPrice: whole(params.get('max'), 1000000),
      stockKinds: params.get('existencias') === '1' ? ['existencia'] : [],
    },
    sort: order && Object.hasOwn(sortLabels, order) ? (order as SortKey) : 'recommended',
  };
}

/** Escribe filtros y orden sobre `current`, conservando los demás parámetros (por ejemplo, la búsqueda). Devuelve "" o "?…". */
export function writeFilters(f: Filters, sort: SortKey, current = '') {
  const params = new URLSearchParams(current);
  const set = (key: string, value: string | number | null) => { if (value) params.set(key, String(value)); else params.delete(key); };
  set('llevo', f.need);
  set('tipo', f.priceKinds.join(','));
  set('min', f.minPrice);
  set('max', f.maxPrice);
  set('existencias', f.stockKinds.includes('existencia') ? 1 : null);
  set('orden', sort === 'recommended' ? null : sort);
  const text = params.toString();
  return text ? `?${text}` : '';
}
