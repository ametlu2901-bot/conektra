// Los planes de Enlaza Cuentas, en un solo lugar: precio, qué IA trae cada uno, cuántas preguntas y cuántos documentos lee. Lo usan el servidor
// (cobro-cuentas.ts, asistente.ts, cuadre-plan) y la app (js/planes.js es la misma copia; pruebas/planes.test.js lo
// exige, y herramientas/publicar.py la refresca). JavaScript puro, sin importaciones.
// Los precios de la portada (integrafy) se cambian aparte: si cambian aquí, cambiarlos allá.

/** Días que el plan sigue andando después de vencer la fecha pagada. */
export const DIAS_GRACIA = 3;

/** Por plan: precio al mes (lo que se cobra, sin ITBMS aparte), la IA del asistente, las preguntas y los documentos que lee la IA al mes. */
export const PLANES = {
  esencial: {
    nombre: 'Esencial', precio: 19, que: 'Ventas, gastos, banco e ITBMS.',
    ia: { nombre: 'IA básica', modelo: 'claude-haiku-5-5', esfuerzo: 'low', tope: 80, respaldo: false, preguntasMes: 150, preguntasDia: 20, documentosMes: 200 },
  },
  negocio: {
    nombre: 'Negocio', precio: 49, que: 'Todo lo de Esencial, planilla, inventario, créditos y tu contador.',
    ia: { nombre: 'IA intermedia', modelo: 'claude-sonnet-5-5', esfuerzo: 'medium', tope: 120, respaldo: true, preguntasMes: 250, preguntasDia: 30, documentosMes: 300 },
  },
  completo: {
    nombre: 'Completo', precio: 99, que: 'Todo, con la IA más avanzada y el panel del contador.',
    ia: { nombre: 'IA avanzada', modelo: 'claude-opus-5-5', esfuerzo: 'high', tope: 160, respaldo: true, preguntasMes: 280, preguntasDia: 40, documentosMes: 400 },
  },
};
// preguntasMes / preguntasDia: una pregunta = un mensaje de la persona; suben con el plan (decisión del dueño, 2026-12-17, X1). tope: vueltas de la IA por día (cada consulta a los
// datos es una vuelta), solo como protección.
// documentosMes: cada archivo que lee la IA (factura, recibo, extracto, subido o llegado por correo) cuenta uno; los Excel y
// CSV que se importan sin IA no cuentan (decisión del dueño, 2026-12-22, al pasar la lectura a Sonnet 5.6).
// Con estos números la IA no pasa de ~26 % del precio del plan aunque se use todo (Haiku ~$0,002, Sonnet ~$0,03, Opus
// ~$0,07 por pregunta; ~$0,015 por documento).

/** El orden de los planes (para saber si uno incluye lo de otro). */
export const ORDEN_PLAN = { esencial: 0, negocio: 1, completo: 2 };
/** Lo que trae cada plan para mostrarlo: «Ventas, gastos… IA básica: 150 preguntas y 200 documentos leídos al mes.» */
export const queTrae = p => `${PLANES[p].que} ${PLANES[p].ia.nombre.replace('IA', 'Asistente con IA')}: ${PLANES[p].ia.preguntasMes} preguntas y ${PLANES[p].ia.documentosMes} documentos leídos al mes.`;

/** Suma meses de calendario sin saltarse al mes siguiente (31 de enero + 1 mes = 28 o 29 de febrero). */
export function sumarMeses(desde, meses) {
  const d = new Date(desde);
  const dia = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + meses);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return d;
}
/** Plan que no vence (regalado por Enlaza): tiene plan y ninguna fecha. */
export const sinVencimiento = n => !!n?.cuadre_plan && !n.cuadre_pagado_hasta && !n.cuadre_prueba_hasta;
/**
 * Cómo queda el negocio al confirmar un pago de `meses` del plan `plan`: { plan, hasta, convertidos }.
 *   • mismo plan vigente: los meses se suman al final;
 *   • otro plan con días pagados: esos días se convierten según el precio (lo pagado vale lo mismo en el plan nuevo);
 *   • en prueba: los meses empiezan cuando termina la prueba;
 *   • plan que no vence: se queda como está (no se le pone fecha).
 */
export function calcularPlan(negocio, plan, meses, ahora = new Date()) {
  if (sinVencimiento(negocio)) return { plan: negocio.cuadre_plan, hasta: null, convertidos: 0 };
  const pagado = negocio?.cuadre_plan && negocio.cuadre_pagado_hasta ? new Date(negocio.cuadre_pagado_hasta) : null;
  let desde = ahora, convertidos = 0;
  if (pagado && pagado > ahora) {
    if (negocio.cuadre_plan === plan || !PLANES[negocio.cuadre_plan]) desde = pagado;
    else {
      convertidos = Math.round((pagado - ahora) / 864e5 * PLANES[negocio.cuadre_plan].precio / PLANES[plan].precio);
      desde = new Date(ahora.getTime() + convertidos * 864e5);
    }
  } else if (!negocio?.cuadre_pagado_hasta && negocio?.cuadre_prueba_hasta && new Date(negocio.cuadre_prueba_hasta) > ahora) desde = new Date(negocio.cuadre_prueba_hasta);
  return { plan, hasta: sumarMeses(desde, meses).toISOString(), convertidos };
}
