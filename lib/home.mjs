import { fail } from './pricing.mjs';
import { validImage } from './categories.mjs';
/**
 * Textos y fotos del inicio, la barra superior, las ventanas y el pie. Esta lista define a la vez el valor inicial,
 * el formulario del panel y lo que acepta el servidor. Campo: [clave, etiqueta, valor inicial, tipo].
 * Tipos: text (120 caracteres), area (600, admite saltos de línea), long (6000), url, image, color.
 */
const f=(key,label,value='',type='text')=>({key,label,value,type});
const block=(id,name,hint,fields)=>({id,name,hint,fields});
/** Secciones del inicio, en su orden inicial. Se pueden mover y ocultar. */
export const homeSections=[
  block('hero','Portada','El carrusel muestra las categorías activas que tienen foto grande.',[
    f('kicker','Texto superior','Bienvenido a Rebajas por Minuto'),f('title','Título','Todo lo que buscas.'),f('accent','Segunda línea del título','A tu manera.'),
    f('text','Descripción','Descubre artículos para tu casa y tu negocio. Prepara tu cotización y conoce tu inversión.','area'),
    f('primary','Botón principal (lleva a la tienda)','Explorar productos'),f('secondary','Segundo botón (abre Cómo comprar)','Cómo comprar'),
    f('note','Nota','*Precios y existencias sujetos a confirmación.'),f('proof','Texto junto a los íconos','Te esperamos en Av. Obaldía')]),
  block('benefits','Beneficios','Los ejemplos de precios salen de tus productos.',[
    f('kicker','Texto superior','Por qué comprar en RPM'),f('title','Título','Cotiza, elige y retira en tienda.'),
    f('quoteTitle','Tarjeta 1: título','Cotización clara'),f('quoteText','Tarjeta 1: texto','Conoce tu inversión antes de comprar: precio por unidad, cantidades y total.','area'),f('quoteButton','Tarjeta 1: enlace a la tienda','Explorar productos'),
    f('branchTitle','Tarjeta 2: título','Retiro en tienda'),f('branchText','Tarjeta 2: texto','Retira tu compra en Av. Obaldía.','area'),f('branchPlace','Tarjeta 2: lugar','Av. Obaldía'),
    f('bulkTitle','Tarjeta 3: título','Al mayor y al detal'),f('bulkText','Tarjeta 3: texto','Compra una pieza o por volumen. Algunos productos tienen precio por cantidad.','area'),f('bulkButton','Tarjeta 3: enlace a ofertas','Ver precios por cantidad'),
    f('favsTitle','Tarjeta 4: título','Guarda tus favoritos'),f('favsText','Tarjeta 4: texto','Marca con el corazón lo que te interesa y encuéntralo rápido.','area'),f('favsButton','Tarjeta 4: enlace a favoritos','Ver mis favoritos'),
    f('onlineTitle','Tarjeta 5: título','Cotiza en línea'),f('onlineText','Tarjeta 5: texto','Arma tu cotización desde la web, a cualquier hora: elige productos y cantidades, descárgala en PDF o envía tu solicitud a RPM desde el sistema.','area'),f('onlineButton','Tarjeta 5: enlace a la cotización','Ir a mi cotización')]),
  block('categories','Compra por categoría','Las fotos, los colores y el orden se cambian en Categorías.',[f('kicker','Texto superior','Categorías'),f('title','Título','Compra por categoría')]),
  block('catalog','Catálogo','Muestra los productos activos con filtros.',[f('kicker','Texto superior','Catálogo mayorista'),f('title','Título','Compra por unidad o al por mayor'),f('link','Enlace a la tienda','Ver todos los productos')]),
  block('kredi','KrediYA','El botón abre el WhatsApp de la tienda.',[
    f('title','Título ("YA" sale resaltado)','Estrena YA y paga a cuotas'),f('text','Descripción','Lleva lo que necesitas hoy, solo con tu cédula.','area'),
    f('point1','Ventaja 1','Cuotas cómodas'),f('point2','Ventaja 2','Fácil, rápido y confiable'),f('point3','Ventaja 3','Solo con tu cédula'),
    f('button','Botón','Solicita tu KrediYA'),f('message','Mensaje de WhatsApp que se envía','Hola, quiero información sobre KrediYA para comprar a cuotas.','area')]),
  block('popular','Destacados','',[f('kicker','Texto superior','Selección RPM'),f('title','Título','Destacados de la semana')]),
  block('deal','Descuento general','Aparece solo si hay un descuento activo en Ajustes. El porcentaje y la condición salen de ahí.',[f('text','Texto','Se aplica automáticamente en tu cotización.'),f('button','Botón','Explorar productos')]),
  block('guide','Guía de compra','',[
    f('kicker','Texto superior','Cómo comprar'),f('title','Título','Guía para tu\nprimera compra','area'),f('text','Descripción','Cotiza en cuatro pasos desde tu celular o tu computadora.','area'),f('button','Botón','Explorar productos'),
    f('step1Title','Paso 1: título','Explora'),f('step1Text','Paso 1: texto','Explora los productos que necesitas para tu casa o tu negocio.','area'),
    f('step2Title','Paso 2: título','Elige'),f('step2Text','Paso 2: texto','Elige los artículos y las cantidades que quieres cotizar.','area'),
    f('step3Title','Paso 3: título','Revisa'),f('step3Text','Paso 3: texto','Revisa el desglose y conoce el total de tu inversión.','area'),
    f('step4Title','Paso 4: título','Retira'),f('step4Text','Paso 4: texto','Comparte tu cotización y coordina el retiro en tienda.','area')]),
  block('help','Servicios','',[
    f('kicker','Texto superior','Servicios'),f('title','Título','Servicios para ayudarte a comprar'),
    f('faqTitle','Ayuda: título','Preguntas frecuentes'),f('faqText','Ayuda: texto','Resuelve tus dudas sobre cotizaciones, precios por cantidad y retiro en tienda.','area'),f('faqPhoto','Ayuda: foto','svc-ayuda','image'),f('faqColor','Ayuda: color de fondo','#f3d6de','color'),
    f('krediTitle','KrediYA: título','Paga a cuotas con KrediYA'),f('krediText','KrediYA: texto','Estrena hoy y paga a cuotas, solo con tu cédula.','area'),f('krediPhoto','KrediYA: foto','svc-kredi','image'),f('krediColor','KrediYA: color de fondo','#cdeadb','color'),
    f('pickupTitle','Retiro: título','Retiro en tienda'),f('pickupText','Retiro: texto','Cotiza en línea y retira tu compra en Av. Obaldía.','area'),f('pickupPhoto','Retiro: foto','svc-retiro','image'),f('pickupColor','Retiro: color de fondo','#f6e3a8','color')]),
];
/** Lo que acompaña al inicio y a toda la tienda. No se mueve de lugar. */
export const siteBlocks=[
  block('top','Barra superior','Un mensaje vacío no se muestra.',[f('one','Mensaje 1','Al por mayor y al detal'),f('two','Mensaje 2','Cotiza y retira en tienda'),f('three','Mensaje 3','Cotiza en línea')]),
  block('howto','Ventana Cómo comprar','Se abre desde la portada, el menú Ayuda y el pie.',[
    f('title','Título','Cómo comprar en RPM'),f('subtitle','Subtítulo','Al por mayor y al detal. Sin pago en línea.'),
    f('step1Title','Paso 1: título','Explora el catálogo.'),f('step1Text','Paso 1: texto','Elige tus productos para cotizar en línea y retirar en Av. Obaldía.','area'),
    f('step2Title','Paso 2: título','Prepara tu selección.'),f('step2Text','Paso 2: texto','Consulta los artículos y agrega las cantidades que necesitas. Las escalas de precios configuradas se aplican automáticamente.','area'),
    f('step3Title','Paso 3: título','Revisa tu inversión.'),f('step3Text','Paso 3: texto','Comprueba el desglose, el ahorro y los impuestos. Puedes descargar un PDF.','area'),
    f('step4Title','Paso 4: título','Coordina tu retiro.'),f('step4Text','Paso 4: texto','Envía la solicitud desde la cotización. El equipo de RPM la recibirá en el sistema para revisar las condiciones y la disponibilidad antes de la compra.','area')]),
  block('about','Ventana Sobre RPM','Se abre desde el menú Ayuda y el pie.',[f('title','Título','Rebajas por Minuto'),f('text','Texto','Artículos para tu hogar, tu día a día y tu negocio. RPM vende al por mayor y al detal y te atiende en Av. Obaldía.','long')]),
  block('footer','Pie de página','Sin enlace o texto, el botón avisa que estará disponible próximamente.',[
    f('text','Frase','Variedad y buenos precios para cada parte de tu vida.\nCompra a tu ritmo. Compra RPM.','area'),
    f('facebook','Facebook','','url'),f('instagram','Instagram','','url'),f('x','X','','url'),f('pinterest','Pinterest','','url'),f('youtube','YouTube','','url'),
    f('appTitle','App: título','Descarga nuestra app'),f('appText','App: texto','Compra desde tu dispositivo móvil'),f('play','App: enlace de Google Play','','url'),f('appstore','App: enlace de App Store','','url'),
    f('copyright','Derechos','© 2026 RPM Rebajas por Minuto. Todos los derechos reservados.'),f('privacy','Privacidad','','long'),f('terms','Términos de uso','','long'),f('cookies','Cookies','','long')]),
];
export const homeBlocks=[...homeSections,...siteBlocks];
const ids=homeSections.map(b=>b.id),limits={text:120,area:600,long:6000,url:500,image:2100,color:7};
/** Contenido completo: lo guardado sobre los valores iniciales. `text[bloque][campo]`. */
export function homeOf(config){
  const h=config?.home||{},order=(h.order||[]).filter(id=>ids.includes(id));
  // Una sección nueva aparece en su lugar aunque el orden se haya guardado antes de que existiera.
  ids.forEach((id,i)=>{if(!order.includes(id))order.splice(i,0,id);});
  return {order,hidden:(h.hidden||[]).filter(id=>ids.includes(id)),featured:h.featured||null,text:Object.fromEntries(homeBlocks.map(b=>[b.id,Object.fromEntries(b.fields.map(x=>[x.key,h.text?.[b.id]?.[x.key]??x.value]))]))};
}
/** Revisa el contenido y conserva solo lo que cambió respecto a los valores iniciales. Devuelve undefined si nada cambió. */
export function cleanHome(h){
  if(!h||typeof h!=='object')return undefined;
  const list=(value,label)=>{if(!Array.isArray(value)||new Set(value).size!==value.length||!value.every(id=>ids.includes(id)))fail(`Revisa ${label} de las secciones.`);return value;};
  const out={},order=list(h.order??ids,'el orden'),hidden=list(h.hidden??[],'la visibilidad');
  if(order.length!==ids.length)fail('Revisa el orden de las secciones.');
  if(order.join()!==ids.join())out.order=order;if(hidden.length)out.hidden=hidden;
  if(h.featured){if(!Array.isArray(h.featured)||h.featured.length>20||new Set(h.featured).size!==h.featured.length||!h.featured.every(n=>Number.isSafeInteger(n)&&n>0))fail('Elige hasta 20 productos destacados.');if(h.featured.length)out.featured=h.featured;}
  const text={};
  for(const b of homeBlocks)for(const x of b.fields){
    const value=h.text?.[b.id]?.[x.key];if(value===undefined||value===null)continue;
    const s=String(value).replace(/\r\n?/g,'\n').trim(),name=`${b.name}, ${x.label}`;
    if(s.length>limits[x.type])fail(`${name}: máximo ${limits[x.type]} caracteres.`);
    if(x.type==='text'&&s.includes('\n'))fail(`${name}: escribe una sola línea.`);
    if(s&&x.type==='url'&&!/^https:\/\/[^\s<>"']+$/.test(s))fail(`${name}: usa un enlace que empiece con https://`);
    if(x.type==='image'&&s&&!validImage(s))fail(`${name}: fotografía inválida.`);
    if(x.type==='color'&&!/^#[\da-f]{6}$/i.test(s))fail(`${name}: color inválido.`);
    if(s!==x.value)(text[b.id]??={})[x.key]=s;
  }
  if(Object.keys(text).length)out.text=text;
  return Object.keys(out).length?out:undefined;
}
