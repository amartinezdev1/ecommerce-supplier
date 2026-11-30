import { api, downloadBlob } from '@/shared/api';
import type { SavedQuote } from '@/entities/quote';

type Input = { branchId: string; items: { id: number; qty: number }[] };
// La misma selección no se guarda dos veces mientras el catálogo no cambie.
let last: (SavedQuote & { fingerprint: string; catalogVersion: number }) | null = null;

/** Guarda la cotización (solicitud) y, si se pide, descarga su PDF. */
export async function saveQuote(input: Input, download: boolean) {
  const latest = await api<{ config: { version: number } }>('catalog');
  const fingerprint = JSON.stringify(input);
  const saved = last && last.fingerprint === fingerprint && last.catalogVersion === latest.config.version
    ? last
    : { ...(await api<SavedQuote>('quotes', input)), fingerprint, catalogVersion: latest.config.version };
  last = saved;
  if (download) {
    const response = await api<Response>(`quotes/${saved.id}/pdf`, undefined, { method: 'POST', headers: { 'X-Quote-Token': saved.token }, raw: true });
    downloadBlob(await response.blob(), `RPM-${saved.id.slice(0, 8)}.pdf`);
  }
  return saved;
}
