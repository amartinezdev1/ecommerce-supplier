
(()=>{
const root=document.getElementById('rpm-reference-home');
const branches=['Av. Obaldía','Calle 4ta','Puerto Armuelles'];
const crops={hero:[389,114,315,233],cat0:[40,392,57,57],cat1:[125,392,57,57],cat2:[209,392,57,57],cat3:[293,392,57,57],cat4:[378,392,57,57],cat5:[462,392,57,57],cat6:[546,392,57,57],cat7:[630,392,57,57],watch:[146,490,99,107],sneaker:[356,501,115,96],discount:[608,493,94,104],p1:[34,648,123,114],p2:[170,648,123,114],p3:[306,648,123,114],p4:[442,648,123,114],p5:[578,648,123,114],p6:[34,943,123,89],p7:[170,943,123,89],p8:[306,943,123,89],p9:[442,943,123,89],p10:[578,943,123,89],envelope:[49,1098,105,60],google:[564,1215,77,25],apple:[564,1245,77,24]};
// Categorías oficiales de RPM, en el orden en que se muestran.
const categories=['Muebles','Hogar y decoración','Cocina','Limpieza','Ropa y boutique','Niños y juguetería','Belleza y cuidado personal','Accesorios','Electrónica y tecnología'];
const categoryNotes={'Muebles':'Sala, dormitorio y oficina','Hogar y decoración':'Iluminación, plantas y detalles para tu hogar','Ropa y boutique':'Dama y ropa interior'};
const categoryStyles=[{icon:'headphones',color:'#DDEBFF'},{icon:'shirt',color:'#F8DFE8'},{icon:'armchair',color:'#F5E7D3'},{icon:'sparkles',color:'#EBE1F7'},{icon:'baby',color:'#FFF0C7'},{icon:'dumbbell',color:'#DDEEE7'},{icon:'book-open',color:'#E8E3DB'},{icon:'shopping-basket',color:'#E8F5CE'}];
const products=[
{id:1,name:'Audífonos inalámbricos Pro',cat:'Electrónica y tecnología',price:59.99,old:89.99,photo:'p1',reviews:'1.2k',description:'Audífonos inalámbricos con estuche de carga. Producto ilustrativo para explorar tu próxima compra.'},
{id:2,name:'Mochila minimalista',cat:'Accesorios',price:34.99,old:69.99,photo:'p2',reviews:'845',description:'Mochila negra con compartimentos para acompañar tus actividades diarias.'},
{id:3,name:'Vela aromática',cat:'Hogar y decoración',price:18.99,old:29.99,photo:'p3',reviews:'632',description:'Un detalle de aroma y calidez para tus espacios. Presentación de muestra.'},
{id:4,name:'Reloj inteligente Serie 8',cat:'Electrónica y tecnología',price:129.99,old:189.99,photo:'p4',reviews:'973',description:'Reloj inteligente de diseño negro. Agrega las cantidades que te interesan a tu lista.'},
{id:5,name:'Set de cuidado facial',cat:'Belleza y cuidado personal',price:24.99,old:39.99,photo:'p5',reviews:'1.1k',description:'Una selección de artículos para tu rutina de cuidado personal.'},
{id:6,name:'Parlante Bluetooth',cat:'Electrónica y tecnología',price:39.99,old:69.99,photo:'p6',description:'Parlante portátil de acabado negro para escuchar tus favoritos.'},
{id:7,name:'Sudadera oversize',cat:'Ropa y boutique',price:29.99,old:49.99,photo:'p7',description:'Sudadera con capucha de corte amplio. Fotografía y presentación ilustrativas.'},
{id:8,name:'Cafetera',cat:'Cocina',price:49.99,old:89.99,photo:'p8',description:'Cafetera de filtro para acompañar tus mañanas y momentos de descanso.'},
{id:9,name:'Kit de maquillaje',cat:'Belleza y cuidado personal',price:19.99,old:34.99,photo:'p9',description:'Kit de maquillaje en una presentación compacta para tu colección.'},
{id:10,name:'Coche para bebé',cat:'Niños y juguetería',price:99.99,old:159.99,photo:'p10',description:'Coche para bebé de color negro. Consulta los detalles con tu sucursal.'}
];
const state={view:'home',filter:'all',search:'',branch:0,cart:{1:1,2:1},favorites:[],qty:1,selected:1,featuredTab:'destacados',featuredPage:0,quoteIndex:0,blogPage:0};
function restore(s){if(!s||s.version!==5)return;if(['destacados','novedades','vendidos'].includes(s.featuredTab))state.featuredTab=s.featuredTab;if([0,1,2].includes(s.featuredPage))state.featuredPage=s.featuredPage;if([0,1,2].includes(s.quoteIndex))state.quoteIndex=s.quoteIndex;if([0,1].includes(s.blogPage))state.blogPage=s.blogPage;if([0,1,2].includes(s.branch))state.branch=s.branch;if(s.cart&&typeof s.cart==='object'){state.cart={};products.forEach(p=>{const q=Number(s.cart[p.id]);if(Number.isInteger(q)&&q>0&&q<=999)state.cart[p.id]=q})}if(Array.isArray(s.favorites))state.favorites=s.favorites.filter(id=>products.some(p=>p.id===id))}
// RESTORE_DRAFT
const money=n=>'$'+n.toFixed(2);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>`<i data-lucide="${n}" aria-hidden="true"></i>`;
function photo(key,label,extra=''){const [x,y,w,h]=crops[key];return `<div class="r5-photo ${extra}" role="img" aria-label="${esc(label)}" style="aspect-ratio:${w}/${h};background-size:${736/w*100}% ${1307/h*100}%;background-position:${x/(736-w)*100}% ${y/(1307-h)*100}%"></div>`}
function logo(){return `<button class="r5-logo" data-action="home" aria-label="RPM, ir al inicio"><span class="r5-logo-mark"><b>RPM</b><small>DISTRIBUIDORA</small></span><span class="r5-logo-name">REBAJAS<br>POR<br>MINUTO</span></button>`}
const cartProducts=()=>products.filter(p=>state.cart[p.id]);
const total=()=>cartProducts().reduce((sum,p)=>sum+p.price*state.cart[p.id],0);
function icons(){if(globalThis.lucide)globalThis.lucide.createIcons({attrs:{width:16,height:16}})}
function persist(){}
let toastTimer;
function toast(text){const el=root.querySelector('#r5-toast');el.textContent=text;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true},4000)}
function card(p,compact=false){const liked=state.favorites.includes(p.id);return `<article class="r5-product ${compact?'compact':''}"><div class="r5-product-photo"><button class="r5-product-open" data-product="${p.id}" aria-label="Ver ${esc(p.name)}">${photo(p.photo,p.name)}</button><button class="r5-heart" data-favorite="${p.id}" aria-label="${liked?'Quitar de':'Agregar a'} favoritos: ${esc(p.name)}" aria-pressed="${liked}">${icon('heart')}</button></div><div class="r5-product-body"><button class="r5-product-title" data-product="${p.id}">${p.name}</button><p class="r5-product-category">${p.cat}</p>${!compact?`<div class="r5-rating" aria-label="Valoración ilustrativa: 4.8 de 5"><span aria-hidden="true">★★★★★</span><span>(${p.reviews||'128'})</span></div>`:''}<div class="r5-product-price"><span>${money(p.price)}</span><del>${money(p.old)}</del></div>${!compact?`<button class="r5-add-cart" data-add="${p.id}" aria-label="Agregar a la cotización: ${esc(p.name)}">${icon('shopping-cart')}</button>`:''}</div></article>`}
function heading(title,label,filter){return `<div class="r5-section-heading"><h2>${title}</h2><button data-filter="${filter}">${label} ${icon('arrow-right')}</button></div>`}
// Hero inspirado en PulseFit: titular centrado, acciones y carrusel continuo de categorías.
// Fotografías fijas (Unsplash, ver ASSETS.md) para que el carrusel no dependa del catálogo cargado.
const heroSlides=[
  {img:'cat-hogar',cat:'Muebles',title:'Muebles para cada espacio'},
  {img:'cat-decoracion',cat:'Hogar y decoración',title:'Detalles para tu hogar'},
  {img:'cat-cocina',cat:'Cocina',title:'Todo para tu cocina'},
  {img:'cat-limpieza',cat:'Limpieza',title:'Limpieza del día a día'},
  {img:'cat-moda',cat:'Ropa y boutique',title:'Ropa para dama'},
  {img:'cat-bebes',cat:'Niños y juguetería',title:'Juguetes y esenciales'},
  {img:'cat-belleza',cat:'Belleza y cuidado personal',title:'Tu rutina de cuidado'},
  {img:'cat-accesorios',cat:'Accesorios',title:'Detalles que completan'},
  {img:'cat-electronica',cat:'Electrónica y tecnología',title:'Tecnología para tu día'}
];
function heroCard(s,clone){return `<button class="r7-hero-card" data-filter="${esc(s.cat)}" aria-label="Ver ${esc(s.cat)}"${clone?' tabindex="-1"':''}><img src="/images/rpm/${s.img}.webp" alt="" width="900" height="1200" loading="lazy" decoding="async"><span class="r7-hero-card-copy"><small>${esc(s.cat)}</small><span>${esc(s.title)}</span></span></button>`}
let heroShown=false;
function hero(){
  const items=heroSlides,enter=!heroShown;heroShown=true;
  // home() se vuelve a pintar con cada pestaña o página; el retraso negativo mantiene la posición del carrusel.
  const duration=Math.max(24,items.length*6),offset=(performance.now()/1000)%duration;
  const cards=items.length?`<div class="r7-hero-track-wrap"><div class="r7-hero-track" style="--r7-duration:${duration}s;animation-delay:-${offset.toFixed(2)}s"><div class="r7-hero-set">${items.map(x=>heroCard(x,false)).join('')}</div><div class="r7-hero-set" aria-hidden="true">${items.map(x=>heroCard(x,true)).join('')}</div></div></div>`:'';
  return `<section class="r7-hero${enter?' r7-hero-enter':''}" aria-labelledby="r7-hero-title">
      <div class="r7-hero-copy">
        <p class="r7-hero-kicker">Bienvenido a Rebajas por Minuto</p>
        <h1 id="r7-hero-title">Todo lo que buscas.<br><span>A tu manera.</span></h1>
        <p class="r7-hero-subtitle">Descubre artículos para tu casa y tu negocio. Prepara tu cotización y conoce tu inversión.</p>
        <div class="r7-hero-actions"><button class="r7-hero-primary" data-filter="all">Explorar productos ${icon('arrow-right')}</button><button class="r7-hero-secondary" data-action="help">Cómo comprar</button></div>
        <p class="r7-hero-note">*Precios y existencias según tu sucursal.</p>
        <div class="r7-hero-proof"><span class="r7-hero-badges" aria-hidden="true"><span>${icon('store')}</span><span>${icon('boxes')}</span><span>${icon('truck')}</span></span><span>${branches.length} sucursales para atenderte</span></div>
      </div>
      ${cards}
    </section>`;
}
// Bento de beneficios: cada tarjeta muestra el beneficio con datos reales de la sucursal activa.
function shopItems(){return products.filter(p=>typeof branchId!=='function'||(p.active&&p.inventory?.[branchId()]?.enabled))}
function bentoTile(area,iconName,title,text,visual,cta=''){
  return `<article class="r7-tile r7-tile-${area}${cta.includes('r7-tile-cta')?' r7-has-cta':''}"><div class="r7-tile-visual" aria-hidden="true">${visual}</div><div class="r7-tile-body"><span class="r7-tile-icon">${icon(iconName)}</span><h3>${title}</h3>${text?`<p>${text}</p>`:''}${cta}</div></article>`;
}
function bento(){
  const items=shopItems(),branch=branches[state.branch]||branches[0]||'RPM';
  const sample=items.slice(0,3),qty=[12,3,1];
  const lines=sample.length?sample.map((p,i)=>`<li><span>${qty[i]} × ${esc(p.name)}</span><b>${money(p.price*qty[i])}</b></li>`).join(''):'<li><span class="r7-skeleton"></span></li><li><span class="r7-skeleton"></span></li><li><span class="r7-skeleton"></span></li>';
  const sum=sample.reduce((s,p,i)=>s+p.price*qty[i],0);
  const quoteVisual=`<div class="r7-quote-sheet"><div class="r7-quote-head"><span>Cotización · ${esc(branch)}</span><small>Ejemplo</small></div><ul>${lines}</ul>${sample.length?`<div class="r7-quote-total"><span>Total</span><b>${money(sum)}</b></div>`:''}</div>`;
  const favCount=state.favorites.length;
  const favVisual=`<div class="r7-fav">${icon('heart')}<span><b id="r7-fav-count">${favCount}</b><small>${favCount===1?'guardado':'guardados'}</small></span></div>`;
  const branchButtons=branches.map((b,i)=>`<button class="r7-branch" data-branch="${i}" aria-pressed="${i===state.branch}">${icon(i===state.branch?'circle-check':'map-pin')}<span>${esc(b)}</span></button>`).join('');
  const first=sample[0];
  const online=`<div class="r7-web"><div class="r7-web-bar"><span></span><span></span><span></span></div><div class="r7-web-row"><span class="r7-web-name">${first?esc(first.name):'Producto'}<small>${first?money(first.price)+' c/u':'Precio por unidad'}</small></span><span class="r7-web-qty">${icon('minus')}<b>12</b>${icon('plus')}</span></div><span class="r7-web-add">Agregar a cotización</span><span class="r7-web-toast">${icon('check')} Agregado a tu cotización</span></div>`;
  const reel=`<div class="r7-reel"><span class="r7-reel-window"><span class="r7-reel-strip"><span>1</span><span>12</span><span>100</span><span>1</span></span></span><small>unidades</small></div>`;
  const cta=(attrs,label)=>`<button class="r7-tile-cta" ${attrs}>${label} ${icon('arrow-right')}</button>`;
  return `<section class="r7-bento" aria-labelledby="r7-bento-title">
      <div class="r7-bento-head"><p class="r7-hero-kicker">Por qué comprar en RPM</p><h2 id="r7-bento-title">Cotiza, elige y retira en tu sucursal.</h2></div>
      <div class="r7-bento-grid">
        ${bentoTile('quote','clipboard-list','Cotización clara','Conoce tu inversión antes de comprar: precio por unidad, cantidades y total.',quoteVisual,cta('data-filter="all"','Explorar productos'))}
        ${bentoTile('branch','store','Retiro en tienda','Elige tu sucursal: cada una tiene sus propios precios y existencias.','',`<div class="r7-branches" role="group" aria-label="Elegir sucursal">${branchButtons}</div>`)}
        ${bentoTile('bulk','boxes','Al mayor y al detal','Compra una pieza o por volumen. Algunos productos tienen precio por cantidad.',reel,cta('data-filter="offers"','Ver precios por cantidad'))}
        ${bentoTile('favs','heart','Guarda tus favoritos','Marca con el corazón lo que te interesa y encuéntralo rápido.',favVisual,cta('data-filter="favorites"','Ver mis favoritos'))}
        ${bentoTile('online','monitor-smartphone','Cotiza en línea','Arma tu cotización desde la web, a cualquier hora: elige productos y cantidades, descárgala en PDF o envíala a tu sucursal.',online,cta('data-action="quote"','Ir a mi cotización'))}
      </div>
    </section>`;
}
// Productos (inspirado en tienda mayorista): categorías, precios por cantidad, catálogo y descuento.
const activeBranch=()=>typeof branchId==='function'?branchId():null;
const branchStock=p=>p.inventory?.[activeBranch()];
// Tarjeta mayorista: escalera de precios por cantidad, cantidad editable y disponibilidad restante.
const tiersOf=p=>(branchStock(p)?.tiers||[]).filter(t=>t.priceCents>0&&t.min>1).sort((a,b)=>a.min-b.min);
const baseCents=p=>branchStock(p)?.priceCents??Math.round(Number(p.price||0)*100);
const unitsText=n=>n===1?'1 unidad':`${n} unidades`;
const cardQty={};
// Unidades que aún puedes agregar: existencia de la sucursal menos lo que ya está en tu cotización. null = existencia sin confirmar.
function leftOf(p){const v=branchStock(p);if(v&&!v.enabled)return 0;if(!v||v.stock===null)return null;return Math.max(0,v.stock-(state.cart[p.id]||0))}
function qtyOf(p){const l=leftOf(p);return Math.max(1,Math.min(cardQty[p.id]||1,l===null?999999:Math.max(1,l)))}
function availText(p){const v=branchStock(p),l=leftOf(p);if(!v)return ['Consulta disponibilidad','muted'];if(!v.enabled)return ['No disponible','out'];if(l===null)return ['Existencia por confirmar','muted'];if(l===0)return [v.stock>0?'Sin más disponibles':'Agotado','out'];return [`${l} ${l===1?'disponible':'disponibles'}`,l<=5?'low':'ok']}
// Populares de la semana: los más cotizados (por unidades) en los últimos 7 días. Mientras no haya al menos 4,
// la sección se presenta como "Destacados" y se completa con los productos de mayor ahorro al por mayor.
let weeklyPopular=[];
function popularSection(){
  const items=shopItems(),byId=new Map(items.map(p=>[p.id,p])),hot=weeklyPopular.map(x=>byId.get(x.id)).filter(Boolean),real=hot.length>=4;
  const save=p=>{const b=baseCents(p);return Math.max(0,...tiersOf(p).map(t=>b>0?1-t.priceCents/b:0))};
  const list=(real?hot:[...hot,...items.filter(p=>!hot.includes(p)).sort((a,b)=>save(b)-save(a))]).slice(0,10);if(list.length<2)return '';
  return `<section class="r7-section" aria-labelledby="r7-pop-title">${sectionHead('r7-pop-title',real?'Más cotizados':'Selección RPM',real?'Populares de la semana':'Destacados de la semana',scrollButtons('r7-pop-row','productos'))}<div class="r7-row"><div class="r7-row-scroller r7-pop-row" id="r7-pop-row">${list.map(productCard).join('')}</div></div></section>`;
}
// Nuestras sucursales: al tocar una tarjeta se elige esa sucursal (precios y existencias cambian con ella).
// Las fotos son ilustrativas (Unsplash, ver ASSETS.md) hasta tener fotografías de cada tienda.
const branchPhotos=['branch-1','branch-2','branch-3'];
function branchesSection(){
  const list=typeof config!=='undefined'&&config?.branches?.length?config.branches:branches.map(name=>({name}));if(!list.length)return '';
  const cards=list.map((b,i)=>{const mine=i===state.branch;return `<button class="r7-store${mine?' is-mine':''}" data-branch="${i}" aria-pressed="${mine}"><span class="r7-store-photo"><img src="/images/rpm/${branchPhotos[i%branchPhotos.length]}.webp" alt="" width="960" height="720" loading="lazy" decoding="async"></span><span class="r7-store-badge" aria-hidden="true">RPM</span><span class="r7-store-body"><strong>${esc(b.name)}</strong>${b.address?`<span>${esc(b.address)}</span>`:''}<em>${icon(mine?'check':'store')}${mine?'Tu sucursal':'Retira aquí tu cotización'}</em>${b.hours?`<small>${esc(b.hours)}</small>`:''}</span></button>`}).join('');
  return `<section class="r7-section" aria-labelledby="r7-stores-title">${sectionHead('r7-stores-title','Retira en tienda','Nuestras sucursales')}<div class="r7-stores">${cards}</div></section>`;
}
// Servicios para ayudarte a comprar: preguntas frecuentes, KrediYA y retiro en sucursal.
function helpServices(){
  const kredi=branchWhatsapp('Hola, quiero información sobre KrediYA para comprar a cuotas.');
  const items=[
    {img:'svc-ayuda',tone:'#f3d6de',title:'Preguntas frecuentes',text:'Resuelve tus dudas sobre cotizaciones, precios por cantidad y retiro en tienda.',attr:'data-action="help"'},
    {img:'svc-kredi',tone:'#cdeadb',title:'Paga a cuotas con KrediYA',text:'Estrena hoy y paga a cuotas, solo con tu cédula.',href:kredi,attr:'data-action="help"'},
    {img:'svc-retiro',tone:'#f6e3a8',title:'Retiro en tu sucursal',text:'Cotiza en línea y retira tu compra en la sucursal que elijas.',attr:'data-action="branches"'}];
  const card=s=>{const inner=`<span class="r7-help-copy"><strong>${s.title}</strong><span>${s.text}</span>${icon('arrow-up-right')}</span><span class="r7-help-photo" style="--tone:${s.tone}"><img src="/images/rpm/${s.img}.webp" alt="" width="960" height="640" loading="lazy" decoding="async"></span>`;
    return s.href?`<a class="r7-help" href="${esc(s.href)}" target="_blank" rel="noopener">${inner}</a>`:`<button class="r7-help" ${s.attr}>${inner}</button>`};
  return `<section class="r7-section" aria-labelledby="r7-help-title">${sectionHead('r7-help-title','Servicios','Servicios para ayudarte a comprar')}<div class="r7-helps">${items.map(card).join('')}</div></section>`;
}
// Banner de KrediYA: compra a cuotas solo con la cédula. El botón abre el WhatsApp de la sucursal elegida.
function branchWhatsapp(text){const b=typeof config!=='undefined'&&config?.branches?.find(x=>x.id===activeBranch());return b?.phone?`https://wa.me/${b.phone}?text=${encodeURIComponent(text)}`:null}
function krediBanner(){
  const url=branchWhatsapp('Hola, quiero información sobre KrediYA para comprar a cuotas.');
  const cta=url?`<a class="r7-kredi-cta" href="${esc(url)}" target="_blank" rel="noopener">Solicita tu KrediYA ${icon('arrow-right')}</a>`:`<button class="r7-kredi-cta" data-action="help">Solicita tu KrediYA ${icon('arrow-right')}</button>`;
  const perks=[['calendar-check','Cuotas cómodas'],['thumbs-up','Fácil, rápido y confiable'],['id-card','Solo con tu cédula']].map(([i,t])=>`<li>${icon(i)}${t}</li>`).join('');
  const logo='<span class="r7-kredi-logo">Kredi<b>YA</b></span>';
  return `<section class="r7-kredi" aria-labelledby="r7-kredi-title">
    <div class="r7-kredi-copy">${logo}<h2 id="r7-kredi-title">Estrena <b>YA</b> y paga a cuotas</h2><p>Lleva lo que necesitas hoy, solo con tu cédula.</p><ul>${perks}</ul>${cta}</div>
    <div class="r7-kredi-art" aria-hidden="true"><span class="r7-kredi-card is-back"></span><span class="r7-kredi-card is-mid"></span><span class="r7-kredi-card is-front">${logo}<i>${icon('id-card')}</i><small>Estrena YA</small><strong>Paga a cuotas</strong></span></div>
  </section>`;
}
function volumeUrl(p){return branchWhatsapp(`Hola, quiero consultar precio mayorista de ${p.name}${p.sku?` (${p.sku})`:''}.`)}
function ladder(p,q){const rows=[{min:1,priceCents:baseCents(p)},...tiersOf(p)];let on=0;rows.forEach((r,i)=>{if(q>=r.min)on=i});
  return `<div class="r7-ladder" role="group" aria-label="Precio por cantidad">${rows.map((r,i)=>`<button class="r7-step${i===on?' is-on':''}" data-card-set="${r.min}" data-id="${p.id}" aria-pressed="${i===on}"><span>${unitsText(r.min)}${icon('check')}</span><b>${money(r.priceCents/100)} <small>c/u</small></b></button>`).join('')}</div>`}
function volumeAsk(p){const url=volumeUrl(p);return `<p class="r7-unit"><span>Precio por unidad</span><b>${money(baseCents(p)/100)}</b></p><p class="r7-ask">¿Compras por volumen? ${url?`<a href="${esc(url)}" target="_blank" rel="noopener">Consulta precio mayorista</a>`:'Consulta precio mayorista en tu sucursal.'}</p>`}
function productCard(p){
  const ts=tiersOf(p),base=baseCents(p),liked=state.favorites.includes(p.id),[avail,tone]=availText(p),l=leftOf(p),closed=l===0,q=qtyOf(p),inCart=state.cart[p.id]||0;
  const best=Math.max(0,...ts.map(t=>base>0?Math.round((1-t.priceCents/base)*100):0));
  const tag=ts.length?(p.priceLabel==='emprendedor'?`<span class="r7-card-tag is-emp">${icon('star')}Ideal para emprendedores</span>`:'<span class="r7-card-tag">Precio mayorista</span>'):'';
  const off=best>0?`<span class="r7-card-off">${ts.length>1?`Hasta −${best}%`:`−${best}% desde ${ts[0].min} u.`}</span>`:'';
  return `<article class="r7-card" data-card="${p.id}" data-in-cart="${inCart}">
    <div class="r7-card-media"><button class="r7-card-photo" data-product="${p.id}" aria-label="Ver ${esc(p.name)}">${photo(p.photo,p.name)}</button>${tag}${off}<button class="r7-card-heart" data-favorite="${p.id}" aria-pressed="${liked}" aria-label="${liked?'Quitar de':'Agregar a'} favoritos: ${esc(p.name)}">${icon('heart')}</button></div>
    <div class="r7-card-body">
      <p class="r7-card-meta"><span>${esc(p.cat)}</span><span class="r7-avail is-${tone}">${esc(avail)}</span></p>
      <h3><button data-product="${p.id}">${esc(p.name)}</button></h3>
      ${p.description?`<p class="r7-card-desc">${esc(p.description)}</p>`:''}
      ${ts.length?ladder(p,q):volumeAsk(p)}
      <p class="r7-card-incart">${inCart?`${inCart} en tu cotización`:''}</p>
      <div class="r7-card-buy"><div class="r7-qty"><button data-card-step="-1" data-id="${p.id}" aria-label="Quitar una unidad"${closed||q<=1?' disabled':''}>${icon('minus')}</button><input data-card-qty="${p.id}" type="number" inputmode="numeric" min="1"${l!==null?` max="${Math.max(1,l)}"`:''} value="${closed?0:q}" aria-label="Cantidad de ${esc(p.name)}"${closed?' disabled':''}><button data-card-step="1" data-id="${p.id}" aria-label="Agregar una unidad"${closed||(l!==null&&q>=l)?' disabled':''}>${icon('plus')}</button></div><button class="r7-card-add" data-add="${p.id}"${closed?' disabled':''}>${closed?'Sin disponibilidad':'Agregar'}</button></div>
    </div>
  </article>`;
}
// Cambio de cantidad sin volver a dibujar la tarjeta, para no perder el foco.
function paintQty(p){const q=qtyOf(p),l=leftOf(p);root.querySelectorAll(`[data-card="${p.id}"]`).forEach(c=>{const i=c.querySelector('[data-card-qty]');if(!i||i.disabled)return;i.value=q;const rows=[...c.querySelectorAll('.r7-step')];let on=-1;rows.forEach((r,k)=>{if(q>=Number(r.dataset.cardSet))on=k});rows.forEach((r,k)=>{r.classList.toggle('is-on',k===on);r.setAttribute('aria-pressed',String(k===on))});const [minus,plus]=c.querySelectorAll('[data-card-step]');minus.disabled=q<=1;plus.disabled=l!==null&&q>=l})}
function setCardQty(id,v){const p=products.find(x=>x.id===id);if(!p)return;cardQty[id]=Math.max(1,Math.floor(Number(v))||1);cardQty[id]=qtyOf(p);paintQty(p)}
function rerenderCard(id){const p=products.find(x=>x.id===id);if(!p)return;root.querySelectorAll(`[data-card="${id}"]`).forEach(c=>{const t=document.createElement('template');t.innerHTML=productCard(p).trim();c.replaceWith(t.content.firstElementChild)});icons()}
// La cotización cambió (agregar, quitar o editar cantidades): actualiza las tarjetas afectadas.
function syncCards(){root.querySelectorAll('[data-card]').forEach(c=>{const id=Number(c.dataset.card);if(c.dataset.inCart!==String(state.cart[id]||0))rerenderCard(id)})}
function addFromCard(b){const id=Number(b.dataset.add),p=products.find(x=>x.id===id);if(!p)return;const i=b.closest('[data-card]')?.querySelector('[data-card-qty]');if(i)setCardQty(id,i.value);const q=qtyOf(p),at=[...root.querySelectorAll(`[data-card="${id}"]`)].indexOf(b.closest('[data-card]'));if(add(id,q)===false)return;cardQty[id]=1;rerenderCard(id);const nb=root.querySelectorAll(`[data-card="${id}"]`)[Math.max(0,at)]?.querySelector('.r7-card-add');if(!nb||nb.disabled)return;nb.classList.add('is-added');nb.innerHTML=`${icon('check')} Agregado`;icons();nb.focus({preventScroll:true});setTimeout(()=>{if(nb.isConnected){nb.classList.remove('is-added');nb.textContent='Agregar'}},1400)}
function refreshFavorite(id){const liked=state.favorites.includes(id),p=products.find(x=>x.id===id);root.querySelectorAll(`.r7-card-heart[data-favorite="${id}"]`).forEach(h=>{h.setAttribute('aria-pressed',String(liked));h.setAttribute('aria-label',`${liked?'Quitar de':'Agregar a'} favoritos: ${p?p.name:''}`)});const c=root.querySelector('#r7-fav-count');if(c){c.textContent=state.favorites.length;c.nextElementSibling.textContent=state.favorites.length===1?'guardado':'guardados'}}
function sectionHead(id,kicker,title,extra=''){return `<div class="r7-section-head"><div><p class="r7-hero-kicker">${kicker}</p><h2 id="${id}">${title}</h2></div>${extra}</div>`}
function scrollButtons(target,label){return `<div class="r7-row-arrows"><button data-r7-scroll="-1" data-r7-target="${target}" aria-label="${label} anteriores">${icon('chevron-left')}</button><button data-r7-scroll="1" data-r7-target="${target}" aria-label="Siguientes ${label}">${icon('chevron-right')}</button></div>`}
// Fotografías de estudio con fondo de color por categoría (Unsplash, ver ASSETS.md).
const categoryTiles={'Muebles':{img:'tile-hogar',color:'#8cb6d6'},'Hogar y decoración':{img:'tile-decoracion',color:'#1f8a8a'},'Cocina':{img:'tile-cocina',color:'#e0663a'},'Limpieza':{img:'tile-limpieza',color:'#9fe3d6'},'Ropa y boutique':{img:'tile-ropa',color:'#e9b730'},'Niños y juguetería':{img:'tile-bebes',color:'#9cc3d5'},'Belleza y cuidado personal':{img:'tile-belleza',color:'#efc4a8'},'Accesorios':{img:'tile-accesorios',color:'#c8382d'},'Electrónica y tecnología':{img:'tile-electronica',color:'#f2c230'}};
const categoryColors=['#5fae7b','#e9a23b','#b8423a','#7a6fd0','#e27d9b','#3f8fc4'];
function categoriesSection(){
  const seen=new Set(categories);const list=[...categories,...shopItems().map(p=>p.cat).filter(c=>c&&!seen.has(c)&&seen.add(c))];
  const tiles=list.map((c,i)=>{const t=categoryTiles[c];return `<button class="r7-cat" data-filter="${esc(c)}" style="--cat:${t?t.color:categoryColors[i%categoryColors.length]}">${t?`<img src="/images/rpm/${t.img}.webp" alt="" width="720" height="900" loading="lazy" decoding="async">`:''}<span class="r7-cat-name">${esc(c)}${categoryNotes[c]?`<small>${esc(categoryNotes[c])}</small>`:''}</span></button>`}).join('');
  return `<section class="r7-section" aria-labelledby="r7-cats-title">${sectionHead('r7-cats-title','Categorías','Compra por categoría',scrollButtons('r7-cats-row','categorías'))}<div class="r7-row"><div class="r7-row-scroller r7-cats" id="r7-cats-row">${tiles}</div></div></section>`;
}
let homeCat='all';
function homeCats(){const used=new Set(shopItems().map(p=>p.cat));return [...categories,...[...used].filter(c=>c&&!categories.includes(c))]}
function homeGridBody(){
  const cats=homeCats();if(homeCat!=='all'&&!cats.includes(homeCat))homeCat='all';
  const list=shopItems().filter(p=>homeCat==='all'||p.cat===homeCat).sort((a,b)=>(tiersOf(b).length>0)-(tiersOf(a).length>0)).slice(0,8);
  const pills=['all',...cats].map(c=>`<button class="r7-pill${c===homeCat?' is-on':''}" data-home-cat="${esc(c)}" aria-pressed="${c===homeCat}">${c==='all'?'Todos':esc(c)}</button>`).join('');
  return `<div class="r7-pills" role="group" aria-label="Filtrar por categoría">${pills}</div>${list.length?`<div class="r7-grid">${list.map(productCard).join('')}</div>`:`<div class="r7-list-empty"><p>Pronto tendremos productos de <b>${esc(homeCat)}</b> en esta sucursal.</p><button class="r7-pill" data-home-cat="all">Ver todos los productos</button></div>`}`;
}
function catalogGrid(){
  if(!shopItems().length)return '';
  return `<section class="r7-section r7-list" aria-labelledby="r7-grid-title">${sectionHead('r7-grid-title','Catálogo mayorista','Compra por unidad o al por mayor',`<button class="r7-link" data-r7-all>Ver todos los productos ${icon('arrow-right')}</button>`)}<div id="r7-list-body">${homeGridBody()}</div></section>`;
}
function ruleText(r){const pct=(r.discountBps/100).toLocaleString('es',{maximumFractionDigits:2})+'%';if(r.type==='units')return [pct,`de descuento al cotizar ${r.threshold} unidades o más.`];if(r.type==='mixed')return [pct,`de descuento al combinar dos o más productos y sumar ${r.threshold} unidades.`];return [pct,`de descuento en cotizaciones desde ${money(r.threshold/100)}.`]}
function discountBanner(){
  if(typeof config==='undefined'||!config?.rules)return '';
  const r=config.rules.filter(x=>x.enabled&&(!x.branchId||x.branchId===activeBranch())).sort((a,b)=>b.discountBps-a.discountBps)[0];if(!r)return '';
  const [pct,text]=ruleText(r);
  return `<section class="r7-deal" aria-labelledby="r7-deal-title"><div class="r7-deal-copy"><p class="r7-hero-kicker">${esc(r.name)}</p><h2 id="r7-deal-title"><span>${pct}</span> ${text}</h2><p>Se aplica automáticamente en tu cotización${r.branchId?' de esta sucursal':''}.</p><button class="r7-hero-primary" data-filter="all">Explorar productos ${icon('arrow-right')}</button></div><div class="r7-deal-mark" aria-hidden="true">${pct}</div></section>`;
}
// Guía de compra: línea que se llena con el scroll y pasos que se activan al alcanzarlos.
const guideSteps=[['search','Explora','Explora los productos que necesitas para tu casa o tu negocio.'],['list-plus','Elige','Elige los artículos y las cantidades que quieres cotizar.'],['receipt-text','Revisa','Revisa el desglose y conoce el total de tu inversión.'],['store','Retira','Comparte tu cotización y coordina el retiro en tienda.']];
function guide(){
  const steps=guideSteps.map(([ic,t,d],i)=>`<li class="r7-guide-step"><span class="r7-guide-dot" aria-hidden="true">${icon(ic)}</span><div><p class="r7-guide-num">Paso ${i+1}</p><h3>${t}</h3><p>${d}</p></div></li>`).join('');
  return `<section class="r7-guide" aria-labelledby="r7-guide-title"><div class="r7-guide-intro"><p class="r7-hero-kicker">Cómo comprar</p><h2 id="r7-guide-title">Guía para tu<br>primera compra</h2><p>Cotiza en cuatro pasos desde tu celular o tu computadora.</p><button class="r7-hero-primary" data-filter="all">Explorar productos ${icon('arrow-right')}</button></div><div class="r7-guide-track"><span class="r7-guide-line" aria-hidden="true"><span></span></span><ol>${steps}</ol></div></section>`;
}
let guideFrame=0;
function guideProgress(){guideFrame=0;const el=root.querySelector('.r7-guide-track');if(!el)return;const mark=innerHeight*.62,r=el.getBoundingClientRect(),last=el.querySelector('.r7-guide-step:last-child'),end=last?last.offsetTop+22:r.height;el.style.setProperty('--end',end+'px');el.style.setProperty('--p',Math.min(1,Math.max(0,(mark-r.top-22)/Math.max(1,end-22))).toFixed(3));el.querySelectorAll('.r7-guide-step').forEach(li=>li.classList.toggle('is-on',li.getBoundingClientRect().top+22<=mark))}
const queueGuide=()=>{if(!guideFrame)guideFrame=requestAnimationFrame(guideProgress)};
addEventListener('scroll',queueGuide,{passive:true});root.addEventListener('scroll',queueGuide,true);addEventListener('resize',queueGuide);
new MutationObserver(queueGuide).observe(root.querySelector('#r5-main'),{childList:true});
function home() {
  return `<div class="r6-home r5-container">
    ${hero()}

    ${bento()}

    ${categoriesSection()}


    ${catalogGrid()}
    ${krediBanner()}
    ${popularSection()}

    ${discountBanner()}

    ${guide()}
    ${branchesSection()}
    ${helpServices()}

  </div>`;
}

function catalog(){let list=products;let title='Todos los productos';if(categories.includes(state.filter)){list=list.filter(p=>p.cat===state.filter);title=state.filter}else if(state.filter==='new'){list=products.slice(5);title='Novedades'}else if(state.filter==='recommended'){list=products.slice(5);title='Recomendados para ti'}else if(state.filter==='offers'){title='Ofertas'}else if(state.filter==='best'){list=products.slice(0,5);title='Más vendidos'}else if(state.filter==='favorites'){list=products.filter(p=>state.favorites.includes(p.id));title='Tus favoritos'}if(state.search){const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();list=list.filter(p=>norm(p.name+' '+p.cat).includes(norm(state.search)));title='Resultados de búsqueda'}return `<div class="r5-catalog r5-container"><div class="r5-catalog-top"><h1>${title}</h1><button data-action="home">Volver al inicio</button></div><p class="r5-catalog-description">${state.search?'“'+esc(state.search)+'” · ':''}${list.length} producto${list.length===1?'':'s'} de muestra · ${branches[state.branch]}</p>${list.length?`<div class="r5-products">${list.map(p=>card(p)).join('')}</div>`:'<p class="r5-empty">Aún no hay productos en esta selección.</p>'}</div>`}
function footer(){const links=(items)=>items.map(([label,value])=>`<button ${value.startsWith('action:')?`data-action="${value.slice(7)}"`:`data-filter="${value}"`}>${label}</button>`).join('');return `<div class="r5-container r5-footer-main"><div class="r5-footer-brand">${logo()}<p>Variedad y buenos precios para cada parte de tu vida.<br>Compra a tu ritmo. Compra RPM.</p><div class="r5-socials"><button data-action="social" aria-label="Facebook">${icon('facebook')}</button><button data-action="social" aria-label="Instagram">${icon('instagram')}</button><button data-action="social" aria-label="X">𝕏</button><button data-action="social" aria-label="Pinterest">p</button><button data-action="social" aria-label="YouTube">${icon('youtube')}</button></div></div><div class="r5-footer-links"><h3>Tienda</h3>${links([['Todas las categorías','all'],['Ofertas','offers'],['Novedades','new'],['Más vendidos','best'],['Liquidación','offers']])}</div><div class="r5-footer-links"><h3>Servicio al cliente</h3>${links([['Centro de ayuda','action:help'],['Mi cotización','action:quote'],['Cambios y devoluciones','action:help'],['Cómo comprar','action:help'],['Contáctanos','action:help']])}</div><div class="r5-footer-links"><h3>Sobre RPM</h3>${links([['Quiénes somos','action:about'],['Sucursales','action:branches'],['Mayoristas','action:help'],['Métodos de pago','action:help'],['Trabaja con nosotros','action:about']])}</div><div class="r5-download"><h3>Descarga nuestra app</h3><p>Compra desde tu dispositivo móvil</p><button data-action="download" aria-label="Descargar desde Google Play">${photo('google','Google Play')}</button><button data-action="download" aria-label="Descargar desde App Store">${photo('apple','App Store')}</button></div></div><div class="r5-container r5-footer-bottom"><span>© 2026 RPM Rebajas por Minuto. Todos los derechos reservados.</span><div><button data-action="privacy">Privacidad</button><span>|</span><button data-action="privacy">Términos de uso</button><span>|</span><button data-action="privacy">Cookies</button></div></div>`}
function setSearchOpen(open){root.querySelector('#r5-search-panel').hidden=!open;root.querySelector('[data-action="toggle-search"]').setAttribute('aria-expanded',String(open));if(open)root.querySelector('#r5-search-input').focus()}
function updateHeader(){const homeLink=root.querySelector('.r5-nav-home');if(state.view==='home')homeLink.setAttribute('aria-current','page');else homeLink.removeAttribute('aria-current');root.querySelector('#r5-cart-count').textContent=Object.values(state.cart).reduce((a,b)=>a+b,0);root.querySelector('#r5-branch-trigger').textContent=branches[state.branch];root.querySelectorAll('#r5-branch-panel [data-branch]').forEach(b=>{if(Number(b.dataset.branch)===state.branch)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});syncCards()}
function renderMain(){root.querySelector('#r5-main').innerHTML=state.view==='home'?home():catalog();updateHeader();icons()}
function closeBranch(){root.querySelector('#r5-branch-panel').hidden=true;root.querySelector('#r5-branch-trigger').setAttribute('aria-expanded','false')}
let dialogFocus=null;
let dialogPageOverflow=null;
function closeDialog(){const host=root.querySelector('#r5-dialog-host'),layer=host.querySelector('dialog');if(layer?.open)layer.close();host.replaceChildren();if(dialogPageOverflow!==null){document.documentElement.style.overflow=dialogPageOverflow;dialogPageOverflow=null;}if(dialogFocus?.isConnected)dialogFocus.focus({preventScroll:true});dialogFocus=null;}
function dialog(title,body,subtitle='',narrow=false,options={}){
const host=root.querySelector('#r5-dialog-host'),existing=host.querySelector('dialog[open]');
if(options.drawer&&!options.product&&existing?.classList.contains('rpm-drawer-layer')&&!existing.classList.contains('rpm-product-layer')){
const content=existing.querySelector('.rpm-modal-content'),scroll=content.scrollTop,active=document.activeElement;
const focusKey=active?.hasAttribute('data-quote-qty')?`[data-quote-qty="${active.dataset.quoteQty}"]`:active?.hasAttribute('data-quantity-step')?`[data-quantity-step="${active.dataset.quantityStep}"][data-item="${active.dataset.item}"]`:active?.hasAttribute('data-rpm-branch')?'[data-rpm-branch]':null;
content.innerHTML=body;content.scrollTop=scroll;existing.querySelector('.rpm-drawer-footer')?.remove();
if(options.footer)existing.querySelector('.r5-dialog').insertAdjacentHTML('beforeend',`<footer class="rpm-drawer-footer">${options.footer}</footer>`);
existing.querySelector('header p').textContent=subtitle;existing.removeAttribute('aria-busy');icons();
if(focusKey)(existing.querySelector(focusKey)||existing.querySelector('.r5-close')).focus({preventScroll:true});else if(active&&!active.isConnected)existing.querySelector('.r5-close').focus({preventScroll:true});return;
}
if(!existing)dialogFocus=document.activeElement;
if(existing?.open)existing.close();closeBranch();
host.innerHTML=`<dialog class="r5-dialog-shade ${options.drawer?'rpm-drawer-layer':''} ${options.product?'rpm-product-layer':''}" aria-labelledby="r5-dialog-title"><section class="r5-dialog ${narrow?'narrow':''} ${options.drawer?'rpm-quote-drawer':''} ${options.product?'rpm-product-drawer':''}" tabindex="-1" aria-labelledby="r5-dialog-title"><header><div>${options.drawer?`<span class="rpm-drawer-eyebrow">${options.product?esc(options.category):'TU PRÓXIMA COMPRA'}</span>`:''}<h2 id="r5-dialog-title">${title}</h2>${subtitle||options.drawer?`<p>${subtitle}</p>`:''}</div><button class="r5-close" data-action="close" aria-label="Cerrar">${icon('x')}</button></header><div class="rpm-modal-content">${body}</div>${options.footer?`<footer class="rpm-drawer-footer">${options.footer}</footer>`:''}</section></dialog>`;
const layer=host.querySelector('dialog');layer.addEventListener('cancel',e=>{e.preventDefault();closeDialog()});
if(dialogPageOverflow===null){dialogPageOverflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';}
icons();layer.showModal();host.querySelector('.r5-dialog').focus({preventScroll:true});
}

function account(){dialog('Inicia sesión',`<label for="r5-login-email">Correo electrónico</label><input id="r5-login-email" type="email" autocomplete="off" placeholder="tu@correo.com"><label for="r5-login-password">Contraseña</label><input id="r5-login-password" type="password" autocomplete="off" placeholder="Tu contraseña"><button class="r5-primary r5-login-button" data-action="login-demo">Iniciar sesión ${icon('arrow-right')}</button><p id="r5-login-status" class="r5-dialog-status" role="status" hidden>Vista previa de diseño. El acceso a cuentas aún no está conectado.</p>`,'Bienvenido a tu cuenta RPM.',true)}
function quote(){const list=cartProducts();dialog('Mi cotización',list.length?`${list.map(p=>`<article class="r5-quote-line">${photo(p.photo,p.name)}<div><h3>${p.name}</h3><p>${money(p.price)} por unidad</p><div class="r5-quantity"><button data-quantity-step="-1" data-item="${p.id}" aria-label="Reducir cantidad de ${esc(p.name)}">−</button><span>${state.cart[p.id]}</span><button data-quantity-step="1" data-item="${p.id}" aria-label="Aumentar cantidad de ${esc(p.name)}">+</button></div></div><strong>${money(p.price*state.cart[p.id])}</strong></article>`).join('')}<div class="r5-quote-total"><span>Total de productos</span><strong>${money(total())}</strong></div><p class="r5-quote-notice">Impuestos y disponibilidad por confirmar con ${branches[state.branch]}.</p><button class="r5-whatsapp" data-action="request">${icon('message-circle')} Enviar por WhatsApp</button>`:'<p class="r5-empty">Agrega productos para preparar tu próxima compra.</p>',branches[state.branch]+' · Retiro en tienda')}
function product(id){state.selected=id;state.qty=1;const p=products.find(p=>p.id===id);dialog(p.name,`${photo(p.photo,p.name,'r5-detail-dialog-photo')}<p class="r5-detail-description">${p.description}</p><div class="r5-detail-price">${money(p.price)} <small>por unidad</small></div><div class="r5-detail-actions"><div class="r5-quantity"><button data-detail-step="-1" aria-label="Reducir cantidad">−</button><input id="r5-detail-qty" type="number" min="1" max="999" value="1" aria-label="Cantidad"><button data-detail-step="1" aria-label="Aumentar cantidad">+</button></div><button class="r5-primary" data-detail-add="${p.id}">Agregar a mi cotización ${icon('shopping-cart')}</button></div>`,p.cat+' · '+branches[state.branch],true)}
function add(id,qty=1){state.cart[id]=Math.min(999,(state.cart[id]||0)+qty);updateHeader();persist();toast('Producto agregado a tu cotización.')}
function filter(value){state.filter=value;state.view='catalog';state.search='';closeDialog();closeBranch();renderMain();persist()}
function help(){dialog('Cómo comprar en RPM','<p class="r5-detail-description"><b>1. Explora.</b> Elige productos de tu sucursal.<br><br><b>2. Cotiza.</b> Agrega artículos y cantidades para conocer tu inversión.<br><br><b>3. Coordina.</b> Envía tu lista por WhatsApp y confirma los detalles antes de retirar.</p>','Al por mayor y al detal.')}
root.addEventListener('click',e=>{
const b=e.target.closest('button');if(!b)return;
root.querySelectorAll('.r5-primary-nav details[open]').forEach(d=>d.open=false);
if(b.dataset.r7Scroll){const el=root.querySelector('#'+b.dataset.r7Target);if(el)el.scrollBy({left:Number(b.dataset.r7Scroll)*el.clientWidth*.85,behavior:'smooth'});return}
if(b.dataset.r6Tab){state.featuredTab=b.dataset.r6Tab;state.featuredPage=0;renderMain();root.querySelector('#r6-tab-'+state.featuredTab).focus();persist();return}
if(b.dataset.r6Slide){state.featuredPage=(state.featuredPage+Number(b.dataset.r6Slide)+3)%3;renderMain();persist();return}
if(b.dataset.r6Page!==undefined){state.featuredPage=Number(b.dataset.r6Page);renderMain();persist();return}

if(b.id==='r5-branch-trigger'){const p=root.querySelector('#r5-branch-panel');p.hidden=!p.hidden;b.setAttribute('aria-expanded',String(!p.hidden));return}
if(b.dataset.branch!==undefined){state.branch=Number(b.dataset.branch);closeBranch();renderMain();persist();return}
if(b.dataset.favorite){const id=Number(b.dataset.favorite);state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];if(b.classList.contains('r7-card-heart')){refreshFavorite(id);persist();return}renderMain();persist();return}
if(b.dataset.cardStep){const id=Number(b.dataset.id),i=b.closest('[data-card]')?.querySelector('[data-card-qty]');setCardQty(id,Number(i?.value||cardQty[id]||1)+Number(b.dataset.cardStep));return}
if(b.dataset.cardSet){setCardQty(Number(b.dataset.id),Number(b.dataset.cardSet));return}
if(b.dataset.add){addFromCard(b);return}
if(b.dataset.product){product(Number(b.dataset.product));return}
if(b.dataset.detailStep){state.qty=Math.max(1,Math.min(999,state.qty+Number(b.dataset.detailStep)));root.querySelector('#r5-detail-qty').value=state.qty;return}
if(b.dataset.detailAdd){add(Number(b.dataset.detailAdd),state.qty);closeDialog();return}
if(b.dataset.quantityStep){const id=Number(b.dataset.item);const next=state.cart[id]+Number(b.dataset.quantityStep);if(next<=0)delete state.cart[id];else state.cart[id]=Math.min(999,next);updateHeader();persist();quote();return}
if(b.dataset.homeCat){homeCat=b.dataset.homeCat;const body=root.querySelector('#r7-list-body');if(body){body.innerHTML=homeGridBody();icons();body.querySelector('.r7-pill.is-on')?.focus({preventScroll:true})}return}
if(b.hasAttribute('data-r7-all')){filter(homeCat);return}
if(b.dataset.filter){filter(b.dataset.filter);return}
const action=b.dataset.action;
if(action==='home'){state.view='home';state.search='';closeDialog();closeBranch();root.querySelector('#r5-search-input').value='';renderMain();persist()}
else if(action==='toggle-search')setSearchOpen(root.querySelector('#r5-search-panel').hidden);
else if(action==='account')account();
else if(action==='favorites')filter('favorites');
else if(action==='quote')quote();
else if(action==='close')closeDialog();
else if(action==='help')help();
else if(action==='categories')dialog('Explora por categoría',`<div class="r5-categories" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:20px 12px">${categories.map((c,i)=>`<button class="r5-category" style="font-size:12px;gap:8px" data-filter="${c}">${photo('cat'+i,c)}<span>${c}</span></button>`).join('')}</div>`);
else if(action==='branches'){closeDialog();const p=root.querySelector('#r5-branch-panel');p.hidden=false;root.querySelector('#r5-branch-trigger').setAttribute('aria-expanded','true')}
else if(action==='search'){setSearchOpen(false);state.search=root.querySelector('#r5-search-input').value.trim().slice(0,80);state.filter='all';state.view='catalog';closeDialog();renderMain();persist()}
else if(action==='login-demo')root.querySelector('#r5-login-status').hidden=false;
else if(action==='request'){const text=[`Hola, RPM ${branches[state.branch]}. Me interesa cotizar:`,...cartProducts().map(p=>`${state.cart[p.id]} × ${p.name}: ${money(p.price*state.cart[p.id])}`),'',`Total de productos: ${money(total())}`,'Impuestos y disponibilidad: por confirmar.','Retiro en tienda.'].join('\n');dialog('Solicitud por WhatsApp',`<div class="r5-message">${esc(text)}</div><p class="r5-dialog-status">Vista previa. No se envían mensajes desde esta demostración.</p>`)}
else if(action==='subscribe'){const email=root.querySelector('#r5-newsletter-email');if(!email.value||!email.checkValidity()){email.reportValidity();if(!email.value){email.focus();toast('Escribe tu correo electrónico.')}return}toast('Vista previa: la suscripción se configurará para la tienda.');email.value=''}
else if(action==='about')dialog('Rebajas por Minuto','<p class="r5-detail-description">Artículos para tu hogar, tu día a día y tu negocio. RPM vende al por mayor y al detal y cuenta con sucursales en Av. Obaldía, Calle 4ta y Puerto Armuelles.</p>');
else if(['download','social','privacy'].includes(action))toast('Enlace de muestra para esta propuesta de diseño.');
});
root.querySelector('#r5-search-input').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();root.querySelector('[data-action="search"]').click()}});
root.addEventListener('change',e=>{if(e.target.dataset?.cardQty)setCardQty(Number(e.target.dataset.cardQty),e.target.value)});
root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.cardQty){e.preventDefault();setCardQty(Number(e.target.dataset.cardQty),e.target.value)}});
root.addEventListener('input',e=>{if(e.target.id==='r5-detail-qty'&&e.target.value!=='')state.qty=Math.max(1,Math.min(999,Math.floor(Number(e.target.value)||1)))});
root.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDialog();closeBranch();setSearchOpen(false);root.querySelectorAll('.r5-primary-nav details[open]').forEach(d=>d.open=false)}if(e.key==='Tab'){const dialogEl=root.querySelector('.r5-dialog');if(!dialogEl)return;const controls=[...dialogEl.querySelectorAll('button,input')].filter(x=>!x.disabled);const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
root.addEventListener('click',e=>{if(e.target.classList.contains('r5-dialog-shade'))closeDialog();if(!e.target.closest('#r5-branch-panel')&&!e.target.closest('#r5-branch-trigger')&&!e.target.closest('[data-action="branches"]'))closeBranch()});
root.querySelector('#r5-footer').innerHTML=footer();renderMain();

})();
