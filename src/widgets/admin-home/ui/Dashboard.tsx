'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight, FileText, Plus, ShoppingCart, Star, type LucideIcon } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import { isLow, missingOf, stockRows, variantLabel } from '@/entities/product';
import { adminHref, refOf, specialHref, statusTag, type SavedQuote, type SpecialRequest } from '@/entities/quote';
import { api } from '@/shared/api';
import { moneyLong, unitsText } from '@/shared/lib/format';
import { longDay, shortDay } from '@/shared/lib/pickup';
import { isLate, waiting } from '@/shared/lib/waiting';
import { Avatar, Failure, Loading, PageHead, plural, Thumb } from '@/shared/ui/panel';
import { SalesCard, type DaySales } from './SalesCard';

type Summary = { today: string; waiting: SavedQuote[]; month: { key: string; orders: number; cents: number }; days: DaySales[]; best: { id: number; units: number; cents: number }[]; sent: number; reviews: number };
type Data = { summary: Summary; orders: SavedQuote[]; asked: Record<string, number>; specials: SpecialRequest[] };

/** Resumen: ventas del mes y lo que hay que atender hoy. Las tarjetas de ventas aparecen cuando ya hay entregas. */
export function Dashboard() {
  const { data, store, isVisible, counts } = useAdmin();
  const [d, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    // Se actualiza junto con los contadores del menú.
    let live = true;
    Promise.all([api<Summary>('admin/summary'), api<{ orders: SavedQuote[] }>('admin/orders'), api<{ asked: Record<string, number> }>('admin/stock'), api<SpecialRequest[]>('admin/price-requests')])
      .then(([summary, o, s, p]) => { if (live) { setData({ summary, orders: o.orders, asked: s.asked, specials: p.filter(r => r.status === 'pendiente') }); setError(''); } }).catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [counts]);
  if (!d || !counts) return error ? <><PageHead title="Resumen" /><Failure>{error}</Failure></> : <Loading />;

  const { summary, orders, asked, specials } = d, { today } = summary, pending = counts.responder + counts.especiales, hasSales = summary.days.some(x => x.cents > 0);
  const day = longDay(today), title = day[0].toUpperCase() + day.slice(1);
  const mine = orders.filter(o => o.pickupDate === today), of = (status: string) => mine.filter(o => o.status === status), ready = of('lista para retirar'), doing = of('en preparación'), todo = of('aceptada'), left = [...todo, ...doing];
  const late = orders.filter(o => !!o.pickupDate && o.pickupDate < today), uncollected = late.filter(o => o.status === 'lista para retirar'), behind = late.length - uncollected.length;
  const people = [
    ...summary.waiting.map(q => ({ key: q.id, href: adminHref(q), name: q.customer?.name || 'Sin nombre', since: q.createdAt, amount: moneyLong(q.totalCents), says: (q.status === 'cambios solicitados' && q.buyerResponse?.message) || q.notes?.[0]?.text || `${unitsText(q.lines[0]?.qty || 0)} de ${q.lines[0]?.name}${q.lines.length > 1 ? ' y otros' : ''}` })),
    ...specials.map(r => ({ key: `p${r.id}`, href: specialHref(r), name: r.contact, since: r.createdAt, amount: r.targetCents ? moneyLong(r.targetCents * r.qty) : 'Precio especial', says: r.details || `Precio especial para ${unitsText(r.qty)} de ${r.product}` })),
  ].sort((a, b) => a.since.localeCompare(b.since)).slice(0, 4);
  const restock = stockRows(data.products.filter(isVisible), store.id).map(r => ({ ...r, missing: missingOf(r, asked) })).filter(r => r.missing || isLow(r)).sort((a, b) => b.missing - a.missing || a.stock! - b.stock!);
  const best = summary.best.map(b => ({ ...b, product: data.products.find(p => p.id === b.id) })).filter(b => b.product);
  const more: [LucideIcon, boolean, string, string, string][] = [];
  if (behind) more.push([ShoppingCart, true, plural(behind, 'pedido atrasado', 'pedidos atrasados'), 'Pasó el día de retiro y faltan por preparar', '/admin/pedidos?retiro=atrasados']);
  if (uncollected.length === 1) more.push([ShoppingCart, true, `${uncollected[0].customer?.name} no pasó a retirar`, `Pedido ${refOf(uncollected[0])}, para el ${shortDay(uncollected[0].pickupDate)}`, adminHref(uncollected[0])]);
  else if (uncollected.length) more.push([ShoppingCart, true, `${uncollected.length} clientes no pasaron a retirar`, 'Escríbeles para acordar otro día', '/admin/pedidos?ver=listos&retiro=atrasados']);
  if (summary.reviews) more.push([Star, false, `${plural(summary.reviews, 'opinión', 'opiniones')} por revisar`, 'Se publican cuando las apruebes', '/admin/opiniones']);
  if (summary.sent) more.push([FileText, false, plural(summary.sent, 'propuesta sin aceptar', 'propuestas sin aceptar'), 'Puedes escribirles por WhatsApp', '/admin/cotizaciones?ver=enviadas']);
  return (
    <>
      <PageHead title={title} sub={`${plural(pending, 'cotización', 'cotizaciones')} por responder · ${plural(mine.length, 'retiro', 'retiros')} hoy`}><Link className="btn" href="/admin/productos/nuevo"><Plus aria-hidden />Agregar producto</Link><Link className="btn main" href="/admin/cotizaciones/nueva"><Plus aria-hidden />Nueva cotización</Link></PageHead>
      <Failure>{error}</Failure>
      <div className="dash">
        {hasSales && <SalesCard today={today} days={summary.days} />}
        <section className="box pad" style={{ order: hasSales ? 2 : 0 }}>
          <div className="bar"><div><h2>{pending ? plural(pending, 'cliente espera respuesta', 'clientes esperan respuesta') : 'Todas las cotizaciones están respondidas'}</h2><p className="mut">{pending ? 'Primero quien lleva más tiempo' : 'Las nuevas aparecerán aquí.'}</p></div><Link className="go" href="/admin/cotizaciones">Ver cotizaciones <ArrowRight aria-hidden /></Link></div>
          {people.map(p => <div key={p.key} className="ask"><Avatar name={p.name} /><span><b>{p.name}</b><small>{p.says}</small></span><span className="n"><b>{p.amount}</b><small className={isLate(p.since) ? 'red' : undefined}>Hace {waiting(p.since)}</small></span><Link className="btn" href={p.href} aria-label={`Responder a ${p.name}`}>Responder</Link></div>)}
        </section>
        <section className="box pad col" style={{ order: 1 }}>
          <h2 className="big">{mine.length ? `${plural(mine.length, 'pedido se retira', 'pedidos se retiran')} hoy` : 'Hoy no hay retiros'}</h2>{store.hours && <p className="mut">{store.hours}</p>}
          {mine.length > 0 && <><div className="split" aria-hidden>{ready.length > 0 && <i className="a" style={{ flex: ready.length }} />}{doing.length > 0 && <i className="m" style={{ flex: doing.length }} />}{todo.length > 0 && <i className="z" style={{ flex: todo.length }} />}</div>
            <p className="keys"><span><b>{ready.length}</b> {ready.length === 1 ? 'listo' : 'listos'}</span><span><b>{doing.length}</b> preparando</span><span><b>{todo.length}</b> por preparar</span></p></>}
          <hr /><p className="mut" style={{ marginBottom: 6 }}>{left.length ? 'Falta terminar' : mine.length ? 'Todo está listo para entregar.' : orders.length ? `${plural(orders.length, 'pedido abierto', 'pedidos abiertos')} para otros días.` : 'No hay pedidos abiertos.'}</p>
          {left.slice(0, 4).map(o => <Link key={o.id} className="mini" href={adminHref(o)}><span><b>{o.customer?.name}</b> <span className="mut">{refOf(o)}</span></span><span className={o.status === 'aceptada' ? 'warn' : undefined}>{statusTag(o)[0]}</span></Link>)}
          <Link className={`btn wide${left.length ? ' main' : ''}`} style={{ marginTop: 'auto' }} href={mine.length ? '/admin/pedidos?retiro=hoy' : '/admin/pedidos'}>{left.length ? `Preparar ${plural(left.length, 'pedido', 'pedidos')}` : mine.length ? 'Ver retiros de hoy' : 'Ver pedidos'}</Link>
        </section>
        {hasSales && <section className="box pad" style={{ order: 3 }}>
          <h2>{best.length ? `${best[0].product!.name} va primero` : 'Aún no hay entregas este mes'}</h2><p className="mut">Lo que más vendió este mes</p>
          {best.map(b => <Link key={b.id} className="rank" href={`/admin/productos/${b.id}`}><Thumb src={b.product!.photo} /><span><span><b>{b.product!.name}</b><b>{moneyLong(b.cents)}</b></span><i><i style={{ width: `${(b.cents / best[0].cents) * 100}%` }} /></i><small>{unitsText(b.units)}</small></span></Link>)}
        </section>}
        <section className="box pad" style={{ order: 4 }}>
          <div className="bar"><div><h2>{restock.length ? `${plural(restock.length, 'variante', 'variantes')} por reponer` : 'No hay nada por reponer'}</h2><p className="mut">Agotadas, casi agotadas o insuficientes para lo pedido</p></div><Link className="go" href="/admin/existencias">Ver existencias <ArrowRight aria-hidden /></Link></div>
          {restock.slice(0, 4).map(r => <div key={r.key} className="ask"><Thumb src={r.product.photo} /><span><b>{r.product.name}</b><small>{r.variant === undefined ? r.product.cat : variantLabel(r.variant)}</small></span><span className="n"><b>{r.stock ? `Quedan ${r.stock}` : 'Agotado'}</b>{r.missing > 0 && <small className="red">Te piden {asked[r.key]}, faltan {r.missing}</small>}</span><Link className="btn" href={`/admin/existencias?ver=todas&q=${encodeURIComponent(r.product.name)}`} aria-label={`Reponer ${r.product.name} ${variantLabel(r.variant)}`}>Reponer</Link></div>)}
        </section>
        <section className="box pad" style={{ order: 5 }}>
          <h2>También pendiente</h2>{!more.length && <p className="mut">Nada más por ahora.</p>}
          {more.map(([Icon, warn, text, detail, href]) => <Link key={text} className="todo" href={href}><i className={warn ? 'o' : undefined}><Icon aria-hidden /></i><span><b>{text}</b><small>{detail}</small></span><ChevronRight aria-hidden /></Link>)}
        </section>
      </div>
    </>
  );
}
