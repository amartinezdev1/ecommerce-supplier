import { calculate, reprice, validateProduct, validateConfig, fail, int, variantLabel } from '../pricing.mjs';
import { categoriesOf, putCategory } from '../categories.mjs';
import { cleanHome } from '../home.mjs';
import { addDays, pickupDate, todayInPanama } from '../pickup.mjs';
import { transaction } from './database.mjs';
import { sameOrigin } from './config.mjs';
import { pdf } from './pdf.mjs';
import { activeBranch, storefrontCatalog } from '../storefront.mjs';
import { assertEditable, changeReason, quoteSnapshot } from './quote-changes.mjs';
import { orderStatuses, orderSteps, pendingStatuses, release, reserve, reviewStatuses, withEvent } from './orders.mjs';
import { buyerDetails, quoteNotes } from './quote-buyer.mjs';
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
/** Texto de búsqueda sin acentos ni comodines. */
const searchText=value=>(value||'').trim().replace(/^#/,'').slice(0,80).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\\%_]/g,'\\$&');
/** Condición SQL: cliente, referencia, número o producto contienen el texto del parámetro `$n`. */
const matches=param=>{
  const plain=x=>`translate(lower(${x}),'áéíóúüñ','aeiouun')`;
  return `(${param}='' OR ${plain("concat_ws(' ',data->'customer'->>'name',data->'customer'->>'business',data->'customer'->>'phone',data->'customer'->>'email',left(id,8),number)")} LIKE '%'||${param}||'%' OR EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(data->'lines','[]'::jsonb)) l WHERE ${plain("l->>'name'")} LIKE '%'||${param}||'%'))`;
};
/** Lo que se entrega fuera del servidor: sin las claves de los enlaces compartidos. */
const publicQuote=({data:{linkHashes,...data},status,number})=>({...data,status,...(number?{number:Number(number)}:{})});
/** `notify` avisa al equipo de RPM. Se llama solo después de guardar.
 * @param {{ db: any, getUser: any, ownerEmail: string, putImage: any, notify?: (event: any) => void }} services */
export function createApi({ db, getUser, ownerEmail, putImage, notify=()=>{} }) {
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
  async function storedQuote(id,request){const row=(await db.query('SELECT * FROM rpm.quotes WHERE id=$1',[id])).rows[0];if(!row)fail('Cotización no encontrada.',404);const token=request.headers.get('x-quote-token'),i=await identity();const hash=token&&await hashToken(token);if(!(hash&&(hash===row.token_hash||row.data.linkHashes?.includes(hash)))&&!i.role&&!(i.user&&row.owner_id===i.user.userId))fail('Acceso denegado.',403);return publicQuote(row);}
  /** Tienda activa: la única cuyas existencias maneja el panel. */
  const storeId=async client=>(await catalog(false,client)).config.branches[0].id;
  async function lockedQuote(tx,id){const row=(await tx.query('SELECT * FROM rpm.quotes WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!row)fail('Cotización no encontrada.',404);return row;}
  const saveQuote=(tx,id,status,data)=>tx.query('UPDATE rpm.quotes SET status=$1,data=$2::jsonb WHERE id=$3',[status,JSON.stringify(data),id]);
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
        const body=await readBody(request),customer=buyerDetails(body.customer),pickup=pickupDate(body.pickupDate),i=await identity(),token=crypto.randomUUID(),id=crypto.randomUUID();
        const saved=await transaction(db,async tx=>{
          const c=await catalog(false,tx),q=calculate(c.products,c.config,body);if(!q.valid)fail(q.issues[0]?.message||'Agrega productos.');
          // Precio publicado y existencias conocidas: el pedido se confirma solo. Lo demás lo revisa RPM.
          const auto=c.config.autoConfirm===true&&body.review!==true&&q.lines.every(l=>l.stock!==null),status=auto?'aceptada':'solicitud';
          let data=withEvent({...q,...quoteNotes(body.notes,q.lines),id,customer,pickupDate:pickup,...(auto?{autoConfirmed:true}:{}),quoteVersion:1,createdAt:new Date().toISOString()},status,'cliente');
          if(auto)data=await reserve(tx,data);
          return publicQuote((await tx.query('INSERT INTO rpm.quotes(id,owner_id,token_hash,data,status,created_at) VALUES($1,$2,$3,$4::jsonb,$5,$6) RETURNING *',[id,i.user?.userId||null,await hashToken(token),JSON.stringify(data),status,data.createdAt])).rows[0]);
        });
        notify({type:saved.status==='aceptada'?'pedido':'solicitud',quote:saved});
        return json({...saved,token},201);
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
        let cancelled=null;
        await transaction(db,async tx=>{
          const row=await lockedQuote(tx,change[1]);assertEditable(row,b.quoteVersion,change[2]==='cancel');
          const now=new Date().toISOString(),previous=quoteSnapshot(row.data),changes=row.data.changes||[];
          if(change[2]==='cancel'){
            const data=withEvent({...await release(tx,row.data),quoteVersion:(row.data.quoteVersion||1)+1,changes:[...changes,{action:'cancelled',reason,createdAt:now}]},'cancelada','cliente');
            await saveQuote(tx,change[1],'cancelada',data);if(row.status==='aceptada')cancelled={...data,number:row.number};return;
          }
          await tx.query("SELECT id FROM rpm.settings WHERE id='store' FOR SHARE");
          const customer=buyerDetails(b.customer),c=await catalog(false,tx);
          if(c.config.version!==b.catalogVersion)fail('Los precios o existencias cambiaron. Revisa de nuevo el importe antes de guardar.',409);
          const q=calculate(c.products,c.config,{items:b.items,branchId:c.config.branches[0].id});if(!q.valid)fail(q.issues[0]?.message||'Agrega productos.');
          const data={...row.data,...q,customer,quoteVersion:(row.data.quoteVersion||1)+1,original:row.data.original||previous,changes:[...changes,{action:'amended',reason,createdAt:now,previous:{...previous,proposal:row.data.proposal,buyerResponse:row.data.buyerResponse},totalCents:q.totalCents}]};
          delete data.proposal;delete data.buyerResponse;
          await tx.query("UPDATE rpm.quotes SET status='solicitud',data=$1::jsonb WHERE id=$2",[JSON.stringify(data),change[1]]);
        });if(cancelled)notify({type:'cancelada',quote:cancelled});return json({ok:true});
      }
      const reply=path.match(/^quotes\/([a-f\d-]+)\/response$/);
      if(reply&&request.method==='POST'){
        await storedQuote(reply[1],request);
        const body=await readBody(request);
        if(!['accept','changes','reject'].includes(body.action))fail('Respuesta inválida.');
        const message=typeof body.message==='string'?body.message.trim():'';
        if(message.length>2000||(body.action==='changes'&&message.length<3))fail('Describe los cambios que necesitas (máximo 2000 caracteres).');
        let answered;
        await transaction(db,async tx=>{
          const row=(await tx.query('SELECT * FROM rpm.quotes WHERE id=$1 FOR UPDATE',[reply[1]])).rows[0];
          if(row.status!=='oferta disponible'||!row.data.proposal)fail('Esta propuesta ya no está disponible. Actualiza el seguimiento.',409);
          if(row.data.proposal.version!==body.version)fail('La propuesta cambió. Revisa la versión actual antes de responder.',409);
          if(body.action==='accept'&&row.data.proposal.validUntil&&Date.parse(row.data.proposal.validUntil)<=Date.now())fail('La propuesta venció. Solicita una nueva revisión.',409);
          const status={accept:'aceptada',changes:'cambios solicitados',reject:'rechazada'}[body.action];
          let data=withEvent({...row.data,quoteVersion:(row.data.quoteVersion||1)+1,buyerResponse:{action:body.action,message,version:body.version,createdAt:new Date().toISOString()}},status,'cliente');
          if(body.action==='accept'){
            // El pedido queda con los precios de la propuesta y sus unidades apartadas.
            const {customer,...agreed}=row.data.proposal.calculation;
            data=await reserve(tx,{...data,...agreed,original:row.data.original||quoteSnapshot(row.data)});
          }
          await saveQuote(tx,reply[1],status,data);answered={...data,number:row.number};
        });
        if(body.action!=='reject')notify({type:body.action==='accept'?'aceptada':'cambios',quote:answered});
        return json({ok:true});
      }
      const match=path.match(/^quotes\/([a-f\d-]+)(\/pdf)?$/);
      if(match&&['GET','POST'].includes(request.method)){const q=await storedQuote(match[1],request);return match[2]?pdf(q):json(q);}
      if(path==='history'&&request.method==='GET'){const i=await identity();if(!i.user)fail('Inicia sesión.',401);return json((await db.query('SELECT data,status FROM rpm.quotes WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 50',[i.user.userId])).rows.map(publicQuote));}
      const pricePath=path.match(/^products\/(\d{1,9})\/price-request$/);
      if(pricePath&&request.method==='POST'){
        const productId=Number(pricePath[1]),r=validatePriceRequest(await readBody(request)),product=(await db.query('SELECT data FROM rpm.products WHERE id=$1',[productId])).rows[0];
        if(!product||product.data.active===false)fail('Producto no encontrado.',404);
        await db.query('INSERT INTO rpm.price_requests(product_id,qty,target_cents,details,contact) VALUES($1,$2,$3,$4,$5)',[productId,r.qty,r.targetCents,r.details,r.contact]);
        notify({type:'precio especial',request:{...r,product:product.data.name}});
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
        await admin(true);const b=await readBody(request),old=await catalog(true),c=validateConfig(b.config);
        // Las categorías y el inicio se guardan por su cuenta: aquí se conserva lo que haya.
        for(const key of ['categories','home'])if(old.config[key])c[key]=old.config[key];else delete c[key];
        // La sucursal activa queda fija por su identificador: cambiarle el nombre no afecta a la tienda.
        c.storeId=activeBranch(old.config).id;
        for(const p of old.products)validateProduct(p,c);
        await transaction(db,async tx=>{if(!(await tx.query("UPDATE rpm.settings SET data=$1::jsonb,version=version+1 WHERE id='store' AND version=$2",[JSON.stringify(c),b.version])).rowCount)conflict();await audit(tx,i.user,'Cambió configuración comercial');});return json({ok:true});
      }
      // Categorías: la configuración queda bloqueada mientras se cambian, para no perder cambios simultáneos.
      const categories=async(work,action)=>transaction(db,async tx=>{
        const {data}=(await tx.query("SELECT data FROM rpm.settings WHERE id='store' FOR UPDATE")).rows[0],used=(await tx.query("SELECT data->>'cat' AS cat,count(*)::int AS n FROM rpm.products GROUP BY 1 ORDER BY 1")).rows;
        const {list,result={ok:true}}=await work(tx,categoriesOf(data,used.map(r=>r.cat)),used);
        await tx.query("UPDATE rpm.settings SET data=$1::jsonb,version=version+1 WHERE id='store'",[JSON.stringify({...data,categories:list})]);await audit(tx,i.user,action);return result;
      });
      if(path==='admin/category'&&request.method==='POST'){
        const b=await readBody(request);
        return json(await categories(async(tx,list)=>{
          const {list:next,saved,renamed}=putCategory(list,b.id||null,b.category);
          if(renamed)await tx.query("UPDATE rpm.products SET data=jsonb_set(data,'{cat}',to_jsonb($1::text)),version=version+1 WHERE data->>'cat'=$2",[saved.name,renamed]);
          return {list:next,result:{ok:true,id:saved.id}};
        },'Guardó una categoría'));
      }
      if(path==='admin/category-order'&&request.method==='POST'){
        const {ids}=await readBody(request);
        return json(await categories(async(_,list)=>{if(!Array.isArray(ids)||ids.length!==list.length||new Set(ids).size!==ids.length||!ids.every(id=>list.some(c=>c.id===id)))fail('Las categorías cambiaron. Actualiza la página.',409);return {list:ids.map(id=>list.find(c=>c.id===id))};},'Ordenó las categorías'));
      }
      if(path==='admin/category-delete'&&request.method==='POST'){
        const {id}=await readBody(request);
        return json(await categories(async(_,list,used)=>{const c=list.find(x=>x.id===id);if(!c)fail('Categoría no encontrada.',404);const n=used.find(r=>r.cat===c.name)?.n;if(n)fail(`${c.name} tiene ${n} ${n===1?'producto':'productos'}. Cámbialos de categoría o inhabilítala.`,409);return {list:list.filter(x=>x!==c)};},'Eliminó una categoría'));
      }
      if(path==='admin/home'&&request.method==='POST'){
        await admin(true);const b=await readBody(request),home=cleanHome(b.home);
        await transaction(db,async tx=>{const r=await tx.query("UPDATE rpm.settings SET data=CASE WHEN $1::jsonb IS NULL THEN data-'home' ELSE jsonb_set(data,'{home}',$1::jsonb) END,version=version+1 WHERE id='store' AND version=$2",[home?JSON.stringify(home):null,b.version]);if(!r.rowCount)conflict();await audit(tx,i.user,'Cambió la página de inicio');});return json({ok:true});
      }
      if(path==='admin/members'&&request.method==='POST'){
        await admin(true);const b=await readBody(request),email=String(b.email||'').toLowerCase().trim();
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!['staff','owner'].includes(b.role)||typeof b.active!=='boolean')fail('Revisa correo y rol.');if(email===ownerEmail)fail('El administrador principal permanece activo.');
        await transaction(db,async tx=>{await tx.query('INSERT INTO rpm.members(email,role,active) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET role=EXCLUDED.role,active=EXCLUDED.active',[email,b.role,b.active]);await audit(tx,i.user,'Cambió acceso de '+email);});return json({ok:true});
      }
      if(path==='admin/inbox'&&request.method==='GET'){
        const p=new URL(request.url).searchParams,view=p.get('view')||'responder',size=25,page=Math.max(0,Math.min(10000,Number.parseInt(p.get('page')||'0',10)||0));
        const views={responder:pendingStatuses,enviadas:['oferta disponible'],todas:null};if(!(view in views))fail('Vista inválida.');
        const text=searchText(p.get('q')),where=`($1::text[] IS NULL OR status=ANY($1)) AND ${matches('$2')}`;
        const [rows,total,byStatus,special]=await Promise.all([
          db.query(`SELECT * FROM rpm.quotes WHERE ${where} ORDER BY created_at ${view==='todas'?'DESC':'ASC'},id LIMIT ${size} OFFSET ${page*size}`,[views[view],text]),
          db.query(`SELECT count(*)::int AS n FROM rpm.quotes WHERE ${where}`,[views[view],text]),
          db.query('SELECT status,count(*)::int AS n FROM rpm.quotes GROUP BY status'),
          db.query("SELECT count(*)::int AS n FROM rpm.price_requests WHERE status='pendiente'"),
        ]);
        const count=list=>byStatus.rows.filter(r=>!list||list.includes(r.status)).reduce((s,r)=>s+r.n,0);
        return json({items:rows.rows.map(publicQuote),total:total.rows[0].n,page,size,counts:{responder:count(pendingStatuses),enviadas:count(['oferta disponible']),todas:count(null),pedidos:count(orderStatuses),especiales:special.rows[0].n}});
      }
      if(path==='admin/orders'&&request.method==='GET')return json({today:todayInPanama(),orders:(await db.query('SELECT * FROM rpm.quotes WHERE status=ANY($1) ORDER BY created_at LIMIT 1000',[orderStatuses])).rows.map(publicQuote)});
      // Todos los pedidos, también los terminados. Los cancelados solo cuentan si llegaron a confirmarse.
      if(path==='admin/order-list'&&request.method==='GET'){
        const p=new URL(request.url).searchParams,view=p.get('view')||'abiertos',day=p.get('day')||'',size=25,page=Math.max(0,Math.min(10000,Number.parseInt(p.get('page')||'0',10)||0)),today=todayInPanama();
        const views={abiertos:orderStatuses,preparar:['aceptada'],preparando:['en preparación'],listos:['lista para retirar'],entregados:['entregada'],todos:[...orderStatuses,'entregada','cancelada']};
        const sorts={reciente:'number DESC',antiguo:'number',mayor:"(data->>'totalCents')::bigint DESC,number DESC",menor:"(data->>'totalCents')::bigint,number",retiro:"data->>'pickupDate' NULLS LAST,number"},sort=p.get('sort')||(['entregados','todos'].includes(view)?'reciente':'retiro');
        const days={'':'true',hoy:"data->>'pickupDate'=$3",manana:"data->>'pickupDate'=$3",atrasados:"data->>'pickupDate'<$3 AND status=ANY($4)",'sin-fecha':"COALESCE(data->>'pickupDate','')='' AND status=ANY($4)"};
        if(!Object.hasOwn(views,view)||!Object.hasOwn(sorts,sort)||!Object.hasOwn(days,day))fail('Vista inválida.');
        const confirmed="(status<>'cancelada' OR data->'events' @> '[{\"status\":\"aceptada\"}]'::jsonb)";
        const where=`status=ANY($1) AND ${confirmed} AND ${matches('$2')} AND ($3::text IS NOT NULL AND $4::text[] IS NOT NULL AND ${days[day]})`,args=[views[view],searchText(p.get('q')),day==='manana'?addDays(today,1):today,orderStatuses];
        const [rows,total,byStatus]=await Promise.all([
          db.query(`SELECT * FROM rpm.quotes WHERE ${where} ORDER BY ${sorts[sort]} LIMIT ${size} OFFSET ${page*size}`,args),
          db.query(`SELECT count(*)::int AS n FROM rpm.quotes WHERE ${where}`,args),
          db.query(`SELECT status,count(*)::int AS n FROM rpm.quotes WHERE status=ANY($1) AND ${confirmed} GROUP BY status`,[views.todos]),
        ]);
        return json({today,items:rows.rows.map(publicQuote),total:total.rows[0].n,page,size,counts:Object.fromEntries(Object.entries(views).map(([v,list])=>[v,byStatus.rows.filter(r=>list.includes(r.status)).reduce((s,r)=>s+r.n,0)]))});
      }
      if(path==='admin/summary'&&request.method==='GET'){
        const today=todayInPanama(),month=today.slice(0,7),before=addDays(month+'-01',-1).slice(0,7),sold="status='entregada' AND data->>'deliveredOn' LIKE $1||'%'";
        const [oldest,days,orders,best,sent,reviews]=await Promise.all([
          db.query('SELECT * FROM rpm.quotes WHERE status=ANY($1) ORDER BY created_at,id LIMIT 4',[pendingStatuses]),
          db.query("SELECT data->>'deliveredOn' AS day,sum((data->>'totalCents')::bigint)::float8 AS cents FROM rpm.quotes WHERE status='entregada' AND (data->>'deliveredOn' LIKE $1||'%' OR data->>'deliveredOn' LIKE $2||'%') GROUP BY 1 ORDER BY 1",[month,before]),
          db.query(`SELECT count(*)::int AS orders,COALESCE(sum((data->>'totalCents')::bigint),0)::float8 AS cents FROM rpm.quotes WHERE ${sold}`,[month]),
          db.query(`SELECT (l->>'id')::int AS id,sum((l->>'qty')::int)::int AS units,sum((l->>'lineCents')::bigint)::float8 AS cents FROM rpm.quotes CROSS JOIN LATERAL jsonb_array_elements(data->'lines') l WHERE ${sold} GROUP BY 1 ORDER BY 3 DESC,1 LIMIT 4`,[month]),
          db.query("SELECT count(*)::int AS n FROM rpm.quotes WHERE status='oferta disponible'"),
          db.query("SELECT count(*)::int AS n FROM rpm.reviews WHERE status='pendiente'"),
        ]);
        return json({today,waiting:oldest.rows.map(publicQuote),month:{key:month,...orders.rows[0]},days:days.rows,best:best.rows,sent:sent.rows[0].n,reviews:reviews.rows[0].n});
      }
      // Unidades por línea ("7" o "7:Gris|M"): apartadas en pedidos abiertos y pedidas en cotizaciones por responder.
      if(path==='admin/stock'&&request.method==='GET'){
        const [held,asked]=await Promise.all([
          db.query("SELECT (l->>'id')||COALESCE(':'||(l->>'variant'),'') AS key,sum((l->>'qty')::int)::int AS n FROM rpm.quotes CROSS JOIN LATERAL jsonb_array_elements(COALESCE(data->'reserved','[]'::jsonb)) l WHERE status=ANY($1) GROUP BY 1",[orderStatuses]),
          db.query("SELECT COALESCE(l->>'key',l->>'id') AS key,sum((l->>'qty')::int)::int AS n FROM rpm.quotes CROSS JOIN LATERAL jsonb_array_elements(COALESCE(data->'lines','[]'::jsonb)) l WHERE status=ANY($1) GROUP BY 1",[pendingStatuses]),
        ]),map=r=>Object.fromEntries(r.rows.map(x=>[x.key,x.n]));
        return json({held:map(held),asked:map(asked)});
      }
      // Corrige varias existencias a la vez. `from` es lo que se veía en pantalla: si cambió mientras tanto, no se guarda nada.
      if(path==='admin/stock'&&request.method==='POST'){
        const {changes}=await readBody(request);if(!Array.isArray(changes)||!changes.length||changes.length>500)fail('Cambia de 1 a 500 existencias por vez.');
        for(const c of changes){int(c?.id,1);if(c.stock!==null)int(c.stock,0,999999);if(c.variant!==undefined&&typeof c.variant!=='string')fail('Color o talla inválidos.');}
        await transaction(db,async tx=>{
          const branch=await storeId(tx);
          for(const id of [...new Set(changes.map(c=>c.id))].sort((a,b)=>a-b)){
            const data=(await tx.query('SELECT data FROM rpm.products WHERE id=$1 FOR UPDATE',[id])).rows[0]?.data,v=data?.inventory?.[branch];if(!v)fail('Producto no encontrado.',404);
            for(const c of changes.filter(c=>c.id===id)){
              const single=c.variant===undefined;if(single?!!v.stocks:!Object.hasOwn(v.stocks||{},c.variant))fail(`Cambiaron los colores o tallas de ${data.name}. Actualiza la página.`,409);
              const now=single?v.stock:v.stocks[c.variant];if(now!==(c.from??null))fail(`${data.name}${single?'':` (${variantLabel(c.variant)})`}: ahora hay ${now===null?'existencias por confirmar':now}. Revisa la cantidad antes de guardar.`,409);
              if(single)v.stock=c.stock;else v.stocks[c.variant]=c.stock;
            }
            if(v.stocks){const all=Object.values(v.stocks);v.stock=all.includes(null)?null:Math.min(999999,all.reduce((s,n)=>s+n,0));}
            await tx.query('UPDATE rpm.products SET data=$1::jsonb,version=version+1 WHERE id=$2',[JSON.stringify(data),id]);
          }
          await audit(tx,i.user,'Corrigió '+changes.length+' existencias');
        });return json({ok:true});
      }
      // Activar, archivar o cambiar de categoría varios productos.
      if(path==='admin/products-bulk'&&request.method==='POST'){
        const b=await readBody(request),cat=typeof b.cat==='string'?b.cat.trim():undefined;
        if(!Array.isArray(b.ids)||!b.ids.length||b.ids.length>500)fail('Elige de 1 a 500 productos.');b.ids.forEach(id=>int(id,1));
        if(cat===undefined?typeof b.active!=='boolean':!cat||cat.length>80)fail('Elige qué cambiar.');
        await transaction(db,async tx=>{
          await tx.query("UPDATE rpm.settings SET version=version+1 WHERE id='store'");
          await tx.query('UPDATE rpm.products SET data=data||$1::jsonb,version=version+1 WHERE id=ANY($2)',[JSON.stringify(cat===undefined?{active:b.active}:{cat}),b.ids]);
          // Activar también lo habilita en la tienda; si no, seguiría sin verse.
          if(b.active===true&&cat===undefined){const branch=await storeId(tx);await tx.query("UPDATE rpm.products SET data=jsonb_set(data,ARRAY['inventory',$1,'enabled'],'true') WHERE id=ANY($2) AND data->'inventory' ? $1",[branch,b.ids]);}
          await audit(tx,i.user,'Cambió '+b.ids.length+' artículos');
        });return json({ok:true});
      }
      // Mostrador: cotización, pedido o venta que registra el equipo para quien escribe o llega a la tienda.
      if(path==='admin/quote-create'&&request.method==='POST'){
        const b=await readBody(request),modes={propuesta:'oferta disponible',pedido:'aceptada',entregada:'entregada'},status=modes[b.mode];if(!status)fail('Elige qué hacer con la cotización.');
        const walkIn=b.mode==='entregada'&&!b.customer?.name?.trim(),customer=walkIn?{type:'particular',name:'Venta en tienda',business:'',ruc:'',email:'',phone:''}:buyerDetails(b.customer);
        const pickup=b.mode==='entregada'?null:pickupDate(b.pickupDate,{staff:true}),token=crypto.randomUUID(),id=crypto.randomUUID();
        const saved=await transaction(db,async tx=>{
          const c=await catalog(false,tx),base=calculate(c.products,c.config,{branchId:c.config.branches[0].id,items:b.items});if(!base.valid)fail(base.issues[0]?.message||'Agrega productos.');
          const q=reprice(base,b.prices),now=new Date();
          let data=withEvent({...q,...quoteNotes(b.notes,q.lines),id,customer,pickupDate:pickup,source:'tienda',quoteVersion:1,createdAt:now.toISOString()},status,'equipo');
          if(b.mode==='propuesta')data={...data,proposalVersion:1,proposal:{version:1,message:'Esta es tu cotización. Puedes aceptarla desde aquí.',validUntil:new Date(now.getTime()+7*86400000).toISOString(),publishedAt:now.toISOString(),calculation:quoteSnapshot(data)}};
          else data=await reserve(tx,data);
          if(b.mode==='entregada')data.deliveredOn=todayInPanama();
          const row=(await tx.query('INSERT INTO rpm.quotes(id,owner_id,token_hash,data,status,created_at) VALUES($1,NULL,$2,$3::jsonb,$4,$5) RETURNING *',[id,await hashToken(token),JSON.stringify(data),status,data.createdAt])).rows[0];
          await audit(tx,i.user,'Creó cotización '+id);return publicQuote(row);
        });
        return json({...saved,token},201);
      }
      // Enlace privado nuevo para enviarlo al cliente. El que ya tenía sigue funcionando.
      if(path==='admin/quote-link'&&request.method==='POST'){
        const b=await readBody(request),token=crypto.randomUUID(),hash=await hashToken(token);
        await transaction(db,async tx=>{const row=await lockedQuote(tx,b.id);await saveQuote(tx,b.id,row.status,{...row.data,linkHashes:[...(row.data.linkHashes||[]),hash].slice(-10)});});
        return json({token});
      }
      if(path==='admin/quote-pickup'&&request.method==='POST'){
        const b=await readBody(request),date=pickupDate(b.pickupDate,{staff:true});
        await transaction(db,async tx=>{const row=await lockedQuote(tx,b.id);if(['entregada','cancelada','rechazada','cerrado'].includes(row.status))fail('Este pedido ya terminó.',409);await saveQuote(tx,b.id,row.status,{...row.data,pickupDate:date});});
        return json({ok:true});
      }
      if(path==='admin/quote-picked'&&request.method==='POST'){
        const b=await readBody(request);
        await transaction(db,async tx=>{const row=await lockedQuote(tx,b.id);if(row.status!=='en preparación')fail('Este pedido ya no se está preparando.',409);const keys=row.data.lines.map(l=>l.key??String(l.id));if(!Array.isArray(b.picked)||!b.picked.every(k=>keys.includes(k)))fail('Revisa los productos separados.');await saveQuote(tx,b.id,row.status,{...row.data,picked:[...new Set(b.picked)]});});
        return json({ok:true});
      }
      if(path==='admin/quote-proposal'&&request.method==='POST'){
        const b=await readBody(request);
        if(typeof b.message!=='string'||b.message.trim().length<3||b.message.length>2000)fail('Escribe las condiciones de la propuesta.');
        if(!b.validUntil||!Number.isFinite(Date.parse(b.validUntil))||Date.parse(b.validUntil)<=Date.now())fail('Indica una vigencia futura.');
        await transaction(db,async tx=>{
          const row=(await tx.query('SELECT data,status FROM rpm.quotes WHERE id=$1 FOR UPDATE',[b.id])).rows[0];
          if(!row)fail('Cotización no encontrada.',404);
          if(![...pendingStatuses,'oferta disponible'].includes(row.status))fail('La solicitud no permite publicar propuestas.',409);
          const version=Math.max(row.data.proposalVersion||0,row.data.proposal?.version||0)+1;
          const calculation=quoteSnapshot(reprice(row.data,b.prices)),pickup=b.pickupDate===undefined?row.data.pickupDate??null:pickupDate(b.pickupDate,{staff:true});
          const data={...withEvent(row.data,'oferta disponible','equipo'),pickupDate:pickup,quoteVersion:(row.data.quoteVersion||1)+1,proposalVersion:version,proposal:{version,message:b.message.trim(),validUntil:new Date(b.validUntil).toISOString(),publishedAt:new Date().toISOString(),calculation}};
          await tx.query("UPDATE rpm.quotes SET status='oferta disponible',data=$1::jsonb WHERE id=$2",[JSON.stringify(data),b.id]);
          await audit(tx,i.user,'Publicó propuesta '+b.id);
        });return json({ok:true});
      }
      if(path==='admin/quote-status'&&request.method==='POST'){
        const b=await readBody(request),reason=b.status==='cancelada'?changeReason(b.reason):'';
        await transaction(db,async tx=>{
          const row=await lockedQuote(tx,b.id),steps=orderSteps[row.status];
          if(['cancelada','entregada','rechazada'].includes(row.status))fail('Este pedido ya terminó.',409);
          if(!(b.status==='cancelada'||(steps||reviewStatuses).includes(b.status)))fail('Ese cambio de estado no es posible.',409);
          let data=withEvent({...row.data,quoteVersion:(row.data.quoteVersion||1)+1},b.status,'equipo');
          if(b.status==='cancelada')data={...await release(tx,data),changes:[...(data.changes||[]),{action:'cancelled',reason,createdAt:new Date().toISOString(),by:'equipo'}]};
          if(b.status==='entregada')data.deliveredOn=todayInPanama();
          await saveQuote(tx,b.id,b.status,data);await audit(tx,i.user,'Pasó cotización '+b.id+' a '+b.status);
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
