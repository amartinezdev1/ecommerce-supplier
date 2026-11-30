/** Resultado de POST /api/calculate (y base de una cotización guardada). */
export type QuoteLine = {
  id: number; sku: string; name: string; qty: number; photo: string;
  baseCents: number; unitCents: number; lineCents: number; tier: number | null;
  next: { min: number; priceCents: number; remaining: number } | null; stock: number | null;
};
export type Calculation = {
  valid: boolean; demo?: boolean; issues: { id: number; message: string }[]; lines: QuoteLine[];
  subtotalCents: number; discountCents: number; rule?: string; savingsCents: number; taxCents: number | null; totalCents: number;
};
export type SavedQuote = Calculation & {
  id: string; token: string; whatsappUrl: string; createdAt: string; status?: string; units?: number;
  branch: { id: string; name: string };
};
