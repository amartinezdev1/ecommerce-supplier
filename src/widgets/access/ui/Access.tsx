'use client';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import { imageSrc } from '@/shared/lib/image';
import './access.css';

/** Segundos antes de poder pedir otro código (el servicio de correo admite uno por minuto). */
const WAIT = 60;
const photos = [['tile-cocina', 'tile-hogar'], ['tile-electronica', 'tile-ropa']];
const copy = {
  team: { area: 'Administración', title: 'Entra al panel', text: 'Escribe el correo de tu cuenta y te enviamos un código para entrar.', foot: <>¿Eres cliente? <a href={routes.access('/?cuenta=1')}>Entra a tu cuenta</a></> },
  customer: { area: 'Tu cuenta', title: 'Entra a tu cuenta', text: 'Consulta tus cotizaciones desde cualquier dispositivo. Si es tu primera vez, creamos tu cuenta con tu correo.', foot: <a href="/">Volver a la tienda</a> },
};

function Shell({ area, foot, children }: { area: string; foot?: ReactNode; children: ReactNode }) {
  return (
    <div id="rpm-access" lang="es">
      <main className="ax-left">
        <a className="ax-brand" href="/" aria-label="RPM Rebajas por Minuto, ir a la tienda"><b>RPM</b><span>Rebajas por Minuto<small>{area}</small></span></a>
        <div className="ax-mid">{children}</div>
        <div className="ax-foot">{foot}</div>
      </main>
      <aside className="ax-photos" aria-hidden="true">{photos.map((column, i) => <div key={i}>{column.map(key => <img key={key} src={imageSrc(key)} alt="" />)}</div>)}</aside>
    </div>
  );
}

const local = (host: string) => host === 'localhost' || host === '127.0.0.1';
async function send(action: 'request-code' | 'verify-code', body: object): Promise<{ returnTo?: string }> {
  const r = await fetch(`/auth/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(result.error || 'No fue posible continuar. Intenta de nuevo.');
  return result;
}

/** Acceso con código por correo, para el equipo o para clientes. `origin` es la dirección configurada de la aplicación. */
export function AccessPage({ audience, returnTo, origin }: { audience: keyof typeof copy; returnTo: string; origin: string | null }) {
  const t = copy[audience];
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    // En desarrollo, localhost y 127.0.0.1 son sitios distintos para la sesión: se usa el configurado.
    if (origin && origin !== location.origin) {
      const to = new URL(origin);
      if (local(location.hostname) && local(to.hostname) && to.port === location.port) { location.replace(origin + location.pathname + location.search); return; }
    }
    // Quien ya entró no necesita otro código.
    api<{ user: unknown }>('session').then(s => { if (s.user) location.replace(returnTo); }).catch(() => {});
  }, [origin, returnTo]);
  useEffect(() => { if (!wait) return; const timer = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(timer); }, [wait]);

  const run = async (work: () => Promise<void>) => { setBusy(true); setError(''); try { await work(); } catch (e) { setError((e as Error).message); setBusy(false); } };
  const request = () => run(async () => { await send('request-code', { email }); setSent(true); setCode(''); setWait(WAIT); setBusy(false); });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!sent) request(); else run(async () => { const r = await send('verify-code', { email, code, returnTo }); location.assign(r.returnTo || returnTo); });
  };
  const failure = error && <p className="ax-error" id="ax-error" role="alert">{error}</p>;
  return (
    <Shell area={t.area} foot={t.foot}>
      {!sent ? (
        <form key="email" onSubmit={submit}>
          <h1>{t.title}</h1><p className="ax-lead">{t.text}</p>
          <label htmlFor="ax-email">Correo electrónico</label>
          <input id="ax-email" name="email" type="email" autoComplete="email" required maxLength={254} autoFocus value={email} aria-invalid={!!error} aria-describedby={error ? 'ax-error' : undefined} onChange={e => { setEmail(e.target.value); setError(''); }} />
          {failure}
          <button className="ax-main" disabled={busy}>{busy ? 'Enviando…' : 'Enviar código'}</button>
        </form>
      ) : (
        <form key="code" onSubmit={submit}>
          <h1>Revisa tu correo</h1><p className="ax-lead" role="status">Enviamos un código a <b>{email}</b></p>
          <label htmlFor="ax-code">Código</label>
          <input id="ax-code" className="ax-code" name="code" type="text" inputMode="numeric" pattern="[0-9]{6,10}" title="Escribe los números del código" autoComplete="one-time-code" required maxLength={10} autoFocus value={code} aria-invalid={!!error} aria-describedby={error ? 'ax-error' : undefined} onChange={e => { setCode(e.target.value.replace(/\D/g, '')); setError(''); }} />
          {failure}
          <button className="ax-main" disabled={busy}>{busy ? 'Un momento…' : 'Entrar'}</button>
          <div className="ax-more"><button type="button" className="ax-link" disabled={busy || wait > 0} onClick={request}>{wait ? `Enviar otro en ${wait} s` : 'Enviar otro código'}</button><button type="button" className="ax-link" disabled={busy} onClick={() => { setSent(false); setError(''); }}>Usar otro correo</button></div>
        </form>
      )}
    </Shell>
  );
}

/** Cuenta sin permiso para el panel: dice cuál es y permite cambiarla. */
export function NoAccess({ email, onSwitch }: { email: string; onSwitch: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Shell area={copy.team.area}>
      <div>
        <h1>Esta cuenta no tiene acceso</h1><p className="ax-lead"><b>{email}</b> no está autorizada en el panel. Pide acceso al administrador o entra con otra cuenta.</p>
        {error && <p className="ax-error" role="alert">{error}</p>}
        <button type="button" className="ax-main" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await onSwitch(); } catch (e) { setError((e as Error).message); setBusy(false); } }}>Entrar con otra cuenta</button>
        <div className="ax-more"><a className="ax-link" href="/">Ir a la tienda</a></div>
      </div>
    </Shell>
  );
}
