'use client';
import { useMemo } from 'react';
import { isListed } from '@/entities/product';
import { useCatalog } from './CatalogProvider';

/** Productos visibles en la sucursal activa (activos y habilitados). */
export function useListedProducts() {
  const { products, branchId } = useCatalog();
  return useMemo(() => products.filter(p => isListed(p, branchId)), [products, branchId]);
}
