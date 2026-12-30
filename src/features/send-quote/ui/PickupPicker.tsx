import { dayParts, longDay } from '@/shared/lib/pickup';

/** Día en que el cliente pasa por su pedido: los próximos días en que abre la tienda. */
export function PickupPicker({ days, value, disabled, onChange, place }: { days: string[]; value: string; disabled: boolean; onChange: (day: string) => void; place?: string }) {
  return (
    <section className="rpm-q-pickup">
      <h2>¿Cuándo pasas por tu pedido?</h2>
      <p>Retiro gratis en {place}.</p>
      <fieldset disabled={disabled}>
        <legend className="rpm-sr-only">Día de retiro</legend>
        {days.map(day => {
          const { week, day: number } = dayParts(day);
          return <label key={day}><input type="radio" name="pickup" value={day} checked={value === day} onChange={() => onChange(day)} aria-label={longDay(day)} /><span aria-hidden><small>{week}</small>{number}</span></label>;
        })}
      </fieldset>
    </section>
  );
}
