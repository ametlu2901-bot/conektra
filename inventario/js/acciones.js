// Todo lo que cambia los datos pasa por aquí. Lo usan la app (demostración) y el servidor, así los permisos
// se revisan igual en los dos y el servidor no se fía de lo que diga el navegador.
import * as L from './logica.js?v=119';
import * as B from './bitacora.js?v=119';
import * as C from './cobros.js?v=119';
import * as D from './dinero.js?v=119';
import * as Q from './cotizar.js?v=119';
import * as G from './empleados.js?v=119';
import * as P from './documentos.js?v=119';

const txt = (v, largo = 2000) => typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, largo) : '';
const fechaOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const AJENA = 'Esa bodega no es tuya.';
const NO_ESTA = 'Eso ya no está. Vuelve a mirar la pantalla.';
const fotosDe = v => (Array.isArray(v) ? v : []).filter(id => typeof id === 'string' && /^f[a-z0-9]{1,30}$/.test(id)).slice(0, 4);

const mensaje = (c, texto, extra = {}) => ({ de: c.quien, fecha: c.cuando.fecha, hora: c.cuando.hora, texto: txt(texto, 4000), ...extra });
const anotar = (c, o, accion, nota) => L.anotarPedido(o, accion, c.quien, c.cuando, nota);
const envio = (E, c, o) => L.registrar(E, { tipo: 'pedido', bodega: o.bodega,
  frase: `envió ${o.tipo === 'consulta' ? 'la consulta' : 'el pedido'} ${o.numero} a ${L.elProveedor(E, o.proveedorId)?.nombre ?? 'el proveedor'}` }, c.quien, c.cuando);

/** El pedido, solo si es de una bodega de quien actúa y está en uno de esos estados. */
function pedido(E, c, id, estados) {
  const o = E.pedidos.find(o => o.id === id && c.mias.includes(o.bodega));
  return o && (!estados || estados.includes(o.estado)) ? o : null;
}
const apartadoMio = (E, c, id) => E.apartados.find(a => a.id === id && c.mias.includes(a.bodega));
const cuentaMia = (E, c, id) => E.cuentas.find(x => x.id === id && (!x.bodega || c.mias.includes(x.bodega)));
// Quien puede autorizar en el POS puede cambiar existencias: a esa gente solo la maneja quien también puede.
const DE_ENCARGADO = 'A quien puede autorizar o ajustar en el POS lo maneja alguien con permiso para ajustar el inventario.';
const puedeConEse = (E, c, empleadoId, rolNuevo = '') => L.puede(E, c.yo, 'ajustar') || ![rolNuevo, G.completarPos(E).empleados.find(e => e.id === empleadoId)?.rol]
  .some(id => E.rolesPos.find(r => r.id === id)?.permisos.some(p => ['ajustar', 'anular', 'sinExistencia'].includes(p)));

// Lo que puede ser una columna. Cualquier otro nombre se ignora: si no, quien importa podría escribir el id o los lotes.
const DESTINOS = {
  productos: ['nombre', 'codigo', 'bodega', 'proveedor', 'costo', 'precio', 'minimo', 'unidad', 'vence', 'lugar', 'trae'],
  proveedores: ['nombre', 'contacto', 'correo', 'telefono', 'dias', 'notas'],
  equipo: ['correo', 'nombre', 'rango', 'bodegas'],
  ventas: ['fecha', 'hora', 'codigo', 'nombre', 'cantidad', 'precio', 'vendedor', 'bodega'],
  extracto: ['fecha', 'texto', 'monto', 'debito', 'credito'],
};

/** Revisa de nuevo las filas en el servidor: nunca se guarda una lista ya armada por el navegador. */
function filasLimpias(d) {
  const filas = Array.isArray(d.filas) ? d.filas : [], destinos = Object.hasOwn(DESTINOS, d.tipo) ? DESTINOS[d.tipo] : [];
  const mapa = Array.isArray(d.mapa) ? d.mapa.map(x => txt(x, 60)).map(x => destinos.includes(x) || (d.tipo === 'productos' && /^(cantidad|campo):./.test(x)) ? x : '') : [];
  if (filas.length > 50000 || mapa.length > 100 || mapa.some(x => /__proto__|constructor|prototype/.test(x))) return null;
  return { mapa, titulos: (Array.isArray(d.titulos) ? d.titulos : []).map(x => txt(x, 60)),
    filas: filas.map(f => mapa.map((_, i) => txt(Array.isArray(f) ? f[i] : '', 600))) };
}
const IMPORTA = {
  productos: ['importar', (E, c, x) => { const r = L.revisar(x.filas, x.mapa, E.productos, x.titulos, E.bodegas); L.aplicar(E, r.listos, c.quien, c.cuando); return [r, 'producto', 'productos']; }],
  proveedores: ['enviar', (E, c, x) => { const r = L.revisarProveedores(x.filas, x.mapa, E.proveedores); L.aplicarProveedores(E, r.listos); L.unirProductos(E); return [r, 'proveedor', 'proveedores']; }],
  equipo: ['equipo', (E, c, x, def) => { const r = L.revisarEquipo(E, c.yo, x.filas, x.mapa, def); L.aplicarEquipo(E, c.yo, r.listos); return [r, 'invitación', 'invitaciones']; }],
  ventas: ['importar', (E, c, x, def) => { const r = L.revisarVentas(E, x.filas, x.mapa, def, c.cuando.fecha); L.aplicarVentas(E, r.listos); return [r, 'venta', 'ventas']; }],
  extracto: ['plata', (E, c, x, def) => { D.completarDinero(E); const r = D.revisarExtracto(E, x.filas, x.mapa, def, c.cuando.fecha); D.aplicarExtracto(E, r.listos, c.quien, c.cuando); return [r, 'línea del banco', 'líneas del banco']; }],
};

/** El banco es de toda la empresa: hace falta ver dinero y no estar limitado a unas bodegas. */
const banco = fn => [['plata'], (E, d, c) => { if (c.yo.bodegas) return 'El dinero lo maneja quien ve toda la empresa.'; D.completarDinero(E); return fn(E, d, c); }];

/** La cotización, solo si es de una bodega de quien actúa. */
const cotizada = fn => [['vender'], (E, d, c) => {
  Q.completarCotizaciones(E);
  return E.cotizaciones.some(q => q.id === d.cotizacionId && c.mias.includes(q.bodega)) ? fn(E, d, c) : NO_ESTA;
}];

/** nombre → [permisos (basta uno; vacío es cualquiera del equipo), qué hace]. Devuelve un motivo, un resultado o nada. */
const SOLO_TODAS = 'Solo quien ve todas las bodegas puede hacer eso.';
const ACCIONES = {
  // ---------- inventario ----------
  mover: [['mover', 'vender'], (E, d, c) => {
    if (!['entrada', 'venta', 'salida', 'traslado', 'apartar'].includes(d.tipo)) return NO_ESTA;
    if (!L.puede(E, c.yo, d.tipo === 'venta' ? 'vender' : 'mover')) return 'No tienes permiso para eso.';
    if (!c.mias.includes(d.bodega)) return AJENA;
    if (d.tipo === 'traslado' && !E.bodegas.includes(d.destino)) return 'Elige a qué bodega va.';
    if (!d.productoId) return 'Elige el producto.';
    if (!E.productos.some(p => p.id === d.productoId)) return 'Ese producto ya no existe.';
    return L.mover(E, { tipo: d.tipo, productoId: d.productoId, bodega: d.bodega, destino: d.destino, cantidad: txt(d.cantidad, 30), precio: txt(d.precio, 30),
      nota: txt(d.nota, 120), lote: txt(d.lote, 40), vence: fechaOk(d.vence) }, c.quien, c.cuando);
  }],
  contar: [['mover'], (E, d, c) => {
    if (!c.mias.includes(d.bodega)) return AJENA;
    const conteos = Object.fromEntries(Object.entries(d.conteos ?? {}).filter(([id]) => E.productos.some(p => p.id === id)).map(([id, n]) => [id, txt(n, 30)]));
    return L.contar(E, d.bodega, conteos, c.quien, c.cuando, L.puede(E, c.yo, 'corrige'));
  }],
  ajustar: [['ajustar'], (E, d, c) => c.mias.includes(d.bodega) && E.diferencias.some(x => x.productoId === d.productoId && x.bodega === d.bodega)
    ? L.ajustar(E, d.productoId, d.bodega, txt(d.motivo, 80), c.quien, c.cuando) : NO_ESTA],
  ponerLugar: [['mover', 'productos'], (E, d, c) => !c.mias.includes(d.bodega) ? AJENA : L.ponerLugar(E, d.productoId, d.bodega, txt(d.lugar, 40), c.quien, c.cuando)],
  anularVenta: [['ajustar'], (E, d, c) => E.ventas.some(v => v.id === d.ventaId && c.mias.includes(v.bodega))
    ? L.anularVenta(E, d.ventaId, txt(d.motivo, 80), c.quien, c.cuando) : NO_ESTA],

  ponerFoto: [['mover', 'productos'], (E, d) => L.ponerFotoProducto(E, d.id, fotosDe([d.foto])[0] ?? '')],
  guardarProducto: [['productos'], (E, d, c) => {
    const ve = L.puede(E, c.yo, 'plata'), vePrecio = ve || L.puede(E, c.yo, 'vender');
    const bodega = c.mias.includes(d.inicialBodega) ? d.inicialBodega : c.mias[0];
    // cuánto va en cada bodega: `existencias` o, como antes, una sola cantidad y su bodega
    const escritas = Object.entries(d.existencias ?? { [bodega]: d.inicial }).map(([b, n]) => [b, txt(n, 30).trim()]).filter(([, n]) => n !== '');
    const unidad = txt(d.unidad, 30).trim() || 'unidad', viene = d.viene ? { de: txt(d.viene.de, 80).trim(), llega: fechaOk(d.viene.llega) } : null;
    const partes = [];
    for (const [b, escrita] of escritas) {                     // todo se revisa antes de guardar nada
      const n = L.numero(escrita), donde = escritas.length > 1 ? `${b}: ` : '';
      if (!c.mias.includes(b)) return AJENA;
      if (n === null || n < 0) return `${donde}la cantidad no es un número.`;   // null >= 0 es verdadero
      if (n > 1e7) return `${donde}ese número es demasiado grande. Revísalo.`;
      if (L.sinPedazos(unidad, n)) return donde + L.sinPedazos(unidad, n);
      if (n > 0) partes.push([b, n]);
    }
    const conFecha = { vence: fechaOk(d.vence), lote: txt(d.lote, 40).trim() };
    if (viene) {
      if (!partes.length) return 'Anota cuántos van a llegar.';
      if (!L.puedeAvisar(E, c.yo)) return 'Tu rango no puede avisar entregas.';
      if (!viene.de) return 'Escribe de dónde viene.';
      if (L.esBodega(E, viene.de)) return 'Para pasar cosas de una bodega a otra usa «Trasladar», que sí las resta de la que envía.';
      if (conFecha.vence || conFecha.lote) return 'La fecha y el lote se anotan cuando llegue.';
    } else {
      if ((conFecha.vence || conFecha.lote) && !partes.length) return 'Para guardar la fecha o el lote, anota cuántos tienes.';
      if (partes.length && !L.puede(E, c.yo, 'mover')) return 'Tu rango no puede anotar entradas.';
    }
    const nuevo = !d.id || !E.productos.some(p => p.id === d.id);
    const r = L.guardarProducto(E, { id: nuevo ? null : d.id, nombre: txt(d.nombre, 120), codigo: txt(d.codigo, 60), unidad: txt(d.unidad, 30),
      costo: ve && d.costo !== undefined ? txt(d.costo, 30) : undefined, precio: vePrecio && d.precio !== undefined ? txt(d.precio, 30) : undefined,
      minimo: d.minimo === undefined ? undefined : txt(d.minimo, 30), proveedorId: E.proveedores.some(v => v.id === d.proveedorId) ? d.proveedorId : null,
      campos: Object.fromEntries(Object.entries(d.campos ?? {}).filter(([k]) => !/^(__proto__|constructor|prototype)$/.test(k)).map(([k, v]) => [k, txt(v, 120)])),
      inicial: partes[0]?.[1] ?? '', empaque: txt(d.empaque, 20), trae: d.trae === undefined ? undefined : txt(d.trae, 30) });
    if (r.error) return r;
    L.asignarQr(E);
    for (const [b, lugar] of Object.entries(d.lugares ?? {})) if (c.mias.includes(b)) L.ponerLugar(E, r.id, b, txt(lugar, 40), c.quien, c.cuando);
    if (viene) {
      const x = L.anunciarEntregas(E, { ...viene, repartos: partes.map(([b, cantidad]) => ({ bodega: b, lineas: [{ productoId: r.id, cantidad }] })) }, c.yo, c.cuando);
      if (x.error) return x;
    } else for (const [b, cantidad] of partes) {
      const error = L.mover(E, { tipo: 'entrada', productoId: r.id, bodega: b, cantidad, nota: 'cantidad inicial', ...conFecha }, c.quien, c.cuando);
      if (error) return error;
    }
    if (nuevo && c.yo.bodegas && (viene || !partes.length)) E.productos.find(p => p.id === r.id).stock[c.mias[0]] = 0;   // para que quien lo creó lo siga viendo
    return { id: r.id };
  }],
  agregarBodega: [['productos'], (E, d, c) => c.yo.bodegas ? 'Solo quien ve todas las bodegas puede crear una.' : L.agregarBodega(E, txt(d.nombre, 40))],
  guardarFicha: [['productos'], (E, d, c) => !c.mias.includes(d.bodega) ? AJENA : L.guardarFicha(E, d.bodega, { codigo: txt(d.codigo, 12), direccion: txt(d.direccion, 160), contacto: txt(d.contacto, 60), telefono: txt(d.telefono, 30) })],
  archivarBodega: [['productos'], (E, d, c) => c.yo.bodegas ? SOLO_TODAS : L.archivarBodega(E, txt(d.bodega, 40))],
  reactivarBodega: [['productos'], (E, d, c) => c.yo.bodegas ? SOLO_TODAS : L.reactivarBodega(E, txt(d.bodega, 40))],
  renombrarBodega: [['productos'], (E, d, c) => c.yo.bodegas ? SOLO_TODAS : L.renombrarBodega(E, txt(d.bodega, 40), txt(d.nombre, 40), c.quien, c.cuando)],
  borrarBodega: [['productos'], (E, d, c) => c.yo.bodegas ? SOLO_TODAS : L.borrarBodega(E, txt(d.bodega, 40), c.quien, c.cuando)],
  borrarProducto: [['productos'], (E, d, c) => c.yo.bodegas ? SOLO_TODAS : L.borrarProducto(E, d.id, c.quien, c.cuando)],
  borrarProveedor: [['enviar'], (E, d, c) => L.borrarProveedor(E, d.id, c.quien, c.cuando)],

  // ---------- lotes ----------
  anotarLote: [['mover'], (E, d, c) => {
    const p = E.productos.find(p => p.id === d.productoId);
    if (!p) return NO_ESTA;
    if (!c.mias.includes(d.bodega)) return AJENA;
    const n = L.numero(txt(d.cantidad, 30)), libres = L.sinFecha(p, d.bodega), vence = fechaOk(d.vence), lote = txt(d.lote, 40).trim();
    if (!(n > 0) || n > libres) return `Escribe una cantidad entre 1 y ${libres}.`;
    if (L.sinPedazos(p.unidad, n)) return L.sinPedazos(p.unidad, n);
    if (!vence && !lote) return 'Escribe la fecha o el número de lote.';
    L.fechar(p, d.bodega, { vence, lote, cantidad: n });
    L.registrar(E, { tipo: 'ajuste', productoId: p.id, bodega: d.bodega, frase: `anotó ${n} ${p.nombre}${lote ? ` · lote ${lote}` : ''}${vence ? ` · vence ${L.fechaLegible(vence)}` : ''}` }, c.quien, c.cuando);
  }],
  darDeBaja: [['mover'], (E, d, c) => !c.mias.includes(d.bodega) ? AJENA : !E.productos.some(p => p.id === d.productoId) ? NO_ESTA
    : L.darDeBaja(E, { productoId: d.productoId, bodega: d.bodega, lote: txt(d.lote, 40), vence: txt(d.vence, 10), cantidad: txt(d.cantidad, 30), motivo: txt(d.motivo, 60) }, c.quien, c.cuando)],
  rebajar: [['productos'], (E, d, c) => !c.mias.includes(d.bodega) ? AJENA : !E.productos.some(p => p.id === d.productoId) ? NO_ESTA
    : L.rebajar(E, { productoId: d.productoId, bodega: d.bodega, lote: txt(d.lote, 40), vence: txt(d.vence, 10), precio: txt(d.precio, 30) }, c.quien, c.cuando)],

  // ---------- clientes ----------
  anotarEncargo: [['vender'], (E, d, c) => !c.mias.includes(d.bodega) ? AJENA
    : C.anotarEncargo(E, { cliente: txt(d.cliente, 80), telefono: txt(d.telefono, 30), correo: txt(d.correo, 80), productoId: d.productoId, bodega: d.bodega, cantidad: txt(d.cantidad, 30),
      precio: txt(d.precio, 30), pago: d.pago, plazo: Math.min(365, Math.max(0, Math.round(Number(d.plazo) || 0))) }, c.quien, c.cuando)],
  entregarApartado: [['mover', 'vender'], (E, d, c) => {
    if (!apartadoMio(E, c, d.id)) return NO_ESTA;
    return L.entregarApartado(E, d.id, c.quien, c.cuando, d.precio == null ? null : L.numero(txt(d.precio, 30)));
  }],
  liberarApartado: [['mover', 'vender'], (E, d, c) => apartadoMio(E, c, d.id) ? L.liberarApartado(E, d.id, c.quien, c.cuando) : NO_ESTA],
  marcarPago: [['vender', 'mover'], (E, d, c) => !cuentaMia(E, c, d.cuentaId) ? NO_ESTA : C.marcarPago(E, d.cuentaId, c.quien, c.cuando,
    { monto: d.monto === undefined ? undefined : txt(d.monto, 30), metodo: txt(d.metodo, 30), nota: txt(d.nota, 120) })],
  deshacerPago: [['vender', 'plata'], (E, d, c) => cuentaMia(E, c, d.cuentaId) ? C.deshacerPago(E, d.cuentaId, c.quien, c.cuando, txt(d.abono, 40)) : NO_ESTA],
  nuevoCliente: [['vender'], (E, d) => C.nuevoCliente(E, { nombre: txt(d.nombre, 80), telefono: txt(d.telefono, 30), correo: txt(d.correo, 80) })],
  editarCliente: [['vender'], (E, d) => E.clientes.some(x => x.id === d.clienteId) ? C.editarCliente(E, d.clienteId, d) : NO_ESTA],
  anotarAviso: [[], (E, d, c) => E.clientes.some(x => x.id === d.clienteId) ? C.anotarAviso(E, d.clienteId, c.quien, c.cuando) : NO_ESTA],
  respuestaCobro: [['vender', 'mover'], (E, d, c) => E.clientes.some(x => x.id === d.clienteId)
    ? C.anotarRespuesta(E, d.clienteId, { tipo: txt(d.tipo, 20), fecha: txt(d.fecha, 10), nota: txt(d.nota, 120) }, c.quien, c.cuando) : NO_ESTA],

  // ---------- pedidos y proveedores ----------
  /** Desde «Pedir» de un producto: si ya hay uno abierto se abre ese. */
  pedir: [['pedir', 'enviar'], (E, d, c) => {
    if (!c.mias.includes(d.bodega)) return AJENA;
    if (!E.productos.some(p => p.id === d.productoId)) return NO_ESTA;
    let o = L.pedidoAbierto(E, d.productoId, d.bodega);
    if (!o) { o = L.armarPedido(E, d.productoId, d.bodega); anotar(c, o, 'pidió'); E.pedidos.push(o); }
    return { id: o.id };
  }],
  /** Quien no arma pedidos le avisa a compras. */
  solicitar: [[], (E, d, c) => {
    const p = E.productos.find(p => p.id === d.productoId), n = Math.round(Number(d.cantidad) || 0), nota = txt(d.nota, 120).trim();
    if (!p) return NO_ESTA;
    if (!c.mias.includes(d.bodega)) return AJENA;
    if (n < 1 || n > 1e7) return 'Pon cuántos necesitas.';
    const numero = L.siguienteNumero(E);
    const o = { id: 'o' + numero, numero, proveedorId: p.proveedorId ?? null, bodega: d.bodega, estado: 'aprobar', llega: '', propuesta: null, mensajes: [], historia: [], pidio: c.quien,
      lineas: [{ productoId: p.id, cantidad: n, costo: p.costo }] };
    o.texto = L.textoPedido(E, o) + (nota ? `\n${nota}` : '');
    anotar(c, o, 'pidió aprobación', nota);
    E.pedidos.push(o);
    return { id: o.id };
  }],
  nuevoEnvio: [['pedir', 'enviar'], (E, d, c) => {
    if (!c.mias.includes(d.bodega)) return AJENA;
    const tipo = d.tipo === 'consulta' ? 'consulta' : 'pedido';
    const cantidades = Object.fromEntries(Object.entries(d.cantidades ?? {}).filter(([id]) => E.productos.some(p => p.id === id)).map(([id, n]) => [id, Math.min(1e7, Math.max(0, Math.round(Number(n) || 0)))]));
    const r = L.nuevoEnvio(E, { proveedorId: d.proveedorId, bodega: d.bodega, tipo, cantidades, pregunta: txt(d.pregunta) });
    if (r.error) return r;
    const o = r.pedido, texto = txt(d.texto, 4000).trim(), asunto = txt(d.asunto, 120).trim() || L.nombrePedido(o);
    if (!texto) return 'El mensaje está vacío.';
    L.quedanDe(E, o);
    anotar(c, o, tipo === 'consulta' ? 'preguntó' : 'pidió');
    const sale = L.puedeEnviar(E, c.yo, tipo === 'consulta' ? 0 : L.totalPedido(o));
    if (sale) {
      o.mensajes.push(mensaje(c, texto, { asunto }));
      o.estado = 'enviado';
      anotar(c, o, 'envió');
      envio(E, c, o);
    } else {
      Object.assign(o, { texto, asunto, pidio: c.quien, estado: 'aprobar' });
      anotar(c, o, 'pidió aprobación');
    }
    E.pedidos.push(o);
    return { id: o.id, enviado: sale };
  }],
  cambiarLinea: [['pedir', 'enviar'], (E, d, c) => {
    const l = Number.isInteger(d.linea) ? pedido(E, c, d.pedidoId, ['borrador', 'aprobar'])?.lineas[d.linea] : null;
    if (!l) return NO_ESTA;
    l.cantidad = Math.min(1e7, Math.max(1, Math.round(Number(d.cantidad) || 0)));
    pedido(E, c, d.pedidoId).texto = '';
  }],
  elegirProveedor: [['pedir', 'enviar'], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId, ['borrador', 'aprobar']);
    if (!o) return NO_ESTA;
    o.proveedorId = E.proveedores.some(v => v.id === d.proveedorId) ? d.proveedorId : null;
    for (const l of o.lineas) { const p = E.productos.find(p => p.id === l.productoId); if (p) p.proveedorId = o.proveedorId; }
  }],
  editarTexto: [['pedir', 'enviar'], (E, d, c) => { const o = pedido(E, c, d.pedidoId, ['borrador', 'aprobar']); if (!o) return NO_ESTA; o.texto = txt(d.texto, 4000); }],
  enviarPedido: [['enviar'], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId, ['borrador', 'aprobar']);
    if (!o) return NO_ESTA;
    if (!L.puedeEnviar(E, c.yo, L.totalPedido(o))) return 'Pasa de tu tope: lo tiene que enviar alguien más.';
    if (!o.proveedorId) return 'Elige el proveedor.';
    const texto = (o.estado === 'aprobar' ? o.texto : txt(d.texto, 4000) || o.texto || '').trim() || L.textoPedido(E, o);
    o.mensajes.push(mensaje(c, texto, o.asunto ? { asunto: o.asunto } : {}));
    o.estado = 'enviado';
    L.quedanDe(E, o);
    anotar(c, o, 'envió');
    envio(E, c, o);
  }],
  pedirAprobacion: [['pedir', 'enviar'], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId, ['borrador']);
    if (!o) return NO_ESTA;
    Object.assign(o, { texto: txt(d.texto, 4000).trim(), pidio: c.quien, estado: 'aprobar' });
    anotar(c, o, 'pidió aprobación');
  }],
  devolverPedido: [['enviar'], (E, d, c) => { const o = pedido(E, c, d.pedidoId, ['aprobar']); if (!o) return NO_ESTA; o.estado = 'borrador'; anotar(c, o, 'devolvió'); }],
  cancelarPedido: [[], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId);
    if (!o) return NO_ESTA;
    if (L.pedidoVivo(o) && !L.puedeCancelar(E, c.yo, o)) return 'No tienes permiso para eso.';
    const avisarle = ['enviado', 'confirmado'].includes(o.estado);
    const error = L.cancelarPedido(E, o, txt(d.motivo, 120), c.quien, c.cuando);
    if (error) return error;
    if (avisarle) o.mensajes.push(mensaje(c, `Buen día. Por favor cancelen ${o.tipo === 'consulta' ? 'la consulta' : 'el pedido'} ${o.numero}. Gracias.`));
  }],
  cerrarConsulta: [['pedir', 'enviar'], (E, d, c) => { const o = pedido(E, c, d.pedidoId); if (!o) return NO_ESTA; L.cerrarConsulta(o, c.quien, c.cuando); }],
  responder: [['enviar'], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId), texto = txt(d.texto, 4000).trim();
    if (!o) return NO_ESTA;
    if (!texto) return 'Escribe el mensaje.';
    o.mensajes.push(mensaje(c, texto));
  }],
  /** Lo que el proveedor contestó por fuera (su correo, WhatsApp, una llamada). */
  anotarRespuesta: [['pedir', 'enviar'], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId, ['enviado', 'confirmado']), texto = txt(d.texto, 4000).trim();
    if (!o) return NO_ESTA;
    if (!texto) return 'Escribe lo que te contestó.';
    o.mensajes.push({ de: 'prov', texto, fecha: c.cuando.fecha, hora: c.cuando.hora, anotadoPor: c.quien });
    o.estado = 'confirmado';
    anotar(c, o, 'anotó la respuesta');
  }],
  /** Solo en la demostración: una respuesta inventada para ver cómo llega un correo. */
  simularRespuesta: [['pedir', 'enviar'], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId);
    if (!o) return NO_ESTA;
    const buscar = id => E.productos.find(p => p.id === id);
    const consulta = o.tipo === 'consulta', ya = o.mensajes.filter(m => m.de === 'prov').length;
    const suyos = consulta ? E.productos.filter(p => p.proveedorId === o.proveedorId).slice(0, 4).map(p => ({ productoId: p.id, cantidad: 10, costo: p.costo })) : o.lineas;
    let texto, precio = null;
    if (consulta) texto = 'Buen día. Sí tenemos disponible y podemos entregar el jueves. Le adjunto la cotización.';
    else if (!ya) {
      precio = Math.round(o.lineas[0].costo * 107) / 100;
      texto = `Con gusto. Se lo llevamos el jueves. ${buscar(o.lineas[0].productoId).nombre} sube a $${precio.toFixed(2)}.`;
    } else texto = 'Ya sale su pedido. Le adjunto la factura.';
    const tipo = !consulta && ya ? 'factura' : 'cotizacion';
    const adjunto = { tipo, nombre: `${tipo === 'factura' ? 'Factura' : 'Cotizacion'}-${o.numero}.pdf`,
      lineas: suyos.map((l, i) => ({ nombre: buscar(l.productoId).nombre, cantidad: l.cantidad, costo: i === 0 && precio ? precio : l.costo })) };
    o.mensajes.push({ de: 'prov', fecha: c.cuando.fecha, hora: c.cuando.hora, texto, ...(suyos.length ? { adjuntos: [adjunto] } : {}) });
    const leido = L.leerRespuesta(texto);
    o.estado = 'confirmado';
    o.llega = consulta ? '' : leido.llega || o.llega;
    if (!consulta && leido.precio && leido.precio !== o.lineas[0].costo) o.propuesta = { productoId: o.lineas[0].productoId, costo: leido.precio };
  }],
  aceptarPrecio: [['enviar'], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId), l = o?.lineas.find(l => l.productoId === o.propuesta?.productoId);
    if (!l) return NO_ESTA;
    l.costo = o.propuesta.costo;
    o.propuesta = null;
  }],
  dejarPrecio: [['enviar'], (E, d, c) => { const o = pedido(E, c, d.pedidoId); if (!o) return NO_ESTA; o.propuesta = null; }],
  recibirPedido: [['mover'], (E, d, c) => {
    const o = pedido(E, c, d.pedidoId, ['enviado', 'confirmado']);
    if (!o || o.tipo === 'consulta') return NO_ESTA;
    const lotes = Object.fromEntries(o.lineas.map(l => [l.productoId, { vence: fechaOk(d.lotes?.[l.productoId]?.vence), lote: txt(d.lotes?.[l.productoId]?.lote, 40).trim() }]));
    L.recibir(E, o, c.quien, c.cuando, lotes);
  }],
  guardarProveedor: [['pedir', 'enviar'], (E, d) => L.guardarProveedor(E, d.datos ?? {}, d.id ?? null)],
  configurarCorreo: [['equipo'], (E, d) => {
    const bien = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, direccion = txt(d.direccion, 120).trim(), copia = txt(d.copia, 120).trim();
    if (!bien.test(direccion)) return 'Escribe un correo válido.';
    if (copia && !bien.test(copia)) return 'El correo de la copia no es válido.';
    E.correo = { modo: ['enlaza', 'reenvio', 'dominio'].includes(d.modo) ? d.modo : 'enlaza', direccion, copia };
  }],

  // ---------- entregas ----------
  anunciarEntrega: [[], (E, d, c) => {
    const lineas = x => (Array.isArray(x) ? x : []).slice(0, 200).map(l => ({ productoId: l?.productoId, cantidad: txt(l?.cantidad, 30), detalle: txt(l?.detalle, 120),
      ...(Array.isArray(l?.codigos) && { codigos: l.codigos.slice(0, 201).map(x => txt(x, 60)) }) }));
    const comun = { de: txt(d.de, 80), llega: fechaOk(d.llega), nota: txt(d.nota, 300) };
    if (!Array.isArray(d.repartos)) return L.anunciarEntrega(E, { ...comun, bodega: d.bodega, lineas: lineas(d.lineas) }, c.yo, c.cuando);
    return L.anunciarEntregas(E, { ...comun, repartos: d.repartos.slice(0, 100).map(r => ({ bodega: r?.bodega, lineas: lineas(r?.lineas), ...(r?.de !== undefined && { de: txt(r.de, 80) }) })) }, c.yo, c.cuando);
  }],
  marcarVisto: [['mover'], (E, d, c) => {
    if (L.porRecibir(E, c.mias).some(x => x.clase === d.clase && x.id === d.id)) L.marcarVisto(E, d.clase, d.id, c.yo.correo);
  }],
  recibirConRevision: [['mover'], (E, d, c) => {
    if (!L.porRecibir(E, c.mias).some(x => x.clase === d.clase && x.id === d.id)) return 'Eso ya se recibió.';
    const llegaron = Object.fromEntries(Object.entries(d.llegaron ?? {}).filter(([id]) => E.productos.some(p => p.id === id)).map(([id, n]) => [id, txt(n, 30)]));
    return L.recibirConRevision(E, d.clase, d.id, { llegaron, estado: d.estado, tipo: txt(d.tipo, 60), detalle: txt(d.detalle, 500), fotos: fotosDe(d.fotos) }, c.quien, c.cuando);
  }],
  cancelarEntrega: [[], (E, d, c) => {
    if (!L.puedeAvisar(E, c.yo)) return 'No tienes permiso para eso.';
    const a = (E.entregas ?? []).find(a => a.id === d.id);
    if (a && !c.mias.includes(a.bodega) && a.quien !== c.quien) return AJENA;
    return L.cancelarEntrega(E, d.id, c.quien, c.cuando);
  }],

  // ---------- avisos al encargado ----------
  avisarEncargado: [[], (E, d, c) => !c.mias.includes(d.bodega) ? AJENA
    : L.avisarEncargado(E, { bodega: d.bodega, productoId: E.productos.some(p => p.id === d.productoId) ? d.productoId : null, texto: txt(d.texto, 300) }, c.quien, c.cuando)],
  atenderAviso: [['pedir', 'enviar', 'ajustar', 'equipo'], (E, d, c) => (E.avisos ?? []).some(a => a.id === d.id && c.mias.includes(a.bodega)) ? L.atenderAviso(E, d.id, c.quien) : NO_ESTA],

  // ---------- incidentes ----------
  reportarIncidente: [[], (E, d, c) => !c.mias.includes(d.bodega) ? AJENA
    : L.reportarIncidente(E, { tipo: txt(d.tipo, 60), bodega: d.bodega, productoId: d.productoId || null, cantidad: txt(d.cantidad, 30), detalle: txt(d.detalle, 600),
      urgente: d.urgente === true, fotos: fotosDe(d.fotos) }, c.quien, c.cuando)],
  cambiarIncidente: [[], (E, d, c) => {
    if (!L.puedeResolver(E, c.yo)) return 'No tienes permiso para eso.';
    if (!['nuevo', 'revisando', 'resuelto', 'anulado'].includes(d.estado) || !(E.incidentes ?? []).some(i => i.id === d.id && c.mias.includes(i.bodega))) return NO_ESTA;
    const devolver = d.devolver === true;
    if (devolver && !L.puede(E, c.yo, 'mover')) return 'No tienes permiso para mover el inventario.';
    return L.cambiarIncidente(E, d.id, { estado: d.estado, nota: txt(d.nota, 200), motivo: txt(d.motivo, 10), devolver }, c.quien, c.cuando);
  }],
  descontarIncidente: [['mover'], (E, d, c) => {
    if (!L.puedeResolver(E, c.yo)) return 'No tienes permiso para eso.';
    return (E.incidentes ?? []).some(i => i.id === d.id && c.mias.includes(i.bodega)) ? L.descontarIncidente(E, d.id, c.quien, c.cuando) : NO_ESTA;
  }],

  // ---------- metas ----------
  ponerMeta: [['metas'], (E, d) => !['dia', 'mes'].includes(d.tipo) || (d.para !== '' && !E.bodegas.includes(d.para)) ? NO_ESTA : L.ponerMeta(E, d.tipo, d.para, d.niveles ?? {})],
  guardarMetas: [['metas'], (E, d) => {
    const solo = tipo => Object.fromEntries(Object.entries(d.nuevas?.[tipo] ?? {}).filter(([b]) => b === '' || E.bodegas.includes(b)));
    return L.guardarMetas(E, { dia: solo('dia'), mes: solo('mes') });
  }],

  // ---------- cotizaciones ----------
  guardarCotizacion: [['vender'], (E, d, c) => {
    Q.completarCotizaciones(E);
    if (!c.mias.includes(d.bodega) || (d.id && !E.cotizaciones.some(q => q.id === d.id && c.mias.includes(q.bodega)))) return AJENA;
    return Q.guardarCotizacion(E, { id: txt(d.id, 20) || null, cliente: txt(d.cliente, 80), telefono: txt(d.telefono, 30), bodega: d.bodega, validez: d.validez, nota: txt(d.nota, 300),
      lineas: (Array.isArray(d.lineas) ? d.lineas : []).slice(0, 100).map(l => ({ productoId: l?.productoId, cantidad: txt(l?.cantidad, 30), precio: txt(l?.precio, 30) })) }, c.quien, c.cuando);
  }],
  venderCotizacion: cotizada((E, d, c) => Q.venderCotizacion(E, d.cotizacionId, { entregar: d.entregar === true, pago: d.pago === 'credito' ? 'credito' : 'contado',
    plazo: Math.min(365, Math.max(0, Math.round(Number(d.plazo) || 0))) }, c.quien, c.cuando)),
  descartarCotizacion: cotizada((E, d, c) => Q.descartarCotizacion(E, d.cotizacionId, c.quien, c.cuando)),
  marcarEnviada: cotizada((E, d, c) => Q.marcarEnviada(E, d.cotizacionId, c.quien, c.cuando)),

  // ---------- dinero ----------
  guardarCuentaBanco: banco((E, d, c) => D.guardarCuenta(E, { id: d.id, nombre: txt(d.nombre, 40), tipo: d.tipo, inicial: txt(d.inicial, 30), desde: fechaOk(d.desde), recibe: Array.isArray(d.recibe) ? d.recibe : [] }, c.quien, c.cuando)),
  anotarMovimiento: banco((E, d, c) => D.anotarMovimiento(E, { cuentaId: d.cuentaId, tipo: d.tipo === 'gasto' ? 'gasto' : 'entrada', categoria: d.categoria, monto: txt(d.monto, 30),
    concepto: txt(d.concepto, 120), fecha: fechaOk(d.fecha), lineaId: txt(d.lineaId, 20) || undefined }, c.quien, c.cuando)),
  traspasar: banco((E, d, c) => D.traspasar(E, { de: d.de, a: d.a, monto: txt(d.monto, 30), fecha: fechaOk(d.fecha), concepto: txt(d.concepto, 120) }, c.quien, c.cuando)),
  anularMovimiento: banco((E, d, c) => D.anularMovimiento(E, d.id, c.quien, c.cuando)),
  cerrarDia: banco((E, d, c) => D.cerrarDia(E, { fecha: fechaOk(d.fecha), nota: txt(d.nota, 160),
    montos: Object.fromEntries(C.METODOS.map(m => [m, txt(d.montos?.[m], 30)])) }, c.quien, c.cuando)),
  pagarProveedor: banco((E, d, c) => D.pagarProveedor(E, { pedidoId: d.pedidoId, cuentaId: d.cuentaId, monto: txt(d.monto, 30), fecha: fechaOk(d.fecha) }, c.quien, c.cuando)),
  unirLinea: banco((E, d) => D.unirLinea(E, d.lineaId, txt(d.movId, 40))),
  separarLinea: banco((E, d) => D.separarLinea(E, d.lineaId)),
  quitarLinea: banco((E, d) => D.quitarLinea(E, d.lineaId)),

  // ---------- equipo (las reglas de quién puede a quién están en logica.js) ----------
  invitar: [['equipo'], (E, d, c) => L.invitar(E, c.yo, txt(d.correo, 80), d.rango, Array.isArray(d.bodegas) ? d.bodegas : null, txt(d.nombre, 80))],
  cancelarInvitacion: [['equipo'], (E, d, c) => {
    const i = E.invitaciones.find(i => i.correo === d.correo);
    if (!i) return NO_ESTA;
    if (!L.puedeAsignar(E, c.yo, E.rangos.find(r => r.id === i.rango))) return 'No puedes cancelar esa invitación.';
    E.invitaciones = E.invitaciones.filter(x => x !== i);
  }],
  editarPersona: [['equipo'], (E, d, c) => L.editarPersona(E, c.yo, d.correo, d.rango, Array.isArray(d.bodegas) ? d.bodegas : null)],
  quitarPersona: [['equipo'], (E, d, c) => L.quitarPersona(E, c.yo, d.correo)],
  aprobarSolicitud: [['equipo'], (E, d, c) => L.aprobarSolicitud(E, c.yo, d.correo, d.rango, Array.isArray(d.bodegas) ? d.bodegas : null)],
  rechazarSolicitud: [['equipo'], (E, d) => { E.solicitudes = E.solicitudes.filter(s => s.correo !== d.correo); }],
  aceptarInvitacion: [['equipo'], (E, d) => L.aceptarInvitacion(E, txt(d.correo, 80))],
  pedirEntrar: [[], (E, d) => L.pedirEntrar(E, txt(d.nombre, 80), txt(d.correo, 80))],
  crearRango: [[], (E, d, c) => L.crearRango(E, c.yo, txt(d.nombre, 30))],
  cambiarPermiso: [[], (E, d, c) => L.PERMISOS.some(([p]) => p === d.permiso) ? L.cambiarPermiso(E, c.yo, d.rango, d.permiso, d.activo === true) : NO_ESTA],
  cambiarTope: [[], (E, d, c) => L.cambiarTope(E, c.yo, d.rango, txt(d.valor, 30))],
  borrarRango: [[], (E, d, c) => L.borrarRango(E, c.yo, d.rango)],
  cambiarDominio: [[], (E, d, c) => L.cambiarDominio(E, c.yo, txt(d.dominio, 100))],

  // ---------- POS de bodega: su gente, sus tablets y sus documentos ----------
  guardarEmpleado: [['equipo'], (E, d, c) => !puedeConEse(E, c, txt(d.id, 30), txt(d.rol, 10)) ? DE_ENCARGADO
    : G.guardarEmpleado(E, c.yo, { id: txt(d.id, 30) || null, nombre: txt(d.nombre, 60), puesto: txt(d.puesto, 40), rol: txt(d.rol, 10),
      bodegas: Array.isArray(d.bodegas) ? d.bodegas.map(b => txt(b, 40)) : null, pin: txt(d.pin, 12), usuario: txt(d.usuario, 30) })],
  activarEmpleado: [['equipo'], (E, d, c) => puedeConEse(E, c, txt(d.id, 30)) ? G.activarEmpleado(E, c.yo, txt(d.id, 30), d.activo === true) : DE_ENCARGADO],
  asignarBodega: [['equipo'], (E, d, c) => puedeConEse(E, c, txt(d.id, 30)) ? G.asignarBodega(E, c.yo, txt(d.id, 30), txt(d.bodega, 40), d.dentro === true) : DE_ENCARGADO],
  permisoPos: [['equipo'], (E, d, c) => !L.puede(E, c.yo, 'ajustar') ? 'Los roles del POS los cambia quien puede ajustar el inventario.' : G.permisoPos(E, c.yo, txt(d.rol, 10), txt(d.permiso, 20), d.activo === true)],
  desconectarTablet: [['equipo'], (E, d, c) => G.desconectarTablet(E, c.yo, txt(d.id, 30))],
  guardarArea: [['productos', 'equipo'], (E, d, c) => {
    const bodega = txt(d.bodega, 40), area = txt(d.area, 40).trim();
    if (!c.mias.includes(bodega)) return AJENA;
    if (!area) return 'Escribe el nombre del área.';
    const lista = (G.completarPos(E).areas[bodega] ?? []);
    if (d.quitar === true) { E.areas[bodega] = lista.filter(x => x !== area); return; }
    if (!lista.includes(area)) E.areas[bodega] = [...lista, area].slice(0, 200);
  }],
  anularDocumento: [['ajustar'], (E, d, c) => {
    const doc = G.completarPos(E).documentos.find(x => x.id === d.id && c.mias.includes(x.bodega));
    return doc ? P.anular(E, doc, txt(d.motivo, 80), c.quien, c.cuando) : NO_ESTA;
  }],
  cerrarPendiente: [['pedir', 'enviar', 'ajustar'], (E, d, c) => !c.mias.includes(d.bodega) ? AJENA
    : P.cerrarPendiente(G.completarPos(E), txt(d.clase, 20), txt(d.id, 60), d.bodega, c.quien, c.cuando)],

  // ---------- importar ----------
  importar: [[], (E, d, c) => {
    const tipo = Object.hasOwn(IMPORTA, d.tipo) ? IMPORTA[d.tipo] : null, x = filasLimpias(d);
    if (!tipo || !x) return 'No pude importar ese archivo.';
    if (d.tipo === 'extracto' ? !D.veBanco(E, c.yo) : !L.puede(E, c.yo, tipo[0]) && !L.puede(E, c.yo, 'importar')) return 'No tienes permiso para importar.';
    const [r, uno, varios] = tipo[1](E, c, x, { rango: txt(d.defecto?.rango, 10), bodega: txt(d.defecto?.bodega, 40), cuentaId: txt(d.defecto?.cuentaId, 20) });
    if (!r.listos.length) return 'No hay nada que importar.';
    const cuantos = `${r.listos.length.toLocaleString('en-US')} ${r.listos.length === 1 ? uno : varios}`;
    L.registrar(E, { tipo: 'importar', frase: `importó ${cuantos}` }, c.quien, c.cuando);
    return { cuantos };
  }],
};

/** Las que inventan cosas o se saltan la contraseña: en una empresa de verdad no existen. */
export const SOLO_DEMO = new Set(['simularRespuesta', 'aceptarInvitacion', 'pedirEntrar']);

/** Hace una acción a nombre de `persona`. Devuelve `{ error }` o el resultado; los datos se cambian en `E`. */
export function ejecutar(E, persona, nombre, datos, cuando) {
  if (!Object.hasOwn(ACCIONES, nombre)) return { error: 'Eso no se puede hacer.' };
  const [permisos, hacer] = ACCIONES[nombre];
  if (permisos.length && !permisos.some(p => L.puede(E, persona, p))) return { error: 'No tienes permiso para eso.' };
  const quien = L.firma(E, persona), antes = B.seAnota(nombre) ? B.fotoDe(E, nombre, datos) : null;
  const r = hacer(E, datos ?? {}, { yo: persona, quien, cuando, mias: L.bodegasDe(E, persona) });
  if (typeof r === 'string') return { error: r };
  if (r?.error) return { error: r.error };
  if (antes) {
    const bodega = E.bodegas.includes(datos?.bodega) ? datos.bodega : '';
    for (const { texto, tipo = 'config', plata } of B.anotaciones(nombre, antes, E, datos, { PERMISOS: L.PERMISOS, PERMISOS_POS: G.PERMISOS_POS }, r))
      L.registrar(E, { tipo, bodega, frase: texto, plata }, quien, cuando);
  }
  return { ...r };
}
