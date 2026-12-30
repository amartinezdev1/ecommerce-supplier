import { useMemo } from 'react';
import type { Category } from '@/entities/category';
import { homeOf } from '../../../../lib/home.mjs';
import { useCatalog } from './CatalogProvider';

/** Categorías activas, en el orden que define la administración. */
export const useCategories = (): Category[] => useCatalog().config.categories || [];
export type HomeContent = { order: string[]; hidden: string[]; featured: number[] | null; text: Record<string, Record<string, string>> };
/** Textos, fotos, orden y visibilidad del inicio y de lo que acompaña a la tienda. */
export function useHome(): HomeContent {
  const { config } = useCatalog();
  return useMemo(() => homeOf(config), [config]);
}
