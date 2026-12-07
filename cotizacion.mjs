export function partida(p,cantidad) {
  return {codigo:p.codigo,nombre:p.nombre,unidadSeleccionada:p.unidad || '',medidaSeleccionada:p.medida || '',cantidad};
}
export function mensaje(sucursal, sistema, datos, items, observaciones) {
  return ['Hola, me gustaría solicitar una cotización de bombeo.',
    'Configuración preliminar · requiere revisión técnica.', sistema,datos,
    ...items.map((x,i)=>`${i+1}. ${x.nombre}\nCódigo: ${x.codigo} · Cantidad: ${x.cantidad} ${x.unidadSeleccionada}${x.medidaSeleccionada?' · '+x.medidaSeleccionada:''}`),
    'Observaciones: '+(observaciones.join(' / ') || 'Por revisar'),
    'Sucursal seleccionada: '+sucursal].join('\n\n');
}
export function enlace(numero,texto) {
  if (!/^52\d{10}$/.test(numero)) throw Error('Sucursal inválida');
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
