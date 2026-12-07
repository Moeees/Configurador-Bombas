import {ficha} from './catalogo.mjs';
export function plan(reglas,d) {
  const config = reglas.sistemas[d.sistema];
  const bomba = d.tipo || config.bomba;
  const ids = [];
  if (bomba==='superficie' && config.pozo) ids.push('captacion');
  ids.push('bomba','adaptador','retencion','tubo','corte');
  if (bomba==='bala') ids.push('cable');
  ids.push('control');
  if (d.uso==='tinaco') ids.push('nivel','destino');
  return {config,bomba,ids};
}
const num = s => s==='' || s==null || !Number.isFinite(Number(s)) || Number(s)<0 ? null : Number(s);
export function calculo(d,pozo) {
  const nivel = num(d.nivel), altura = num(d.altura), perdidas = num(d.perdidas), presion = num(d.presion);
  const estatica = altura===null || nivel===null ? null : altura+nivel;
  const requerida = d.uso==='tinaco' ? 0 : presion;
  return {estatica, adt: [estatica,perdidas,requerida].includes(null) ? null : estatica+perdidas+requerida, caudal:num(d.caudal), profundidad: pozo?num(d.profundidad):null, nivel};
}
const inRx = '(\\d+[- ]\\d+/\\d+|\\d+/\\d+|\\d+(?:\\.\\d+)?)\\s*["″]';
function pulgadas(value) {
  return String(value).replace(/-/g,' ').split(' ').reduce((total,part)=>{
    const [a,b] = part.split('/').map(Number);
    return total + (b ? a/b : a);
  },0);
}
export function diametro(p,id) {
  if (!p) return null;
  const re = new RegExp(inRx,'g');
  if (id==='bomba') {
    for (const s of ficha(p)) {
      const m = s.match(new RegExp('(?:\\bdesc(?:arga)?|\\bdes)\\.?\\s*'+inRx,'i'));
      if (m) return pulgadas(m[1]);
    }
    return null;
  }
  if (id==='adaptador') return null;
  const text = [p.medida,p.nombre].join(' ');
  const sizes = [...new Set([...text.matchAll(re)].map(m=>pulgadas(m[1])))];
  return sizes.length===1 ? sizes[0] : null;
}
export function electricos(p) {
  const text = ficha(p).join(' ');
  const v = [...text.matchAll(/\b(1[012][057]|2[1234][057]|4[46]0)(?:\s*\/\s*(110|127|220|230|240|440|460))?\s*(?:V(?:CA|AC)?\b|VOLTS?\b)/gi)]
    .flatMap(m=>m.slice(1).filter(Boolean));
  const f = [...text.matchAll(/\b([13])\s*(?:F\b|FASES?\b)/gi)].map(m=>m[1]);
  return {voltajes:[...new Set(v)], fases:[...new Set(f)]};
}
export function curvaEn(curva,caudal) {
  if (!curva?.fuente?.startsWith('https://') || !Array.isArray(curva.puntos) || curva.puntos.length<2) return null;
  const p = curva.puntos;
  if (p.some((x,i)=>!Number.isFinite(x.lpm)||!Number.isFinite(x.m)||x.lpm<0||x.m<0||(i && (p[i-1].lpm>=x.lpm || p[i-1].m<x.m)))) return null;
  const i = p.findIndex(x=>x.lpm>=caudal);
  if (i<0 || caudal<p[0].lpm) return null;
  if (i===0) return p[0].m;
  const a=p[i-1], b=p[i];
  return a.m+(b.m-a.m)*(caudal-a.lpm)/(b.lpm-a.lpm);
}
export function validar(reglas,d,pl,seleccion) {
  const avisos = [];
  const warn = (nivel,texto)=>avisos.push({nivel,texto});
  const h = calculo(d,pl.config.pozo);
  const bomba = seleccion.bomba;
  for (const [key,label] of Object.entries({origen:'origen',nivel:'nivel de agua en operación',altura:'altura al destino',distancia:'recorrido',voltaje:'voltaje',fase:'fases',diametro:'diámetro',uso:'uso',caudal:'caudal'}))
    if (!d[key] || (key==='caudal' && !(h.caudal>0))) warn('pendiente','Falta confirmar '+label+'.');
  if (pl.config.pozo && h.profundidad===null) warn('pendiente','Falta la profundidad total del pozo.');
  if (pl.config.pozo && d.origen && !['perforado','hincado'].includes(d.origen)) warn('conflicto','El origen indicado no corresponde a un pozo.');
  if (['perforado','hincado'].includes(d.sistema) && ['perforado','hincado'].includes(d.origen) && d.sistema!==d.origen)
    warn('conflicto','El tipo de pozo seleccionado difiere del origen declarado.');
  if (h.profundidad!==null && h.nivel!==null && h.nivel>=h.profundidad) warn('conflicto','El nivel dinámico debe quedar por encima del fondo del pozo.');
  if (h.adt===null) warn('pendiente','Para estimar la ADT faltan elevación, pérdidas o presión de servicio, según el uso.');
  if (pl.config.pozo && pl.bomba==='superficie') warn('pendiente','Verifica la succión admisible del modelo con el nivel dinámico, pérdidas y condiciones del sitio.');
  if (pl.bomba==='bala') warn('pendiente','Confirma diámetro interior del pozo, espacio para el conjunto, nivel dinámico y caudal sostenible de la fuente.');
  for (const id of pl.ids) {
    const pieza = reglas.piezas[id], p = seleccion[id];
    if (!p) {
      warn('pendiente', (['adaptador','corte','retencion','nivel'].includes(id)?'Definir si aplica o si ya está integrado: ':'Falta seleccionar o conseguir: ')+pieza.nombre+'.');
      continue;
    }
    if (pieza.puertos || id==='bomba') {
      const medida = diametro(p,id);
      if (medida && d.diametro && medida!==Number(d.diametro))
        warn('conflicto',pieza.nombre+' tiene un diámetro indicado diferente al de la línea. Confirma la transición antes de cotizar.');
      warn('pendiente','Verifica '+(medida?'tipo de unión, orientación y presión de trabajo':'diámetro y tipo de unión')+' de '+pieza.nombre.toLowerCase()+'.');
    }
  }
  if (bomba) {
    const {voltajes,fases} = electricos(bomba);
    if (d.voltaje && voltajes.length && !voltajes.includes(d.voltaje)) warn('conflicto','El voltaje indicado en el catálogo para la bomba difiere del suministro. Confirma placa y tolerancias.');
    if (d.fase && fases.length===1 && !fases.includes(d.fase)) warn('conflicto','Las fases de la bomba y el suministro no coinciden.');
    if (!voltajes.length || fases.length!==1) warn('pendiente','La ficha no confirma todos los datos eléctricos. Verifica placa, fases y corriente.');
    const curva=reglas.curvas[bomba.codigo];
    const carga=h.caudal>0 ? curvaEn(curva,h.caudal) : null;
    if (!curva) warn('pendiente','Falta la curva oficial del modelo. El caudal máximo de la ficha no demuestra que la bomba alcance el punto requerido.');
    else if (h.caudal>0 && carga===null) warn('pendiente','El caudal está fuera del tramo documentado de la curva o los datos necesitan revisión.');
    else if (carga!==null && h.adt!==null && carga<h.adt) warn('conflicto','La curva registrada indica una altura inferior a la requerida para ese caudal.');
    else if (carga!==null && h.adt!==null) warn('dato','La curva registrada cubre la altura a ese caudal. Falta revisar el punto real de operación y el rango recomendado.');
  }
  if (seleccion.control || seleccion.nivel || seleccion.cable) warn('pendiente','Confirma corriente, capacidad del control, sección de cable y protección con la ficha del conjunto.');
  return {avisos,h};
}
