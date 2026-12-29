import { cart, lineKey, unitsByProduct } from '@/entities/cart';
import { hasVariants, inventoryOf, leftOf, minQtyOf, type Product } from '@/entities/product';
import { toast } from '@/shared/model/toast';

/** Agrega unidades a la cotización validando cantidad y existencias de la sucursal. Devuelve si se agregó. */
export function addToQuote(p: Product, branchId: string, qty: number, variant?: string) {
  const v = inventoryOf(p, branchId);
  if (!v?.enabled || !Number.isInteger(qty) || qty < 1 || qty > 999999) { toast('Selecciona una cantidad válida.'); return false; }
  if (hasVariants(p) && variant === undefined) { toast('Elige color o talla.'); return false; }
  const inCart = unitsByProduct(cart.get())[p.id] || 0, key = lineKey(p.id, variant), left = leftOf(p, branchId, cart.qty(key), variant);
  // Con colores y tallas, la compra mínima se completa entre varias líneas y se revisa en la cotización.
  if (variant === undefined && inCart + qty < minQtyOf(p)) { toast(`La compra mínima de ${p.name} es de ${minQtyOf(p)} unidades.`); return false; }
  if (left !== null && qty > left) { toast(`Quedan ${left} unidades disponibles.`); return false; }
  cart.add(key, qty);
  toast('Artículo agregado a tu cotización.');
  return true;
}
