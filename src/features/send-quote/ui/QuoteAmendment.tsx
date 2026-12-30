'use client';
import { useState } from 'react';
import { useCatalog } from '@/entities/catalog';
import { lineKey, parseLineKey } from '@/entities/cart';
import { choicesOf, hasVariants, variantKey, variantLabel } from '@/entities/product';
import { buyerTypeLabels, lineKeyOf, lineName, type BuyerDetails, type Calculation, type SavedQuote } from '@/entities/quote';
import { api } from '@/shared/api';
import { moneyCents } from '@/shared/lib/format';
export function QuoteAmendment({ quote, token, onSaved, cancelOnly = false }: { quote: SavedQuote; token: string; /** Pedido ya confirmado: solo se puede cancelar. */ cancelOnly?: boolean; onSaved: () => Promise<void> }) {
  const { products, branchId } = useCatalog();
  const [mode, setMode] = useState<'edit' | 'cancel' | null>(null);
  const [items, setItems] = useState<Record<string, number>>(() => Object.fromEntries(quote.lines.map(l => [lineKeyOf(l),l.qty])));
  const [customer, setCustomer] = useState<BuyerDetails>({...{type:'particular' as const,name:'',business:'',ruc:'',email:'',phone:''},...quote.customer,type:quote.customer?.type || (quote.customer?.business?'emprendedor':'particular')});
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<{calculation: Calculation;catalogVersion:number;quoteVersion:number} | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const input = {quoteVersion:quote.quoteVersion||1,customer,reason,items:Object.entries(items).filter(([,qty])=>qty>0).map(([key,qty])=>({...parseLineKey(key),qty}))};
  const nameOf = (key: string) => { const {id,variant}=parseLineKey(key),name=products.find(p=>p.id===id)?.name||quote.lines.find(l=>l.id===id)?.name||`Producto ${id}`;return variant===undefined?name:`${name} · ${variantLabel(variant)}`; };
  const options = products.filter(p=>p.active&&p.inventory[branchId]?.enabled).flatMap(p=>(hasVariants(p)?choicesOf(p).map(c=>lineKey(p.id,variantKey(c))):[lineKey(p.id)]).map(key=>({key,name:nameOf(key)})));
  const headers = {'X-Quote-Token':token};
  const run = async (stage: 'preview' | 'save' | 'cancel') => {
    if(busy)return;setBusy(true);setError('');
    try {
      if(stage==='preview')setPreview(await api(`quotes/${quote.id}/amend-preview`,input,{headers}));
      else { await api(`quotes/${quote.id}/${stage==='cancel'?'cancel':'amend'}`,{...input,catalogVersion:preview?.catalogVersion},{headers});setMode(null);await onSaved(); }
    }catch(e){setError((e as Error).message);if(stage==='save')setPreview(null);}finally{setBusy(false);}
  };
  if(!mode)return <section className="rpm-tracking-card"><h2>{cancelOnly?'¿Ya no puedes pasar por él?':'¿Necesitas ajustar tu solicitud?'}</h2><p>{cancelOnly?'Puedes cancelar tu pedido mientras RPM no empiece a prepararlo. Si quieres otras cantidades, cancélalo y haz uno nuevo.':'Puedes corregir cantidades y datos o cancelar mientras siga pendiente, antes de aceptar una propuesta.'}</p><div className="rpm-tracking-actions">{!cancelOnly&&<button className="rpm-btn rpm-outline" onClick={()=>setMode('edit')}>Corregir solicitud</button>}<button className="rpm-text-btn" onClick={()=>setMode('cancel')}>Cancelar {cancelOnly?'pedido':'solicitud'}</button></div></section>;
  return <section className="rpm-tracking-card"><h2>{mode==='cancel'?'Cancelar solicitud':'Corregir solicitud'}</h2>{error&&<p className="rpm-error" role="alert">{error}</p>}
    <form className="rpm-buyer-form" onSubmit={e=>{e.preventDefault();run(mode==='cancel'?'cancel':preview?'save':'preview');}}><fieldset disabled={busy}>
      {mode==='edit'&&!preview&&<><p>Las cantidades y los precios se comprobarán de nuevo antes de guardar. Usa 0 para quitar un producto.</p>
        <div className="rpm-amend-lines">{Object.entries(items).map(([id,qty])=><label key={id}>{nameOf(id)}<input type="number" inputMode="numeric" min={0} max={999999} step={1} required value={Number.isNaN(qty)?'':qty} onChange={e=>setItems(v=>({...v,[id]:e.target.value===''?NaN:Number(e.target.value)}))}/></label>)}</div>
        <label>Añadir otro producto<select value="" onChange={e=>{if(e.target.value)setItems(v=>({...v,[e.target.value]:1}));}}><option value="">Selecciona un producto</option>{options.filter(o=>!(o.key in items)).map(o=><option key={o.key} value={o.key}>{o.name}</option>)}</select></label>
        <p>Indica al menos un correo electrónico o teléfono de contacto.</p><label>Tipo de cliente<select value={customer.type} onChange={e=>setCustomer(v=>({...v,type:e.target.value as BuyerDetails['type']}))}>{Object.entries(buyerTypeLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><div className="rpm-buyer-fields"><label>Nombre completo<input required minLength={2} maxLength={120} value={customer.name} onChange={e=>setCustomer(v=>({...v,name:e.target.value}))}/></label><label>Correo electrónico<input type="email" maxLength={254} value={customer.email} onChange={e=>setCustomer(v=>({...v,email:e.target.value}))}/></label><label>Teléfono<input type="tel" maxLength={40} value={customer.phone} onChange={e=>setCustomer(v=>({...v,phone:e.target.value}))}/></label>{customer.type!=='particular'&&<><label>{buyerTypeLabels[customer.type]} / nombre comercial<input required={customer.type==='empresa'} maxLength={160} value={customer.business} onChange={e=>setCustomer(v=>({...v,business:e.target.value}))}/></label><label>RUC (opcional)<input maxLength={40} value={customer.ruc||''} onChange={e=>setCustomer(v=>({...v,ruc:e.target.value}))}/></label></>}</div>
      </>}
      {preview&&mode==='edit'&&<div className="rpm-amend-preview"><h3>Revisa la corrección antes de guardar</h3><ul>{preview.calculation.lines.map(l=><li key={lineKeyOf(l)}>{l.qty} × {lineName(l)}<strong>{moneyCents(l.lineCents)}</strong></li>)}</ul><p>Importe anterior: {moneyCents(quote.totalCents)}</p><p>Nuevo total{preview.calculation.taxCents===null?' estimado':''}: <strong>{moneyCents(preview.calculation.totalCents)}</strong></p><p>Impuestos: {preview.calculation.taxCents===null?'Por confirmar':moneyCents(preview.calculation.taxCents)}</p><p>Contacto: {customer.name} · {[customer.email,customer.phone].filter(Boolean).join(' · ')}</p><p>Al guardar, RPM revisará de nuevo la selección. La propuesta anterior dejará de estar vigente.</p></div>}
      {mode==='cancel'&&<p>La solicitud quedará cancelada y conservará su historial. Esta acción no elimina tus datos ni crea otra solicitud.</p>}
      <label>Motivo {mode==='cancel'?'de cancelación':'de la corrección'}<textarea required minLength={3} maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <div className="rpm-tracking-actions"><button className="rpm-btn" disabled={busy}>{busy?(preview||mode==='cancel'?'Guardando…':'Revisando…'):mode==='cancel'?'Confirmar cancelación':preview?'Guardar corrección':'Revisar nuevo importe'}</button>{preview&&mode==='edit'&&<button type="button" className="rpm-text-btn" onClick={()=>setPreview(null)}>Volver a editar</button>}<button type="button" className="rpm-text-btn" onClick={()=>{setMode(null);setPreview(null);setError('');}}>Volver al seguimiento</button></div>
    </fieldset></form></section>;
}
