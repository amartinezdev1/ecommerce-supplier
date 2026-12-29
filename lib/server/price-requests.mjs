import { fail } from '../pricing.mjs';
export const priceRequestStatuses=['pendiente','respondida','cerrada'];
/** Solicitud de precio especial: cantidad, contacto (celular o correo) y, si quiere, precio que busca y detalles. */
export function validatePriceRequest(value) {
  if(!value||typeof value!=='object')fail('Completa la solicitud.');
  if(!Number.isInteger(value.qty)||value.qty<1||value.qty>999999)fail('Indica una cantidad entre 1 y 999999.');
  const target=value.targetCents??null;
  if(target!==null&&(!Number.isInteger(target)||target<1||target>99999999))fail('Revisa el precio que buscas.');
  const details=typeof value.details==='string'?value.details.trim():'',contact=typeof value.contact==='string'?value.contact.trim():'';
  if(details.length>2000)fail('Los detalles admiten hasta 2000 caracteres.');
  const digits=contact.replace(/\D/g,'').length;
  const valid=contact.length<=254&&(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)||(/^\+?[\d\s().-]+$/.test(contact)&&digits>=7&&digits<=15));
  if(!valid)fail('Escribe un celular o un correo válido para responderte.');
  return {qty:value.qty,targetCents:target,details,contact};
}
