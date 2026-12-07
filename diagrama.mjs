const NS='http://www.w3.org/2000/svg';
const icons={
  captacion:'M-11 -8h22v16h-22z M-7 -4v8m5-8v8m5-8v8m5-8v8',
  bomba:'M-12 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0m6 0l6-4v8z M8 -3h7v-7',
  adaptador:'M-14 -6h10l8 3h10v6h-10l-8 3h-10z',
  retencion:'M-12 -8l16 8l-16 8z M5 -8v16',
  tubo:'M-12 6h15a7 7 0 0 0 7-7v-9m-22 10h14a2 2 0 0 0 2-2v-8',
  corte:'M-11 -6l22 12v-12l-22 12z M0 -6v-6m-7 0h14',
  cable:'M-12 -5h11a4 4 0 0 1 0 8h-3a4 4 0 0 0 0 8h16',
  control:'M-10 -13h20v26h-20z M2 -9l-5 9h5l-4 8',
  nivel:'M0 -12v10m-8 0h16v8h-16z',
  destino:'M-12 -7q12-8 24 0v14q-12 8-24 0z M-12 1q12 6 24 0'
};
function shape(parent, tag, attrs={}, value) {
  const e=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
  if(value) e.textContent=value;
  parent.append(e);
  return e;
}
const labels={captacion:'Captación',bomba:'Bomba',adaptador:'Adaptador',retencion:'Retención',tubo:'Tubería',corte:'Cierre',cable:'Cable',control:'Protección',nivel:'Nivel',destino:'Tinaco'};
export function dibujar(root,pl,seleccion,activo,elegir) {
  root.replaceChildren();
  const svg=shape(root,'svg',{viewBox:'0 0 540 308',role:'group','aria-label':'Esquema interactivo del flujo y control de bombeo'});
  shape(svg,'path',{d:'M0 158H540V308H0Z',fill:'#e3ebf2'});
  const sumergida=pl.bomba==='bala';
  shape(svg,'path',{d:pl.config.pozo?'M36 158v124h104V158':'M24 167v104h138V167',fill:'#d4eaf8',stroke:'#7b9db9','stroke-width':2});
  shape(svg,'path',{d:'M36 222h104v60H36z',fill:'#8ed2f2'});
  shape(svg,'text',{x:23,y:299,fill:'#254664','font-size':12},pl.config.pozo?'Pozo · nivel ilustrativo':'Fuente de agua');
  const bomba=[88,sumergida?247:145];
  const puntos={captacion:[88,243],bomba,adaptador:[183,145],retencion:[275,145],tubo:[365,145],corte:[455,145],cable:[44,190],control:[165,55],nivel:[410,55],destino:[494,63]};
  const terminal=pl.ids.includes('destino')?[494,64]:[513,145];
  shape(svg,'path',{d:`M88 249V${bomba[1]}H124V145H${terminal[0]}V${terminal[1]}`,fill:'none',stroke:'#2685b6','stroke-width':6,'stroke-linejoin':'round'});
  shape(svg,'path',{d:`M88 ${bomba[1]}H44V55H165${pl.ids.includes('nivel')?'H410':''}`,fill:'none',stroke:'#aa4a12','stroke-dasharray':'5 5','stroke-width':2});
  if (!pl.ids.includes('destino')) shape(svg,'path',{d:'m503 139 10 6-10 6',fill:'none',stroke:'#175e8b','stroke-width':3});
  for(const id of pl.ids){
    const [x,y]=puntos[id], p=seleccion[id];
    const node=shape(svg,'g',{transform:`translate(${x} ${y})`,class:'svg-node',tabindex:0,role:'button','aria-label':labels[id]+(p?', seleccionado en catálogo':', pendiente'),'aria-pressed':String(id===activo)});
    shape(node,'rect',{x:-31,y:-25,width:62,height:51,rx:9,fill:p?'#0d517c':'white',stroke:id===activo?'#a6410c':'#53738f','stroke-width':id===activo?3:1.5});
    shape(node,'path',{d:icons[id],stroke:p?'white':'#003464',fill:'none','stroke-width':2,'stroke-linejoin':'round',transform:'translate(0 -6)'});
    shape(node,'text',{'text-anchor':'middle',y:18,'font-size':10,'font-weight':700,fill:p?'white':'#163a59'},labels[id]);
    shape(node,'title',{},p?p.nombre:labels[id]+' por definir');
    node.addEventListener('click',()=>elegir(id,true));
    node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();elegir(id,true);}});
  }
}
