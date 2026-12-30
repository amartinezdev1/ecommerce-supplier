'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { buyerTypeLabels, lineKeyOf, lineName, type Calculation, type SavedQuote } from '@/entities/quote';
import { api, downloadBlob } from '@/shared/api';
import { moneyCents } from '@/shared/lib/format';
import { longDay } from '@/shared/lib/pickup';
import { routes } from '@/shared/config/routes';
import { StorePageBanner } from '@/shared/ui';
import { QuoteAmendment } from './QuoteAmendment';
import { readAccess, rememberAccess } from '../model/tracking';
const labels: Record<string, [string, string]> = {
  solicitud: ['Solicitud recibida', 'RPM recibió tu selección y está pendiente de revisión.'],
  'en revisión': ['En revisión', 'El equipo de RPM está revisando tu solicitud.'],
  'oferta disponible': ['Propuesta disponible', 'Revisa los importes, las condiciones y la vigencia antes de responder.'],
  aceptada: ['Propuesta aceptada', 'Recibimos tu aceptación. Consulta aquí las próximas actualizaciones de RPM.'],
  'cambios solicitados': ['Cambios solicitados', 'RPM recibió tus observaciones. Verás aquí su próxima propuesta.'],
  rechazada: ['Propuesta rechazada', 'Tu respuesta quedó registrada.'],
  'en preparación': ['En preparación', 'RPM está preparando tu selección.'],
  'lista para retirar': ['Lista para retirar', 'Tu selección está lista para retirar en la tienda.'],
  entregada: ['Entregada', 'RPM registró la entrega de tu compra.'],
  contactado: ['En seguimiento', 'El equipo de RPM registró una actualización de seguimiento.'],
  cancelada: ['Solicitud cancelada', 'Cancelaste esta solicitud. Su historial se conserva para consulta.'],
  cerrado: ['Solicitud cerrada', 'RPM cerró el seguimiento de esta solicitud.'],
};
export function QuoteTrackingPage({ id }: { id: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [quote, setQuote] = useState<SavedQuote | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<'accept' | 'changes' | 'reject' | null>(null);
  const [message, setMessage] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [responseVersion, setResponseVersion] = useState<number | null>(null);
  useEffect(() => { setAction(null); setConfirmed(false); setResponseVersion(null); }, [quote?.proposal?.version]);
  const beginResponse = (next: 'accept' | 'changes' | 'reject') => { setAction(next); setConfirmed(false); setResponseVersion(quote?.proposal?.version ?? null); };
  const request = useRef(0);
  useEffect(() => {
    const read = () => {
      const access = new URLSearchParams(location.hash.slice(1)).get('acceso') || readAccess(id);
      if (access) rememberAccess(id, access);
      setToken(access);
    };
    read(); window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [id]);
  const load = useCallback(async () => {
    if (!token) return;
    const n = ++request.current;
    setLoading(true);
    try { const q = await api<SavedQuote>(`quotes/${id}`, undefined, { headers: { 'X-Quote-Token': token } }); if (n === request.current) { setQuote(q); setError(''); } }
    catch { if (n === request.current) setError('No pudimos consultar la solicitud. Comprueba que utilizas el enlace privado completo y vuelve a intentarlo.'); }
    finally { if (n === request.current) setLoading(false); }
  }, [id, token]);
  useEffect(() => {
    load(); const timer = setInterval(() => { if (!document.hidden) load(); }, 30000);
    return () => { clearInterval(timer); request.current++; };
  }, [load]);
  const respond = async (e: React.FormEvent) => {
    e.preventDefault(); if (!quote?.proposal || !action || !token || busy || (action === 'accept' && !confirmed)) return;
    setBusy(true);
    try {
      await api(`quotes/${id}/response`, { action, message, version: responseVersion }, { headers: { 'X-Quote-Token': token } });
      setAction(null); setMessage(''); setConfirmed(false); await load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const pdf = async () => {
    if (!token || busy) return; setBusy(true);
    try { const response = await api<Response>(`quotes/${id}/pdf`, undefined, { method: 'POST', headers: { 'X-Quote-Token': token }, raw: true }); downloadBlob(await response.blob(), `RPM-${id.slice(0,8)}.pdf`); }
    catch { setError('No pudimos descargar el PDF. Vuelve a intentarlo.'); }
    finally { setBusy(false); }
  };
  const proposal = quote?.proposal;
  const expired = !!proposal && Date.parse(proposal.validUntil) <= Date.now();
  const canRespond = quote?.status === 'oferta disponible' && !!proposal && !error;
  const direct = quote?.status === 'aceptada' && (quote.autoConfirmed || quote.source === 'tienda');
  const cancelledByStore = quote?.status === 'cancelada' && quote.changes?.at(-1)?.by === 'equipo' ? quote.changes.at(-1)!.reason : '';
  const [label, explanation] = direct ? ['Pedido confirmado', 'Tus productos están apartados. RPM los preparará para tu retiro.']
    : cancelledByStore ? ['Pedido cancelado', `RPM canceló este pedido: ${cancelledByStore}`]
    : labels[quote?.status || 'solicitud'] || ['En seguimiento', 'Consulta las actualizaciones de tu solicitud.'];
  return <div className="rpm-quote-page"><StorePageBanner title="Mi solicitud" heading breadcrumbs={[{ label: 'Inicio', href: routes.home }, { label: 'Cotización', href: routes.quote }, { label: 'Seguimiento' }]} />
    <div className="rpm-detail-body r5-container">
      {token === null ? <p role="status">Abriendo seguimiento…</p> : !token ? <section className="rpm-quote-page-error"><h2>Necesitas tu enlace privado</h2><p>Abre el enlace completo que recibiste al enviar tu solicitud. La referencia por sí sola no permite acceder a tus datos.</p><Link href={routes.quote} className="rpm-btn">Ir a mi cotización</Link></section> : <>
        {error && <div className="rpm-quote-issue" role="alert"><p>{error}</p><button disabled={loading} onClick={load}>Volver a consultar</button></div>}
        {!quote && !error && <p role="status">Consultando solicitud…</p>}
        {quote && <>
          <section className="rpm-tracking-status"><div><p className="rpm-quote-eyebrow">REFERENCIA {id.slice(0,8).toUpperCase()}</p><h2>{label}</h2><p>{explanation}</p>{quote.pickupDate && !['cancelada', 'rechazada', 'entregada'].includes(quote.status || '') && <p>Retiro: {longDay(quote.pickupDate)}</p>}</div><button className="rpm-btn rpm-outline" disabled={loading || busy} onClick={load}>{loading ? 'Actualizando…' : 'Actualizar estado'}</button></section>
          <div className="rpm-quote-layout">
            <div className="rpm-tracking-main">
              {['solicitud','en revisión','oferta disponible','cambios solicitados','contactado'].includes(quote.status||'solicitud') && token && <QuoteAmendment key={quote.quoteVersion||1} quote={quote} token={token} onSaved={load} />}
              {quote.status === 'aceptada' && quote.autoConfirmed && token && <QuoteAmendment key={`c${quote.quoteVersion||1}`} quote={quote} token={token} onSaved={load} cancelOnly />}
              {proposal && <section className="rpm-tracking-card"><h2>{quote.status==='cancelada'?'Propuesta anterior':'Propuesta de RPM'} · versión {proposal.version}</h2><p className="rpm-tracking-date">Publicada el {new Date(proposal.publishedAt).toLocaleString('es-PA')}</p><p className="rpm-tracking-message">{proposal.message}</p>{quote.status==='cancelada'?<p className="rpm-quote-summary-note">Esta propuesta quedó sin efecto al cancelar la solicitud.</p>:<p className={expired ? 'rpm-error' : 'rpm-quote-summary-note'}>{expired ? 'Esta propuesta venció.' : 'Válida hasta'} {new Date(proposal.validUntil).toLocaleString('es-PA')}</p>}<QuoteBreakdown calculation={proposal.calculation} />
                {canRespond && !action && <div className="rpm-tracking-actions"><button className="rpm-btn" disabled={expired} onClick={() => beginResponse('accept')}>Aceptar propuesta</button><button className="rpm-btn rpm-outline" onClick={() => beginResponse('changes')}>Solicitar cambios</button><button className="rpm-text-btn" onClick={() => beginResponse('reject')}>Rechazar propuesta</button></div>}
                {canRespond && action && <form className="rpm-buyer-form" onSubmit={respond}><fieldset disabled={busy}><legend>{action === 'accept' ? 'Confirmar aceptación' : action === 'changes' ? '¿Qué necesitas cambiar?' : 'Rechazar propuesta'}</legend>{action === 'accept' ? <label className="rpm-buyer-check"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />He revisado los productos, importes y condiciones de esta propuesta.</label> : <label htmlFor="rpm-buyer-response">{action === 'changes' ? 'Describe los cambios' : 'Motivo (opcional)'}<textarea id="rpm-buyer-response" maxLength={2000} minLength={action === 'changes' ? 3 : undefined} required={action === 'changes'} value={message} onChange={e => setMessage(e.target.value)} /></label>}<div className="rpm-tracking-actions"><button className="rpm-btn" disabled={busy || (action === 'accept' && (!confirmed || expired))}>{busy ? 'Guardando…' : 'Confirmar respuesta'}</button><button type="button" className="rpm-text-btn" onClick={() => setAction(null)}>Cancelar</button></div></fieldset></form>}
              </section>}
              {quote.buyerResponse && <section className="rpm-tracking-card"><h2>Tu última respuesta</h2><p>{({ accept: 'Aceptaste la propuesta', changes: 'Solicitaste cambios', reject: 'Rechazaste la propuesta' })[quote.buyerResponse.action]} · versión {quote.buyerResponse.version}</p>{quote.buyerResponse.message && <p className="rpm-tracking-message">{quote.buyerResponse.message}</p>}<p className="rpm-tracking-date">{new Date(quote.buyerResponse.createdAt).toLocaleString('es-PA')}</p></section>}
              <section className="rpm-tracking-card"><h2>{quote.original ? 'Solicitud actual' : 'Tu solicitud original'}</h2><p className="rpm-tracking-date">Enviada el {new Date(quote.createdAt).toLocaleString('es-PA')}</p><QuoteBreakdown calculation={quote} />{quote.notes?.map(n => <p key={n.id} className="rpm-tracking-message">Nota de {n.name}: {n.text}</p>)}</section>
              {quote.original&&<section className="rpm-tracking-card"><details><summary>Consultar selección original</summary><QuoteBreakdown calculation={quote.original}/><ContactSnapshot customer={quote.original.customer}/></details></section>}
              {!!quote.changes?.length&&<section className="rpm-tracking-card"><h2>Historial de cambios</h2>{quote.changes.map((change,i)=><article key={i} className="rpm-quote-change"><h3>{change.action==='cancelled'?'Solicitud cancelada':'Solicitud corregida'}</h3><p className="rpm-tracking-date">{new Date(change.createdAt).toLocaleString('es-PA')}</p><p className="rpm-tracking-message">{change.reason}</p>{change.previous&&<details><summary>Ver selección anterior</summary><QuoteBreakdown calculation={change.previous}/><ContactSnapshot customer={change.previous.customer}/></details>}</article>)}</section>}
            </div>
            <aside className="rpm-quote-summary"><h2>Datos de tu solicitud</h2>{quote.customer && <dl className="rpm-tracking-contact"><dt>Tipo de cliente</dt><dd>{buyerTypeLabels[quote.customer.type] || 'Particular / minorista'}</dd><dt>Nombre</dt><dd>{quote.customer.name}</dd>{quote.customer.business && <><dt>Empresa / emprendimiento</dt><dd>{quote.customer.business}</dd></>}{quote.customer.ruc && <><dt>RUC</dt><dd>{quote.customer.ruc}</dd></>}{quote.customer.email && <><dt>Correo</dt><dd>{quote.customer.email}</dd></>}{quote.customer.phone && <><dt>Teléfono</dt><dd>{quote.customer.phone}</dd></>}</dl>}<p className="rpm-quote-summary-note">{['aceptada', 'en preparación', 'lista para retirar'].includes(quote.status || '') ? `Tus productos están apartados. Pagas al retirar en ${quote.branch.name}.` : `Retiro en ${quote.branch.name}. El envío de una solicitud no confirma la compra ni reserva inventario.`}</p><button className="rpm-btn rpm-outline" disabled={busy} onClick={pdf}>Descargar mi solicitud</button><p className="rpm-quote-summary-note">Conserva tu enlace privado para consultar este seguimiento sin cuenta.</p></aside>
          </div>
        </>}
      </>}
    </div>
  </div>;
}
function QuoteBreakdown({ calculation: q }: { calculation: Calculation }) {
  return <><div className="rpm-table-wrap"><table className="rpm-table rpm-tracking-table"><thead><tr><th>Producto</th><th>Cantidad</th><th>Precio / unidad</th><th>Importe</th></tr></thead><tbody>{q.lines.map(l => <tr key={lineKeyOf(l)}><td>{lineName(l)}<small>{l.sku}</small></td><td>{l.qty}</td><td>{moneyCents(l.unitCents)}</td><td>{moneyCents(l.lineCents)}</td></tr>)}</tbody></table></div><dl className="rpm-quote-breakdown"><div><dt>Subtotal</dt><dd>{moneyCents(q.subtotalCents)}</dd></div>{q.discountCents > 0 && <div><dt>Descuento</dt><dd>−{moneyCents(q.discountCents)}</dd></div>}<div><dt>Impuestos</dt><dd>{q.taxCents === null ? 'Por confirmar' : moneyCents(q.taxCents)}</dd></div><div className="rpm-quote-total"><dt>Total{q.taxCents === null ? ' estimado' : ''}</dt><dd>{moneyCents(q.totalCents)}</dd></div></dl></>;
}

function ContactSnapshot({customer:c}:{customer:SavedQuote['customer']}) {
  if(!c)return null;
  return <p className="rpm-tracking-message">Contacto anterior: {[c.name,c.business,c.ruc&&`RUC ${c.ruc}`,c.email,c.phone].filter(Boolean).join(' · ')}</p>;
}
