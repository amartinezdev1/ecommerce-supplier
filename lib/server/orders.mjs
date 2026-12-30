import { fail } from '../pricing.mjs';
/** Pasos de un pedido aceptado. Se puede volver un paso atrás por si se marcó por error. */
export const orderSteps={
  'aceptada':['en preparación'],
  'en preparación':['lista para retirar','aceptada'],
  'lista para retirar':['entregada','en preparación'],
};
export const orderStatuses=Object.keys(orderSteps);
/** Lo que espera una respuesta de RPM y lo que espera al cliente. */
export const pendingStatuses=['solicitud','en revisión','cambios solicitados','contactado'];
export const reviewStatuses=['solicitud','en revisión','contactado','cerrado'];

/** Suma (`sign` 1) o resta (`sign` -1) las unidades a las existencias. Devuelve lo que realmente se movió: lo que está "por confirmar" no se cuenta. */
async function move(tx,branchId,lines,sign){
  const moved=[];
  // Siempre en el mismo orden, para que dos pedidos a la vez no se bloqueen entre sí.
  for(const id of [...new Set(lines.map(l=>l.id))].sort((a,b)=>a-b)){
    const data=(await tx.query('SELECT data FROM rpm.products WHERE id=$1 FOR UPDATE',[id])).rows[0]?.data,v=data?.inventory?.[branchId];
    if(!v){if(sign<0)fail('Un producto ya no está disponible. Revisa el pedido.',409);continue;}
    let changed=false;
    for(const l of lines.filter(l=>l.id===id)){
      const now=l.variant===undefined?v.stock:v.stocks?.[l.variant];
      if(now===null||now===undefined)continue;
      const next=now+sign*l.qty;
      if(next<0)fail(`${data.name}${l.option?` (${l.option})`:''}: solo quedan ${now}. Revisa las cantidades.`,409);
      if(l.variant===undefined)v.stock=Math.min(999999,next);else v.stocks[l.variant]=Math.min(999999,next);
      moved.push({id,qty:l.qty,...(l.variant===undefined?{}:{variant:l.variant})});changed=true;
    }
    if(!changed)continue;
    if(v.stocks){const all=Object.values(v.stocks);v.stock=all.includes(null)?null:Math.min(999999,all.reduce((s,n)=>s+n,0));}
    await tx.query('UPDATE rpm.products SET data=$1::jsonb,version=version+1 WHERE id=$2',[JSON.stringify(data),id]);
  }
  return moved;
}
/** Aparta las unidades del pedido. Falla sin cambiar nada si ya no alcanzan. */
export const reserve=async(tx,data)=>({...data,reserved:await move(tx,data.branch.id,data.lines,-1)});
/** Devuelve a la tienda lo apartado por un pedido que no se entregará. */
export async function release(tx,data){
  const {reserved,...rest}=data;
  if(reserved?.length)await move(tx,data.branch.id,reserved,1);
  return rest;
}
/** Registra un cambio de estado en la historia del pedido. */
export const withEvent=(data,status,by)=>({...data,events:[...(data.events||[]),{status,at:new Date().toISOString(),by}]});
