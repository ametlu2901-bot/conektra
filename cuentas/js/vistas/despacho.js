// El panel del contador: todos sus clientes.
import * as db from '../datos.js?v=ba463d88';
import { $, $$, V, aviso, campo, dialogo, dinero, esc, fechaCorta, hoyMes, moverMes, nombreMes, plural, render, rutaActual } from './comun.js?v=50ea3878';

let despachoCargado = false;
let despachoLista = null;
// ------------------------------------------------------------------ el panel del contador: todos sus clientes de un vistazo
V.despacho = () => {
  const L = despachoLista, mesPasado = moverMes(hoyMes(), -1);
  const atraso = c => { if (!c.ultimo_cierre) return null; let k = 0, m = c.ultimo_cierre; while (m < mesPasado && k < 36) { m = moverMes(m, 1); k++; } return k; };
  const fila = c => { const a = atraso(c), pend = [a ? `${plural(a, 'mes sin cerrar', 'meses sin cerrar')}` : null, c.por_revisar ? `${c.por_revisar} por revisar` : null, c.sin_cuadrar ? `${c.sin_cuadrar} sin cuadrar en el banco` : null, c.por_pagar_vencido ? `${dinero(c.por_pagar_vencido)} vencido a proveedores` : null].filter(Boolean);
    return `<tr><td><b>${esc(c.nombre)}</b>${c.rol === 'dueno' ? ' <small class="tenue">(tuyo)</small>' : ''}</td><td>${c.ultimo_cierre ? esc(nombreMes(c.ultimo_cierre)) : '<span class="ambar">Nunca</span>'}</td>
      <td>${pend.length ? pend.map(p => `<span class="pill pill--aviso">${esc(p)}</span>`).join(' ') : '<span class="pill pill--pagado">Al día</span>'}</td><td class="num">${dinero(c.ventas_mes)}</td><td class="num">${dinero(c.gastos_mes)}</td>
      <td class="tenue">${c.ultimo_registro ? fechaCorta(c.ultimo_registro) : '—'}</td><td class="acciones"><button type="button" class="btn btn--mini btn--suave" data-abrir-negocio="${esc(c.id)}">Abrir</button></td></tr>`; };
  const orden = L ? [...L].sort((x, y) => (atraso(y) ?? 99) + y.por_revisar / 10 - ((atraso(x) ?? 99) + x.por_revisar / 10)) : [];
  return `<div class="cab-vista"><div><h1>Mis clientes</h1><p>Cómo va cada negocio que llevas, sin abrirlo: qué meses faltan por cerrar, qué hay por revisar y qué está sin cuadrar. Primero los que más necesitan tu atención.</p></div></div>
    ${L === null ? `<div class="caja vacio">${despachoCargado ? 'Cargando…' : ''}</div>` : !L.length ? '<div class="caja vacio">Todavía no llevas ningún negocio.</div>'
    : `<div class="kpis kpis--3 cu-kpis-mini"><div class="kpi"><small>Negocios</small><b>${L.length}</b></div><div class="kpi"><small>Con meses sin cerrar</small><b>${L.filter(c => atraso(c) !== 0).length}</b></div><div class="kpi"><small>Documentos por revisar</small><b>${L.reduce((s, c) => s + c.por_revisar, 0)}</b></div></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Negocio</th><th>Último mes cerrado</th><th>Pendiente</th><th class="num">Ventas del mes</th><th class="num">Gastos del mes</th><th>Último registro</th><th></th></tr></thead><tbody>${orden.map(fila).join('')}</tbody></table></div>`}`;
};
V.contador = () => {
  const E = db.equipo(), nombreRol = r => (db.ROLES.find(x => x[0] === (r || 'contador')) ?? db.ROLES[0])[1];
  const inv = E.invitaciones.filter(i => !i.aceptada_el).map(i => `<li><span><b>${esc(i.correo)}</b><small>${esc(nombreRol(i.rol))} · invitado el ${fechaCorta(i.creado)} · todavía no entra</small></span><button type="button" class="btn btn--mini btn--suave" data-quitar-invitacion="${esc(i.id)}">Quitar</button></li>`).join('');
  const con = E.contadores.map(c => `<li><span><b>${esc(c.correo)}</b><small>Desde el ${fechaCorta(c.desde)}</small></span><span class="cu-acc-min"><select data-rol-de="${esc(c.user_id)}" aria-label="Rol de ${esc(c.correo)}">${db.ROLES.map(([r, t]) => `<option value="${r}"${(c.rol || 'contador') === r ? ' selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="btn btn--mini btn--suave" data-quitar-contador="${esc(c.user_id)}">Quitar acceso</button></span></li>`).join('');
  return `<div class="cab-vista"><div><h1>Tu equipo de Enlaza Cuentas</h1><p>Invita a tu contador y a quien te ayuda. Cada uno entra con su correo y ve solo lo que le toca. Nadie de aquí ve tus chats ni tus clientes de Enlaza canales.</p></div></div>
    <section class="caja cu-caja"><h3>Invitar a alguien</h3><form id="form-contador" class="cu-invitar">${campo('Correo', '<input name="correo" type="email" required placeholder="contador@despacho.com">')}${campo('Qué puede hacer', `<select name="rol">${db.ROLES.map(([r, t]) => `<option value="${r}">${t}</option>`).join('')}</select>`)}<button class="btn btn--tinta">Invitar</button></form>
      <ul class="cu-roles">${db.ROLES.map(([, t, d]) => `<li><b>${t}:</b> ${d}</li>`).join('')}</ul>
      <p class="nota">Dile que entre a enlazastudio.com/cuentas con ese correo (con su contraseña o con Google). Un contador puede llevar varios negocios desde la misma cuenta.</p></section>
    ${con ? `<section class="caja cu-caja"><h3>Con acceso</h3><ul class="cu-personas">${con}</ul></section>` : ''}
    ${inv ? `<section class="caja cu-caja"><h3>Invitaciones pendientes</h3><ul class="cu-personas">${inv}</ul></section>` : ''}`;
};

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarDespacho(v) {
  $('#form-contador')?.addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target), c = f.get('correo'); db.invitarContador(c, f.get('rol') || 'contador').then(r => { if (r.error) return aviso(r.error, true); render(); aviso('Invitación lista. Dile a tu contador que entre con ese correo.'); }); });
  if (!v) return;
  $$('[data-rol-de]').forEach(sel => sel.addEventListener('change', () => db.cambiarRol(sel.dataset.rolDe, sel.value).then(ok => { render(); aviso(ok ? 'Rol cambiado' : 'No se pudo cambiar el rol.', !ok); })));
  if (rutaActual() !== 'despacho') despachoCargado = false;
  if (rutaActual() === 'despacho' && !despachoCargado) { despachoCargado = true; db.despacho().then(x => { despachoLista = x; render(); }); }
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.abrirNegocio) { if (d.abrirNegocio.startsWith('demo-')) return aviso('En la demostración solo se abre Panadería Demo.'); return db.cambiarNegocio(d.abrirNegocio).then(ok => { if (!ok) return aviso('No se pudo abrir ese negocio.', true); location.hash = '#/resumen'; render(); aviso(`Ahora ves ${db.negocio().nombre}`); }); }
    if (d.quitarInvitacion) return db.quitarInvitacion(d.quitarInvitacion).then(() => render());
    if (d.quitarContador) return dialogo('Quitar acceso', '<p>Tu contador ya no podrá ver la contabilidad de este negocio.</p>', () => { db.quitarContador(d.quitarContador).then(() => { render(); aviso('Acceso quitado'); }); }, 'Quitar');
  });
}
