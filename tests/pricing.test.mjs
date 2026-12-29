import {test} from 'node:test';import assert from 'node:assert/strict';
import {calculate,validateProduct,validateConfig,whatsapp} from '../lib/pricing.mjs';
import {initialConfig,initialProducts} from '../lib/seed.mjs';
const fixture=()=>{const c=structuredClone(initialConfig),ps=structuredClone(initialProducts);ps[0].inventory[c.branches[0].id]={enabled:true,stock:100,priceCents:1000,tiers:[{min:6,priceCents:900},{min:12,priceCents:800}]};return {c,ps,b:c.branches[0].id}};
test('Quantity tiers apply exactly at each boundary and show next tier',()=>{const {c,ps,b}=fixture();for(const [qty,price,next] of [[5,1000,1],[6,900,6],[11,900,1],[12,800,null]]){const q=calculate(ps,c,{branchId:b,items:[{id:1,qty}]});assert.equal(q.lines[0].unitCents,price);assert.equal(q.lines[0].next?.remaining??null,next);assert.equal(q.subtotalCents,qty*price)}});
test('Branch price, availability and stock are authoritative',()=>{const {c,ps,b}=fixture();ps[0].inventory[c.branches[1].id].priceCents=2200;assert.equal(calculate(ps,c,{branchId:c.branches[1].id,items:[{id:1,qty:1}]}).totalCents,2200);assert.equal(calculate(ps,c,{branchId:b,items:[{id:1,qty:101}]}).valid,false);ps[0].inventory[b].enabled=false;assert.equal(calculate(ps,c,{branchId:b,items:[{id:1,qty:1}]}).lines.length,0)});
test('Mixed discount requires multiple distinct products; strongest general rule wins without stacking',()=>{const {c,ps,b}=fixture();c.taxBps=700;c.rules=[{enabled:true,name:'Mixto',type:'mixed',threshold:12,discountBps:1000},{enabled:true,name:'Monto',type:'spend',threshold:1000,discountBps:500},{enabled:false,name:'Pendiente',type:'units',threshold:1,discountBps:9000}];let q=calculate(ps,c,{branchId:b,items:[{id:1,qty:12}]});assert.equal(q.rule,'Monto');q=calculate(ps,c,{branchId:b,items:[{id:1,qty:6},{id:2,qty:6}]});assert.equal(q.rule,'Mixto');assert.equal(q.discountCents,Math.round(q.subtotalCents*.1));assert.equal(q.taxCents,Math.round(q.netCents*.07));assert.equal(q.totalCents,q.netCents+q.taxCents)});
test('Unknown tax stays explicitly pending and WhatsApp includes entire breakdown',()=>{const {c,ps,b}=fixture(),q=calculate(ps,c,{branchId:b,items:[{id:1,qty:6}]});assert.equal(q.taxCents,null);const text=whatsapp({...q,id:'test'});assert.match(text,/DEMO-001/);assert.match(text,/Impuestos: por confirmar/);assert.match(text,/\$54.00/);assert.match(text,/MUESTRA/)});
test('Rejects duplicate, fractional, negative and excessive quantities',()=>{const {c,ps,b}=fixture();for(const items of [[{id:1,qty:1},{id:1,qty:1}],[{id:1,qty:1.5}],[{id:1,qty:-1}],[{id:1,qty:1000000}]])assert.throws(()=>calculate(ps,c,{branchId:b,items}));});
test('Invalid commercial data cannot enter the catalog',()=>{const {c,ps,b}=fixture();ps[0].inventory[b].tiers.push({min:6,priceCents:1100});assert.throws(()=>validateProduct(ps[0],c));c.taxBps=-1;assert.throws(()=>validateConfig(c));});
test('Price label for quantity tiers accepts only mayorista or emprendedor',()=>{const {c,ps}=fixture();for(const label of ['mayorista','emprendedor',undefined])assert.doesNotThrow(()=>validateProduct({...structuredClone(ps[0]),priceLabel:label},c));assert.throws(()=>validateProduct({...structuredClone(ps[0]),priceLabel:'<b>gratis</b>'},c))});
test('Specs and FAQ are trimmed, empty rows dropped and incomplete rows rejected',()=>{const {c,ps}=fixture();
 const p=validateProduct({...structuredClone(ps[0]),specs:[{label:' Peso ',value:'5 kg'},{label:'',value:''}],faq:[]},c);
 assert.deepEqual(p.specs,[{label:'Peso',value:'5 kg'}]);assert.equal(p.faq,undefined);
 assert.throws(()=>validateProduct({...structuredClone(ps[0]),specs:[{label:'Peso',value:''}]},c));
 assert.throws(()=>validateProduct({...structuredClone(ps[0]),specs:'x'},c));
 const cfg=validateConfig({...structuredClone(c),faq:[{q:'¿Factura?',a:'Sí.'}]});assert.deepEqual(cfg.faq,[{q:'¿Factura?',a:'Sí.'}]);
 assert.throws(()=>validateConfig({...structuredClone(c),faq:[{q:'x'.repeat(201),a:'y'}]}));});
test('Category tiers pool units of products that mix with their category; opted-out products count alone',()=>{const {c,ps,b}=fixture();
 const second=ps.find(p=>p.id!==1);second.cat=ps[0].cat;second.inventory[b]={enabled:true,stock:100,priceCents:500,tiers:[{min:12,priceCents:400}]};
 let q=calculate(ps,c,{branchId:b,items:[{id:1,qty:6},{id:second.id,qty:6}]});
 const [a,z]=[q.lines.find(l=>l.id===1),q.lines.find(l=>l.id===second.id)];
 assert.equal(a.tierQty,12);assert.equal(a.unitCents,800);assert.equal(z.unitCents,400);assert.equal(a.next,null);
 second.mixCategory=false;q=calculate(ps,c,{branchId:b,items:[{id:1,qty:6},{id:second.id,qty:6}]});
 assert.equal(q.lines.find(l=>l.id===1).unitCents,900);assert.equal(q.lines.find(l=>l.id===second.id).unitCents,500);
 second.mixCategory=true;second.cat='Otra';q=calculate(ps,c,{branchId:b,items:[{id:1,qty:6},{id:second.id,qty:6}]});
 assert.equal(q.lines.find(l=>l.id===1).next.remaining,6);});
test('Minimum purchase blocks the quote until reached',()=>{const {c,ps,b}=fixture();ps[0].minQty=6;
 assert.equal(calculate(ps,c,{branchId:b,items:[{id:1,qty:5}]}).valid,false);
 assert.match(calculate(ps,c,{branchId:b,items:[{id:1,qty:5}]}).issues[0].message,/compra mínima es de 6/);
 assert.equal(calculate(ps,c,{branchId:b,items:[{id:1,qty:6}]}).valid,true);});
test('Product minimum, extra photos and category flag are validated and normalized',()=>{const {c,ps}=fixture();
 const p=validateProduct({...structuredClone(ps[0]),minQty:1,mixCategory:true,photos:[]},c);
 assert.equal(p.minQty,undefined);assert.equal(p.mixCategory,undefined);assert.equal(p.photos,undefined);
 assert.equal(validateProduct({...structuredClone(ps[0]),minQty:12,mixCategory:false,photos:['p2']},c).minQty,12);
 for(const bad of [{minQty:0},{minQty:1.5},{mixCategory:'no'},{photos:['javascript:x']},{photos:Array(9).fill('p1')}])assert.throws(()=>validateProduct({...structuredClone(ps[0]),...bad},c));});
const hoodie=(over={})=>{const {c,ps,b}=fixture(),p=structuredClone(ps[0]);delete p.minQty;p.mixCategory=false;p.colors=[{name:'Gris',hex:'#A9B0B5'},{name:'Negro',hex:'#191919'}];p.sizes=['M','L'];
 for(const v of Object.values(p.inventory)){v.enabled=true;v.priceCents=3000;v.tiers=[{min:12,priceCents:2000}];v.stocks={'Gris|M':10,'Gris|L':4,'Negro|M':9,'Negro|L':0,'Rosa|M':50};}
 return {c,b,p:validateProduct({...p,...over},c)};};
test('Colors and sizes: stock per combination, derived total and invalid options rejected',()=>{
 const {c,b,p}=hoodie();assert.deepEqual(p.inventory[b].stocks,{'Gris|M':10,'Gris|L':4,'Negro|M':9,'Negro|L':0});assert.equal(p.inventory[b].stock,23);assert.equal(p.colors[0].hex,'#a9b0b5');
 const pending=structuredClone(p);pending.inventory[b].stocks['Negro|L']=null;assert.equal(validateProduct(pending,c).inventory[b].stock,null);
 const plain=validateProduct({...structuredClone(p),colors:[],sizes:[]},c);assert.equal(plain.colors,undefined);assert.equal(plain.inventory[b].stocks,undefined);
 for(const bad of [{sizes:['M','m']},{sizes:['M|L']},{sizes:['']},{sizes:'M'},{colors:[{name:'Gris',hex:'gris'}]},{colors:[{name:'a:b',hex:'#000000'}]}])assert.throws(()=>validateProduct({...structuredClone(p),...bad},c));
});
test('Each color and size is its own line; together they reach the quantity price',()=>{
 const {c,b,p}=hoodie(),run=items=>calculate([p],c,{branchId:b,items}),one=(variant,qty)=>({id:p.id,variant,qty});
 let q=run([one('Gris|M',10)]);assert.equal(q.valid,true);assert.equal(q.lines[0].unitCents,3000);assert.equal(q.lines[0].option,'Gris · M');assert.equal(q.lines[0].key,`${p.id}:Gris|M`);
 q=run([one('Gris|M',10),one('Negro|M',9)]);assert.equal(q.valid,true);assert.equal(q.lines.length,2);assert.deepEqual(q.lines.map(l=>l.unitCents),[2000,2000]);assert.equal(q.totalCents,38000);assert.match(whatsapp({...q,id:'x'}),/Gris · M/);
 for(const items of [[one('Gris|M',11)],[one('Negro|L',1)],[one('Rosa|M',1)],[one('__proto__',1)],[{id:p.id,qty:1}]]){const r=run(items);assert.equal(r.valid,false);assert.ok(r.issues[0].key);}
 assert.throws(()=>run([one('Gris|M',1),one('Gris|M',2)]));assert.throws(()=>run([one(5,1)]));
});
test('Minimum purchase and the mixed-products rule count the product once, not each color',()=>{
 const {c,b,p}=hoodie({minQty:6}),items=(a,z)=>[{id:p.id,variant:'Gris|M',qty:a},{id:p.id,variant:'Negro|M',qty:z}];
 assert.equal(calculate([p],c,{branchId:b,items:items(3,3)}).valid,true);const low=calculate([p],c,{branchId:b,items:items(2,3)});assert.equal(low.valid,false);assert.equal(low.issues.length,1);
 c.rules=[{name:'Combinada',type:'mixed',threshold:5,discountBps:1000,enabled:true}];assert.equal(calculate([p],c,{branchId:b,items:items(3,3)}).discountCents,0);
});
