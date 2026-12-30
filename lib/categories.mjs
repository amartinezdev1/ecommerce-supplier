import { fail } from './pricing.mjs';
/** "Hogar y decoración" -> "hogar-y-decoracion". */
export const slugify=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const base=(name,photo,title,tile,color,note='')=>({id:'c-'+slugify(name),name,note,title,tile,color,photo,active:true});
/** Categorías iniciales de RPM, en su orden. Fotos: claves de /images/rpm (Unsplash, ver ASSETS.md). */
export const defaultCategories=[
  base('Muebles','cat-hogar','Muebles para cada espacio','tile-hogar','#8cb6d6','Sala, dormitorio y oficina'),
  base('Hogar y decoración','cat-decoracion','Detalles para tu hogar','tile-decoracion','#1f8a8a','Iluminación, plantas y detalles para tu hogar'),
  base('Cocina','cat-cocina','Todo para tu cocina','tile-cocina','#e0663a'),
  base('Limpieza','cat-limpieza','Limpieza del día a día','tile-limpieza','#9fe3d6'),
  base('Ropa y boutique','cat-moda','Ropa para dama','tile-ropa','#e9b730','Dama y ropa interior'),
  base('Niños y juguetería','cat-bebes','Juguetes y esenciales','tile-bebes','#9cc3d5'),
  base('Belleza y cuidado personal','cat-belleza','Tu rutina de cuidado','tile-belleza','#efc4a8'),
  base('Accesorios','cat-accesorios','Detalles que completan','tile-accesorios','#c8382d'),
  base('Electrónica y tecnología','cat-electronica','Tecnología para tu día','tile-electronica','#f2c230'),
];
/** Colores para categorías nuevas o que llegaron con un producto. */
export const categoryColors=['#5fae7b','#e9a23b','#b8423a','#7a6fd0','#e27d9b','#3f8fc4'];
const freeId=(list,name)=>{const id='c-'+(slugify(name)||'nueva');let n=1,next=id;while(list.some(c=>c.id===next))next=`${id}-${++n}`;return next;};
/** Categorías guardadas (o las iniciales) y, al final, las que solo existen porque un producto las usa. */
export function categoriesOf(config,used=[]){
  const list=(config.categories||defaultCategories).map(c=>({...c}));
  for(const name of new Set(used))if(name&&!list.some(c=>c.name===name))list.push({id:freeId(list,name),name,note:'',title:'',tile:'',color:categoryColors[list.length%categoryColors.length],photo:'',active:true});
  return list;
}
/** Categoría de una dirección: por su nombre actual o por uno anterior. */
export const categoryBySlug=(list,slug)=>list.find(c=>slugify(c.name)===slug)||list.find(c=>c.slugs?.includes(slug))||null;

/** Foto propia (/media), de la tienda (/images/rpm) o enlace HTTPS. */
export const validImage=x=>typeof x==='string'&&(/^(?:cat|tile|svc)-[a-z]{1,30}$/.test(x)||/^\/media\/[a-f\d-]+\.(?:jpg|png|webp)$/.test(x)||/^https:\/\/[^\s<>"']{1,2000}$/.test(x));
const text=(value,max,label)=>{const s=String(value??'').trim();if(s.length>max)fail(`${label}: máximo ${max} caracteres.`);return s;};
// Direcciones que ya usa la aplicación.
const reserved=['admin','api','auth','media'];
export function validateCategory(input,list,id){
  const name=text(input?.name,80,'Nombre'),slug=slugify(name);
  if(!slug)fail('Escribe el nombre de la categoría.');
  if(reserved.includes(slug))fail('Ese nombre está reservado. Usa otro.');
  if(list.some(c=>c.id!==id&&slugify(c.name)===slug))fail('Ya existe una categoría con ese nombre.');
  const tile=text(input.tile,2100,'Foto'),photo=text(input.photo,2100,'Foto');
  if([tile,photo].some(x=>x&&!validImage(x)))fail('Fotografía inválida.');
  if(!/^#[\da-f]{6}$/i.test(input.color||''))fail('Elige un color de fondo.');
  if(typeof input.active!=='boolean')fail('Indica si la categoría está activa.');
  return {name,note:text(input.note,120,'Frase'),title:text(input.title,80,'Título'),tile,color:input.color.toLowerCase(),photo,active:input.active};
}
/** Crea o cambia una categoría. Al renombrarla, su dirección anterior sigue llevando a ella. */
export function putCategory(list,id,input){
  const old=id?list.find(c=>c.id===id):null;if(id&&!old)fail('Categoría no encontrada.',404);
  const next=validateCategory(input,list,id),slug=slugify(next.name);
  const past=[...(old?.slugs||[]),...(old?[slugify(old.name)]:[])].filter((s,i,all)=>s!==slug&&all.indexOf(s)===i).slice(-10);
  const saved={id:old?.id||freeId(list,next.name),...next,...(past.length?{slugs:past}:{})};
  // Una dirección pertenece a una sola categoría: la que la usa hoy.
  const others=list.map(c=>{if(c.id===saved.id||!c.slugs?.includes(slug))return c;const {slugs,...rest}=c,left=slugs.filter(s=>s!==slug);return left.length?{...rest,slugs:left}:rest;});
  const result=old?others.map(c=>c.id===saved.id?saved:c):[...others,saved];
  if(result.length>60)fail('Máximo 60 categorías.');
  return {list:result,saved,renamed:old&&old.name!==saved.name?old.name:null};
}
