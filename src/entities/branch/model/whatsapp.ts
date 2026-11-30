import type { Branch } from './types';
/** Enlace de WhatsApp de la sucursal con un mensaje prellenado (null si no tiene teléfono). */
export const branchWhatsapp = (branch: Branch | undefined, text: string) =>
  branch?.phone ? `https://wa.me/${branch.phone}?text=${encodeURIComponent(text)}` : null;
