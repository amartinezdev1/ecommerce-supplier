import { categoriesOf } from './categories.mjs';
const isObaldia=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes('obaldia');
/** Sucursal activa: la guardada en `storeId`. Las configuraciones anteriores no lo tienen y se reconoce por su identificador o nombre. */
export function activeBranch(config){
  const branches=config.branches||[],branch=branches.find(b=>b.id===config.storeId)||branches.find(b=>isObaldia(b.id))||branches.find(b=>isObaldia(b.name))||branches[0];
  if(!branch)throw new Error('Configura al menos una sucursal.');
  return branch;
}
/** Única tienda activa. Conserva fuera del escaparate los registros históricos. */
export function storefrontCatalog(c) {
  const branch=activeBranch(c.config);
  // Al inhabilitar una categoría se ocultan también sus productos.
  const categories=categoriesOf(c.config,c.products.filter(p=>p.active).map(p=>p.cat)),off=new Set(categories.filter(x=>!x.active).map(x=>x.name));
  return {...c,config:{...c.config,categories:categories.filter(x=>x.active),branches:[branch],rules:(c.config.rules||[]).filter(r=>!r.branchId||r.branchId===branch.id)},products:c.products.filter(p=>!off.has(p.cat)).map(p=>({...p,inventory:{[branch.id]:p.inventory[branch.id]}}))};
}
