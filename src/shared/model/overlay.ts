import { createStore } from '../lib/store';

/** Ventanas y paneles de la tienda que se abren desde cualquier parte (encabezado, tarjetas, pie). */
export type Overlay =
  | { kind: 'quote' }
  | { kind: 'product'; id: number }
  | { kind: 'account' }
  | { kind: 'help' }
  | { kind: 'about' }
  | { kind: 'message'; title: string; body: string; subtitle?: string }
  | null;

export const overlayStore = createStore<Overlay>(null);
export const openOverlay = (o: Exclude<Overlay, null>) => overlayStore.set(o);
export const closeOverlay = () => overlayStore.set(null);

/** Panel de sucursales del encabezado. */
export const branchPanelStore = createStore(false);
