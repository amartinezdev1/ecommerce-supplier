import type { Faq, Product } from '@/entities/product';
import type { Branch } from '@/entities/branch';
import type { Category } from '@/entities/category';

export type Rule = { type: 'units' | 'mixed' | 'spend'; name: string; threshold: number; discountBps: number; enabled: boolean; branchId?: string | null };
export type StoreConfig = { demo: boolean; branches: Branch[]; rules: Rule[]; taxBps: number | null; version: number;
  /** Los pedidos a precio publicado y con existencias se confirman sin revisión. */
  autoConfirm?: boolean;
  /** Categorías guardadas. En la tienda llegan siempre, solo las activas. */
  categories?: Category[];
  /** Cambios al inicio sobre los valores iniciales (lib/home.mjs). */
  home?: { order?: string[]; hidden?: string[]; featured?: number[]; text?: Record<string, Record<string, string>> };
  /** Preguntas frecuentes generales de la tienda. */
  faq?: Faq[] };
export type Catalog = { config: StoreConfig; products: Product[]; popular: { id: number; units: number }[]; initialized: boolean };
