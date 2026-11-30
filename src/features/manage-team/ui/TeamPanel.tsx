'use client';
import { useState, type FormEvent } from 'react';
import { useAdmin, type Member } from '@/entities/admin';
import { api } from '@/shared/api';
import { toast } from '@/shared/model/toast';
import { Field, Select } from '@/shared/ui';

/** Acceso del personal: autorizar, desactivar y reactivar cuentas. */
export function TeamPanel() {
  const { data, reload } = useAdmin();
  const [status, setStatus] = useState('');
  const save = async (m: Member, message?: string) => {
    try { await api('admin/members', m); await reload(); if (message) toast(message); }
    catch (e) { setStatus((e as Error).message); toast((e as Error).message); }
  };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    setStatus('Guardando…');
    await save({ email: String(f.get('email')), role: f.get('role') === 'owner' ? 'owner' : 'staff', active: true }, 'Acceso autorizado. La persona ya puede iniciar sesión.');
    setStatus(''); form.reset();
  };
  return (
    <>
      <h2>Acceso del personal</h2>
      <p>Solo las cuentas autorizadas pueden modificar el catálogo. Los clientes pueden consultar y cotizar.</p>
      <p className="rpm-notice">Administrador principal: {data.ownerEmail}</p>
      <form id="rpm-team-form" className="rpm-row" onSubmit={submit}>
        <Field label="Correo de la cuenta" name="email" type="email" required />
        <Select label="Permisos" name="role" defaultValue="staff" options={[['staff', 'Personal · Artículos e importaciones'], ['owner', 'Administrador · Configuración y accesos']]} />
        <button className="rpm-btn">Autorizar acceso</button>
      </form>
      <p className="rpm-form-status" role="status">{status}</p>
      <div className="rpm-table-wrap">
        <table className="rpm-table">
          <thead><tr><th>Correo</th><th>Permisos</th><th>Estado</th><th /></tr></thead>
          <tbody>{data.members.map(m => (
            <tr key={m.email}><td>{m.email}</td><td>{m.role === 'owner' ? 'Administrador' : 'Personal'}</td><td>{m.active ? 'Activo' : 'Desactivado'}</td>
              <td><button className="rpm-text-btn" onClick={() => save({ ...m, active: !m.active })}>{m.active ? 'Desactivar' : 'Reactivar'}</button></td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
