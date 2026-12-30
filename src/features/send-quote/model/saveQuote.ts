import { api, downloadBlob } from '@/shared/api';
import type { BuyerDetails, SavedQuote } from '@/entities/quote';

type Input = { branchId: string; items: { id: number; qty: number }[]; notes?: { id: number; text: string }[] };

/** Envía la solicitud a administración, sin depender de mensajería externa. */
export const saveQuote = (input: Input & { customer: BuyerDetails; pickupDate: string; review: boolean }) => api<SavedQuote>('quotes', input);

/** El PDF de una selección sin enviar es un borrador; no crea solicitudes. */
export async function downloadQuote(input: Input) {
  const response = await api<Response>('quote-preview/pdf', input, { raw: true });
  downloadBlob(await response.blob(), 'RPM-borrador.pdf');
}
