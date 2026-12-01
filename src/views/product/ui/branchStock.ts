import { inventoryOf, type Product } from '@/entities/product';

/** Existencias del producto en una sucursal: [texto, hay unidades]. */
export function branchStock(p: Product, branchId: string): [string, boolean] {
  const v = inventoryOf(p, branchId);
  if (!p.active || !v?.enabled) return ['No disponible', false];
  if (v.stock === null) return ['Por confirmar', true];
  return v.stock > 0 ? [`${v.stock} disponibles`, true] : ['Agotado', false];
}

/** Primera otra sucursal donde el producto sí tiene unidades (o existencia por confirmar). */
export function otherBranchWithStock(p: Product, branches: { id: string }[], currentId: string) {
  const i = branches.findIndex(b => b.id !== currentId && branchStock(p, b.id)[1]);
  return i < 0 ? null : i;
}
