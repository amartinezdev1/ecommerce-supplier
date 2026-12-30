import nodemailer from 'nodemailer';
import { currency } from '../pricing.mjs';
const settings=()=>({
  user:(process.env.MAIL_USER||process.env.RPM_ADMIN_EMAIL||'').trim(),
  pass:(process.env.GOOGLE_APP_PASSWORD||'').replace(/\s/g,''),
  to:(process.env.RPM_NOTIFY_EMAIL||process.env.RPM_ADMIN_EMAIL||'').trim(),
});
const contact=c=>[c?.name,c?.business,c?.phone,c?.email].filter(Boolean).join(' · ');
/** Texto del aviso para el equipo de RPM. */
export function noticeText(event,url){
  const {type,quote:q,request:r}=event;
  if(type==='precio especial')return {subject:`Piden precio especial: ${r.qty} × ${r.product}`,text:[`${r.qty} unidades de ${r.product}`,r.targetCents?`Precio que busca: ${currency(r.targetCents)} por unidad`:'',r.details,`Contacto: ${r.contact}`,'',`Responder: ${url}/admin/cotizaciones`].filter((x,i)=>x||i===4).join('\n')};
  const titles={pedido:'Pedido confirmado',solicitud:'Nueva cotización por responder',aceptada:'Aceptaron tu propuesta',cambios:'Piden un cambio en tu propuesta',cancelada:'Cancelaron un pedido'};
  const review=type==='solicitud'||type==='cambios';
  return {subject:`${titles[type]}: ${q.customer?.name||'Cliente'} · ${currency(q.totalCents)}`,text:[
    `${titles[type]} (${q.number?'#'+q.number:q.id.slice(0,8).toUpperCase()})`,contact(q.customer),q.pickupDate?`Retira: ${q.pickupDate}`:'','',
    ...q.lines.map(l=>`${l.qty} × ${l.name}${l.option?` · ${l.option}`:''} = ${currency(l.lineCents)}`),`Total: ${currency(q.totalCents)}`,
    ...(q.notes||[]).map(n=>`Nota de ${n.name}: ${n.text}`),type==='cambios'?`El cliente dice: ${q.buyerResponse?.message}`:'','',`Abrir: ${url}/admin/${review?'cotizaciones':'pedidos'}/${q.id}`].join('\n').replace(/\n{3,}/g,'\n\n')};
}
/** Avisa por correo al equipo. Un fallo del correo nunca afecta al pedido, que ya quedó guardado. */
export async function sendNotice(event,transport){
  const {user,pass,to}=settings();
  if(!transport&&(!user||!pass||!to)){console.warn('RPM: aviso sin enviar, falta configurar el correo.');return false;}
  try{
    const mailer=transport||nodemailer.createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user,pass},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000});
    await mailer.sendMail({from:{name:'RPM Rebajas por Minuto',address:user||'rpm@localhost'},to:to||user,...noticeText(event,(process.env.APP_URL||'').replace(/\/$/,''))});
    return true;
  }catch(error){console.error('RPM: no se pudo enviar el aviso.',error.code||error.message);return false;}
}
