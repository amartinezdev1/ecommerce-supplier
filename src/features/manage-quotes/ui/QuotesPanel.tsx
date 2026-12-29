'use client';
import { useCallback, useEffect, useState } from 'react';
import { buyerTypeLabels, lineKeyOf, lineName, type SavedQuote } from '@/entities/quote';
import { api, downloadBlob } from '@/shared/api';
import { moneyCents } from '@/shared/lib/format';
import { toast } from '@/shared/model/toast';
import { Dialog } from '@/shared/ui';

const statuses = ['solicitud', 'en revisión', 'contactado', 'cerrado'];
type AdminQuote = SavedQuote & { status: string; units: number };

/** Solicitudes de cotización: estado de seguimiento, desglose y PDF. */
export function QuotesPanel() {
  const [list, setList] = useState<AdminQuote[] | null>(null);
  const [open, setOpen] = useState<AdminQuote | null>(null);
  const load = useCallback(async () => { try { setList(await api<AdminQuote[]>('admin/quotes')); } catch (e) { toast((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);
  const setStatus = async (id: string, status: string) => {
    try { await api('admin/quote-status', { id, status }); setList(l => l?.map(q => (q.id === id ? { ...q, status } : q)) || null); toast('Estado actualizado.'); }
    catch (e) { toast((e as Error).message); }
  };
  const pdf = async (id: string) => {
    try { const r = await api<Response>(`quotes/${id}/pdf`, undefined, { method: 'POST', raw: true }); downloadBlob(await r.blob(), 'RPM-cotizacion.pdf'); }
    catch (e) { toast((e as Error).message); }
  };
  return (
    <>
      <div className="rpm-row"><h2>Solicitudes de cotización</h2><button className="rpm-text-btn" onClick={load}>Actualizar</button></div>
      <p className="rpm-muted">Las solicitudes enviadas desde la tienda llegan directamente aquí. Revisa sus productos, cantidades e importes y actualiza el estado de seguimiento.</p>
      {list === null ? <p className="rpm-muted">Cargando…</p> : list.length ? list.map(q => (
        <article key={q.id} className="rpm-history">
          <div><b>{q.id.slice(0, 8)} · {q.branch.name}</b><p>{new Date(q.createdAt).toLocaleString('es-PA')} · {q.units} unidades · {moneyCents(q.totalCents)}{q.demo ? ' · Muestra' : ''}</p></div>
          <select disabled={['cancelada','aceptada','entregada'].includes(q.status)} aria-label="Estado de cotización" value={q.status} onChange={e => setStatus(q.id, e.target.value)}>{!statuses.includes(q.status)&&<option value={q.status}>{q.status}</option>}{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select>
          <button className="rpm-text-btn" onClick={() => setOpen(q)}>Ver desglose</button>
        </article>
      )) : <p>No hay solicitudes guardadas.</p>}
      {open && (
        <Dialog title={`Cotización ${open.id.slice(0, 8)}`} onClose={() => setOpen(null)}>
          <p>{open.branch.name} · {open.status}</p>
          {open.customer && <div className="rpm-notice"><p>{buyerTypeLabels[open.customer.type] || 'Particular / minorista'}</p><p><b>{open.customer.name}</b>{open.customer.business ? ` · ${open.customer.business}` : ''}</p><p>{[open.customer.email, open.customer.phone].filter(Boolean).join(' · ')}</p>{open.customer.ruc && <p>RUC: {open.customer.ruc}</p>}</div>}
          <table className="rpm-table">
            <thead><tr><th>Artículo</th><th>Cantidad</th><th>Precio</th><th>Importe</th></tr></thead>
            <tbody>{open.lines.map(l => <tr key={lineKeyOf(l)}><td>{l.sku} · {lineName(l)}</td><td>{l.qty}</td><td>{moneyCents(l.unitCents)}</td><td>{moneyCents(l.lineCents)}</td></tr>)}</tbody>
          </table>
          {open.notes?.map(n => <p key={n.id}><b>Nota de {n.name}:</b> {n.text}</p>)}
          <p>Impuestos: {open.taxCents === null ? 'Por confirmar' : moneyCents(open.taxCents)}</p>
          <p><b>Total{open.taxCents === null ? ' estimado' : ''}: {moneyCents(open.totalCents)}</b></p>
          {!!open.changes?.length&&<section><h3>Historial del comprador</h3>{open.changes.map((change,i)=><p key={i}><b>{change.action==='cancelled'?'Cancelación':'Corrección'}</b> · {new Date(change.createdAt).toLocaleString('es-PA')}<br/>{change.reason}</p>)}</section>}<button className="rpm-btn" onClick={() => pdf(open.id)}>Descargar PDF</button>
        </Dialog>
      )}
    </>
  );
}
