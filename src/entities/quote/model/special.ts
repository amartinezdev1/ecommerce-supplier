/** Solicitud de precio especial enviada desde la página de un producto. */
export type SpecialRequest = { id: number; product: string; sku: string; qty: number; targetCents: number | null; details: string; contact: string; status: string; createdAt: string };
export const specialHref = (r: Pick<SpecialRequest, 'id'>) => `/admin/cotizaciones/precio-${r.id}`;
