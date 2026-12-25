/* Enlaza Cuentas — planilla. Funciones puras, probadas en pruebas/planilla.test.js.

   General y configurable: las cuotas (seguro social, seguro educativo, riesgos de trabajo), el décimo tercer mes, las
   vacaciones, la prima de antigüedad y la tabla del impuesto sobre la renta salen de «tasas», que el contador ajusta.
   TASAS_PANAMA es la configuración de partida. La cuota patronal del seguro social sigue la Ley 462 de 2025 (reforma
   de la CSS) según la fecha de la planilla: 12,25 % hasta marzo de 2025, 13,25 % desde el 1 de abril de 2025, 14,25 %
   desde el 1 de marzo de 2027 y 15,25 % desde el 1 de marzo de 2029 (la cuota del empleado sigue en 9,75 %). Riesgos
   profesionales depende de la actividad del negocio (la CSS la fija al inscribirlo): el 0,98 % es solo un ejemplo.

   Cuentas: 5103 Planilla (sueldos), 5113 Cuotas patronales, 5114 Prestaciones laborales; 2103 Planilla y CSS por pagar,
   2107 ISR retenido a empleados, 2108 Prestaciones por pagar, 2109 Salarios por pagar; 1106 Adelantos a empleados. */

const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };

export const TASAS_PANAMA = {
  pais: 'Panamá',
  seguroEmpleado: 9.75, seguroPatrono: 'ley',       // seguro social (CSS); 'ley' = según la fecha (CUOTA_PATRONAL_CSS)
  educativoEmpleado: 1.25, educativoPatrono: 1.5,   // seguro educativo
  riesgos: 0.98,                                     // riesgos profesionales: ejemplo; cada negocio pone la de su actividad
  decimo: true, decimoSeguroEmpleado: 7.25, decimoSeguroPatrono: 10.75, decimoIsr: false,
  decimoPagos: [[4, 15], [8, 15], [12, 15]],         // 15 de abril, 15 de agosto y 15 de diciembre
  vacaciones: 9.09,                                  // 30 días por cada 11 meses
  prima: 1.92,                                       // prima de antigüedad: una semana por año
  isrTramos: [{ desde: 11000, hasta: 50000, tasa: 15 }, { desde: 50000, hasta: null, tasa: 25 }],
};
/** Cuota patronal del seguro social según la Ley 462 de 2025: [desde, %]. */
export const CUOTA_PATRONAL_CSS = [['0000-01-01', 12.25], ['2025-04-01', 13.25], ['2027-03-01', 14.25], ['2029-03-01', 15.25]];
export const cuotaPatronalLey = fecha => CUOTA_PATRONAL_CSS.filter(([d]) => String(fecha || new Date().toISOString().slice(0, 10)) >= d).at(-1)[1];
/** Las tasas del negocio sobre las de partida (lo que no se cambió queda como en Panamá). El 12,25 % guardado antes de la
    reforma era el de partida, no una decisión del negocio: vuelve a «según la ley». */
export const tasasCon = (propias = {}) => {
  const t = { ...TASAS_PANAMA, ...propias };
  if (t.seguroPatrono === 12.25 || t.seguroPatrono === '' || t.seguroPatrono === null || t.seguroPatrono === undefined) t.seguroPatrono = 'ley';
  return t;
};
/** Las tasas con la cuota patronal que toca en esa fecha (las que se guardan en la planilla). */
export const tasasParaFecha = (t, fecha) => ({ ...t, seguroPatrono: t.seguroPatrono === 'ley' ? cuotaPatronalLey(fecha) : Number(t.seguroPatrono) });

/** Impuesto anual por tramos (progresivo): cada tramo paga su tasa sobre lo que cae dentro de él. */
export function isrAnual(renta, tramos) {
  return c2(tramos.reduce((s, t) => s + Math.max(0, Math.min(renta, t.hasta ?? Infinity) - t.desde) * t.tasa / 100, 0));
}

const diasNominales = pago => pago === 'quincenal' ? 15 : 30;
/** Días que se pagan de un período ('AAAA-MM' o 'AAAA-MM-1|2') a quien entró o salió en medio (mes de 30, quincena de 15). */
export function diasDelPeriodo(periodo, ingreso = '', salida = '') {
  const mensual = periodo.length === 7, m = periodo.slice(0, 7), [a, mm] = m.split('-').map(Number), ultimo = new Date(Date.UTC(a, mm, 0)).getUTCDate();
  const nominal = diasNominales(mensual ? 'mensual' : 'quincenal'), ini = !mensual && periodo.endsWith('-2') ? 16 : 1, fin = !mensual && periodo.endsWith('-1') ? 15 : ultimo;
  const f = d => `${m}-${String(d).padStart(2, '0')}`;
  const desde = ingreso && ingreso > f(ini) ? +ingreso.slice(8, 10) + (ingreso.slice(0, 7) > m ? 31 : 0) : ini;
  const hasta = salida && salida < f(fin) ? (salida.slice(0, 7) < m ? 0 : +salida.slice(8, 10)) : fin;
  if (desde === ini && hasta === fin) return nominal;
  if (desde > hasta) return 0;
  const de30 = d => d >= ultimo ? 30 : Math.min(d, 30);
  return Math.max(0, Math.min(nominal, de30(hasta) - de30(desde) + 1));
}

/**
 * Una línea de planilla regular para un empleado. pago: 'quincenal' (medio salario) o 'mensual'.
 * ajustes = { extras (horas extra, bonos), vacaciones (pago de vacaciones), ausencias, descuentos (adelantos, préstamos),
 * dias (días que se pagan, si entró o salió a mitad del período; mes de 30 y quincena de 15) }.
 * El pago de vacaciones reemplaza el salario de esos días: no se suma encima del salario completo.
 */
export function calcularLinea(emp, pago, ajustes = {}, tasas = TASAS_PANAMA) {
  const n = v => Math.max(0, c2(v));
  const completo = c2(emp.salario / (pago === 'quincenal' ? 2 : 1)), nominal = diasNominales(pago);
  const dias = ajustes.dias === undefined || ajustes.dias === null || ajustes.dias === '' ? nominal : Math.min(nominal, n(ajustes.dias));
  const porDias = dias === nominal ? completo : c2(emp.salario / 30 * dias);
  const extras = n(ajustes.extras), vacaciones = n(ajustes.vacaciones), salario = c2(porDias - Math.min(vacaciones, porDias)), ausencias = Math.min(n(ajustes.ausencias), salario), descuentos = n(ajustes.descuentos);
  const bruto = c2(salario + extras + vacaciones - ausencias), periodos = pago === 'quincenal' ? 24 : 12;
  const seguroE = c2(bruto * tasas.seguroEmpleado / 100), educativoE = c2(bruto * tasas.educativoEmpleado / 100);
  // ISR: el salario fijo se proyecta al año (con el décimo si aplica) y se reparte entre los pagos; lo de una sola vez
  // (extras, bonos, vacaciones pagadas, ausencias) no se proyecta: paga en este período el impuesto que le toca encima del salario del año
  const factor = tasas.decimo && !tasas.decimoIsr ? 13 / 12 : 1, anualBase = completo * periodos * factor, unaVez = extras + vacaciones - ausencias - (completo - salario);
  const isr = Math.max(0, c2(isrAnual(anualBase, tasas.isrTramos) / periodos + (isrAnual(Math.max(0, anualBase + unaVez), tasas.isrTramos) - isrAnual(anualBase, tasas.isrTramos))));
  const neto = c2(bruto - seguroE - educativoE - isr - descuentos);
  const tasaP = tasas.seguroPatrono === 'ley' ? cuotaPatronalLey() : Number(tasas.seguroPatrono);
  const seguroP = c2(bruto * tasaP / 100), educativoP = c2(bruto * tasas.educativoPatrono / 100), riesgos = c2(bruto * tasas.riesgos / 100);
  const decimo = tasas.decimo ? c2(bruto / 12) : 0, provVacaciones = c2((bruto - vacaciones) * tasas.vacaciones / 100), prima = c2(bruto * tasas.prima / 100);
  return { empleado_id: emp.id, nombre: emp.nombre, cedula: emp.cedula || '', dias, salario, extras, vacaciones, ausencias, descuentos, bruto, seguroE, educativoE, isr, neto,
    seguroP, educativoP, riesgos, decimo, provVacaciones, prima };
}

/**
 * La liquidación de un empleado que sale: lo que se le debe por décimo (desde el último pago), vacaciones no gozadas y
 * prima de antigüedad (acumulado = lo que dicen las planillas aprobadas, ver prestaciones()), más lo que la persona agregue
 * (indemnización, otros pagos como bonos pendientes) y sus descuentos. Vacaciones, décimo y otros pagos llevan seguro
 * social como siempre; la prima de antigüedad y la indemnización no. El ISR de una liquidación lo revisa el contador (va en 0).
 */
export function calcularLiquidacion(emp, acumulado, { indemnizacion = 0, otros = 0, descuentos = 0 } = {}, tasas = TASAS_PANAMA) {
  const n = v => Math.max(0, c2(v));
  const decimoPagado = n(acumulado?.decimo), vacaciones = n(acumulado?.vacaciones), primaPagada = n(acumulado?.prima), indem = n(indemnizacion), otr = n(otros), desc = n(descuentos);
  const bruto = c2(decimoPagado + vacaciones + primaPagada + indem + otr), conCuota = c2(vacaciones + otr);
  const seguroE = c2(conCuota * tasas.seguroEmpleado / 100 + decimoPagado * tasas.decimoSeguroEmpleado / 100), educativoE = c2(conCuota * tasas.educativoEmpleado / 100);
  const tasaP = tasas.seguroPatrono === 'ley' ? cuotaPatronalLey() : Number(tasas.seguroPatrono);
  const seguroP = c2(conCuota * tasaP / 100 + decimoPagado * tasas.decimoSeguroPatrono / 100), educativoP = c2(conCuota * tasas.educativoPatrono / 100), riesgos = c2(conCuota * tasas.riesgos / 100);
  const neto = c2(bruto - seguroE - educativoE - desc);
  return { empleado_id: emp.id, nombre: emp.nombre, cedula: emp.cedula || '', salario: 0, extras: otr, vacaciones, ausencias: 0, descuentos: desc, bruto, seguroE, educativoE, isr: 0, neto,
    seguroP, educativoP, riesgos, decimo: 0, provVacaciones: 0, prima: 0, decimoPagado, primaPagada, indemnizacion: indem };
}

/** Una línea del pago del décimo tercer mes: lo acumulado del empleado en el período. */
export function calcularDecimo(emp, acumulado, tasas = TASAS_PANAMA) {
  const bruto = c2(acumulado), seguroE = c2(bruto * tasas.decimoSeguroEmpleado / 100);
  // si el décimo paga ISR aparte: el ISR de más que genera el décimo del año sobre el salario del año, repartido en las 3 partidas
  // (cada partida es 1/3 del décimo anual, que es 1/12 del salario anual)
  const isr = tasas.decimoIsr ? c2((isrAnual(bruto * 39, tasas.isrTramos) - isrAnual(bruto * 36, tasas.isrTramos)) / 3) : 0;
  return { empleado_id: emp.id, nombre: emp.nombre, cedula: emp.cedula || '', bruto, seguroE, educativoE: 0, isr, descuentos: 0, neto: c2(bruto - seguroE - isr), seguroP: c2(bruto * tasas.decimoSeguroPatrono / 100), educativoP: 0, riesgos: 0, decimo: 0, provVacaciones: 0, prima: 0 };
}

const CAMPOS = ['salario', 'extras', 'vacaciones', 'ausencias', 'descuentos', 'bruto', 'seguroE', 'educativoE', 'isr', 'neto', 'seguroP', 'educativoP', 'riesgos', 'decimo', 'provVacaciones', 'prima'];
/** Totales de la planilla, y lo que le toca pagar al patrono. */
export function totales(lineas) {
  const T = Object.fromEntries(CAMPOS.map(k => [k, c2(lineas.reduce((s, l) => s + (l[k] || 0), 0))]));
  return { ...T, patrono: c2(T.seguroP + T.educativoP + T.riesgos), provisiones: c2(T.decimo + T.provVacaciones + T.prima), seguroSocial: c2(T.seguroE + T.educativoE + T.seguroP + T.educativoP + T.riesgos), costo: c2(T.bruto + T.seguroP + T.educativoP + T.riesgos + T.decimo + T.provVacaciones + T.prima) };
}

/** El asiento de una planilla aprobada (lo usa el libro). */
export function asientoPlanilla(p) {
  const T = totales(p.lineas), L = [], debe = (cuenta, m) => { if (c2(m)) L.push({ cuenta, debe: c2(m), haber: 0 }); }, haber = (cuenta, m) => { if (c2(m)) L.push({ cuenta, debe: 0, haber: c2(m) }); };
  if (p.tipo === 'decimo') {
    debe('2108', T.bruto); debe('5113', T.seguroP);
    haber('2103', T.seguroE + T.seguroP); haber('2107', T.isr); haber('2109', T.neto);
  } else if (p.tipo === 'liquidacion') {
    // lo provisionado (décimo, vacaciones, prima) sale de 2108; la indemnización es gasto de prestaciones y «otros» es salario
    const S = k => c2(p.lineas.reduce((s, l) => s + (l[k] || 0), 0));
    debe('2108', S('decimoPagado') + S('vacaciones') + S('primaPagada')); debe('5114', S('indemnizacion')); debe('5103', S('extras')); debe('5113', T.patrono);
    haber('2103', T.seguroSocial); haber('1106', T.descuentos); haber('2109', T.neto);
  } else {
    debe('5103', T.bruto - T.vacaciones); debe('2108', T.vacaciones); debe('5113', T.patrono); debe('5114', T.provisiones);
    haber('2103', T.seguroSocial); haber('2107', T.isr); haber('1106', T.descuentos); haber('2109', T.neto); haber('2108', T.provisiones);
  }
  return { id: `pl-${p.id}`, fecha: p.fecha, descripcion: p.tipo === 'decimo' ? `Planilla del décimo tercer mes (${p.periodo.slice(-1)}.ª partida)` : p.tipo === 'liquidacion' ? `Liquidación de ${p.lineas[0]?.nombre ?? 'empleado'}` : `Planilla ${nombrePeriodo(p.periodo)}`, origen: 'planilla', ref: p.id, lineas: L };
}

export function nombrePeriodo(periodo) {
  const d = /^decimo-(\d{4})-([123])$/.exec(periodo);
  if (d) return `décimo tercer mes ${d[1]} (${['', '15 de abril', '15 de agosto', '15 de diciembre'][+d[2]]})`;
  const [a, m, q] = periodo.split('-'), mes = new Date(Date.UTC(+a, +m - 1, 1)).toLocaleDateString('es-PA', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return q ? `${q === '1' ? '1.ª' : '2.ª'} quincena de ${mes}` : mes;
}
/** Desde y hasta del período que paga una partida del décimo (n = 1, 2, 3 del año). */
export function periodoDecimo(anio, n, tasas = TASAS_PANAMA) {
  const P = tasas.decimoPagos, [m, d] = P[n - 1], [m0, d0] = n === 1 ? P[P.length - 1] : P[n - 2], a0 = n === 1 ? anio - 1 : anio;
  const desde = new Date(Date.UTC(a0, m0 - 1, d0 + 1)).toISOString().slice(0, 10), hasta = `${anio}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { desde, hasta };
}
/** Lo acumulado de décimo por empleado en un período (de las planillas regulares aprobadas). */
export function decimoAcumulado(planillas, desde, hasta) {
  const M = new Map();
  for (const p of planillas) if (p.tipo === 'regular' && p.estado === 'aprobada' && !p.anulado_el && p.fecha >= desde && p.fecha <= hasta)
    for (const l of p.lineas) M.set(l.empleado_id, c2((M.get(l.empleado_id) ?? 0) + (l.decimo || 0)));
  return M;
}
/** Prestaciones acumuladas por empleado (lo que se le debe): décimo sin pagar, vacaciones y prima de antigüedad. */
export function prestaciones(planillas, empleados) {
  const A = new Map(empleados.map(e => [e.id, { empleado: e, decimo: 0, vacaciones: 0, prima: 0 }]));
  for (const p of planillas.filter(x => x.estado === 'aprobada' && !x.anulado_el).sort((a, b) => a.fecha.localeCompare(b.fecha))) for (const l of p.lineas) {
    const x = A.get(l.empleado_id); if (!x) continue;
    if (p.tipo === 'decimo') x.decimo = c2(x.decimo - l.bruto);
    else if (p.tipo === 'liquidacion') { x.decimo = c2(x.decimo - (l.decimoPagado || 0)); x.vacaciones = c2(x.vacaciones - (l.vacaciones || 0)); x.prima = c2(x.prima - (l.primaPagada || 0)); }
    else { x.decimo = c2(x.decimo + (l.decimo || 0)); x.vacaciones = c2(x.vacaciones + (l.provVacaciones || 0) - (l.vacaciones || 0)); x.prima = c2(x.prima + (l.prima || 0)); }
  }
  return [...A.values()].map(x => ({ ...x, total: c2(x.decimo + x.vacaciones + x.prima) }));
}
