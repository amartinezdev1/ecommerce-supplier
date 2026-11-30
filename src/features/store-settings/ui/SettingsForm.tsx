'use client';
import { useState, type FormEvent } from 'react';
import { useAdmin } from '@/entities/admin';
import type { Rule } from '@/entities/catalog';
import { api } from '@/shared/api';
import { toCents } from '@/shared/lib/cents';
import { toast } from '@/shared/model/toast';
import { Field, PairsEditor, Select } from '@/shared/ui';

const defaults: Rule[] = [
  { type: 'units', name: 'Descuento por cantidad total', threshold: 12, discountBps: 500, enabled: false },
  { type: 'mixed', name: 'Descuento por combinación', threshold: 24, discountBps: 500, enabled: false },
  { type: 'spend', name: 'Descuento por monto', threshold: 10000, discountBps: 500, enabled: false },
];
let seq = 0;
/** Regla en edición: monto y porcentaje como texto, tal como se ven en pantalla. */
type RuleRow = Omit<Rule, 'threshold' | 'discountBps'> & { key: number; threshold: string; discount: string };
const toRow = (r: Rule): RuleRow => ({ ...r, key: ++seq, threshold: String(r.type === 'spend' ? r.threshold / 100 : r.threshold), discount: String(r.discountBps / 100) });

/** Sucursales, reglas de descuento, impuesto y modo de muestra. */
export function SettingsForm() {
  const { data, reload } = useAdmin();
  const c = data.config;
  const [rules, setRules] = useState<RuleRow[]>(() => (c.rules.length ? c.rules : defaults).map(toRow));
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [faq, setFaq] = useState(() => (c.faq || []).map(f => ({ a: f.q, b: f.a })));
  const patch = (key: number, next: Partial<RuleRow>) => setRules(rs => rs.map(r => (r.key === key ? { ...r, ...next } : r)));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) || '');
    setBusy(true); setStatus('Guardando…');
    try {
      const next = structuredClone(c);
      for (const b of next.branches) { b.name = v('name-' + b.id).trim(); b.phone = v('phone-' + b.id).trim(); b.address = v('address-' + b.id); b.hours = v('hours-' + b.id); }
      next.taxBps = v('tax') === '' ? null : Math.round(Number(v('tax')) * 100);
      next.demo = f.has('demo');
      next.faq = faq.map(r => ({ q: r.a, a: r.b }));
      next.rules = rules.map(({ key, threshold, discount, ...r }) => ({
        ...r, name: r.name.trim(),
        threshold: r.type === 'spend' ? toCents(threshold) : Number(threshold),
        discountBps: Math.round(Number(discount) * 100), branchId: r.branchId || null,
      }));
      await api('admin/config', { config: next, version: c.version });
      await reload(); setStatus(''); toast('Configuración guardada.');
    } catch (err) { setStatus((err as Error).message); toast((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <form id="rpm-settings-form" className="rpm-form" onSubmit={submit}>
      <h2>Sucursales</h2>
      <div className="rpm-inventory-grid">
        {c.branches.map(b => (
          <fieldset key={b.id}>
            <legend>{b.name}</legend>
            <Field label="Nombre" name={'name-' + b.id} defaultValue={b.name} required />
            <Field label="WhatsApp (país y número)" name={'phone-' + b.id} type="tel" defaultValue={b.phone} required pattern="[0-9]{8,15}" />
            <Field label="Dirección" name={'address-' + b.id} defaultValue={b.address} />
            <Field label="Horario" name={'hours-' + b.id} defaultValue={b.hours} />
          </fieldset>
        ))}
      </div>
      <h2>Reglas de precios</h2>
      <p className="rpm-muted">Las escalas de cada artículo se configuran al editarlo. Entre los descuentos generales elegibles se aplica el mayor; no se suman entre sí. Se calcula después de los precios por cantidad.</p>
      <div id="rpm-rule-rows">
        {rules.map(r => (
          <fieldset key={r.key} className="rpm-rule">
            <div className="rpm-form-grid">
              <Field label="Nombre" required maxLength={120} value={r.name} onChange={e => patch(r.key, { name: e.target.value })} />
              <Select label="Condición" value={r.type} options={[['units', 'Cantidad total'], ['mixed', 'Combinación de productos'], ['spend', 'Monto total ($)']]} onChange={e => patch(r.key, { type: e.target.value as Rule['type'] })} />
              <Field label={r.type === 'spend' ? 'Monto mínimo ($)' : 'Cantidad mínima'} type="number" min={0.01} step={0.01} required
                value={r.threshold} onChange={e => patch(r.key, { threshold: e.target.value })} />
              <Field label="Descuento (%)" type="number" min={0.01} max={100} step={0.01} required value={r.discount} onChange={e => patch(r.key, { discount: e.target.value })} />
              <Select label="Sucursal" value={r.branchId || ''} options={[['', 'Todas'], ...c.branches.map((b): [string, string] => [b.id, b.name])]} onChange={e => patch(r.key, { branchId: e.target.value || null })} />
              <label className="rpm-check"><input type="checkbox" checked={r.enabled} onChange={e => patch(r.key, { enabled: e.target.checked })} />Activar regla</label>
            </div>
            <button type="button" className="rpm-text-btn" onClick={() => setRules(rs => rs.filter(x => x.key !== r.key))}>Quitar regla</button>
          </fieldset>
        ))}
      </div>
      <button type="button" className="rpm-text-btn" onClick={() => setRules(rs => [...rs, toRow({ type: 'units', name: 'Nueva regla', threshold: 12, discountBps: 500, enabled: false })])}>Agregar regla</button>
      <h2>Preguntas frecuentes</h2>
      <PairsEditor title="Preguntas generales" hint="Se muestran en todas las páginas de producto, después de las preguntas propias de cada artículo. Ejemplos: retiro, facturación, vigencia de la cotización." labels={['Pregunta', 'Respuesta']} limits={[200, 1000]} max={30} rows={faq} onChange={setFaq} addLabel="Agregar pregunta" long />
      <div className="rpm-form-grid">
        <Field label="Impuesto (%) · Vacío = por confirmar" name="tax" type="number" min={0} max={100} step={0.01} defaultValue={c.taxBps === null ? '' : c.taxBps / 100} />
        <label className="rpm-check"><input name="demo" type="checkbox" defaultChecked={c.demo} />Catálogo de muestra (precios ilustrativos)</label>
      </div>
      <p className="rpm-notice">Desactiva el modo de muestra cuando hayas cargado y revisado los datos reales. Las reglas desactivadas no modifican ningún precio.</p>
      <p className="rpm-form-status" role="status">{status}</p>
      <button className="rpm-btn" disabled={busy || !data.initialized}>Guardar configuración</button>
    </form>
  );
}
