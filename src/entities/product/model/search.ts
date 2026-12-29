import { normalize } from '@/shared/lib/format';
import type { Product } from './types';

const wordsOf = (s: string) => normalize(s).split(/[^a-z0-9ñ]+/).filter(Boolean);

/** Hasta una letra de diferencia (cambiada, sobrante, faltante o dos invertidas). */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
/** La palabra escrita, aunque esté incompleta y tenga un error, se parece al inicio de `word`. */
const nearStart = (typed: string, word: string) => typed.length > 3 && [-1, 0, 1].some(d => near(typed, word.slice(0, typed.length + d)));

/**
 * Busca por nombre, categoría y código; cada palabra escrita debe aparecer. Primero lo que coincide al inicio del nombre.
 * Solo si no hay coincidencias tolera un error de escritura por palabra.
 */
export function searchProducts(products: Product[], query: string): Product[] {
  const typed = wordsOf(query);
  if (!typed.length) return [];
  const score = (p: Product) => {
    const name = normalize(p.name), names = wordsOf(p.name), all = normalize(`${p.name} ${p.cat} ${p.sku}`);
    // Una sola letra solo cuenta al inicio de una palabra.
    if (!typed.every(t => (t.length > 1 ? all.includes(t) : ` ${all}`.includes(` ${t}`)))) return 0;
    if (name.startsWith(typed.join(' '))) return 4;
    if (typed.every(t => names.some(n => n.startsWith(t)))) return 3;
    return typed.some(t => name.includes(t)) ? 2 : 1;
  };
  const found = products.map(p => ({ p, s: score(p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.p);
  if (found.length) return found;
  return products.filter(p => {
    const words = wordsOf(`${p.name} ${p.cat} ${p.sku}`);
    return typed.every(t => words.some(w => w.includes(t) || nearStart(t, w)));
  });
}
