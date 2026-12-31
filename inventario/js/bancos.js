// Pantalla Bancos: cuánta plata hay, qué entró y salió, qué falta hacer, el cuadre con el banco y el mes.
import * as L from './logica.js?v=116';
import * as C from './cobros.js?v=116';
import * as D from './dinero.js?v=116';
import { S, $, al, esc, dinero, hoy, dialogo, repintar, avisar, hacer } from './ui.js?v=116';

const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
const fecha = f => L.fechaLegible(f, hoy());
const signo = n => (n < 0 ? '−' : '+') + dinero(Math.abs(n));
const monto = n => `<span class="${n > 0 ? 'entra' : ''}">${signo(n)}</span>`;
const cuentas = (actual, nombre = 'cuentaId', rotulo = 'Cuenta') => `<label class="campo">${rotulo}<select name="${nombre}">${S.E.bancos.map(c => opcion(c.id, c.nombre, actual)).join('')}</select></label>`;
const campoMonto = (valor = '', rotulo = 'Cuánto', nombre = 'monto') => `<label class="campo">${rotulo}<input name="${nombre}" inputmode="decimal" autocomplete="off" value="${esc(valor)}"></label>`;
const campoFecha = () => `<label class="campo">Fecha<input name="fecha" type="date" value="${hoy()}" max="${hoy()}"></label>`;
const nombreCuenta = id => D.cuenta(S.E, id)?.nombre ?? '';
const desde = () => S.E.bancos.map(c => c.desde).sort()[0];

// ---------- la pantalla ----------
function sinCuentas() {
  return `<div class="clientes bancos"><div class="saludo"><div><h1>Bancos</h1><p class="frase">Empieza por decir cuánta plata hay.</p></div></div>
    <form class="caja banco-inicio" id="banco-inicio">
      <label class="campo">Desde qué día<input type="date" name="desde" value="${hoy()}" max="${hoy()}"></label>
      ${campoMonto('', 'En la caja (efectivo)', 'caja')}${campoMonto('', 'En el banco', 'banco')}
      <p class="gris">Pon lo que había al empezar ese día. Si vas a subir tu estado de cuenta, elige su primer día.</p>
      <p class="error" role="alert"></p><button class="btn">Crear mis cuentas</button></form></div>`;
}

function movimientosVista(movs) {
  const lista = movs.filter(m => !S.ver.bCuenta || m.cuentaId === S.ver.bCuenta);
  return `<section class="caja banco-caja"><header><h2>${S.ver.bCuenta ? esc(nombreCuenta(S.ver.bCuenta)) : 'Todos los movimientos'}</h2><span class="banco-botones">
      ${S.ver.bCuenta ? '<button type="button" class="enlace" data-editar-cuenta>Cambiar la cuenta</button>' : ''}
      <button type="button" class="btn-linea mini" data-anotar="entrada">+ Entrada</button><button type="button" class="btn-linea mini" id="traspaso">Pasar entre cuentas</button></span></header>
    <div class="rueda"><table><thead><tr><th>Fecha</th><th>Concepto</th><th class="ancha">De qué</th><th class="ancha">Cuenta</th><th class="n">Monto</th><th></th></tr></thead><tbody>
    ${lista.slice(0, 200).map(m => `<tr><td>${esc(fecha(m.fecha))}</td><td class="concepto">${esc(m.concepto)}<small>${esc(m.categoria)} · ${esc(nombreCuenta(m.cuentaId))}</small></td><td class="ancha">${esc(m.categoria)}</td><td class="ancha">${esc(nombreCuenta(m.cuentaId))}</td><td class="n">${monto(m.monto)}</td>
      <td class="n">${m.origen === 'cobro' ? '' : `<button type="button" class="enlace" data-anular="${esc(m.id)}">Anular</button>`}</td></tr>`).join('') || '<tr><td colspan="6" class="gris">Todavía no hay movimientos.</td></tr>'}
    </tbody></table></div></section>`;
}

function hacerVista(cierres, deben) {
  const cobrar = C.aQuienCobrar(S.E, hoy()).reduce((s, x) => s + x.pendiente, 0);
  return `<div class="banco-dos">
    <section class="caja"><header><h2>Cerrar la caja</h2><span>Ventas al contado sin pasar a una cuenta</span></header><ul class="banco-lista">
      ${cierres.map(d => `<li><span><b>${esc(fecha(d.fecha))}</b><small>${d.cerrado ? 'Se vendió más después de cerrar' : 'Cuenta lo que hay y compáralo'}</small></span><b class="n">${dinero(d.falta)}</b>
        <button type="button" class="btn-linea mini" data-caja="${esc(d.fecha)}">Cerrar</button></li>`).join('') || `<li class="gris">${S.E.ventas.some(v => !v.anulada && v.fecha >= desde()) ? 'Todas las ventas están cerradas.' : 'Todavía no hay ventas al contado que cerrar.'}</li>`}</ul></section>
    <section class="caja"><header><h2>Por pagar a proveedores</h2><span>${dinero(deben.reduce((s, x) => s + x.falta, 0))} · te deben ${dinero(cobrar)} <a href="#clientes">ver</a></span></header><ul class="banco-lista">
      ${deben.map(x => `<li><span><b>${esc(x.proveedor)}</b><small>Pedido ${esc(x.pedido.numero)} · llegó ${esc(fecha(x.pedido.recibidoEn))}${x.pagado ? ` · abonado ${dinero(x.pagado)}` : ''}</small></span><b class="n">${dinero(x.falta)}</b>
        <button type="button" class="btn-linea mini" data-pagar="${esc(x.pedido.id)}">Pagar</button></li>`).join('') || `<li class="gris">${S.E.pedidos.some(o => o.estado === 'recibido' && o.tipo !== 'consulta' && o.recibidoEn >= desde()) ? 'No debes pedidos recibidos.' : 'Todavía no has recibido pedidos.'}</li>`}</ul></section></div>`;
}

function cuadreVista(movs) {
  const con = S.E.bancos.filter(c => c.tipo !== 'efectivo'), id = con.some(c => c.id === S.ver.bCuadre) ? S.ver.bCuadre : con[0]?.id;
  if (!id) return '<section class="caja banco-inicio"><p>Para cuadrar hace falta una cuenta de banco, Yappy o tarjeta.</p></section>';
  S.ver.bCuadre = id;
  const lineas = S.E.extracto.filter(l => l.cuentaId === id).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const faltan = lineas.filter(l => !l.movId), listas = lineas.filter(l => l.movId), porId = new Map(movs.map(m => [m.id, m]));
  const enApp = D.sinBanco(S.E, id, movs);
  const pendiente = l => {
    const mejor = D.candidatos(S.E, l, movs)[0], idea = D.sugerirCategoria(S.E, l);
    return `<li><span><b>${esc(l.texto)}</b><small>${esc(fecha(l.fecha))}${mejor ? ` · parece ser «${esc(mejor.concepto)}» del ${esc(fecha(mejor.fecha))}` : ''}</small></span><b class="n">${signo(l.monto)}</b>
      <span class="banco-botones">${mejor ? `<button type="button" class="btn-linea mini" data-unir="${esc(l.id)}" data-mov="${esc(mejor.id)}">Es ese</button>` : ''}
      ${idea ? `<button type="button" class="btn-linea mini" data-rapido="${esc(l.id)}" data-categoria="${esc(idea)}">Anotar como ${esc(idea)}</button>` : ''}
      <button type="button" class="enlace" data-linea="${esc(l.id)}">${idea ? 'Otra cosa' : 'Anotar'}</button><button type="button" class="enlace peligro" data-quitar-linea="${esc(l.id)}">Quitar</button></span></li>`;
  };
  return `<div class="herramientas">${con.length > 1 ? `<span class="seg">${con.map(c => `<button type="button" data-cuadre="${c.id}" aria-pressed="${c.id === id}">${esc(c.nombre)}</button>`).join('')}</span>` : ''}
      <span class="gris">${listas.length} cuadradas · ${faltan.length} del banco sin anotar · ${enApp.length} anotadas que el banco no muestra</span>
      <button type="button" class="btn-linea" data-importar="extracto">Subir estado de cuenta</button></div>
    <div class="banco-dos">
      <section class="caja"><header><h2>Del banco, sin anotar</h2><span>Excel o CSV del banco</span></header><ul class="banco-lista">${faltan.map(pendiente).join('') || `<li class="gris">${lineas.length ? 'Todo lo del banco está anotado.' : 'Sube el estado de cuenta para empezar.'}</li>`}</ul></section>
      <section class="caja"><header><h2>Anotado, pero no aparece en el banco</h2></header><ul class="banco-lista">
        ${enApp.map(m => `<li><span>${esc(m.concepto)}<small>${esc(fecha(m.fecha))} · ${esc(m.categoria)}</small></span><b class="n">${signo(m.monto)}</b></li>`).join('') || `<li class="gris">${lineas.length ? 'Nada pendiente.' : 'Se llena cuando subas el estado de cuenta.'}</li>`}</ul></section></div>
    ${listas.length ? `<details class="caja banco-caja"><summary>Ver las ${listas.length} cuadradas</summary><div class="rueda"><table><tbody>${listas.map(l => `<tr><td>${esc(fecha(l.fecha))}</td><td class="concepto">${esc(l.texto)}<small>${esc(porId.get(l.movId)?.concepto ?? '')}</small></td><td class="n">${signo(l.monto)}</td><td class="n"><button type="button" class="enlace" data-separar="${esc(l.id)}">Separar</button></td></tr>`).join('')}</tbody></table></div></details>` : ''}`;
}

function mesVista(movs, deben) {
  const meses = [...new Set([hoy().slice(0, 7), ...S.E.ventas.map(v => v.fecha.slice(0, 7)), ...movs.map(m => m.fecha.slice(0, 7))])].sort().reverse().slice(0, 12);
  const mes = meses.includes(S.ver.bMes) ? S.ver.bMes : meses[0], r = D.resumenMes(S.E, mes, movs);
  const rotulo = m => { const t = new Date(m + '-15T12:00:00').toLocaleDateString('es-PA', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };
  const fila = (t, n, clase = '') => `<tr class="${clase}"><td>${esc(t)}</td><td>${n < 0 ? '−' : ''}${dinero(Math.abs(n))}</td></tr>`;
  const empezo = desde();
  return `<div class="herramientas"><label>Mes <select id="banco-mes">${meses.map(m => opcion(m, rotulo(m), mes)).join('')}</select></label></div>
    <div class="banco-dos"><section class="caja"><header><h2>¿Se ganó o se perdió?</h2></header><table class="banco-mes"><tbody>
      ${fila('Vendido', r.vendido)}${fila('Lo que costó esa mercancía', -r.costo)}${fila('Ganancia sobre la mercancía', r.bruta, 'total')}
      ${fila('Gastos', -r.totalGastos)}${r.gastos.map(([c, n]) => fila(c, -n, 'detalle')).join('')}${r.otros ? fila('Otros ingresos', r.otros) : ''}${fila('Ganancia del mes', r.ganancia, 'total')}</tbody></table></section>
    <section class="caja"><header><h2>La plata que se movió</h2></header><table class="banco-mes"><tbody>
      ${fila('Entró a tus cuentas', r.entro)}${fila('Salió de tus cuentas', -r.salio)}${fila('Diferencia', Math.round((r.entro - r.salio) * 100) / 100, 'total')}
      ${fila('Te deben los clientes (hoy)', C.aQuienCobrar(S.E, hoy()).reduce((s, x) => s + x.pendiente, 0))}${fila('Debes a proveedores (hoy)', deben.reduce((s, x) => s + x.falta, 0))}</tbody></table>
      ${empezo?.slice(0, 7) >= mes ? `<p class="gris" style="padding:8px 14px">Los gastos y la plata se cuentan desde el ${esc(fecha(empezo))}, cuando empezaron las cuentas.</p>` : ''}</section></div>`;
}

export function vistaBancos() {
  if (!S.E.bancos?.length) return sinCuentas();
  const movs = D.movimientos(S.E), lista = D.saldos(S.E, movs), cierres = D.ventasPorCerrar(S.E), deben = D.porPagar(S.E);
  const porAnotar = S.E.extracto.filter(l => !l.movId).length;
  const tab = ['hacer', 'cuadre', 'mes'].includes(S.ver.bTab) ? S.ver.bTab : 'movimientos';
  if (!lista.some(c => c.id === S.ver.bCuenta)) S.ver.bCuenta = '';
  const tabs = [['movimientos', 'Movimientos'], ['hacer', `Por hacer (${cierres.length + deben.length})`], ['cuadre', `Cuadrar<span class="ancha"> con el banco</span> (${porAnotar})`], ['mes', 'El mes']];
  const tarjeta = (id, titulo, valor, nota) => `<button type="button" data-cuenta="${id}" aria-pressed="${tab === 'movimientos' && S.ver.bCuenta === id}" class="${valor < 0 ? 'negativo' : ''}"><small>${esc(titulo)}</small><b>${valor < 0 ? '−' : ''}${dinero(Math.abs(valor))}</b><span>${esc(nota)}</span></button>`;
  return `<div class="clientes bancos">
    <div class="saludo"><div><h1>Bancos</h1><p class="frase">Cuánta plata hay, qué entró, qué salió y qué falta.</p></div><div class="filtros">
      <span class="seg">${tabs.map(([v, t]) => `<button type="button" data-btab="${v}" aria-pressed="${tab === v}">${t}</button>`).join('')}</span>
      <button type="button" class="enlace" id="nueva-cuenta">+ Cuenta</button><button type="button" class="btn" data-anotar="gasto">Anotar gasto</button></div></div>
    <div class="r-cifras">${tarjeta('', 'En total', lista.reduce((s, c) => s + c.saldo, 0), `${lista.length} ${L.plural(lista.length, 'cuenta')}`)}
      ${lista.map(c => tarjeta(c.id, c.nombre, c.saldo, c.recibe.length ? 'Recibe ' + c.recibe.join(', ').toLowerCase() : D.TIPOS_CUENTA[c.tipo])).join('')}</div>
    ${tab === 'hacer' ? hacerVista(cierres, deben) : tab === 'cuadre' ? cuadreVista(movs) : tab === 'mes' ? mesVista(movs, deben) : movimientosVista(movs)}
  </div>`;
}

// ---------- ventanas ----------
/** Hace el cambio y devuelve el motivo si no se pudo (así la ventana se queda abierta). */
const intentar = async (nombre, datos, bien) => { const { error } = await hacer(nombre, datos); if (!error && bien) avisar(bien); return error; };
async function deUna(nombre, datos, bien) { const error = await intentar(nombre, datos, bien); if (error) avisar(error); repintar(); }

/** Si en la cuenta no hay tanto anotado se avisa una vez; al volver a darle se anota igual. */
function corto(form, cuentaId, monto) {
  const n = L.numero(monto), c = D.saldos(S.E).find(c => c.id === cuentaId), dicho = `${cuentaId}:${n}`;
  if (!c || !(n > c.saldo) || form.dataset.avisado === dicho) return '';
  form.dataset.avisado = dicho;
  return `En ${c.nombre} solo hay ${dinero(c.saldo)} anotados. ${c.tipo === 'efectivo' ? 'Si la plata es de ventas sin cerrar, cierra primero la caja. ' : ''}Si de verdad salió, dale otra vez.`;
}

export function fichaCuenta(id) {
  const c = D.cuenta(S.E, id);
  dialogo(`<h2>${c ? 'Cambiar cuenta' : 'Cuenta nueva'}</h2>
    <label class="campo">Nombre<input name="nombre" maxlength="40" autocomplete="off" value="${esc(c?.nombre ?? '')}" placeholder="Banco, Caja de la tienda, Yappy…"></label>
    <div class="dos-campos"><label class="campo">Qué es<select name="tipo">${Object.entries(D.TIPOS_CUENTA).map(([v, t]) => opcion(v, t, c?.tipo ?? 'banco')).join('')}</select></label>
    ${campoMonto(c?.inicial ?? '', 'Cuánto había ese día', 'inicial')}</div>
    <label class="campo">Desde qué día<input type="date" name="desde" value="${esc(c?.desde ?? hoy())}" max="${hoy()}"></label>
    <p class="gris">Lo que te pagan de esta forma entra aquí:</p>
    <div class="marcas">${C.METODOS.map(m => `<label><input type="checkbox" name="m${m}"${c?.recibe.includes(m) ? ' checked' : ''}> ${m}</label>`).join('')}</div>`, 'Guardar',
  f => intentar('guardarCuentaBanco', { id, nombre: f.nombre.value, tipo: f.tipo.value, inicial: f.inicial.value, desde: f.desde.value, recibe: C.METODOS.filter(m => f['m' + m].checked) }, 'Cuenta guardada'));
}

function anotar(tipo, linea) {
  const gasto = tipo === 'gasto', lista = gasto ? D.GASTOS : D.ENTRADAS, idea = linea ? D.sugerirCategoria(S.E, linea) : '';
  dialogo(`<h2>${gasto ? 'Anotar gasto' : 'Anotar una entrada'}</h2>${linea ? `<p class="gris">Del banco: ${esc(linea.texto)} · ${signo(linea.monto)} · ${esc(fecha(linea.fecha))}</p>` : ''}
    <label class="campo">De qué<select name="categoria"><option value="">Elige…</option>${lista.map(x => opcion(x, x, idea)).join('')}</select></label>
    ${linea ? '' : `<div class="dos-campos">${campoMonto()}${cuentas(S.ver.bCuenta || (gasto ? S.E.bancos[0].id : ''))}</div>${campoFecha()}`}
    <label class="campo">Detalle (opcional)<input name="concepto" maxlength="120" autocomplete="off" placeholder="${gasto ? 'Luz de diciembre' : ''}"></label>`, 'Anotar',
  f => (gasto && !linea && corto(f.monto.form, f.cuentaId.value, f.monto.value)) || intentar('anotarMovimiento', { tipo, categoria: f.categoria.value, monto: f.monto?.value, cuentaId: f.cuentaId?.value, fecha: f.fecha?.value, concepto: f.concepto.value, lineaId: linea?.id }, 'Anotado'));
}

function traspaso() {
  if (S.E.bancos.length < 2) return avisar('Hace falta otra cuenta.');
  dialogo(`<h2>Pasar plata entre cuentas</h2><div class="dos-campos">${cuentas(S.E.bancos[0].id, 'de', 'De')}${cuentas(S.E.bancos[1].id, 'a', 'A')}</div>
    <div class="dos-campos">${campoMonto()}${campoFecha()}</div>`, 'Pasar', f => corto(f.monto.form, f.de.value, f.monto.value) || intentar('traspasar', { de: f.de.value, a: f.a.value, monto: f.monto.value, fecha: f.fecha.value }, 'Listo'));
}

function cerrar(dia) {
  const d = D.ventasPorCerrar(S.E).find(x => x.fecha === dia);
  if (!d) return;
  dialogo(`<h2>Cerrar la caja del ${esc(fecha(dia))}</h2><p>Según las ventas al contado deben haber <b>${dinero(d.falta)}</b>.</p>
    <div class="dos-campos">${C.METODOS.map(m => campoMonto('', m, 'm' + m)).join('')}</div><p class="gris" id="cuadra" role="status">Cuenta lo que hay y escríbelo.</p>
    <label class="campo">Nota (opcional)<input name="nota" maxlength="160" autocomplete="off"></label>`, 'Cerrar la caja',
  f => intentar('cerrarDia', { fecha: dia, nota: f.nota.value, montos: Object.fromEntries(C.METODOS.map(m => [m, f['m' + m].value])) }, 'Caja cerrada'));
  const f = $('#dialogo form');
  f.addEventListener('input', () => {
    const contado = C.METODOS.reduce((s, m) => s + (L.numero(f['m' + m].value) || 0), 0), dif = Math.round((contado - d.falta) * 100) / 100;
    $('#cuadra').textContent = !contado ? 'Cuenta lo que hay y escríbelo.' : !dif ? '✓ Cuadra.' : dif < 0 ? `Faltan ${dinero(-dif)}.` : `Sobran ${dinero(dif)}.`;
  });
}

function pagar(pedidoId) {
  const x = D.porPagar(S.E).find(x => x.pedido.id === pedidoId);
  if (!x) return;
  dialogo(`<h2>Pagar a ${esc(x.proveedor)}</h2><p class="gris">Pedido ${esc(x.pedido.numero)} · faltan ${dinero(x.falta)}</p>
    <div class="dos-campos">${campoMonto(x.falta.toFixed(2))}${cuentas(S.E.bancos.find(c => c.tipo === 'banco')?.id)}</div>${campoFecha()}`, 'Anotar el pago',
  f => (L.numero(f.monto.value) <= x.falta && corto(f.monto.form, f.cuentaId.value, f.monto.value)) || intentar('pagarProveedor', { pedidoId, cuentaId: f.cuentaId.value, monto: f.monto.value, fecha: f.fecha.value }, 'Pago anotado'));
}

export function conectarBancos() {
  al('#banco-inicio', 'submit', async ev => {
    ev.preventDefault();
    const f = ev.target, boton = $('.btn', f);
    if (boton.disabled) return;
    if ([f.elements.caja, f.elements.banco].some(x => x.value.trim() && L.numero(x.value) === null)) { $('.error', f).textContent = 'El saldo no es un número.'; return; }
    boton.disabled = true;
    let error;
    for (const [nombre, tipo, inicial, recibe] of [['Caja', 'efectivo', f.elements.caja.value, ['Efectivo']], ['Banco', 'banco', f.elements.banco.value, ['Transferencia', 'Tarjeta', 'Yappy']]]) {
      if (S.E.bancos.some(c => c.nombre === nombre)) continue;
      ({ error } = await hacer('guardarCuentaBanco', { nombre, tipo, inicial, desde: f.elements.desde.value, recibe }));
      if (error) break;
    }
    if (error) { $('.error', f).textContent = error; boton.disabled = false; return; }
    repintar();
  });
  al('[data-btab]', 'click', ev => { S.ver.bTab = ev.currentTarget.dataset.btab; S.pintar(); });
  al('[data-cuenta]', 'click', ev => { S.ver.bCuenta = ev.currentTarget.dataset.cuenta; S.ver.bTab = 'movimientos'; S.pintar(); });
  al('[data-cuadre]', 'click', ev => { S.ver.bCuadre = ev.currentTarget.dataset.cuadre; S.pintar(); });
  al('#banco-mes', 'change', ev => { S.ver.bMes = ev.target.value; S.pintar(); });
  al('#nueva-cuenta', 'click', () => fichaCuenta(null));
  al('[data-editar-cuenta]', 'click', () => fichaCuenta(S.ver.bCuenta));
  al('[data-anotar]', 'click', ev => anotar(ev.currentTarget.dataset.anotar));
  al('#traspaso', 'click', traspaso);
  al('[data-anular]', 'click', ev => {
    const id = ev.currentTarget.dataset.anular, m = S.E.banco.find(x => x.id === id);
    const que = m.origen === 'ventas' ? 'todo el cierre de caja de ese día' : m.origen === 'traspaso' ? 'el traspaso en las dos cuentas' : `${dinero(Math.abs(m.monto))} · ${m.categoria}`;
    dialogo(`<h2>Anular</h2><p>Se anula ${esc(que)}. Queda en el Historial quién lo hizo.</p>`, 'Anular', () => intentar('anularMovimiento', { id }, 'Anulado'));
  });
  al('[data-caja]', 'click', ev => cerrar(ev.currentTarget.dataset.caja));
  al('[data-pagar]', 'click', ev => pagar(ev.currentTarget.dataset.pagar));
  const linea = id => S.E.extracto.find(l => l.id === id);
  al('[data-unir]', 'click', ev => deUna('unirLinea', { lineaId: ev.currentTarget.dataset.unir, movId: ev.currentTarget.dataset.mov }, 'Cuadrado'));
  al('[data-rapido]', 'click', ev => { const l = linea(ev.currentTarget.dataset.rapido); deUna('anotarMovimiento', { tipo: l.monto < 0 ? 'gasto' : 'entrada', categoria: ev.currentTarget.dataset.categoria, lineaId: l.id }, 'Anotado y cuadrado'); });
  al('[data-linea]', 'click', ev => { const l = linea(ev.currentTarget.dataset.linea); anotar(l.monto < 0 ? 'gasto' : 'entrada', l); });
  al('[data-quitar-linea]', 'click', ev => { const id = ev.currentTarget.dataset.quitarLinea; dialogo('<h2>Quitar la línea</h2><p>Se saca del estado de cuenta subido.</p>', 'Quitar', () => intentar('quitarLinea', { lineaId: id })); });
  al('[data-separar]', 'click', ev => deUna('separarLinea', { lineaId: ev.currentTarget.dataset.separar }));
}
