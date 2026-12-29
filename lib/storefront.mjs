/** Única tienda activa. Conserva fuera del escaparate los registros históricos. */
export function storefrontCatalog(c) {
  const branches=c.config.branches||[];
  const branch=branches.find(b=>b.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes('obaldia'));
  if(!branch)throw new Error('Configura la tienda de Av. Obaldía.');
  return {...c,config:{...c.config,branches:[{...branch,name:'Av. Obaldía'}],rules:(c.config.rules||[]).filter(r=>!r.branchId||r.branchId===branch.id)},products:c.products.map(p=>({...p,inventory:{[branch.id]:p.inventory[branch.id]}}))};
}
