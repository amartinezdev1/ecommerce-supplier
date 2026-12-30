/** Paso siguiente de cada estado del pedido, y el anterior por si se marcó por error. */
export const steps: Record<string, { title: string; hint: string; next: string; label: string; done: string; back?: string }> = {
  'aceptada': { title: 'Falta prepararlo', hint: 'Separa los productos antes del día de retiro.', next: 'en preparación', label: 'Empezar a preparar', done: 'Pedido en preparación.' },
  'en preparación': { title: 'Separando productos', hint: '', next: 'lista para retirar', label: 'Marcar como listo', done: 'Pedido listo para retirar.', back: 'aceptada' },
  'lista para retirar': { title: 'Listo para retirar', hint: 'Cobra al entregarlo.', next: 'entregada', label: 'Entregado y cobrado', done: 'Venta terminada.', back: 'en preparación' },
};
