'use client';
import { choicesOf, leftOf, variantKey, type Choice, type Product } from '@/entities/product';

const inStock = (p: Product, branchId: string, c: Choice) => leftOf(p, branchId, 0, variantKey(c)) !== 0;
/** Primera combinación con existencias (o la primera, si todo está agotado). */
export const firstChoice = (p: Product, branchId: string): Choice => choicesOf(p).find(c => inStock(p, branchId, c)) || choicesOf(p)[0];

/** Botones iguales que llenan la fila; con muchos valores siguen en otra (menos por fila en celular). */
const columns = (n: number, wide: number, narrow: number) => ({ ['--wide' as string]: Math.min(n, wide), ['--narrow' as string]: Math.min(n, narrow) });

/** Color y talla. Al cambiar de color se conserva la talla si queda; si no, pasa a la primera disponible. */
export function VariantPicker({ product: p, branchId, value, onChange }: { product: Product; branchId: string; value: Choice; onChange: (c: Choice) => void }) {
  const pickColor = (color: string) => {
    const same = { ...value, color };
    onChange(inStock(p, branchId, same) ? same : choicesOf(p).find(c => c.color === color && inStock(p, branchId, c)) || same);
  };
  return (
    <div className="rpm-buy-options">
      {!!p.colors?.length && (
        <fieldset>
          <legend>Color</legend>
          <div style={columns(p.colors.length, 4, 3)}>
            {p.colors.map(c => (
              <label key={c.name}>
                <input type="radio" name="rpm-color" checked={value.color === c.name} disabled={!choicesOf(p).some(x => x.color === c.name && inStock(p, branchId, x))} onChange={() => pickColor(c.name)} />
                <span><i style={{ background: c.hex }} aria-hidden />{c.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {!!p.sizes?.length && (
        <fieldset>
          <legend>Talla</legend>
          <div style={columns(p.sizes.length, 6, 4)}>
            {p.sizes.map(size => (
              <label key={size}>
                <input type="radio" name="rpm-size" checked={value.size === size} disabled={!inStock(p, branchId, { ...value, size })} onChange={() => onChange({ ...value, size })} />
                <span>{size}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
