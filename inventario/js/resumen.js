// Las cuentas del Resumen, sin pantalla (se prueban solas): lo pendiente agrupado por lo que hay que hacer,
// la plata que se puede perder y cómo está cada bodega.
import { dias, estaBajo, valorBodega } from './logica.js?v=118';
import { lotesDe } from './lotes.js?v=118';

const redondo = n => Math.round(n * 100) / 100;

/** En este orden se muestran: de lo más urgente a lo que espera. */
export const GRUPOS = [
  { k: 'sacar', titulo: 'Sacar ya', tono: 'r' },
  { k: 'decidir', titulo: 'Por aprobar', tono: 'r' },
  { k: 'vender', titulo: 'Vender primero', tono: 'a' },
  { k: 'pedir', titulo: 'Pedir', tono: 'a' },
  { k: 'llegada', titulo: 'Confirmar que llegó', tono: 'i' },
  { k: 'revisar', titulo: 'Revisar', tono: '' },
];

export function grupoDe(t) {
  if (t.tipo === 'vence') return t.vencidos ? 'sacar' : 'vender';
  if (t.tipo === 'aprobar' || t.tipo === 'precio') return 'decidir';
  if (t.tipo === 'bajo') return 'pedir';
  if (t.tipo === 'traslado' || t.tipo === 'entrega') return 'llegada';
  return 'revisar';
}

const urgente = t => t.tipo === 'incidente' && t.titulo.startsWith('Urgente');

/** Los grupos que tienen algo. Uno con un incidente urgente pasa adelante. */
export function agrupar(pend) {
  return GRUPOS.map(g => ({ ...g, cosas: pend.filter(t => grupoDe(t) === g.k) }))
    .filter(g => g.cosas.length)
    .map(g => ({ ...g, urgente: g.cosas.some(urgente), tono: g.cosas.some(urgente) ? 'r' : g.tono }))
    .sort((a, b) => b.urgente - a.urgente);
}

/** El nombre corto de cada cosa, para la línea del grupo. */
export function corto(t) {
  if (t.tipo === 'bajo') return `${t.titulo.replace(/ por agotarse$/, '')} (quedan ${t.cifra})`;
  if (t.tipo === 'traslado') return t.titulo.replace('Traslado sin recibir: ', 'Traslado de ');
  if (t.tipo === 'entrega') return t.titulo.replace('Por recibir: ', 'Entrega ');
  return t.titulo;
}
export const linea = cosas => cosas.slice(0, 2).map(corto).join(' · ') + (cosas.length > 2 ? ` · y ${cosas.length - 2} más` : '');

/** Al costo: lo que ya venció y sigue en la bodega, y lo que vence en 30 días. */
export function enRiesgo(productos, bodegas, hoy) {
  let vencido = 0, porVencer = 0;
  for (const p of productos) for (const l of lotesDe(p)) {
    if (!l.vence || !bodegas.includes(l.bodega)) continue;
    const faltan = dias(hoy, l.vence);
    if (faltan < 0) vencido += l.cantidad * p.costo;
    else if (faltan <= 30) porVencer += l.cantidad * p.costo;
  }
  return { vencido: redondo(vencido), porVencer: redondo(porVencer), total: redondo(vencido + porVencer) };
}

/** Lo que le pasa a una bodega: cuánto vale, cuánto vendió hoy y sus alertas (las de «tono» r van en rojo). */
export function deBodega(V, pend, bodega, hoy) {
  const conLote = f => V.productos.filter(p => lotesDe(p, bodega).some(l => l.vence && l.cantidad > 0 && f(dias(hoy, l.vence)))).length;
  const de = tipo => pend.filter(t => t.tipo === tipo && t.bodega === bodega).length;
  const alertas = [
    [conLote(d => d < 0), 'r', n => `${n} con vencidos`],
    [de('diferencia'), 'r', n => `${n} sin cuadrar`],
    [de('incidente'), 'r', n => `${n} ${n === 1 ? 'incidente' : 'incidentes'}`],
    [conLote(d => d >= 0 && d <= 30), 'a', n => `${n} por vencer`],
    [V.productos.filter(p => bodega in p.stock && estaBajo(p, bodega, V)).length, 'a', n => `${n} por agotarse`],
  ].filter(([n]) => n).map(([n, tono, texto]) => ({ tono, texto: texto(n) }));
  const deHoy = V.ventas.filter(v => !v.anulada && v.fecha === hoy && v.bodega === bodega);
  const porProducto = new Map();
  for (const v of deHoy) porProducto.set(v.productoId, (porProducto.get(v.productoId) ?? 0) + v.cantidad * v.precio);
  const mejor = [...porProducto].sort((a, b) => b[1] - a[1])[0];
  const total = V.bodegas.reduce((s, b) => s + valorBodega(V, b), 0);
  return {
    nombre: bodega,
    valor: valorBodega(V, bodega),
    parte: total ? Math.round(valorBodega(V, bodega) / total * 100) : 0,
    mejor: V.productos.find(p => p.id === mejor?.[0])?.nombre ?? '',
    productos: V.productos.filter(p => bodega in p.stock).length,
    hoy: redondo(deHoy.reduce((s, v) => s + v.cantidad * v.precio, 0)),
    alertas,
  };
}
