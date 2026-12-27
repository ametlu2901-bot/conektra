// Enlaza Cuentas — datos: parte «notas» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { cuadrarSolos, soltarCuadres, trabaDeCuadre } from './banco.js?v=1ff82016';
import { D, centavos, dineroTexto, enSupabase, escribir, guardar, hoyPanama, nid, permisos, sb, uuid } from './base.js?v=1ff82016';
import { FECHA_HECHA, anotar, formaValida, marcarAnulado } from './catalogo.js?v=1ff82016';
import { porCobrar } from './clientes.js?v=1ff82016';
import { mesCerrado } from './movimientos.js?v=1ff82016';
import { porPagar } from './proveedores.js?v=1ff82016';
// ------------------------------------------------------------------ notas de crédito (devoluciones y descuentos)
export const notas = () => (D?.notas ?? []).filter(n => !n.anulado_el);
export const notasDe = refId => notas().filter(n => n.ref_id === refId);
/** La venta o la compra de una nota de crédito. */
export const facturaDe = n => n.tipo === 'venta' ? (D?.ventas ?? []).find(v => v.id === n.ref_id) : (D?.gastos ?? []).find(g => g.id === n.ref_id);
/**
 * Registrar una nota de crédito sobre una venta o una compra. forma 'credito': baja lo que se debe (solo si la factura
 * era a crédito); si no, cómo se devolvió el dinero. El ITBMS sale proporcional si no se escribe.
 */
export function registrarNota({ tipo, ref_id, fecha, monto, itbms, forma, numero = '', motivo = '' }) {
  if (!permisos().contabilidad) return { error: 'Las notas de crédito las registra el dueño o el contador.' };
  const f = (tipo === 'venta' ? D?.ventas : D?.gastos)?.find(x => x.id === ref_id && !x.anulado_el);
  if (!f) return { error: 'No se encontró la factura.' };
  monto = Math.abs(centavos(monto));
  if (!(monto > 0)) return { error: 'Escribe el monto de la nota (con ITBMS).' };
  const ya = notasDe(ref_id).reduce((s, n) => s + n.monto, 0);
  if (monto > f.monto - ya + 0.004) return { error: `Pasa el total de la factura (quedan ${dineroTexto(f.monto - ya)}).` };
  forma = forma === 'credito' ? 'credito' : formaValida(forma);
  if (forma === 'credito') {
    if (f.forma !== 'credito') return { error: 'La factura no era a crédito: indica cómo se devolvió el dinero.' };
    const deuda = (tipo === 'venta' ? porCobrar().find(x => x.venta.id === ref_id) : porPagar().find(x => x.gasto.id === ref_id))?.saldo ?? 0;
    if (monto > deuda + 0.004) return { error: `Pasa lo que falta por ${tipo === 'venta' ? 'cobrar' : 'pagar'} (${dineroTexto(deuda)}). Registra lo demás como devolución de dinero.` };
  }
  if (tipo === 'compra' && (D?.activos ?? []).some(a => a.gasto_id === ref_id && !a.anulado_el)) return { error: 'Con este gasto se registró un activo fijo: anula primero el activo (Libros → Activos fijos).' };
  const iv = itbms === '' || itbms === undefined || itbms === null ? centavos(f.monto ? monto * (f.itbms || 0) / f.monto : 0) : Math.min(Math.abs(centavos(itbms)), monto);
  const quedaItbms = centavos((f.itbms || 0) - notasDe(ref_id).reduce((s, n) => s + (n.itbms || 0), 0));
  if (iv > quedaItbms + 0.01) return { error: `El ITBMS de la nota pasa el de la factura (quedan ${dineroTexto(Math.max(0, quedaItbms))}).` };
  if (fecha === undefined || fecha === null || fecha === '') fecha = hoyPanama() < f.fecha ? f.fecha : hoyPanama();
  if (!FECHA_HECHA.test(fecha)) return { error: 'Pon una fecha válida.' };
  if (fecha < f.fecha) return { error: `La nota no puede ser antes de la factura (${f.fecha}).` };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const n = { id: uuid(), tipo, ref_id, fecha, monto, itbms: iv, forma, numero: String(numero).trim().slice(0, 40), motivo: String(motivo).trim().slice(0, 300) };
  (D.notas ??= []).push(n);
  enSupabase(escribir('notas_credito').insert({ ...n, negocio_id: nid() }));
  anotar('notas_credito', n.id, 'crear', null, { ...n, nombre: tipo === 'venta' ? f.cliente : f.proveedor });
  if (forma !== 'credito' && forma !== 'efectivo') cuadrarSolos();
  guardar(); return { nota: n };
}
export function anularNota(id, motivo) {
  const traba = trabaDeCuadre(id); if (traba) return { error: traba };
  const r = marcarAnulado(D?.notas ?? [], 'notas_credito', id, motivo); if (r.error) return r;
  soltarCuadres(id);
  guardar(); return r;
}
