'use client';
import { useState, type FormEvent } from 'react';
import { useAdmin, type Member } from '@/entities/admin';
import { api } from '@/shared/api';
import { toast } from '@/shared/model/toast';
import { Avatar, Failure, Tag } from '@/shared/ui/panel';

/** Acceso del personal: autorizar, desactivar y reactivar cuentas. Cada cambio se guarda al momento. */
export function TeamPanel() {
  const { data, reload } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (m: Member, message: string) => {
    setBusy(true); setError('');
    try { await api('admin/members', m); await reload(); toast(message); return true; }
    catch (e) { setError((e as Error).message); return false; }
    finally { setBusy(false); }
  };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (await save({ email: String(f.get('email')), role: f.get('role') === 'owner' ? 'owner' : 'staff', active: true }, 'Acceso autorizado. La persona ya puede iniciar sesión.')) form.reset();
  };
  return (
    <>
      <section className="box"><table>
        <thead><tr><th>Cuenta</th><th>Permisos</th><th>Estado</th><th><span className="sr">Acciones</span></th></tr></thead>
        <tbody>
          <tr><td><span className="pp"><Avatar name={data.ownerEmail} />{data.ownerEmail}</span></td><td>Administrador principal</td><td><Tag>Activo</Tag></td><td /></tr>
          {data.members.filter(m => m.email !== data.ownerEmail).map(m => <tr key={m.email}><td><span className="pp"><Avatar name={m.email} />{m.email}</span></td><td>{m.role === 'owner' ? 'Administrador' : 'Personal'}</td><td><Tag tone={m.active ? undefined : 'k'}>{m.active ? 'Activo' : 'Desactivado'}</Tag></td>
            <td className="n"><button type="button" className="link" disabled={busy} onClick={() => save({ ...m, active: !m.active }, m.active ? 'Acceso desactivado.' : 'Acceso reactivado.')}>{m.active ? 'Desactivar' : 'Reactivar'}</button></td></tr>)}
        </tbody>
      </table></section>
      <form className="box pad" onSubmit={submit}>
        <h2>Autorizar una cuenta</h2><Failure>{error}</Failure>
        <div className="two"><label className="f">Correo<input className="in" name="email" type="email" required maxLength={254} /></label><label className="f">Permisos<select className="in" name="role" defaultValue="staff"><option value="staff">Personal · Ventas y productos</option><option value="owner">Administrador · También ajustes y accesos</option></select></label></div>
        <button className="btn main gt" disabled={busy}>Autorizar acceso</button>
      </form>
    </>
  );
}
