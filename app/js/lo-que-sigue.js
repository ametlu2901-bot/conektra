// «Lo de ahora» en la ficha del cliente: de todo lo abierto, qué va primero y qué toca hacer. Sin DOM, para probarlo.
const DIA = 864e5;
const dias = (desde, ahora) => Math.max(0, Math.floor((ahora - new Date(desde)) / DIA));
const plural = n => (n === 1 ? '1 día' : `${n} días`);

/** cotizaciones y cobros: solo los de este cliente. Devuelve { caso, sigue: {tono, texto}, otros }. */
export function loDeAhora({ cotizaciones = [], cobros = [], ahora = Date.now(), pideAtencion = false, porResponder = false }) {
  const reciente = q => q.ultimo_contacto || q.creada || '';
  const abiertas = cotizaciones.filter(q => !['ganado', 'perdido'].includes(q.etapa)).sort((a, b) => reciente(b).localeCompare(reciente(a)));
  const pendientes = cobros.filter(c => !['pagado', 'anulado'].includes(c.estado)).sort((a, b) => String(a.vence).localeCompare(String(b.vence)));
  // cuántos días lleva vencido (vence es una fecha sin hora: cuenta desde el final de ese día)
  const vencidoHace = c => Math.ceil((ahora - new Date(c.vence + 'T23:59:59')) / DIA);
  // una cotización aceptada que ya tiene su cobro la lleva el cobro
  const conCobro = new Set(cobros.filter(c => c.estado !== 'anulado' && c.cotizacion_id).map(c => c.cotizacion_id));
  const vivas = abiertas.filter(q => !(q.etapa === 'agendado' && conCobro.has(q.id)));

  const porConfirmar = pendientes.find(c => c.estado === 'por_confirmar');
  const vencido = pendientes.find(c => c.estado === 'pendiente' && vencidoHace(c) > 0);
  const sinEnviar = vivas.find(q => ['nuevo', 'contactado'].includes(q.etapa));
  const cobro = pendientes.find(c => c.estado === 'pendiente');
  const enviada = vivas.find(q => q.etapa === 'cotizado');
  const aceptada = vivas.find(q => q.etapa === 'agendado');

  let tipo = null, doc = null, sigue;
  if (porConfirmar) { tipo = 'cobro'; doc = porConfirmar; sigue = { tono: 'ambar', texto: 'Mandó el comprobante: revísalo y confirma el pago.' }; }
  else if (vencido) { tipo = 'cobro'; doc = vencido; sigue = { tono: 'rojo', texto: `Venció hace ${plural(vencidoHace(vencido))}: recuérdale el pago.` }; }
  else if (sinEnviar) { tipo = 'cotizacion'; doc = sinEnviar; sigue = { tono: 'azul', texto: Number(sinEnviar.monto) > 0 ? 'Mándale la cotización.' : 'Ponle precio y mándasela.' }; }
  else if (cobro) {
    const faltan = -vencidoHace(cobro);
    tipo = 'cobro'; doc = cobro; sigue = { tono: 'azul', texto: `Falta que pague · ${faltan <= 0 ? 'vence hoy' : `vence en ${plural(faltan)}`}.` };
  } else if (enviada) {
    const n = dias(reciente(enviada), ahora);
    tipo = 'cotizacion'; doc = enviada;
    sigue = n >= 2 ? { tono: 'ambar', texto: `Lleva ${plural(n)} sin responder: hazle seguimiento.` } : { tono: 'azul', texto: 'Cotización enviada: esperando su respuesta.' };
  } else if (aceptada) { tipo = 'cotizacion'; doc = aceptada; sigue = { tono: 'verde', texto: 'Aceptó: coordina y crea el cobro.' }; }

  // lo del chat manda sobre esperar: si escribió o pide atención, primero se le contesta
  const delChat = pideAtencion ? { tono: 'rojo', texto: 'Pide atención: contéstale.' } : porResponder ? { tono: 'ambar', texto: 'Te escribió y espera respuesta.' } : null;
  if (!doc) sigue = delChat ?? { tono: 'verde', texto: 'Sin pendientes.' };
  else if (delChat && sigue.tono !== 'rojo' && !porConfirmar) sigue = { ...delChat, texto: `${delChat.texto} Después: ${sigue.texto[0].toLowerCase()}${sigue.texto.slice(1)}` };

  const otros = [...pendientes.filter(c => c !== doc).map(d => ({ tipo: 'cobro', doc: d })), ...vivas.filter(q => q !== doc).map(d => ({ tipo: 'cotizacion', doc: d }))];
  return { caso: doc ? { tipo, doc } : null, sigue, otros };
}
