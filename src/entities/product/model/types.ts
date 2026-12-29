export type Tier = { min: number; priceCents: number };
/** `stocks`: existencias por combinación de color y talla ("Gris|M"); en ese caso `stock` es la suma (null si alguna está por confirmar). */
export type Inventory = { priceCents: number; stock: number | null; enabled: boolean; tiers: Tier[]; stocks?: Record<string, number | null> };
export type Color = { name: string; hex: string };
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
  /** Fotos adicionales, en orden, después de la principal (máximo 8). */
  photos?: string[];
  active: boolean;
  colors?: Color[];
  sizes?: string[];
  priceLabel?: PriceLabel;
  /** Unidades mínimas por compra (sin valor = 1). */
  minQty?: number;
  /** false = no suma unidades con los demás productos de su categoría para alcanzar sus escalones. */
  mixCategory?: boolean;
  /** Ficha técnica: pares dato / valor. */
  specs?: Spec[];
  /** Preguntas propias del producto (se muestran antes de las generales de la tienda). */
  faq?: Faq[];
  inventory: Record<string, Inventory>;
};
