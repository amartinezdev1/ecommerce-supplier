import { cart } from '@/entities/cart';
import { inventoryOf, minQtyOf, type Product } from '@/entities/product';
import { toast } from '@/shared/model/toast';

/** Agrega unidades a la cotización validando cantidad y existencias de la sucursal. Devuelve si se agregó. */
export function addToQuote(p: Product, branchId: string, qty: number) {
  const v = inventoryOf(p, branchId);
  if (!v?.enabled || !Number.isInteger(qty) || qty < 1 || qty > 999999) { toast('Selecciona una cantidad válida.'); return false; }
  const next = cart.qty(p.id) + qty;
  if (next < minQtyOf(p)) { toast(`La compra mínima de ${p.name} es de ${minQtyOf(p)} unidades.`); return false; }
  if (v.stock !== null && next > v.stock) { toast(`Quedan ${v.stock} unidades en esta sucursal.`); return false; }
  cart.add(p.id, qty);
  toast('Artículo agregado a tu cotización.');
  return true;
}
