// Resumen: pendientes, dinero libre, cómo va el mes y las gráficas; la guía de inicio.
import * as db from '../datos.js?v=e91ac810';
import * as C from '../contabilidad.js?v=d9213725';
import { I } from '../iconos.js?v=9978ac99';
import { comoVa, dineroLibre, proximoItbms } from '../resumen.js?v=363ebf2d';
import { resultados } from '../contabilidad.js?v=d9213725';
import { faltanFijas } from './bandeja.js?v=3d28260c';
import { $, V, cabecera, dinero, esc, fechaCorta, hoyMes, mes, mesSolo, moverMes, nombreMes, plural, render } from './comun.js?v=f7402bda';
import { exportar, hoy } from './movimientos.js?v=1bae2339';

// Guía de inicio: lo que conviene hacer al empezar (se esconde cuando está todo, o si la persona la oculta).
const claveGuia = () => `cuadre-guia-oculta-${db.negocio().id}`;
function guia() {
  if (db.rol() === 'contador' || !db.enModoReal()) return '';   // la demostración ya viene con datos
  try { if (localStorage.getItem(claveGuia())) return ''; } catch (_) {}
  const G = db.guiaDeInicio(), hechos = G.filter(x => x.ok).length;
  if (hechos === G.length) return '';
  return `<section class="caja cu-caja cu-guia-inicio"><h3>Empieza aquí <span class="pill pill--info">${hechos} de ${G.length}</span><button type="button" class="enlace-btn cu-guia-ocultar" id="ocultar-guia">Ocultar</button></h3>
    <ol class="cu-pasos-inicio">${G.map(x => `<li class="${x.ok ? 'cu-ok' : ''}">${x.ok ? I.check : `<i>${G.indexOf(x) + 1}</i>`}<span><b>${esc(x.texto)}</b><small>${esc(x.ayuda)}</small></span>${x.ok ? '' : x.accion ? `<button type="button" class="btn btn--mini btn--tinta" data-guia-accion="${x.accion}">Hacerlo</button>` : `<a class="btn btn--mini btn--suave" href="${x.ir}">Ir</a>`}</li>`).join('')}</ol></section>`;
}

// Resumen: lo que hay que hacer, cuánto dinero queda libre y cómo va el mes contra el anterior. Los gráficos, abajo.
const pctTexto = (n, bueno = 'sube') => n === null ? '' : n === 0 ? '<small class="tenue">igual</small>' : `<small class="${(n >= 0) === (bueno === 'sube') ? 'verde' : 'rojo'}">${n >= 0 ? '▲' : '▼'} ${Math.abs(n)} %</small>`;
function pendientesHoy() {
  const m = hoyMes(), ant = moverMes(m, -1), lista = [];
  const pend = db.porRevisar().length; if (pend) lista.push({ grave: true, ir: '#/bandeja', texto: plural(pend, 'factura por revisar', 'facturas por revisar'), ayuda: 'Lo demás se registró solo.' });
  for (const f of faltanFijas()) lista.push({ grave: true, ir: '#/bandeja', texto: `No ha llegado la factura de ${f.proveedor}`, ayuda: `${dinero(f.monto)} · suele llegar cerca del ${f.dia}${f.banco ? ' · el pago ya salió en el banco' : ''}` });
  const sinCuadrar = db.mes(m).sinCuadrar + (db.mesCerrado(ant) ? 0 : db.mes(ant).sinCuadrar);
  if (sinCuadrar) lista.push({ grave: false, ir: '#/banco', texto: plural(sinCuadrar, 'movimiento del banco sin cuadrar', 'movimientos del banco sin cuadrar'), ayuda: 'Puede ser algo que falta registrar.' });
  const I7 = proximoItbms(hoy()), itbms = db.itbms430(I7.mes).aPagar;
  if (I7.dias <= 10) lista.push({ grave: I7.dias <= 5, ir: '#/cierre', mes: I7.mes, texto: `Declarar el ITBMS de ${mesSolo(I7.mes)}: ${dinero(itbms)}`, ayuda: `Vence el ${fechaCorta(I7.vence)} (${I7.dias === 0 ? 'hoy' : I7.dias === 1 ? 'mañana' : `en ${I7.dias} días`}). Formulario 430.` });
  const R = db.mes(ant);
  if (!db.mesCerrado(ant) && (R.ventas.length || R.gastos.length) && Number(hoy().slice(8, 10)) >= 5) lista.push({ grave: false, ir: '#/cierre', mes: ant, texto: `Cerrar ${mesSolo(ant)}`, ayuda: 'Revisa la lista con tu contador y ciérralo para que no cambie.' });
  const deuda = db.porPagar(), vencidas = deuda.filter(x => x.estado === 'vencida'), pronto = deuda.filter(x => x.estado === 'por_vencer');
  if (vencidas.length) lista.push({ grave: true, ir: '#/proveedores', texto: `${plural(vencidas.length, 'factura de proveedor vencida', 'facturas de proveedores vencidas')}: ${dinero(vencidas.reduce((x, y) => x + y.saldo, 0))}`, ayuda: vencidas.map(x => x.gasto.proveedor).filter((v, k, a) => a.indexOf(v) === k).join(', ') });
  if (pronto.length) lista.push({ grave: false, ir: '#/proveedores', texto: `${plural(pronto.length, 'factura vence', 'facturas vencen')} esta semana: ${dinero(pronto.reduce((x, y) => x + y.saldo, 0))}`, ayuda: pronto.map(x => `${x.gasto.proveedor} (${fechaCorta(x.vence)})`).join(', ') });
  const cobrar = db.porCobrar().filter(x => x.estado === 'vencida');
  if (cobrar.length) lista.push({ grave: true, ir: '#/clientes', texto: `${plural(cobrar.length, 'venta a crédito vencida', 'ventas a crédito vencidas')}: te deben ${dinero(cobrar.reduce((x, y) => x + y.saldo, 0))}`, ayuda: cobrar.map(x => x.venta.cliente).filter((v, k, a) => a.indexOf(v) === k).join(', ') });
  for (const x of db.proximos(7).filter(x => x.tipo === 'propio')) lista.push({ grave: x.dias <= 2, ir: '#/cierre', texto: x.titulo, ayuda: `${x.dias === 0 ? 'Hoy' : x.dias === 1 ? 'Mañana' : `En ${x.dias} días`} · ${fechaCorta(x.fecha)}${x.nota ? ` · ${x.nota}` : ''}` });
  const sinRuc = db.mes(m).gastos.filter(g => g.monto >= 50 && !g.proveedor_ruc).length;
  if (sinRuc) lista.push({ grave: false, ir: '#/gastos', texto: plural(sinRuc, 'factura grande sin RUC', 'facturas grandes sin RUC'), ayuda: 'Lo pide el informe de compras de la DGI.' });
  return lista;
}
function dineroHoy() {
  const m = hoyMes(), I7 = proximoItbms(hoy()), A = db.libro(), S = C.saldos(A, '', hoy());
  const itbms = [...new Set([I7.mes, m])].map(x => ({ concepto: x === I7.mes ? `ITBMS de ${mesSolo(x)} (vence el ${fechaCorta(I7.vence)})` : `ITBMS acumulado de ${mesSolo(x)}`, monto: db.itbms430(x).aPagar }));
  const fijas = [...faltanFijas().filter(f => f.mes !== m), ...db.fijos(m).filter(f => f.estado !== 'llego')].filter(f => !f.banco);
  const cxp = -(S.get('2101')?.saldo ?? 0);
  return dineroLibre(S, [...itbms, ...(fijas.length ? [{ concepto: `Facturas fijas por pagar (${fijas.map(f => f.proveedor).join(', ')})`, monto: fijas.reduce((x, f) => x + f.monto, 0) }] : []), { concepto: 'Facturas de proveedores por pagar', monto: cxp }]);
}
/** Ventas por día del mes: cada día hasta hoy (o hasta fin de mes), con líneas de referencia en dólares. */
function graficaDias(porDia, m, enCurso) {
  if (!porDia.length) return '';
  const [y, mm] = m.split('-').map(Number), ultimo = new Date(y, mm, 0).getDate();
  const hasta = enCurso ? Number(db.hoyPanama().slice(8, 10)) : ultimo;
  const monto = Object.fromEntries(porDia.map(x => [Number(x.fecha.slice(8, 10)), x.monto]));
  const dias = Array.from({ length: hasta }, (_, i) => ({ d: i + 1, monto: monto[i + 1] || 0 }));
  const total = dias.reduce((t, x) => t + x.monto, 0), conVentas = dias.filter(x => x.monto > 0);
  const mejor = conVentas.reduce((a, b) => (b.monto > a.monto ? b : a), conVentas[0]);
  // tope redondeado hacia arriba para que las líneas den números limpios
  const paso = (() => { const crudo = mejor.monto / 3, mag = Math.pow(10, Math.floor(Math.log10(crudo || 1))); return [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= crudo) || mag * 10; })();
  const tope = paso * 3;
  const corto = n => n >= 1000 ? `$${(n / 1000).toLocaleString('es-PA', { maximumFractionDigits: 1 })}k` : `$${Math.round(n)}`;
  const finDe = d => [0, 6].includes(new Date(y, mm - 1, d).getDay());
  const barras = dias.map(x => {
    const h = x.monto ? Math.max(2, x.monto / tope * 100) : 0, esHoy = enCurso && x.d === hasta, esMejor = x === mejor;
    const etiqueta = esMejor ? `<em class="cu-dia__valor">${corto(x.monto)}</em>` : '';
    return `<li class="${esHoy ? 'hoy ' : ''}${esMejor ? 'mejor ' : ''}${finDe(x.d) ? 'finde' : ''}" title="${esc(fechaCorta(`${m}-${String(x.d).padStart(2, '0')}`))}: ${x.monto ? dinero(x.monto) : 'sin ventas'}">
      <span class="cu-dia__col" style="--h:${h.toFixed(1)}%">${etiqueta}<i style="height:${h.toFixed(1)}%"></i></span><small>${x.d}</small></li>`;
  }).join('');
  const lineas = [3, 2, 1].map(k => `<span style="bottom:${(k / 3 * 100).toFixed(2)}%"><b>${corto(paso * k)}</b></span>`).join('');
  return `<div class="cu-dia-cab"><h3>Ventas por día</h3><p><span>Total <b>${dinero(total)}</b></span><span>Promedio <b>${dinero(total / (conVentas.length || 1))}</b> por día con ventas</span><span>Mejor día <b>${mejor.d}</b> (${dinero(mejor.monto)})</span></p></div>
    <div class="cu-dia-graf"><div class="cu-dia-lineas" aria-hidden="true">${lineas}</div><ol class="cu-dia-barras" style="--n:${dias.length}">${barras}</ol></div>`;
}
V.resumen = () => {
  const R = db.mes(mes), enCurso = mes === hoyMes();
  const vivo = db.integraciones().some(x => x.estado === 'conectada');
  const maxD = Math.max(1, ...R.porDia.map(x => x.monto)), maxS = Math.max(1, ...R.porSucursal.map(x => x.monto)), maxC = Math.max(1, ...R.porCategoria.map(x => x.monto));
  const dias = graficaDias(R.porDia, mes, enCurso);
  const barras = (lista, max) => lista.map(x => `<li><span>${esc(x.nombre)}</span><i><i style="width:${Math.round(x.monto / max * 100)}%"></i></i><b>${dinero(x.monto)}</b></li>`).join('');

  // 1. lo que tienes que hacer (solo en el mes en curso)
  const P = enCurso ? pendientesHoy() : [];
  const hacer = !enCurso ? '' : `<section class="caja cu-caja cu-hacer"><h3>Lo que tienes que hacer ${P.length ? `<span class="pill pill--aviso">${P.length}</span>` : ''}</h3>${P.length
    ? `<ul class="cu-tareas">${P.map(t => `<li><a href="${t.ir}" class="cu-tarea${t.grave ? ' cu-tarea--grave' : ''}"${t.mes ? ` data-ir-mes="${t.mes}"` : ''}><i>${t.grave ? I.alerta : I.info}</i><span><b>${esc(t.texto)}</b><small>${esc(t.ayuda)}</small></span>${I.flecha}</a></li>`).join('')}</ul>`
    : `<p class="cu-al-dia">${I.check}<span><b>Todo al día.</b> No hay facturas por revisar, el banco cuadra y no falta ninguna factura fija.</span></p>`}</section>`;

  // 2. tu dinero (solo en el mes en curso)
  let plata = '';
  if (enCurso) {
    const Dn = dineroHoy();
    plata = `<section class="caja cu-caja cu-plata"><h3>Tu dinero hoy</h3>
      <div class="cu-plata__libre"><small>Te queda libre</small><b class="${Dn.libre < 0 ? 'rojo' : ''}">${dinero(Dn.libre)}</b><span>de ${dinero(Dn.disponible)} en caja y banco</span></div>
      <dl class="cu-dl"><div><dt>Caja (efectivo)</dt><dd>${dinero(Dn.caja)}</dd></div><div><dt>Banco</dt><dd>${dinero(Dn.bancos)}</dd></div>
        ${Dn.comprometido.map(x => `<div class="cu-dl__menos"><dt>${esc(x.concepto)}</dt><dd>−${dinero(x.monto)}</dd></div>`).join('')}
        <div class="cu-dl__total"><dt>Libre</dt><dd>${dinero(Dn.libre)}</dd></div></dl>
      ${(() => { const t = db.porCobrar().reduce((s, x) => s + x.saldo, 0); return t ? `<p class="cu-te-deben"><a href="#/clientes">Además, tus clientes te deben <b>${dinero(t)}</b></a> (no cuenta como libre hasta que te paguen).</p>` : ''; })()}
      <label class="cu-check"><input type="checkbox" id="cobra-itbms"${db.cobraItbms() ? ' checked' : ''}> Mis precios incluyen ITBMS (7 %)</label>
      <p class="nota">Según lo registrado en Enlaza Cuentas. El ITBMS es aproximado: confírmalo con tu contador antes de declarar.</p></section>`;
  }

  // 3. cómo va el mes contra el anterior (a la misma fecha)
  const A = db.libro(), Cv = comoVa(db.ventas(), db.gastos(), mes, hoy(), (desde, hasta) => { const x = resultados(A, desde, hasta); return { ventas: x.totalIngresos, gastos: x.totalGastos, ganancia: x.utilidad }; }), na = nombreMes(Cv.mesAnterior).split(' ')[0], nam = mesSolo(Cv.mesAnterior);
  const filaCv = (t, k, bueno) => `<tr><td>${t}</td><td class="num"><b>${dinero(Cv.actual[k])}</b></td><td class="num tenue">${dinero(Cv.anterior[k])}</td><td class="num">${pctTexto(Cv.cambio[k], bueno)}</td></tr>`;
  const va = `<section class="caja cu-caja cu-va"><h3>${enCurso ? 'Cómo va el mes' : `Cómo fue ${esc(mesSolo(mes))}`}</h3>
    <p class="tenue cu-va__nota">${Cv.enCurso ? `Del 1 al ${Cv.dia}, contra el 1 al ${Cv.dia} de ${nam}.` : `Mes completo, contra ${nam}.`} Sin ITBMS, igual que el estado de resultados.</p>
    <table class="cu-estado"><thead><tr><th></th><th class="num">${esc(nombreMes(mes).split(' ')[0])}</th><th class="num tenue">${esc(na)}</th><th></th></tr></thead><tbody>
      ${filaCv('Ingresos', 'ventas', 'sube')}${filaCv('Gastos', 'gastos', 'baja')}<tr class="cu-estado__final"><td>${Cv.actual.ganancia >= 0 ? 'Ganancia' : 'Pérdida'}</td><td class="num ${Cv.actual.ganancia < 0 ? 'rojo' : ''}">${dinero(Cv.actual.ganancia)}</td><td class="num tenue">${dinero(Cv.anterior.ganancia)}</td><td class="num">${pctTexto(Cv.cambio.ganancia)}</td></tr></tbody></table>
    ${Cv.subieron.length ? `<div class="cu-subieron"><b>Gastos que subieron</b><ul>${Cv.subieron.map(x => `<li><span>${esc(x.categoria)}</span><span class="num">${dinero(x.antes)} → <b>${dinero(x.monto)}</b> <small class="rojo">+${dinero(x.diferencia)}</small></span></li>`).join('')}</ul></div>` : ''}</section>`;

  const arriba = enCurso ? `${guia()}${hacer}<div class="cu-fila">${plata}${va}</div>` : `<div class="cu-fila">${va}<section class="caja cu-caja"><h3>Banco</h3><p class="tenue">${R.banco.length ? `${plural(R.banco.length, 'movimiento', 'movimientos')} · entró ${dinero(R.bancoEntro)} · salió ${dinero(R.bancoSalio)}` : 'No subiste el extracto de este mes.'}</p>${R.sinCuadrar ? `<a class="btn btn--tinta" href="#/banco">${plural(R.sinCuadrar, 'movimiento sin cuadrar', 'movimientos sin cuadrar')}</a>` : R.banco.length ? `<span class="pill pill--pagado">${I.check} Todo cuadra</span>` : ''}${db.mesCerrado(mes) ? ` <span class="pill pill--pagado">Mes cerrado</span>` : ''}</section></div>`;
  return cabecera('Resumen', enCurso ? 'Lo que tienes que hacer, cuánto dinero te queda libre y cómo va el mes.' : 'Cómo fue el mes, comparado con el anterior.',
      `${vivo && enCurso ? `<span class="cu-vivo"><i></i>En vivo · hoy ${dinero(R.hoy)}</span>` : ''}<button type="button" class="btn btn--suave" id="exportar" title="Ventas, gastos, banco y resumen del mes, para tu contador">${I.hoja} Excel del mes</button>`)
    + arriba + `
    <section class="caja cu-caja cu-dia-caja">${dias || '<h3>Ventas por día</h3><p class="tenue">Todavía no hay ventas este mes.</p>'}</section>
    <div class="cu-fila">
      <section class="caja cu-caja"><h3>Ventas por sucursal</h3>${R.porSucursal.length ? `<ul class="cu-barras">${barras(R.porSucursal, maxS)}</ul>` : '<p class="tenue">Sin ventas este mes.</p>'}</section>
      <section class="caja cu-caja"><h3>Gastos por categoría</h3>${R.porCategoria.length ? `<ul class="cu-barras cu-barras--gasto">${barras(R.porCategoria, maxC)}</ul>` : '<p class="tenue">Sin gastos este mes.</p>'}</section></div>`;
};

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarResumen(v) {
  $('#cobra-itbms')?.addEventListener('change', e => { db.ponerCobraItbms(e.target.checked); render(); });
  $('#exportar')?.addEventListener('click', exportar);
  if (!v) return;
  $('#ocultar-guia')?.addEventListener('click', () => { try { localStorage.setItem(claveGuia(), '1'); } catch (_) {} render(); });
}
