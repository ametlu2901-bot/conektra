// Los planes de Enlaza Cuentas, en un solo lugar: precio, qué IA trae cada uno y cuántas preguntas. Lo usan el servidor
// (cobro-cuentas.ts, asistente.ts, cuadre-plan) y la app (js/planes.js es la misma copia; pruebas/planes.test.js lo
// exige, y herramientas/publicar.py la refresca). JavaScript puro, sin importaciones.
// Los precios de la portada (integrafy) se cambian aparte: si cambian aquí, cambiarlos allá.

/** Días que el plan sigue andando después de vencer la fecha pagada. */
export const DIAS_GRACIA = 3;

/** Por plan: precio al mes (lo que se cobra, sin ITBMS aparte), la IA del asistente y las preguntas que trae. */
export const PLANES = {
  esencial: {
    nombre: 'Esencial', precio: 19, que: 'Ventas, gastos, banco e ITBMS.',
    ia: { nombre: 'IA básica', modelo: 'claude-haiku-5-5', esfuerzo: 'low', tope: 80, respaldo: false, preguntasMes: 150, preguntasDia: 20 },
  },
  negocio: {
    nombre: 'Negocio', precio: 39, que: 'Todo lo de Esencial, planilla, inventario, créditos y tu contador.',
    ia: { nombre: 'IA intermedia', modelo: 'claude-sonnet-5-5', esfuerzo: 'medium', tope: 120, respaldo: true, preguntasMes: 250, preguntasDia: 30 },
  },
  completo: {
    nombre: 'Completo', precio: 79, que: 'Todo, con la IA más avanzada y el panel del contador.',
    ia: { nombre: 'IA avanzada', modelo: 'claude-opus-5-5', esfuerzo: 'high', tope: 160, respaldo: true, preguntasMes: 280, preguntasDia: 40 },
  },
};
// preguntasMes / preguntasDia: una pregunta = un mensaje de la persona; suben con el plan (decisión del dueño, 2026-12-17, X1). tope: vueltas de la IA por día (cada consulta a los
// datos es una vuelta), solo como protección. Con estos números la IA nunca pasa de ~25 % del precio del plan aunque se
// use todo (Haiku ~$0,002, Sonnet ~$0,03, Opus ~$0,07 por pregunta).

/** El orden de los planes (para saber si uno incluye lo de otro). */
export const ORDEN_PLAN = { esencial: 0, negocio: 1, completo: 2 };
/** Lo que trae cada plan para mostrarlo: «Ventas, gastos… IA básica: 300 preguntas al mes.» */
export const queTrae = p => `${PLANES[p].que} ${PLANES[p].ia.nombre.replace('IA', 'Asistente con IA')}: ${PLANES[p].ia.preguntasMes} preguntas al mes.`;
