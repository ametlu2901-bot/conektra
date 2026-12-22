// Enlaza Cuentas — datos: parte «llego» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { banco } from './banco.js?v=7aee1577';
import { archivarDoc, bandeja } from './bandeja.js?v=7aee1577';
import { cliente, hoyPanama } from './base.js?v=7aee1577';
import { porCobrar } from './clientes.js?v=7aee1577';
import { cuentasBancarias } from './conciliacion.js?v=7aee1577';
import { notas } from './notas.js?v=7aee1577';
import { pagos, porPagar } from './proveedores.js?v=7aee1577';
// ------------------------------------------------------------------ demostración: lo que «llegó al correo» hoy
// Como si la IA ya hubiera leído cada documento: pasan por la misma decisión (destino.js) que en el servidor.
export function llegadasDemo() {
  const hoy = hoyPanama(), deber = porCobrar().find(x => x.saldo > 50), factura = porPagar().find(x => x.saldo > 20), cuenta = cuentasBancarias()[0];
  const llegar = (archivo, remitente, doc) => { try { archivarDoc(archivo, doc, { visto: false, origen: 'correo', remitente }); } catch (e) { console.warn('demo', e); } };
  if (deber) llegar('Comprobante ACH.pdf', 'pagos@' + (deber.venta.cliente || 'cliente').toLowerCase().replace(/[^a-z]+/g, '') + '.com', { tipo: 'pago_cliente', confianza: 'alta', resumen: `Transferencia de ${deber.venta.cliente}`, pagos: [{ fecha: hoy, cliente: deber.venta.cliente, monto: deber.saldo, forma: 'transferencia', referencia: '4471029', factura: deber.venta.numero_factura || '' }] });
  if (factura) llegar('Nota de crédito NC-0318.pdf', 'facturacion@proveedor.com', { tipo: 'nota_credito', confianza: 'alta', resumen: `Nota de crédito de ${factura.gasto.proveedor}`, notas: [{ fecha: hoy < factura.gasto.fecha ? factura.gasto.fecha : hoy, proveedor: factura.gasto.proveedor, proveedor_ruc: factura.gasto.proveedor_ruc || '', numero: 'NC-0318', factura: factura.gasto.numero_factura || '', monto: Math.min(20, factura.saldo), itbms: 0, motivo: 'Producto dañado devuelto' }] });
  llegar('Planilla CSS noviembre.pdf', 'sipe@css.gob.pa', { tipo: 'planilla', confianza: 'alta', resumen: 'Planilla de la CSS (SIPE) del mes pasado' });
  if (cuenta) { const ult = banco().filter(m => m.cuenta_id === cuenta.id).slice(-2);
    llegar('Estado de cuenta.pdf', 'estados@banco.com', { tipo: 'extracto_banco', confianza: 'alta', resumen: `Extracto de ${cuenta.nombre}`, banco: cuenta.banco || 'Banco', cuenta: cuenta.ultimos4 || '', movimientos: [...ult.map(m => ({ fecha: m.fecha, descripcion: m.descripcion, monto: m.monto, referencia: m.referencia || '' })), { fecha: hoy, descripcion: 'CARGO MANEJO DE CUENTA', monto: -5, referencia: '' }] }); }
  llegar('Cotización vitrina.pdf', 'ventas@vitrinas.com', { tipo: 'otro', confianza: 'media', resumen: 'Cotización de una vitrina refrigerada (no es factura)' });
  // y una factura de compra que se registró sola sin que la vieras
  const solo = bandeja().find(b => b.estado === 'registrado' && b.automatico && (b.tipo ?? 'factura_compra') === 'factura_compra'); if (solo) solo.visto = false;
}
