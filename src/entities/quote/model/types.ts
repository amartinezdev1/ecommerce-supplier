/** Resultado de POST /api/calculate (y base de una cotización guardada). */
export type QuoteLine = {
  id: number;
  /** Línea del carrito: "7" o "7:Gris|M". Las solicitudes antiguas no la tienen (ver `lineKeyOf`). */
  key?: string; variant?: string;
  /** Color y talla para mostrar: "Gris · M". */
  option?: string;
  sku: string; name: string; cat: string; qty: number; photo: string;
  /** Unidades que cuentan para el escalón (con escalón por categoría, las de toda la categoría). */
  tierQty: number; pooled: boolean; minQty: number;
  baseCents: number; unitCents: number; lineCents: number; tier: number | null;
  next: { min: number; priceCents: number; remaining: number } | null; stock: number | null;
};
export const lineKeyOf = (l: QuoteLine) => l.key ?? String(l.id);
export const lineName = (l: QuoteLine) => (l.option ? `${l.name} · ${l.option}` : l.name);
export type Calculation = {
  valid: boolean; demo?: boolean; issues: { id: number; key: string; message: string }[]; lines: QuoteLine[];
  subtotalCents: number; discountCents: number; rule?: string; savingsCents: number; taxCents: number | null; totalCents: number;
};
export type BuyerType = 'particular' | 'emprendedor' | 'empresa';
export const buyerTypeLabels: Record<BuyerType, string> = { particular: 'Particular / minorista', emprendedor: 'Emprendedor', empresa: 'Empresa' };
export type BuyerDetails = { type: BuyerType; name: string; business: string; ruc: string; email: string; phone: string };
export type SavedQuote = Calculation & {
  id: string; token: string; customer?: BuyerDetails;
  proposal?: { version: number; message: string; validUntil: string; publishedAt: string; calculation: Calculation };
  buyerResponse?: { action: 'accept' | 'changes' | 'reject'; message: string; version: number; createdAt: string };
  quoteVersion?: number;
  original?: Calculation & { customer?: BuyerDetails };
  changes?: { action: 'amended' | 'cancelled'; reason: string; createdAt: string; previous?: Calculation & { customer?: BuyerDetails }; totalCents?: number }[];
  /** Notas del cliente por producto. */
  notes?: { id: number; name: string; text: string }[];
  createdAt: string; status?: string; units?: number;
  branch: { id: string; name: string };
};
