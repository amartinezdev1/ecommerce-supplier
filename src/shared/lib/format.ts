/** Formato de dinero de la tienda: $12.34 (dólares). */
export const money = (dollars: number) => '$' + Number(dollars || 0).toFixed(2);
/** Igual que `money`, pero recibe centavos. */
export const moneyCents = (cents: number) => money((cents || 0) / 100);
/** "1 unidad" / "6 unidades". */
export const unitsText = (n: number) => (n === 1 ? '1 unidad' : `${n} unidades`);
/** Quita acentos y pasa a minúsculas para comparar textos. */
export const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** "Hogar y decoración" -> "hogar-y-decoracion". */
export const slugify = (s: string) => normalize(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
