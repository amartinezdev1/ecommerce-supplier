'use client';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { useCart } from '@/entities/cart';
import { branchWhatsapp } from '@/entities/branch';
import { availText, baseCents, bestSaving, leftOf, minQtyOf, tiersOf, type Product } from '@/entities/product';
import { BuyBox, QuantityLadder, clampQty, useCardQtys } from '@/features/add-to-quote';
import { FavoriteButton } from '@/features/toggle-favorite';
import { Photo } from '@/shared/ui';
import { moneyCents } from '@/shared/lib/format';
import { routes } from '@/shared/config/routes';

/** Tarjeta mayorista: escalera de precios por cantidad, cantidad editable y disponibilidad restante. */
export function ProductCard({ product: p }: { product: Product }) {
  const { branchId, branch } = useCatalog();
  const inCart = useCart()[p.id] || 0;
  // Compra mínima pendiente: lo que falta para llegar al mínimo, contando lo que ya está en la selección.
  const min = Math.max(1, minQtyOf(p) - inCart);
  const chosen = useCardQtys()[p.id] || min;
  const ts = tiersOf(p, branchId), left = leftOf(p, branchId, inCart), q = clampQty(chosen, left, min);
  const [avail, tone] = availText(p, branchId, inCart);
  const best = bestSaving(p, branchId);
  const volumeUrl = branchWhatsapp(branch, `Hola, quiero consultar precio mayorista de ${p.name}${p.sku ? ` (${p.sku})` : ''}.`);

  return (
    <article className="r7-card" data-card={p.id}>
      <div className="r7-card-media">
        <Link className="r7-card-photo" aria-label={`Ver ${p.name}`} href={routes.product(p)}><Photo src={p.photo} label={p.name} /></Link>
        {ts.length > 0 && (p.priceLabel === 'emprendedor'
          ? <span className="r7-card-tag is-emp"><Star size={16} aria-hidden />Ideal para emprendedores</span>
          : <span className="r7-card-tag">Precio mayorista</span>)}
        {best > 0 && <span className="r7-card-off">{ts.length > 1 ? `Hasta −${best}%` : `−${best}% desde ${ts[0].min} u.`}</span>}
        <FavoriteButton id={p.id} name={p.name} />
      </div>
      <div className="r7-card-body">
        <p className="r7-card-meta"><span>{p.cat}</span><span className={`r7-avail is-${tone}`}>{avail}</span></p>
        <h3><Link href={routes.product(p)}>{p.name}</Link></h3>
        {p.description && <p className="r7-card-desc">{p.description}</p>}
        {ts.length ? <QuantityLadder product={p} branchId={branchId} q={q} left={left} min={min} /> : (
          <>
            <p className="r7-unit"><span>Precio por unidad</span><b>{moneyCents(baseCents(p, branchId))}</b></p>
            <p className="r7-ask">¿Compras por volumen? {volumeUrl
              ? <a href={volumeUrl} target="_blank" rel="noopener">Consulta precio mayorista</a>
              : 'Consulta precio mayorista en tu sucursal.'}</p>
          </>
        )}
        <p className="r7-card-incart">{inCart ? `${inCart} en tu cotización` : minQtyOf(p) > 1 ? `Compra mínima: ${minQtyOf(p)} unidades` : ''}</p>
        <BuyBox product={p} branchId={branchId} q={q} left={left} min={min} name={p.name} />
      </div>
    </article>
  );
}
