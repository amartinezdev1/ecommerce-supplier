'use client';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { moneyLong as full } from '@/shared/lib/format';
import { addDays } from '@/shared/lib/pickup';

export type DaySales = { day: string; cents: number };
const pad = (n: number) => String(n).padStart(2, '0');
const lengthOf = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
const monthName = (month: string, style: 'long' | 'short' = 'long') => new Intl.DateTimeFormat('es-PA', { month: style, timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z')).replace('.', '');
const whole = (cents: number) => full(Math.round(cents / 100) * 100).replace(/\.00$/, '');
/** Tope del eje: cuatro divisiones de 1, 2, 2.5 o 5 por una potencia de diez. */
function axisStep(max: number) {
  const raw = Math.max(max, 400) / 4, unit = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map(n => n * unit).find(n => n >= raw)!;
}
const tick = (cents: number) => { const n = cents / 100; return n >= 1000 ? `$${+(n / 1000).toFixed(2)}k` : `$${+n.toFixed(2)}`; };

/** Ventas entregadas del mes, acumuladas día a día, frente al mes anterior a la misma fecha. */
export function SalesCard({ today, days }: { today: string; days: DaySales[] }) {
  const month = today.slice(0, 7), before = addDays(month + '-01', -1).slice(0, 7), size = lengthOf(month), now = Number(today.slice(8));
  const sums = new Map(days.map(d => [d.day, d.cents]));
  const daily = Array.from({ length: now }, (_, i) => sums.get(`${month}-${pad(i + 1)}`) || 0), old = Array.from({ length: now }, (_, i) => sums.get(`${before}-${pad(i + 1)}`) || 0);
  const add = (list: number[]) => list.reduce<number[]>((r, v) => [...r, (r.at(-1) || 0) + v], []), current = add(daily), previous = add(old), total = current[now - 1], past = previous[now - 1];
  // Solo se compara con un mes que tuvo ventas desde su inicio.
  const first = days.find(d => d.day.startsWith(before))?.day, compare = !!first && Number(first.slice(8)) <= 7;
  const step = axisStep(Math.max(total, compare ? past : 0)), top = step * 4, x = (i: number) => ((i + 1) / size) * 100, y = (v: number) => 100 - (v / top) * 100;
  const path = (list: number[]) => 'M0 100' + list.map((v, i) => ` L${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join('');
  const best = daily.indexOf(Math.max(...daily)), [dollars, decimals] = full(total).split('.'), change = total - past;
  const box = useRef<HTMLDivElement>(null), last = useRef(now - 1);
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const show = (i: number) => { last.current = Math.max(0, Math.min(now - 1, i)); setAt(last.current); };
  const point = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); show(Math.round(((e.clientX - r.left) / r.width) * size) - 1); };
  const key = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(last.current + (e.key === 'ArrowLeft' ? -1 : 1)); } if (e.key === 'Escape') setAt(null); };
  // Las etiquetas del final no se enciman cuando ambos meses van parejos.
  const gap = 17, mine = y(total), theirs = compare && Math.abs(y(past) - mine) < gap ? (past > total ? mine - gap : mine + gap) : y(past);
  return (
    <section className="box pad">
      <div className="hero">
        <div><p className="mut">Ventas de {monthName(month)} hasta hoy</p><strong>{dollars}<span className="mut">.{decimals}</span></strong></div>
        <div>{compare && <b>{change === 0 ? `Igual que en ${monthName(before)}` : `${full(Math.abs(change))} ${change < 0 ? 'menos' : 'más'} que en ${monthName(before)}`}</b>}{total > 0 && <p className="mut">El mejor día fue el {best + 1}, con {full(daily[best])}.</p>}</div>
        <button type="button" className="link mut" onClick={() => setTable(!table)}>{table ? 'Ver gráfica' : 'Ver tabla'}</button>
      </div>
      {table ? (
        <div className="sub" style={{ maxHeight: 340, marginTop: 22 }}><table>
          <thead><tr><th>Día</th><th className="n">Ventas del día</th><th className="n">Acumulado de {monthName(month)}</th>{compare && <th className="n">Acumulado de {monthName(before)}</th>}</tr></thead>
          <tbody>{daily.map((v, i) => <tr key={i}><td>{i + 1}</td><td className="n">{full(v)}</td><td className="n">{full(current[i])}</td>{compare && <td className="n">{full(previous[i])}</td>}</tr>)}</tbody>
        </table></div>
      ) : (
        <div className="line" ref={box} tabIndex={0} role="group" aria-label={`Ventas acumuladas de ${monthName(month)}: ${full(total)}.${compare ? ` ${monthName(before)} a la misma fecha: ${full(past)}.` : ''} Usa las flechas para ver cada día.`} onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)} onKeyDown={key} onFocus={e => { if (e.target.matches(':focus-visible')) show(last.current); }} onBlur={() => setAt(null)}>
          {[0, 1, 2, 3, 4].map(i => <div key={i} className="g" style={{ top: `${100 - i * 25}%` }}><span>{tick(step * i)}</span></div>)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>{compare && <><path className="a" d={`${path(previous)} L${x(now - 1)} 100Z`} /><path className="b" d={path(previous)} /></>}<path className="d" d={path(current)} /></svg>
          {[1, 8, 15, 22, 29].filter(d => d <= size).map(d => <small key={d} style={{ left: `${x(d - 1)}%` }}>{d} {monthName(month, 'short')}</small>)}
          <div className="now" style={{ left: `${x(now - 1)}%` }}><span>Hoy</span></div><i className="dot" style={{ left: `${x(now - 1)}%`, top: `${mine}%` }} />
          <div className="end" style={{ left: `${x(now - 1)}%`, top: `${mine}%` }}><b>{whole(total)}</b>{monthName(month)}</div>{compare && <div className="end mut" style={{ left: `${x(now - 1)}%`, top: `${theirs}%` }}><b>{whole(past)}</b>{monthName(before)}</div>}
          {at !== null && <><div className="cross" style={{ display: 'block', left: `${x(at)}%` }} />
            <div className="ltip" role="status" style={{ display: 'block', left: `${x(at)}%`, top: `${y(current[at])}%`, transform: `translate(-${Math.min(95, Math.max(5, x(at)))}%, calc(-100% - 18px))` }}><strong>{full(current[at])}</strong><span>hasta el {at + 1} de {monthName(month)}</span><em>{full(daily[at])} ese día{compare && ` · ${monthName(before)} iba en ${full(previous[at])}`}</em></div></>}
        </div>
      )}
    </section>
  );
}
