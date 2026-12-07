export const CATALOGO = 'https://laotraferreterias-bit.github.io/LaOtraFerreterias/';
export const SUCURSALES = [
  ['Sucursal 1 - Tenosique','529341128504'], ['Sucursal Balancán 1','529341834740'],
  ['Sucursal Balancán 2','529341009747'], ['Sucursal Palenque','529342394429']
];
export const normal = (s='') => String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
export const ficha = p => [p.nombre,p.medida,p.informacion,...Array.from({length:5},(_,i)=>p['complemento'+i])].filter(Boolean);
export async function cargarCatalogo() {
  const response = await fetch(new URL('data/productos.json',CATALOGO), {cache:'no-cache'});
  if (!response.ok) throw Error('El catálogo no está disponible.');
  const rows = await response.json();
  if (!Array.isArray(rows) || !rows.length || !rows.every(p=>p.codigo && typeof p.nombre==='string')) throw Error('Formato de catálogo desconocido.');
  return rows;
}
export function foto(p) {
  if (!p?.imagen) return '';
  const url = new URL(p.imagen,CATALOGO);
  return url.href.startsWith(CATALOGO) ? url.href : '';
}
export function candidatos(rows, reglas, id, tipo) {
  const rx = new RegExp(reglas.piezas[id].filtro || '(?!)','i');
  return rows.filter(p=>{
    const nombre = normal(p.nombre);
    if (id !== 'bomba') return rx.test(nombre);
    if (!/^bomba\b/.test(nombre) || /sin motor|sola|extractora|manual|inflar/.test(nombre)) return false;
    return tipo==='bala'
      ? /^(tipo bala|sumergible tipo bala)$/.test(normal(p.subcategoria))
      : !/sumerg|\bsub\b|piscina/.test(nombre) && normal(p.categoria)==='bombas de agua' && /electrica|periferica|centrifuga|autocebante|superficie/.test(nombre);
  });
}
