// Resumen: pendientes, dinero libre, cómo va el mes y las gráficas; la guía de inicio.
import * as db from '../datos.js?v=a362364d';
import * as C from '../contabilidad.js?v=4d2ad3a8';
import { I } from '../iconos.js?v=08f49dad';
import { comoVa, deudasDeLibros, dineroLibre, itbmsPagado, itbmsSinPagar, proximoItbms } from '../resumen.js?v=a7387825';
import { resultados } from '../contabilidad.js?v=4d2ad3a8';
import { esperandoFija, faltanFijas } from './bandeja.js?v=83de01f6';
import { dialogo, campo, aviso, $, V, cabecera, dinero, esc, fechaCorta, hoyMes, mes, mesSolo, moverMes, nombreMes, plural, render } from './comun.js?v=05028c2e';
import { exportar, hoy } from './movimientos.js?v=e7ef08ad';

// Guía de inicio: lo que conviene hacer al empezar (se esconde cuando está todo, o si la persona la oculta).
const claveGuia = () => `cuadre-guia-oculta-${db.negocio().id}`;
/** Lo fiscal en un solo sitio: lo que cambia el ITBMS de lo que registres y el calendario de impuestos. */
export function dialogoFiscal() {
  dialogo('Configuración fiscal', `<label class="cu-check"><input type="checkbox" name="itbms"${db.cobraItbms() ? ' checked' : ''}> Mis precios incluyen ITBMS (7 %)</label>
    <p class="nota">Si no cobras ITBMS, déjalo sin marcar. Puedes cambiarlo en cada venta.</p>
    ${campo('El negocio es', `<select name="tipo"><option value="juridica"${db.tipoContribuyente() === 'juridica' ? ' selected' : ''}>Persona jurídica (sociedad anónima, S. de R.L.)</option><option value="natural"${db.tipoContribuyente() === 'natural' ? ' selected' : ''}>Persona natural</option></select>`)}
    <p class="nota">Si no estás seguro, pregúntale a tu contador: cambia las fechas y la forma de la declaración de renta.</p>`, d => {
    db.ponerCobraItbms(!!d.itbms); db.ponerTipoContribuyente(d.tipo);
    try { localStorage.setItem(`cuadre-fiscal-${db.negocio().id}`, '1'); } catch (_) {}
    render(); aviso('Configuración fiscal guardada');
  });
}
function guia() {
  if (db.rol() === 'contador' || !db.enModoReal()) return '';   // la demostración ya viene con datos
  try { if (localStorage.getItem(claveGuia())) return ''; } catch (_) {}
  const G = db.guiaDeInicio(), hechos = G.filter(x => x.ok).length;
  if (hechos === G.length) return '';
  const sigue = G.find(x => !x.ok);
  const boton = (x, clase, texto) => x.accion ? `<button type="button" class="btn ${clase}" data-guia-accion="${x.accion}">${texto}</button>` : `<a class="btn ${clase}" href="${x.ir}">${texto}</a>`;
  return `<section class="caja cu-caja cu-guia-inicio"><h3>${hechos ? 'Termina de configurar tu negocio' : `Te damos la bienvenida, ${esc(db.negocio().nombre || 'vamos a empezar')}`} <span class="pill pill--info">${hechos} de ${G.length}</span><button type="button" class="enlace-btn cu-guia-ocultar" id="ocultar-guia">Ocultar</button></h3>
    <ol class="cu-pasos-inicio">${G.map(x => `<li class="${x.ok ? 'cu-ok' : ''}">${x.ok ? I.check : `<i>${G.indexOf(x) + 1}</i>`}<span><b>${esc(x.texto)}</b><small>${esc(x.ayuda)}</small></span>${x.ok ? '' : boton(x, 'btn--mini btn--suave', x.accion ? 'Hacerlo' : 'Ir')}</li>`).join('')}</ol>
    <div class="cu-guia-acciones">${boton(sigue, 'btn--tinta', 'Continuar configuración')}<a class="btn btn--suave" href="./#ejemplo" target="_blank" rel="noopener">Explorar con datos de ejemplo</a></div></section>`;
}

// Resumen: lo que hay que hacer, cuánto dinero queda libre y cómo va el mes contra el anterior. Los gráficos, abajo.
const pctTexto = (n, bueno = 'sube') => n === null ? '' : n === 0 ? '<small class="tenue">igual</small>' : `<small class="${(n >= 0) === (bueno === 'sube') ? 'verde' : 'rojo'}">${n >= 0 ? '▲' : '▼'} ${Math.abs(n)} %</small>`;
function pendientesHoy() {
  const m = hoyMes(), ant = moverMes(m, -1), lista = [];
  const pend = db.porRevisar().length; if (pend) lista.push({ grave: true, ir: '#/bandeja', boton: 'Revisar bandeja', texto: plural(pend, 'documento por revisar', 'documentos por revisar'), ayuda: pend === 1 ? 'Espera tu visto bueno en la Bandeja.' : 'Esperan tu visto bueno en la Bandeja.' });
  for (const f of faltanFijas().filter(f => !esperandoFija(f))) lista.push({ grave: true, ir: '#/bandeja', boton: 'Ver facturas fijas', texto: `No ha llegado la factura de ${f.proveedor}`, ayuda: `${dinero(f.monto)} · suele llegar cerca del ${f.dia}${f.banco ? ' · el pago ya salió en el banco' : ''}` });
  const sinCuadrar = db.mes(m).sinCuadrar + (db.mesCerrado(ant) ? 0 : db.mes(ant).sinCuadrar);
  if (sinCuadrar) lista.push({ grave: false, ir: '#/banco', boton: 'Ir al banco', texto: plural(sinCuadrar, 'movimiento del banco sin cuadrar', 'movimientos del banco sin cuadrar'), ayuda: 'Puede ser algo que falta registrar.' });
  const I7 = proximoItbms(hoy()), itbms = db.itbms430(I7.mes).aPagar, pagado = itbmsPagado(db.libro(), moverMes(I7.mes, 1), hoy());
  const falta = Math.max(0, Math.round((itbms - pagado) * 100) / 100);
  if (I7.dias <= 10 && (falta > 0 || !pagado)) lista.push({ grave: I7.dias <= 5, ir: '#/cierre', boton: 'Ver ITBMS', mes: I7.mes, texto: `${pagado ? 'Falta pagar' : 'Declarar'} el ITBMS de ${mesSolo(I7.mes)}: ${dinero(falta)}`, ayuda: `Vence el ${fechaCorta(I7.vence)} (${I7.dias === 0 ? 'hoy' : I7.dias === 1 ? 'mañana' : `en ${I7.dias} días`}). Formulario 430.` });
  const R = db.mes(ant);
  if (!db.mesCerrado(ant) && (R.ventas.length || R.gastos.length) && Number(hoy().slice(8, 10)) >= 5) lista.push({ grave: false, ir: '#/cierre', boton: 'Ver el cierre', mes: ant, texto: `Cerrar ${mesSolo(ant)}`, ayuda: 'Revisa la lista con tu contador y ciérralo para que no cambie.' });
  const deuda = db.porPagar(), vencidas = deuda.filter(x => x.estado === 'vencida'), pronto = deuda.filter(x => x.estado === 'por_vencer');
  if (vencidas.length) lista.push({ grave: true, ir: '#/proveedores', boton: 'Ver facturas', texto: `${plural(vencidas.length, 'factura de proveedor vencida', 'facturas de proveedores vencidas')}: ${dinero(vencidas.reduce((x, y) => x + y.saldo, 0))}`, ayuda: vencidas.map(x => x.gasto.proveedor).filter((v, k, a) => a.indexOf(v) === k).join(', ') });
  if (pronto.length) lista.push({ grave: false, ir: '#/proveedores', boton: 'Ver facturas', texto: `${plural(pronto.length, 'factura vence', 'facturas vencen')} esta semana: ${dinero(pronto.reduce((x, y) => x + y.saldo, 0))}`, ayuda: pronto.map(x => `${x.gasto.proveedor} (${fechaCorta(x.vence)})`).join(', ') });
  const cobrar = db.porCobrar().filter(x => x.estado === 'vencida');
  if (cobrar.length) lista.push({ grave: true, ir: '#/clientes', boton: 'Cobrar', texto: `${plural(cobrar.length, 'venta a crédito vencida', 'ventas a crédito vencidas')}: te deben ${dinero(cobrar.reduce((x, y) => x + y.saldo, 0))}`, ayuda: cobrar.map(x => x.venta.cliente).filter((v, k, a) => a.indexOf(v) === k).join(', ') });
  for (const x of db.proximos(7).filter(x => x.tipo === 'propio')) lista.push({ grave: x.dias <= 2, ir: '#/cierre', boton: 'Ver calendario', texto: x.titulo, ayuda: `${x.dias === 0 ? 'Hoy' : x.dias === 1 ? 'Mañana' : `En ${x.dias} días`} · ${fechaCorta(x.fecha)}${x.nota ? ` · ${x.nota}` : ''}` });
  const sinRuc = db.mes(m).gastos.filter(g => g.monto >= 50 && !g.proveedor_ruc).length;
  if (sinRuc) lista.push({ grave: false, ir: '#/gastos', boton: 'Ver gastos', texto: plural(sinRuc, 'factura grande sin RUC', 'facturas grandes sin RUC'), ayuda: 'Lo pide el informe de compras de la DGI.' });
  return lista;
}
const finDe = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10);
function dineroHoy() {
  const m = hoyMes(), I7 = proximoItbms(hoy()), A = db.libro(), S = C.saldos(A, '', hoy());
  const I = itbmsSinPagar(A, hoy(), db.itbms430(m).aPagar), ant = moverMes(m, -1);
  const itbms = [{ concepto: `ITBMS sin pagar hasta ${mesSolo(ant)}${I7.mes === ant ? ` (vence el ${fechaCorta(I7.vence)})` : ''}`, monto: I.atrasado }, { concepto: `ITBMS acumulado de ${mesSolo(m)}`, monto: I.delMes }];
  // una factura fija sigue pendiente hasta que se registre, aunque su pago ya se vea en el banco: el saldo de los libros todavía no bajó
  const fijas = [...faltanFijas().filter(f => f.mes !== m), ...db.fijos(m).filter(f => f.estado !== 'llego')];
  const cxp = -(S.get('2101')?.saldo ?? 0);
  return dineroLibre(S, [...itbms, ...(fijas.length ? [{ concepto: `Facturas fijas por pagar (${fijas.map(f => f.proveedor).join(', ')})`, monto: fijas.reduce((x, f) => x + f.monto, 0) }] : []), { concepto: 'Facturas de proveedores por pagar', monto: cxp }, ...deudasDeLibros(S)]);
}
/** Ventas por día del mes: cada día hasta hoy (o hasta fin de mes), con líneas de referencia en dólares. */
function graficaDias(porDia, m, enCurso, que = 'ventas') {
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
    return `<li class="${esHoy ? 'hoy ' : ''}${esMejor ? 'mejor ' : ''}${finDe(x.d) ? 'finde' : ''}" title="${esc(fechaCorta(`${m}-${String(x.d).padStart(2, '0')}`))}: ${x.monto ? dinero(x.monto) : `sin ${que}`}">
      <span class="cu-dia__col" style="--h:${h.toFixed(1)}%">${etiqueta}<i style="height:${h.toFixed(1)}%"></i></span><small>${x.d}</small></li>`;
  }).join('');
  const lineas = [3, 2, 1].map(k => `<span style="bottom:${(k / 3 * 100).toFixed(2)}%"><b>${corto(paso * k)}</b></span>`).join('');
  return `<div class="cu-dia-cab"><p><span>Total <b>${dinero(total)}</b> con ITBMS</span><span>Promedio <b>${dinero(total / (conVentas.length || 1))}</b> por día con ${que}</span><span>Mejor día <b>${mejor.d}</b> (${dinero(mejor.monto)})</span></p></div>
    <div class="cu-dia-graf"><div class="cu-dia-lineas" aria-hidden="true">${lineas}</div><ol class="cu-dia-barras" style="--n:${dias.length}">${barras}</ol></div>`;
}
let grafica = 'ventas';
/** El resultado de los últimos seis meses (ingresos menos gastos, sin ITBMS), con lo negativo hacia abajo. */
function graficaResultado(A, m) {
  const meses = [5, 4, 3, 2, 1, 0].map(k => moverMes(m, -k));
  const L = meses.map(x => { const [y, mm] = x.split('-').map(Number); return { m: x, v: resultados(A, `${x}-01`, `${x}-${String(new Date(y, mm, 0).getDate()).padStart(2, '0')}`).utilidad }; });
  const tope = Math.max(1, ...L.map(x => Math.abs(x.v)));
  return `<div class="cu-dia-cab"><p><span>Ganancia o pérdida de cada mes, sin ITBMS</span></p></div>
    <ol class="cu-res-meses">${L.map(x => `<li class="${x.v < 0 ? 'neg' : ''}" title="${esc(nombreMes(x.m))}: ${dinero(x.v)}"><span class="arriba">${x.v >= 0 ? `<i style="height:${(x.v / tope * 100).toFixed(1)}%"></i>` : ''}</span><span class="abajo">${x.v < 0 ? `<i style="height:${(-x.v / tope * 100).toFixed(1)}%"></i>` : ''}</span><b>${dinero(x.v)}</b><small>${esc(mesSolo(x.m))}</small></li>`).join('')}</ol>`;
}
const CORTO = { banco: 'Extracto del banco subido', cuadre: 'Banco conciliado', gastos: 'Gastos registrados', inventario: 'Inventario contado', ruc: 'Facturas grandes con RUC', fijos: 'Facturas fijas recibidas', planilla: 'Planilla registrada', itbms: 'ITBMS revisado', compras43: 'Informe de compras completo' };
/** Cómo está la contabilidad del mes: las mismas verificaciones de «Cierre del mes». */
function estadoDelMes() {
  const cerradoYa = db.mesCerrado(mes), L = db.listaDeCierre(mes), ok = L.filter(x => x.ok).length, pct = L.length ? Math.round(ok / L.length * 100) : 0;
  const R = db.mes(mes);
  if (!cerradoYa && !R.ventas.length && !R.gastos.length && !R.banco.length) return `<section class="caja cu-caja cu-estmes"><h3>Estado del mes</h3><p class="tenue">Todavía no hay nada registrado en ${esc(mesSolo(mes))}.</p><a class="btn btn--mini btn--suave" href="#/cierre">Ver el cierre del mes</a></section>`;
  if (cerradoYa) return `<section class="caja cu-caja cu-estmes"><h3>Estado del mes</h3><p class="cu-al-dia">${I.check}<span><b>${esc(nombreMes(mes))} está cerrado.</b> Ya no cambia.</span></p><a class="btn btn--mini btn--suave" href="#/cierre">Ver el cierre</a></section>`;
  return `<section class="caja cu-caja cu-estmes"><h3>Estado del mes <small>${ok} de ${L.length} listo${ok === 1 ? '' : 's'}</small></h3>
    <div class="cu-avance" role="img" aria-label="${pct} % del cierre listo"><i style="width:${pct}%"></i></div>
    <ul>${L.map(x => `<li class="${x.ok ? 'ok' : ''}">${x.ok ? I.check : '<i></i>'}<span>${esc(CORTO[x.id] ?? x.texto)}</span></li>`).join('')}</ul>
    <a class="btn btn--mini btn--suave" href="#/cierre">Ver el cierre del mes</a></section>`;
}
V.resumen = () => {
  const R = db.mes(mes), enCurso = mes === hoyMes();
  const vivo = db.integraciones().some(x => x.estado === 'conectada');
  const A = db.libro(), Cv = comoVa(db.ventas(), db.gastos(), mes, hoy(), (desde, hasta) => { const x = resultados(A, desde, hasta); return { ventas: x.totalIngresos, gastos: x.totalGastos, ganancia: x.utilidad }; }), nam = mesSolo(Cv.mesAnterior);
  const Dn = enCurso ? dineroHoy() : null;

  // 1. las cuatro cifras
  const cifra = (clase, titulo, valor, pie, ir, texto, cuando = mesSolo(mes)) => `<article class="cu-cifra ${clase}"><small>${titulo}<em>${cuando}</em></small><b class="${valor < 0 ? 'rojo' : ''}">${dinero(valor)}</b><span>${pie}</span>${ir ? `<a href="${ir}">${texto} ${I.flecha}</a>` : ''}</article>`;
  const contra = (k, bueno) => Cv.cambio[k] === null ? `en ${nam}: ${dinero(Cv.anterior[k])}` : `${pctTexto(Cv.cambio[k], bueno)} frente a ${nam}`;
  const primera = enCurso
    ? cifra('cu-cifra--plata cu-plata', 'Dinero libre', Dn.libre, `de ${dinero(Dn.disponible)} en caja y banco`, '#cu-calculo', 'Cómo se calcula', 'hoy')
    // el saldo al terminar ese mes; lo que entró y salió va debajo (la diferencia sola parecía una cuenta en rojo)
    : cifra('cu-cifra--plata', 'En el banco', dineroLibre(C.saldos(A, '', finDe(mes))).bancos, R.banco.length ? `entró ${dinero(R.bancoEntro)} · salió ${dinero(R.bancoSalio)}` : 'No subiste el extracto de este mes', '#/banco', R.sinCuadrar ? plural(R.sinCuadrar, 'movimiento sin cuadrar', 'movimientos sin cuadrar') : 'Ver el banco', `al ${fechaCorta(finDe(mes))}`);
  const cifras = `<div class="cu-cifras">${primera}
    ${cifra('', 'Ventas', Cv.actual.ventas, contra('ventas', 'sube'), '#/ventas', 'Ver ventas')}
    ${cifra('', 'Gastos', Cv.actual.gastos, contra('gastos', 'baja'), '#/gastos', 'Ver gastos')}
    ${cifra('', Cv.actual.ganancia >= 0 ? 'Ganancia' : 'Pérdida', Cv.actual.ganancia, `en ${nam}: ${dinero(Cv.anterior.ganancia)}`, '#/estados', 'Ver el detalle')}</div>
    <p class="cu-cifras__nota">Ventas, gastos y resultado sin ITBMS, como en el estado de resultados.${Cv.enCurso ? ` Del 1 al ${Cv.dia}, contra los mismos días de ${nam}.` : ` Mes completo, contra ${nam}.`}</p>`;

  // 2. de dónde sale el dinero libre (cerrado hasta que se pida)
  const calculo = !enCurso ? '' : `<details class="caja cu-caja cu-calculo" id="cu-calculo"><summary>Cómo se calcula tu dinero libre</summary>
      <dl class="cu-dl"><div><dt>Caja (efectivo)</dt><dd>${dinero(Dn.caja)}</dd></div><div><dt>Banco</dt><dd>${dinero(Dn.bancos)}</dd></div>
        ${Dn.comprometido.map(x => `<div class="cu-dl__menos"><dt>${esc(x.concepto)}</dt><dd>−${dinero(x.monto)}</dd></div>`).join('')}
        <div class="cu-dl__total"><dt>Libre</dt><dd>${dinero(Dn.libre)}</dd></div></dl>
      ${(() => { const p = -(C.saldos(db.libro(), '', hoy()).get('2108')?.saldo ?? 0); return p > 0.004 ? `<p class="nota">No resta lo acumulado de décimo, vacaciones y prima (${dinero(p)}), que se paga más adelante.</p>` : ''; })()}
      ${(() => { const t = db.porCobrar().reduce((s, x) => s + x.saldo, 0); return t ? `<p class="cu-te-deben"><a href="#/clientes">Además, tus clientes te deben <b>${dinero(t)}</b></a> (no cuenta como libre hasta que te paguen).</p>` : ''; })()}
      <label class="cu-check"><input type="checkbox" id="cobra-itbms"${db.cobraItbms() ? ' checked' : ''}> Mis precios incluyen ITBMS (7 %)</label>
      <p class="nota">Según lo registrado en Enlaza Cuentas. El ITBMS es aproximado: confírmalo con tu contador antes de declarar.</p></details>`;

  // 3. lo que requiere atención (solo el mes en curso) junto al estado de la contabilidad
  const P = enCurso ? [...pendientesHoy()].sort((a, b) => Number(b.grave) - Number(a.grave)) : [];
  const tarea = t => `<li class="cu-atn${t.grave ? ' cu-atn--grave' : ''}"><i></i><span><b>${esc(t.texto)}</b><small>${esc(t.ayuda)}</small></span><a class="btn btn--mini btn--suave" href="${t.ir}"${t.mes ? ` data-ir-mes="${t.mes}"` : ''}>${t.boton}</a></li>`;
  const hacer = !enCurso ? '' : `<section class="caja cu-caja cu-hacer"><h3>Requiere tu atención ${P.length ? `<span class="pill pill--aviso">${P.length}</span>` : ''}</h3>${P.length
    ? `<ul class="cu-atns">${P.slice(0, 4).map(tarea).join('')}</ul>${P.length > 4 ? `<details class="cu-mas-atn"><summary>Ver ${plural(P.length - 4, 'tarea más', 'tareas más')}</summary><ul class="cu-atns">${P.slice(4).map(tarea).join('')}</ul></details>` : ''}`
    : db.ventas().length || db.gastos().length || db.banco().length ? `<p class="cu-al-dia">${I.check}<span><b>Todo al día.</b> No hay documentos por revisar, el banco cuadra y no falta ninguna factura fija.</span></p>`
    : '<p class="tenue">Todavía no hay nada registrado. Empieza con tus saldos iniciales (en Libros contables) o registra tu primera venta o gasto.</p>'}</section>`;

  // 4. la evolución
  const gastosDia = Object.entries(R.gastos.reduce((o, g) => { o[g.fecha] = (o[g.fecha] || 0) + g.monto; return o; }, {})).map(([fecha, monto]) => ({ fecha, monto })).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const dibujo = grafica === 'resultado' ? graficaResultado(A, mes) : graficaDias(grafica === 'gastos' ? gastosDia : R.porDia, mes, enCurso, grafica)
    || `<p class="tenue">Todavía no hay ${grafica} este mes.</p>`;
  const evolucion = `<section class="caja cu-caja cu-dia-caja cu-evol cu-evol--${grafica}"><div class="cu-evol__cab"><h3>Cómo va ${enCurso ? 'el mes' : esc(mesSolo(mes))}</h3><div class="seg cu-tabs" role="tablist">${[['ventas', 'Ventas'], ['gastos', 'Gastos'], ['resultado', 'Resultado']].map(([id, t]) => `<button type="button" role="tab" data-grafica="${id}" aria-selected="${grafica === id}">${t}</button>`).join('')}</div></div>${dibujo}</section>`;

  // 5. el reparto
  // los gastos salen de los libros, como la tarjeta de arriba: sin ITBMS y con la planilla
  const porCuenta = resultados(A, `${mes}-01`, enCurso ? hoy() : `${mes}-31`).gastos.filter(x => x.monto > 0).map(x => ({ nombre: x.nombre, monto: x.monto })).sort((a, b) => b.monto - a.monto);
  const maxS = Math.max(1, ...R.porSucursal.map(x => x.monto)), maxC = Math.max(1, ...porCuenta.map(x => x.monto));
  const barras = (lista, max) => lista.map(x => `<li><span>${esc(x.nombre)}</span><i><i style="width:${Math.round(x.monto / max * 100)}%"></i></i><b>${dinero(x.monto)}</b></li>`).join('');
  const conSucursal = R.porSucursal.some(x => x.nombre !== 'Sin sucursal');
  const reparto = `<div class="cu-fila">${conSucursal ? `<section class="caja cu-caja"><h3>Ventas por sucursal</h3><ul class="cu-barras">${barras(R.porSucursal, maxS)}</ul></section>` : ''}
    <section class="caja cu-caja"><h3>Gastos por categoría <span class="tenue">· sin ITBMS</span></h3>${porCuenta.length ? `<ul class="cu-barras cu-barras--gasto">${barras(porCuenta, maxC)}</ul>` : '<p class="tenue">Sin gastos este mes.</p>'}
      ${Cv.subieron.length ? `<div class="cu-subieron"><b>Gastos que subieron</b><ul>${Cv.subieron.map(x => `<li><span>${esc(x.categoria)}</span><span class="num">${dinero(x.antes)} → <b>${dinero(x.monto)}</b> <small class="rojo">+${dinero(x.diferencia)}</small></span></li>`).join('')}</ul></div>` : ''}</section></div>`;

  return cabecera('Resumen', enCurso ? 'Así está tu negocio hoy.' : 'Cómo fue el mes, comparado con el anterior.',
      `${vivo && enCurso ? `<span class="cu-vivo"><i></i>En vivo · hoy ${dinero(R.hoy)}</span>` : ''}<button type="button" class="btn btn--suave" id="exportar" title="Ventas, gastos, banco y resumen del mes, para tu contador">${I.hoja} Excel del mes</button>`)
    + (enCurso ? guia() : '') + cifras + calculo + `<div class="cu-fila cu-fila--tablero">${hacer}${estadoDelMes()}</div>` + evolucion + reparto;
};

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarResumen(v) {
  $('#cobra-itbms')?.addEventListener('change', e => { db.ponerCobraItbms(e.target.checked); render(); });
  $('#exportar')?.addEventListener('click', exportar);
  if (!v) return;
  $('#ocultar-guia')?.addEventListener('click', () => { try { localStorage.setItem(claveGuia(), '1'); } catch (_) {} render(); });
  v.addEventListener('click', e => {
    const g = e.target.closest('[data-grafica]'); if (g) { grafica = g.dataset.grafica; return render(); }
    const c = e.target.closest('a[href="#cu-calculo"]'); if (c) { e.preventDefault(); const d = $('#cu-calculo'); d.open = true; d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  });
}
