import { fail } from '../pricing.mjs';
export const editableQuoteStatuses=['solicitud','en revisión','oferta disponible','cambios solicitados','contactado'];
/** Un pedido confirmado al instante también se puede cancelar mientras RPM no empiece a prepararlo. */
export function assertEditable(row,version,cancel=false){
  if(!editableQuoteStatuses.includes(row.status)&&!(cancel&&row.status==='aceptada'&&row.data.autoConfirmed))fail('Esta solicitud ya no permite correcciones o cancelación.',409);
  if(!Number.isInteger(version)||version!==(row.data.quoteVersion||1))fail('La solicitud cambió. Actualiza el seguimiento antes de continuar.',409);
}
export function changeReason(value){
  if(typeof value!=='string'||value.trim().length<3||value.length>2000)fail('Describe el motivo (entre 3 y 2000 caracteres).');
  return value.trim();
}
export function quoteSnapshot(q){return {valid:q.valid,issues:q.issues,lines:q.lines,subtotalCents:q.subtotalCents,discountCents:q.discountCents,rule:q.rule,savingsCents:q.savingsCents,taxCents:q.taxCents,totalCents:q.totalCents,units:q.units,baseCents:q.baseCents,netCents:q.netCents,taxBps:q.taxBps,branch:q.branch,customer:q.customer,demo:q.demo};}
