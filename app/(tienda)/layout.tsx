import type { ReactNode } from 'react';
import { CatalogUnavailable, StoreShell } from '@/core/StoreShell';
import { loadCatalog } from '@/server/catalog';
import { savedBranch } from '@/server/branch';

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const catalog = await loadCatalog();
  if (!catalog) return <CatalogUnavailable />;
  return <StoreShell catalog={catalog} branch={await savedBranch(catalog)}>{children}</StoreShell>;
}
