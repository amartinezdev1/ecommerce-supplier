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
  /** Precio pactado por RPM, distinto del publicado. */
  special?: boolean;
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
  /** Día de retiro, AAAA-MM-DD. */
  pickupDate?: string | null;
  /** Se confirmó al enviarla, sin revisión de RPM. */
  autoConfirmed?: boolean;
  /** Registrada por el equipo en el mostrador. */
  source?: 'tienda';
  /** Líneas que el equipo ya separó. */
  picked?: string[];
  original?: Calculation & { customer?: BuyerDetails };
  changes?: { action: 'amended' | 'cancelled'; reason: string; createdAt: string; by?: 'equipo'; previous?: Calculation & { customer?: BuyerDetails }; totalCents?: number }[];
  /** Notas del cliente por producto. */
  notes?: { id: number; name: string; text: string }[];
  createdAt: string; status?: string; units?: number;
  /** Número corto y correlativo. */
  number?: number;
  /** Historia de estados. */
  events?: { status: string; at: string; by: 'cliente' | 'equipo' }[];
  deliveredOn?: string;
  branch: { id: string; name: string };
};

/** Lo que espera una respuesta de RPM y los pasos de un pedido confirmado (igual que lib/server/orders.mjs). */
export const pendingStatuses = ['solicitud', 'en revisión', 'cambios solicitados', 'contactado'];
export const orderStatuses = ['aceptada', 'en preparación', 'lista para retirar'];
/** Ya es un pedido (o lo fue, si se canceló después de confirmarse). */
export const isOrder = (q: SavedQuote) => orderStatuses.includes(q.status || '') || q.status === 'entregada' || (q.status === 'cancelada' && !!q.events?.some(e => e.status === 'aceptada'));
/** "#1043"; las cotizaciones sin número usan el inicio de su identificador. */
export const refOf = (q: Pick<SavedQuote, 'id' | 'number'>) => `#${q.number ?? q.id.slice(0, 8).toUpperCase()}`;
/** Página de la cotización o del pedido en el panel. */
export const adminHref = (q: SavedQuote) => `/admin/${isOrder(q) ? 'pedidos' : 'cotizaciones'}/${q.id}`;
/** Estado como se muestra al equipo y su tono (sin tono si no pide atención). */
export const statusTag = (q: SavedQuote): [string, ('y' | 'b' | 'g' | 'k')?] => ({
  'solicitud': ['Por responder', 'y'], 'en revisión': ['En revisión', 'y'], 'contactado': ['Contactado', 'y'], 'cambios solicitados': ['Pidió un cambio', 'b'],
  'oferta disponible': ['Enviada'], 'rechazada': ['Rechazada'], 'cerrado': ['Cerrada'], 'cancelada': ['Cancelado', 'k'],
  'aceptada': ['Por preparar', 'y'], 'en preparación': ['Preparando', 'b'], 'lista para retirar': ['Listo para retirar', 'g'], 'entregada': ['Entregado'],
} as Record<string, [string, ('y' | 'b' | 'g' | 'k')?]>)[q.status || ''] || [q.status || 'Sin estado'];
const eventLabels: Record<string, string> = {
  'solicitud': 'Cotización recibida', 'en revisión': 'En revisión', 'contactado': 'Se contactó al cliente', 'cambios solicitados': 'El cliente pidió un cambio', 'oferta disponible': 'Propuesta enviada',
  'rechazada': 'El cliente rechazó la propuesta', 'cerrado': 'Cerrada sin propuesta', 'aceptada': 'Pedido confirmado', 'en preparación': 'En preparación', 'lista para retirar': 'Listo para retirar', 'entregada': 'Entregado y cobrado', 'cancelada': 'Cancelado',
};
/** Actividad de la más reciente a la más antigua. */
export function activityOf(q: SavedQuote): { text: string; at: string; i: number }[] {
  const events = (q.events || []).map(e => ({ text: e.status === 'cancelada' ? `Cancelado por ${e.by === 'cliente' ? 'el cliente' : 'el equipo'}` : e.status === 'aceptada' && q.autoConfirmed ? 'Pedido confirmado al instante' : eventLabels[e.status] || e.status, at: e.at }));
  const edits = (q.changes || []).filter(c => c.action === 'amended').map(c => ({ text: `El cliente corrigió la cotización: ${c.reason}`, at: c.createdAt }));
  const first = events.some(e => e.at.slice(0, 16) === q.createdAt.slice(0, 16)) ? [] : [{ text: 'Cotización recibida', at: q.createdAt }];
  return [...events, ...edits, ...first].map((e, i) => ({ ...e, i })).sort((a, b) => b.at.localeCompare(a.at) || b.i - a.i);
}
