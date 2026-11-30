/** "$12,50" / "12.5" -> 1250 centavos. Lanza un error si el precio no es válido. */
export function toCents(value: unknown) {
  const s = String(value ?? '').trim().replace(/^\$/, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) throw new Error('Precio inválido: ' + value);
  return Math.round(Number(s) * 100);
}
