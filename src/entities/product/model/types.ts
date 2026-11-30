export type Tier = { min: number; priceCents: number };
export type Inventory = { priceCents: number; stock: number | null; enabled: boolean; tiers: Tier[] };
export type Spec = { label: string; value: string };
export type Faq = { q: string; a: string };
export type PriceLabel = 'mayorista' | 'emprendedor';
export type Product = {
  id: number;
  version?: number;
  sku: string;
  name: string;
  cat: string;
  description?: string;
  photo: string;
  active: boolean;
  priceLabel?: PriceLabel;
  /** Ficha técnica: pares dato / valor. */
  specs?: Spec[];
  /** Preguntas propias del producto (se muestran antes de las generales de la tienda). */
  faq?: Faq[];
  inventory: Record<string, Inventory>;
};
