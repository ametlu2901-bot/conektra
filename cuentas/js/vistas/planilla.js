// Planilla: empleados, quincenas, liquidaciones y prestaciones.
import * as db from '../datos.js?v=a362364d';
import { I } from '../iconos.js?v=08f49dad';
import { alCambiarDeNegocio, $, $$, V, aviso, campo, dialogo, dinero, esc, fechaCorta, fijar, hoyMes, mes, mesSolo, opciones, planillaAbierta, redibujarSinPerderCursor, render } from './comun.js?v=05028c2e';
import { botonImprimir, impreso } from './libros.js?v=6bd68a3f';
import { hoy } from './movimientos.js?v=6bd68a3f';

let planillaTab = 'planillas';
alCambiarDeNegocio(() => { planillaTab = 'planillas'; });
// ------------------------------------------------------------------ planilla
const ETQ_TASAS = [['seguroEmpleado', 'Seguro social: empleado (%)'], ['seguroPatrono', 'Seguro social: patrono (%)'], ['educativoEmpleado', 'Seguro educativo: empleado (%)'], ['educativoPatrono', 'Seguro educativo: patrono (%)'],
  ['riesgos', 'Riesgos profesionales: patrono (%) · la de tu actividad (CSS)'], ['decimoSeguroEmpleado', 'Seguro social sobre el décimo: empleado (%)'], ['decimoSeguroPatrono', 'Seguro social sobre el décimo: patrono (%)'], ['vacaciones', 'Provisión de vacaciones (%)'], ['prima', 'Prima de antigüedad (%)']];
V.planilla = () => {
  const tabs = [['planillas', 'Planillas'], ['empleados', `Empleados (${db.empleados().filter(e => !e.salida).length})`], ['prestaciones', 'Prestaciones'], ['tasas', 'Configuración de tasas']].map(([id, t]) => `<button type="button" role="tab" data-planilla-tab="${id}" aria-selected="${planillaTab === id}">${t}</button>`).join('');
  let cuerpo = '';
  if (planillaTab === 'empleados') {
    const L = db.empleados();
    cuerpo = `<div class="cu-acc"><button type="button" class="btn btn--tinta" id="nuevo-empleado">${I.mas} Agregar empleado</button></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Empleado</th><th>Cargo</th><th>Pago</th><th class="num">Salario mensual</th><th>Ingreso</th><th></th></tr></thead><tbody>
      ${L.map(e => `<tr class="${e.salida ? 'cu-baja' : ''}"><td><b>${esc(e.nombre)}</b><small>${e.cedula ? `Cédula ${esc(e.cedula)}` : 'Sin cédula'}</small></td><td>${esc(e.cargo) || '<span class="tenue">—</span>'}</td><td class="tenue">${e.pago === 'quincenal' ? 'Por quincena' : 'Por mes'}</td><td class="num"><b>${dinero(e.salario)}</b></td><td class="tenue">${fechaCorta(e.ingreso)}${e.salida ? ` · salió el ${fechaCorta(e.salida)}` : ''}</td>
        <td class="acciones"><button type="button" class="icono-btn" data-editar-empleado="${esc(e.id)}" aria-label="Editar">${I.lapiz}</button>${e.salida ? '' : `<button type="button" class="btn btn--mini btn--suave" data-baja-empleado="${esc(e.id)}">Dar de baja</button>`}</td></tr>`).join('') || '<tr><td colspan="6" class="vacio">Agrega a tus empleados para hacer la planilla.</td></tr>'}</tbody></table></div>`;
  } else if (planillaTab === 'prestaciones') {
    const P = db.prestacionesActuales().filter(x => x.total || !x.empleado.salida), tot = k => P.reduce((s, x) => s + x[k], 0);
    cuerpo = `<p class="tenue cu-ayuda-tabla">Lo que se le debe a cada empleado por décimo tercer mes (desde el último pago), vacaciones y prima de antigüedad. Sale de las planillas aprobadas; en libros está en la cuenta 2108.</p>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Empleado</th><th class="num">Décimo por pagar</th><th class="num">Vacaciones</th><th class="num">Prima de antigüedad</th><th class="num">Total</th></tr></thead><tbody>
      ${P.map(x => `<tr><td><b>${esc(x.empleado.nombre)}</b>${x.empleado.salida ? (() => { const liq = db.planillas().find(p => p.tipo === 'liquidacion' && p.lineas.some(l => l.empleado_id === x.empleado.id)); return liq ? `<small>De baja · <button type="button" class="enlace-btn" data-abrir-planilla="${esc(liq.id)}">${liq.estado === 'aprobada' ? 'liquidado' : 'liquidación en borrador'}</button></small>` : `<small>De baja desde ${fechaCorta(x.empleado.salida)} · <button type="button" class="enlace-btn" data-liquidar="${esc(x.empleado.id)}">Liquidar</button></small>`; })() : ''}</td><td class="num">${dinero(x.decimo)}</td><td class="num">${dinero(x.vacaciones)}</td><td class="num">${dinero(x.prima)}</td><td class="num"><b>${dinero(x.total)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="vacio">Todavía no hay planillas aprobadas.</td></tr>'}</tbody>
      ${P.length ? `<tfoot><tr><td>Total</td><td class="num">${dinero(tot('decimo'))}</td><td class="num">${dinero(tot('vacaciones'))}</td><td class="num">${dinero(tot('prima'))}</td><td class="num"><b>${dinero(tot('total'))}</b></td></tr></tfoot>` : ''}</table></div>`;
  } else if (planillaTab === 'tasas') {
    const T = db.tasasPlanilla();
    cuerpo = `<section class="caja cu-caja"><h3>Tasas de la planilla</h3><p class="tenue">Con estas tasas se calculan las planillas nuevas (las aprobadas guardan las suyas). Vienen como en Panamá; <b>confirma las vigentes con tu contador</b>: la reforma de la CSS va cambiando las cuotas, y riesgos profesionales depende de la actividad. Para otro país, cámbialas aquí.</p>
      <form id="form-tasas" class="cu-tasas">${ETQ_TASAS.map(([k, t]) => k === 'seguroPatrono'
        ? campo('Seguro social: patrono (%) · vacío = según la ley', `<input name="${k}" type="number" step="0.01" min="0" max="50" value="${T[k] === 'ley' ? '' : T[k]}" placeholder="${db.cuotaPatronalHoy()} (ley)">`)
        : campo(t, `<input name="${k}" type="number" step="0.01" min="0" max="50" value="${T[k]}">`)).join('')}
        <p class="nota cu-tasas__nota">Seguro social del patrono según la reforma de la CSS (Ley 462 de 2025): 13,25 % desde abril de 2025, 14,25 % desde el 1 de marzo de 2027 y 15,25 % desde el 1 de marzo de 2029; cada planilla usa la que toca en su fecha. Riesgos profesionales: la tarifa que la CSS le asignó a tu actividad (va de 0,56 % a 5,67 %).</p>
        <label class="cu-check"><input type="checkbox" name="decimo"${T.decimo ? ' checked' : ''}> Hay décimo tercer mes (se provisiona 1/12 de lo ganado y se paga en 3 partidas)</label>
        <div class="cu-isr-tramos"><span class="cu-mini-t">Impuesto sobre la renta de salarios (tabla anual por tramos)</span>${T.isrTramos.map((t, k) => `<div class="cu-dos3"><input name="tramo-desde-${k}" type="number" value="${t.desde}" aria-label="Desde"><input name="tramo-hasta-${k}" type="number" value="${t.hasta ?? ''}" placeholder="En adelante" aria-label="Hasta"><input name="tramo-tasa-${k}" type="number" step="0.01" value="${t.tasa}" aria-label="Tasa %"></div>`).join('')}<small class="tenue">Desde · hasta · tasa %. Lo que está por debajo del primer tramo no paga.</small></div>
        <button class="btn btn--tinta">Guardar tasas</button></form></section>`;
  } else if (planillaAbierta) cuerpo = panelPlanillaAbierta(planillaAbierta);
  else {
    const L = [...db.planillas()].sort((a, b) => b.fecha.localeCompare(a.fecha));
    const avisoRiesgos = db.empleados().length && !db.riesgosPuestos() ? `<div class="caja cu-cerrado">${I.info}<span><b>Pon tu tarifa de riesgos profesionales.</b> Se está usando 0,98 % de ejemplo, pero la CSS la fija según tu actividad (de 0,56 % a 5,67 %). <button type="button" class="btn btn--mini btn--tinta" data-planilla-tab="tasas">Ir a Tasas</button></span></div>` : '';
    cuerpo = avisoRiesgos + proximaPlanilla(L) + `<div class="cu-acc"><button type="button" class="btn btn--tinta" id="nueva-planilla"${db.empleados().length ? '' : ' disabled title="Primero agrega a tus empleados"'}>${I.mas} Nueva planilla</button><span class="tenue">Se calcula sola con el salario y las tasas; agrega horas extra, vacaciones o descuentos y apruébala. Su asiento va solo a los libros.</span></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Planilla</th><th>Pago</th><th>Estado</th><th class="num">Empleados</th><th class="num">Bruto</th><th class="num">Neto a pagar</th><th class="num">Costo total</th></tr></thead><tbody>
      ${L.map(p => { const T = db.totalesDe(p); return `<tr class="cu-fila-link" data-abrir-planilla="${esc(p.id)}" tabindex="0"><td><b>${esc(db.nombrePlanilla(p))}</b></td><td class="tenue">${fechaCorta(p.fecha)}</td><td>${p.estado === 'aprobada' ? '<span class="pill pill--pagado">Aprobada</span>' : '<span class="pill pill--aviso">Borrador</span>'}</td><td class="num">${p.lineas.length}</td><td class="num">${dinero(T.bruto)}</td><td class="num"><b>${dinero(T.neto)}</b></td><td class="num tenue">${dinero(T.costo)}</td></tr>`; }).join('') || '<tr><td colspan="7" class="vacio">Todavía no hay planillas.</td></tr>'}</tbody></table></div>`;
  }
  return `<div class="cab-vista"><div><h1>Planilla</h1><p>Empleados, quincenas, décimo tercer mes y prestaciones, con sus cuotas e impuesto. Todo va solo a los libros.</p></div></div><div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${tabs}</div></div>${cuerpo}`;
};
/** La que toca ahora: el borrador que falta aprobar o el siguiente período sin planilla. */
function proximaPlanilla(L) {
  const activos = db.empleados().filter(e => !e.salida);
  if (!activos.length) return `<section class="caja cu-prox"><div class="cu-prox__txt"><small>Para empezar</small><b>Agrega a tus empleados</b><span>Con su salario y si se les paga por quincena o por mes.</span></div><button type="button" class="btn btn--tinta" data-planilla-tab="empleados">Agregar empleados</button></section>`;
  const borrador = L.filter(p => p.estado === 'borrador').sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  let periodo, fecha, lineas;
  if (borrador) ({ periodo, fecha, lineas } = borrador);
  else {
    const hecha = new Set(L.map(p => p.periodo));
    const siguiente = quincenal => {
      let [a, m] = hoy().slice(0, 7).split('-').map(Number), q = +hoy().slice(8, 10) <= 15 ? 1 : 2, per, f;
      for (let i = 0; i < 6; i++) {
        const mm = `${a}-${String(m).padStart(2, '0')}`;
        per = quincenal ? `${mm}-${q}` : mm;
        f = quincenal && q === 1 ? `${mm}-15` : new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
        if (!hecha.has(per)) break;
        if (quincenal && q === 1) q = 2; else { q = 1; m++; if (m > 12) { m = 1; a++; } }
      }
      return { periodo: per, fecha: f };
    };
    // con gente de los dos pagos, toca la que se paga antes (a igual fecha, la quincena)
    ({ periodo, fecha } = [['quincenal', true], ['mensual', false]].filter(([p]) => activos.some(e => e.pago === p)).map(([, q]) => siguiente(q)).sort((x, y) => x.fecha.localeCompare(y.fecha))[0]);
    lineas = db.previaPlanilla(periodo, fecha);
  }
  const neto = db.totalesDe({ lineas }).neto;
  return `<section class="caja cu-prox">
    <div class="cu-prox__txt"><small>${borrador ? 'Falta aprobar' : 'Próxima planilla'}</small><b>${esc(db.nombrePlanilla({ periodo, tipo: borrador?.tipo ?? 'regular', lineas }))}</b><span class="pill ${borrador ? 'pill--aviso' : 'pill--neutro'}">${borrador ? 'Borrador' : 'Sin calcular'}</span></div>
    <dl><div><dt>Fecha de pago</dt><dd>${fechaCorta(fecha)}</dd></div><div><dt>Empleados</dt><dd>${lineas.length}</dd></div><div><dt>${borrador ? 'Neto a pagar' : 'Neto estimado'}</dt><dd>${dinero(neto)}</dd></div></dl>
    ${borrador ? `<button type="button" class="btn btn--tinta" data-revisar-planilla="${esc(borrador.id)}">Revisar y aprobar</button>` : `<button type="button" class="btn btn--tinta" data-preparar="${esc(periodo)}" data-pago="${fecha}">Preparar esta planilla</button>`}</section>`;
}
/** Dónde va la planilla, de elegir el período a aprobarla. */
const pasosPlanilla = aprobada => `<ol class="cu-pasos-pl">${['Período', 'Empleados', 'Ajustes', 'Cálculo', 'Aprobar'].map((t, i) => `<li class="${aprobada || i < 2 ? 'hecho' : i < 4 ? 'ahora' : ''}"${!aprobada && (i === 2 || i === 3) ? ' aria-current="step"' : ''}><i>${aprobada || i < 2 ? I.check : i + 1}</i>${t}</li>`).join('')}</ol>`;
function panelPlanillaAbierta(pid) {
  const p = db.planillas().find(x => x.id === pid); if (!p) { fijar.planillaAbierta(null); return ''; }
  const T = db.totalesDe(p), borr = p.estado === 'borrador', regular = p.tipo === 'regular';
  const inp = (l, k) => borr && regular ? `<input class="cu-pl-in" type="number" step="0.01" min="0" value="${l.ajustes?.[k] || ''}" placeholder="0" data-pl-emp="${esc(l.empleado_id)}" data-pl-k="${k}" aria-label="${k}">` : (l[k] ? dinero(l[k]) : '<span class="tenue">—</span>');
  const nominal = p.periodo.length > 7 ? 15 : 30;
  const diasDe = l => borr ? `<input class="cu-pl-in cu-pl-dias" type="number" step="1" min="0" max="${nominal}" value="${l.dias ?? nominal}" data-pl-emp="${esc(l.empleado_id)}" data-pl-k="dias" aria-label="Días que se pagan">` : (l.dias ?? nominal);
  // vacaciones pagadas por encima de lo que dicen las planillas aprobadas (puede venir de antes de usar Enlaza)
  const deMas = borr && regular ? db.prestacionesActuales().flatMap(x => { const l = p.lineas.find(y => y.empleado_id === x.empleado.id); return l && l.vacaciones > x.vacaciones + 0.005 ? [`${l.nombre}: vas a pagar ${dinero(l.vacaciones)} de vacaciones y lo acumulado en Enlaza es ${dinero(x.vacaciones)}.`] : []; }) : [];
  const negativos = p.lineas.filter(l => l.neto < 0).map(l => `${l.nombre}: el neto queda en ${dinero(l.neto)}. Baja los descuentos para poder aprobar.`);
  const filas = p.lineas.map(l => `<tr><td><b>${esc(l.nombre)}</b>${l.cedula ? `<small>${esc(l.cedula)}</small>` : ''}</td>${regular ? `<td class="num">${diasDe(l)}</td><td class="num">${dinero(l.salario)}</td><td class="num">${inp(l, 'extras')}</td><td class="num">${inp(l, 'vacaciones')}</td><td class="num">${inp(l, 'ausencias')}</td>` : ''}
    <td class="num"><b>${dinero(l.bruto)}</b></td><td class="num">${dinero(l.seguroE + l.educativoE)}</td><td class="num">${dinero(l.isr)}</td>${regular ? `<td class="num">${inp(l, 'descuentos')}</td>` : ''}<td class="num ${l.neto < 0 ? 'rojo' : ''}"><b>${dinero(l.neto)}</b></td><td class="num tenue">${dinero(l.seguroP + l.educativoP + l.riesgos)}</td></tr>`).join('');
  return impreso(`Planilla ${db.nombrePlanilla(p)}`) + pasosPlanilla(!borr) + `<div class="cu-acc"><button type="button" class="btn btn--suave" id="volver-planillas">← Planillas</button><b>${esc(db.nombrePlanilla(p))}</b><span class="tenue">pago el ${fechaCorta(p.fecha)}</span>${borr ? '<span class="pill pill--aviso">Borrador</span>' : '<span class="pill pill--pagado">Aprobada</span>'}
      <span class="cu-acc-min" style="margin-left:auto">${borr ? `<button type="button" class="btn btn--tinta" data-aprobar-planilla="${esc(p.id)}">${I.check} Aprobar</button><button type="button" class="btn btn--suave" data-borrar-borrador="${esc(p.id)}">Borrar borrador</button>` : `<button type="button" class="btn btn--suave" data-comprobantes="${esc(p.id)}">${I.factura} Comprobantes de pago</button>${botonImprimir}<button type="button" class="btn btn--suave" data-anular-planilla="${esc(p.id)}">Anular</button>`}</span></div>
    <div class="caja caja--tabla cu-comp"><table class="tabla cu-tabla cu-pl"><thead><tr><th>Empleado</th>${regular ? '<th class="num" title="Días que se pagan: 15 por quincena, 30 por mes">Días</th><th class="num">Salario</th><th class="num">Extras y bonos</th><th class="num">Vacaciones</th><th class="num">Ausencias</th>' : ''}<th class="num">Bruto</th><th class="num">Seguro social y educativo</th><th class="num">ISR</th>${regular ? '<th class="num">Descuentos</th>' : ''}<th class="num">Neto</th><th class="num">Patrono</th></tr></thead>
      <tbody>${filas}</tbody><tfoot><tr><td>Total</td>${regular ? `<td></td><td class="num">${dinero(T.salario)}</td><td class="num">${dinero(T.extras)}</td><td class="num">${dinero(T.vacaciones)}</td><td class="num">${dinero(T.ausencias)}</td>` : ''}<td class="num"><b>${dinero(T.bruto)}</b></td><td class="num">${dinero(T.seguroE + T.educativoE)}</td><td class="num">${dinero(T.isr)}</td>${regular ? `<td class="num">${dinero(T.descuentos)}</td>` : ''}<td class="num"><b>${dinero(T.neto)}</b></td><td class="num">${dinero(T.patrono)}</td></tr></tfoot></table></div>
    ${[...negativos, ...deMas].map(t => `<p class="cu-aviso-mini">${I.alerta}<span>${esc(t)}</span></p>`).join('')}
    ${borr && regular ? '<p class="tenue cu-ayuda-tabla">Las vacaciones reemplazan el salario de esos días (no se suman encima). Si pagas por adelantado dos quincenas, en la siguiente pon el salario en «Ausencias». Quien entró o salió en medio cobra solo sus días; puedes corregirlos.</p>' : ''}
    ${p.lineas.some(l => l.atrasado) ? `<p class="tenue cu-ayuda-tabla">Incluye lo que quedó sin pagar de la partida anterior: ${p.lineas.filter(l => l.atrasado).map(l => `${esc(l.nombre)} ${dinero(l.atrasado)}`).join(' · ')}.</p>` : ''}
    ${p.tipo === 'liquidacion' ? `<p class="tenue cu-ayuda-tabla">Qué incluye: décimo ${dinero(p.lineas[0].decimoPagado)} · vacaciones ${dinero(p.lineas[0].vacaciones)} · prima de antigüedad ${dinero(p.lineas[0].primaPagada)} · indemnización ${dinero(p.lineas[0].indemnizacion)} · otros pagos ${dinero(p.lineas[0].extras)}. Salida el ${fechaCorta(p.fecha)}.</p>` : ''}
    <div class="cu-fila"><section class="caja cu-caja"><h3>Para pagar</h3><dl class="cu-dl"><div><dt>Salarios netos a los empleados</dt><dd>${dinero(T.neto)}</dd></div><div><dt>A la CSS (empleados y patrono${regular ? ', con riesgos' : ''})</dt><dd>${dinero(T.seguroSocial || T.seguroE + T.seguroP)}</dd></div><div><dt>ISR retenido (a la DGI)</dt><dd>${dinero(T.isr)}</dd></div></dl>
      <p class="nota">Cuando el pago salga del banco, Enlaza Cuentas lo sugiere: «Pago de salarios» o «Pago a la CSS».</p></section>
    ${regular ? `<section class="caja cu-caja"><h3>Costo para el negocio</h3><dl class="cu-dl"><div><dt>Salarios brutos</dt><dd>${dinero(T.bruto)}</dd></div><div><dt>Cuotas patronales</dt><dd>${dinero(T.patrono)}</dd></div><div><dt>Provisiones (décimo, vacaciones, prima)</dt><dd>${dinero(T.provisiones)}</dd></div><div class="cu-dl__total"><dt>Costo total</dt><dd>${dinero(T.costo)}</dd></div></dl></section>` : ''}</div>`;
}
/** La liquidación de un empleado que sale: lo acumulado (décimo, vacaciones, prima) más lo que se agregue; queda como planilla en borrador para revisar y aprobar. */
function dialogoLiquidar(id) {
  const e = db.empleados().find(x => x.id === id); if (!e) return;
  const a = db.prestacionesActuales().find(x => x.empleado.id === id) ?? { decimo: 0, vacaciones: 0, prima: 0 };
  dialogo(`Liquidar a ${e.nombre}`, `<p class="tenue">Según las planillas aprobadas se le debe: décimo ${dinero(a.decimo)}, vacaciones ${dinero(a.vacaciones)} y prima de antigüedad ${dinero(a.prima)}. Antes de calcular, aprueba la planilla de sus últimos días. Agrega lo que no esté en las planillas (lo que acumuló antes de Enlaza Cuentas, una indemnización, bonos pendientes). Vacaciones, décimo y otros pagos llevan seguro social; la prima y la indemnización no. El ISR de la liquidación lo revisa tu contador.</p>
    ${campo('Fecha de salida (y de pago)', `<input name="fecha" type="date" required value="${esc(e.salida ?? hoy())}">`)}
    <div class="cu-dos">${campo('Indemnización (si aplica)', '<input name="indemnizacion" type="number" step="0.01" min="0" placeholder="0.00">')}${campo('Otros pagos (bonos pendientes)', '<input name="otros" type="number" step="0.01" min="0" placeholder="0.00">')}</div>
    ${campo('Descuentos (adelantos, préstamos)', '<input name="descuentos" type="number" step="0.01" min="0" placeholder="0.00">')}`, d => {
    const r = db.liquidarEmpleado(id, d); if (r.error) return r.error;
    planillaTab = 'planillas'; fijar.planillaAbierta(r.planilla.id); render(); aviso('Liquidación calculada: revísala y apruébala');
  }, 'Calcular');
}
function dialogoEmpleado(e = null) {
  dialogo(e ? `Editar: ${e.nombre}` : 'Agregar empleado', `${campo('Nombre completo', `<input name="nombre" required maxlength="100" value="${esc(e?.nombre ?? '')}">`)}
    <div class="cu-dos">${campo('Cédula', `<input name="cedula" maxlength="30" value="${esc(e?.cedula ?? '')}" placeholder="8-123-456">`)}${campo('Cargo', `<input name="cargo" maxlength="80" value="${esc(e?.cargo ?? '')}">`)}</div>
    <div class="cu-dos">${campo('Salario mensual', `<input name="salario" type="number" step="0.01" min="0.01" required value="${e?.salario ?? ''}">`)}${campo('Se le paga', `<select name="pago"><option value="quincenal"${e?.pago !== 'mensual' ? ' selected' : ''}>Por quincena</option><option value="mensual"${e?.pago === 'mensual' ? ' selected' : ''}>Por mes</option></select>`)}</div>
    ${campo('Fecha de ingreso', `<input name="ingreso" type="date" required value="${esc(e?.ingreso ?? hoy())}">`)}`, d => {
    const r = db.guardarEmpleado(d, e?.id ?? null); if (r.error) return r.error; render(); aviso(e ? 'Empleado guardado' : `Empleado agregado: ${r.empleado.nombre}`);
  }, e ? 'Guardar' : 'Agregar');
}
function dialogoNuevaPlanilla(previo = null) {
  const activos = db.empleados().filter(e => !e.salida);
  const m = hoyMes(), [a, mm] = m.split('-').map(Number), d = +hoy().slice(8, 10), visto = mes < m ? mes : m;
  const hecha = new Set(db.planillas().filter(p => !p.anulado_el).map(p => p.periodo));
  // este mes, los tres anteriores y el que se está viendo, según cómo se le paga a la gente
  const meses = [...new Set([0, 1, 2, 3].map(n => new Date(Date.UTC(a, mm - 1 - n, 1)).toISOString().slice(0, 7)).concat(visto))].sort().reverse();
  const porQuincena = activos.some(e => e.pago === 'quincenal'), porMes = activos.some(e => e.pago === 'mensual');
  const periodos = meses.flatMap(x => [...(porQuincena ? [`${x}-2`, `${x}-1`] : []), ...(porMes ? [x] : [])]);
  // se propone lo que falte del mes que se está viendo (en el de hoy, primero la quincena que corre)
  const actual = `${m}-${d <= 15 ? 1 : 2}`, delVisto = periodos.filter(x => x.startsWith(visto)).reverse();
  if (delVisto.includes(actual)) delVisto.unshift(...delVisto.splice(delVisto.indexOf(actual), 1));
  const elegido = previo?.periodo ?? delVisto.find(x => !hecha.has(x)) ?? [actual, m, ...periodos].find(x => periodos.includes(x) && !hecha.has(x)) ?? delVisto[0];
  const fechaDe = per => per.startsWith('decimo') ? `${per.split('-')[1]}-${['04', '08', '12'][+per.split('-')[2] - 1]}-15`
    : per.endsWith('-1') ? `${per.slice(0, 7)}-15` : new Date(Date.UTC(+per.slice(0, 4), +per.slice(5, 7), 0)).toISOString().slice(0, 10);
  const nombre = per => db.nombrePlanilla({ periodo: per, tipo: 'regular', lineas: [] });
  const partidas = [a - 1, a].flatMap(y => [1, 2, 3].map(n => `decimo-${y}-${n}`)).filter(x => x.startsWith(`decimo-${a}`) || fechaDe(x) >= `${meses.at(-1)}-01`);
  const opciones = [...periodos.map(x => [x, `${nombre(x)}${hecha.has(x) ? ' · ya hecha' : ''}`]), ...partidas.map(x => [x, `Décimo tercer mes: ${['', '15 de abril', '15 de agosto', '15 de diciembre'][+x.at(-1)]} ${x.slice(7, 11)}`])];
  if (elegido && !opciones.some(([v]) => v === elegido)) opciones.unshift([elegido, nombre(elegido)]);
  const v = dialogo('Nueva planilla', `${campo('Período', `<select name="periodo">${opciones.map(([v, t]) => `<option value="${v}"${v === elegido ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`)}
    ${campo('Uno más antiguo (opcional)', '<input name="otro" placeholder="Ej.: 2026-03-2 (2.ª quincena de marzo) o 2026-03 (mes)" pattern="\\d{4}-\\d{2}(-[12])?">')}
    ${campo('Fecha de pago', `<input name="fecha" type="date" required value="${previo?.fecha ?? fechaDe(elegido)}">`)}
    <p class="nota" data-entran></p>`, x => {
    const periodo = x.otro?.trim() || x.periodo;
    const r = db.nuevaPlanilla({ tipo: periodo.startsWith('decimo') ? 'decimo' : 'regular', periodo, fecha: x.fecha }); if (r.error) return r.error;
    fijar.planillaAbierta(r.planilla.id); render(); aviso('Planilla calculada: revísala y apruébala');
  }, 'Calcular');
  const f = v.querySelector('form').elements, decir = () => {
    const per = f.otro.value.trim() || f.periodo.value, nota = v.querySelector('[data-entran]');
    if (per.startsWith('decimo')) { nota.textContent = 'Entran los que tengan décimo por pagar hasta el cierre de esa partida.'; return; }
    const L = /^\d{4}-(0[1-9]|1[0-2])(-[12])?$/.test(per) ? db.previaPlanilla(per, f.fecha.value || hoy()) : [];
    nota.textContent = `${L.length ? `Entran ${L.length}: ${L.slice(0, 6).map(l => l.nombre).join(', ')}${L.length > 6 ? '…' : ''}.` : 'En ese período no entra nadie.'} Las horas extra, vacaciones y descuentos se ajustan en el paso siguiente, antes de aprobar.`;
  };
  // al cambiar de período la fecha de pago lo acompaña, salvo que la persona ya la haya puesto
  let aMano = false;
  f.fecha.addEventListener('input', () => { aMano = true; });
  const alCambiar = e => {
    const per = f.otro.value.trim() || f.periodo.value;
    if (!aMano && e.target !== f.fecha && /^(decimo-\d{4}-[123]|\d{4}-(0[1-9]|1[0-2])(-[12])?)$/.test(per)) f.fecha.value = fechaDe(per);
    decir();
  };
  v.addEventListener('input', alCambiar); v.addEventListener('change', alCambiar); decir();
}
/** Comprobantes de pago (talonarios) de cada empleado, para imprimir. */
function comprobantes(pid) {
  const p = db.planillas().find(x => x.id === pid); if (!p) return;
  const fila = (t, v) => v ? `<tr><td>${t}</td><td class="n">${dinero(v)}</td></tr>` : '';
  const html = p.lineas.map(l => `<section><h2>${esc(db.negocio().nombre)}</h2><p><b>${esc(l.nombre)}</b>${l.cedula ? ` · ${esc(l.cedula)}` : ''}<br>Planilla ${esc(db.nombrePlanilla(p))} · pago el ${esc(p.fecha)}</p>
    <table>${fila('Salario', l.salario)}${fila('Horas extra y bonos', l.extras)}${fila('Vacaciones', l.vacaciones)}${l.ausencias ? `<tr><td>Ausencias</td><td class="n">−${dinero(l.ausencias)}</td></tr>` : ''}<tr class="t"><td>Bruto</td><td class="n">${dinero(l.bruto)}</td></tr>
    ${l.seguroE ? `<tr><td>Seguro social</td><td class="n">−${dinero(l.seguroE)}</td></tr>` : ''}${l.educativoE ? `<tr><td>Seguro educativo</td><td class="n">−${dinero(l.educativoE)}</td></tr>` : ''}${l.isr ? `<tr><td>Impuesto sobre la renta</td><td class="n">−${dinero(l.isr)}</td></tr>` : ''}${l.descuentos ? `<tr><td>Descuentos</td><td class="n">−${dinero(l.descuentos)}</td></tr>` : ''}
    <tr class="t"><td>Neto a recibir</td><td class="n">${dinero(l.neto)}</td></tr></table><p class="f">Recibí conforme: ______________________</p></section>`).join('');
  const w = window.open('', '_blank'); if (!w) return aviso('Permite las ventanas emergentes para ver los comprobantes.', true);
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Comprobantes · ${esc(db.nombrePlanilla(p))}</title><style>body{font:13px/1.4 system-ui,sans-serif;color:#13221c;margin:24px}section{border:1px solid #ccc;border-radius:8px;padding:14px 18px;margin-bottom:16px;break-inside:avoid}h2{font-size:15px;margin:0 0 6px}table{width:100%;border-collapse:collapse}td{padding:3px 0;border-bottom:1px solid #eee}.n{text-align:right;font-variant-numeric:tabular-nums}.t td{font-weight:700}.f{margin-top:18px;color:#555}</style></head><body>${html}</body></html>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}

/** Desde «+ Registrar»: deja la pantalla en Planillas y abre la planilla nueva (o manda a agregar empleados). */
export function nuevaPlanilla() {
  planillaTab = db.empleados().length ? 'planillas' : 'empleados'; fijar.planillaAbierta(null); render();
  if (db.empleados().length) dialogoNuevaPlanilla(); else aviso('Primero agrega a tus empleados.', true);
}

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarPlanilla(v) {
  if (!v) return;
  $('#nuevo-empleado')?.addEventListener('click', () => dialogoEmpleado());
  $('#nueva-planilla')?.addEventListener('click', () => dialogoNuevaPlanilla());
  $('#volver-planillas')?.addEventListener('click', () => { fijar.planillaAbierta(null); render(); });
  $$('.cu-pl-in').forEach(i => i.addEventListener('change', () => { const emp = i.dataset.plEmp, a = Object.fromEntries($$(`.cu-pl-in[data-pl-emp="${emp}"]`).map(x => [x.dataset.plK, x.value])); const r = db.ajustarLinea(planillaAbierta, emp, a); if (r.error) aviso(r.error, true); redibujarSinPerderCursor(); }));
  $('#form-tasas')?.addEventListener('submit', e => { e.preventDefault(); const f = e.target, T = db.tasasPlanilla(), x = Object.fromEntries(ETQ_TASAS.map(([k]) => [k, k === 'seguroPatrono' && f[k].value === '' ? 'ley' : +f[k].value || 0]));
    x.decimo = f.decimo.checked; x.isrTramos = T.isrTramos.map((_, k) => ({ desde: +f[`tramo-desde-${k}`].value || 0, hasta: f[`tramo-hasta-${k}`].value === '' ? null : +f[`tramo-hasta-${k}`].value, tasa: +f[`tramo-tasa-${k}`].value || 0 }));
    db.guardarTasasPlanilla(x); render(); aviso('Tasas guardadas: se usan en las planillas nuevas'); });
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.planillaTab) { planillaTab = d.planillaTab; fijar.planillaAbierta(null); return render(); }
    if (d.revisarPlanilla) { fijar.planillaAbierta(d.revisarPlanilla); return render(); }
    if (d.preparar) return dialogoNuevaPlanilla({ periodo: d.preparar, fecha: d.pago });
    if (d.editarEmpleado) return dialogoEmpleado(db.empleados().find(x => x.id === d.editarEmpleado));
    if (d.liquidar) return dialogoLiquidar(d.liquidar);
    if (d.bajaEmpleado) { const e = db.empleados().find(x => x.id === d.bajaEmpleado); return e && dialogo(`Dar de baja: ${e.nombre}`, `<p class="tenue">Deja de entrar en las planillas nuevas. Sus prestaciones quedan para liquidar.</p>${campo('Fecha de salida', `<input name="fecha" type="date" required value="${hoy()}">`)}`, x => { const r = db.darDeBajaEmpleado(e.id, x.fecha); if (r.error) return r.error; render(); aviso('Empleado dado de baja'); }, 'Dar de baja'); }
    if (d.aprobarPlanilla) return dialogo('Aprobar la planilla', '<p>Su asiento va a los libros y ya no se puede cambiar (se puede anular con un motivo).</p>', () => { const r = db.aprobarPlanilla(d.aprobarPlanilla); if (r.error) return r.error; render(); aviso('Planilla aprobada'); }, 'Aprobar');
    if (d.borrarBorrador) return dialogo('Borrar el borrador', '<p>Se borra esta planilla en borrador, con las horas, ausencias y descuentos que le pusiste.</p>', () => { const r = db.borrarBorrador(d.borrarBorrador); if (r.error) return r.error; fijar.planillaAbierta(null); render(); aviso('Borrador borrado'); }, 'Borrar');
    if (d.anularPlanilla) return dialogo('Anular la planilla', `<p class="tenue">Sale de los libros y queda en el historial con tu motivo.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300">')}`, x => { const r = db.anularPlanilla(d.anularPlanilla, x.motivo); if (r.error) return r.error; fijar.planillaAbierta(null); render(); aviso('Planilla anulada'); }, 'Anular');
    if (d.comprobantes) return comprobantes(d.comprobantes);
  });
}
