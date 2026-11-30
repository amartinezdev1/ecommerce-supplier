import { cookies } from 'next/headers';
// Solo la constante: el índice de la entidad también exporta componentes de cliente.
import { BRANCH_COOKIE } from '@/entities/catalog/model/constants';
import type { Catalog } from '@/entities/catalog';

/** Sucursal guardada en la cookie (índice dentro del catálogo), o null si no hay. */
export async function savedBranch(catalog: Catalog): Promise<number | null> {
  const id = (await cookies()).get(BRANCH_COOKIE)?.value;
  if (!id) return null;
  const index = catalog.config.branches.findIndex(b => b.id === decodeURIComponent(id));
  return index >= 0 ? index : null;
}
