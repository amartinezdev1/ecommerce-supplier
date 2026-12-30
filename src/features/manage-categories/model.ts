import { useState } from 'react';
import { useAdmin } from '@/entities/admin';
import type { Category } from '@/entities/category';
import { api } from '@/shared/api';
import { toast } from '@/shared/model/toast';
import { plural } from '@/shared/ui/panel';

/** Acciones sobre categorías, con las advertencias que corresponden según sus productos. */
export function useCategoryActions() {
  const { data, reload } = useAdmin();
  const [busy, setBusy] = useState(false);
  const countOf = (c: Pick<Category, 'name'>) => data.products.filter(p => p.cat === c.name).length;
  const run = async (path: string, body: unknown, done: string) => {
    setBusy(true);
    try { const r = await api<{ id?: string }>(path, body); await reload(); if (done) toast(done); return r; }
    catch (e) { toast((e as Error).message); await reload().catch(() => {}); return null; }
    finally { setBusy(false); }
  };
  const confirmHide = (c: Pick<Category, 'name'>) => { const n = countOf(c); return !n || window.confirm(`¿Inhabilitar ${c.name}? También se ${n === 1 ? 'ocultará su producto' : `ocultarán sus ${plural(n, 'producto', 'productos')}`} de la tienda. Al activarla vuelven a verse.`); };
  return {
    busy, countOf, confirmHide,
    toggle: (c: Category) => (c.active && !confirmHide(c) ? Promise.resolve(null) : run('admin/category', { id: c.id, category: { ...c, active: !c.active } }, c.active ? 'Categoría inhabilitada.' : 'Categoría activada.')),
    remove: (c: Category) => (window.confirm(`¿Eliminar la categoría ${c.name}? No se puede deshacer.`) ? run('admin/category-delete', { id: c.id }, 'Categoría eliminada.') : Promise.resolve(null)),
    order: (ids: string[]) => run('admin/category-order', { ids }, ''),
  };
}
