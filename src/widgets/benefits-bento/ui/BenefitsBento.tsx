'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, Boxes, Check, CircleCheck, ClipboardList, Heart, MapPin, Minus, MonitorSmartphone, Plus, Store } from 'lucide-react';
import { useCatalog, useListedProducts } from '@/entities/catalog';
import { useFavorites } from '@/entities/favorite';
import { unitPrice } from '@/entities/product';
import { useChangeBranch } from '@/features/change-branch';
import { routes } from '@/shared/config/routes';
import { money } from '@/shared/lib/format';
import { openOverlay } from '@/shared/model/overlay';

function Tile({ area, icon, title, text, visual, cta, hasCta = true }: { area: string; icon: ReactNode; title: string; text: string; visual: ReactNode; cta: ReactNode; hasCta?: boolean }) {
  return (
    <article className={`r7-tile r7-tile-${area}${hasCta ? ' r7-has-cta' : ''}`}>
      <div className="r7-tile-visual" aria-hidden="true">{visual}</div>
      <div className="r7-tile-body"><span className="r7-tile-icon">{icon}</span><h3>{title}</h3>{text && <p>{text}</p>}{cta}</div>
    </article>
  );
}
const CtaLink = ({ href, children }: { href: string; children: ReactNode }) => <Link className="r7-tile-cta rpm-link" href={href}>{children} <ArrowRight size={16} aria-hidden /></Link>;

/** Bento de beneficios: cada tarjeta muestra el beneficio con datos reales de la sucursal activa. */
export function BenefitsBento() {
  const { config, branchId, branchIndex } = useCatalog();
  const items = useListedProducts();
  const favCount = useFavorites().length;
  const change = useChangeBranch();
  const branch = config.branches[branchIndex]?.name || 'RPM';
  const sample = items.slice(0, 3), qty = [12, 3, 1];
  const sum = sample.reduce((s, p, i) => s + unitPrice(p, branchId) * qty[i], 0);
  const first = sample[0];

  const quote = (
    <div className="r7-quote-sheet">
      <div className="r7-quote-head"><span>Cotización · {branch}</span><small>Ejemplo</small></div>
      <ul>{sample.length ? sample.map((p, i) => <li key={p.id}><span>{qty[i]} × {p.name}</span><b>{money(unitPrice(p, branchId) * qty[i])}</b></li>)
        : [0, 1, 2].map(i => <li key={i}><span className="r7-skeleton" /></li>)}</ul>
      {sample.length > 0 && <div className="r7-quote-total"><span>Total</span><b>{money(sum)}</b></div>}
    </div>
  );
  const fav = <div className="r7-fav"><Heart size={16} /><span><b id="r7-fav-count">{favCount}</b><small>{favCount === 1 ? 'guardado' : 'guardados'}</small></span></div>;
  const online = (
    <div className="r7-web">
      <div className="r7-web-bar"><span /><span /><span /></div>
      <div className="r7-web-row"><span className="r7-web-name">{first ? first.name : 'Producto'}<small>{first ? `${money(unitPrice(first, branchId))} c/u` : 'Precio por unidad'}</small></span><span className="r7-web-qty"><Minus size={16} /><b>12</b><Plus size={16} /></span></div>
      <span className="r7-web-add">Agregar a cotización</span>
      <span className="r7-web-toast"><Check size={16} /> Agregado a tu cotización</span>
    </div>
  );
  const reel = <div className="r7-reel"><span className="r7-reel-window"><span className="r7-reel-strip"><span>1</span><span>12</span><span>100</span><span>1</span></span></span><small>unidades</small></div>;
  const branches = (
    <div className="r7-branches" role="group" aria-label="Elegir sucursal">
      {config.branches.map((b, i) => (
        <button key={b.id} className="r7-branch" aria-pressed={i === branchIndex} onClick={() => change(i)}>
          {i === branchIndex ? <CircleCheck size={16} aria-hidden /> : <MapPin size={16} aria-hidden />}<span>{b.name}</span>
        </button>
      ))}
    </div>
  );

  return (
    <section className="r7-bento" aria-labelledby="r7-bento-title">
      <div className="r7-bento-head"><p className="r7-hero-kicker">Por qué comprar en RPM</p><h2 id="r7-bento-title">Cotiza, elige y retira en tu sucursal.</h2></div>
      <div className="r7-bento-grid">
        <Tile area="quote" icon={<ClipboardList size={16} />} title="Cotización clara" text="Conoce tu inversión antes de comprar: precio por unidad, cantidades y total." visual={quote} cta={<CtaLink href={routes.shop}>Explorar productos</CtaLink>} />
        <Tile area="branch" icon={<Store size={16} />} title="Retiro en tienda" text="Elige tu sucursal: cada una tiene sus propios precios y existencias." visual={null} cta={branches} hasCta={false} />
        <Tile area="bulk" icon={<Boxes size={16} />} title="Al mayor y al detal" text="Compra una pieza o por volumen. Algunos productos tienen precio por cantidad." visual={reel} cta={<CtaLink href={routes.offers}>Ver precios por cantidad</CtaLink>} />
        <Tile area="favs" icon={<Heart size={16} />} title="Guarda tus favoritos" text="Marca con el corazón lo que te interesa y encuéntralo rápido." visual={fav} cta={<CtaLink href={routes.favorites}>Ver mis favoritos</CtaLink>} />
        <Tile area="online" icon={<MonitorSmartphone size={16} />} title="Cotiza en línea" text="Arma tu cotización desde la web, a cualquier hora: elige productos y cantidades, descárgala en PDF o envíala a tu sucursal." visual={online}
          cta={<button className="r7-tile-cta" onClick={() => openOverlay({ kind: 'quote' })}>Ir a mi cotización <ArrowRight size={16} aria-hidden /></button>} />
      </div>
    </section>
  );
}
