// Enlaza Cuentas — datos: parte «bandeja» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { decidir, textoAviso } from '../destino.js?v=df613498';
import { candidatoBanco, revisar } from '../revision.js?v=969d5a54';
import { agregarMovimientos, banco, cuadrar } from './banco.js?v=fe0471e6';
import { D, cliente, correoUsuario, enSupabase, escribir, guardar, modo, nid, permisos, sb, uuid } from './base.js?v=fe0471e6';
import { cobranzas, porCobrar, registrarCobro } from './clientes.js?v=fe0471e6';
import { cuentasBancarias } from './conciliacion.js?v=fe0471e6';
import { agregarGastos, agregarVentas, anularGasto, cierres, gastos, gastosConApertura, mesCerrado, ventas, ventasConApertura } from './movimientos.js?v=fe0471e6';
import { notas, registrarNota } from './notas.js?v=fe0471e6';
import { pagos, porPagar, registrarPago } from './proveedores.js?v=fe0471e6';
// ------------------------------------------------------------------ quién manda facturas (migración 034)
// Solo lo que llega de estos correos (o del dueño y su contador) lo lee la IA; lo demás queda para revisar a mano.
export const remitentes = () => D?.remitentes ?? [];
const CORREO_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export function agregarRemitente(correo, nombre = '') {
  correo = String(correo ?? '').trim().toLowerCase(); nombre = String(nombre ?? '').trim().slice(0, 80);
  if (!CORREO_RE.test(correo) || correo.length > 120) return { error: 'Escribe un correo válido.' };
  if (remitentes().some(r => r.correo === correo)) return { ya: true };
  (D.remitentes ??= []).push({ correo, nombre }); D.remitentes.sort((a, b) => a.correo.localeCompare(b.correo));
  enSupabase(escribir('cuadre_remitentes').upsert({ negocio_id: nid(), correo, nombre }, { onConflict: 'negocio_id,correo' })); guardar(); return { ok: true };
}
export function quitarRemitente(correo) {
  D.remitentes = remitentes().filter(r => r.correo !== correo);
  enSupabase(escribir('cuadre_remitentes').delete().eq('negocio_id', nid()).eq('correo', correo)); guardar();
}
/** Al aprobar algo que llegó de un correo nuevo, ese correo pasa a la lista: las siguientes se leen solas. */
function aprenderRemitente(f, nombre = '') {
  if (f?.origen === 'correo' && f.remitente && (f.avisos ?? []).some(a => a.tipo === 'remitente')) agregarRemitente(f.remitente, nombre);
}
// ------------------------------------------------------------------ bandeja automática de facturas
// Lo que llega se revisa contra lo que ya hay. Lo del correo siempre espera a que una persona lo apruebe (un remitente se
// falsifica); de lo que se sube aquí, lo claro se registra solo y lo dudoso queda por revisar.
export const bandeja = () => D?.bandeja ?? [];
export const porRevisar = () => bandeja().filter(b => b.estado === 'para_revisar');
/** El código que mandó Gmail para confirmar el reenvío (vale unas horas; después ya no se muestra). */
export const confirmacionGmail = () => { const c = D?.confirmacion; return c?.confirmacion_codigo && Date.now() - new Date(c.confirmacion_el) < 2 * 86400000 ? { codigo: c.confirmacion_codigo, cuenta: c.confirmacion_cuenta || '', el: c.confirmacion_el } : null; };
export const direccionFacturas = () => D?.buzon ? `facturas-${D.buzon}@correo.enlazastudio.com` : '';
const datosRevision = () => ({ gastos: gastos(), banco: banco(), cierres: cierres() });
/** Vuelve a revisar con lo que hay ahora (otra factura pudo registrarse después). */
export const revisarDeNuevo = g => revisar(g, datosRevision());
function guardarFila(f, nueva = false) {
  if (nueva) { D.bandeja.unshift(f); enSupabase(escribir('bandeja').insert({ ...f, negocio_id: nid() })); }
  else enSupabase(escribir('bandeja').update({ estado: f.estado, automatico: f.automatico, gasto: f.gasto, avisos: f.avisos, gasto_id: f.gasto_id, datos: f.datos ?? null, registro_id: f.registro_id ?? null }).eq('id', f.id));
  guardar();
}
export function registrar(g) {
  const [nuevo] = agregarGastos([g]); if (!nuevo) return null;
  // solo lo que se pagó por el banco: a crédito todavía no salió dinero; en efectivo salió de la caja
  const porBanco = nuevo.forma !== 'credito' && nuevo.forma !== 'efectivo';
  const mov = porBanco && permisos().contabilidad ? candidatoBanco(nuevo, banco()) : null; if (mov) cuadrar(mov.id, 'gasto', nuevo.id);
  return nuevo;
}
/** Facturas leídas de un archivo subido: cada una se revisa; las claras se registran solas. */
async function subirOriginal(file) {
  if (modo !== 'real' || !file) return null;
  // PDF y fotos como son; XML, CSV y demás texto se guardan como texto plano (es lo que admite el depósito)
  const tipo = /^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type) ? file.type : /\.(xml|txt|csv|tsv|json|html?|md)$/i.test(file.name) ? 'text/plain' : null;
  if (!tipo) return null;
  const r = `${nid()}/${uuid()}-${String(file.name).normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80)}`;
  const { error } = await sb.storage.from('cuadre-documentos').upload(r, tipo === file.type ? file : new Blob([file], { type: tipo }), { contentType: tipo });
  return error ? null : r;
}
export async function aLaBandeja(archivo, leidos, file = null, ruta = undefined) {
  if (ruta === undefined) ruta = await subirOriginal(file);
  const base = { origen: 'subido', remitente: correoUsuario() || '', asunto: '', archivo: String(archivo).slice(0, 160), ruta, nota: '', recibido: new Date().toISOString(), visto: true };
  if (!leidos.length) { guardarFila({ id: uuid(), ...base, estado: 'error', automatico: false, gasto: null, avisos: [], gasto_id: null, nota: 'No encontramos una factura en este archivo.' }, true); return { solos: 0, revisar: 0 }; }
  let solos = 0, revisarN = 0;
  for (const leido of leidos) {
    const r = revisarDeNuevo(leido), nuevo = r.seguro ? registrar(r.sugerido) : null;
    guardarFila({ id: uuid(), ...base, estado: nuevo ? 'registrado' : 'para_revisar', automatico: !!nuevo, gasto: r.sugerido, avisos: r.avisos, gasto_id: nuevo?.id ?? null }, true);
    nuevo ? solos++ : revisarN++;
  }
  return { solos, revisar: revisarN };
}
// ---- cualquier documento (extracto, factura de venta, pago de un cliente, nota de crédito, planilla): destino.js decide
const ctxDestino = () => {
  const deuda = new Map(porPagar().map(x => [x.gasto.id, x.saldo])), clienteDe = new Map(ventasConApertura().map(v => [v.id, v.cliente]));
  return { cuentas: cuentasBancarias(), movs: banco(), cierres: cierres(), ventas: ventasConApertura(),
    facturas: gastosConApertura().map(g => ({ ...g, saldo: g.forma === 'credito' ? deuda.get(g.id) ?? 0 : 0 })),
    notas: notas().map(n => ({ ref_id: n.ref_id, numero: n.numero })),
    pagosProv: (() => { const prov = new Map(gastosConApertura().map(g => [g.id, g.proveedor])); return pagos().map(p => ({ fecha: p.fecha, monto: p.monto, nota: p.nota, proveedor: prov.get(p.gasto_id) ?? '' })); })(),
    cobros: cobranzas().map(c => ({ fecha: c.fecha, monto: c.monto, nota: c.nota, cliente: clienteDe.get(c.venta_id) ?? '' })),
    porCobrar: porCobrar().map(x => ({ id: x.venta.id, cliente: x.venta.cliente, numero_factura: x.venta.numero_factura ?? '', fecha: x.venta.fecha, saldo: x.saldo })) };
};
/** Registra en su sección lo que se decidió. Devuelve { ok, registro_id } o { error }. */
function ejecutar(tipo, d) {
  if (tipo === 'extracto_banco') { if (!d.cuenta_id) return { error: 'Elige la cuenta del banco.' }; const r = agregarMovimientos(d.movimientos ?? [], d.cuenta_id); return r.nuevos ? { ok: true, registro_id: null } : { error: r.cerrados ? 'Esos movimientos son de un mes cerrado: reábrelo para cargarlos.' : 'Esos movimientos ya estaban cargados.' }; }
  if (tipo === 'factura_venta') { const [v] = agregarVentas([d.venta]); return v ? { ok: true, registro_id: v.id } : { error: 'Revisa la fecha y el monto (o el mes está cerrado).' }; }
  if (tipo === 'pago_cliente') { if (!d.venta_id) return { error: 'Elige qué factura paga.' }; const r = registrarCobro({ venta_id: d.venta_id, fecha: d.pago.fecha, monto: d.pago.monto, forma: d.pago.forma, nota: d.pago.referencia ? `Ref. ${d.pago.referencia}` : '' }); return r.error ? r : { ok: true, registro_id: r.cobranza.id }; }
  if (tipo === 'pago_proveedor') { if (!d.gasto_id) return { error: 'Elige qué factura pagaste.' }; const r = registrarPago({ gasto_id: d.gasto_id, fecha: d.pago.fecha, monto: d.pago.monto, forma: d.pago.forma, nota: d.pago.referencia ? `Ref. ${d.pago.referencia}` : '' }); return r.error ? r : { ok: true, registro_id: r.pago?.id ?? null }; }
  if (tipo === 'nota_credito') { if (!d.ref_id) return { error: 'Elige a qué factura se aplica.' }; const r = registrarNota({ tipo: 'compra', ref_id: d.ref_id, fecha: d.nota.fecha, monto: d.nota.monto, itbms: d.nota.itbms, forma: d.forma || 'credito', numero: d.nota.numero, motivo: d.nota.motivo }); return r.error ? r : { ok: true, registro_id: r.nota.id }; }
  return { error: 'Esto no se registra: guárdalo o descártalo.' };
}
/** Un documento leído por la IA (tipo «auto»): va a su sección si está claro; si no, a la bandeja para revisar. */
export async function aLaBandejaDoc(archivo, doc, file = null) {
  const ruta = await subirOriginal(file);
  if (!doc || doc.tipo === 'factura_compra') return aLaBandeja(archivo, doc?.gastos ?? [], null, ruta);
  return archivarDoc(archivo, doc, { ruta });
}
export function archivarDoc(archivo, doc, { ruta = null, visto = true, origen = 'subido', remitente = null } = {}) {
  const base = { origen, remitente: remitente ?? correoUsuario() ?? '', asunto: '', archivo: String(archivo).slice(0, 160), ruta, nota: '', recibido: new Date().toISOString(), visto, resumen: String(doc.resumen ?? '').slice(0, 300), automatico: false, gasto: null, gasto_id: null };
  let solos = 0, revisarN = 0; const filas = [];
  for (const a of decidir(doc, ctxDestino())) {
    const f = { id: uuid(), ...base, tipo: a.tipo, destino: a.destino, datos: a.datos ?? {}, avisos: a.avisos ?? [], registro_id: null };
    if (a.yaEstaba) { f.estado = 'descartado'; f.nota = 'Ya estaban cargados'; }
    else { const r = a.seguro && origen !== 'correo' && permisos().contabilidad ? ejecutar(a.tipo, a.datos) : null;
      if (r?.ok) { f.estado = 'registrado'; f.automatico = true; f.registro_id = r.registro_id; solos++; }
      else { f.estado = 'para_revisar'; if (r?.error) f.avisos = [...f.avisos, { tipo: 'error', texto: r.error, grave: true }]; revisarN++; } }
    guardarFila(f, true); filas.push(f);
  }
  return { solos, revisar: revisarN, filas };
}
const REPETIDO = { tipo: 'repetida', texto: 'Parece que ya está registrado. Revísalo antes de volver a registrarlo.', grave: true };
const yaAvisado = f => (f.avisos ?? []).some(a => a.tipo === 'repetida');
/** ¿Lo mismo ya entró por otro lado mientras esperaba en la Bandeja? */
function yaRegistrado(tipo, d) {
  const igual = (a, b) => Math.abs(a - b) < 0.005;
  if (tipo === 'factura_venta') return !!d.venta?.numero_factura && ventas().some(v => v.numero_factura === d.venta.numero_factura && igual(v.monto, d.venta.monto));
  if (tipo === 'pago_cliente') return cobranzas().some(c => c.venta_id === d.venta_id && c.fecha === d.pago.fecha && igual(c.monto, d.pago.monto));
  if (tipo === 'pago_proveedor') return pagos().some(p => p.gasto_id === d.gasto_id && p.fecha === d.pago.fecha && igual(p.monto, d.pago.monto));
  if (tipo === 'nota_credito') return !!d.nota?.numero && notas().some(n => n.ref_id === d.ref_id && n.numero === d.nota.numero);
  return false;
}
/** La persona decide lo que la IA no pudo: elige cuenta, factura o forma (elecciones) y se registra; o lo guarda. */
export function aprobarDoc(id, elecciones = {}) {
  const f = bandeja().find(x => x.id === id); if (!f || f.estado !== 'para_revisar') return { error: 'Ya no está por revisar.' };
  if (elecciones.guardar) { f.estado = 'archivado'; guardarFila(f); aprenderRemitente(f); return { ok: true }; }
  const d = { ...(f.datos ?? {}), ...elecciones };
  if (!yaAvisado(f) && yaRegistrado(f.tipo, d)) { f.avisos = [...(f.avisos ?? []), REPETIDO]; guardarFila(f); return { error: 'Parece que ya está registrado. Si es otro, vuelve a tocar el botón.' }; }
  const r = ejecutar(f.tipo, d); if (r.error) return r;
  Object.assign(f, { estado: 'registrado', automatico: false, datos: d, registro_id: r.registro_id }); guardarFila(f);
  return { ok: true };
}
/** Avisos: lo que llegó y todavía no se ha visto (la campana). */
export const sinVer = () => bandeja().filter(b => b.visto === false);
export const avisoDe = textoAviso;
export function marcarVisto(ids = null) {
  const lista = ids ? bandeja().filter(b => ids.includes(b.id) && b.visto === false) : sinVer(); if (!lista.length) return;
  for (const b of lista) b.visto = true;
  enSupabase(escribir('bandeja').update({ visto: true }).in('id', lista.map(b => b.id))); guardar();
}
/** La persona aprueba (con sus cambios): se registra el gasto. */
export function aprobar(id, cambios = {}) {
  const f = bandeja().find(x => x.id === id); if (!f || f.estado !== 'para_revisar' || !f.gasto && !cambios.monto) return { error: 'No hay nada que registrar.' };
  const g = { ...(f.gasto ?? {}), ...cambios };
  if (mesCerrado(g.fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  if (g.negativo && cambios.monto === undefined) return { error: 'Es un crédito o devolución: regístralo como nota de crédito en su factura y descarta este documento.' };
  if (!yaAvisado(f) && revisarDeNuevo(g).repetidaDe) { f.avisos = [...(f.avisos ?? []), REPETIDO]; guardarFila(f); return { error: 'Parece que ya la registraste. Si es otra, regístrala otra vez.' }; }
  const nuevo = registrar(g); if (!nuevo) return { error: 'Revisa la fecha y el monto.' };
  Object.assign(f, { estado: 'registrado', automatico: false, gasto: { ...g, ...nuevo }, gasto_id: nuevo.id }); guardarFila(f); aprenderRemitente(f, nuevo.proveedor);
  return { gasto: nuevo };
}
export function descartar(id) {
  const f = bandeja().find(x => x.id === id); if (!f) return;
  f.estado = 'descartado'; guardarFila(f);
}
/** Lo descartado por error vuelve a donde estaba: «para revisar», o a los que no se pudieron leer. */
export function recuperar(id) {
  const f = bandeja().find(x => x.id === id); if (!f || f.estado !== 'descartado') return false;
  f.estado = !f.gasto && (!f.tipo || f.tipo === 'factura_compra') ? 'error' : 'para_revisar'; guardarFila(f);
  return true;
}
/** Un gasto ya registrado desde la Bandeja que no estaba bien: se borra y vuelve a «para revisar». */
export function deshacer(id) {
  const f = bandeja().find(x => x.id === id); if (!f || f.estado !== 'registrado' || !f.gasto_id) return false;
  if (anularGasto(f.gasto_id, f.automatico ? 'Deshecho desde la bandeja (se había registrado solo)' : 'Deshecho desde la bandeja').error) return false;
  Object.assign(f, { estado: 'para_revisar', automatico: false, gasto_id: null, avisos: revisarDeNuevo(f.gasto).avisos }); guardarFila(f);
  return true;
}
/** El archivo original (enlace firmado por 10 minutos). */
export async function verArchivo(id) {
  const f = bandeja().find(x => x.id === id); if (!f?.ruta) return null;
  if (modo !== 'real') return f.ruta.startsWith('ejemplo/') ? new URL('img/ejemplo-factura.pdf', location.href).href : null;
  const { data } = await sb.storage.from('cuadre-documentos').createSignedUrl(f.ruta, 600);
  return data?.signedUrl ?? null;
}
