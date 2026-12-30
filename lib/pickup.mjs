import { fail } from './pricing.mjs';
/** Fechas de retiro (AAAA-MM-DD) en hora de Panamá, UTC-5 todo el año. La tienda no abre los domingos. */
const DAY=86400000;
export const todayInPanama=(now=Date.now())=>new Date(now-5*3600000).toISOString().slice(0,10);
export const addDays=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);
export const isClosed=date=>new Date(date+'T00:00:00Z').getUTCDay()===0;
const isDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
/** Próximos `n` días en que se puede retirar: desde mañana, para que RPM alcance a preparar el pedido. */
export function pickupDays(n=6,now=Date.now()){
  const days=[];for(let d=addDays(todayInPanama(now),1);days.length<n;d=addDays(d,1))if(!isClosed(d))days.push(d);
  return days;
}
/** Valida la fecha que elige el cliente (desde mañana) o el equipo (`staff`, desde hoy). Vacía = sin fecha. */
export function pickupDate(value,{staff=false,now=Date.now()}={}){
  if(value===undefined||value===null||value==='')return null;
  const today=todayInPanama(now);
  if(!isDate(value))fail('Elige una fecha de retiro válida.');
  if(isClosed(value))fail('La tienda no abre los domingos. Elige otro día.');
  if(value<(staff?today:addDays(today,1))||value>addDays(today,60))fail(staff?'Elige una fecha de retiro desde hoy.':'Elige una fecha de retiro desde mañana.');
  return value;
}
