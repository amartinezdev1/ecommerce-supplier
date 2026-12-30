import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createApi } from '../lib/server/api.mjs';
import { initialConfig,initialProducts } from '../lib/seed.mjs';
import { pickupDays,todayInPanama } from '../lib/pickup.mjs';
const origin='http://127.0.0.1:8871';
const buyer={name:'Comprador de prueba',business:'Tienda de prueba',email:'buyer@example.com',phone:''};
test('API con PostgreSQL: permisos, precios, transacciones, historial y PDF',{skip:!process.env.TEST_DATABASE_URL},async t=>{
  const admin=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL,max:1}),name='rpm_test_'+randomUUID().replaceAll('-','');
  await admin.query(`CREATE DATABASE "${name}"`);
  const url=new URL(process.env.TEST_DATABASE_URL);url.pathname='/'+name;
  const db=new pg.Pool({connectionString:url.href,max:5});
  t.after(async()=>{await db.end();await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);await admin.end()});
  const setup=await readFile(new URL('../supabase/setup.sql',import.meta.url),'utf8');
  await db.query(setup);
  await db.query(setup);
  const owner={userId:'verified-owner',email:'owner@example.com',displayName:'Owner'},customer={userId:'verified-customer',email:'customer@example.com',displayName:'Customer'};
  let user=null,uploads=0;const notices=[];
  const api=createApi({db,getUser:async()=>user,ownerEmail:owner.email,putImage:async()=>{uploads++},notify:e=>notices.push(e.type)});
  const call=(path,data,headers={})=>api(new Request(origin+'/api/'+path,{method:data===undefined?'GET':'POST',headers:{...(data!==undefined?{'Content-Type':'application/json',Origin:origin}:{}),...headers},...(data!==undefined?{body:JSON.stringify(data)}:{})}));
  await t.test('Visitante no obtiene permisos aunque falsifique encabezados',async()=>{assert.equal((await call('admin/catalog',undefined,{'x-user-email':owner.email,'x-user-id':owner.userId})).status,401);assert.deepEqual(await (await call('session')).json(),{user:null,role:null});});
  await t.test('Rechaza solicitudes de otro origen y acceso al historial sin sesión',async()=>{assert.equal((await call('quotes',{},{Origin:'https://otro.example'})).status,403);assert.equal((await call('history')).status,401);});
  let catalog;
  await t.test('Catálogo público y administración verificada',async()=>{catalog=await (await call('catalog')).json();assert.equal(catalog.products.length,10);user=owner;assert.equal((await call('admin/catalog')).status,200);});
  await t.test('Escalas y precios se calculan desde el servidor',async()=>{
    const full=await (await call('admin/catalog')).json();const p=structuredClone(full.products.find(p=>p.id===1));p.inventory[initialConfig.branches[0].id].tiers=[{min:6,priceCents:5000}];
    assert.equal((await call('admin/product',{product:p,version:p.version})).status,200);
    const q=await (await call('calculate',{branchId:initialConfig.branches[0].id,items:[{id:1,qty:6,priceCents:1}]})).json();assert.equal(q.lines[0].unitCents,5000);assert.equal(q.totalCents,30000);await db.query(setup);const after=await (await call('catalog')).json();assert.equal(after.products.find(x=>x.id===1).inventory[initialConfig.branches[0].id].tiers[0].priceCents,5000);
  });
  await t.test('Dos ediciones simultáneas no se sobrescriben',async()=>{
    const c=await (await call('admin/catalog')).json(),p=c.products.find(p=>p.id===2),before=c.config.version;
    const results=await Promise.all([call('admin/product',{product:{...p,name:'Edición A'},version:p.version}),call('admin/product',{product:{...p,name:'Edición B'},version:p.version})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    const after=await (await call('admin/catalog')).json();assert.equal(after.config.version,before+1);assert.equal(after.products.find(x=>x.id===2).version,p.version+1);
  });
  await t.test('Una importación con conflicto revierte todas sus filas',async()=>{
    const c=await (await call('admin/catalog')).json(),first=structuredClone(c.products.find(p=>p.id===1)),second=structuredClone(c.products.find(p=>p.id===2));first.name='No debe guardarse';second.version=0;
    assert.equal((await call('admin/import',{products:[first,second]})).status,409);const after=await (await call('admin/catalog')).json();assert.equal(after.config.version,c.config.version);assert.equal(after.products.find(p=>p.id===1).name,c.products.find(p=>p.id===1).name);
  });
  await t.test('Importación nueva conserva secuencia y se ve entre equipos',async()=>{
    const p=structuredClone(initialProducts[0]);delete p.id;p.sku='RPM-REAL-001';p.name='Artículo importado';assert.equal((await call('admin/import',{products:[p]})).status,200);const c=await (await call('catalog')).json();assert(c.products.find(x=>x.sku===p.sku).id>10);
  });
  await t.test('Notas por producto: se guardan con la solicitud y salen en el PDF',async()=>{
    user=null;const base={customer:buyer,branchId:initialConfig.branches[0].id,items:[{id:1,qty:2},{id:7,qty:3,variant:'Gris|M'}]};
    assert.equal((await call('quotes',{...base,notes:[{id:7,text:'x'.repeat(501)}]})).status,400);assert.equal((await call('quotes',{...base,notes:'hola'})).status,400);
    const q=await (await call('quotes',{...base,notes:[{id:7,text:' Empacar por talla '},{id:3,text:'No está en la cotización'},{id:1,text:'  '}]})).json();
    assert.deepEqual(q.notes,[{id:7,name:'Sudadera oversize',text:'Empacar por talla'}]);
    const headers={'x-quote-token':q.token},saved=await (await call('quotes/'+q.id,undefined,headers)).json();assert.deepEqual(saved.notes,q.notes);
    assert.equal((await call('quotes/'+q.id+'/pdf',undefined,headers)).status,200);assert.equal((await call('quote-preview/pdf',{...base,notes:[{id:7,text:'Borrador'}]})).status,200);
    assert.equal((await (await call('quotes',base)).json()).notes,undefined);
  });
  await t.test('Precio especial: cualquiera lo pide, solo el equipo lo ve y lo atiende',async()=>{
    user=null;const ok={qty:100,targetCents:1550,details:' Negro, talla M ',contact:'6000-0000'};
    for(const bad of [{...ok,qty:0},{...ok,qty:1.5},{...ok,targetCents:-1},{...ok,contact:''},{...ok,contact:'abc'},{...ok,details:'x'.repeat(2001)}])assert.equal((await call('products/7/price-request',bad)).status,400);
    assert.equal((await call('products/99999/price-request',ok)).status,404);
    assert.equal((await call('products/7/price-request',ok)).status,201);
    assert.equal((await call('products/7/price-request',{qty:30,contact:'buyer@example.com'})).status,201);
    assert.equal((await call('admin/price-requests')).status,401);user=customer;assert.equal((await call('admin/price-requests')).status,403);
    user=owner;let list=await (await call('admin/price-requests')).json();assert.equal(list.length,2);
    const r=list.find(x=>x.qty===100);assert.equal(r.targetCents,1550);assert.equal(r.details,'Negro, talla M');assert.equal(r.sku,'DEMO-007');
    assert.equal((await call('admin/price-request-status',{id:r.id,status:'otra'})).status,400);assert.equal((await call('admin/price-request-status',{id:r.id,status:'respondida'})).status,200);
    list=await (await call('admin/price-requests')).json();assert.equal(list.at(-1).status,'respondida');
  });
  await t.test('PDF de borrador no envía solicitudes a administración',async()=>{
    user=null;const before=await db.query('SELECT count(*)::int AS n FROM rpm.quotes');
    const response=await call('quote-preview/pdf',{branchId:initialConfig.branches[0].id,items:[{id:1,qty:6}]});
    assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'application/pdf');assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0,4).toString(),'%PDF');
    const after=await db.query('SELECT count(*)::int AS n FROM rpm.quotes');assert.equal(after.rows[0].n,before.rows[0].n);
    assert.equal((await call('quote-preview/pdf',{branchId:initialConfig.branches[0].id,items:[]})).status,400);
  });
  await t.test('Datos del comprador: contacto obligatorio, límites y formato',async()=>{
    user=null;const before=(await db.query('SELECT count(*)::int AS n FROM rpm.quotes')).rows[0].n;
    for(const customer of [undefined,{name:'Ana',email:'',phone:''},{...buyer,email:'invalido'},{...buyer,name:'x'},{...buyer,phone:'abc'}]){
      assert.equal((await call('quotes',{customer,branchId:initialConfig.branches[0].id,items:[{id:1,qty:6}]})).status,400);
    }
    assert.equal((await db.query('SELECT count(*)::int AS n FROM rpm.quotes')).rows[0].n,before);
  });
  await t.test('Empresas y emprendedores conservan sus datos; particulares no necesitan RUC',async()=>{
    user=null;const base={branchId:initialConfig.branches[0].id,items:[{id:1,qty:6}]};
    for(const customer of [
      {type:'empresa',name:'Ana Empresa',business:'Comercial de prueba',ruc:'123-456-789',email:'empresa@example.com',phone:''},
      {type:'emprendedor',name:'Ana Emprende',business:'Mi emprendimiento',ruc:'',email:'',phone:'6000-0000'},
      {type:'particular',name:'Ana Particular',business:'',ruc:'',email:'particular@example.com',phone:''}
    ]){
      const response=await call('quotes',{...base,customer});assert.equal(response.status,201);
      const q=await response.json();assert.equal(q.customer.type,customer.type);assert.equal(q.customer.ruc,customer.ruc);assert.equal(q.customer.business,customer.business);
      const stored=await (await call('quotes/'+q.id,undefined,{'X-Quote-Token':q.token})).json();assert.deepEqual(stored.customer,q.customer);
    }
    assert.equal((await call('quotes',{...base,customer:{...buyer,type:'empresa',business:''}})).status,400);
    assert.equal((await call('quotes',{...base,customer:{...buyer,type:'otro'}})).status,400);
    assert.equal((await call('quotes',{...base,customer:{...buyer,type:'empresa',ruc:'x'.repeat(41)}})).status,400);
  });
  let saved;
  await t.test('Cotización, token de acceso y PDF',async()=>{
    user=null;saved=await (await call('quotes',{customer:buyer,branchId:initialConfig.branches[0].id,items:[{id:1,qty:6}]})).json();assert.equal(saved.totalCents,30000);assert.equal(saved.status,'solicitud');assert.equal('whatsappUrl' in saved,false);
    assert.equal((await call('quotes/'+saved.id)).status,403);assert.equal((await call('quotes/'+saved.id,undefined,{'X-Quote-Token':saved.token})).status,200);
    const response=await call('quotes/'+saved.id+'/pdf',{}, {'X-Quote-Token':saved.token});assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'application/pdf');assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0,4).toString(),'%PDF');
  });
  await t.test('Solicitud anónima llega a administración y permite seguimiento interno',async()=>{
    user=owner;const list=(await (await call('admin/inbox')).json()).items;assert(list.some(q=>q.id===saved.id&&q.status==='solicitud'));
    assert.equal((await call('admin/quote-status',{id:saved.id,status:'en revisión'})).status,200);
    user=null;const tracked=await (await call('quotes/'+saved.id,undefined,{'X-Quote-Token':saved.token})).json();assert.equal(tracked.status,'en revisión');
  });
  await t.test('Seguimiento privado y respuesta a propuesta con versión vigente',async()=>{
    user=owner;assert.equal((await call('admin/quote-proposal',{id:saved.id,message:'Precios confirmados para esta selección.',validUntil:new Date(Date.now()+86400000).toISOString()})).status,200);
    user=null;assert.equal((await call('quotes/'+saved.id,undefined,{'X-Quote-Token':'incorrecto'})).status,403);
    const headers={'X-Quote-Token':saved.token};let q=await (await call('quotes/'+saved.id,undefined,headers)).json();assert.equal(q.status,'oferta disponible');assert.equal(q.customer.email,buyer.email);assert.equal(q.proposal.version,1);
    assert.equal((await call('quotes/'+saved.id+'/response',{action:'accept',version:0},headers)).status,409);
    assert.equal((await call('quotes/'+saved.id+'/response',{action:'changes',message:'',version:1},headers)).status,400);
    assert.equal((await call('quotes/'+saved.id+'/response',{action:'changes',message:'Necesito revisar las cantidades.',version:1},headers)).status,200);
    user=owner;await call('admin/quote-proposal',{id:saved.id,message:'Nueva propuesta revisada.',validUntil:new Date(Date.now()+86400000).toISOString()});user=null;
    assert.equal((await call('quotes/'+saved.id+'/response',{action:'accept',version:1},headers)).status,409);
    assert.equal((await call('quotes/'+saved.id+'/response',{action:'accept',version:2},headers)).status,200);
    assert.equal((await call('quotes/'+saved.id+'/response',{action:'accept',version:2},headers)).status,409);
    q=await (await call('quotes/'+saved.id,undefined,headers)).json();assert.equal(q.status,'aceptada');assert.equal(q.buyerResponse.version,2);
    user=owner;assert.equal((await call('admin/quote-proposal',{id:saved.id,message:'Cambio posterior.',validUntil:new Date(Date.now()+86400000).toISOString()})).status,409);user=null;
  });
  await t.test('Propuesta vencida: no aceptar, sí solicitar revisión',async()=>{
    user=null;const q=await (await call('quotes',{customer:buyer,branchId:initialConfig.branches[0].id,items:[{id:1,qty:6}]})).json();
    user=owner;await call('admin/quote-proposal',{id:q.id,message:'Propuesta para comprobar vencimiento.',validUntil:new Date(Date.now()+86400000).toISOString()});
    await db.query("UPDATE rpm.quotes SET data=jsonb_set(data,'{proposal,validUntil}',to_jsonb('2000-01-01T00:00:00Z'::text)) WHERE id=$1",[q.id]);
    user=null;const headers={'X-Quote-Token':q.token};assert.equal((await call('quotes/'+q.id+'/response',{action:'accept',version:1},headers)).status,409);
    assert.equal((await call('quotes/'+q.id+'/response',{action:'changes',message:'Solicito renovar la vigencia.',version:1},headers)).status,200);
  });
  await t.test('Una sola tienda pública sin mezclar inventarios ni borrar el catálogo histórico',async()=>{
    const c=await (await call('catalog')).json();assert.deepEqual(c.config.branches.map(b=>b.name),['Av. Obaldía']);
    assert.deepEqual(Object.keys(c.products[0].inventory),[initialConfig.branches[0].id]);
    user=owner;const full=await (await call('admin/catalog')).json();assert.equal(full.config.branches.length,3);assert.equal(Object.keys(full.products[0].inventory).length,3);user=null;
    assert.equal((await call('quotes',{customer:buyer,branchId:initialConfig.branches[1].id,items:[{id:1,qty:6}]})).status,400);
  });
  await t.test('Correcciones privadas: revisión previa, precios vigentes e historial sin duplicar solicitudes',async()=>{
    user=null;const q=await (await call('quotes',{customer:buyer,branchId:initialConfig.branches[0].id,items:[{id:1,qty:6}]})).json();
    const headers={'X-Quote-Token':q.token},path='quotes/'+q.id;
    const input={quoteVersion:q.quoteVersion,customer:{...buyer,name:'Contacto corregido'},items:[{id:1,qty:12,priceCents:1}],reason:'Necesito doce unidades.'};
    assert.equal((await call(path+'/amend-preview',input,{'X-Quote-Token':'incorrecto'})).status,403);
    for(const bad of [{...input,items:[]},{...input,reason:''},{...input,items:[{id:1,qty:1.5}]},{...input,items:[{id:1,qty:999999}]}])assert.equal((await call(path+'/amend-preview',bad,headers)).status,400);
    const preview=await (await call(path+'/amend-preview',input,headers)).json();assert.equal(preview.calculation.totalCents,60000);
    assert.equal((await (await call(path,undefined,headers)).json()).totalCents,30000);
    assert.equal((await call(path+'/amend',{...input,catalogVersion:preview.catalogVersion-1},headers)).status,409);
    assert.equal((await call(path+'/amend',{...input,catalogVersion:preview.catalogVersion},headers)).status,200);
    const after=await (await call(path,undefined,headers)).json();assert.equal(after.id,q.id);assert.equal(after.totalCents,60000);assert.equal(after.original.totalCents,30000);assert.equal(after.original.customer.name,buyer.name);assert.equal(after.customer.name,'Contacto corregido');assert.equal(after.changes.length,1);assert.equal(after.changes[0].reason,input.reason);assert.equal(after.quoteVersion,2);assert.equal(after.status,'solicitud');
    assert.equal((await call(path+'/amend',{...input,catalogVersion:preview.catalogVersion},headers)).status,409);
    assert.equal((await db.query('SELECT count(*)::int n FROM rpm.quotes WHERE id=$1',[q.id])).rows[0].n,1);
  });
  await t.test('Corregir una propuesta la invalida; versiones anteriores no pueden aceptar la siguiente',async()=>{
    user=null;const q=await (await call('quotes',{customer:buyer,branchId:initialConfig.branches[0].id,items:[{id:1,qty:6}]})).json(),headers={'X-Quote-Token':q.token},path='quotes/'+q.id;
    const publish=()=>call('admin/quote-proposal',{id:q.id,message:'Precios confirmados para esta selección.',validUntil:new Date(Date.now()+86400000).toISOString()});
    user=owner;assert.equal((await publish()).status,200);user=null;
    let current=await (await call(path,undefined,headers)).json();const input={quoteVersion:current.quoteVersion,customer:buyer,items:[{id:1,qty:12}],reason:'Cambio de cantidades.'};
    const preview=await (await call(path+'/amend-preview',input,headers)).json();assert.equal((await call(path+'/amend',{...input,catalogVersion:preview.catalogVersion},headers)).status,200);
    current=await (await call(path,undefined,headers)).json();assert.equal(current.proposal,undefined);assert.equal(current.changes[0].previous.proposal.version,1);
    assert.equal((await call(path+'/response',{action:'accept',version:1},headers)).status,409);
    user=owner;assert.equal((await publish()).status,200);user=null;
    current=await (await call(path,undefined,headers)).json();assert.equal(current.proposal.version,2);
    assert.equal((await call(path+'/response',{action:'accept',version:1},headers)).status,409);
    assert.equal((await call(path+'/response',{action:'accept',version:2},headers)).status,200);
    current=await (await call(path,undefined,headers)).json();assert.equal((await call(path+'/cancel',{quoteVersion:current.quoteVersion,reason:'No debe permitir cancelar.'},headers)).status,409);
    assert.equal((await call(path+'/amend-preview',{...input,quoteVersion:current.quoteVersion},headers)).status,409);
  });
  await t.test('Cancelación conserva solicitud e historial y bloquea cambios posteriores',async()=>{
    user=null;const q=await (await call('quotes',{customer:buyer,branchId:initialConfig.branches[0].id,items:[{id:1,qty:6}]})).json(),headers={'X-Quote-Token':q.token},path='quotes/'+q.id;
    const input={quoteVersion:q.quoteVersion,reason:'Ya no necesito estos productos.'};
    assert.equal((await call(path+'/cancel',input,{'X-Quote-Token':'incorrecto'})).status,403);
    assert.equal((await call(path+'/cancel',{...input,quoteVersion:0},headers)).status,409);
    assert.equal((await call(path+'/cancel',input,headers)).status,200);
    const after=await (await call(path,undefined,headers)).json();assert.equal(after.status,'cancelada');assert.deepEqual(after.lines,q.lines);assert.equal(after.changes[0].action,'cancelled');assert.equal(after.changes[0].reason,input.reason);
    assert.equal((await call(path+'/cancel',{...input,quoteVersion:after.quoteVersion},headers)).status,409);
    user=owner;assert.equal((await call('admin/quote-status',{id:q.id,status:'en revisión'})).status,409);assert.equal((await call('admin/quote-proposal',{id:q.id,message:'No reabrir cancelada.',validUntil:new Date(Date.now()+86400000).toISOString()})).status,409);user=null;
  });
  const branch=initialConfig.branches[0].id;
  const stockOf=async(id,variant)=>{const v=(await db.query('SELECT data FROM rpm.products WHERE id=$1',[id])).rows[0].data.inventory[branch];return variant?v.stocks[variant]:v.stock;};
  const autoConfirm=async on=>{const before=user;user=owner;const c=await (await call('admin/catalog')).json();assert.equal((await call('admin/config',{config:{...c.config,autoConfirm:on},version:c.config.version})).status,200);user=before;};
  await t.test('Aceptar una propuesta con precio pactado aparta las existencias',async()=>{
    user=null;const start=await stockOf(1),q=await (await call('quotes',{customer:buyer,branchId:branch,items:[{id:1,qty:2}]})).json(),headers={'X-Quote-Token':q.token};assert.equal(await stockOf(1),start);
    user=owner;const offer={id:q.id,message:'Precio especial.',validUntil:new Date(Date.now()+86400000).toISOString()};
    assert.equal((await call('admin/quote-proposal',{...offer,prices:{9:100}})).status,400);assert.equal((await call('admin/quote-proposal',{...offer,prices:{1:0}})).status,400);
    assert.equal((await call('admin/quote-proposal',{...offer,prices:{1:4000},pickupDate:pickupDays(1)[0]})).status,200);user=null;
    let c=await (await call('quotes/'+q.id,undefined,headers)).json();assert.equal(c.proposal.calculation.totalCents,8000);assert.equal(c.totalCents,q.totalCents);
    assert.equal((await call('quotes/'+q.id+'/response',{action:'accept',version:1},headers)).status,200);
    c=await (await call('quotes/'+q.id,undefined,headers)).json();assert.equal(c.totalCents,8000);assert.equal(c.lines[0].unitCents,4000);assert.equal(c.original.totalCents,q.totalCents);assert.equal(await stockOf(1),start-2);assert.equal(notices.at(-1),'aceptada');
    user=owner;assert.equal((await call('admin/quote-status',{id:q.id,status:'entregada'})).status,409);assert.equal((await call('admin/quote-status',{id:q.id,status:'cancelada'})).status,400);
    assert.equal((await call('admin/quote-status',{id:q.id,status:'en preparación'})).status,200);assert.equal((await call('admin/quote-picked',{id:q.id,picked:['7']})).status,400);assert.equal((await call('admin/quote-picked',{id:q.id,picked:['1']})).status,200);
    assert.equal((await call('admin/quote-status',{id:q.id,status:'cancelada',reason:'El cliente avisó que no viene.'})).status,200);assert.equal(await stockOf(1),start);
    assert.equal((await call('admin/quote-status',{id:q.id,status:'cancelada',reason:'Otra vez.'})).status,409);assert.equal(await stockOf(1),start);user=null;
  });
  await t.test('Confirmación automática: apagada por defecto, confirma a precio publicado y descuenta por talla',async()=>{
    user=null;const items=[{id:7,qty:3,variant:'Negro|L'}],send=extra=>call('quotes',{customer:buyer,branchId:branch,items,...extra});
    assert.equal((await (await send()).json()).status,'solicitud');await autoConfirm(true);
    const start=await stockOf(7,'Negro|L'),total=await stockOf(7),day=pickupDays(1)[0];
    for(const pickupDate of ['2020-01-01',todayInPanama(),'mañana','2026-02-31'])assert.equal((await send({pickupDate})).status,400);
    assert.equal((await (await send({review:true})).json()).status,'solicitud');assert.equal(await stockOf(7,'Negro|L'),start);
    const q=await (await send({pickupDate:day})).json();assert.equal(q.status,'aceptada');assert.equal(q.pickupDate,day);assert.equal(notices.at(-1),'pedido');assert.equal(await stockOf(7,'Negro|L'),start-3);assert.equal(await stockOf(7),total-3);
    const headers={'X-Quote-Token':q.token};assert.equal((await call('quotes/'+q.id+'/cancel',{quoteVersion:1,reason:'Ya no lo necesito.'},headers)).status,200);assert.equal(await stockOf(7,'Negro|L'),start);assert.equal(notices.at(-1),'cancelada');
    user=owner;const c=await (await call('admin/catalog')).json(),p=structuredClone(c.products.find(p=>p.id===2));p.inventory[branch].stock=null;await call('admin/product',{product:p,version:p.version});user=null;
    assert.equal((await (await call('quotes',{customer:buyer,branchId:branch,items:[{id:2,qty:1}]})).json()).status,'solicitud');
  });
  await t.test('Dos clientes no se llevan la misma última unidad',async()=>{
    user=null;const left=await stockOf(4),order=()=>call('quotes',{customer:buyer,branchId:branch,items:[{id:4,qty:left}]});
    const results=await Promise.all([order(),order(),order()]);assert.equal(results.filter(r=>r.status===201).length,1);assert(results.filter(r=>r.status!==201).every(r=>[400,409].includes(r.status)));assert.equal(await stockOf(4),0);
  });
  await t.test('Mostrador, retiros, enlace para el cliente y resumen del mes',async()=>{
    user=customer;assert.equal((await call('admin/quote-create',{mode:'pedido'})).status,403);assert.equal((await call('admin/orders')).status,403);user=owner;
    const start=await stockOf(8),items=[{id:8,qty:1}];
    const offer=await (await call('admin/quote-create',{mode:'propuesta',customer:buyer,items,prices:{8:3000}})).json();assert.equal(offer.status,'oferta disponible');assert.equal(await stockOf(8),start);
    const order=await (await call('admin/quote-create',{mode:'pedido',customer:buyer,items,pickupDate:pickupDays(1)[0]})).json();assert.equal(order.status,'aceptada');assert.equal(await stockOf(8),start-1);
    assert.equal((await call('admin/quote-create',{mode:'propuesta',items})).status,400);const sale=await (await call('admin/quote-create',{mode:'entregada',items})).json();assert.equal(sale.customer.name,'Venta en tienda');assert.equal(await stockOf(8),start-2);
    const {orders}=await (await call('admin/orders')).json();assert(orders.some(o=>o.id===order.id));assert(!orders.some(o=>o.id===sale.id));
    const {token}=await (await call('admin/quote-link',{id:offer.id})).json();user=null;
    for(const t of [token,offer.token]){const r=await call('quotes/'+offer.id,undefined,{'X-Quote-Token':t});assert.equal(r.status,200);assert.equal('linkHashes' in await r.json(),false);}
    assert.equal((await call('quotes/'+offer.id+'/response',{action:'accept',version:1},{'X-Quote-Token':token})).status,200);user=owner;
    const month=(await (await call('admin/summary')).json()).month;assert.equal(month.orders,1);assert.equal(month.cents,sale.totalCents);
    for(const status of ['en preparación','lista para retirar','entregada'])assert.equal((await call('admin/quote-status',{id:order.id,status})).status,200);
    assert.equal((await (await call('admin/summary')).json()).month.orders,2);assert.equal((await call('admin/quote-status',{id:order.id,status:'cancelada',reason:'Tarde.'})).status,409);
  });
  await t.test('Pedidos: número corto, historial, filtros y permisos',async()=>{
    user=customer;for(const path of ['admin/order-list','admin/stock'])assert.equal((await call(path)).status,403);assert.equal((await call('admin/stock',{changes:[]})).status,403);assert.equal((await call('admin/products-bulk',{ids:[1],active:false})).status,403);user=owner;
    const list=async q=>(await call('admin/order-list?'+q)).json();
    const all=await list('view=todos'),done=await list('view=entregados');assert.equal(done.total,done.counts.entregados);assert(done.items.every(o=>o.status==='entregada'));assert.equal(all.total,all.counts.todos);
    assert(all.items.every(o=>Number.isInteger(o.number)&&o.number>1000));assert.equal(new Set(all.items.map(o=>o.number)).size,all.items.length);assert(all.items.every(o=>o.status!=='cancelada'||o.events.some(e=>e.status==='aceptada')));
    const one=all.items[0];assert((await list('view=todos&q=%23'+one.number)).items.some(o=>o.id===one.id));assert.equal((await (await call('quotes/'+one.id)).json()).number,one.number);
    const today=await (await call('admin/quote-create',{mode:'pedido',customer:buyer,items:[{id:8,qty:1}],pickupDate:pickupDays(1)[0]})).json();assert(Number.isInteger(today.number));
    await db.query("UPDATE rpm.quotes SET data=jsonb_set(data,'{pickupDate}','\"2020-01-02\"') WHERE id=$1",[today.id]);assert((await list('day=atrasados')).items.some(o=>o.id===today.id));assert(!(await list('day=hoy')).items.some(o=>o.id===today.id));
    assert.equal((await call('admin/order-list?view=toString')).status,400);assert.equal((await call('admin/order-list?sort=otro')).status,400);
    const held=(await (await call('admin/stock')).json()).held;assert(held['8']>=1);
    assert.equal((await call('admin/quote-status',{id:today.id,status:'cancelada',reason:'Prueba.'})).status,200);assert((await list('view=todos')).items.some(o=>o.id===today.id));
    await db.query(setup);assert.equal((await (await call('quotes/'+one.id)).json()).number,one.number);
  });
  await t.test('Resumen: ventas por día, más vendidos y pendientes',async()=>{
    const s=await (await call('admin/summary')).json();assert.equal(s.days.filter(d=>d.day.startsWith(s.month.key)).reduce((n,d)=>n+d.cents,0),s.month.cents);assert(s.best.length>0&&s.best[0].cents>0);assert(s.waiting.length<=4);assert.equal(typeof s.sent,'number');assert.equal(typeof s.reviews,'number');
  });
  await t.test('Existencias: corrige varias a la vez y no pisa cambios ajenos',async()=>{
    const now=await stockOf(8),gris=await stockOf(7,'Gris|M'),change=(...changes)=>call('admin/stock',{changes});
    assert.equal((await change({id:8,from:now,stock:now+5},{id:7,variant:'Gris|M',from:gris,stock:gris+2})).status,200);assert.equal(await stockOf(8),now+5);assert.equal(await stockOf(7,'Gris|M'),gris+2);
    assert.equal((await change({id:7,variant:'Gris|M',from:gris+2,stock:1},{id:8,from:now,stock:1})).status,409);assert.equal(await stockOf(7,'Gris|M'),gris+2);
    assert.equal((await change({id:7,from:1,stock:2})).status,409);assert.equal((await change({id:8,from:now+5,stock:-1})).status,400);assert.equal((await change({id:8,from:now+5,stock:null})).status,200);assert.equal(await stockOf(8),null);
    assert.equal((await change({id:8,from:null,stock:now},{id:7,variant:'Gris|M',from:gris+2,stock:gris})).status,200);
  });
  await t.test('Cambios en grupo: archivar, activar y categoría',async()=>{
    const get=async id=>(await (await call('admin/catalog')).json()).products.find(p=>p.id===id);
    assert.equal((await call('admin/products-bulk',{ids:[9,10],active:false})).status,200);assert.equal((await get(9)).active,false);assert.equal((await call('admin/products-bulk',{ids:[9,10],active:true})).status,200);
    const cat=(await get(9)).cat;assert.equal((await call('admin/products-bulk',{ids:[9],cat:'Cocina'})).status,200);assert.equal((await get(9)).cat,'Cocina');assert.equal((await call('admin/products-bulk',{ids:[9],cat})).status,200);
    for(const bad of [{ids:[],active:true},{ids:[9]},{ids:[9],cat:' '},{ids:['x'],active:true}])assert.equal((await call('admin/products-bulk',bad)).status,400);
  });
  await t.test('Categorías: renombrar, inhabilitar, ordenar y eliminar',async()=>{
    const full=async()=>(await call('admin/catalog')).json(),shop=async()=>(await call('catalog')).json(),save=(id,category)=>call('admin/category',{id,category});
    user=customer;assert.equal((await save(null,{name:'X'})).status,403);user=owner;
    const first=(await shop()).config.categories;assert.equal(first[2].name,'Cocina');const cocina=first[2],coffee=(await full()).products.find(p=>p.id===8);assert.equal(coffee.cat,'Cocina');
    for(const bad of [{...cocina,name:''},{...cocina,name:'Muebles'},{...cocina,name:'MUEBLES '},{...cocina,name:'Admin'},{...cocina,color:'rojo'},{...cocina,tile:'javascript:alert(1)'},{...cocina,active:'si'}])assert.equal((await save(cocina.id,bad)).status,400);
    assert.equal((await save(cocina.id,{...cocina,name:'Cocina y mesa'})).status,200);let c=await shop();const renamed=c.config.categories[2];assert.equal(renamed.name,'Cocina y mesa');assert.deepEqual(renamed.slugs,['cocina']);assert.equal(c.products.find(p=>p.id===8).cat,'Cocina y mesa');
    assert.equal((await save(cocina.id,{...renamed,active:false})).status,200);c=await shop();assert(!c.products.some(p=>p.id===8));assert(!c.config.categories.some(x=>x.id===cocina.id));assert((await full()).products.some(p=>p.id===8));
    assert.equal((await (await call('calculate',{branchId:branch,items:[{id:8,qty:1}]})).json()).valid,false);
    assert.equal((await call('admin/category-delete',{id:cocina.id})).status,409);
    assert.equal((await save(cocina.id,{...renamed,name:'Cocina',active:true})).status,200);c=await shop();assert(c.products.some(p=>p.id===8&&p.cat==='Cocina'));assert.deepEqual(c.config.categories[2].slugs,['cocina-y-mesa']);
    const {id}=await (await save(null,{name:'Jardín',note:'',title:'',tile:'',color:'#5fae7b',photo:'',active:true})).json();c=await shop();assert.equal(c.config.categories.at(-1).id,id);
    const ids=c.config.categories.map(x=>x.id);assert.equal((await call('admin/category-order',{ids:ids.slice(1)})).status,409);assert.equal((await call('admin/category-order',{ids:[id,...ids.slice(0,-1)]})).status,200);assert.equal((await shop()).config.categories[0].id,id);
    assert.equal((await call('admin/category-delete',{id})).status,200);assert(!(await shop()).config.categories.some(x=>x.id===id));
  });
  await t.test('Página de inicio: valida, guarda solo lo cambiado y Ajustes no la borra',async()=>{
    const config=async()=>(await (await call('admin/catalog')).json()).config,save=async home=>call('admin/home',{home,version:(await config()).version});
    for(const bad of [{text:{footer:{facebook:'http://x.com'}}},{text:{hero:{title:'x'.repeat(121)}}},{text:{help:{faqPhoto:'../x'}}},{order:['hero']},{hidden:['nada']},{featured:[1,1]}])assert.equal((await save(bad)).status,400);
    assert.equal((await save({hidden:['deal'],featured:[3,1],text:{hero:{title:'Hola',accent:'A tu manera.'}}})).status,200);
    assert.deepEqual((await config()).home,{hidden:['deal'],featured:[3,1],text:{hero:{title:'Hola'}}});assert.equal((await (await call('catalog')).json()).config.home.text.hero.title,'Hola');
    const c=await config();assert.equal((await call('admin/home',{home:{},version:c.version-1})).status,409);const {home,categories,...rest}=c;assert.equal((await call('admin/config',{config:rest,version:c.version})).status,200);assert.equal((await config()).home.text.hero.title,'Hola');assert((await config()).categories.length>=9);
    assert.equal((await save({})).status,200);assert.equal((await config()).home,undefined);
  });
  await t.test('Cambiar el nombre de la sucursal no apaga la tienda',async()=>{
    const config=async()=>(await (await call('admin/catalog')).json()).config,rename=async name=>{const c=await config();c.branches.find(b=>b.id===branch).name=name;return call('admin/config',{config:c,version:c.version});};
    for(const name of ['RPM David Centro','Av. Obaldía']){assert.equal((await rename(name)).status,200);const shop=await (await call('catalog')).json();assert.deepEqual(shop.config.branches.map(b=>[b.id,b.name]),[[branch,name]]);assert(shop.products.length>0);assert.equal((await config()).storeId,branch);}
  });
  await t.test('Bandeja: busca sin acentos, pagina y cuenta',async()=>{
    user=owner;const get=async s=>(await (await call('admin/inbox?'+s)).json());
    const all=await get('view=todas');assert(all.total>5);assert.equal(all.counts.todas,all.total);assert((await get('view=todas&q=AUDIFONOS')).total>0);assert.equal((await get('view=todas&q=%25%25')).total,0);assert.equal((await get('view=todas&page=99')).items.length,0);assert.equal((await call('admin/inbox?view=x')).status,400);
    await autoConfirm(false);
  });
  await t.test('Historial propio y cotizaciones ajenas protegidas',async()=>{
    user=customer;const q=await (await call('quotes',{customer:buyer,branchId:initialConfig.branches[0].id,items:[{id:2,qty:1}]})).json();assert.equal((await (await call('history')).json()).length,1);user={...customer,userId:'another-customer'};assert.equal((await call('quotes/'+q.id)).status,403);assert.equal((await (await call('history')).json()).length,0);
  });
  await t.test('Personal autorizado por correo verificado y sin permiso de cambiar accesos',async()=>{
    user=owner;assert.equal((await call('admin/members',{email:customer.email,role:'staff',active:true})).status,200);user=customer;assert.equal((await call('admin/catalog')).status,200);assert.equal((await call('admin/members',{email:'third@example.com',role:'owner',active:true})).status,403);
    user=owner;await call('admin/members',{email:customer.email,role:'staff',active:false});user=customer;assert.equal((await call('admin/catalog')).status,403);
  });
  await t.test('Rechaza fotos inválidas antes de tocar almacenamiento',async()=>{
    user=owner;const response=await api(new Request(origin+'/api/admin/upload',{method:'POST',headers:{Origin:origin,'Content-Type':'image/png'},body:'this is not an image'}));assert.equal(response.status,400);assert.equal(uploads,0);
  });
  await t.test('El historial migrado solo se vincula después de verificar su correo',async()=>{
    await db.query('INSERT INTO rpm.owner_mappings(legacy_id,email) VALUES($1,$2)',['legacy-customer',customer.email]);await db.query('UPDATE rpm.quotes SET owner_id=$1 WHERE id=$2',['legacy-customer',saved.id]);user=customer;const history=await (await call('history')).json();assert(history.some(q=>q.id===saved.id));
  });
});
