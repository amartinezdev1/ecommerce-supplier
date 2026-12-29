import { calculate, validateProduct, validateConfig, fail } from '../pricing.mjs';
import { transaction } from './database.mjs';
import { sameOrigin } from './config.mjs';
import { pdf } from './pdf.mjs';
import { storefrontCatalog } from '../storefront.mjs';
import { assertEditable, changeReason, quoteSnapshot } from './quote-changes.mjs';
import { buyerDetails, buyerQuoteStatuses, quoteNotes } from './quote-buyer.mjs';
import { priceRequestStatuses, validatePriceRequest } from './price-requests.mjs';
import { publishedReviews, purchasedUnits, validateReview } from './reviews.mjs';
const json = (data, status=200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const conflict = () => fail('Otro usuario modificó el catálogo. Actualiza y vuelve a revisar los cambios.',409);
export async function readBody(request) {
  if (!request.headers.get('content-type')?.includes('application/json')) fail('Se requiere JSON.',415);
  const text=await request.text(); if(text.length>2000000)fail('Carga demasiado grande.',413);
  try{return JSON.parse(text)}catch{fail('JSON inválido.')}
}
export const hashToken=async token=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
export function createApi({ db, getUser, ownerEmail, putImage }) {
  const audit=(client,user,action)=>client.query('INSERT INTO rpm.audit(actor,action) VALUES($1,$2)',[user.userId,action]);
  async function identity() {
    const user=await getUser();if(!user)return {user:null,role:null};
    const email=user.email.toLowerCase();
    const found=await db.query('SELECT * FROM rpm.members WHERE email=$1 AND active=true',[email]);
    let member=found.rows[0];
    if(member&&!member.user_id){await db.query('UPDATE rpm.members SET user_id=$1 WHERE email=$2 AND user_id IS NULL',[user.userId,email]);member=(await db.query('SELECT * FROM rpm.members WHERE email=$1 AND active=true',[email])).rows[0];}
    await db.query('UPDATE rpm.quotes SET owner_id=$1 WHERE owner_id IN (SELECT legacy_id FROM rpm.owner_mappings WHERE email=$2)',[user.userId,email]);
    return {user,role:ownerEmail&&email===ownerEmail?'owner':member?.user_id===user.userId?member.role:null};
  }
  async function admin(owner=false){const i=await identity();if(!i.user)fail('Inicia sesión para continuar.',401);if(!i.role||(owner&&i.role!=='owner'))fail('No tienes permiso para esta operación.',403);return i;}
  async function catalog(all=false,client=db){const settings=(await client.query("SELECT * FROM rpm.settings WHERE id='store'")).rows[0];if(!settings)fail('Prepara la base de datos antes de usar el catálogo.',503);const rows=(await client.query('SELECT * FROM rpm.products ORDER BY id DESC')).rows;const c={config:{...settings.data,version:settings.version},products:rows.map(r=>({...r.data,id:r.id,version:r.version})).filter(p=>all||p.active),initialized:true};return all?c:storefrontCatalog(c);}
  async function bump(client,version){if(!(await client.query("UPDATE rpm.settings SET version=version+1 WHERE id='store' AND version=$1",[version])).rowCount)conflict();}
  async function storedQuote(id,request){const row=(await db.query('SELECT * FROM rpm.quotes WHERE id=$1',[id])).rows[0];if(!row)fail('Cotización no encontrada.',404);const token=request.headers.get('x-quote-token'),i=await identity();if(!(token&&await hashToken(token)===row.token_hash)&&!i.role&&!(i.user&&row.owner_id===i.user.userId))fail('Acceso denegado.',403);return {...row.data,status:row.status};}
  return async function handle(request) {
    try {
      const path=new URL(request.url).pathname.replace(/^\/api\//,'');
      if(request.method!=='GET')sameOrigin(request);
      if(path==='session'&&request.method==='GET')return json(await identity());
      if(path==='catalog'&&request.method==='GET'){const c=await catalog();
        // Más cotizados de la semana: unidades por producto en las cotizaciones de los últimos 7 días.
        const popular=(await db.query("SELECT (l->>'id')::int AS id,SUM((l->>'qty')::int)::int AS units FROM rpm.quotes q CROSS JOIN LATERAL jsonb_array_elements(COALESCE(q.data->'lines','[]'::jsonb)) l WHERE q.created_at>now()-interval '7 days' GROUP BY 1 ORDER BY units DESC LIMIT 12").catch(e=>{console.error('RPM: no se pudo calcular populares de la semana.',e.message);return {rows:[]}})).rows;
        return json({...c,popular});}
      if(path==='calculate'&&request.method==='POST'){const c=await catalog();return json(calculate(c.products,c.config,await readBody(request)));}
      // Descargar un borrador no crea una solicitud para el equipo.
      if(path==='quote-preview/pdf'&&request.method==='POST'){
        const body=await readBody(request),c=await catalog(),q=calculate(c.products,c.config,body);if(!q.valid)fail(q.issues[0]?.message||'Agrega productos.');
        return pdf({...q,...quoteNotes(body.notes,q.lines),id:'BORRADOR',preview:true,createdAt:new Date().toISOString()});
      }
      if(path==='quotes'&&request.method==='POST'){
        const body=await readBody(request),customer=buyerDetails(body.customer),c=await catalog(),q=calculate(c.products,c.config,body);if(!q.valid)fail(q.issues[0]?.message||'Agrega productos.');
        const i=await identity(),token=crypto.randomUUID(),id=crypto.randomUUID(),saved={...q,...quoteNotes(body.notes,q.lines),id,customer,quoteVersion:1,createdAt:new Date().toISOString()};
        await db.query('INSERT INTO rpm.quotes(id,owner_id,token_hash,data,created_at) VALUES($1,$2,$3,$4::jsonb,$5)',[id,i.user?.userId||null,await hashToken(token),JSON.stringify(saved),saved.createdAt]);
        return json({...saved,token,status:'solicitud'},201);
      }
      const change=path.match(/^quotes\/([a-f\d-]+)\/(amend-preview|amend|cancel)$/);
      if(change&&request.method==='POST'){
        await storedQuote(change[1],request);
        const b=await readBody(request),reason=changeReason(b.reason);
        if(change[2]==='amend-preview'){
          const row=(await db.query('SELECT data,status FROM rpm.quotes WHERE id=$1',[change[1]])).rows[0];assertEditable(row,b.quoteVersion);
          const customer=buyerDetails(b.customer),c=await catalog(),q=calculate(c.products,c.config,{items:b.items,branchId:c.config.branches[0].id});
          if(!q.valid)fail(q.issues[0]?.message||'Agrega productos.');
          return json({calculation:q,customer,catalogVersion:c.config.version,quoteVersion:row.data.quoteVersion||1});
        }
        await transaction(db,async tx=>{
          const row=(await tx.query('SELECT data,status FROM rpm.quotes WHERE id=$1 FOR UPDATE',[change[1]])).rows[0];assertEditable(row,b.quoteVersion);
          const now=new Date().toISOString(),previous=quoteSnapshot(row.data),changes=row.data.changes||[];
          if(change[2]==='cancel'){
            const data={...row.data,quoteVersion:(row.data.quoteVersion||1)+1,changes:[...changes,{action:'cancelled',reason,createdAt:now}]};
            await tx.query("UPDATE rpm.quotes SET status='cancelada',data=$1::jsonb WHERE id=$2",[JSON.stringify(data),change[1]]);return;
          }
          await tx.query("SELECT id FROM rpm.settings WHERE id='store' FOR SHARE");
          const customer=buyerDetails(b.customer),c=await catalog(false,tx);
          if(c.config.version!==b.catalogVersion)fail('Los precios o existencias cambiaron. Revisa de nuevo el importe antes de guardar.',409);
          const q=calculate(c.products,c.config,{items:b.items,branchId:c.config.branches[0].id});if(!q.valid)fail(q.issues[0]?.message||'Agrega productos.');
          const data={...row.data,...q,customer,quoteVersion:(row.data.quoteVersion||1)+1,original:row.data.original||previous,changes:[...changes,{action:'amended',reason,createdAt:now,previous:{...previous,proposal:row.data.proposal,buyerResponse:row.data.buyerResponse},totalCents:q.totalCents}]};
          delete data.proposal;delete data.buyerResponse;
          await tx.query("UPDATE rpm.quotes SET status='solicitud',data=$1::jsonb WHERE id=$2",[JSON.stringify(data),change[1]]);
        });return json({ok:true});
      }
      const reply=path.match(/^quotes\/([a-f\d-]+)\/response$/);
      if(reply&&request.method==='POST'){
        await storedQuote(reply[1],request);
        const body=await readBody(request);
        if(!['accept','changes','reject'].includes(body.action))fail('Respuesta inválida.');
        const message=typeof body.message==='string'?body.message.trim():'';
        if(message.length>2000||(body.action==='changes'&&message.length<3))fail('Describe los cambios que necesitas (máximo 2000 caracteres).');
        await transaction(db,async tx=>{
          const row=(await tx.query('SELECT data,status FROM rpm.quotes WHERE id=$1 FOR UPDATE',[reply[1]])).rows[0];
          if(row.status!=='oferta disponible'||!row.data.proposal)fail('Esta propuesta ya no está disponible. Actualiza el seguimiento.',409);
          if(row.data.proposal.version!==body.version)fail('La propuesta cambió. Revisa la versión actual antes de responder.',409);
          if(body.action==='accept'&&row.data.proposal.validUntil&&Date.parse(row.data.proposal.validUntil)<=Date.now())fail('La propuesta venció. Solicita una nueva revisión.',409);
          const status={accept:'aceptada',changes:'cambios solicitados',reject:'rechazada'}[body.action];
          const data={...row.data,quoteVersion:(row.data.quoteVersion||1)+1,buyerResponse:{action:body.action,message,version:body.version,createdAt:new Date().toISOString()}};
          await tx.query('UPDATE rpm.quotes SET status=$1,data=$2::jsonb WHERE id=$3',[status,JSON.stringify(data),reply[1]]);
        });
        return json({ok:true});
      }
      const match=path.match(/^quotes\/([a-f\d-]+)(\/pdf)?$/);
      if(match&&['GET','POST'].includes(request.method)){const q=await storedQuote(match[1],request);return match[2]?pdf(q):json(q);}
      if(path==='history'&&request.method==='GET'){const i=await identity();if(!i.user)fail('Inicia sesión.',401);return json((await db.query('SELECT data,status FROM rpm.quotes WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 50',[i.user.userId])).rows.map(q=>({...q.data,status:q.status})));}
      const pricePath=path.match(/^products\/(\d{1,9})\/price-request$/);
      if(pricePath&&request.method==='POST'){
        const productId=Number(pricePath[1]),r=validatePriceRequest(await readBody(request)),product=(await db.query('SELECT data FROM rpm.products WHERE id=$1',[productId])).rows[0];
        if(!product||product.data.active===false)fail('Producto no encontrado.',404);
        await db.query('INSERT INTO rpm.price_requests(product_id,qty,target_cents,details,contact) VALUES($1,$2,$3,$4,$5)',[productId,r.qty,r.targetCents,r.details,r.contact]);
        return json({ok:true},201);
      }
      const reviewPath=path.match(/^products\/(\d{1,9})\/reviews$/);
      if(reviewPath){
        const productId=Number(reviewPath[1]),product=(await db.query('SELECT data FROM rpm.products WHERE id=$1',[productId])).rows[0];
        if(!product||product.data.active===false)fail('Producto no encontrado.',404);
        const i=await identity();
        if(request.method==='GET'){
          // Lo que el visitante puede hacer: opinar solo si compró el producto (cotización cerrada a su nombre).
          const mine=i.user?(await db.query('SELECT rating,title,body,author,status FROM rpm.reviews WHERE product_id=$1 AND user_id=$2',[productId,i.user.userId])).rows[0]||null:null;
          const units=i.user?await purchasedUnits(db,i.user.userId,productId):null;
          return json({...await publishedReviews(db,productId),viewer:{signedIn:!!i.user,eligible:units!==null,units,mine}});
        }
        if(request.method==='POST'){
          if(!i.user)fail('Inicia sesión para opinar.',401);
          const units=await purchasedUnits(db,i.user.userId,productId);if(units===null)fail('Solo pueden opinar quienes compraron este producto.',403);
          const r=validateReview(await readBody(request));
          await db.query("INSERT INTO rpm.reviews(product_id,user_id,author,rating,title,body,units) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(product_id,user_id) DO UPDATE SET author=EXCLUDED.author,rating=EXCLUDED.rating,title=EXCLUDED.title,body=EXCLUDED.body,units=EXCLUDED.units,status='pendiente',created_at=now()",[productId,i.user.userId,r.author,r.rating,r.title,r.body,units]);
          return json({ok:true,status:'pendiente'},201);
        }
      }
      if(!path.startsWith('admin/'))fail('Ruta no encontrada.',404);
      const i=await admin();
      if(path==='admin/catalog'&&request.method==='GET'){const c=await catalog(true);return json({...c,members:(await db.query('SELECT email,role,active FROM rpm.members ORDER BY email')).rows,ownerEmail});}
      if(path==='admin/initialize'&&request.method==='POST')fail('El catálogo ya está preparado.',409);
      if(path==='admin/product'&&request.method==='POST'){
        const c=await catalog(true),body=await readBody(request),p=validateProduct(body.product,c.config);
        await transaction(db,async tx=>{
          await bump(tx,c.config.version);
          if(p.id){const old=c.products.find(x=>x.id===p.id);if(!old||old.version!==body.version)conflict();const r=await tx.query('UPDATE rpm.products SET sku=$1,data=$2::jsonb,version=version+1 WHERE id=$3 AND version=$4',[p.sku,JSON.stringify(p),p.id,body.version]);if(!r.rowCount)conflict();}
          else await tx.query('INSERT INTO rpm.products(sku,data) VALUES($1,$2::jsonb)',[p.sku,JSON.stringify(p)]);
          await audit(tx,i.user,'Guardó artículo '+p.sku);
        });return json({ok:true});
      }
      if(path==='admin/config'&&request.method==='POST'){
        await admin(true);const b=await readBody(request),c=validateConfig(b.config),old=await catalog(true);for(const p of old.products)validateProduct(p,c);
        await transaction(db,async tx=>{if(!(await tx.query("UPDATE rpm.settings SET data=$1::jsonb,version=version+1 WHERE id='store' AND version=$2",[JSON.stringify(c),b.version])).rowCount)conflict();await audit(tx,i.user,'Cambió configuración comercial');});return json({ok:true});
      }
      if(path==='admin/members'&&request.method==='POST'){
        await admin(true);const b=await readBody(request),email=String(b.email||'').toLowerCase().trim();
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!['staff','owner'].includes(b.role)||typeof b.active!=='boolean')fail('Revisa correo y rol.');if(email===ownerEmail)fail('El administrador principal permanece activo.');
        await transaction(db,async tx=>{await tx.query('INSERT INTO rpm.members(email,role,active) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET role=EXCLUDED.role,active=EXCLUDED.active',[email,b.role,b.active]);await audit(tx,i.user,'Cambió acceso de '+email);});return json({ok:true});
      }
      if(path==='admin/quotes'&&request.method==='GET')return json((await db.query('SELECT data,status FROM rpm.quotes ORDER BY created_at DESC LIMIT 200')).rows.map(q=>({...q.data,status:q.status})));
      if(path==='admin/quote-proposal'&&request.method==='POST'){
        const b=await readBody(request);
        if(typeof b.message!=='string'||b.message.trim().length<3||b.message.length>2000)fail('Escribe las condiciones de la propuesta.');
        if(!b.validUntil||!Number.isFinite(Date.parse(b.validUntil))||Date.parse(b.validUntil)<=Date.now())fail('Indica una vigencia futura.');
        await transaction(db,async tx=>{
          const row=(await tx.query('SELECT data,status FROM rpm.quotes WHERE id=$1 FOR UPDATE',[b.id])).rows[0];
          if(!row)fail('Cotización no encontrada.',404);
          if(!['solicitud','en revisión','cambios solicitados','oferta disponible'].includes(row.status))fail('La solicitud no permite publicar propuestas.',409);
          const version=Math.max(row.data.proposalVersion||0,row.data.proposal?.version||0)+1;
          const calculation=quoteSnapshot(row.data);
          const data={...row.data,quoteVersion:(row.data.quoteVersion||1)+1,proposalVersion:version,proposal:{version,message:b.message.trim(),validUntil:new Date(b.validUntil).toISOString(),publishedAt:new Date().toISOString(),calculation}};
          await tx.query("UPDATE rpm.quotes SET status='oferta disponible',data=$1::jsonb WHERE id=$2",[JSON.stringify(data),b.id]);
          await audit(tx,i.user,'Publicó propuesta '+b.id);
        });return json({ok:true});
      }
      if(path==='admin/quote-status'&&request.method==='POST'){
        const b=await readBody(request);if(!buyerQuoteStatuses.includes(b.status)||['oferta disponible','aceptada','cambios solicitados','rechazada','cancelada'].includes(b.status))fail('Estado inválido.');
        await transaction(db,async tx=>{
          const row=(await tx.query('SELECT status FROM rpm.quotes WHERE id=$1 FOR UPDATE',[b.id])).rows[0];
          if(!row)fail('Cotización no encontrada.',404);
          if(['cancelada','aceptada','entregada'].includes(row.status))fail('Esta solicitud no permite volver al seguimiento pendiente.',409);
          await tx.query("UPDATE rpm.quotes SET status=$1,data=jsonb_set(data,'{quoteVersion}',to_jsonb(COALESCE((data->>'quoteVersion')::int,1)+1)) WHERE id=$2",[b.status,b.id]);
          await audit(tx,i.user,'Actualizó cotización '+b.id);
        });return json({ok:true});
      }
      if(path==='admin/price-requests'&&request.method==='GET')return json((await db.query("SELECT r.*,p.sku,p.data->>'name' AS product FROM rpm.price_requests r JOIN rpm.products p ON p.id=r.product_id ORDER BY (r.status='pendiente') DESC,r.created_at DESC LIMIT 200")).rows.map(r=>({id:Number(r.id),product:r.product,sku:r.sku,qty:r.qty,targetCents:r.target_cents,details:r.details,contact:r.contact,status:r.status,createdAt:r.created_at})));
      if(path==='admin/price-request-status'&&request.method==='POST'){
        const b=await readBody(request);if(!priceRequestStatuses.includes(b.status)||!Number.isSafeInteger(b.id))fail('Estado inválido.');
        await transaction(db,async tx=>{if(!(await tx.query('UPDATE rpm.price_requests SET status=$1 WHERE id=$2',[b.status,b.id])).rowCount)fail('Solicitud no encontrada.',404);await audit(tx,i.user,'Marcó precio especial '+b.id+' como '+b.status);});return json({ok:true});
      }
      if(path==='admin/reviews'&&request.method==='GET')return json((await db.query("SELECT r.id,r.product_id,p.data->>'name' AS product,r.author,r.rating,r.title,r.body,r.units,r.status,r.created_at FROM rpm.reviews r JOIN rpm.products p ON p.id=r.product_id ORDER BY (r.status='pendiente') DESC,r.created_at DESC LIMIT 200")).rows.map(r=>({id:Number(r.id),productId:r.product_id,product:r.product,author:r.author,rating:r.rating,title:r.title,body:r.body,units:r.units,status:r.status,createdAt:new Date(r.created_at).toISOString()})));
      if(path==='admin/review-status'&&request.method==='POST'){
        const b=await readBody(request);if(!['pendiente','publicada','rechazada'].includes(b.status)||!Number.isSafeInteger(b.id))fail('Estado inválido.');
        await transaction(db,async tx=>{if(!(await tx.query('UPDATE rpm.reviews SET status=$1 WHERE id=$2',[b.status,b.id])).rowCount)fail('Opinión no encontrada.',404);await audit(tx,i.user,'Marcó opinión '+b.id+' como '+b.status);});return json({ok:true});
      }
      if(path==='admin/import'&&request.method==='POST'){
        const c=await catalog(true),b=await readBody(request);if(!Array.isArray(b.products)||!b.products.length||b.products.length>500)fail('Importa de 1 a 500 filas por lote.');
        const seen=new Set(),ps=b.products.map(p=>{validateProduct(p,c.config);if(seen.has(p.sku))fail('Código repetido: '+p.sku);seen.add(p.sku);return p;});
        await transaction(db,async tx=>{
          await bump(tx,c.config.version);
          for(const p of ps){const old=c.products.find(x=>x.sku===p.sku);if(old){if(old.version!==p.version)conflict();const r=await tx.query('UPDATE rpm.products SET data=$1::jsonb,version=version+1 WHERE id=$2 AND version=$3',[JSON.stringify({...p,id:old.id}),old.id,p.version]);if(!r.rowCount)conflict();}else await tx.query('INSERT INTO rpm.products(sku,data) VALUES($1,$2::jsonb)',[p.sku,JSON.stringify(p)]);}
          await audit(tx,i.user,'Importó '+ps.length+' artículos');
        });return json({count:ps.length});
      }
      if(path==='admin/upload'&&request.method==='POST'){
        const type=request.headers.get('content-type')||'',ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[type];if(!ext)fail('Usa imágenes JPG, PNG o WEBP.');
        const bytes=await request.arrayBuffer();if(bytes.byteLength>4*1024*1024||bytes.byteLength<12)fail('La imagen debe pesar menos de 4 MB.');
        const x=new Uint8Array(bytes),valid=ext==='jpg'?x[0]===255&&x[1]===216&&x[2]===255:ext==='png'?x[0]===137&&x[1]===80&&x[2]===78&&x[3]===71:String.fromCharCode(...x.slice(0,4))==='RIFF'&&String.fromCharCode(...x.slice(8,12))==='WEBP';if(!valid)fail('El contenido del archivo no corresponde a una imagen válida.');
        const key=crypto.randomUUID()+'.'+ext;await putImage(key,bytes,type);await audit(db,i.user,'Subió fotografía');return json({url:'/media/'+key});
      }
      fail('Ruta no encontrada.',404);
    } catch(error) {
      if(error.code==='23505')return json({error:'Ya existe un artículo con ese código. Actualiza el catálogo.'},409);
      console.error('RPM API',error.status||500,error.status?error.message:'internal-error');
      return json({error:error.status?error.message:'No fue posible completar la operación. Revisa la conexión e intenta de nuevo.'},error.status||500);
    }
  };
}
