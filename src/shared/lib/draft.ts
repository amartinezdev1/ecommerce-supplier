/**
 * Borrador guardado en el navegador (localStorage "rpm-draft-v1"), compatible con la tienda anterior:
 * conserva cotización, favoritos y sucursal de los clientes que ya la usaban.
 */
const KEY = 'rpm-draft-v1';
export type Draft = { version: 5; branch: number; cart: Record<string, number>; favorites: number[] };

export function readDraft(): Partial<Draft> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || raw.version !== 5) return {};
    const cart: Record<string, number> = {};
    if (raw.cart && typeof raw.cart === 'object')
      for (const [id, value] of Object.entries(raw.cart)) {
        const q = Number(value);
        if (/^\d+$/.test(id) && Number.isInteger(q) && q > 0 && q <= 999999) cart[id] = q;
      }
    const favorites = Array.isArray(raw.favorites) ? raw.favorites.filter((x: unknown) => Number.isInteger(x)) : [];
    return { branch: Number.isInteger(raw.branch) ? raw.branch : 0, cart, favorites };
  } catch {
    return {};
  }
}

export function writeDraft(patch: Partial<Draft>) {
  try {
    const current = JSON.parse(localStorage.getItem(KEY) || 'null') || {};
    localStorage.setItem(KEY, JSON.stringify({ ...current, ...patch, version: 5 }));
  } catch {
    /* almacenamiento no disponible */
  }
}
