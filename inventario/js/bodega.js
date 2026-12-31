// Mensaje al encargado, desde el panel. Lo de bodega (recibir, contar, trasladar…) se hace en el POS (pos/).
import { dialogo, avisar, hacer, mia, producto, esc } from './ui.js?v=116';

/** Quien no pide al proveedor le escribe al encargado, con o sin un producto. */
export function escribirAlEncargado({ productoId = '', bodega = mia().bodegas[0] } = {}) {
  const p = productoId ? producto(productoId) : null;
  const sugerido = p ? `${p.stock[bodega] ? 'Se está acabando' : 'Se acabó'}: ${p.nombre}. Quedan ${Number(p.stock[bodega] || 0).toLocaleString('en-US')}.` : '';
  dialogo(`<h2>Mensaje al encargado</h2><p class="gris">${esc([p?.nombre, bodega].filter(Boolean).join(' · '))}</p>
    <label class="campo">Mensaje<textarea name="texto" rows="3" maxlength="300" placeholder="¿Qué le quieres avisar?">${esc(sugerido)}</textarea></label>`,
  'Enviar', async f => {
    const { error } = await hacer('avisarEncargado', { productoId, bodega, texto: f.texto.value });
    if (!error) avisar('Enviado. El encargado lo ve en su Resumen.');
    return error;
  });
}
