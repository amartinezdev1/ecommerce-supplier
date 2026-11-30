export type Tier = { min: number; priceCents: number };
export type Inventory = { priceCents: number; stock: number | null; enabled: boolean; tiers: Tier[] };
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
  inventory: Record<string, Inventory>;
};
