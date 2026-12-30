import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import type { SavedQuote } from './types';

/** Número para wa.me. Los de 8 dígitos (o 7, fijos) son de Panamá. */
export function whatsappNumber(phone?: string) {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.length < 7 ? '' : digits.length <= 8 ? '507' + digits : digits;
}
/** Enlace privado nuevo para que el cliente vea su pedido. Los anteriores siguen funcionando. */
export async function customerLink(id: string, token?: string) {
  const access = token || (await api<{ token: string }>('admin/quote-link', { id })).token;
  return `${location.origin}${routes.quoteTracking(id)}#acceso=${encodeURIComponent(access)}`;
}
/**
 * Abre WhatsApp con un mensaje para el cliente. Hay que llamarla al hacer clic: la pestaña se abre antes de esperar al
 * servidor, porque si no el navegador la bloquea.
 */
export function whatsappTab() {
  const tab = window.open('', '_blank');
  if (tab) tab.opener = null;
  return {
    async send(quote: Pick<SavedQuote, 'id' | 'customer'>, text: (link: string) => string, token?: string) {
      try {
        const url = `https://wa.me/${whatsappNumber(quote.customer?.phone)}?text=${encodeURIComponent(text(await customerLink(quote.id, token)))}`;
        if (tab) tab.location.href = url; else location.href = url;
      } catch (e) { tab?.close(); throw e; }
    },
    close() { tab?.close(); },
  };
}
