import { api, downloadBlob } from '@/shared/api';
import type { BuyerDetails, SavedQuote } from '@/entities/quote';

type Input = { branchId: string; items: { id: number; qty: number }[]; notes?: { id: number; text: string }[] };
// La misma selección no se guarda dos veces mientras el catálogo no cambie.
let last: (SavedQuote & { fingerprint: string; catalogVersion: number }) | null = null;

/** Envía la solicitud a administración, sin depender de mensajería externa. */
export async function saveQuote(input: Input & { customer: BuyerDetails }) {
  const latest = await api<{ config: { version: number } }>('catalog');
  const fingerprint = JSON.stringify(input);
  const saved = last && last.fingerprint === fingerprint && last.catalogVersion === latest.config.version
    ? last
    : { ...(await api<SavedQuote>('quotes', input)), fingerprint, catalogVersion: latest.config.version };
  last = saved;
  return saved;
}

/** El PDF de una selección sin enviar es un borrador; no crea solicitudes. */
export async function downloadQuote(input: Input, saved: SavedQuote | null) {
  const response = saved
    ? await api<Response>(`quotes/${saved.id}/pdf`, undefined, { method: 'POST', headers: { 'X-Quote-Token': saved.token }, raw: true })
    : await api<Response>('quote-preview/pdf', input, { raw: true });
  downloadBlob(await response.blob(), saved ? `RPM-${saved.id.slice(0, 8)}.pdf` : 'RPM-borrador.pdf');
}
