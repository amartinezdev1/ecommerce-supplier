import type { Faq, Product } from '@/entities/product';
import type { Branch } from '@/entities/branch';

export type Rule = { type: 'units' | 'mixed' | 'spend'; name: string; threshold: number; discountBps: number; enabled: boolean; branchId?: string | null };
export type StoreConfig = { demo: boolean; branches: Branch[]; rules: Rule[]; taxBps: number | null; version: number;
  /** Preguntas frecuentes generales de la tienda. */
  faq?: Faq[] };
export type Catalog = { config: StoreConfig; products: Product[]; popular: { id: number; units: number }[]; initialized: boolean };
