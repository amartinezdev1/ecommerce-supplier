'use client';
import { useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import type { Rule } from '@/entities/catalog';
import { api } from '@/shared/api';
import { toCents } from '@/shared/lib/cents';
import { toast } from '@/shared/model/toast';
import { Failure, MoneyInput, PageHead, Pairs, SaveButtons, useFilters, useUnsaved } from '@/shared/ui/panel';

const defaults: Rule[] = [
  { type: 'units', name: 'Descuento por cantidad total', threshold: 12, discountBps: 500, enabled: false },
  { type: 'mixed', name: 'Descuento por combinación', threshold: 24, discountBps: 500, enabled: false },
  { type: 'spend', name: 'Descuento por monto', threshold: 10000, discountBps: 500, enabled: false },
];
/** Regla en edición: monto y porcentaje como texto, tal como se ven en pantalla. */
type RuleRow = Omit<Rule, 'threshold' | 'discountBps'> & { threshold: string; discount: string };
const toRow = (r: Rule): RuleRow => { const { threshold, discountBps, ...rest } = r; return { ...rest, threshold: r.type === 'spend' ? (threshold / 100).toFixed(2) : String(threshold), discount: String(discountBps / 100) }; };
const sections: [string, string][] = [['tienda', 'Tienda'], ['pedidos', 'Pedidos'], ['descuentos', 'Descuentos e impuesto'], ['preguntas', 'Preguntas frecuentes'], ['equipo', 'Equipo']];

/** Ajustes por secciones. `team` es la sección de accesos, que guarda por su cuenta. */
export function SettingsForm({ team }: { team: ReactNode }) {
  const { data } = useAdmin();
  return <Form key={data.config.version} team={team} />;
}

function Form({ team }: { team: ReactNode }) {
  const { data, store, reload } = useAdmin(), c = data.config;
  const { get, set } = useFilters(), section = sections.find(([s]) => s === get('seccion'))?.[0] || 'tienda';
  const [original] = useState(() => ({
    name: store.name, phone: store.phone, address: store.address || '', hours: store.hours || '', demo: c.demo, autoConfirm: !!c.autoConfirm, tax: c.taxBps === null ? '' : String(c.taxBps / 100),
    rules: (c.rules.length ? c.rules : defaults).map(toRow), faq: (c.faq || []).map(f => ({ a: f.q, b: f.a })),
  }));
  const [d, setDraft] = useState(original);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = JSON.stringify(d) !== JSON.stringify(original);
  useUnsaved(dirty && !busy);
  const patch = (next: Partial<typeof d>) => setDraft(x => ({ ...x, ...next }));
  const rule = (i: number, next: Partial<RuleRow>) => patch({ rules: d.rules.map((r, k) => (k === i ? { ...r, ...next } : r)) });
  const save = async () => {
    setBusy(true); setError('');
    try {
      const next = structuredClone(c), branch = next.branches.find(b => b.id === store.id)!;
      Object.assign(branch, { name: d.name.trim(), phone: d.phone.replace(/\D/g, ''), address: d.address, hours: d.hours });
      next.taxBps = d.tax.trim() === '' ? null : Math.round(Number(d.tax) * 100); next.demo = d.demo; next.autoConfirm = d.autoConfirm;
      next.faq = d.faq.map(r => ({ q: r.a, a: r.b }));
      next.rules = d.rules.map(({ threshold, discount, ...r }) => ({ ...r, name: r.name.trim(), threshold: r.type === 'spend' ? toCents(threshold) : Number(threshold), discountBps: Math.round(Number(discount) * 100), branchId: r.branchId || null }));
      await api('admin/config', { config: next, version: c.version });
      await reload(); toast('Ajustes guardados.');
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  return (
    <>
      <PageHead title="Ajustes" sub="Tienda, reglas de venta y equipo">{section !== 'equipo' && <SaveButtons dirty={dirty} busy={busy} onDiscard={() => { setDraft(original); setError(''); }} onSave={save} />}</PageHead>
      <Failure>{error}</Failure>
      <div className="set">
        <nav aria-label="Secciones de ajustes">{sections.map(([s, label]) => <button key={s} type="button" aria-pressed={section === s} onClick={() => set({ seccion: s === 'tienda' ? '' : s })}>{label}</button>)}</nav>
        <div>
          {section === 'tienda' && <section className="box pad"><h2>Datos de la tienda</h2>
            <div className="two"><label className="f">Nombre<input className="in" maxLength={100} value={d.name} onChange={e => patch({ name: e.target.value })} /></label><label className="f">WhatsApp (con código de país)<input className="in" type="tel" value={d.phone} onChange={e => patch({ phone: e.target.value })} /></label></div>
            <label className="f gt">Dirección<input className="in" maxLength={300} value={d.address} onChange={e => patch({ address: e.target.value })} /></label><label className="f">Horario<input className="in" maxLength={300} value={d.hours} onChange={e => patch({ hours: e.target.value })} /></label>
            <label className="chk"><input className="ck" type="checkbox" checked={d.demo} onChange={e => patch({ demo: e.target.checked })} /><span>Catálogo de muestra<br /><span className="mut sm">Avisa que los precios son ilustrativos. Desactívalo cuando hayas cargado y revisado los datos reales.</span></span></label></section>}
          {section === 'pedidos' && <section className="box pad"><h2>Confirmación</h2>
            <label className="chk"><input className="ck" type="checkbox" checked={d.autoConfirm} onChange={e => patch({ autoConfirm: e.target.checked })} /><span>Confirmar los pedidos al instante<br /><span className="mut">Si el precio es el publicado y las existencias alcanzan, el pedido se confirma solo y sus unidades quedan apartadas. El resto llega a Cotizaciones. Actívalo cuando las existencias estén al día{c.taxBps === null && ' y hayas definido el impuesto, que hoy está por confirmar'}.</span></span></label></section>}
          {section === 'descuentos' && <>
            <section className="box pad"><h2 style={{ marginBottom: 4 }}>Descuentos generales</h2><p className="mut" style={{ marginBottom: 20 }}>Se aplica solo el mayor, después de los precios por cantidad. No se suman.</p>
              {d.rules.map((r, i) => <div key={i} className="rule" role="group" aria-label={r.name}>
                <div className="two"><label className="f">Nombre<input className="in" maxLength={120} value={r.name} onChange={e => rule(i, { name: e.target.value })} /></label><label className="f">Condición<select className="in" value={r.type} onChange={e => rule(i, { type: e.target.value as Rule['type'] })}><option value="units">Cantidad total</option><option value="mixed">Combinación de productos</option><option value="spend">Monto total</option></select></label>
                  <label className="f">{r.type === 'spend' ? 'Monto mínimo' : 'Unidades mínimas'}{r.type === 'spend' ? <MoneyInput value={r.threshold} onChange={e => rule(i, { threshold: e.target.value })} /> : <input className="in" type="number" min={1} value={r.threshold} onChange={e => rule(i, { threshold: e.target.value })} />}</label><label className="f">Descuento (%)<input className="in" type="number" min={0.01} max={100} step={0.01} value={r.discount} onChange={e => rule(i, { discount: e.target.value })} /></label></div>
                <div className="bar" style={{ alignItems: 'center', marginTop: 8 }}><label className="chk"><input className="ck" type="checkbox" checked={r.enabled} onChange={e => rule(i, { enabled: e.target.checked })} />Activo</label><button type="button" className="link" aria-label={`Quitar ${r.name}`} onClick={() => patch({ rules: d.rules.filter((_, k) => k !== i) })}>Quitar</button></div>
              </div>)}
              <button type="button" className="btn" disabled={d.rules.length >= 30} onClick={() => patch({ rules: [...d.rules, toRow({ type: 'units', name: 'Nuevo descuento', threshold: 12, discountBps: 500, enabled: false })] })}><Plus aria-hidden />Agregar descuento</button></section>
            <section className="box pad"><h2>Impuesto</h2><label className="f">Porcentaje<input className="in" type="number" min={0} max={100} step={0.01} placeholder="Por confirmar" value={d.tax} onChange={e => patch({ tax: e.target.value })} /><small>Vacío: las cotizaciones dicen que el impuesto está por confirmar.</small></label></section></>}
          {section === 'preguntas' && <Pairs title="Preguntas frecuentes" hint="Se muestran en todos los productos, después de las preguntas propias de cada uno." labels={['Pregunta', 'Respuesta']} limits={[200, 1000]} max={30} rows={d.faq} onChange={faq => patch({ faq })} />}
          {section === 'equipo' && team}
        </div>
      </div>
    </>
  );
}
