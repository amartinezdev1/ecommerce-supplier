import { CreditCard, Layers, MessageCircle, Store } from 'lucide-react';

const items = [
  [Store, 'Retiro en tienda', 'En la sucursal que elijas'],
  [Layers, 'Precios por cantidad', 'Mientras más llevas, menos pagas'],
  [CreditCard, 'Paga a cuotas', 'Con KrediYA y tu cédula'],
  [MessageCircle, 'Atención por WhatsApp', 'Te ayudamos con tu pedido'],
] as const;

/** Franja de beneficios al final de la tienda. */
export function ShopStrip() {
  return <ul className="rpm-shop-strip">{items.map(([Icon, t, d]) => <li key={t}><Icon size={16} aria-hidden /><p><b>{t}</b><span>{d}</span></p></li>)}</ul>;
}
