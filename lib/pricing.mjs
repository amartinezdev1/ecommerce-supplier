export function fail(message,status=400){throw Object.assign(new Error(message),{status})}
export function int(n,min=0,max=100000000){if(!Number.isSafeInteger(n)||n<min||n>max)fail('Número fuera de rango.');return n}
/** Lista de pares de texto (ficha técnica o preguntas frecuentes): sin filas vacías, longitudes acotadas. Devuelve undefined si queda vacía. */
export function textPairs(list,[k,v],max,[kMax,vMax],label){
 if(list===undefined||list===null)return undefined;
 if(!Array.isArray(list)||list.length>max)fail(`Revisa ${label}: máximo ${max} filas.`);
 const rows=list.map(r=>({[k]:String(r?.[k]??'').trim(),[v]:String(r?.[v]??'').trim()})).filter(r=>r[k]||r[v]);
 for(const r of rows)if(!r[k]||!r[v]||r[k].length>kMax||r[v].length>vMax)fail(`Revisa ${label}: cada fila necesita ambos campos (máximo ${kMax} y ${vMax} caracteres).`);
 return rows.length?rows:undefined;
}
export function validateConfig(c){
 if(!c||!Array.isArray(c.branches)||c.branches.length<1||c.branches.length>20)fail('Agrega entre 1 y 20 sucursales.');
 const seen=new Set();for(const b of c.branches){if(!/^[\wáéíóúñ-]{1,40}$/u.test(b.id)||seen.has(b.id)||!b.name?.trim()||b.name.length>100||!/^\d{8,15}$/.test(b.phone))fail('Revisa nombre, identificador y teléfono de las sucursales.');seen.add(b.id);if(String(b.address||'').length>300||String(b.hours||'').length>300)fail('Información de sucursal demasiado larga.');}
 if(c.taxBps!==null)int(c.taxBps,0,10000);
 if(!Array.isArray(c.rules)||c.rules.length>30)fail('Revisa las reglas comerciales.');
 for(const r of c.rules){if(!['units','mixed','spend'].includes(r.type)||typeof r.enabled!=='boolean'||!r.name||r.name.length>120)fail('Regla comercial inválida.');int(r.threshold,1,100000000);int(r.discountBps,1,10000);if(r.branchId&& !seen.has(r.branchId))fail('Sucursal de regla inválida.');}
 c.faq=textPairs(c.faq,['q','a'],30,[200,1000],'las preguntas frecuentes');if(!c.faq)delete c.faq;
 if(c.autoConfirm!==true)delete c.autoConfirm;
 c.demo=!!c.demo;return c;
}
const validPhoto=x=>typeof x==='string'&&(/^p(?:10|[1-9])(?:-[2-4])?$/.test(x)||/^\/media\/[a-f\d-]+\.(jpg|png|webp)$/.test(x)||/^https:\/\/[^\s<>"']{1,2000}$/.test(x));
/** Combinaciones de color y talla: "Gris|M", "Gris|" (sin tallas) o "|M" (sin colores). */
export const variantKeys=p=>(p.colors?.length?p.colors.map(x=>x.name):['']).flatMap(color=>(p.sizes?.length?p.sizes:['']).map(size=>`${color}|${size}`));
export const hasVariants=p=>!!(p.colors?.length||p.sizes?.length);
export const variantLabel=key=>String(key||'').split('|').filter(Boolean).join(' · ');
/** Colores y tallas sin repetir. `stock` de cada sucursal pasa a ser la suma (null si alguna combinación está por confirmar). */
function normalizeVariants(p,c){
 const name=(x,max)=>{const s=typeof x==='string'?x.trim():'';if(!s||s.length>max||/[|:]/.test(s))fail(`Revisa colores y tallas: cada nombre necesita de 1 a ${max} caracteres, sin | ni :.`);return s;};
 const unique=(list,label)=>{if(new Set(list.map(x=>x.toLowerCase())).size!==list.length)fail(`Hay ${label} repetidos.`);};
 for(const [key,max] of [['colors',12],['sizes',20]])if(p[key]!==undefined&&p[key]!==null&&(!Array.isArray(p[key])||p[key].length>max))fail('Admite hasta 12 colores y 20 tallas.');
 p.colors=(p.colors||[]).map(x=>{if(!/^#[\da-f]{6}$/i.test(x?.hex||''))fail('Elige un tono válido para cada color.');return {name:name(x.name,40),hex:x.hex.toLowerCase()};});
 p.sizes=(p.sizes||[]).map(x=>name(x,20));
 unique(p.colors.map(x=>x.name),'colores');unique(p.sizes,'tallas');
 if(!p.colors.length)delete p.colors;if(!p.sizes.length)delete p.sizes;
 for(const b of c.branches){const v=p.inventory[b.id];
  if(!hasVariants(p)){delete v.stocks;continue;}
  const given=v.stocks&&typeof v.stocks==='object'?v.stocks:null;
  v.stocks=Object.fromEntries(variantKeys(p).map(k=>{const n=given?(Object.hasOwn(given,k)?given[k]:0):null;if(n!==null)int(n,0,999999);return [k,n];}));
  const all=Object.values(v.stocks);v.stock=all.includes(null)?null:Math.min(999999,all.reduce((s,n)=>s+n,0));
 }
}
export function validateProduct(p,c){
 if(!p||!p.sku||!p.name||!p.cat||!/^[-\w. /]{1,60}$/u.test(p.sku)||p.name.length>160||p.cat.length>80||String(p.description||'').length>4000)fail('Revisa código, nombre, categoría y descripción.');
 if(p.photo&&!validPhoto(p.photo))fail('Fotografía inválida.');
 for(const b of c.branches){const v=p.inventory?.[b.id];if(!v)fail('Falta información por sucursal.');int(v.priceCents);if(v.stock!==null)int(v.stock,0,999999);if(typeof v.enabled!=='boolean'||!Array.isArray(v.tiers)||v.tiers.length>30)fail('Disponibilidad o escalas inválidas.');let last=0,price=v.priceCents;for(const t of [...v.tiers].sort((a,b)=>a.min-b.min)){int(t.min,2,999999);int(t.priceCents);if(t.min<=last||t.priceCents>price)fail('Las escalas deben tener cantidades únicas y precios descendentes.');last=t.min;price=t.priceCents;}v.tiers.sort((a,b)=>a.min-b.min);}
 if(p.photos!==undefined){if(!Array.isArray(p.photos)||p.photos.length>8||!p.photos.every(validPhoto))fail('Fotografías adicionales inválidas (máximo 8).');if(!p.photos.length)delete p.photos;}
 if(p.minQty!==undefined&&p.minQty!==null){int(p.minQty,1,999999);if(p.minQty===1)delete p.minQty;}else delete p.minQty;
 if(p.mixCategory!==undefined&&typeof p.mixCategory!=='boolean')fail('Indica si el producto suma con su categoría.');if(p.mixCategory!==false)delete p.mixCategory;
 if(p.priceLabel!==undefined&&!['mayorista','emprendedor'].includes(p.priceLabel))fail('Nombre del precio por cantidad inválido.');
 for(const [key,fields,max,limits,label] of [['specs',['label','value'],30,[60,200],'la ficha técnica'],['faq',['q','a'],20,[200,1000],'las preguntas del producto']]){const rows=textPairs(p[key],fields,max,limits,label);if(rows)p[key]=rows;else delete p[key];}
 normalizeVariants(p,c);
 p.active=p.active!==false;return p;
}
/** Si el producto suma unidades con los demás de su categoría para alcanzar sus escalones (por defecto, sí). */
export const mixesCategory=p=>p.mixCategory!==false;
export function calculate(products,config,input){
 const branch=config.branches.find(b=>b.id===input.branchId);if(!branch)fail('Selecciona una sucursal válida.');
 if(!Array.isArray(input.items)||input.items.length>200)fail('La cotización admite hasta 200 productos distintos.');
 const seen=new Set(),issues=[],lines=[];let units=0;
 const valid=[],byProduct={};
 for(const item of input.items){int(item.id,1);int(item.qty,1,999999);
  if(item.variant!==undefined&&(typeof item.variant!=='string'||item.variant.length>70))fail('Color o talla inválidos.');
  const key=item.variant===undefined?String(item.id):`${item.id}:${item.variant}`;if(seen.has(key))fail('Hay productos repetidos.');seen.add(key);
  const p=products.find(p=>p.id===item.id),v=p?.inventory?.[branch.id];
  if(!p||!p.active||!v?.enabled){issues.push({id:item.id,key,message:'Producto no disponible en esta sucursal.'});continue;}
  if(hasVariants(p)&&item.variant===undefined){issues.push({id:p.id,key,message:`${p.name}: elige color o talla desde la página del producto.`});continue;}
  if(item.variant!==undefined&&!(hasVariants(p)&&Object.hasOwn(v.stocks||{},item.variant))){issues.push({id:p.id,key,message:`${p.name} (${variantLabel(item.variant)}) ya no está disponible.`});continue;}
  const stock=item.variant===undefined?v.stock:v.stocks[item.variant],option=variantLabel(item.variant);
  if(stock!==null&&item.qty>stock)issues.push({id:p.id,key,message:`${p.name}${option?` (${option})`:''}: quedan ${stock} unidades.`});
  byProduct[p.id]=(byProduct[p.id]||0)+item.qty;
  valid.push({p,v,key,stock,option,variant:item.variant,qty:item.qty});
 }
 // Escalón por categoría: las unidades de los productos que suman con su categoría cuentan juntas para el escalón de cada uno.
 // Los colores y tallas de un mismo producto siempre suman entre sí, también para la compra mínima.
 for(const p of new Set(valid.map(x=>x.p)))if(p.minQty&&byProduct[p.id]<p.minQty)issues.push({id:p.id,key:valid.find(x=>x.p===p).key,message:`${p.name}: la compra mínima es de ${p.minQty} unidades.`});
 const pooled={};for(const {p,qty} of valid)if(mixesCategory(p))pooled[p.cat]=(pooled[p.cat]||0)+qty;
 for(const {p,v,key,stock,option,variant,qty} of valid){
  const tierQty=mixesCategory(p)?pooled[p.cat]:byProduct[p.id];
  let price=v.priceCents,tier=null;for(const t of v.tiers)if(tierQty>=t.min){price=t.priceCents;tier=t;}
  const next=v.tiers.find(t=>t.min>tierQty);
  units+=qty;lines.push({id:p.id,key,...(variant===undefined?{}:{variant,option}),sku:p.sku,name:p.name,cat:p.cat,qty,tierQty,pooled:mixesCategory(p),minQty:p.minQty||1,photo:p.photo,baseCents:v.priceCents,unitCents:price,lineCents:price*qty,tier: tier?.min||null,next:next?{...next,remaining:next.min-tierQty}:null,stock});
 }
 const subtotal=lines.reduce((s,l)=>s+l.lineCents,0),baseTotal=lines.reduce((s,l)=>s+l.baseCents*l.qty,0);
 // No stacking: choose the largest eligible general discount after quantity tiers.
 const eligible=config.rules.filter(r=>r.enabled&&(!r.branchId||r.branchId===branch.id)&&((r.type==='units'&&units>=r.threshold)||(r.type==='mixed'&&Object.keys(byProduct).length>=2&&units>=r.threshold)||(r.type==='spend'&&subtotal>=r.threshold)));
 const rule=eligible.sort((a,b)=>b.discountBps-a.discountBps)[0]||null;
 if(!Number.isSafeInteger(subtotal)||!Number.isSafeInteger(baseTotal))fail('El importe excede el límite de la cotización.');
 const discountCents=rule?Math.round(subtotal*rule.discountBps/10000):0,netCents=subtotal-discountCents;
 const taxCents=config.taxBps===null?null:Math.round(netCents*config.taxBps/10000);
 return {branch,lines,issues,units,baseCents:baseTotal,subtotalCents:subtotal,discountCents,savingsCents:baseTotal-subtotal+discountCents,netCents,taxCents,totalCents:netCents+(taxCents||0),rule:rule?rule.name:null,demo:config.demo,taxBps:config.taxBps,valid:issues.length===0&&lines.length>0};
}
/** Cotización con los precios por unidad que decide RPM (clave de línea → centavos). Un precio pactado reemplaza los descuentos generales. */
export function reprice(q,prices){
 if(prices===undefined||prices===null)return q;
 if(typeof prices!=='object'||Array.isArray(prices))fail('Revisa los precios de la propuesta.');
 const keyOf=l=>l.key??String(l.id);
 for(const key of Object.keys(prices))if(!q.lines.some(l=>keyOf(l)===key))fail('Un precio no corresponde a esta cotización.');
 let changed=false;
 const lines=q.lines.map(l=>{const c=prices[keyOf(l)];if(c===undefined||c===l.unitCents)return l;int(c,1);changed=true;return {...l,unitCents:c,lineCents:c*l.qty,special:true};});
 if(!changed)return q;
 const subtotalCents=lines.reduce((s,l)=>s+l.lineCents,0),baseTotal=lines.reduce((s,l)=>s+l.baseCents*l.qty,0);
 if(!Number.isSafeInteger(subtotalCents))fail('El importe excede el límite de la cotización.');
 const taxCents=q.taxBps===null||q.taxBps===undefined?null:Math.round(subtotalCents*q.taxBps/10000);
 return {...q,lines,subtotalCents,baseCents:baseTotal,discountCents:0,rule:null,savingsCents:Math.max(0,baseTotal-subtotalCents),netCents:subtotalCents,taxCents,totalCents:subtotalCents+(taxCents||0)};
}
export const currency=n=>'$'+(n/100).toFixed(2);
export function whatsapp(q){return [q.demo?'CATÁLOGO DE MUESTRA — NO ES UN PEDIDO REAL':'Solicitud de cotización RPM',`Referencia: ${q.id}`,`Sucursal: ${q.branch.name}`,...q.lines.map(l=>`${l.qty} x ${l.sku} · ${l.name}${l.option?` · ${l.option}`:''}\n  ${currency(l.unitCents)} c/u = ${currency(l.lineCents)}`),`Subtotal: ${currency(q.subtotalCents)}`,q.discountCents?`Descuento: ${currency(q.discountCents)}`:'',q.savingsCents?`Ahorro total: ${currency(q.savingsCents)}`:'',q.taxCents===null?'Impuestos: por confirmar':`Impuestos: ${currency(q.taxCents)}`,`Total${q.taxCents===null?' estimado':''}: ${currency(q.totalCents)}`,'Retiro en tienda. Precios y disponibilidad sujetos a confirmación; esta solicitud no reserva inventario.'].filter(Boolean).join('\n');}
