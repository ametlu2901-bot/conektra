// Las formas de pago se configuran igual desde Ajustes y desde el Bot: la misma ventana y los mismos datos.
// Se guardan al momento (no esperan a «Publicar cambios»): el bot publicado y los cobros leen estas mismas filas.
// C = { db, I, esc, dialogo, aviso }
export const ICO_PAGO = { yappy: 'pago', banco: 'factura', enlace: 'enlace', efectivo: 'pago', otro: 'pago' };
const EJEMPLO = {
  yappy: 'Envía al 6000-0000 o busca «Mi Negocio» en el directorio de Yappy',
  banco: 'Banco, tipo y número de cuenta, y a nombre de quién está',
  enlace: 'Paga aquí: https://…',
  efectivo: 'Pagas al recibir o en el local',
  otro: 'Cómo te pagan y a dónde',
};

/** La ventana para agregar o editar una forma de pago. listo: se llama cuando ya se guardó. */
export function dialogoPago({ db, esc, dialogo, aviso }, { pago = null, tipo = 'yappy' } = {}, listo = () => {}) {
  const t = pago?.tipo ?? tipo;
  dialogo(pago ? 'Editar forma de pago' : 'Nueva forma de pago',
    `<label class="campo" for="pg-tipo"><span>Tipo</span><select id="pg-tipo" name="tipo">${db.TIPOS_PAGO.map(([v, n]) => `<option value="${v}"${v === t ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="campo" for="pg-titulo"><span>Nombre</span><input id="pg-titulo" name="titulo" maxlength="40" value="${esc(pago?.titulo ?? '')}" placeholder="Si lo dejas vacío, se usa el tipo"></label>
    <label class="campo" for="pg-detalle"><span>Lo que ve el cliente</span><textarea id="pg-detalle" name="detalle" rows="3" maxlength="300" required placeholder="Ej.: ${esc(EJEMPLO[t] ?? EJEMPLO.otro)}">${esc(pago?.detalle ?? '')}</textarea></label>
    <p class="nota">Solo datos para compartir: número de Yappy, cuenta para transferencias o un enlace de pago. Nunca números de tarjeta ni contraseñas.</p>`,
    d => {
      if (!d.detalle.trim()) return 'Escribe lo que verá el cliente.';
      const x = { tipo: d.tipo, titulo: d.titulo.trim() || db.TIPOS_PAGO.find(y => y[0] === d.tipo)[1], detalle: d.detalle.trim() };
      if (pago) db.editarPago(pago.id, x); else db.agregarPago(x);
      aviso(pago ? 'Forma de pago actualizada' : 'Forma de pago agregada'); listo();
    }, pago ? 'Guardar' : 'Agregar');
  // el ejemplo sigue al tipo elegido
  const elige = document.getElementById('pg-tipo'), det = document.getElementById('pg-detalle');
  elige?.addEventListener('change', () => { det.placeholder = `Ej.: ${EJEMPLO[elige.value] ?? EJEMPLO.otro}`; });
}

/** La lista con sus botones, para ponerla dentro del Bot. */
export function listaPagos({ db, I, esc }) {
  const pagos = db.pagos();
  return `<div class="pg">
    ${pagos.length ? `<ul class="pg__lista">${pagos.map(p => `<li><span class="pagos__ico">${I[ICO_PAGO[p.tipo]] ?? I.pago}</span><span class="pg__txt"><b>${esc(p.titulo)}</b><small>${esc(p.detalle)}</small></span>
      <button type="button" class="icono-btn" data-pg-editar="${esc(p.id)}" aria-label="Editar ${esc(p.titulo)}" title="Editar">${I.lapiz}</button><button type="button" class="icono-btn" data-pg-quitar="${esc(p.id)}" aria-label="Quitar ${esc(p.titulo)}" title="Quitar">${I.basura}</button></li>`).join('')}</ul>` : ''}
    <span class="pg__etq">${pagos.length ? 'Agregar otra' : '¿Cómo te pagan? Toca una y pon tus datos'}</span>
    <div class="ia4__chips">${db.TIPOS_PAGO.map(([v, n]) => `<button type="button" data-pg-nuevo="${v}">${I.mas} ${esc(n)}</button>`).join('')}</div>
    <p class="pg__nota">Se guardan al momento y son las mismas de tus cobros.</p>
  </div>`;
}

/** Los clics de esa lista. Devuelve true si el botón era de aquí. */
export function clicPago(C, boton, listo) {
  const { db, aviso } = C, d = boton.dataset;
  if (d.pgNuevo !== undefined) { dialogoPago(C, { tipo: d.pgNuevo }, listo); return true; }
  if (d.pgEditar !== undefined) { const pago = db.pagos().find(p => p.id === d.pgEditar); if (pago) dialogoPago(C, { pago }, listo); return true; }
  if (d.pgQuitar !== undefined) {
    const q = db.quitarPago(d.pgQuitar); if (!q) return true;
    aviso(`Forma de pago quitada: ${q.p.titulo}`, false, () => { db.restaurarPago(q); aviso('Forma de pago restaurada'); listo(); });
    listo(); return true;
  }
  return false;
}
