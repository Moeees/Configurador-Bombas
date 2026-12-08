import {cargarCatalogo,candidatos,ficha,foto,normal,SUCURSALES} from './catalogo.mjs';
import {plan,validar,diametro,electricos,calculo,curvaEn} from './motor.mjs';
import {dibujar} from './diagrama.mjs';
import {partida,mensaje,enlace} from './cotizacion.mjs';

const $=selector=>document.querySelector(selector);
function el(tag,text,attrs={}) {
  const node=document.createElement(tag);
  if(text!==null) node.textContent=text;
  for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  return node;
}
const fields=[
  ['origen','Origen del agua',[['perforado','Pozo perforado'],['hincado','Pozo hincado'],['cisterna','Cisterna o depósito'],['red','Red de agua']]],
  ['tipo','Tipo de bomba',[['bala','Sumergible tipo bala'],['superficie','De superficie']], 'Sin definir · usar esquema preliminar'],
  ['profundidad','Profundidad total del pozo (m)'],
  ['nivel','Nivel dinámico bajo la bomba o el brocal (m)',null,'Mídelo mientras bombea. Si la fuente está al mismo nivel, escribe 0.'],
  ['altura','Elevación desde la bomba o el brocal hasta el destino (m)'],
  ['distancia','Recorrido horizontal (m)'],
  ['uso','Uso principal',[['tinaco','Llenar tinaco abierto'],['vivienda','Abastecer vivienda a presión'],['riego','Riego'],['trasvase','Trasvase']]],
  ['diametro','Diámetro nominal',[['0.75','¾″'],['1','1″'],['1.25','1¼″'],['1.5','1½″'],['2','2″'],['3','3″'],['4','4″']]],
  ['alimentacion','¿Cómo alimentarás la bomba?',[['red','Red eléctrica'],['propio','Ya tengo generador'],['cotizar','Quiero cotizar un generador']]],
  ['empalme','¿Quieres que preparemos el cable de la bomba?',[['si','Sí, cotizar servicio de empalme'],['no','Sin servicio de empalme']],'Decidir después'],
  ['metrosCable','Longitud de cable solicitada (m)',null,'Puedes dejarla pendiente para que la revise la sucursal.'],
  ['thw','Cable THW Argos para cotizar',[],'Sin cable THW Argos'],
  ['unidadThw','Presentación del cable THW',[['METRO','Por metro'],['ROLLO','Por rollo']],'Selecciona una presentación'],
  ['cantidadThw','Cantidad de cable THW',null,'Escribe metros o rollos según la presentación elegida.'],
  ['voltaje','Alimentación disponible',['110','115','120','127','220','230','240','440','460'].map(v=>[v,v+' V'])],
  ['fase','Fases',[['1','Monofásica'],['3','Trifásica']]],
  ['caudal','Caudal requerido (L/min)'],
  ['perdidas','Pérdidas calculadas (m de agua)',null,'Incluye tubería y accesorios. Déjalo vacío si aún no tienes el cálculo.'],
  ['presion','Presión requerida en el destino (m de agua)',null,'Para tinaco abierto el configurador toma 0 m.']
];
const data={sistema:'bala'};
let reglas, catalogo=[], activo='sistema', modo='cliente', seleccion = {}, cantidades={};
const form=$('#form');
for (const [id,label,opts,hint] of fields) {
  const field=el('label',label,{id:'fila-'+id});
  const input = opts ? el('select',null,{name:id}) : el('input',null,{name:id,type:'number',min:'0',step:'any',placeholder:'No lo sé',inputmode:'decimal'});
  if(opts) {
    input.append(new Option(hint||'No lo sé',''));
    for(const [v,t] of opts) input.append(new Option(t,v));
  }
  field.append(input);
  if(hint && !opts) field.append(el('small',hint));
  $( ['tipo','caudal','perdidas','presion'].includes(id) ? '#advanced-questions' : '#questions').append(field);
}
for(const [nombre,numero] of SUCURSALES) $('#sucursal').append(new Option(nombre,numero));

function imagen(p,attrs={}) {
  const url=foto(p);
  if(!url) return null;
  const img=el('img',null,{src:url,alt:p.imagenReferencia?'Imagen de referencia de '+p.nombre:p.nombre,loading:'lazy',...attrs});
  img.addEventListener('error',()=>img.hidden=true,{once:true});
  return img;
}
function cambiar(id) {
  activo=id;
  render();
  const heading = id==='sistema' ? '#datos' : id==='resumen' ? '#resumen' : '#component-title';
  $(heading)?.focus();
}
const pasos = pl => ['sistema','bomba',...pl.ids.filter(id=>id!=='bomba'),'resumen'];
function current(){return plan(reglas,data);}
function evaluarOpcion(p,id,pl) {
  const medida=diametro(p,id);
  const {voltajes,fases}=id==='bomba'?electricos(p):{voltajes:[],fases:[]};
  const coincidencias=[], diferencias=[];
  function comparar(solicitado, disponibles, etiqueta) {
    if (!solicitado || !disponibles.length) return;
    (disponibles.includes(solicitado)?coincidencias:diferencias).push(etiqueta);
  }
  comparar(data.voltaje,voltajes,'voltaje');
  comparar(data.fase,fases.length===1?fases:[],'fases');
  comparar(data.diametro,medida?[String(medida)]:[],'diámetro');
  if(id==='bomba'){
    const {caudal,adt}=calculo(data,pl.config.pozo);
    const altura=caudal>0 ? curvaEn(reglas.curvas[p.codigo],caudal) : null;
    if(altura!==null && adt!==null) (altura>=adt?coincidencias:diferencias).push('caudal y altura');
  }
  return {p,coincidencias,diferencias};
}
function opciones(id,pl) {
  return candidatos(catalogo,reglas,id,pl.bomba)
    .map(p=>evaluarOpcion(p,id,pl))
    .sort((a,b)=>a.diferencias.length-b.diferencias.length||b.coincidencias.length-a.coincidencias.length);
}
const explicacion={
  captacion:'El colador detiene residuos grandes antes de que entren a la tubería. Si la pieza incluye válvula de pie, también ayuda a retener el agua en la succión.',
  bomba:'Impulsa el agua desde su origen hasta donde la necesitas. Se elige según cuánta agua debe mover y a qué altura, además de la alimentación disponible.',
  adaptador:'Conecta la salida de la bomba con la tubería cuando tienen medidas o tipos de unión distintos.',
  retencion:'Deja pasar el agua en un solo sentido para evitar que regrese cuando la bomba se apaga.',
  tubo:'Lleva el agua de la bomba al destino. Su diámetro y longitud influyen en la pérdida de presión.',
  corte:'Permite cerrar el paso del agua para aislar una parte de la instalación cuando necesita servicio.',
  cable:'Lleva electricidad al motor. Si queda bajo el agua, debe estar especificado para inmersión.',
  control:'Gobierna el arranque o paro y, según el equipo elegido, ayuda a proteger el motor.',
  nivel:'Detecta el nivel del agua en el tinaco y avisa al control cuándo pedir o detener el llenado.',
  destino:'Guarda el agua para usarla después.'
};
function inspector(pl) {
  const root=$('#inspector'), id=activo, p=seleccion[id], pieza=reglas.piezas[id], lista=opciones(id,pl);
  const info=el('div',null), edit=el('div',null);
  info.append(el('h2',pieza.nombre,{id:'component-title',tabindex:'-1'}),el('p',explicacion[id]),el('p',pieza.lugar,{class:'hint'}));
  if(modo==='formacion') {
    info.append(el('p','Revisión de montaje: paso '+(pl.ids.indexOf(id)+1)+' de '+pl.ids.length+' en este esquema. Sigue el manual para el orden de instalación real.'),el('p','Error común: '+pieza.error,{class:'conflicto'}));
    const ejemplo=p || lista.map(x=>x.p).find(foto);
    const img=imagen(ejemplo);
    if(img) {
      const figure=el('figure',null,{class:'item'});
      figure.append(img,el('figcaption','Ejemplo de catálogo · '+ejemplo.nombre+' · código '+ejemplo.codigo));
      info.append(figure);
    } else info.append(el('p','Imagen de catálogo pendiente.',{class:'hint'}));
  }
  if(id==='bomba'){
    const count=lista.filter(x=>!x.diferencias.length&&x.coincidencias.length).length;
    info.append(el('p',count
      ? count+' opciones coinciden con al menos un dato de tu instalación. Revisa qué coincide en cada tarjeta.'
      : 'Mostramos opciones por tipo de sistema. Aún no hay coincidencias comprobables con los datos que ingresaste.',
      {class:'hint'}));
    info.append(el('p','Sugerencias preliminares. Todavía hay que verificar el caudal, la altura y la ficha del modelo.',{class:'hint'}));
  }
  const cards=el('div',null,{class:'choices',id:'product-list'});
  const choose=row=>{
    seleccion[id]=row;
    cantidades[id]=row?.unidad?.match(/^(?:PZ|PZA|PIEZA|JGO|JUEGO)$/i)?1:'';
    if(row && modo==='cliente') cambiar(pasos(pl)[pasos(pl).indexOf(id)+1]);
    else cambiar(id);
  };
  const search=el('input',null,{type:'search',placeholder:'Buscar por nombre, medida o código','aria-label':'Buscar productos'});
  const filter=el('label','Busca en el catálogo');
  filter.append(search);
  let limit=12;
  const draw=()=>{
    const query=normal(search.value.trim());
    const matches=lista.filter(({p})=>normal([p.nombre,p.medida,p.codigo].join(' ')).includes(query));
    cards.replaceChildren(...matches.slice(0,limit).map(({p:row,coincidencias,diferencias})=>{
      const selected=row.codigo===p?.codigo;
      const card=el('button',null,{class:'choice','aria-pressed':String(selected)});
      const img=imagen(row);
      if(img) card.append(img);
      card.append(el('strong',row.nombre),el('small',[row.medida,'Código '+row.codigo].filter(Boolean).join(' · ')),
        el('span',selected?'Seleccionado':'Elegir',{class:'choice-action'}));
      if(coincidencias.length) card.append(el('small','Coincide en '+coincidencias.join(', ')));
      if(diferencias.length) card.append(el('small','Por resolver: '+diferencias.join(', '),{class:'conflicto'}));
      else if(id==='bomba'&&!coincidencias.length) card.append(el('small','Datos por confirmar'));
      card.addEventListener('click',()=>choose(row));
      return card;
    }));
    more.hidden=matches.length<=limit;
    empty.hidden=matches.length>0;
  };
  const more=el('button','Ver más productos',{class:'secondary'});
  const empty=el('p',lista.length?'No hay coincidencias.':'Esta pieza queda pendiente si no aparece en el catálogo.',{class:'hint'});
  more.addEventListener('click',()=>{limit+=12;draw();cards.children[Math.max(0,limit-12)]?.focus();});
  search.addEventListener('input',()=>{limit=12;draw();});
  if(lista.length) edit.append(filter);
  edit.append(cards,empty,more);
  draw();
  if(p) {
    const item=el('div',null,{class:'item'});
    const img=imagen(p);
    if(img) item.append(img);
    item.append(el('strong',p.nombre),el('p',['Código '+p.codigo,p.medida,p.imagenReferencia?'Imagen de referencia':null].filter(Boolean).join(' · ')));
    const details=ficha(p).slice(p.medida?2:1);
    if(details.length) {
      const ul=el('ul',null);
      for(const detail of details) ul.append(el('li',detail));
      item.append(ul);
    }
    const qty=el('label','Cantidad'+(p.unidad?' ('+p.unidad+')':''));
    const input=el('input',null,{id:'cantidad',type:'number',min:'0.001',step:'any',placeholder:'Por confirmar'});
    input.value=cantidades[id]??'';
    input.addEventListener('input',()=>{
      cantidades[id]=input.valueAsNumber>0?input.valueAsNumber:'';
      resumen(pl);
    });
    qty.append(input);
    const remove=el('button','Quitar selección',{class:'secondary'});
    remove.addEventListener('click',()=>choose(undefined));
    info.append(item,qty,remove);
  }
  root.replaceChildren(el('div',null,{class:'inspector'}));
  root.firstChild.append(info,edit);
}
const ejemploEmpalme=[
  ['Bomba y conexiones de agua',[['8572','Bomba sumergible'],['1585','Conector de bronce'],['1475','Cinta de teflón'],['1005','Abrazadera'],['1590','Conector galvanizado'],['2877','Tee'],['2263','Niple'],['3486','Válvula de esfera'],['2616','Poliducto'],['1080','Cuerda de nylon']]],
  ['Materiales usados en el empalme',[['5449','Kit de empalme'],['4274','Cinta vulcanizada'],['7306','Cinta aislante'],['1695','Cable de uso rudo 2 × 10']]],
  ['Alimentación y protección del ejemplo',[['1404','Centro de carga'],['7487','Pastilla térmica'],['1483','Clavija'],['3852','Generador que el cliente solicitó']]]
];
const calibresThw = new Map();
function cargarThw() {
  for(const p of catalogo) {
    if(!/^cable\b/i.test(p.nombre)||!/\bargos\b/i.test(p.nombre)||!/\bthw\b/i.test(p.nombre)||/\biusa\b/i.test(p.nombre)) continue;
    const calibre=p.medida?.match(/#(\d+)/)?.[1];
    if(!calibre||!['METRO','ROLLO'].includes(p.unidad)) continue;
    if(!calibresThw.has(calibre)) calibresThw.set(calibre,{});
    calibresThw.get(calibre)[p.unidad]=p;
  }
  for(const calibre of [...calibresThw.keys()].sort((a,b)=>Number(a)-Number(b))) {
    form.elements.thw.append(new Option('THW Argos #'+calibre,calibre));
  }
}
function extraCotizacion(pl) {
  const empalme=pl.bomba==='bala'&&data.empalme==='si';
  const metros=Number(data.metrosCable)>0&&Number.isFinite(Number(data.metrosCable))?data.metrosCable:null;
  const extras=[];
  if(empalme) extras.push('Servicio de empalme solicitado para dejar preparado el cable de la bomba (mano de obra y materiales por confirmar). Longitud de cable: '+(metros?metros+' m':'por confirmar')+'.');
  const alimentacion={red:'Alimentación por red eléctrica.',propio:'El cliente ya tiene generador. Equipo por revisar.',cotizar:'Cotizar generador como partida opcional. Modelo por confirmar según la bomba.'};
  if(alimentacion[data.alimentacion]) extras.push(alimentacion[data.alimentacion]);
  return {extras,solicitud:empalme||data.alimentacion==='cotizar'};
}
function resumen(pl) {
  const {extras,solicitud}=extraCotizacion(pl);
  const variantes=calibresThw.get(data.thw);
  const cable=variantes?.[data.unidadThw];
  const cantidad=Number(data.cantidadThw);
  const cantidadValida=Number.isFinite(cantidad)&&cantidad>0&&(data.unidadThw!=='ROLLO'||Number.isInteger(cantidad));
  if(variantes) {
    extras.push('Cable THW Argos #'+data.thw+' · '+(data.unidadThw||'presentación por confirmar')+
      ' · Cantidad: '+(cantidadValida?cantidad:'por confirmar')+
      (cable?' · Código '+cable.codigo: ' · Código de presentación por confirmar en sucursal')+'.');
  }
  $('#extras').replaceChildren(...extras.map(texto=>el('p',texto)));
  const {avisos,h}=validar(reglas,data,pl,seleccion);
  for(const id of pl.ids) if(seleccion[id]&&!cantidades[id]) avisos.push({nivel:'pendiente',texto:'Falta cantidad de '+reglas.piezas[id].nombre.toLowerCase()+'.'});
  const m=$('#metrics');
  const label=fields.find(([id])=>id==='origen')[2].find(([v])=>v===data.origen)?.[1];
  const summary=[pl.config.nombre,pl.bomba==='bala'?'Sumergible tipo bala':'Bomba de superficie',label?'Origen: '+label:null,
    h.caudal>0?'Caudal: '+h.caudal+' L/min':'Caudal por confirmar',
    h.adt===null?'ADT pendiente':'ADT preliminar: '+Math.round(h.adt*10)/10+' m',
    h.estatica!==null?'Elevación estática: '+h.estatica+' m':null,
    data.distancia?'Recorrido: '+data.distancia+' m':null,data.profundidad?'Profundidad: '+data.profundidad+' m':null,
    data.voltaje?'Suministro: '+data.voltaje+' V'+(data.fase?' · '+data.fase+' fase(s)':''):null].filter(Boolean);
  m.replaceChildren(...summary.map(t=>el('span',t)));
  m.className='metrics';
  const ul=el('ul',null,{class:'materials'});
  const items=[];
  for(const id of pl.ids) {
    const p=seleccion[id], li=el('li',null), desc=el('div',null);
    const img=imagen(p);
    if(img) li.append(img);
    desc.append(el('strong',reglas.piezas[id].nombre));
    if(p) {
      desc.append(el('small',p.nombre),el('small', ['Código '+p.codigo,p.medida,p.imagenReferencia?'Imagen de referencia':null].filter(Boolean).join(' · ')),
        el('small',cantidades[id]?'Cantidad: '+cantidades[id]+' '+(p.unidad||''):'Cantidad por confirmar'));
      items.push(partida(p,cantidades[id]||'Por confirmar'));
    } else desc.append(el('small','Producto pendiente'));
    li.append(desc);
    ul.append(li);
  }
  $('#materials').replaceChildren(ul);
  const ordered=[...avisos.filter(x=>x.nivel==='conflicto'),...avisos.filter(x=>x.nivel!=='conflicto')];
  $('#issueCount').textContent='('+ordered.length+')';
  $('#issues').replaceChildren(...ordered.map(a=>el('li',a.texto,{class:a.nivel})));
  const dest=$('#sucursal'), whatsapp=$('#whatsapp');
  if(items.length||solicitud||variantes){
    const textos=ordered.map(x=>x.texto);
    whatsapp.href=enlace(dest.value,mensaje(dest.selectedOptions[0].textContent,pl.config.nombre,[...summary.slice(1),...extras].join(' · '),items,textos));
    whatsapp.removeAttribute('aria-disabled');
  } else {
    whatsapp.removeAttribute('href');
    whatsapp.setAttribute('aria-disabled','true');
  }
}
function render() {
  const pl=current();
  const steps=pasos(pl);
  if(!steps.includes(activo)) activo='bomba';
  const training=modo==='formacion';
  const system=activo==='sistema', review=activo==='resumen';
  $('#fila-unidadThw').hidden=!data.thw;
  $('#fila-cantidadThw').hidden=!data.thw||!data.unidadThw;
  form.elements.cantidadThw.step=data.unidadThw==='ROLLO'?'1':'any';
  $('#fila-empalme').hidden=pl.bomba!=='bala';
  $('#fila-metrosCable').hidden=pl.bomba!=='bala'||data.empalme!=='si';
  $('#fila-profundidad').hidden=!pl.config.pozo;
  $('#fila-presion').hidden=data.uso==='tinaco';
  $('.inputs').hidden=!system&&!training;
  $('.visual').hidden=system||review;
  $('.summary').hidden=!review;
  $('.step-actions').hidden=training;
  $('#technical').hidden=training;
  $('#diagram-panel').open=training||$('#diagram-panel').open;
  $('#previous').disabled=system;
  $('#next').textContent=system?'Ver sugerencias de bombas':review?'Volver a editar':seleccion[activo]?'Continuar':'Dejar pendiente';
  $('#progress-count').textContent=pl.ids.filter(id=>seleccion[id]).length+' de '+pl.ids.length+' piezas elegidas';
  $('#components').replaceChildren(...steps.map((id,i)=>{
    const label=id==='sistema'?'Sistema':id==='resumen'?'Resumen':reglas.piezas[id].nombre;
    const b=el('button',null,{type:'button',...(id===activo?{'aria-current':'step'}:{})});
    b.append(el('span',seleccion[id]?'✓':String(i+1),{class:'step-number','aria-hidden':'true'}),el('span',label));
    b.addEventListener('click',()=>cambiar(id));
    return b;
  }));
  for (const card of $('#systems').children) card.setAttribute('aria-pressed',String(card.dataset.system===data.sistema));
  if(!system&&!review){
    dibujar($('#diagram'),pl,seleccion,activo,cambiar);
    inspector(pl);
  }
  resumen(pl);
}

function prepararCapacitacion() {
  const root=$('#training'), quiz=el('form',null);
  root.append(el('h3','Práctica de montaje'),el('p','Elige un sistema y consulta las piezas del diagrama en orden. Revisa las condiciones de conexión antes de sustituir un componente.'));
  reglas.evaluacion.forEach((q,i)=>{
    const row=el('fieldset',null);
    row.append(el('legend',q.pregunta));
    q.opciones.forEach((op,j)=>{
      const label=el('label',null);
      label.append(el('input',null,{type:'radio',name:'q'+i,value:j,required:''}),document.createTextNode(op));
      row.append(label);
    });
    quiz.append(row);
  });
  const feedback=el('div',null,{role:'status','aria-live':'polite'});
  quiz.append(el('button','Revisar respuestas',{class:'secondary',type:'submit'}),feedback);
  quiz.addEventListener('submit',event=>{
    event.preventDefault();
    const answers=new FormData(quiz);
    const result=reglas.evaluacion.map((q,i)=>({ok:Number(answers.get('q'+i))===q.correcta,exp:q.explicacion}));
    feedback.replaceChildren(el('p','Aciertos: '+result.filter(x=>x.ok).length+'/'+result.length),
      ...result.map((x,i)=>el('p',(i+1)+'. '+(x.ok?'Correcta. ':'Por revisar. ')+x.exp)));
  });
  root.append(quiz);
}
try {
  const response=await fetch('./reglas.json');
  if(!response.ok) throw Error('No se pudieron cargar las reglas.');
  reglas=await response.json();
  try {
    catalogo=await cargarCatalogo();
    cargarThw();
    $('#status').textContent='';
    $('#status').hidden=true;
  } catch {
    $('#status').textContent='Catálogo no disponible. Puedes explorar el esquema y la capacitación. Recarga para recuperar los productos.';
  }
  for(const [id,p] of Object.entries(reglas.sistemas)) $('#sistema').append(new Option(p.nombre,id));
  for(const [id,p] of Object.entries(reglas.sistemas)){
    const card=el('button',null,{class:'choice system-choice',type:'button','data-system':id});
    const lines={bala:'Para explorar un conjunto sumergible.',hincado:'Para un pozo de diámetro reducido.',perforado:'Para un pozo con bomba sumergible o de superficie.',vivienda:'Para llenar un depósito o abastecer una vivienda.'};
    card.append(el('strong',p.nombre),el('small',lines[id]),el('span','Seleccionar',{class:'choice-action'}));
    card.addEventListener('click',()=>{
      form.elements.sistema.value=id;
      form.elements.sistema.dispatchEvent(new Event('change',{bubbles:true}));
      if(modo==='cliente') $('#question-title').scrollIntoView({block:'nearest'});
    });
    $('#systems').append(card);
  }
  const move=delta=>{
    const steps=pasos(current());
    cambiar(steps[steps.indexOf(activo)+delta]||'sistema');
  };
  $('#previous').addEventListener('click',()=>move(-1));
  $('#next').addEventListener('click',()=>move(1));
  form.addEventListener('submit',e=>e.preventDefault());
  for(const [titulo,partes] of ejemploEmpalme){
    const lista=el('ul',null);
    for(const [codigo,nombre] of partes) lista.append(el('li',codigo+' · '+nombre));
    $('#ejemplo-empalme').append(el('h3',titulo),lista);
  }
  prepararCapacitacion();
  form.addEventListener('change',e=>{
    const anterior=current(), previousSystem=data.sistema;
    const campo=e.target.name;
    data[campo]=e.target.value;
    if(campo==='thw'||campo==='unidadThw'){
      data.cantidadThw='';
      form.elements.cantidadThw.value='';
    }
    if(e.target.name==='sistema' && data.sistema!==previousSystem) {
      data.tipo='';
      form.elements.tipo.value='';
      if(['perforado','hincado'].includes(data.sistema)){
        data.origen=data.sistema;
        form.elements.origen.value=data.origen;
      } else if(data.sistema==='vivienda' && ['perforado','hincado'].includes(data.origen)){
        data.origen='';
        form.elements.origen.value='';
      }
    }
    const siguiente=current();
    if(siguiente.bomba!==anterior.bomba) {
      delete seleccion.bomba;
      delete cantidades.bomba;
    }
    for(const id of anterior.ids.filter(id=>!siguiente.ids.includes(id))) {
      delete seleccion[id];
      delete cantidades[id];
    }
    render();
  });
  for(const id of ['cliente','formacion']) $('#'+id).addEventListener('click',()=>{
    modo=id;
    activo=id==='formacion'?'bomba':'sistema';
    $('#training').hidden=id==='cliente';
    $('#questions').hidden=id==='formacion';
    $('#datos').textContent=id==='cliente'?'Cuéntanos sobre tu instalación':'Capacitación';
    for(const name of ['cliente','formacion']) $('#'+name).setAttribute('aria-pressed',String(name===modo));
    render();
  });
  $('#sucursal').addEventListener('change',()=>resumen(current()));
  $('#pdf').addEventListener('click',()=>{
    const pl=current();
    dibujar($('#diagram'),pl,seleccion,activo,cambiar);
    $('#diagram-panel').open=true;
    const details=$('.summary details');
    details.open=true;
    window.print();
  });
  $('#workspace').hidden=false;
  render();
} catch (error) {
  $('#status').textContent='No se pudo iniciar el configurador. Recarga la página para reintentar.';
  console.error(error);
}
