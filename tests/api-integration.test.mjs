import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createApi } from '../lib/server/api.mjs';
import { initialConfig,initialProducts } from '../lib/seed.mjs';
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
  let user=null,uploads=0;
  const api=createApi({db,getUser:async()=>user,ownerEmail:owner.email,putImage:async()=>{uploads++}});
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
    user=owner;const list=await (await call('admin/quotes')).json();assert(list.some(q=>q.id===saved.id&&q.status==='solicitud'));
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
