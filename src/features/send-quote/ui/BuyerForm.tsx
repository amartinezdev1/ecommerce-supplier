import type { Dispatch, FormEvent, ReactNode, Ref, SetStateAction } from 'react';
import { buyerTypeLabels, type BuyerDetails, type BuyerType } from '@/entities/quote';

/** Paso 2: tipo de cliente y datos de contacto. */
export function BuyerForm({ customer, onChange, onSubmit, busy, error, titleRef, children }: {
  customer: BuyerDetails; onChange: Dispatch<SetStateAction<BuyerDetails>>; onSubmit: (e: FormEvent) => void; busy: boolean; error: string; titleRef: Ref<HTMLHeadingElement>; children?: ReactNode;
}) {
  const field = (key: 'name' | 'business' | 'ruc' | 'email' | 'phone') => ({ id: `rpm-buyer-${key}`, value: customer[key], onChange: (e: { target: { value: string } }) => onChange(v => ({ ...v, [key]: e.target.value })) });
  const company = customer.type === 'empresa';
  return (
    <form id="rpm-buyer-form" className="rpm-q-form" onSubmit={onSubmit}>
      <h2 ref={titleRef} tabIndex={-1}>Tus datos</h2>
      <p>Para responderte. No necesitas una cuenta.</p>
      <fieldset disabled={busy} className="rpm-q-types">
        <legend className="rpm-sr-only">Tipo de cliente</legend>
        {(Object.keys(buyerTypeLabels) as BuyerType[]).map(type => (
          <label key={type}><input type="radio" name="buyer-type" value={type} checked={customer.type === type} onChange={() => onChange(v => ({ ...v, type }))} /><span>{buyerTypeLabels[type].split(' /')[0]}</span></label>
        ))}
      </fieldset>
      <fieldset disabled={busy} className="rpm-q-fields">
        <legend className="rpm-sr-only">Contacto</legend>
        <label className="is-wide">Nombre completo<input {...field('name')} name="name" autoComplete="name" required minLength={2} maxLength={120} /></label>
        {customer.type !== 'particular' && <>
          <label>{company ? 'Nombre de la empresa' : 'Nombre del negocio (opcional)'}<input {...field('business')} name="organization" autoComplete="organization" required={company} minLength={company ? 2 : undefined} maxLength={160} /></label>
          <label>RUC (opcional)<input {...field('ruc')} name="ruc" autoComplete="off" maxLength={40} /></label>
        </>}
        <label>Celular<input {...field('phone')} type="tel" name="tel" autoComplete="tel" maxLength={40} aria-describedby="rpm-buyer-hint" /></label>
        <label>Correo<input {...field('email')} type="email" name="email" autoComplete="email" maxLength={254} aria-describedby="rpm-buyer-hint" /></label>
      </fieldset>
      <p id="rpm-buyer-hint">Con uno de los dos basta: celular o correo.</p>
      {children}
      {error && <p className="rpm-error" role="alert">{error}</p>}
    </form>
  );
}
