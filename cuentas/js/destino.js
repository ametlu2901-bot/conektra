/* Enlaza Cuentas — a dónde va cada documento que llega (por correo o subido). Funciones puras, sin importar nada:
   la misma copia vive en supabase/functions/_compartido/destino.js (el servidor la usa para el correo).
   Probado en pruebas/destino.test.js.

   La IA dice qué es el documento (tipo) y saca sus datos. Aquí se decide, con lo que ya tiene el negocio, si se
   puede registrar solo (seguro) o si queda en la Bandeja para que una persona lo mire. Las facturas de compra
   siguen pasando por revision.js (repetidas, montos raros, banco). */

import { fechaRara } from './revision.js?v=21894e52';

export const TIPOS = ['factura_compra', 'extracto_banco', 'factura_venta', 'pago_cliente', 'pago_proveedor', 'nota_credito', 'planilla', 'otro'];
export const DESTINOS = { factura_compra: 'gastos', extracto_banco: 'banco', factura_venta: 'ventas', pago_cliente: 'cobros', pago_proveedor: 'proveedores', nota_credito: 'proveedores', planilla: 'planilla', otro: 'bandeja' };
/** La sección de Enlaza Cuentas donde se ve cada destino (para el «Ver»). */
export const RUTAS = { gastos: '#/gastos', banco: '#/banco', ventas: '#/ventas', cobros: '#/ventas', proveedores: '#/proveedores', planilla: '#/planilla', bandeja: '#/bandeja' };
export const NOMBRE_SECCION = { gastos: 'Gastos', banco: 'Banco', ventas: 'Ventas', cobros: 'Ventas → Por cobrar', proveedores: 'Proveedores', planilla: 'Planilla', bandeja: 'la Bandeja' };

const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };
const usd = n => `$${c2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const nombre = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\b(s\.?\s?a\.?|inc|corp|panama|de r\.?l\.?)\b/g, ' ').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const ruc = r => String(r ?? '').replace(/[^0-9a-z]/gi, '').toUpperCase();
const numero = s => String(s ?? '').replace(/[^0-9a-z]/gi, '').replace(/^0+/, '').toUpperCase();
/** ¿El mismo nombre? Igual, o uno empieza con el otro (con al menos 4 letras). */
export function mismoNombre(a, b) {
  const x = nombre(a), y = nombre(b); if (!x || !y) return false;
  if (x === y) return true;
  const [corto, largo] = x.length < y.length ? [x, y] : [y, x];
  return corto.length >= 4 && largo.startsWith(corto + ' ');
}
// un mes cerrado cierra también los anteriores que hayan quedado abiertos
const cerrado = (fecha, cierres = []) => !!fecha && cierres.some(c => c >= String(fecha).slice(0, 7));
const claveMov = m => `${m.fecha}|${c2(m.monto)}|${nombre(m.descripcion).slice(0, 40)}`;

/**
 * Decide qué hacer con lo que leyó la IA.
 * leido: { tipo, confianza: 'alta'|'media'|'baja', resumen, cuenta, gastos, movimientos, ventas, pagos, notas }
 * ctx:   { cuentas: [{id, nombre, ultimos4}], movs: [{fecha, monto, descripcion, cuenta_id}], porCobrar: [{id, cliente, numero_factura, saldo, fecha}],
 *          cobros: [{fecha, monto, nota, cliente}], facturas: [{id, proveedor, proveedor_ruc, numero_factura, monto, saldo, forma, fecha}],
 *          notas: [{ref_id, numero}], ventas: [{numero_factura}], cierres: ['AAAA-MM'], pagosProv: [{fecha, monto, nota, proveedor}] }
 * Devuelve acciones: [{ tipo, destino, seguro, datos, avisos }]. Las facturas de compra vuelven como { tipo: 'factura_compra', gastos }.
 */
export function decidir(leido, ctx = {}) {
  const tipo = TIPOS.includes(leido?.tipo) ? leido.tipo : 'otro', destino = DESTINOS[tipo];
  const duda = leido?.confianza === 'baja', cierres = ctx.cierres ?? [];
  const aviso = (t, texto, grave = false) => ({ tipo: t, texto, grave });
  if (tipo === 'factura_compra') return [{ tipo, destino, gastos: leido.gastos ?? [] }];

  if (tipo === 'extracto_banco') {
    const movs = (leido.movimientos ?? []).filter(m => FECHA.test(m.fecha) && c2(m.monto));
    const cuentas = ctx.cuentas ?? [], fin = String(leido.cuenta ?? '').replace(/\D/g, '').slice(-4);
    const cuenta = (fin && cuentas.find(c => c.ultimos4 && c.ultimos4 === fin)) || (cuentas.length === 1 ? cuentas[0] : null);
    const ya = new Map();
    for (const m of (ctx.movs ?? []).filter(m => !cuenta || !m.cuenta_id || m.cuenta_id === cuenta.id)) ya.set(claveMov(m), (ya.get(claveMov(m)) ?? 0) + 1);
    // si ya había 1 «ACH 0.50» de ese día y el extracto trae 2, solo entra 1 (dos cobros iguales el mismo día son posibles)
    const nuevos = movs.filter(m => { const k = claveMov(m), n = ya.get(k) ?? 0; if (n) { ya.set(k, n - 1); return false; } return true; }), repetidos = movs.length - nuevos.length;
    const avisos = [];
    if (!cuenta) avisos.push(aviso('cuenta', cuentas.length ? `No supe a cuál de tus ${cuentas.length} cuentas va${fin ? ` (el extracto dice …${fin})` : ''}: elígela.` : 'Primero agrega tu cuenta del banco en Banco.', true));
    if (repetidos) avisos.push(aviso('repetidos', `${repetidos} ${repetidos === 1 ? 'movimiento ya estaba cargado' : 'movimientos ya estaban cargados'}: no se repiten.`));
    if (nuevos.some(m => cerrado(m.fecha, cierres))) avisos.push(aviso('cerrado', 'Hay movimientos de un mes cerrado.', true));
    const raros = nuevos.filter(m => fechaRara(m.fecha, ctx.hoy));
    if (raros.length) avisos.push(aviso('fecha', `Hay ${raros.length === 1 ? 'un movimiento' : `${raros.length} movimientos`} con una fecha que no cuadra (${raros[0].fecha}): revisa antes de cargar.`, true));
    if (duda) avisos.push(aviso('duda', 'No estoy segura de que sea un extracto del banco.', true));
    return [{ tipo, destino, seguro: !!cuenta && !duda && nuevos.length > 0 && !avisos.some(a => a.grave), yaEstaba: movs.length > 0 && !nuevos.length,
      datos: { movimientos: nuevos, cuenta_id: cuenta?.id ?? null, cuenta: cuenta?.nombre ?? '', repetidos, banco: leido.banco ?? '' }, avisos }];
  }

  if (tipo === 'factura_venta') return (leido.ventas ?? []).filter(v => c2(v.monto) > 0).map(v => {
    const avisos = [], n = numero(v.numero_factura);
    const repetida = n && (ctx.ventas ?? []).some(x => numero(x.numero_factura) === n);
    if (repetida) avisos.push(aviso('repetida', `La factura ${v.numero_factura} ya está en Ventas.`, true));
    if (v.forma !== 'credito') avisos.push(aviso('contado', 'Es de contado: puede que ya entró por tu punto de venta. Regístrala solo si no está.', true));
    if (!v.cliente) avisos.push(aviso('cliente', 'No dice a quién se le vendió.', true));
    if (!FECHA.test(v.fecha ?? '')) avisos.push(aviso('fecha', 'No se ve la fecha.', true));
    else if (cerrado(v.fecha, cierres)) avisos.push(aviso('cerrado', 'Es de un mes cerrado.', true));
    else if (fechaRara(v.fecha, ctx.hoy)) avisos.push(aviso('fecha', `La fecha leída (${v.fecha}) ${fechaRara(v.fecha, ctx.hoy)}: revísala.`, true));
    if (duda) avisos.push(aviso('duda', 'No estoy segura de que sea una factura que emitiste tú.', true));
    return { tipo, destino, seguro: !avisos.some(a => a.grave) && !!n, datos: { venta: v }, avisos };
  });

  if (tipo === 'pago_cliente') return (leido.pagos ?? []).filter(p => c2(p.monto) > 0).map(p => {
    const abiertas = (ctx.porCobrar ?? []).filter(x => x.saldo > 0.004), n = numero(p.factura), avisos = [];
    const ref = String(p.referencia ?? '').replace(/\s+/g, '').toUpperCase();
    const repetido = (ctx.cobros ?? []).find(c => (ref.length >= 4 && String(c.nota ?? '').replace(/\s+/g, '').toUpperCase().includes(ref))
      || (c.fecha === p.fecha && Math.abs(c2(c.monto) - c2(p.monto)) < 0.01 && mismoNombre(c.cliente, p.cliente)));
    const yaCobrada = n && !abiertas.some(x => numero(x.numero_factura) === n) && (ctx.ventas ?? []).some(v => numero(v.numero_factura) === n);
    let candidatas = n ? abiertas.filter(x => numero(x.numero_factura) === n) : [];
    if (!candidatas.length && !yaCobrada) candidatas = abiertas.filter(x => mismoNombre(x.cliente, p.cliente) && Math.abs(x.saldo - c2(p.monto)) < 0.01);
    if (!candidatas.length && !yaCobrada) candidatas = abiertas.filter(x => mismoNombre(x.cliente, p.cliente));
    // si el comprobante dice una factura que no está pendiente, no se aplica solo a otra que tiene su propio número
    const otra = n && candidatas.length === 1 && numero(candidatas[0].numero_factura) && numero(candidatas[0].numero_factura) !== n;
    const una = candidatas.length === 1 && !otra ? candidatas[0] : null;
    if (repetido) avisos.push(aviso('repetido', `Parece repetido: ya registraste un cobro de ${usd(repetido.monto)} el ${repetido.fecha}${repetido.cliente ? ` de ${repetido.cliente}` : ''}.`, true));
    if (yaCobrada) avisos.push(aviso('cobrada', `La factura ${p.factura} ya está cobrada.`, true));
    else if (!candidatas.length) avisos.push(aviso('sin_factura', `No encontré una venta a crédito pendiente de ${p.cliente || 'ese cliente'}.`, true));
    else if (otra) avisos.push(aviso('numero', `El comprobante dice factura ${p.factura}, que no está pendiente. Elige cuál paga.`, true));
    else if (!una) avisos.push(aviso('varias', `${p.cliente || 'El cliente'} tiene ${candidatas.length} facturas pendientes: elige cuál paga.`, true));
    else if (c2(p.monto) > una.saldo + 0.004) avisos.push(aviso('mayor', `Pagó ${usd(p.monto)} y la factura debe ${usd(una.saldo)}.`, true));
    if (!FECHA.test(p.fecha ?? '')) avisos.push(aviso('fecha', 'No se ve la fecha del pago.', true));
    else if (cerrado(p.fecha, cierres)) avisos.push(aviso('cerrado', 'Es de un mes cerrado.', true));
    else if (fechaRara(p.fecha, ctx.hoy)) avisos.push(aviso('fecha', `La fecha leída (${p.fecha}) ${fechaRara(p.fecha, ctx.hoy)}: revísala.`, true));
    if (duda) avisos.push(aviso('duda', 'No estoy segura de que sea un pago de un cliente.', true));
    return { tipo, destino, seguro: !!una && !avisos.some(a => a.grave), datos: { pago: p, venta_id: una?.id ?? null, candidatas: candidatas.slice(0, 8).map(x => x.id) }, avisos };
  });

  // el comprobante de un pago que el negocio le hizo a un proveedor: va a su factura por pagar (no es una compra nueva)
  if (tipo === 'pago_proveedor') return (leido.pagos_proveedor ?? []).filter(p => c2(p.monto) > 0).map(p => {
    const abiertas = (ctx.facturas ?? []).filter(f => f.forma === 'credito' && c2(f.saldo) > 0.004), n = numero(p.factura), avisos = [];
    const ref = String(p.referencia ?? '').replace(/\s+/g, '').toUpperCase();
    const repetido = (ctx.pagosProv ?? []).find(c => (ref.length >= 4 && String(c.nota ?? '').replace(/\s+/g, '').toUpperCase().includes(ref))
      || (c.fecha === p.fecha && Math.abs(c2(c.monto) - c2(p.monto)) < 0.01 && mismoNombre(c.proveedor, p.proveedor)));
    const yaPagada = n && !abiertas.some(f => numero(f.numero_factura) === n) && (ctx.facturas ?? []).some(f => numero(f.numero_factura) === n);
    let candidatas = n ? abiertas.filter(f => numero(f.numero_factura) === n) : [];
    if (!candidatas.length && !yaPagada) candidatas = abiertas.filter(f => mismoNombre(f.proveedor, p.proveedor) && Math.abs(c2(f.saldo) - c2(p.monto)) < 0.01);
    if (!candidatas.length && !yaPagada) candidatas = abiertas.filter(f => mismoNombre(f.proveedor, p.proveedor));
    // si el comprobante dice una factura que no está pendiente, no se aplica solo a otra que tiene su propio número
    const otra = n && candidatas.length === 1 && numero(candidatas[0].numero_factura) && numero(candidatas[0].numero_factura) !== n;
    const una = candidatas.length === 1 && !otra ? candidatas[0] : null;
    if (repetido) avisos.push(aviso('repetido', `Parece repetido: ya registraste un pago de ${usd(repetido.monto)} el ${repetido.fecha}${repetido.proveedor ? ` a ${repetido.proveedor}` : ''}.`, true));
    if (yaPagada) avisos.push(aviso('pagada', `La factura ${p.factura} ya está pagada.`, true));
    else if (!candidatas.length) avisos.push(aviso('sin_factura', `No encontré una factura por pagar de ${p.proveedor || 'ese proveedor'}. Si no la tienes registrada, sube la factura: el pago se cuadra después con el banco.`, true));
    else if (otra) avisos.push(aviso('numero', `El comprobante dice factura ${p.factura}, que no está pendiente. Elige cuál pagaste.`, true));
    else if (!una) avisos.push(aviso('varias', `${p.proveedor || 'Ese proveedor'} tiene ${candidatas.length} facturas por pagar: elige cuál pagaste.`, true));
    else if (c2(p.monto) > c2(una.saldo) + 0.004) avisos.push(aviso('mayor', `Pagaste ${usd(p.monto)} y la factura debe ${usd(una.saldo)}.`, true));
    if (!FECHA.test(p.fecha ?? '')) avisos.push(aviso('fecha', 'No se ve la fecha del pago.', true));
    else if (cerrado(p.fecha, cierres)) avisos.push(aviso('cerrado', 'Es de un mes cerrado.', true));
    else if (fechaRara(p.fecha, ctx.hoy)) avisos.push(aviso('fecha', `La fecha leída (${p.fecha}) ${fechaRara(p.fecha, ctx.hoy)}: revísala.`, true));
    if (duda) avisos.push(aviso('duda', 'No estoy segura de que sea un pago a un proveedor.', true));
    return { tipo, destino, seguro: !!una && !avisos.some(a => a.grave), datos: { pago: p, gasto_id: una?.id ?? null, candidatas: candidatas.slice(0, 8).map(f => f.id) }, avisos };
  });

  if (tipo === 'nota_credito') return (leido.notas ?? []).filter(x => c2(x.monto) > 0).map(x => {
    const n = numero(x.factura), del = f => ruc(f.proveedor_ruc) && ruc(x.proveedor_ruc) ? ruc(f.proveedor_ruc) === ruc(x.proveedor_ruc) : mismoNombre(f.proveedor, x.proveedor);
    const candidatas = (ctx.facturas ?? []).filter(f => del(f) && (!n || numero(f.numero_factura) === n));
    const f = n && candidatas.length === 1 ? candidatas[0] : null, avisos = [];
    if (!f) avisos.push(aviso('sin_factura', candidatas.length ? 'Elige a qué factura de ese proveedor se aplica.' : `No encontré la factura ${x.factura || ''} de ${x.proveedor || 'ese proveedor'}.`.replace('  ', ' '), true));
    else if ((ctx.notas ?? []).some(o => o.ref_id === f.id && x.numero && numero(o.numero) === numero(x.numero))) avisos.push(aviso('repetida', `La nota ${x.numero} ya está registrada en esa factura.`, true));
    else if (c2(x.monto) > f.monto + 0.004) avisos.push(aviso('mayor', `La nota (${usd(x.monto)}) es mayor que la factura (${usd(f.monto)}).`, true));
    else if (f.forma !== 'credito' || c2(x.monto) > c2(f.saldo ?? f.monto) + 0.004) avisos.push(aviso('devolucion', f.forma !== 'credito' || !(f.saldo > 0.004) ? 'La factura ya estaba pagada: dime cómo te devolvieron el dinero.' : `A la factura solo le faltan ${usd(f.saldo)} por pagar: dime cómo te devolvieron lo demás.`, true));
    if (!FECHA.test(x.fecha ?? '')) avisos.push(aviso('fecha', 'No se ve la fecha.', true));
    else if (cerrado(x.fecha, cierres)) avisos.push(aviso('cerrado', 'Es de un mes cerrado.', true));
    else if (fechaRara(x.fecha, ctx.hoy)) avisos.push(aviso('fecha', `La fecha leída (${x.fecha}) ${fechaRara(x.fecha, ctx.hoy)}: revísala.`, true));
    if (duda) avisos.push(aviso('duda', 'No estoy segura de que sea una nota de crédito.', true));
    return { tipo, destino, seguro: !!f && !avisos.some(a => a.grave), datos: { nota: x, ref_id: f?.id ?? null, candidatas: candidatas.slice(0, 8).map(c => c.id) }, avisos };
  });

  if (tipo === 'planilla') return [{ tipo, destino, seguro: false, datos: {}, avisos: [aviso('planilla', 'Es un documento de planilla o de la CSS: compáralo con tu planilla del período.')] }];
  return [{ tipo: 'otro', destino: 'bandeja', seguro: false, datos: {}, avisos: [aviso('otro', 'No supe qué es este documento: míralo y dime qué hago.', true)] }];
}

/** Lo que se le cuenta a la persona de algo que llegó: «Te llegó … y lo puse en …». */
export function textoAviso(b) {
  const d = b.datos ?? {}, g = b.gasto ?? {}, tipo = b.tipo || 'factura_compra', donde = NOMBRE_SECCION[b.destino || DESTINOS[tipo]] ?? 'la Bandeja';
  const que = tipo === 'factura_compra' ? `la factura de ${g.proveedor || g.concepto || 'un proveedor'}${g.monto ? ` por ${usd(g.monto)}` : ''}`
    : tipo === 'extracto_banco' ? `el extracto del banco${d.banco ? ` (${d.banco})` : ''}`
    : tipo === 'factura_venta' ? `tu factura de venta${d.venta?.cliente ? ` a ${d.venta.cliente}` : ''}${d.venta?.monto ? ` por ${usd(d.venta.monto)}` : ''}`
    : tipo === 'pago_cliente' ? `un pago de ${d.pago?.cliente || 'un cliente'}${d.pago?.monto ? ` por ${usd(d.pago.monto)}` : ''}`
    : tipo === 'pago_proveedor' ? `el comprobante de tu pago a ${d.pago?.proveedor || 'un proveedor'}${d.pago?.monto ? ` por ${usd(d.pago.monto)}` : ''}`
    : tipo === 'nota_credito' ? `una nota de crédito de ${d.nota?.proveedor || 'un proveedor'}${d.nota?.monto ? ` por ${usd(d.nota.monto)}` : ''}`
    : tipo === 'planilla' ? 'un documento de planilla' : `«${b.archivo || b.asunto || 'un documento'}»`;
  const n = d.movimientos?.length ?? 0, lo = ['factura_compra', 'factura_venta', 'nota_credito'].includes(tipo) ? 'la' : 'lo';
  const hecho = b.estado === 'registrado'
    ? (tipo === 'extracto_banco' ? `cargué ${n} ${n === 1 ? 'movimiento' : 'movimientos'} en Banco${d.cuenta ? ` (${d.cuenta})` : ''}`
      : tipo === 'pago_cliente' ? 'lo cobré en su factura (Ventas → Por cobrar)'
      : tipo === 'pago_proveedor' ? 'lo apliqué a su factura en Proveedores'
      : tipo === 'nota_credito' ? 'la apliqué a su factura en Proveedores'
      : `la registré en ${donde}`)
    : b.estado === 'descartado' && tipo === 'extracto_banco' && d.repetidos ? 'ya tenías esos movimientos: no cargué nada'
    : b.estado === 'archivado' ? `${lo} guardé${b.destino && b.destino !== 'bandeja' ? ` con lo de ${donde}` : ''}`
    : b.estado === 'descartado' ? `${lo} descarté`
    : b.estado === 'error' ? `no ${lo} pude leer${b.nota ? ` (${b.nota})` : ''}`
    : tipo === 'otro' ? 'no supe qué es: lo dejé en la Bandeja para que lo mires'
    : tipo === 'planilla' ? 'lo dejé en la Bandeja para que lo compares con tu planilla'
    : `necesito que ${lo} mires: está en la Bandeja${b.destino && b.destino !== 'bandeja' && tipo !== 'factura_compra' ? ` (creo que va en ${donde})` : ''}`;
  return `Te llegó ${que}: ${hecho}.`;
}

/** El aviso en partes, para la campana: { titulo, monto, estado: 'registrado'|'revisar'|'guardado'|'error', estadoTxt, detalle }. */
export function partesAviso(b) {
  const d = b.datos ?? {}, g = b.gasto ?? {}, tipo = b.tipo || 'factura_compra', destino = b.destino || DESTINOS[tipo], donde = NOMBRE_SECCION[destino] ?? 'la Bandeja';
  const [titulo, monto] = tipo === 'factura_compra' ? [`Factura de ${g.proveedor || g.concepto || 'un proveedor'}`, g.monto]
    : tipo === 'extracto_banco' ? [`Extracto${d.banco ? ` de ${d.banco}` : ' del banco'}`, null]
    : tipo === 'factura_venta' ? [`Factura de venta${d.venta?.cliente ? ` a ${d.venta.cliente}` : ''}`, d.venta?.monto]
    : tipo === 'pago_cliente' ? [`Pago de ${d.pago?.cliente || 'un cliente'}`, d.pago?.monto]
    : tipo === 'pago_proveedor' ? [`Pago a ${d.pago?.proveedor || 'un proveedor'}`, d.pago?.monto]
    : tipo === 'nota_credito' ? [`Nota de crédito de ${d.nota?.proveedor || 'un proveedor'}`, d.nota?.monto]
    : tipo === 'planilla' ? [b.resumen || 'Documento de planilla', null]
    : [b.resumen || b.archivo || b.asunto || 'Documento', null];
  const n = d.movimientos?.length ?? 0, grave = (b.avisos ?? []).find(a => a.grave)?.texto;
  if (b.estado === 'registrado') return { titulo, monto, estado: 'registrado',
    estadoTxt: tipo === 'extracto_banco' ? 'Cargado en Banco' : tipo === 'pago_cliente' ? 'Cobrado' : tipo === 'pago_proveedor' ? 'Pagado' : tipo === 'nota_credito' ? 'Aplicada' : `En ${donde}`,
    detalle: tipo === 'extracto_banco' ? `${n} ${n === 1 ? 'movimiento nuevo' : 'movimientos nuevos'}${d.cuenta ? ` · ${d.cuenta}` : ''}`
      : tipo === 'pago_cliente' ? 'Aplicado a su factura por cobrar' : tipo === 'pago_proveedor' ? 'Bajó lo que le debes en Proveedores' : tipo === 'nota_credito' ? 'Bajó lo que le debes en Proveedores'
      : tipo === 'factura_compra' ? [g.categoria, (b.avisos ?? []).some(a => a.tipo === 'banco') ? 'cuadró con el banco' : ''].filter(Boolean).join(' · ') : '' };
  if (b.estado === 'archivado') return { titulo, monto, estado: 'guardado', estadoTxt: 'Guardado', detalle: tipo === 'planilla' ? 'Ya lo revisaste' : '' };
  if (b.estado === 'descartado') return { titulo, monto, estado: 'guardado', estadoTxt: tipo === 'extracto_banco' && d.repetidos ? 'Ya estaba' : 'Descartado', detalle: tipo === 'extracto_banco' && d.repetidos ? 'No había movimientos nuevos' : '' };
  if (b.estado === 'error') return { titulo: b.archivo || b.asunto || titulo, monto: null, estado: 'error', estadoTxt: 'No se pudo leer', detalle: b.nota || '' };
  return { titulo, monto, estado: 'revisar', estadoTxt: 'Para revisar',
    detalle: tipo === 'planilla' ? 'Compáralo con tu planilla del período' : tipo === 'otro' ? 'No supe qué es' : grave || (destino !== 'bandeja' ? `Creo que va en ${donde}` : '') };
}
