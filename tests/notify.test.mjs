import test from 'node:test';
import assert from 'node:assert/strict';
import { noticeText, sendNotice } from '../lib/server/notify.mjs';
const quote={id:'abcdef12-0000',customer:{name:'Ana',phone:'6000-0000'},pickupDate:'2027-01-04',totalCents:6000,lines:[{qty:3,name:'Sudadera',option:'Negro · L',lineCents:6000}],notes:[{name:'Sudadera',text:'Empacar por talla'}]};
test('El aviso dice quién, qué y dónde responder',()=>{
  const m=noticeText({type:'pedido',quote},'https://tienda.example');assert.match(m.subject,/Pedido confirmado: Ana · \$60\.00/);assert.match(m.text,/3 × Sudadera · Negro · L/);assert.match(m.text,/Empacar por talla/);assert.match(m.text,/\/admin\/pedidos\/abcdef12-0000$/);
  assert.match(noticeText({type:'precio especial',request:{qty:100,product:'Vela',targetCents:1000,details:'',contact:'a@b.co'}},'').subject,/100 × Vela/);
});
test('Un fallo del correo no interrumpe el pedido',async()=>{
  const sent=[];assert.equal(await sendNotice({type:'solicitud',quote},{sendMail:async m=>sent.push(m)}),true);assert.equal(sent.length,1);
  const error=console.error;console.error=()=>{};try{assert.equal(await sendNotice({type:'solicitud',quote},{sendMail:async()=>{throw new Error('sin red')}}),false)}finally{console.error=error}
});
