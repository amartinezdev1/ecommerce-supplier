import { fail } from '../pricing.mjs';
export function buyerDetails(value) {
  if (!value || typeof value !== 'object') fail('Completa tus datos de contacto.');
  const text=(key,max)=>{const s=value[key]??'';if(typeof s!=='string'||s.length>max)fail('Revisa tus datos de contacto.');return s.trim();};
  const type=value.type??(value.business?'emprendedor':'particular');
  if(!['particular','emprendedor','empresa'].includes(type))fail('Selecciona un tipo de cliente válido.');
  const customer={type,name:text('name',120),business:text('business',160),ruc:text('ruc',40),email:text('email',254),phone:text('phone',40)};
  if(type==='empresa'&&customer.business.length<2)fail('Indica el nombre de la empresa.');
  if(/[\x00-\x1f\x7f]/.test(customer.ruc))fail('Revisa tu RUC.');
  if(type==='particular'){customer.business='';customer.ruc='';}
  if(customer.name.length<2)fail('Indica tu nombre.');
  if(!customer.email&&!customer.phone)fail('Indica un correo o teléfono de contacto.');
  if(customer.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email))fail('Revisa tu correo electrónico.');
  if(customer.phone&&!/^\+?[\d\s().-]+$/.test(customer.phone))fail('Revisa tu teléfono.');
  if(customer.phone&&(customer.phone.replace(/\D/g,'').length<7||customer.phone.replace(/\D/g,'').length>15))fail('Revisa tu teléfono.');
  return customer;
}
/** Notas del cliente por producto: solo de productos de la cotización, hasta 500 caracteres cada una. */
export function quoteNotes(list,lines) {
  if(list===undefined||list===null)return {};
  if(!Array.isArray(list)||list.length>200)fail('Revisa las notas de tus productos.');
  const notes=[];
  for(const n of list){
    const line=lines.find(l=>l.id===n?.id),text=typeof n?.text==='string'?n.text.trim():'';
    if(!line||!text||notes.some(x=>x.id===line.id))continue;
    if(text.length>500)fail('Cada nota admite hasta 500 caracteres.');
    notes.push({id:line.id,name:line.name,text});
  }
  return notes.length?{notes}:{};
}
export const buyerQuoteStatuses=['solicitud','en revisión','oferta disponible','aceptada','cambios solicitados','rechazada','en preparación','lista para retirar','entregada','contactado','cerrado','cancelada'];
