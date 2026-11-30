'use client';

export type PairRow = { a: string; b: string };

/** Lista editable de pares de texto (dato y valor, o pregunta y respuesta). Las filas vacías se ignoran al guardar. */
export function PairsEditor({ title, hint, labels, limits, max, rows, onChange, addLabel, long }: {
  title: string; hint: string; labels: [string, string]; limits: [number, number]; max: number;
  rows: PairRow[]; onChange: (rows: PairRow[]) => void; addLabel: string; long?: boolean;
}) {
  const patch = (i: number, next: Partial<PairRow>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...next } : r)));
  return (
    <fieldset className="rpm-pairs">
      <legend>{title}</legend>
      <p className="rpm-muted">{hint}</p>
      {rows.map((r, i) => (
        <div key={i} className={`rpm-row rpm-pair${long ? ' is-long' : ''}`}>
          <label>{labels[0]}<input value={r.a} maxLength={limits[0]} onChange={e => patch(i, { a: e.target.value })} /></label>
          <label>{labels[1]}{long
            ? <textarea value={r.b} maxLength={limits[1]} rows={2} onChange={e => patch(i, { b: e.target.value })} />
            : <input value={r.b} maxLength={limits[1]} onChange={e => patch(i, { b: e.target.value })} />}</label>
          <button type="button" className="rpm-text-btn" aria-label={`Quitar fila ${i + 1} de ${title.toLowerCase()}`} onClick={() => onChange(rows.filter((_, k) => k !== i))}>Quitar</button>
        </div>
      ))}
      <button type="button" className="rpm-text-btn" disabled={rows.length >= max} onClick={() => onChange([...rows, { a: '', b: '' }])}>{addLabel}</button>
    </fieldset>
  );
}
