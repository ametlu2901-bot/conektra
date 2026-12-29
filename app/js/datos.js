/* Capa de datos del portal.

   Modo demostración: datos de ejemplo en el navegador (localStorage), con fechas relativas a hoy.
   Modo real: el negocio de quien entró, en Supabase (ver supabase/schema.sql y js/config.js).
*/
import { SUPABASE } from './config.js?v=10';
import { unaALaVez, yaLlego } from './envios.js?v=1';
import { normalizarFlujo, revisarFlujo } from './flujo-motor.js?v=4';
import { entradas, entrado, saldo, abonado, abonosDe } from './cobros-lista.js?v=2';

const CLAVE = 'conektra-portal-demo-v1';
const DIA = 864e5;
const hoy = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const hace = (dias, horas = 0) => new Date(Date.now() - dias * DIA - horas * 36e5).toISOString();
const en = dias => new Date(hoy().getTime() + dias * DIA).toISOString().slice(0, 10);
const id = () => Math.random().toString(36).slice(2, 10);

export const ETAPAS = [
  { id: 'nuevo', nombre: 'Nuevo' }, { id: 'contactado', nombre: 'Contactado' }, { id: 'cotizado', nombre: 'Cotizado' },
  { id: 'agendado', nombre: 'Agendado' }, { id: 'ganado', nombre: 'Ganado' }, { id: 'perdido', nombre: 'Perdido' },
];
export const ORIGENES = ['WhatsApp', 'Página web', 'Telegram', 'Google', 'Instagram', 'Referido'];
/** Canales de la bandeja (conversaciones.canal). Los que dicen «pronto» todavía no reciben mensajes. */
export const CANALES = {
  whatsapp: { nombre: 'WhatsApp', ico: 'wa' },
  web: { nombre: 'Chat de tu página', ico: 'globo' },
  telegram: { nombre: 'Telegram', ico: 'tg' },
  instagram: { nombre: 'Instagram', ico: 'ig', meta: true },
  messenger: { nombre: 'Messenger', ico: 'messenger', meta: true },
  correo: { nombre: 'Correo', ico: 'correo' },
};
/** El dominio de las direcciones de correo de los negocios (función correo-entrante). */
export const DOMINIO_CORREO = 'correo.enlazastudio.com';
/** Canales donde solo se puede escribir hasta 24 h después del último mensaje del cliente (reglas de Meta). */
export const CON_VENTANA = ['whatsapp', 'messenger', 'instagram'];
/** El canal de un chat (los de antes de la migración 007 son de WhatsApp). */
export const canalDe = conv => (conv?.canal && CANALES[conv.canal] ? conv.canal : 'whatsapp');
export const TIPOS_PAGO = [['yappy', 'Yappy'], ['banco', 'Transferencia bancaria'], ['enlace', 'Enlace de pago'], ['efectivo', 'Efectivo'], ['otro', 'Otro']];

/* Bot de WhatsApp. Los textos fijos son los mismos del servidor (supabase/functions/_compartido/bot.ts). */
export const BOT_HUMANO = 'Listo, ya le avisamos al equipo. En un momento te escribe una persona.';
// WhatsApp muestra hasta 10 filas por lista: 10 opciones en el menú principal y 9 en cada submenú (+ «Volver al menú»).
export const BOT_MAX_OPCIONES = 10;
export const BOT_MAX_SUB = 9;
/** Tipos de opción del bot. «texto» responde un mensaje; «submenu» abre otra lista; «pagos» y «humano» son automáticas. */
export const BOT_TIPOS = [['texto', 'Responder con un mensaje'], ['submenu', 'Abrir otro menú'], ['pagos', 'Formas de pago'], ['humano', 'Pasar a una persona']];
/** Sugerencias para agregar opciones con un clic (el texto se puede cambiar después). */
export const BOT_SUGERENCIAS = [
  { titulo: 'Precios y cotizaciones', tipo: 'texto', respuesta: 'Con gusto te cotizamos. Cuéntanos qué necesitas y para qué fecha, y te respondemos con el precio.' },
  { titulo: 'Horario de atención', tipo: 'texto', respuesta: 'Atendemos de lunes a viernes de 8:00 a. m. a 5:00 p. m. y sábados de 8:00 a. m. a 12:00 m.' },
  { titulo: 'Ubicación', tipo: 'texto', respuesta: 'Estamos en [dirección]. Aquí el mapa: [enlace de Google Maps]' },
  { titulo: 'Nuestros servicios', tipo: 'submenu', respuesta: '¿Sobre cuál servicio quieres información?', opciones: [
    { titulo: 'Servicio 1', respuesta: 'Te cuento sobre el servicio 1: …' },
    { titulo: 'Servicio 2', respuesta: 'Te cuento sobre el servicio 2: …' },
  ] },
  { titulo: 'Formas de pago', tipo: 'pagos', respuesta: '' },
  { titulo: 'Hablar con alguien', tipo: 'humano', respuesta: '' },
];
/** Pone el bot en el formato con tipos. Los bots viejos guardaban «Formas de pago» y «Hablar con alguien» como casillas. */
export function normalizarBot(b) {
  const opciones = (Array.isArray(b?.opciones) ? b.opciones : []).map(o => ({
    titulo: o?.titulo ?? '', tipo: BOT_TIPOS.some(([t]) => t === o?.tipo) ? o.tipo : 'texto', respuesta: o?.respuesta ?? '',
    opciones: Array.isArray(o?.opciones) ? o.opciones.map(s => ({ titulo: s?.titulo ?? '', respuesta: s?.respuesta ?? '' })) : [],
  }));
  if (b?.pagos_en_menu && !opciones.some(o => o.tipo === 'pagos')) opciones.push({ titulo: 'Formas de pago', tipo: 'pagos', respuesta: '', opciones: [] });
  if (b?.humano_en_menu && !opciones.some(o => o.tipo === 'humano')) opciones.push({ titulo: 'Hablar con alguien', tipo: 'humano', respuesta: '', opciones: [] });
  return { activo: !!b?.activo, saludo: b?.saludo ?? '', opciones: opciones.slice(0, BOT_MAX_OPCIONES), pagos_en_menu: false, humano_en_menu: false,
    modo: b?.modo === 'ia' ? 'ia' : 'menu', info_ia: b?.info_ia ?? '', conocimiento: normalizarConocimiento(b?.conocimiento),
    // el bot con flujo (migración 011, js/flujo-motor.js); null = todavía con el menú de antes
    flujo: b?.flujo && Array.isArray(b.flujo.flujos) ? normalizarFlujo(b.flujo) : null };
}
/* «Entrena tu bot» (migración 008, bots.conocimiento): lo que la IA sabe del negocio, por partes. */
export const BOT_MAX_PRODUCTOS = 300, BOT_MAX_SUCURSALES = 20, BOT_MAX_PREGUNTAS = 40, BOT_MAX_MEMORIA = 60;
/* Memoria del negocio: reglas, promociones (con fecha de vencimiento: después ya no se usan), garantías y datos sueltos. */
export const TIPOS_MEMORIA = [['regla', 'Condición'], ['promocion', 'Promoción'], ['garantia', 'Garantía o devolución'], ['dato', 'Dato']];
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
/** Hoy en Panamá (AAAA-MM-DD), igual que el servidor (ia.ts). */
export const hoyPanama = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' });
export const promoVencida = m => m?.tipo === 'promocion' && FECHA_ISO.test(m?.vence ?? '') && m.vence < hoyPanama();
const txt = (v, n) => String(v ?? '').slice(0, n);
const SIN_APLICAR = ['pagos', 'preguntas', 'garantias', 'promos'];
const HORA_HM = /^([01]\d|2[0-3]):[0-5]\d$/;
function normalizarLimites(l) {
  const h = l?.horario ?? {};
  return { rubro: ['comida', 'salud', 'otro'].includes(l?.rubro) ? l.rubro : '', palabras: txt(l?.palabras, 400),
    atento: l?.atento !== false, porChat: [15, 30, 50, 100].includes(Number(l?.porChat)) ? Number(l.porChat) : 30,
    horario: { activo: h.activo === true, dias: (Array.isArray(h.dias) ? h.dias : [1, 2, 3, 4, 5, 6]).filter(d => Number.isInteger(d) && d >= 0 && d <= 6),
      desde: HORA_HM.test(h.desde) ? h.desde : '08:00', hasta: HORA_HM.test(h.hasta) ? h.hasta : '18:00' } };
}
export function normalizarConocimiento(k) {
  const lista = (v, max, f) => (Array.isArray(v) ? v : []).slice(0, max).map(f);
  const d = k?.delivery ?? {};
  return {
    productos: lista(k?.productos, BOT_MAX_PRODUCTOS, p => ({ nombre: txt(p?.nombre, 80), precio: txt(p?.precio, 20), detalle: txt(p?.detalle, 160) })),
    sucursales: lista(k?.sucursales, BOT_MAX_SUCURSALES, s => ({ nombre: txt(s?.nombre, 60), direccion: txt(s?.direccion, 200), horario: txt(s?.horario, 160), mapa: txt(s?.mapa, 300) })),
    delivery: { hay: d.hay === true || d.hay === false ? d.hay : null, zonas: txt(d.zonas, 300), costo: txt(d.costo, 120), tiempo: txt(d.tiempo, 120), minimo: txt(d.minimo, 120) },
    preguntas: lista(k?.preguntas, BOT_MAX_PREGUNTAS, q => ({ pregunta: txt(q?.pregunta, 160), respuesta: txt(q?.respuesta, 600) })),
    memoria: lista(k?.memoria, BOT_MAX_MEMORIA, m => {
      const tipo = TIPOS_MEMORIA.some(([t]) => t === m?.tipo) ? m.tipo : 'dato';
      return { tipo, texto: txt(m?.texto, 400), vence: tipo === 'promocion' && FECHA_ISO.test(m?.vence ?? '') ? m.vence : '' };
    }),
    tono: k?.tono === 'formal' ? 'formal' : 'cercano',
    // cotizaciones que prepara la IA (igual que ajustesCotizar en el servidor, cotizar.ts)
    cotizar: { activo: k?.cotizar?.activo === true, envio: k?.cotizar?.envio === 'sola' ? 'sola' : 'revisar',
      tope: Number(k?.cotizar?.tope) > 0 ? Number(k.cotizar.tope) : 0, cobrar: k?.cotizar?.cobrar === true, reglas: txt(k?.cotizar?.reglas, 2000) },
    giro: ['comida', 'salud', 'belleza', 'tienda', 'servicios', 'otro'].includes(k?.giro) ? k.giro : '',   // tipo de negocio (el asistente)
    giroOtro: txt(k?.giroOtro, 80),   // con «Otro»: de qué es el negocio, con sus palabras (igual que ia.ts)
    // lo que la IA puede hacer en el chat; ubicacion null: según si el negocio hace entregas (igual que ia.ts)
    chat: { botones: k?.chat?.botones !== false, ubicacion: typeof k?.chat?.ubicacion === 'boolean' ? k.chat.ubicacion : null },
    // qué cuidar y cuándo contesta el bot (igual que seguridad.ts)
    limites: normalizarLimites(k?.limites),
    // secciones que el dueño marcó como «No aplica a mi negocio»: solo cambia lo que muestra el editor
    noAplica: [...new Set(Array.isArray(k?.noAplica) ? k.noAplica : [])].filter(x => SIN_APLICAR.includes(x)),
  };
}
/** Todo lo que sabe la IA en texto (para la demostración y para ver si ya le enseñó algo). Igual que en el servidor (ia.ts). */
export function textoConocimiento(k, extra = '') {
  const x = normalizarConocimiento(k), L = [];
  const prods = x.productos.filter(p => p.nombre.trim());
  if (prods.length) L.push('Productos y precios:', ...prods.map(p => `- ${p.nombre}${p.precio ? `: ${p.precio}` : ''}${p.detalle ? ` (${p.detalle})` : ''}`));
  const sucs = x.sucursales.filter(s => s.nombre.trim() || s.direccion.trim());
  if (sucs.length) L.push('Sucursales y horario:', ...sucs.map(s => `- ${[s.nombre, s.direccion, s.horario && `horario ${s.horario}`, s.mapa].filter(Boolean).join(', ')}`));
  const d = x.delivery;
  if (d.hay === false) L.push('Delivery: no hacemos entregas a domicilio.');
  else if (d.hay === true) L.push(`Delivery: sí hacemos entregas${d.zonas ? ` a ${d.zonas}` : ''}.${d.costo ? ` Costo: ${d.costo}.` : ''}${d.tiempo ? ` Tiempo: ${d.tiempo}.` : ''}${d.minimo ? ` Pedido mínimo: ${d.minimo}.` : ''}`);
  const qs = x.preguntas.filter(q => q.pregunta.trim() && q.respuesta.trim());
  if (qs.length) L.push('Preguntas frecuentes:', ...qs.map(q => `- ${q.pregunta} ${q.respuesta}`));
  const mem = x.memoria.filter(m => m.texto.trim() && !promoVencida(m));
  for (const [tipo, titulo] of [['regla', 'Reglas'], ['garantia', 'Garantías y devoluciones'], ['promocion', 'Promociones'], ['dato', 'Datos']]) {
    const g = mem.filter(m => m.tipo === tipo);
    if (g.length) L.push(`${titulo}:`, ...g.map(m => `- ${m.texto}${m.vence ? ` (hasta el ${m.vence})` : ''}`));
  }
  if (String(extra).trim()) L.push(String(extra).trim());
  // solo acompaña: decir de qué es el negocio no basta para encender el bot
  if (L.length && x.giro === 'otro' && x.giroOtro.trim()) L.unshift(`Tipo de negocio: ${x.giroOtro.trim()}`);
  return L.join('\n');
}
/** Uso del bot con IA en el mes (migración 008, ia_uso). Tope por plan, igual que en el servidor (plan.ts). */
export const TOPE_IA = { prueba: 300, basico: 0, inicial: 1500, negocio: 3000, acompanado: 10000, activo: 10000 };
export const topeIA = () => { const p = D?.negocio?.plan; return !p ? 10000 : TOPE_IA[p] ?? 0; };
const mesIA = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Panama' }).slice(0, 8) + '01';
export async function usoIA() {
  if (modo !== 'real' || !sb) return { usadas: 0, tope: topeIA() };
  const { data } = await sb.from('ia_uso').select('respuestas').eq('negocio_id', nid()).eq('mes', mesIA()).maybeSingle();
  return { usadas: data?.respuestas ?? 0, tope: topeIA() };
}

/** Qué le falta al bot para poder encenderlo (vacío = está completo). */
export function faltaBot(b) {
  const x = normalizarBot(b);
  if (x.modo === 'ia') return textoConocimiento(x.conocimiento, x.info_ia).trim().length < 20 ? 'Enséñale a la IA sobre tu negocio: productos, precios, horario' : '';
  if (x.flujo) return revisarFlujo(x.flujo, { hayPagos: !!D?.pagos?.length }).find(p => p.error)?.texto ?? '';
  if (!x.saludo.trim()) return 'Escribe el saludo del bot';
  if (!x.opciones.length) return 'Agrega al menos una opción al menú';
  for (const [i, o] of x.opciones.entries()) {
    const n = `la opción ${i + 1}`;
    if (!o.titulo.trim()) return `Ponle nombre a ${n}`;
    if (o.tipo === 'texto' && !o.respuesta.trim()) return `Escribe la respuesta de «${o.titulo}»`;
    if (o.tipo === 'submenu') {
      if (!o.opciones.length) return `Agrega opciones al submenú «${o.titulo}»`;
      if (o.opciones.some(s => !s.titulo.trim() || !s.respuesta.trim())) return `Completa nombre y respuesta de cada opción de «${o.titulo}»`;
    }
  }
  return '';
}
// En un negocio nuevo, las respuestas que dependen del negocio (horario, ubicación) empiezan vacías:
// el bot no se puede encender hasta llenarlas, para no mandarle a un cliente un horario inventado.
const botInicial = () => ({
  activo: false,
  saludo: '¡Hola! Gracias por escribir a {negocio}. Elige una opción y te respondemos al momento.',
  opciones: [
    { titulo: 'Precios y cotizaciones', respuesta: 'Con gusto te cotizamos. Cuéntanos qué necesitas y para qué fecha, y te respondemos con el precio.' },
    { titulo: 'Horario de atención', respuesta: '' },
    { titulo: 'Ubicación', respuesta: '' },
  ],
  pagos_en_menu: true, humano_en_menu: true,
});
const botDemo = () => ({
  ...botInicial(), activo: true, flujo: flujoDemo(),
  opciones: [
    { titulo: 'Cotizar una mudanza', respuesta: 'Con gusto. Cuéntanos qué vas a mudar, desde dónde, hacia dónde y para qué fecha. Te respondemos con el precio en minutos.' },
    { titulo: 'Zonas que cubrimos', respuesta: 'Trabajamos en toda la ciudad de Panamá, San Miguelito, Panamá Oeste y viajes al interior.' },
    { titulo: 'Horario', respuesta: 'Atendemos de lunes a sábado, de 7:00 a. m. a 6:00 p. m.' },
  ],
});
/** El bot con flujo de la demostración: horario, menú con un camino por botón, «Si escribe…», cotizar, esperar y persona. */
function flujoDemo() {
  return normalizarFlujo({ v: 1, flujos: [
    { id: 'bienvenida', nombre: 'Bienvenida', disparador: { tipo: 'conversacion' }, inicio: 'horario', pasos: {
      horario: { tipo: 'horario', nombre: '¿Estamos abiertos?', dias: [1, 2, 3, 4, 5, 6], desde: '07:00', hasta: '18:00', sig: 'menu', cerrado: 'cerrado' },
      menu: { tipo: 'pregunta', nombre: 'Menú', texto: '¡Hola {nombre}! Gracias por escribir a {negocio} 🚚 ¿En qué te ayudamos?', respuesta: 'opciones', ramificar: true,
        opciones: [{ titulo: 'Cotizar una mudanza', sig: 'ir-cotizar' }, { titulo: 'Zonas que cubrimos', sig: 'zonas-msg' }, { titulo: 'Formas de pago', sig: 'pagos-msg' }, { titulo: 'Hablar con alguien', sig: 'persona' }],
        palabras: [{ id: 'hor', palabras: ['horario', 'abren', 'cierran'], sig: 'horario-msg' }], esperaMin: 0, invalida: null, sinrespuesta: null },
      'ir-cotizar': { tipo: 'ir', nombre: 'Cotizar', flujo: 'cotizar' },
      'zonas-msg': { tipo: 'mensaje', nombre: 'Zonas', texto: 'Trabajamos en toda la ciudad de Panamá, San Miguelito, Panamá Oeste y viajes al interior.', sig: null },
      'pagos-msg': { tipo: 'pagos', nombre: 'Formas de pago', texto: 'Puedes pagarnos así:', sig: null },
      persona: { tipo: 'humano', nombre: 'Atención', equipo: 'Atención al cliente', texto: '' },
      'horario-msg': { tipo: 'mensaje', nombre: 'Horario', texto: 'Atendemos de lunes a sábado, de 7:00 a. m. a 6:00 p. m.', sig: null },
      cerrado: { tipo: 'mensaje', nombre: 'Fuera de horario', texto: 'Ahora estamos cerrados (abrimos de lunes a sábado de 7:00 a. m. a 6:00 p. m.). Déjanos tu mensaje y te respondemos temprano.', sig: null },
    } },
    { id: 'cotizar', nombre: 'Cotizar', disparador: { tipo: 'palabra', palabras: ['cotizar', 'precio', 'cuánto cuesta'], exacta: false }, inicio: 'que', pasos: {
      que: { tipo: 'pregunta', nombre: '¿Qué muda?', texto: '¿Qué vas a mudar?', respuesta: 'opciones', ramificar: false, opciones: [{ titulo: 'Apartamento' }, { titulo: 'Casa' }, { titulo: 'Oficina' }], sig: 'ruta', invalida: null },
      ruta: { tipo: 'pregunta', nombre: 'Ruta y fecha', texto: 'Perfecto. ¿Desde dónde, hacia dónde y para qué fecha?', respuesta: 'texto', opciones: [], esperaMin: 180, sig: 'gracias', invalida: null, sinrespuesta: 'recordar' },
      gracias: { tipo: 'mensaje', nombre: 'Recibido', texto: '¡Gracias! Con eso preparamos tu cotización y te la mandamos por aquí en unos minutos.', sig: 'espera' },
      espera: { tipo: 'esperar', nombre: '', cantidad: 2, unidad: 'horas', sig: 'seguimiento' },
      seguimiento: { tipo: 'mensaje', nombre: 'Seguimiento', texto: '{nombre}, ¿pudiste revisar la cotización? Si tienes dudas, escríbenos aquí.', sig: null },
      recordar: { tipo: 'mensaje', nombre: 'Recordatorio', texto: '{nombre}, cuando puedas cuéntanos desde dónde y hacia dónde es la mudanza, y te cotizamos.', sig: null },
    } },
  ] });
}
const pagosDemo = () => [
  { id: id(), tipo: 'yappy', titulo: 'Yappy', detalle: 'Busca «Acarreos Demo» en el directorio de Yappy o envía al 6000-0000.', orden: 0 },
  { id: id(), tipo: 'banco', titulo: 'Transferencia (ACH)', detalle: 'Banco General · Cuenta de ahorros 04-00-00-000000-0 · A nombre de Acarreos Demo', orden: 1 },
];

function semilla() {
  const contactos = [
    ['María Rodríguez', '6123-4567', 'WhatsApp', 'Mudanza local · San Francisco'],
    ['Taller Díaz', '6234-5678', 'Página web', 'Traslado de equipo de taller'],
    ['Clínica Sonrisa', '6345-6789', 'Google', 'Mudanza de oficina'],
    ['Rosa Martínez', '6456-7890', 'Instagram', 'Mudanza de apartamento'],
    ['Luis Pérez', '6567-8901', 'WhatsApp', 'Retiro de escombros'],
    ['Ferretería El Sol', '6678-9012', 'Referido', 'Acarreo de mercancía'],
    ['Ana González', '6789-0123', 'Página web', 'Montaje de evento'],
    ['Carlos Herrera', '6890-1234', 'Google', 'Mudanza a Chiriquí'],
    ['Restaurante La Brisa', '6901-2345', 'WhatsApp', 'Traslado de mobiliario'],
    ['Daniela Ríos', '6012-3456', 'Página web', 'Mudanza local · Costa del Este'],
  ].map(([nombre, telefono, origen, nota], j) => ({ id: id(), nombre, telefono: '+507 ' + telefono, origen, nota, creado: hace(j * 2, 2) }));
  const c = n => contactos[n].id;
  const cotizaciones = [
    [0, 'Mudanza local 2 recámaras', 380, 'nuevo', 0], [4, 'Retiro de escombros', 150, 'nuevo', 1],
    [6, 'Montaje de evento', 620, 'contactado', 2], [9, 'Mudanza local', 290, 'contactado', 1],
    [1, 'Traslado de equipo', 650, 'cotizado', 3], [3, 'Mudanza de apartamento', 320, 'cotizado', 4], [7, 'Mudanza a Chiriquí', 1450, 'cotizado', 2],
    [8, 'Traslado de mobiliario', 540, 'agendado', 1],
    [2, 'Mudanza de oficina', 1180, 'ganado', 6], [5, 'Acarreo de mercancía', 230, 'ganado', 9],
    [3, 'Bodegaje temporal', 200, 'perdido', 12],
  ].map(([k, servicio, monto, etapa, dias], j) => ({ id: id(), numero: 120 + j, contacto_id: c(k), servicio, monto, etapa, creada: hace(dias + 2), ultimo_contacto: hace(dias, j), ganada_el: etapa === 'ganado' ? hace(dias, j) : null }));
  const cobros = [
    [1, 'Traslado de equipo', 650, en(1), 'pendiente', 3],
    [3, 'Mudanza de apartamento', 320, en(-3), 'pendiente', 1],
    [2, 'Mudanza de oficina', 1180, en(-1), 'pagado', 5],
    [5, 'Acarreo de mercancía', 230, en(6), 'pendiente', 2],
    [8, 'Anticipo traslado de mobiliario', 270, en(3), 'pendiente', 6],
    [7, 'Anticipo mudanza a Chiriquí', 500, en(-8), 'pendiente', 4],
  ].map(([k, concepto, monto, vence, estado, numero]) => ({ id: id(), numero, contacto_id: c(k), concepto, monto, vence, estado, pagado_el: estado === 'pagado' ? hace(0, 2) : null }));
  const actividad = [
    ['seguimiento', 'Seguimiento enviado', 'Cotización #124 · sin respuesta hace 2 días', hace(0, .05)],
    ['cobro', 'Recordatorio de pago', 'Taller Díaz · vence mañana', hace(0, .2)],
    ['pago', 'Pago registrado', 'Clínica Sonrisa · factura #0412', hace(0, 2)],
    ['web', 'Formulario de la página', 'Daniela Ríos pidió precio de mudanza', hace(0, 3)],
    ['whatsapp', 'Nuevo cliente desde WhatsApp', 'María Rodríguez · Mudanza local', hace(0, 5)],
    ['cotizacion', 'Cotización enviada', 'Carlos Herrera · $1,450', hace(1, 2)],
  ].map(([tipo, titulo, detalle, fecha]) => ({ id: id(), tipo, titulo, detalle, fecha }));
  const conversaciones = [
    [0, [['in', 'Hola, buenas. ¿Cuánto cuesta una mudanza de 2 recámaras en San Francisco?', 0.4], ['out', '¡Hola María! Con gusto. ¿Para qué fecha la necesitas y a qué zona va?', 0.35], ['in', 'Para el sábado 29, vamos a Condado del Rey', 0.1]]],
    [4, [['in', 'Buenas, ¿retiran escombros en Arraiján?', 26], ['out', 'Sí, claro. ¿Cuántos sacos o metros aproximadamente?', 25.5]]],
    [1, [['out', 'Hola, te comparto la cotización #124 por $650. Cualquier duda me dices.', 50], ['out', 'Hola de nuevo 👋 ¿Pudiste revisar la cotización?', 2]]],
    [9, [['in', 'Hola, ¿cuánto cobran por una mudanza a Costa del Este?', 1.2],
      ['out', '¡Hola! Gracias por escribir a Acarreos Demo. Elige una opción y te respondemos al momento.\n1. Cotizar una mudanza\n2. Zonas que cubrimos\n3. Horario\n4. Formas de pago\n5. Hablar con alguien', 1.19, 'bot'],
      ['in', '1', 1.1],
      ['out', 'Con gusto. Cuéntanos qué vas a mudar, desde dónde, hacia dónde y para qué fecha. Te respondemos con el precio en minutos.', 1.09, 'bot'],
      ['in', 'Un apartamento de 2 recámaras, de Betania a Costa del Este, el viernes 4', 0.05]], 2],
  ].map(([k, msgs, noLeidos = 0]) => ({ id: id(), contacto_id: c(k), canal: 'whatsapp', no_leidos: noLeidos,
    mensajes: msgs.map(([dir, texto, h, origen]) => ({ dir, texto, fecha: hace(0, h), origen: origen || (dir === 'out' ? 'portal' : 'cliente'), estado: dir === 'out' ? 'leido' : undefined })) }));
  const automatizaciones = [
    { id: 'seguimiento', nombre: 'Seguimiento de cotizaciones', detalle: 'Si un cliente no responde una cotización en 2 días, se le escribe para retomar la conversación.', activa: true, canal: 'whatsapp' },
    { id: 'cobro-antes', nombre: 'Recordatorio antes del vencimiento', detalle: 'Un día antes de que venza un cobro, se envía un recordatorio amable.', activa: true, canal: 'whatsapp' },
    { id: 'cobro-despues', nombre: 'Aviso de pago vencido', detalle: 'Si un cobro lleva 3 días vencido, se envía un segundo recordatorio.', activa: true, canal: 'whatsapp' },
    { id: 'resumen', nombre: 'Resumen diario', detalle: 'Cada mañana a las 7:00 llega al dueño un resumen con clientes nuevos, cotizaciones y cobros.', activa: true, canal: 'correo' },
    { id: 'resena', nombre: 'Pedir reseña', detalle: 'Cuando una cotización pasa a «Ganado», al terminar el trabajo se le pide una reseña al cliente.', activa: false, canal: 'whatsapp' },
    { id: 'reactivar', nombre: 'Reactivar clientes', detalle: 'A los clientes que no han vuelto en 6 meses se les envía un mensaje para recordarles que estás.', activa: false, canal: 'whatsapp' },
  ];
  const datos = {
    negocio: { nombre: 'Acarreos Demo', dueno: 'Amet', correo: 'hola@ejemplo.com', telefono: '+507 6000-0000', whatsapp_conectado: false },
    contactos, cotizaciones, cobros, actividad, conversaciones, automatizaciones,
    bot: botDemo(), pagos: pagosDemo(),
  };
  ejemploComprobante(datos);
  ejemploCanales(datos);
  ejemploMeta(datos);
  ejemploEquipo(datos);
  ejemploVentas(datos);
  ejemploReportes(datos);
  ejemploPagos(datos);
  ejemploProductos(datos);
  return datos;
}

/** Demostración: dos personas más atendiendo, chats repartidos y uno ya resuelto. */
function ejemploEquipo(datos) {
  const foto = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220"><rect width="320" height="220" fill="#e9e4d8"/><rect y="170" width="320" height="50" fill="#c9bfa8"/><g fill="#c98f4e" stroke="#7a5226" stroke-width="3"><rect x="28" y="96" width="86" height="80"/><rect x="120" y="120" width="70" height="56"/><rect x="48" y="44" width="62" height="52"/></g><g fill="#2f5d4b"><rect x="212" y="78" width="78" height="98" rx="8"/></g><g stroke="#e9e4d8" stroke-width="3"><path d="M212 112h78M212 144h78"/></g></svg>');
  const chat = datos.conversaciones.find(c => c.canal === 'web');
  chat?.mensajes.push({ dir: 'in', origen: 'cliente', tipo: 'image', texto: '📷 Imagen', fecha: hace(0, 0.15), archivo: { ruta: foto, mime: 'image/svg+xml', nombre: 'cuarto.jpg' } });
  datos.ejemplo_equipo = true;
  datos.rol = 'dueno'; datos.yo = 'demo-yo';
  datos.negocio.reparto ??= 'no';
  datos.respuestas = [{ id: 'demo-r1', titulo: 'Ya vamos', texto: '¡Listo! Vamos en camino. Te avisamos cuando estemos llegando.' }, { id: 'demo-r2', titulo: 'Qué incluye', texto: 'El precio incluye dos ayudantes, el camión y el cuidado de tus muebles.' }];
  const de = nombre => datos.contactos.find(x => x.nombre === nombre);
  [['María Rodríguez', ['Cliente frecuente']], ['Taller Díaz', ['Empresa', 'Paga a fin de mes']], ['Valeria Pinzón', ['Urgente']]].forEach(([n, e]) => { const x = de(n); if (x) x.etiquetas = e; });
  datos.equipo = [
    { user_id: 'demo-yo', nombre: datos.negocio.dueno || 'Tú', correo: datos.negocio.correo, rol: 'dueno', desde: hace(90), soy_yo: true },
    { user_id: 'demo-ana', nombre: 'Ana Batista', correo: 'ana@ejemplo.com', rol: 'equipo', desde: hace(30), soy_yo: false },
    { user_id: 'demo-luis', nombre: 'Luis Mendoza', correo: 'luis@ejemplo.com', rol: 'equipo', desde: hace(12), soy_yo: false },
  ];
  const reparto = ['demo-yo', 'demo-ana', null, null, 'demo-ana', 'demo-luis', null, null];
  datos.conversaciones.forEach((c, k) => { c.asignado_a ??= reparto[k % reparto.length]; c.estado ??= 'abierta'; });
  if (datos.conversaciones[1]) datos.conversaciones[1].estado = 'pendiente';
  if (datos.conversaciones[2]) datos.conversaciones[2].estado = 'resuelta';
  datos.conversaciones.forEach(c => c.mensajes.forEach(x => { if (x.dir === 'out' && x.origen === 'portal' && c.asignado_a) x.autor ??= c.asignado_a; }));
}

/** Demostración: cobros pagados de clientes con chat, para que se vea qué canal deja más ventas. */
function ejemploVentas(datos) {
  datos.ejemplo_ventas = true;
  let n = Math.max(0, ...datos.cobros.map(c => c.numero));
  for (const [nombre, concepto, monto, horas] of [['María Rodríguez', 'Retiro de muebles', 260, 30], ['Valeria Pinzón', 'Anticipo mudanza en Costa del Este', 420, 20],
    ['Andrea Solís', 'Traslado de cajas', 150, 26], ['Jorge Castillo', 'Acarreo en domingo', 90, 40]]) {
    const x = datos.contactos.find(c => c.nombre === nombre);
    if (x) datos.cobros.push({ id: id(), numero: ++n, contacto_id: x.id, concepto, monto, vence: en(0), estado: 'pagado', pagado_el: hace(0, horas) });
  }
}

/** Demostración: ventas cerradas, pagos del mes pasado y clientes de hace meses, para Reportes. */
function ejemploReportes(datos) {
  datos.ejemplo_reportes = true;
  const de = nombre => datos.contactos.find(c => c.nombre === nombre);
  let nq = Math.max(0, ...datos.cotizaciones.map(q => q.numero)), nc = Math.max(0, ...datos.cobros.map(c => c.numero));
  for (const [nombre, servicio, monto, horas] of [['María Rodríguez', 'Retiro de muebles', 260, 31], ['Andrea Solís', 'Traslado de cajas', 150, 27]]) {
    const x = de(nombre);
    if (x) datos.cotizaciones.push({ id: id(), numero: ++nq, contacto_id: x.id, servicio, monto, etapa: 'ganado', creada: hace(3), ultimo_contacto: hace(0, horas), ganada_el: hace(0, horas) });
  }
  const pagado = (x, concepto, monto, dias) => datos.cobros.push({ id: id(), numero: ++nc, contacto_id: x.id, concepto, monto, vence: en(-dias), estado: 'pagado', pagado_el: hace(dias) });
  for (const [nombre, concepto, monto, dias] of [['Clínica Sonrisa', 'Traslado de archivos', 900, 34], ['Ferretería El Sol', 'Acarreo de mercancía', 640, 41]]) {
    const x = de(nombre);
    if (x) pagado(x, concepto, monto, dias);
  }
  for (const [nombre, monto, dias] of [['Marta Cedeño', 340, 96], ['Julio Barría', 180, 130]]) {
    const x = { id: id(), nombre, telefono: '+507 6' + String(dias).padStart(3, '0') + '-0000', origen: 'WhatsApp', nota: 'Mudanza local', creado: hace(dias + 5) };
    datos.contactos.push(x); pagado(x, 'Mudanza local', monto, dias);
  }
}

/** Demostración: productos con precio y las ventas de ejemplo detalladas, para «¿Qué productos vendí?». */
function ejemploProductos(datos) {
  datos.ejemplo_productos = true;
  const lista = [['Mudanza local', 290], ['Mudanza de oficina', 1000], ['Acarreo de mercancía', 230], ['Retiro de muebles', 260], ['Caja de cartón', 2.5], ['Embalaje de muebles', 45], ['Ayudante extra', 40]];
  datos.bot ??= botDemo();
  const k = datos.bot.conocimiento ??= {};
  if (!k.productos?.length) k.productos = lista.map(([nombre, precio]) => ({ nombre, precio: '$' + precio.toFixed(2), detalle: '' }));
  const linea = (concepto, cantidad, precio) => ({ concepto, cantidad, precio });
  // cada venta se parte en su servicio y sus extras, sin cambiar el total
  const partir = (texto, monto) => {
    const extras = monto >= 1000 ? [linea('Caja de cartón', 40, 2.5), linea('Ayudante extra', 2, 40)]
      : monto >= 300 ? [linea('Caja de cartón', 20, 2.5), linea('Embalaje de muebles', 1, 45)] : /cajas/i.test(texto) ? [linea('Caja de cartón', 30, 2.5)] : [];
    const resto = Math.round((monto - extras.reduce((s, x) => s + x.cantidad * x.precio, 0)) * 100) / 100;
    const principal = /oficina|archivos|equipo/i.test(texto) ? 'Mudanza de oficina' : /retiro|escombros/i.test(texto) ? 'Retiro de muebles'
      : /acarreo|cajas|traslado/i.test(texto) ? 'Acarreo de mercancía' : 'Mudanza local';
    return [linea(principal, 1, resto), ...extras];
  };
  for (const q of datos.cotizaciones) if (q.etapa === 'ganado' && q.monto > 0) q.lineas ??= partir(q.servicio, q.monto);
  for (const cb of datos.cobros) if (cb.estado === 'pagado' && !cb.cotizacion_id) cb.lineas ??= partir(cb.concepto, cb.monto);
}

/** Demostración: cómo pagó cada quien, a quién se le recordó y un abono a medias. */
function ejemploPagos(datos) {
  datos.ejemplo_pagos = true;
  const formas = ['yappy', 'transferencia', 'efectivo', 'yappy', 'tarjeta', 'yappy', 'transferencia'];
  let n = 0;   // se reparten del pago más nuevo al más viejo: en el mes se ven las cuatro formas
  const demora = [0, 2, 3, 1, 5, 0, 8, 2];
  const antes = (fecha, dias) => new Date(new Date(fecha) - dias * DIA).toISOString();
  [...datos.cobros].sort((a, b) => String(b.pagado_el ?? '').localeCompare(String(a.pagado_el ?? ''))).forEach((cb, j) => {
    if (cb.estado === 'pagado' && cb.pagado_el) {
      cb.creado ??= antes(cb.pagado_el, demora[j % demora.length] + .1);
      cb.abonos ??= [{ monto: cb.monto, metodo: formas[n++ % formas.length], fecha: cb.pagado_el }];
      if (j % 3 === 0) cb.recordado_el ??= antes(cb.pagado_el, .05);
    } else {
      cb.creado ??= antes(new Date().toISOString(), 3 + (j % 5));
      cb.abonos ??= [];
    }
  });
  const conAbono = datos.cobros.find(cb => cb.estado === 'pendiente' && cb.concepto === 'Traslado de equipo' && !cb.abonos.length);
  if (conAbono) conAbono.abonos = [{ monto: 200, metodo: 'yappy', fecha: hace(1), nota: 'Primer abono' }];
}

/** Demostración: un chat que llegó por Instagram y otro por Messenger (con el bot y respuestas rápidas). */
function ejemploMeta(datos) {
  datos.ejemplo_meta = true;
  const MENU = ['Cotizar una mudanza', 'Zonas que cubrimos', 'Horario', 'Formas de pago', 'Hablar con alguien'];
  const saludo = `¡Hola! Gracias por escribir a ${datos.negocio.nombre}. Elige una opción y te respondemos al momento.`;
  const nuevo = (nombre, origen, nota, horas) => { const x = { id: id(), nombre, telefono: '', origen, nota, creado: hace(0, horas) }; datos.contactos.push(x); return x; };
  const valeria = nuevo('Valeria Pinzón', 'Instagram', 'Escribió por Instagram · @valepinzon', 0.8);
  const roberto = nuevo('Roberto Arosemena', 'Messenger', 'Escribió a la página de Facebook', 5);
  const m = (dir, texto, h, origen, extra = {}) => ({ dir, texto, fecha: hace(0, h), origen: origen || (dir === 'out' ? 'portal' : 'cliente'), ...(dir === 'out' ? { estado: 'leido' } : {}), ...extra });
  datos.conversaciones.push(
    { id: id(), contacto_id: valeria.id, canal: 'instagram', no_leidos: 1, ultimo_entrante: hace(0, 0.3), mensajes: [
      m('in', 'Hola! Vi su post de la mudanza en Costa del Este 😍 ¿cuánto sale algo así?', 0.8),
      m('out', saludo, 0.79, 'bot', { botones: MENU }),
      m('in', 'Cotizar una mudanza', 0.7, '', { tipo: 'interactive' }),
      m('out', 'Con gusto. Cuéntanos qué vas a mudar, desde dónde, hacia dónde y para qué fecha. Te respondemos con el precio en minutos.', 0.69, 'bot'),
      m('in', 'Un apartamento de 1 recámara, de Obarrio a Costa del Este, a fin de mes', 0.3),
    ] },
    { id: id(), contacto_id: roberto.id, canal: 'messenger', no_leidos: 0, ultimo_entrante: hace(0, 4.5), mensajes: [
      m('in', 'Buenas, ¿hacen acarreos a Chorrera?', 5),
      m('out', saludo, 4.99, 'bot', { botones: MENU }),
      m('in', 'Zonas que cubrimos', 4.9, '', { tipo: 'interactive' }),
      m('out', 'Cubrimos toda la ciudad de Panamá, Panamá Oeste (Arraiján y La Chorrera) y viajes al interior con cita.', 4.89, 'bot'),
      m('in', 'Perfecto, ¿y para este sábado tienen espacio?', 4.5),
    ] },
  );
  datos.actividad.push(
    { id: id(), tipo: 'instagram', titulo: 'Nuevo cliente desde Instagram', detalle: 'Valeria Pinzón', fecha: hace(0, 0.8) },
    { id: id(), tipo: 'messenger', titulo: 'Nuevo cliente desde Messenger', detalle: 'Roberto Arosemena', fecha: hace(0, 5) },
  );
  datos.canales = [...(datos.canales ?? []).filter(c => !['instagram', 'messenger'].includes(c.canal)),
    { canal: 'instagram', activo: true, nombre: '@acarreosdemo', ajustes: { pagina_nombre: 'Acarreos Demo' } },
    { canal: 'messenger', activo: true, nombre: 'Acarreos Demo', ajustes: { pagina_nombre: 'Acarreos Demo' } },
  ];
}

/** Demostración: un chat que llegó por la burbuja de la página web y otro por Telegram (con su bot y una persona). */
function ejemploCanales(datos) {
  datos.ejemplo_canales = true;
  const MENU = ['Cotizar una mudanza', 'Zonas que cubrimos', 'Horario', 'Formas de pago', 'Hablar con alguien'];
  const saludo = `¡Hola! Gracias por escribir a ${datos.negocio.nombre}. Elige una opción y te respondemos al momento.`;
  const nuevo = (nombre, origen, nota, horas) => { const x = { id: id(), nombre, telefono: '', origen, nota, creado: hace(0, horas) }; datos.contactos.push(x); return x; };
  const andrea = nuevo('Andrea Solís', 'Página web', 'Chat de la página · mudanza de un cuarto', 0.6);
  const jorge = nuevo('Jorge Castillo', 'Telegram', 'Escribió por Telegram · @jorgecastillo', 3);
  const m = (dir, texto, h, origen, extra = {}) => ({ dir, texto, fecha: hace(0, h), origen: origen || (dir === 'out' ? 'portal' : 'cliente'), ...(dir === 'out' ? { estado: 'leido' } : {}), ...extra });
  datos.conversaciones.push(
    { id: id(), contacto_id: andrea.id, canal: 'web', no_leidos: 1, mensajes: [
      m('in', 'Hola, ¿hacen mudanzas pequeñas? Es solo un cuarto.', 0.6),
      m('out', saludo, 0.59, 'bot', { botones: MENU }),
      m('in', 'Cotizar una mudanza', 0.5, '', { tipo: 'interactive' }),
      m('out', 'Con gusto. Cuéntanos qué vas a mudar, desde dónde, hacia dónde y para qué fecha. Te respondemos con el precio en minutos.', 0.49, 'bot'),
      m('in', 'Una cama, un escritorio y unas 10 cajas, de El Cangrejo a Clayton, el sábado.', 0.2),
    ] },
    { id: id(), contacto_id: jorge.id, canal: 'telegram', no_leidos: 0, mensajes: [
      m('in', '👋 Empezó el chat', 3),
      m('out', saludo, 2.99, 'bot', { botones: MENU }),
      m('in', '¿Trabajan los domingos?', 2.9),
      m('out', 'Hola Jorge, los domingos solo con cita previa. ¿Qué día te sirve?', 2.5),
      m('in', 'El domingo 14 en la mañana, de Betania a Albrook.', 2.4),
    ] },
  );
  datos.cotizaciones.push({ id: id(), numero: 140, contacto_id: andrea.id, servicio: 'Mudanza de un cuarto', monto: 0, etapa: 'nuevo', creada: hace(0, 0.6), ultimo_contacto: hace(0, 0.2), ganada_el: null });
  datos.actividad.push(
    { id: id(), tipo: 'chat_web', titulo: 'Nuevo cliente desde el chat de la página', detalle: 'Andrea Solís', fecha: hace(0, 0.6) },
    { id: id(), tipo: 'telegram', titulo: 'Nuevo cliente desde Telegram', detalle: 'Jorge Castillo', fecha: hace(0, 3) },
  );
  datos.canales = [
    { canal: 'web', activo: true, nombre: 'Chat de tu página', clave_publica: 'demo', ajustes: { visto: { host: 'acarreosdemo.com', fecha: hace(0, 1) } } },
    { canal: 'telegram', activo: true, nombre: '@AcarreosDemoBot', ajustes: {} },
  ];
}

/* ---------- comprobantes de pago (mismos textos que el servidor: supabase/functions/_compartido/comprobantes.ts) ---------- */
const porPagar = cb => saldo(cb) || cb.monto;   // lo que falta; si ya quedó pagado, el total
export const textoPedirComprobante = cb => `¡Gracias! Envíanos aquí la foto o captura del comprobante del pago de ${dineroExacto(porPagar(cb))} (cobro ${numFactura(cb.numero)}).`;
const COMPROBANTE_RECIBIDO = '¡Recibido! Lo revisamos y te confirmamos por aquí.';
const textoPagoRecibido = cb => `Recibimos tu pago de ${dineroExacto(porPagar(cb))} (cobro ${numFactura(cb.numero)}). ¡Gracias por tu confianza!`;
export const textoOtraFoto = cb => `No pudimos confirmar ese comprobante. ¿Nos envías otra foto del pago de ${dineroExacto(porPagar(cb))}?`;

/** Demostración: una captura de Yappy dibujada (SVG) como comprobante de ejemplo. */
function imagenComprobante(monto, negocio, ref = '847261') {
  const e = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fecha = new Date(Date.now() - 36e5).toLocaleString('es-PA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="560" viewBox="0 0 360 560" font-family="Helvetica, Arial, sans-serif">
  <rect width="360" height="560" rx="28" fill="#f4f6fb"/>
  <rect width="360" height="120" rx="28" fill="#1a3fa0"/><rect y="90" width="360" height="30" fill="#1a3fa0"/>
  <text x="180" y="72" fill="#fff" font-size="34" font-weight="700" text-anchor="middle">Yappy</text>
  <circle cx="180" cy="178" r="38" fill="#36c98a"/><path d="m162 178 12 12 24-26" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="180" y="252" fill="#0b1f18" font-size="20" font-weight="700" text-anchor="middle">¡Pago enviado!</text>
  <text x="180" y="310" fill="#0b1f18" font-size="42" font-weight="800" text-anchor="middle">${e(dineroExacto(monto))}</text>
  <line x1="36" y1="345" x2="324" y2="345" stroke="#d9deea"/>
  <text x="36" y="380" fill="#6b7280" font-size="15">Para</text><text x="324" y="380" fill="#0b1f18" font-size="15" font-weight="700" text-anchor="end">${e(negocio)}</text>
  <text x="36" y="415" fill="#6b7280" font-size="15">Fecha</text><text x="324" y="415" fill="#0b1f18" font-size="15" text-anchor="end">${e(fecha)}</text>
  <text x="36" y="450" fill="#6b7280" font-size="15">Referencia</text><text x="324" y="450" fill="#0b1f18" font-size="15" font-weight="700" text-anchor="end">Ref. ${e(ref)}</text>
  <rect x="36" y="482" width="288" height="44" rx="22" fill="#e8edf9"/><text x="180" y="510" fill="#1a3fa0" font-size="15" font-weight="700" text-anchor="middle">Comprobante Yappy · Ejemplo</text>
</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** Demostración: Rosa tocó «Ya pagué», el bot le pidió el comprobante y mandó la captura → cobro «por confirmar». */
function ejemploComprobante(datos) {
  datos.ejemplo_comprobante = true;
  const rosa = datos.contactos.find(x => x.nombre === 'Rosa Martínez');
  const cb = rosa && datos.cobros.find(x => x.contacto_id === rosa.id && x.estado === 'pendiente' && x.concepto === 'Mudanza de apartamento');
  if (!cb) return;
  const ruta = imagenComprobante(cb.monto, datos.negocio.nombre);
  Object.assign(cb, { estado: 'por_confirmar', comprobante_ruta: ruta, comprobante_recibido: hace(0, .5) });
  const avisado = datos.cobros.find(x => x.estado === 'pendiente' && x.vence < en(0));
  if (avisado) avisado.recordado_el = hace(2);
  let conv = datos.conversaciones.find(c => c.contacto_id === rosa.id);
  if (!conv) { conv = { id: id(), contacto_id: rosa.id, no_leidos: 0, mensajes: [] }; datos.conversaciones.push(conv); }
  const vencio = cb.vence < en(0);
  conv.mensajes.push(
    { dir: 'out', origen: 'portal', estado: 'leido', tipo: 'interactive', fecha: hace(0, 3), botones: BOTONES.cobro,
      texto: `Cobro ${numFactura(cb.numero)}\n${cb.concepto}\nTotal: ${dineroExacto(cb.monto)}\n${vencio ? 'Venció' : 'Vence'} el ${fechaLarga(cb.vence)}` },
    { dir: 'in', origen: 'cliente', tipo: 'button', texto: 'Ya pagué', fecha: hace(0, .9) },
    { dir: 'out', origen: 'bot', estado: 'leido', tipo: 'text', texto: textoPedirComprobante(cb), fecha: hace(0, .89) },
    { dir: 'in', origen: 'cliente', tipo: 'image', texto: `📎 Comprobante · factura ${numFactura(cb.numero)}`, comprobante: ruta, fecha: hace(0, .5) },
    { dir: 'out', origen: 'bot', estado: 'leido', tipo: 'text', texto: COMPROBANTE_RECIBIDO, fecha: hace(0, .49) },
  );
  conv.mensajes.sort((a, b) => a.fecha.localeCompare(b.fecha));
  conv.no_leidos = Math.max(conv.no_leidos || 0, 1);
  datos.actividad.push({ id: id(), tipo: 'cobro', titulo: `Comprobante recibido · factura ${numFactura(cb.numero)}`, detalle: `${rosa.nombre} · ${dineroTexto(cb.monto)} · confírmalo en Cobros`, fecha: hace(0, .5) });
}

/* ------------------------------------------------------------------------------------------------
   Dos modos con la misma forma de datos (D):
   - «demo»: datos de ejemplo en el navegador (localStorage), como siempre.
   - «real»: el negocio del usuario en Supabase. Al entrar se carga todo en D; cada cambio se ve
     al instante en pantalla y se guarda en Supabase por detrás (si falla, se avisa y se recarga).
   ------------------------------------------------------------------------------------------------ */

/** Las automatizaciones que ofrece el portal (en la base solo se guarda cuál está activa). */
export const AUTOS = {
  'seguimiento': { nombre: 'Seguimiento de cotizaciones', detalle: 'Si un cliente no responde una cotización en 2 días, se le escribe para retomar la conversación.' },
  'cobro-antes': { nombre: 'Recordatorio antes del vencimiento', detalle: 'Un día antes de que venza un cobro, se envía un recordatorio amable.' },
  'cobro-despues': { nombre: 'Aviso de pago vencido', detalle: 'Si un cobro lleva 3 días vencido, se envía un segundo recordatorio.' },
  'resumen': { nombre: 'Resumen diario', detalle: 'Cada mañana a las 7:00 llega al dueño un resumen con clientes nuevos, cotizaciones y cobros.' },
  'resena': { nombre: 'Pedir reseña', detalle: 'Cuando una cotización pasa a «Ganado», al terminar el trabajo se le pide una reseña al cliente.' },
  'reactivar': { nombre: 'Reactivar clientes', detalle: 'A los clientes que no han vuelto en 6 meses se les envía un mensaje para recordarles que estás.' },
};
const ORDEN_AUTOS = Object.keys(AUTOS);

let D = null;
let modo = 'demo';        // 'demo' | 'real'
let sb = null;            // cliente de Supabase (solo en modo real)
let usuario = null;       // usuario de Supabase con sesión
let alFallar = () => {};  // la interfaz avisa cuando algo no se pudo guardar

export const enModoReal = () => modo === 'real';
export const hayConexion = () => !!(SUPABASE.url && SUPABASE.anonKey);
/** La dirección de Supabase (va en el código del chat de la página: ahí están sus funciones). */
export const urlServidor = () => SUPABASE.url;
export const correoUsuario = () => usuario?.email ?? '';
/** El nombre que trae la cuenta (Google lo manda como full_name o name); vacío si no hay. */
export const nombreUsuario = () => { const m = usuario?.user_metadata || {}; return String(m.dueno || m.full_name || m.name || '').trim(); };
export function cuandoFalle(fn) { alFallar = fn; }

const DEMO = 'conektra-portal-sesion';
// La marca de «estoy en la demostración» va en localStorage y, por si el navegador no deja guardar, también en memoria.
let demoEnMemoria = false;
// Demostración metida dentro de la portada (/app/?incrustada#demo): no deja marcas ni datos guardados en el navegador,
// así quien ya tiene cuenta sigue entrando a su negocio y cada visita empieza con los datos de ejemplo limpios.
export const INCRUSTADA = new URLSearchParams(location.search).has('incrustada');
const marcaDemo = () => { if (demoEnMemoria) return true; try { return localStorage.getItem(DEMO) === '1'; } catch (_) { return false; } };
function ponerMarcaDemo(si) {
  demoEnMemoria = si;
  if (INCRUSTADA) return;
  try { if (si) localStorage.setItem(DEMO, '1'); else localStorage.removeItem(DEMO); } catch (_) { /* sin almacenamiento: dura hasta recargar */ }
}
// Después del enlace de «olvidé mi contraseña»: si recarga, sigue en «contraseña nueva» (no entra sin cambiarla).
const RECUPERAR = 'enlaza-recuperar';
function marcaRecuperar(si) { try { if (si) sessionStorage.setItem(RECUPERAR, '1'); else sessionStorage.removeItem(RECUPERAR); } catch (_) {} }
const enRecuperacion = () => { try { return sessionStorage.getItem(RECUPERAR) === '1'; } catch (_) { return false; } };
const guardar = () => { if (modo !== 'demo' || INCRUSTADA) return; try { localStorage.setItem(CLAVE, JSON.stringify(D)); } catch (_) { /* sin almacenamiento: los cambios duran hasta recargar */ } };
function cargarDemo() {
  modo = 'demo';
  try { D = INCRUSTADA ? null : JSON.parse(localStorage.getItem(CLAVE)); } catch (_) { D = null; }
  // los chats de ejemplo envejecen: pasadas 12 h se siembran de nuevo (si no, todos saldrían con las 24 h vencidas)
  if (!D || !(Date.now() - D.sembrado < 12 * 36e5)) { D = { ...semilla(), sembrado: Date.now() }; guardar(); }
  // datos guardados antes de que existieran el bot y las formas de pago
  if (!D.bot || !D.pagos) { D.bot ??= botDemo(); D.pagos ??= pagosDemo(); guardar(); }
  // datos guardados antes del bot con flujo: la demostración trae el suyo
  if (D.bot.flujo === undefined) { D.bot.flujo = flujoDemo(); guardar(); }
  // la demostración de antes (horario con condiciones «hora es mayor que…»): pasa a la de ramas fáciles
  if (D.bot.flujo?.flujos?.[0]?.pasos?.horario?.tipo === 'condicion') { D.bot.flujo = flujoDemo(); guardar(); }
  // datos guardados antes de que los cobros tuvieran número de factura
  if (D.cobros.some(cb => !cb.numero)) { D.cobros.forEach((cb, j) => { cb.numero ??= j + 1; }); guardar(); }
  if (D.cotizaciones.some(q => q.etapa === 'ganado' && !q.ganada_el)) { D.cotizaciones.forEach(q => { if (q.etapa === 'ganado') q.ganada_el ??= q.ultimo_contacto; }); guardar(); }
  // datos guardados antes de los comprobantes de pago: se agrega el ejemplo (si el cobro de Rosa sigue pendiente)
  if (!D.ejemplo_comprobante) { ejemploComprobante(D); guardar(); }
  // datos guardados antes de los canales (chat de la página y Telegram): se agregan sus chats de ejemplo
  if (!D.ejemplo_canales) { D.conversaciones.forEach(c => { c.canal ??= 'whatsapp'; }); ejemploCanales(D); guardar(); }
  if (!D.ejemplo_meta) { ejemploMeta(D); guardar(); }
  if (!D.ejemplo_equipo) { ejemploEquipo(D); guardar(); }
  if (!D.ejemplo_ventas) { ejemploVentas(D); guardar(); }
  if (!D.ejemplo_reportes) { ejemploReportes(D); guardar(); }
  if (!D.ejemplo_pagos) { ejemploPagos(D); guardar(); }
  if (!D.ejemplo_productos) { ejemploProductos(D); guardar(); }
  // los archivos grandes de la demostración no sobreviven a recargar la página
  D.conversaciones.forEach(c => c.mensajes.forEach(m => { if (m.archivo?.ruta.startsWith('blob:') && !INCRUSTADA) delete m.archivo; }));
  revisarSinRespuesta();
  // (como el servidor: la hora de su último mensaje, para las 24 h)
  D.conversaciones.forEach(c => { const m = c.mensajes.findLast(m => m.dir === 'in'); if (m && !(c.ultimo_entrante >= m.fecha)) c.ultimo_entrante = m.fecha; });
  return D;
}
export function reiniciar() { if (modo === 'demo') { D = { ...semilla(), sembrado: Date.now() }; guardar(); } return D; }

async function cliente() {
  if (sb) return sb;
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
  // Flujo «implicit»: el botón del correo sirve en cualquier navegador donde se abra (con PKCE solo
  // servía en el mismo donde se pidió). Vuelve con #access_token=…; supabase-js lo lee y lo borra
  // antes de que las rutas del portal miren la dirección.
  sb = createClient(SUPABASE.url, SUPABASE.anonKey, { auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true } });
  // Se cerró la sesión (en otra pestaña, o venció y no se pudo renovar): a la pantalla de entrar.
  // (dentro de este aviso no se puede llamar a supabase: se hace en el siguiente turno)
  sb.auth.onAuthStateChange(evento => {
    if (evento === 'SIGNED_OUT' && usuario && !saliendo) setTimeout(() => terminarSesion('Se cerró tu sesión. Vuelve a entrar.'), 0);
  });
  return sb;
}

// ---------- sesión vencida o cerrada ----------
let alSalir = () => {};
let saliendo = false;
/** La pantalla avisa cuando la sesión se cerró sola (recibe el motivo para mostrarlo al entrar). */
export function cuandoSalga(fn) { alSalir = fn; }
/** ¿El error es de sesión vencida? (401, JWT expirado o inválido) */
const esVencida = e => !!e && (e.status === 401 || e.context?.status === 401 || ['PGRST301', 'PGRST302', 'PGRST303'].includes(e.code) || /jwt/i.test(e.message || ''));
async function cerrarLocal() {
  if (canal) { try { await sb.removeChannel(canal); } catch (_) {} canal = null; }
  usuario = null; D = null; modo = 'demo';
  marcaRecuperar(false);
}
async function terminarSesion(motivo) {
  if (saliendo || !usuario) return;
  saliendo = true;
  try { await cerrarLocal(); await sb.auth.signOut({ scope: 'local' }); } catch (_) { /* ya estaba cerrada */ }
  saliendo = false;
  alSalir(motivo);
}
/** Si el error es de sesión vencida, intenta renovarla; si no se puede, sale. Devuelve true si salió. */
async function revisarSesion(e) {
  if (!esVencida(e) || !sb || !usuario) return false;
  const { error } = await sb.auth.refreshSession().catch(err => ({ error: err }));
  if (!error) return false;
  await terminarSesion('Tu sesión venció. Vuelve a entrar.');
  return true;
}

/**
 * Arranque: decide en qué estado está la persona.
 * - 'demo': entró a la demostración.  - 'real': tiene sesión y negocio (D ya cargado).
 * - 'sin-negocio': tiene sesión pero todavía no creó su negocio.  - 'fuera': hay que entrar.
 */
/** Si el enlace del correo falló (ya usado o vencido), el motivo para mostrarlo en la pantalla de entrar. */
export let errorDelEnlace = '';

export async function iniciar() {
  // «Mira nuestro sistema» desde la página de Enlaza: /app/#demo abre la demostración directo.
  if (INCRUSTADA) { ponerMarcaDemo(true); cargarDemo(); if (!location.hash.startsWith('#/')) history.replaceState(null, '', location.pathname + location.search + '#/inicio'); return 'demo'; }
  if (location.hash === '#demo') { ponerMarcaDemo(true); history.replaceState(null, '', location.pathname + '#/inicio'); }
  const datosUrl = new URLSearchParams(location.hash.slice(1) + '&' + location.search.slice(1));
  const veniaDeGoogle = sessionStorage.getItem(MARCA_GOOGLE) === '1';
  sessionStorage.removeItem(MARCA_GOOGLE);
  if (datosUrl.get('error_code') || datosUrl.get('error')) {
    errorDelEnlace = veniaDeGoogle
      ? 'No se pudo entrar con Google. Inténtalo otra vez o entra con tu correo.'
      : datosUrl.get('error_code') === 'otp_expired'
      ? 'Ese enlace ya se usó o venció (cada enlace sirve una sola vez). Pide uno nuevo aquí abajo.'
      : 'No se pudo entrar con ese enlace. Pide uno nuevo aquí abajo.';
    history.replaceState(null, '', location.pathname);
  }
  // Si vuelve del enlace del correo, manda el modo real (aunque antes haya visto la demostración).
  const vieneDelCorreo = location.hash.includes('access_token=') || location.search.includes('code=');
  // ¿Es el enlace de «olvidé mi contraseña»? (se lee antes de que supabase-js borre la dirección)
  const esRecuperar = /type=recovery/.test(location.hash + location.search);
  // Igual si viene a pagar desde la web (/app/?pagar=<plan>).
  if (vieneDelCorreo || ['pagar', 'invitacion'].some(p => new URLSearchParams(location.search).has(p))) ponerMarcaDemo(false);
  // Solo la marca nueva ('1') cuenta: la versión anterior guardaba otra cosa con la misma clave.
  if (marcaDemo()) { cargarDemo(); return 'demo'; }
  ponerMarcaDemo(false);
  if (!hayConexion()) return 'fuera';
  // Si no se pudo bajar la librería de Supabase (sin red, bloqueador), no se puede entrar: se dice claro.
  let s;
  try { s = await cliente(); } catch (e) { console.error('[portal] no se pudo cargar Supabase', e); return 'sin-cdn'; }
  const { data: { session } } = await s.auth.getSession();
  // Quitar los restos del enlace de la dirección después de entrar.
  if (vieneDelCorreo) history.replaceState(null, '', location.pathname);
  if (!session) { marcaRecuperar(false); return 'fuera'; }
  usuario = session.user;
  if (esRecuperar) marcaRecuperar(true);
  if (esRecuperar || enRecuperacion()) return 'recuperar';
  const r = await cargarReal();
  if (r === 'error') return 'error';
  if (r) return 'real';
  // Si al crear la cuenta dejó el nombre del negocio (y tuvo que confirmar el correo), se crea solo.
  const meta = usuario.user_metadata || {};
  if (meta.negocio && !(await miInvitacion())) return (await crearNegocio(meta.negocio, meta.dueno || '')) ? 'sin-negocio' : 'real';
  return 'sin-negocio';
}
/** Reintentar la carga (cuando la red falló al entrar). */
export async function reintentar() { const r = await cargarReal(); return r === 'error' ? 'error' : r ? 'real' : 'sin-negocio'; }

/** «Olvidé mi contraseña»: manda el correo con el código para poner una nueva. */
export async function olvideClave(correo) {
  const s = await cliente();
  const { error } = await s.auth.resetPasswordForEmail(correo);
  if (error) return error.status === 429 ? MUCHOS_CORREOS : 'No se pudo enviar el correo. Revisa la dirección.';
  return null;
}

/** Poner la contraseña nueva (después del enlace del correo). Devuelve el estado para seguir. */
export async function ponerClaveNueva(clave) {
  const { error } = await sb.auth.updateUser({ password: clave });
  if (error) return { error: /least|short|weak/i.test(error.message || '') ? 'La contraseña debe tener al menos 8 caracteres.' : 'No se pudo cambiar la contraseña. Pide otro enlace.' };
  marcaRecuperar(false);
  { const r = await cargarReal(); if (r === 'error') return { error: 'No se pudo cargar tu negocio. Revisa tu conexión e inténtalo otra vez.' }; return { estado: r ? 'real' : 'sin-negocio' }; }
}

/** Entrar: en la demostración, al instante; con correo, se envía un código (devuelve el error si hubo). */
export async function entrarDemo() { ponerMarcaDemo(true); cargarDemo(); }
const MUCHOS_CORREOS = 'Se enviaron muchos correos seguidos. Espera unos minutos y vuelve a intentarlo.';
export async function enviarCodigo(correo) {
  const s = await cliente();
  const { error } = await s.auth.signInWithOtp({ email: correo });
  return error ? (error.status === 429 ? MUCHOS_CORREOS : 'No se pudo enviar el código. Revisa el correo e inténtalo otra vez.') : null;
}

/**
 * Códigos de verificación por correo (en vez de enlaces). Supabase genera el código al azar, sirve una sola vez,
 * vence en 10 minutos y limita los intentos por dirección IP; cada código nuevo anula el anterior.
 * tipo: 'signup' (crear cuenta), 'email' (entrar sin contraseña) o 'recovery' (olvidé mi contraseña).
 */
export const LARGO_CODIGO = 8;
export async function verificarCodigo(correo, codigo, tipo) {
  const token = String(codigo ?? '').replace(/\D/g, '');
  if (token.length !== LARGO_CODIGO) return { error: `El código tiene ${LARGO_CODIGO} números.` };
  const s = await cliente();
  const { data, error } = await s.auth.verifyOtp({ email: correo, token, type: tipo });
  if (error || !data?.session) {
    if (error?.status === 429) return { error: 'Demasiados intentos. Espera unos minutos y pide un código nuevo.' };
    return { error: 'Ese código no es correcto o ya venció. Revísalo o pide uno nuevo.' };
  }
  ponerMarcaDemo(false);
  usuario = data.session.user;
  // con el código de «olvidé mi contraseña» se entra solo para poner la nueva (si recarga, sigue ahí)
  if (tipo === 'recovery') { marcaRecuperar(true); return { estado: 'recuperar' }; }
  marcaRecuperar(false);
  const r = await cargarReal();
  if (r === 'error') return { error: 'No se pudo cargar tu negocio. Revisa tu conexión e inténtalo otra vez.' };
  if (r) return { estado: 'real' };
  // al crear la cuenta dejó el nombre del negocio: se crea solo
  const meta = usuario.user_metadata || {};
  if (meta.negocio && !(await miInvitacion())) { const e = await crearNegocio(meta.negocio, meta.dueno || ''); return e ? { estado: 'sin-negocio' } : { estado: 'real' }; }
  return { estado: 'sin-negocio' };
}
/** Mandar otro código (el anterior deja de servir). */
export async function reenviarCodigo(correo, tipo) {
  const s = await cliente();
  if (tipo === 'recovery') return olvideClave(correo);
  if (tipo === 'email') return enviarCodigo(correo);
  const { error } = await s.auth.resend({ type: 'signup', email: correo });
  return error ? (error.status === 429 ? MUCHOS_CORREOS : 'No se pudo reenviar el código.') : null;
}
/**
 * Entrar o crear cuenta con Google. El botón solo se muestra si Google está activado en Supabase
 * (Authentication → Providers → Google): se pregunta a /auth/v1/settings, que es público.
 */
const MARCA_GOOGLE = 'enlaza_google';
let googleActivo = null;
export async function googleDisponible() {
  if (!hayConexion()) return false;
  if (googleActivo === null) googleActivo = (async () => {
    try {
      const r = await fetch(`${SUPABASE.url}/auth/v1/settings`, { headers: { apikey: SUPABASE.anonKey }, signal: AbortSignal.timeout(6000) });
      return r.ok && (await r.json())?.external?.google === true;
    } catch (_) { googleActivo = null; return false; }
  })();
  return googleActivo;
}
/** Se va a Google y vuelve aquí con la sesión (iniciar() la lee). Si es nueva, pide el nombre del negocio. */
export async function entrarConGoogle() {
  const s = await cliente();
  sessionStorage.setItem(MARCA_GOOGLE, '1');
  ponerMarcaDemo(false);
  const { error } = await s.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
  if (error) { sessionStorage.removeItem(MARCA_GOOGLE); return 'No se pudo abrir Google. Inténtalo otra vez o entra con tu correo.'; }
  return null;
}
/** Entrar con correo y contraseña (alternativa al enlace, para quien ya tiene contraseña). */
export async function entrarConClave(correo, clave) {
  const s = await cliente();
  const { data, error } = await s.auth.signInWithPassword({ email: correo, password: clave });
  if (error || !data.session) return { error: error?.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Correo o contraseña incorrectos.' };
  ponerMarcaDemo(false); marcaRecuperar(false);
  usuario = data.session.user;
  { const r = await cargarReal(); if (r === 'error') return { error: 'No se pudo cargar tu negocio. Revisa tu conexión e inténtalo otra vez.' }; return { estado: r ? 'real' : 'sin-negocio' }; }
}
/**
 * Crear cuenta con correo y contraseña y, de una vez, su negocio. Si Supabase pide confirmar el correo,
 * devuelve { confirmar: true }: se le manda un código y entra al escribirlo (verificarCodigo con 'signup').
 */
export async function crearCuenta({ correo, clave, negocio: nombre, dueno }) {
  const s = await cliente();
  const { data, error } = await s.auth.signUp({ email: correo, password: clave, options: { data: { negocio: nombre, dueno } } });
  if (error) {
    const m = String(error.message || '');
    if (/already registered|already exists/i.test(m)) return { error: 'Ya hay una cuenta con ese correo. Entra con tu contraseña.' };
    if (/password/i.test(m)) return { error: 'La contraseña debe tener al menos 8 caracteres.' };
    if (error.status === 429) return { error: 'Demasiados intentos seguidos. Espera unos minutos.' };
    return { error: 'No se pudo crear la cuenta. Revisa el correo e inténtalo otra vez.' };
  }
  // Con «confirmar correo» encendido, Supabase no da sesión hasta escribir el código (y no avisa si el correo ya existía).
  if (!data.session) return { confirmar: true };
  ponerMarcaDemo(false);
  usuario = data.session.user;
  const e = await crearNegocio(nombre, dueno);
  return e ? { error: e } : { estado: 'real' };
}
export async function salir() {
  ponerMarcaDemo(false);
  SUS = null; ADMIN = null; YP = null; TP = null;   // el plan, la administración y el Yappy son de esta cuenta
  saliendo = true;
  try {
    await cerrarLocal();
    if (sb) await sb.auth.signOut();
  } catch (e) { console.error('[portal] al salir', e); } finally { saliendo = false; }
  usuario = null; D = null; modo = 'demo';
}

/** La primera vez: crear su negocio (y quedar como dueño). */
export async function crearNegocio(nombre, dueno) {
  nombre = String(nombre ?? '').trim(); dueno = String(dueno ?? '').trim();
  if (!nombre) return 'Escribe el nombre de tu negocio.';
  const { error } = await sb.rpc('crear_negocio', { p_nombre: nombre, p_dueno: dueno });
  if (error) return error.message || 'No se pudo crear el negocio.';
  return (await cargarReal()) === true ? null : 'No se pudo cargar el negocio.';
}

const num = v => Number(v ?? 0);

// Supabase entrega como mucho 1000 filas por consulta: se piden por páginas con .range() hasta traer todo.
const PAGINA = 1000;
async function traerTodo(consulta, tope = Infinity) {
  const filas = [];
  while (filas.length < tope) {
    const { data, error } = await consulta(filas.length, Math.min(filas.length + PAGINA, tope) - 1);
    if (error) return { error };
    filas.push(...data);
    if (data.length < PAGINA) break;
  }
  return { data: filas };
}
// Columnas nuevas que la base de producción quizá todavía no tiene: si la base dice «no existe esa columna»
// (PGRST204 o 42703), se repite sin ellas y el portal sigue funcionando como antes.
const faltaColumna = e => !!e && ['PGRST204', '42703'].includes(e.code);
async function sinColumnasNuevas(hacer, datos, nuevas) {
  const r = await hacer(datos);
  if (!faltaColumna(r.error) || !nuevas.some(k => k in datos)) return r;
  const menos = { ...datos }; nuevas.forEach(k => delete menos[k]);
  return hacer(menos);
}
/** Lectura con columnas nuevas opcionales: si la base no las tiene, se lee sin ellas. Con varios grupos (de la
 *  migración más vieja a la más nueva), se van quitando desde el más nuevo: una base sin la 005 sigue leyendo los de la 004. */
async function leerConOpcionales(leer, columnas, ...nuevas) {
  for (let k = nuevas.length; k > 0; k--) {
    const r = await leer([columnas, ...nuevas.slice(0, k)].join(', '));
    if (!faltaColumna(r.error)) return Object.assign(r, { usadas: nuevas.slice(0, k) });
  }
  return leer(columnas);
}
const COL_MSJ = 'conversacion_id, direccion, origen, tipo, texto, estado, fecha';
const COL_MSJ_NUEVAS = 'comprobante_ruta';   // migración 005
const COL_MSJ_CANALES = 'botones';           // migración 007
const COL_MSJ_ENVIO = 'client_key, fallo';   // migración 012
const COL_MSJ_AUTOR = 'autor';               // migración 015
const COL_MSJ_ARCHIVO = 'archivo, archivo_mime, archivo_nombre';   // migración 016
const aMensaje = m => ({ dir: m.direccion, origen: m.origen, tipo: m.tipo, estado: m.estado, texto: m.texto ?? '', fecha: m.fecha, ...(m.comprobante_ruta ? { comprobante: m.comprobante_ruta } : {}),
  // las opciones o botones con que salió (chat de la página, Telegram): se muestran como en WhatsApp
  ...(Array.isArray(m.botones) && m.botones.length ? { botones: m.botones.map(b => b?.title ?? String(b)) } : {}),
  ...(m.client_key ? { client_key: m.client_key } : {}), ...(m.fallo ? { fallo: m.fallo } : {}), ...(m.autor ? { autor: m.autor } : {}),
  ...(m.archivo ? { archivo: { ruta: m.archivo, mime: m.archivo_mime ?? '', nombre: m.archivo_nombre ?? 'archivo' } } : {}) });
// Mensajes que se traen al cargar: los más recientes del negocio. Los chats más viejos se completan al abrirlos.
const TOPE_MENSAJES = 3000;

/** Carga el negocio. Devuelve true, false (no tiene negocio) o 'error' (falló la red: no es lo mismo que no tener negocio). */
async function cargarReal() {
  const { data: m, error: errM } = await sb.from('miembros').select('negocio_id, rol').eq('user_id', usuario.id).limit(1).maybeSingle();
  if (errM) { console.error('[portal] no se pudo cargar', errM); revisarSesion(errM); return 'error'; }
  if (!m) return false;
  const n = m.negocio_id;
  const [neg, con, cot, cob, act, conv, msj, aut, wa, bot, pagos, cans, equ, res, env] = await Promise.all([
    leerConOpcionales(cols => sb.from('negocios').select(cols).eq('id', n).single(),
      'id, nombre, dueno, correo, telefono, clave_formulario, ultima_cotizacion, ultimo_cobro', 'plan, prueba_hasta', 'pagado_hasta', 'reparto'),   // reparto: 018
    leerConOpcionales(cols => traerTodo((a, b) => sb.from('contactos').select(cols).eq('negocio_id', n).order('creado').order('id').range(a, b)),
      'id, nombre, telefono, origen, nota, creado', 'baja', 'correo, etiquetas, persona'),   // baja: 013 · lo demás: 017
    leerConOpcionales(cols => traerTodo((a, b) => sb.from('cotizaciones').select(cols).eq('negocio_id', n).order('creada').order('id').range(a, b)),
      'id, numero, contacto_id, servicio, monto, etapa, creada, ultimo_contacto, ganada_el', 'perdida_el', 'lineas'),   // lineas: 022
    leerConOpcionales(cols => traerTodo((a, b) => sb.from('cobros').select(cols).eq('negocio_id', n).neq('estado', 'anulado').order('numero').order('id').range(a, b)),
      'id, numero, contacto_id, concepto, monto, vence, estado, pagado_el, creado', 'cotizacion_id', 'comprobante_ruta, comprobante_recibido', 'lineas', 'recordado_el', 'abonos'),   // recordado_el: 024 · abonos: 027
    sb.from('actividad').select('id, tipo, titulo, detalle, fecha').eq('negocio_id', n).order('fecha', { ascending: false }).limit(100),
    leerConOpcionales(cols => traerTodo((a, b) => sb.from('conversaciones').select(cols).eq('negocio_id', n).order('id').range(a, b)),
      'id, contacto_id, ultimo_mensaje, ultimo_entrante, no_leidos, bot_pausado_hasta', 'espera_comprobante, espera_desde', 'canal, canal_id', 'pide_atencion', 'estado, asignado_a'),
    // los mensajes MÁS NUEVOS (se piden al revés y se dan vuelta)
    leerConOpcionales(cols => traerTodo((a, b) => sb.from('mensajes').select(cols).eq('negocio_id', n).order('fecha', { ascending: false }).order('id').range(a, b), TOPE_MENSAJES),
      COL_MSJ, COL_MSJ_NUEVAS, COL_MSJ_CANALES, COL_MSJ_ENVIO, COL_MSJ_AUTOR, COL_MSJ_ARCHIVO),
    sb.from('automatizaciones').select('clave, activa, canal').eq('negocio_id', n),
    sb.rpc('whatsapp_estado'),
    // bot y formas de pago: si la base todavía no tiene esas tablas, el portal sigue funcionando sin ellos
    leerConOpcionales(cols => sb.from('bots').select(cols).eq('negocio_id', n).maybeSingle(),
      'activo, saludo, opciones, pagos_en_menu, humano_en_menu', 'modo, info_ia', 'conocimiento', 'flujo'),
    sb.from('metodos_pago').select('id, tipo, titulo, detalle, orden').eq('negocio_id', n).order('orden'),
    // chat de la página y Telegram (migración 007): sin ella, el portal sigue solo con WhatsApp
    sb.rpc('canales_estado'),
    // quiénes atienden (migración 015): sin ella, el portal sigue como para una sola persona
    sb.rpc('equipo'),
    sb.from('respuestas_rapidas').select('id, titulo, texto').eq('negocio_id', n).order('creada'),
    // lo que mandaron las automatizaciones en los últimos 30 días (solo lectura; si falla, la tarjeta dice «Ninguno»)
    sb.from('envios').select('clave, dia, resultado').eq('negocio_id', n).gte('dia', new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)).order('dia', { ascending: false }).limit(1000),
  ]);
  const error = [neg, con, cot, cob, act, conv, msj, aut].find(r => r.error);
  if (error) { console.error('[portal] no se pudo cargar', error.error); revisarSesion(error.error); return 'error'; }
  msj.data.reverse();
  // mensajes agrupados por chat; los chats que se completaron al abrirlos conservan lo que ya se trajo
  const porConv = new Map();
  for (const x of msj.data) { if (!porConv.has(x.conversacion_id)) porConv.set(x.conversacion_id, []); porConv.get(x.conversacion_id).push(aMensaje(x)); }
  const completos = new Map((D?.conversaciones ?? []).filter(c => c.cargada).map(c => [c.id, c.mensajes]));
  const conexion = (wa.data ?? []).find(x => x.estado === 'activa');
  D = {
    rol: m.rol ?? 'dueno', yo: usuario.id, equipo: equ.error ? null : (equ.data ?? []), respuestas: res.error ? null : (res.data ?? []), envios: env.data ?? [],
    negocio: { ...neg.data, correo: neg.data.correo ?? '', telefono: neg.data.telefono ?? '', dueno: neg.data.dueno ?? '',
      whatsapp_conectado: !!conexion, whatsapp_numero: conexion?.numero_visible ?? '', whatsapp_coexistencia: !!conexion?.coexistencia,
      plan: neg.data.plan ?? null, prueba_hasta: neg.data.prueba_hasta ?? null, pagado_hasta: neg.data.pagado_hasta ?? null },
    contactos: con.data.map(x => ({ ...x, telefono: x.telefono ?? '', nota: x.nota ?? '', origen: x.origen ?? 'WhatsApp' })),
    cotizaciones: cot.data.map(q => ({ ...q, monto: num(q.monto), ganada_el: q.ganada_el ?? (q.etapa === 'ganado' ? q.ultimo_contacto : null), perdida_el: q.perdida_el ?? null })),
    cobros: cob.data.map(cb => ({ ...cb, monto: num(cb.monto), cotizacion_id: cb.cotizacion_id ?? null, comprobante_ruta: cb.comprobante_ruta ?? null, comprobante_recibido: cb.comprobante_recibido ?? null, abonos: abonosDe(cb) })),
    // sin la migración 027 no se pueden guardar abonos ni la forma de pago: «Pagado» queda como antes
    conAbonos: !!cob.usadas?.includes('abonos'),
    actividad: act.data.map(a => ({ ...a, detalle: a.detalle ?? '' })),
    // todos los chats, aunque sus mensajes no hayan entrado en la carga (se traen al abrirlos)
    conversaciones: conv.data.map(c => {
      const nuevos = porConv.get(c.id) ?? [], antes = completos.get(c.id);
      if (!antes) return { ...c, canal: c.canal ?? 'whatsapp', no_leidos: c.no_leidos ?? 0, mensajes: nuevos };
      const desde = nuevos[0]?.fecha ?? '￿';
      return { ...c, canal: c.canal ?? 'whatsapp', no_leidos: c.no_leidos ?? 0, cargada: true, mensajes: [...antes.filter(x => !x.local && x.fecha < desde), ...nuevos] };
    }),
    bot: bot.data ? { ...botInicial(), ...bot.data, opciones: Array.isArray(bot.data.opciones) ? bot.data.opciones : [] } : botInicial(),
    pagos: pagos.error ? [] : pagos.data,
    canales: cans.error ? [] : (cans.data ?? []),
    automatizaciones: ORDEN_AUTOS.map(clave => {
      const a = aut.data.find(x => x.clave === clave);
      return { id: clave, ...AUTOS[clave], activa: a ? a.activa : false, canal: a?.canal ?? (clave === 'resumen' ? 'correo' : 'whatsapp') };
    }),
  };
  D.conversaciones.forEach(ponerPendientes);
  modo = 'real';
  // (la regla de «15 días sin respuesta → Perdido» la aplica el servidor cada hora; aquí solo en la demostración)
  escucharCambios();
  return true;
}

// ---------- tiempo real: cuando entra un mensaje (o algo nuevo en la actividad) se recarga solo ----------
// La conexión en vivo se puede caer (pestaña en segundo plano, la computadora se duerme, se va el internet). Por eso:
//   • si el canal se cae, se vuelve a conectar solo;
//   • al volver a la pestaña o al volver el internet, se revisa si llegó algo mientras tanto;
//   • y cada 30 s (con la pestaña a la vista) se pregunta, con una consulta mínima, cuál es el último mensaje: si hay
//     uno nuevo que el canal no avisó, se recarga. Así nunca hace falta recargar la página para ver lo que llegó.
let canal = null, alCambiar = () => {}, recarga = 0, reintento = 0, vigia = 0, ultimoVisto = '', escuchando = false;
export function cuandoCambie(fn) { alCambiar = fn; }
const recargar = () => {
  clearTimeout(recarga);
  recarga = setTimeout(async () => { if (modo === 'real' && (await cargarReal()) === true) alCambiar(); }, 400);
};
/** El último mensaje del negocio (fecha e id): si cambió desde la última vez, recarga. */
async function revisarNuevos() {
  if (modo !== 'real' || !sb || document.visibilityState !== 'visible') return;
  const { data, error } = await sb.from('mensajes').select('id, fecha').eq('negocio_id', nid()).order('fecha', { ascending: false }).limit(1).maybeSingle();
  if (error || !data) return;
  const marca = `${data.fecha}|${data.id}`;
  if (ultimoVisto && marca !== ultimoVisto) recargar();
  ultimoVisto = marca;
}
function conectarCanal() {
  if (modo !== 'real') return;
  if (canal) { sb.removeChannel(canal); canal = null; }
  const filtro = { schema: 'public', filter: `negocio_id=eq.${nid()}` };
  const este = sb.channel('negocio-' + nid() + '-' + Date.now());
  canal = este;
  este
    .on('postgres_changes', { event: '*', table: 'mensajes', ...filtro }, () => { recargar(); revisarNuevos(); })
    .on('postgres_changes', { event: 'INSERT', table: 'actividad', ...filtro }, recargar)
    .on('postgres_changes', { event: 'UPDATE', table: 'conversaciones', ...filtro }, recargar)   // otro del equipo asignó o resolvió
    .subscribe(estado => {
      if (canal !== este) return;   // un canal viejo que se cerró a propósito al cambiarlo por uno nuevo
      if (estado === 'SUBSCRIBED') return;
      // se cayó: otra vez en unos segundos (cada vez un poco más, hasta 30 s) y, al volver, se revisa lo que llegó
      if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(estado) && modo === 'real') {
        clearTimeout(reintento);
        reintento = setTimeout(() => { conectarCanal(); revisarNuevos(); }, Math.min(30000, 2000 + Math.random() * 3000));
      }
    });
}
function escucharCambios() {
  if (canal || modo !== 'real') return;
  conectarCanal();
  revisarNuevos();
  clearInterval(vigia);
  vigia = setInterval(revisarNuevos, 30000);
  if (escuchando) return;   // los avisos de la pestaña se ponen una sola vez
  escuchando = true;
  // al volver a la pestaña o al volver el internet: lo que llegó mientras tanto, y el canal de nuevo si se cayó
  const alVolver = () => { if (document.visibilityState === 'visible' && modo === 'real') { revisarNuevos(); if (!canal || ['closed', 'errored'].includes(canal.state)) conectarCanal(); } };
  document.addEventListener('visibilitychange', alVolver);
  addEventListener('online', alVolver);
  addEventListener('focus', alVolver);
}

/** Un chat cuyos mensajes no entraron en la carga: trae sus últimos 200 al abrirlo. Devuelve true si trajo algo. */
export async function cargarMensajes(cid) {
  const conv = modo === 'real' && D?.conversaciones.find(c => c.id === cid);
  if (!conv || conv.cargada) return false;
  conv.cargada = true;   // una sola vez (si falla, no se reintenta en bucle)
  const { data, error } = await leerConOpcionales(cols => sb.from('mensajes').select(cols).eq('conversacion_id', cid).order('fecha', { ascending: false }).limit(200), COL_MSJ, COL_MSJ_NUEVAS, COL_MSJ_CANALES, COL_MSJ_ENVIO, COL_MSJ_AUTOR, COL_MSJ_ARCHIVO);
  if (error) { console.error('[portal] no se pudieron cargar los mensajes', error); conv.error_mensajes = true; revisarSesion(error); return true; }
  const actual = D?.conversaciones.find(c => c.id === cid); if (!actual) return false;
  actual.cargada = true;
  actual.mensajes = data.reverse().map(aMensaje);
  ponerPendientes(actual);
  return true;
}

// ---------- WhatsApp (funciones del servidor: el token de Meta nunca llega al navegador) ----------
async function llamar(funcion, cuerpo) {
  const { data, error } = await sb.functions.invoke(funcion, { body: cuerpo });
  if (!error) return data ?? {};
  if (error.context?.status === 401 && await revisarSesion(error)) return { error: 'Tu sesión venció. Vuelve a entrar.' };
  try { return await error.context.json(); } catch (_) { return { error: 'No se pudo hablar con el servidor. Revisa tu conexión.' }; }
}

/**
 * Prueba gratis de 2 días, 48 horas (migración 006). Estados:
 *  - 'sin-limite': plan pagado, negocio de antes o demostración.  - 'por-empezar': en prueba, todavía sin WhatsApp.
 *  - 'activa': quedan `dias` (y `horas`).  - 'terminada': la prueba terminó sin plan (el servidor no envía nada).
 */
export function prueba() {
  const N = D?.negocio;
  if (modo !== 'real' || !N || N.plan !== 'prueba') return { estado: 'sin-limite' };
  if (!N.prueba_hasta) return { estado: 'por-empezar', dias: DIAS_PRUEBA };
  const falta = new Date(N.prueba_hasta) - Date.now();
  if (falta <= 0) return { estado: 'terminada' };
  return { estado: 'activa', dias: Math.ceil(falta / DIA), horas: Math.ceil(falta / 36e5), hasta: N.prueba_hasta };
}
export const DIAS_PRUEBA = 2; // empieza con el primer canal conectado
/** ¿Puede usar el bot con IA? (todos los planes; cambia el tope del mes) */
export const permiteIA = () => topeIA() > 0;
/** El plan Básico trae solo el bot con menú y la bandeja: lo demás no se muestra. */
export const soloMenu = () => D?.negocio?.plan === 'basico';
/** Retocar o traducir un texto ('mejorar', 'formal', 'cercano', 'corto', 'ingles', 'espanol'). Devuelve { texto } o { error }. */
export async function redactarTexto(como, texto) {
  if (modo !== 'demo') return llamar('asistente', { accion: 'redactar', como, texto });
  await new Promise(r => setTimeout(r, 400));
  const limpio = texto.trim().replace(/\s+/g, ' ');
  const frase = limpio.charAt(0).toUpperCase() + limpio.slice(1) + (/[.!?…]$/.test(limpio) ? '' : '.');
  return { texto: { mejorar: frase, formal: `Buen día. ${frase} Quedamos atentos.`, cercano: `¡Hola! ${frase} 😊`, corto: limpio.split(/(?<=[.!?])\s/)[0],
    ingles: '(Demostración) Here the AI shows your message in English.', espanol: `(Demostración) Aquí la IA muestra en español: «${limpio}»` }[como] };
}
/** Ayudante de la bandeja: 'sugerir' un borrador o 'resumir' el chat. No manda nada. Devuelve { texto } o { error }. */
export async function ayudaIA(conversacion_id, accion) {
  if (modo !== 'demo') return llamar('asistente', { conversacion_id, accion });
  // en la demostración no se llama a la IA: un ejemplo de cómo se ve
  const conv = D.conversaciones.find(c => c.id === conversacion_id);
  const nombre = contacto(conv?.contacto_id).nombre.split(' ')[0];
  const ultimo = conv?.mensajes.findLast(m => m.dir === 'in')?.texto ?? '';
  await new Promise(r => setTimeout(r, 500));
  return accion === 'resumir'
    ? { texto: `• ${nombre} pregunta: «${ultimo.split('\n')[0].slice(0, 90)}»\n• En tu cuenta, la IA resume aquí los datos que ya dio el cliente.\n• Siguiente paso: contestarle.\n(Ejemplo de la demostración.)` }
    : { texto: `¡Hola, ${nombre}! Gracias por escribirnos. Te confirmo el precio [precio] y la disponibilidad [fecha]. ¿Te lo dejo agendado?` };
}
/** El correo del negocio: en la prueba y en el plan Acompañado (y en los negocios de antes). Igual que en el servidor. */
export const permiteCorreo = () => { const p = D?.negocio?.plan; return !p || ['prueba', 'acompanado', 'activo'].includes(p); };

/**
 * Probar el bot con IA desde el celular de prueba, con lo que el dueño está escribiendo (aunque no lo guardó).
 * historial: [{ rol: 'cliente' | 'negocio', texto }]. En la demostración contesta con lo que encuentre en el texto.
 */
/**
 * «Sube tu catálogo»: la IA del servidor lee el archivo (ya leído en el navegador por archivo-bot.js) y devuelve
 * { resumen, productos, sucursales, delivery, pagos, preguntas, memoria, cortado } o { error, codigo }. seccion: leer
 * solo esa parte. ya: frases que el bot ya sabe, para avisar contradicciones. En la demostración no hay servidor: { demo: true }.
 */
export async function leerArchivoIA({ nombre, texto, pdf, imagen, media_type }, { seccion = '', ya = [], pregunta = '' } = {}) {
  if (modo !== 'real') return { demo: true };
  const material = pdf ? { nombre, pdf } : imagen ? { nombre, imagen, media_type } : { nombre, texto };
  return llamar('bot-leer', { ...material, seccion, ya, pregunta });
}
export async function probarIA(historial, { info_ia, saludo, conocimiento, flujo }) {
  if (modo !== 'real') return cotizacionDemo(historial, conocimiento)
    ?? demoIA(historial[historial.length - 1]?.texto ?? '', textoConocimiento(conocimiento, info_ia));
  const r = await llamar('bot-probar', { historial, info_ia, saludo, flujo, conocimiento: normalizarConocimiento(conocimiento) });
  return r.error ? { error: r.error } : { texto: r.texto ?? '', persona: !!r.persona, opciones: r.opciones ?? [], pedirUbicacion: !!r.pedirUbicacion, nota: r.nota ?? '' };
}
/** La demostración también marca cuándo el chat pasa a una persona, como la IA de verdad. */
function demoIA(pregunta, info) {
  const texto = respuestaDemoIA(pregunta, info);
  return { texto, persona: /te escribe una persona|consultarlo con el equipo/.test(texto) };
}
/** El precio si es un número fijo («$25», «B/. 8»); null con «desde $40» o vacío. Como numero() del servidor. */
export const precioFijo = v => { const t = String(v ?? '').replace(/B\/\.?|\$|\s|,(?=\d{3})/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
// Demostración (sin IA): si pide productos de la lista, muestra cómo le llegaría la cotización.
function cotizacionDemo(historial, conocimiento) {
  const K = normalizarConocimiento(conocimiento), c = K.cotizar;
  if (!c.activo) return null;
  const [antes, ultimo] = historial.length > 1 ? historial.slice(-2) : [null, historial[0]];
  const base = { persona: false, opciones: [] };
  if (ultimo?.texto === 'Aceptar' && antes?.texto?.includes('Cotización de prueba')) {
    return { ...base, texto: c.cobrar ? '¡Listo, aprobada! Aquí tienes el cobro.' : '¡Listo, aprobada! Te escribimos para coordinar.',
      nota: c.cobrar ? 'Aquí le llega el cobro con «Formas de pago», «Ya pagué» y «Tengo una duda».' : '' };
  }
  const sin = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const dicho = sin(ultimo?.texto ?? '');
  if (!/quiero|cotiz|necesito|dame|me das|pedido|llevo/.test(dicho)) return null;
  const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 };
  const lineas = [];
  for (const p of K.productos) {
    const precio = precioFijo(p.precio);
    const palabras = sin(p.nombre).split(/\s+/).filter(w => w.length > 3).map(w => w.replace(/s$/, ''));
    if (precio === null || !palabras.length || !palabras.every(w => dicho.includes(w))) continue;
    const antesDe = dicho.slice(0, dicho.indexOf(palabras[0])).trim().split(/\s+/).pop();
    lineas.push({ nombre: p.nombre.trim(), cantidad: Number(antesDe) || NUM[antesDe] || 1, precio });
  }
  if (!lineas.length) return null;
  const total = lineas.reduce((s, l) => s + l.cantidad * l.precio, 0);
  const desglose = `${lineas.map(l => `- ${l.cantidad > 1 ? `${l.cantidad} × ` : ''}${l.nombre}: ${dineroExacto(l.cantidad * l.precio)}`).join('\n')}\n*Total: ${dineroExacto(total)}*`;
  if (c.envio === 'sola' && !(c.tope && total > c.tope)) return { ...base, texto: `¡Claro!\n\n*Cotización de prueba*\n${desglose}`, opciones: ['Aceptar', 'Rechazar', 'Tengo una duda'] };
  return { ...base, texto: '¡Listo! Estamos preparando tu cotización y te la mandamos por aquí.', nota: `Te quedaría en «Hoy toca» para revisar, por ${dineroExacto(total)}.` };
}
// Demostración (sin servidor): busca en la información del negocio la línea que más se parece a la pregunta.
function respuestaDemoIA(pregunta, info) {
  const sin = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // sinónimos de lo que más se pregunta (precio, horario, pagos, ubicación)
  const GRUPOS = [['cuanto', 'cuesta', 'precio', 'precios', 'vale', 'cobran', '$'], ['hora', 'horario', 'abren', 'cierran', 'abierto'], ['yappy', 'pago', 'pagos', 'pagar', 'transferencia', 'tarjeta', 'aceptan'], ['donde', 'ubicacion', 'direccion', 'quedan', 'ubicados']];
  let palabras = sin(pregunta).split(/[^a-z0-9]+/).filter(w => w.length > 3);
  for (const g of GRUPOS) if (palabras.some(w => g.includes(w))) palabras = [...palabras, ...g];
  if (/persona|alguien|humano|asesor/.test(sin(pregunta))) return 'Claro, ya le aviso al equipo. En un momento te escribe una persona.';
  // (sin las líneas de título de la guía, como «Horario:» solo)
  const lineas = String(info || '').split(/\n+/).map(l => l.trim()).filter(l => l && !/:$/.test(l));
  let mejor = '', puntos = 0;
  for (const l of lineas) { const p = palabras.filter(w => sin(l).includes(w)).length; if (p > puntos) { mejor = l; puntos = p; } }
  return mejor ? `¡Hola! ${mejor.replace(/^[-•*]\s*/, '')}` : 'Déjame consultarlo con el equipo y te escribimos en un momento.';
}

/** Después de la ventana de Meta: el servidor guarda la conexión, suscribe el webhook y crea las plantillas. */
export async function conectarWhatsApp({ code, waba_id, phone_number_id, coexistencia, redirect_uri }) {
  // Con el SDK de JavaScript el servidor cambia el code sin redirect_uri (redirect_uri queda vacío).
  const r = await llamar('whatsapp-conectar', { negocio_id: nid(), code, waba_id, phone_number_id, coexistencia, redirect_uri });
  if (!r.ok) {
    const meta = r.detalle?.error?.message || r.detalle?.message || '';
    return { error: `No se pudo conectar tu número: ${r.error || 'error del servidor'}${meta ? ` (Meta: ${meta})` : ''}` };
  }
  await cargarReal();
  return { numero: r.numero };
}

/** ¿Puede escribirle desde la app de su celular y que la respuesta llegue aquí? Solo si el número sigue en la app (coexistencia). */
export const desdeCelular = () => modo !== 'real' || !!D?.negocio?.whatsapp_coexistencia;

// ---------- mensajes aprobados que escribe el negocio (para cuando pasaron más de 24 h) ----------
export const rellenarMensaje = (cuerpo, contacto_id) => String(cuerpo)
  .replace(/\{nombre\}/g, contacto_id ? pila(contacto(contacto_id).nombre) : 'María').replace(/\{negocio\}/g, D.negocio.nombre);
const MENSAJES_EJEMPLO = [
  { nombre: 'propio_ejemplo', titulo: 'Ya tenemos tu respuesta', estado: 'aprobada', cuerpo: 'Hola {nombre}, te escribe {negocio}. Ya tenemos la respuesta a tu consulta: contéstanos y te la pasamos por aquí.' },
  { nombre: 'propio_cotizacion', titulo: 'Tu cotización sigue en pie', estado: 'aprobada', cuerpo: 'Hola {nombre}, te escribe {negocio}. Tu cotización sigue en pie: contéstanos y la coordinamos.' },
];
let propios = null;   // los de la cuenta real, guardados un momento: el chat se redibuja muy seguido
export async function mensajesPropios({ fresco = false } = {}) {
  if (modo !== 'real') return { mensajes: [...(D.mensajes_propios ??= [...MENSAJES_EJEMPLO])] };
  if (!fresco && propios?.negocio === nid() && Date.now() - propios.cuando < 60e3) return propios.r;
  const r = await llamar('whatsapp-enviar', { accion: 'mensajes', negocio_id: nid() });
  const res = r.ok ? { mensajes: r.mensajes } : { error: errorDeEnvio(r, 'No se pudieron cargar tus mensajes. Inténtalo otra vez.') };
  propios = { negocio: nid(), cuando: Date.now(), r: res };
  return res;
}
export async function crearMensajePropio({ titulo, texto, promocion }) {
  if (modo !== 'real') {   // demostración: queda aprobado al momento
    if (!titulo.trim() || texto.trim().length < 15) return { error: 'Ponle un nombre y escribe el mensaje completo.' };
    const mensaje = { nombre: `propio_${Date.now()}`, titulo: titulo.trim(), cuerpo: texto.trim(), estado: 'aprobada' };
    (D.mensajes_propios ??= [...MENSAJES_EJEMPLO]).push(mensaje); guardar();
    return { mensaje };
  }
  const r = await llamar('whatsapp-enviar', { accion: 'crear_mensaje', negocio_id: nid(), titulo, texto, promocion });
  propios = null;
  return r.ok ? { mensaje: r.mensaje } : { error: errorDeEnvio(r, 'No se pudo guardar el mensaje. Inténtalo otra vez.') };
}
export async function borrarMensajePropio(nombre) {
  if (modo !== 'real') { D.mensajes_propios = (D.mensajes_propios ?? []).filter(m => m.nombre !== nombre); guardar(); return { ok: true }; }
  const r = await llamar('whatsapp-enviar', { accion: 'borrar_mensaje', negocio_id: nid(), nombre });
  propios = null;
  return r.ok ? { ok: true } : { error: errorDeEnvio(r, 'No se pudo borrar. Inténtalo otra vez.') };
}
export async function enviarMensajePropio(conversacion_id, m) {
  const conv = D.conversaciones.find(c => c.id === conversacion_id);
  if (modo !== 'real') return simularAprobado(conv, rellenarMensaje(m.cuerpo, conv.contacto_id));
  const r = await llamar('whatsapp-enviar', { conversacion_id, propia: m.nombre });
  if (!r.ok) return { error: errorDeEnvio(r, 'No se pudo enviar el mensaje. Inténtalo otra vez.') };
  conv?.mensajes.push({ dir: 'out', origen: 'portal', estado: 'enviado', tipo: 'template', texto: r.texto, fecha: new Date().toISOString(), local: true });
  return { ok: true };
}

/** Demostración: queda en el chat como un mensaje aprobado. */
function simularAprobado(conv, texto) {
  simularEnvio(conv.contacto_id, 'texto', null, texto);
  conv.mensajes.at(-1).tipo = 'template'; guardar();
  return { ok: true, plantilla: true };
}

/** Ventana de 24 h de Meta: dentro de ella se responde con texto libre; fuera, solo con plantilla aprobada. */
export const dentroDe24h = conv => !!conv.ultimo_entrante && Date.now() - new Date(conv.ultimo_entrante) < 24 * 36e5;

/**
 * Cómo sale lo que se le manda a un cliente. Nunca se abre WhatsApp solo:
 *  - 'api': cuenta real con WhatsApp conectado → siempre por la plataforma (whatsapp-enviar decide si va con
 *    botones dentro de las 24 h o con el mensaje aprobado por Meta fuera de ellas);
 *  - 'demo': demostración → se simula aquí mismo (aparece en el chat del cliente);
 *  - 'sin-conectar': cuenta real sin WhatsApp → se pide conectarlo (y se ofrece enviarlo desde el celular).
 */
export const modoEnvio = (contacto_id) => {
  if (modo !== 'real') return 'demo';
  // un cliente que escribe por el chat de la página o por Telegram se responde por ahí (no hace falta WhatsApp)
  const conv = contacto_id && D.conversaciones.find(c => c.contacto_id === contacto_id);
  if (conv && canalDe(conv) !== 'whatsapp') return 'api';
  return D.negocio.whatsapp_conectado ? 'api' : 'sin-conectar';
};

/** El canal (que no sea WhatsApp) por donde escribe el cliente; por ahí le sale lo que se le mande. null si no tiene. */
export const canalDelCliente = contacto_id => {
  const conv = D.conversaciones.find(c => c.contacto_id === contacto_id && canalDe(c) !== 'whatsapp');
  return conv ? canalDe(conv) : null;
};

// Errores de Meta que el dueño puede resolver: se explican en vez de «inténtalo otra vez».
const ERRORES_META = {
  131030: 'Tu WhatsApp es el número de prueba de Meta y solo puede escribir a los números autorizados (hasta 5). Agrega este número en Meta o conecta tu número real.',
  131047: 'Pasaron más de 24 horas desde su último mensaje: WhatsApp solo deja escribirle con un mensaje aprobado. Toca «Enviar mensaje para retomar el chat».',
  132001: 'WhatsApp no encontró el mensaje aprobado en tu cuenta. Vuelve a conectar tu número en Ajustes para crearlo otra vez.',
  190: 'La conexión con WhatsApp venció. Vuelve a conectar tu número en Ajustes.',
};
// El error que se muestra: el de Meta explicado, el del servidor si está escrito para el dueño, o uno genérico.
const errorDeEnvio = (r, generico) => ERRORES_META[r.meta_code] || (r.error && !/^Error|Meta \d/.test(r.error) ? r.error : generico);
const FUERA_24H = 'Pasaron más de 24 h desde su último mensaje: WhatsApp solo deja escribirle con una plantilla. Toca «Enviar mensaje para retomar el chat».';

/* Lo que le llega al cliente: el mismo texto de las plantillas del servidor (supabase/functions/_compartido/plantillas.ts)
   y sus botones. Se usa en la demostración (para mostrar cómo le llega) y en la vista previa de «retomar». */
const BOTONES = { cotizacion: ['Aceptar', 'Rechazar', 'Tengo una duda'], cobro: ['Formas de pago', 'Ya pagué', 'Tengo una duda'] };
const pila = nombre => { const p = String(nombre ?? '').trim().split(/\s+/)[0] || ''; return /\p{L}/u.test(p) ? p : '👋'; };
export const dineroExacto = n => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fechaLarga = d => new Date(d + 'T12:00:00').toLocaleDateString('es-PA', { day: 'numeric', month: 'long', ...(d.slice(0, 4) !== String(new Date().getFullYear()) ? { year: 'numeric' } : {}) });
/** Texto y botones de lo que se le manda al cliente: 'cotizacion' | 'cobro' | 'seguimiento' (ref = su id) o 'retomar' (ref = id del cliente). */
export function mensajeParaCliente(tipo, ref) {
  const N = D.negocio;
  if (tipo === 'retomar') {
    return { texto: `Hola ${pila(contacto(ref).nombre)}, te escribe ${N.nombre} para darle seguimiento a tu consulta. Respóndenos este mensaje y te atendemos por aquí.`, botones: [] };
  }
  if (tipo === 'cobro') {
    const cb = D.cobros.find(x => x.id === ref); if (!cb) return null;
    return { texto: `Hola ${pila(contacto(cb.contacto_id).nombre)}, te saluda ${N.nombre}. Te compartimos el cobro ${numFactura(cb.numero)}: ${cb.concepto}, por ${dineroExacto(cb.monto)}${abonado(cb) ? ` (ya abonaste ${dineroExacto(abonado(cb))}; faltan ${dineroExacto(porPagar(cb))})` : ''}, que vence el ${fechaLarga(cb.vence)}. Abajo puedes ver las formas de pago.`, botones: BOTONES.cobro };
  }
  const q = D.cotizaciones.find(x => x.id === ref); if (!q) return null;
  const x = contacto(q.contacto_id);
  if (tipo === 'seguimiento') {
    return { texto: `Hola ${x.nombre.split(' ')[0]}, te escribo de ${N.nombre} para saber si pudiste revisar la cotización #${q.numero} (${q.servicio}). ¿Te ayudo con algo?`, botones: [] };
  }
  return { texto: `Hola ${pila(x.nombre)}, te saluda ${N.nombre}. Te compartimos la cotización #${q.numero}: ${q.servicio}, por un total de ${dineroExacto(q.monto)}. ¿Te parece bien?`, botones: BOTONES.cotizacion };
}

/** Lo enviado aparece enseguida en el chat del cliente (lo crea si todavía no estaba). Devuelve el chat. */
function anotarEnChat(conversacion_id, contacto_id, mensaje, antes = null) {
  let conv = (conversacion_id && D.conversaciones.find(c => c.id === conversacion_id)) || D.conversaciones.find(c => c.contacto_id === contacto_id);
  if (!conv) {
    // chat nuevo (el cliente nunca había escrito): misma forma que los demás; ya tiene todos sus mensajes
    conv = { id: conversacion_id || id(), contacto_id, no_leidos: 0, mensajes: [], ...(modo === 'real' ? { cargada: true, ultimo_entrante: null } : {}) };
    D.conversaciones.push(conv);
  }
  if (antes && yaLlego(conv.mensajes, antes, mensaje.texto)) return conv;
  conv.mensajes.push({ dir: 'out', origen: 'portal', estado: 'enviado', fecha: new Date().toISOString(), ...(modo === 'real' ? { local: true } : {}), ...mensaje });
  return conv;
}

const envios = unaALaVez();
/** ¿Esa cotización, cobro o seguimiento todavía va saliendo? */
export const enviando = (tipo, ref) => envios.en(`${tipo}:${ref}`);
/** Lo que ya había salido a ese cliente (para no anotar dos veces lo que la recarga en vivo traiga primero). */
const yaSalido = contacto_id => new Set(D.conversaciones.filter(c => c.contacto_id === contacto_id).flatMap(c => c.mensajes).filter(m => m.dir === 'out' && !m.local).map(m => m.fecha));

/**
 * Mandar al cliente por WhatsApp (función whatsapp-enviar) una cotización (botones «Aceptar / Rechazar / Tengo una
 * duda»), un cobro (botones «Formas de pago / Ya pagué / Tengo una duda») o un seguimiento de su cotización.
 * El servidor elige: dentro de las 24 h, mensaje con botones (o el texto del seguimiento); fuera, el mensaje
 * aprobado por Meta. La cotización pasa a «Cotizado» (lo guarda el servidor). Devuelve { ok, plantilla, conversacion_id } o { error }.
 */
export function enviarAlCliente(contacto_id, tipo, ref) {
  return envios(`${tipo}:${ref}`, () => mandarAlCliente(contacto_id, tipo, ref));
}
async function mandarAlCliente(contacto_id, tipo, ref) {
  await guardando.get(ref);   // si se acaba de crear, espera a que la base lo tenga
  const otro = D.conversaciones.find(c => c.contacto_id === contacto_id && canalDe(c) !== 'whatsapp');
  if (otro) return enviarPorCanal(otro, contacto_id, tipo, ref);
  const cuerpo = { contacto_id };
  if (tipo === 'cobro') cuerpo.cobro_id = ref;
  else if (tipo === 'cotizacion') cuerpo.cotizacion_id = ref;
  else Object.assign(cuerpo, { texto: mensajeParaCliente('seguimiento', ref).texto, retomar: true });
  const antes = yaSalido(contacto_id);
  const r = await llamar('whatsapp-enviar', cuerpo);
  if (!r.ok) return { error: errorDeEnvio(r, 'No se pudo enviar. Inténtalo otra vez.'), codigo: r.codigo };
  const conv = anotarEnChat(r.conversacion_id, contacto_id, { texto: r.texto ?? cuerpo.texto ?? '', tipo: r.plantilla ? 'template' : 'interactive', botones: BOTONES[tipo] }, antes);
  if (tipo === 'cobro') marcarRecordatorio(ref);
  else if (tipo === 'cotizacion') enviarCotizacion(ref, { soloLocal: true });
  else { marcarSeguimiento(ref); escribioCliente(contacto_id, { soloLocal: true }); }
  return { ok: true, plantilla: !!r.plantilla, conversacion_id: conv.id };
}

/** Lo mismo que enviarAlCliente, en un chat del chat de la página o de Telegram (función canal-enviar): sin la
 *  regla de las 24 h; la cotización y el cobro salen con los mismos botones. */
async function enviarPorCanal(conv, contacto_id, tipo, ref) {
  const cuerpo = { conversacion_id: conv.id };
  if (tipo === 'cobro') cuerpo.cobro_id = ref;
  else if (tipo === 'cotizacion') cuerpo.cotizacion_id = ref;
  else cuerpo.texto = mensajeParaCliente('seguimiento', ref).texto;
  const antes = yaSalido(contacto_id);
  const r = await llamar('canal-enviar', cuerpo);
  if (!r.ok) return { error: r.error || 'No se pudo enviar. Inténtalo otra vez.', codigo: r.codigo };
  anotarEnChat(conv.id, contacto_id, { texto: r.texto ?? cuerpo.texto ?? '', tipo: cuerpo.texto ? 'text' : 'interactive', ...(r.botones?.length ? { botones: r.botones.map(b => b.title) } : {}) }, antes);
  if (tipo === 'cobro') marcarRecordatorio(ref);
  else if (tipo === 'cotizacion') enviarCotizacion(ref, { soloLocal: true });
  else { marcarSeguimiento(ref); escribioCliente(contacto_id, { soloLocal: true }); }
  return { ok: true, plantilla: false, conversacion_id: conv.id };
}

/** Responder desde la bandeja (sale por el WhatsApp del negocio, o por el canal del chat). Con retomar: fuera de las 24 h manda el mensaje
 *  aprobado para retomar la conversación (texto puede ir vacío). */
export async function enviarMensaje(conversacion_id, texto, { retomar = false } = {}) {
  if (modo !== 'real') {
    const conv = D.conversaciones.find(c => c.id === conversacion_id);
    return simularAprobado(conv, retomar ? mensajeParaCliente('retomar', conv.contacto_id).texto : texto);
  }
  const porCanal = canalDe(D.conversaciones.find(c => c.id === conversacion_id)) !== 'whatsapp';
  const r = porCanal ? await llamar('canal-enviar', { conversacion_id, texto })
    : await llamar('whatsapp-enviar', { conversacion_id, ...(texto ? { texto } : {}), ...(retomar ? { retomar: true } : {}) });
  if (r.requiere_plantilla) return { error: FUERA_24H, fuera24h: true };
  if (!r.ok) return { error: errorDeEnvio(r, 'No se pudo enviar el mensaje. Inténtalo otra vez.'), codigo: r.codigo };
  const conv = D.conversaciones.find(c => c.id === conversacion_id);
  if (conv) conv.mensajes.push({ dir: 'out', origen: 'portal', estado: 'enviado', tipo: r.plantilla ? 'template' : 'text', texto: r.texto ?? texto, fecha: new Date().toISOString(), local: true });
  return { ok: true, plantilla: !!r.plantilla };
}

// ---------- lo que se escribe en la bandeja ----------
// La burbuja aparece al instante («Enviando…») y en cada chat salen en orden. Cada mensaje lleva su clave: reintentar
// no lo duplica. Lo que no salió se queda en el chat hasta reintentarlo o quitarlo.
const porSalir = new Map();   // clave → mensaje sin confirmar (cada uno sabe su chat)
const colas = new Map();      // chat → el último envío

function ponerPendientes(conv) {
  for (const m of porSalir.values()) if (m.chat === conv.id && !conv.mensajes.some(x => x.client_key === m.client_key)) conv.mensajes.push(m);
}
export function escribirMensaje(chat, texto) {
  return mandarPendiente({ chat, client_key: uuid(), dir: 'out', origen: 'portal', tipo: 'text', texto, local: true });
}
export function reintentarMensaje(clave) {
  const m = porSalir.get(clave);
  return m?.estado === 'sin_enviar' ? mandarPendiente(m) : Promise.resolve({});
}
export function quitarMensaje(clave) {
  porSalir.delete(clave);
  for (const c of D.conversaciones) c.mensajes = c.mensajes.filter(m => !(m.local && m.client_key === clave));
}
function mandarPendiente(m) {
  Object.assign(m, { estado: 'enviando', fallo: '', fecha: new Date().toISOString() });
  porSalir.set(m.client_key, m);
  const conv = D.conversaciones.find(c => c.id === m.chat);
  if (conv) { conv.mensajes = conv.mensajes.filter(x => x !== m); ponerPendientes(conv); }
  const turno = (colas.get(m.chat) ?? Promise.resolve()).then(() => entregar(m));
  colas.set(m.chat, turno);
  return turno;
}
async function entregar(m) {
  const porCanal = canalDe(D.conversaciones.find(c => c.id === m.chat)) !== 'whatsapp';
  let r;
  try { r = await llamar(porCanal ? 'canal-enviar' : 'whatsapp-enviar', { conversacion_id: m.chat, texto: m.texto, client_key: m.client_key }); }
  catch (_) { r = { error: 'No se pudo hablar con el servidor. Revisa tu conexión.' }; }
  if (!r.ok) {
    const error = r.requiere_plantilla ? FUERA_24H : errorDeEnvio(r, 'No se pudo enviar el mensaje. Inténtalo otra vez.');
    Object.assign(m, { estado: r.codigo === 'sin_confirmar' ? 'sin_confirmar' : 'sin_enviar', fallo: error });
    return { error, fuera24h: !!r.requiere_plantilla };
  }
  m.estado = 'enviado';
  porSalir.delete(m.client_key);
  const conv = D.conversaciones.find(c => c.id === m.chat);
  if (conv) {
    const ya = conv.mensajes.find(x => x.client_key === m.client_key);
    if (!ya) conv.mensajes.push(m); else if (ya.estado === 'enviando') ya.estado = 'enviado';
  }
  return { ok: true };
}

/**
 * Demostración: el envío se simula dentro de la plataforma (no se abre WhatsApp). El mensaje aparece en el chat del
 * cliente con sus botones y la cotización o el cobro quedan como enviados. tipo: 'cotizacion' | 'cobro' |
 * 'seguimiento' (ref = su id) o 'texto' (texto escrito en el chat). Devuelve { conv, movio } (movio: alguna
 * cotización pasó a Contactado).
 */
export function simularEnvio(contacto_id, tipo, ref, texto) {
  if (modo !== 'demo') return { conv: null, movio: false };
  const m = tipo === 'texto' ? { texto, botones: [] } : mensajeParaCliente(tipo, ref);
  if (!m) return { conv: null, movio: false };
  const conv = anotarEnChat(null, contacto_id, { texto: m.texto, ...(m.botones.length ? { botones: m.botones } : {}) });
  let movio = false;
  if (tipo === 'cotizacion') enviarCotizacion(ref);
  else if (tipo === 'cobro') marcarRecordatorio(ref);
  else { if (tipo === 'seguimiento') marcarSeguimiento(ref); movio = escribioCliente(contacto_id); }
  guardar();
  return { conv: conv.id, movio };
}

/** Pausar (12 h) o reanudar el bot en un chat: para atender tú sin que el bot se meta. */
export function pausarBot(cid, pausar) {
  const conv = D.conversaciones.find(c => c.id === cid); if (!conv) return;
  conv.bot_pausado_hasta = pausar ? new Date(Date.now() + 12 * 36e5).toISOString() : null;
  enSupabase(sb?.from('conversaciones').update({ bot_pausado_hasta: conv.bot_pausado_hasta }).eq('id', cid));
  guardar();
}

/** Al abrir un chat: ya no está «sin leer». */
export function leerConversacion(cid) {
  const conv = D.conversaciones.find(c => c.id === cid);
  if (!conv || !conv.no_leidos) return;
  conv.no_leidos = 0;
  enSupabase(sb.from('conversaciones').update({ no_leidos: 0 }).eq('id', cid));
}

/** Guarda en Supabase por detrás; si falla, avisa y vuelve a cargar lo que de verdad quedó guardado. */
function enSupabase(promesa) {
  if (modo !== 'real') return;
  Promise.resolve(promesa).then(r => { if (r?.error) throw r.error; }).catch(async e => {
    console.error('[portal] no se guardó', e);
    if (await revisarSesion(e)) return;   // la sesión venció: ya se mandó a entrar
    await cargarReal();
    alFallar('No se pudo guardar el cambio. Revisa tu conexión e inténtalo otra vez.');
  });
}
const nid = () => D.negocio.id;
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : id());

// ---------- fotos, audios y documentos del chat (migración 016) ----------
export const MAX_ARCHIVO = 16 * 1024 * 1024;
export const TIPOS_ARCHIVO = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/amr', 'audio/wav',
  'video/mp4', 'video/3gpp', 'video/quicktime', 'video/webm', 'application/pdf', 'application/msword', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'text/plain', 'text/csv', 'application/zip'];
export const claseDeArchivo = mime => /^image\//.test(mime) ? 'image' : /^audio\//.test(mime) ? 'audio' : /^video\//.test(mime) ? 'video' : 'document';
const enlaces = new Map();   // ruta → { url, hasta }
/** Enlace para ver un archivo (vence en una hora); en la demostración, el propio archivo. */
export async function urlDeArchivo(ruta) {
  if (/^(data|blob):/.test(ruta)) return ruta;
  const ya = enlaces.get(ruta);
  if (ya && ya.hasta > Date.now()) return ya.url;
  if (!sb) return null;
  const { data, error } = await sb.storage.from('archivos').createSignedUrl(ruta, 3600);
  if (error || !data?.signedUrl) { console.error('[portal] archivo', error); return null; }
  enlaces.set(ruta, { url: data.signedUrl, hasta: Date.now() + 50 * 6e4 });
  return data.signedUrl;
}
/** Sube el archivo y lo manda al chat. Devuelve { ok } o { error }. */
export async function enviarArchivo(conversacion_id, archivo, pie = '') {
  const conv = D.conversaciones.find(c => c.id === conversacion_id);
  if (!conv) return { error: 'No encontramos ese chat.' };
  const mime = archivo.type, nombre = archivo.name || 'archivo';
  if (!TIPOS_ARCHIVO.includes(mime)) return { error: 'Ese tipo de archivo no se puede enviar.' };
  if (archivo.size > MAX_ARCHIVO) return { error: 'El archivo pasa de 16 MB.' };
  const etiqueta = { image: '📷 Imagen', audio: '🎤 Audio', video: '🎬 Video', document: `📄 ${nombre}` }[claseDeArchivo(mime)];
  const mensaje = ruta => ({ dir: 'out', origen: 'portal', estado: 'enviado', tipo: claseDeArchivo(mime), texto: pie || etiqueta, fecha: new Date().toISOString(),
    archivo: { ruta, mime, nombre }, ...(miId() ? { autor: miId() } : {}) });
  if (modo !== 'real') {
    // en la demostración, lo pequeño se queda guardado en el navegador; lo grande, solo hasta recargar
    const ruta = archivo.size <= 300 * 1024 ? await new Promise(r => { const l = new FileReader(); l.onload = () => r(l.result); l.readAsDataURL(archivo); }) : URL.createObjectURL(archivo);
    conv.mensajes.push(mensaje(ruta)); guardar(); return { ok: true };
  }
  const ruta = `${nid()}/salientes/${uuid()}-${nombre.normalize('NFD').replace(/[^A-Za-z0-9._-]/g, '').slice(-60) || 'archivo'}`;
  const subida = await sb.storage.from('archivos').upload(ruta, archivo, { contentType: mime });
  if (subida.error) { console.error('[portal] subir archivo', subida.error); return { error: 'No se pudo subir el archivo. Revisa tu conexión.' }; }
  const porCanal = canalDe(conv) !== 'whatsapp';
  const r = await llamar(porCanal ? 'canal-enviar' : 'whatsapp-enviar', { conversacion_id, texto: pie, archivo: { ruta, mime, nombre } });
  if (!r.ok) return { error: errorDeEnvio(r, 'No se pudo enviar el archivo. Inténtalo otra vez.') };
  conv.mensajes.push({ ...mensaje(ruta), local: true });
  return { ok: true };
}

// ---------- sesión (para saber si se muestra el portal) ----------
export const sesion = { actual: () => (modo === 'demo' ? marcaDemo() && !!D : !!usuario && !!D) };

// ---------- lecturas ----------
export const negocio = () => D.negocio;
export const contactos = () => [...D.contactos].sort((a, b) => b.creado.localeCompare(a.creado));
export const contacto = cid => D.contactos.find(x => x.id === cid) || { id: cid, nombre: 'Cliente', telefono: '', nota: '', origen: '' };
/**
 * Teléfono válido → solo dígitos con código de país (50761112233), o null si no es válido.
 * Panamá: celular de 8 dígitos que empieza por 6 o fijo de 7 dígitos (2-9), con o sin 507 delante.
 * Otros países: con + (o 00) delante y de 8 a 15 dígitos en total. Se ignoran espacios, guiones y ceros iniciales.
 */
export function normalizarTelefono(tel) {
  const t = String(tel ?? '').trim();
  const internacional = /^(\+|00)/.test(t);
  const d = t.replace(/\D/g, '').replace(/^00/, '').replace(/^0+/, '');
  const local = d.startsWith('507') && (d.length === 10 || d.length === 11) ? d.slice(3) : (internacional ? null : d);
  if (local !== null && (/^6\d{7}$/.test(local) || /^[2-9]\d{6}$/.test(local))) return '507' + local;
  if (internacional && !d.startsWith('507') && d.length >= 8 && d.length <= 15) return d;
  return null;
}
/** Cómo se muestra un teléfono: «+507 6111-2233», «+507 211-2233» u otro país con su «+». Si no se entiende, tal cual. */
export function formatoTelefono(tel) {
  const n = normalizarTelefono(tel) ?? (/^\d{9,15}$/.test(String(tel ?? '').replace(/[\s()+.-]/g, '')) ? String(tel).replace(/\D/g, '') : null);
  if (!n) return String(tel ?? '').trim();
  if (!n.startsWith('507')) return '+' + n;
  const l = n.slice(3);
  return l.length === 8 ? `+507 ${l.slice(0, 4)}-${l.slice(4)}` : l.length === 7 ? `+507 ${l.slice(0, 3)}-${l.slice(3)}` : '+' + n;
}
/** Teléfono para WhatsApp: solo dígitos con código de país; los panameños sin código llevan el 507 delante. */
export function waNumero(tel) {
  const n = normalizarTelefono(tel); if (n) return n;
  const d = String(tel ?? '').replace(/\D/g, '');
  return d.length === 7 || d.length === 8 ? '507' + d : d;
}
/** ¿Ya hay un cliente con ese teléfono? (para no duplicarlo) */
export const clientePorTelefono = (tel, menos) => { const w = waNumero(tel); return w ? D.contactos.find(x => x.id !== menos && waNumero(x.telefono) === w) : null; };
export const cotizaciones = () => D.cotizaciones;
export const cobros = () => [...D.cobros].sort((a, b) => a.vence.localeCompare(b.vence));
export const actividad = () => [...D.actividad].sort((a, b) => b.fecha.localeCompare(a.fecha));
export const conversaciones = () => [...D.conversaciones].sort((a, b) => ultima(b).localeCompare(ultima(a)));
export const automatizaciones = () => D.automatizaciones;
/** Lo que las automatizaciones ya mandaron: { clave, dia, resultado }. En la demostración, unos de ejemplo. */
export const registroEnvios = () => D.envios ?? (enModoReal() ? [] : enviosDemo());
function enviosDemo() {
  const dia = n => new Date(Date.now() - n * 864e5).toLocaleDateString('en-CA');
  return [['seguimiento', 0], ['seguimiento', 3], ['seguimiento', 9], ['cobro-antes', 0], ['cobro-antes', 6], ['cobro-despues', 2], ['resumen', 0], ['resumen', 1], ['resumen', 2]]
    .map(([clave, hace]) => ({ clave, dia: dia(hace), resultado: 'ok' }));
}

// ---------- clientes: etiquetas, correo, misma persona y respuestas rápidas (migración 017) ----------
export const hayExtras = () => Array.isArray(D?.respuestas);
export const respuestasPropias = () => D?.respuestas ?? [];
export function guardarRespuesta(titulo, texto) {
  const r = { id: uuid(), titulo: String(titulo).trim().slice(0, 40), texto: String(texto).trim().slice(0, 1000) };
  if (!r.titulo || !r.texto) return 'Escribe un nombre corto y el mensaje.';
  D.respuestas.push(r);
  enSupabase(sb?.from('respuestas_rapidas').insert({ ...r, negocio_id: nid() }));
  guardar(); return null;
}
export function quitarRespuesta(rid) {
  D.respuestas = respuestasPropias().filter(r => r.id !== rid);
  enSupabase(sb?.from('respuestas_rapidas').delete().eq('id', rid));
  guardar();
}
export const etiquetasUsadas = () => [...new Set(D.contactos.flatMap(c => c.etiquetas ?? []))].sort((a, b) => a.localeCompare(b, 'es'));
export function ponerEtiquetas(cid, etiquetas) {
  const x = D.contactos.find(c => c.id === cid); if (!x) return;
  x.etiquetas = [...new Set(etiquetas.map(e => String(e).trim().slice(0, 30)).filter(Boolean))].slice(0, 10);
  enSupabase(sb?.from('contactos').update({ etiquetas: x.etiquetas }).eq('id', cid));
  guardar();
}
export function ponerCorreo(cid, correo) {
  const x = D.contactos.find(c => c.id === cid); if (!x) return null;
  const c = String(correo ?? '').trim().toLowerCase().slice(0, 200);
  if (c && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) return 'Ese correo no está bien escrito.';
  x.correo = c || null;
  enSupabase(sb?.from('contactos').update({ correo: x.correo }).eq('id', cid));
  guardar(); return null;
}
/** Las otras fichas de la misma persona. */
export const mismaPersona = cid => { const p = contacto(cid).persona; return p ? D.contactos.filter(c => c.persona === p && c.id !== cid) : []; };
/** Fichas que parecen de la misma persona: mismo correo, mismo teléfono o mismo nombre completo. */
export function posiblesRepetidos(cid) {
  const x = contacto(cid);
  const nombre = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
  const tel = t => String(t || '').replace(/\D/g, '').slice(-8);
  const mio = nombre(x.nombre);
  return D.contactos.filter(c => c.id !== cid && !(x.persona && c.persona === x.persona)
    && ((x.correo && c.correo === x.correo) || (tel(x.telefono).length >= 7 && tel(c.telefono) === tel(x.telefono)) || (mio.includes(' ') && nombre(c.nombre) === mio)));
}
export function enlazarPersona(cid, otro) {
  const a = D.contactos.find(c => c.id === cid), b = D.contactos.find(c => c.id === otro); if (!a || !b || a === b) return;
  const grupo = a.persona || b.persona || uuid();
  // si las dos ya tenían grupo, se juntan los dos
  const ids = D.contactos.filter(c => c === a || c === b || (c.persona && (c.persona === a.persona || c.persona === b.persona))).map(c => { c.persona = grupo; return c.id; });
  enSupabase(sb?.from('contactos').update({ persona: grupo }).in('id', ids));
  guardar();
}
export function separarPersona(cid) {
  const x = D.contactos.find(c => c.id === cid); if (!x?.persona) return;
  // si solo quedaba una más, también deja de estar enlazada
  const resto = mismaPersona(cid), ids = [x, ...(resto.length === 1 ? resto : [])].map(c => { c.persona = null; return c.id; });
  enSupabase(sb?.from('contactos').update({ persona: null }).in('id', ids));
  guardar();
}

// ---------- cifras del equipo (migración 019) ----------
const cifrasGuardadas = new Map();   // periodo → { en, filas }: redibujar no vuelve a preguntar antes de un minuto
/** Filas por persona y una con user_id null (total). null: la base todavía no lo tiene o no se pudo. */
export async function cifrasEquipo(periodo) {
  if (modo !== 'real') {
    const fila = (user_id, mensajes, chats, resueltos, pendientes, respuesta_seg) => ({ user_id, mensajes, chats, resueltos, pendientes, respuesta_seg });
    return [fila(null, 21, 9, 3, 2, 420), fila('demo-yo', 4, 4, 1, 2, 540), fila('demo-ana', 3, 3, 2, 1, 260), fila('demo-luis', 2, 2, 0, 1, 780)];   // a la par de los chats de ejemplo
  }
  const ya = cifrasGuardadas.get(periodo);
  if (ya && Date.now() - ya.en < 60e3) return ya.filas;
  const { data, error } = await sb.rpc('cifras_equipo', { p_desde: desdePeriodo(periodo).toISOString() });
  if (error) { console.warn('[portal] cifras del equipo', error.message); return null; }
  cifrasGuardadas.set(periodo, { en: Date.now(), filas: data ?? [] });
  return data ?? [];
}

// ---------- reparto automático de chats (migración 018) ----------
/** 'no', 'equipo' o 'todos'; null si la base todavía no lo tiene. */
export const reparto = () => D?.negocio?.reparto ?? null;
export function ponerReparto(valor) {
  if (!['no', 'equipo', 'todos'].includes(valor) || !D?.negocio) return;
  D.negocio.reparto = valor;
  enSupabase(sb?.from('negocios').update({ reparto: valor }).eq('id', nid()));
  guardar();
}

// ---------- equipo (migración 015) ----------
/** El dueño configura todo; la gente del equipo atiende. */
export const soyDueno = () => (D?.rol ?? 'dueno') === 'dueno';
export const miId = () => D?.yo ?? null;
/** Falta la migración en el servidor: no se ofrece nada de equipo. */
export const hayEquipo = () => Array.isArray(D?.equipo);
export const equipo = () => D?.equipo ?? [];
/** Las personas que ya están dentro (sin las invitaciones pendientes). */
export const personas = () => equipo().filter(p => p.user_id);
export const persona = uid => personas().find(p => p.user_id === uid) ?? null;

export function ponerEstado(cid, estado) {
  const conv = D.conversaciones.find(c => c.id === cid); if (!conv || (conv.estado ?? 'abierta') === estado) return;
  conv.estado = estado;
  enSupabase(sb?.from('conversaciones').update({ estado }).eq('id', cid));
  guardar();
}
export function asignar(cid, uid) {
  const conv = D.conversaciones.find(c => c.id === cid); if (!conv || (conv.asignado_a ?? null) === (uid || null)) return;
  conv.asignado_a = uid || null;
  enSupabase(sb?.from('conversaciones').update({ asignado_a: conv.asignado_a }).eq('id', cid));
  guardar();
}

/** Devuelve null si salió bien, o el motivo. */
export async function invitarAlEquipo(correo, nombre) {
  correo = String(correo ?? '').trim().toLowerCase(); nombre = String(nombre ?? '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return 'Escribe un correo válido.';
  if (modo !== 'real') {
    if (equipo().some(p => p.correo === correo)) return 'Esa persona ya está en tu equipo.';
    D.equipo.push({ invitacion_id: id(), nombre, correo, rol: 'invitado', desde: new Date().toISOString() }); guardar(); return null;
  }
  const { error } = await sb.rpc('equipo_invitar', { p_correo: correo, p_nombre: nombre });
  if (error) return error.message || 'No se pudo invitar.';
  await cargarReal(); return null;
}
export async function quitarDelEquipo(pid) {
  if (modo !== 'real') {
    D.equipo = equipo().filter(p => p.user_id !== pid && p.invitacion_id !== pid);
    D.conversaciones.forEach(c => { if (c.asignado_a === pid) c.asignado_a = null; });
    guardar(); return null;
  }
  const { error } = await sb.rpc('equipo_quitar', { p_id: pid });
  if (error) return error.message || 'No se pudo quitar.';
  await cargarReal(); return null;
}
/** La invitación que espera a esta cuenta (todavía sin negocio): { id, negocio } o null. */
export async function miInvitacion() {
  if (!sb || !usuario) return null;
  const { data, error } = await sb.rpc('mi_invitacion');
  return error ? null : data?.[0] ?? null;
}
export async function aceptarInvitacion(iid) {
  const { error } = await sb.rpc('aceptar_invitacion', { p_id: iid });
  if (error) return error.message || 'No se pudo entrar al equipo.';
  return (await cargarReal()) === true ? null : 'No se pudo cargar el negocio.';
}
export const bot = () => normalizarBot(D.bot);
export const pagos = () => D.pagos;
/** Los canales del negocio (chat de la página, Telegram), sin tokens. */
export const canales = () => D.canales ?? [];
export const canalNegocio = c => canales().find(x => x.canal === c) ?? null;
/** Vuelve a leer el estado de los canales (p. ej. para ver si el chat ya apareció en la página del negocio). */
/** Ajustes → Chat de tu página → «Con credenciales»: 'chat_llaves' | 'chat_llave_crear' | 'chat_llave_borrar'.
 *  Devuelve { llaves, llave? } (la llave completa solo al crearla) o { error }. */
export async function tokensChatWeb(accion, datos = {}) {
  if (modo !== 'real') return { error: 'En la demostración no se crean tokens.' };
  const r = await llamar('canales', { accion, ...datos });
  return r.ok ? { llaves: r.llaves ?? [], llave: r.llave } : { error: r.error || 'No se pudo. Inténtalo otra vez.' };
}
/** Buscar mensajes nuevos ya, sin esperar la revisión de cada 30 s. */
export async function revisarAhora() {
  if (modo === 'real') await revisarNuevos();
}

/** Ajustes → Correo → «tu propio correo»: quién lo da. Devuelve { tipo } o { error }. */
export async function detectarCorreo(correo) {
  if (modo !== 'real') {
    const d = String(correo).split('@')[1] ?? '';
    return { tipo: /^(gmail|googlemail)\./.test(d) ? 'gmail' : /^(outlook|hotmail|live|msn)\./.test(d) ? 'microsoft' : /^(icloud|me)\./.test(d) ? 'icloud' : /^yahoo\./.test(d) ? 'yahoo' : 'propio' };
  }
  const r = await llamar('canales', { accion: 'correo_detectar', correo });
  return r.ok ? { tipo: r.tipo } : { error: r.error || 'No se pudo. Inténtalo otra vez.' };
}
/** Conecta el correo del negocio con su clave (la clave va directo al servidor; aquí no se guarda). */
export async function conectarCorreo(datos) {
  if (modo !== 'real') return { error: 'En la demostración no se conecta un correo real.' };
  const r = await llamar('canales', { accion: 'correo_conectar', ...datos });
  if (!r.ok) return { error: r.error || 'No se pudo conectar. Inténtalo otra vez.', codigo: r.codigo };
  D.canales = r.canales ?? D.canales;
  await refrescarPrueba();
  return { ok: true };
}

export async function recargarCanales() {
  if (modo !== 'real') return;
  const { data, error } = await sb.rpc('canales_estado');
  if (error) { revisarSesion(error); return; }
  D.canales = data ?? [];
}
/**
 * Ajustes → Canales (función «canales»): 'web_activar' | 'web_apagar' | 'web_ajustes' | 'telegram_conectar' |
 * 'telegram_desconectar'. En la demostración no se conecta nada de verdad. Devuelve { ok } o { error }.
 */
export async function ajustarCanal(accion, datos = {}) {
  if (modo !== 'real') return { error: 'En la demostración no se conecta nada de verdad. Crea tu cuenta para conectar tus canales.' };
  const r = await llamar('canales', { accion, ...datos });
  if (!r.ok) return { error: r.error || 'No se pudo guardar. Inténtalo otra vez.' };
  D.canales = r.canales ?? D.canales;
  await refrescarPrueba();
  return { ok: true, bot: r.bot };
}
/**
 * Conectar Messenger o Instagram (función «canales», meta_conectar): con el code de la ventana de Meta, o con la
 * página elegida ({ eleccion, pagina }). Devuelve { ok, conectado }, { elegir: [{ id, nombre, instagram }], eleccion }
 * (tiene varias páginas: que elija) o { error }.
 */
export async function conectarMeta(canal, datos) {
  if (modo !== 'real') return { error: 'En la demostración no se conecta nada de verdad. Crea tu cuenta para conectar tus canales.' };
  const r = await llamar('canales', { accion: 'meta_conectar', canal, ...datos });
  if (r.elegir) return { elegir: r.elegir, eleccion: r.eleccion };
  if (!r.ok) return { error: r.error || 'No se pudo conectar. Inténtalo otra vez.' };
  D.canales = r.canales ?? D.canales;
  await refrescarPrueba();
  return { ok: true, conectado: r.conectado };
}
/** El primer canal conectado empiezan los días de prueba (en el servidor): se lee la hora de fin para el aviso de arriba. */
async function refrescarPrueba() {
  const N = D?.negocio;
  if (!sb || !N || N.plan !== 'prueba' || N.prueba_hasta) return;
  const { data } = await sb.from('negocios').select('plan, prueba_hasta').eq('id', nid()).maybeSingle();
  if (data) { N.plan = data.plan ?? N.plan; N.prueba_hasta = data.prueba_hasta ?? null; }
}
// ---------- cómo le paga el negocio a Enlaza (función «suscripcion», migración 009) ----------
/** Planes que se pagan cada mes, en dólares. Los mismos del servidor (plan.ts) y de la portada. */
export const PLANES_PAGOS = {
  basico: { nombre: 'Básico', precio: 10, nivel: 1, bot: 'Bot con menú', lema: 'Tu cliente toca opciones y recibe la respuesta', texto: 'El bot con menú sin límite y la bandeja para contestar cuando pidan una persona. Sin IA' },
  inicial: { nombre: 'Inicial', precio: 25, nivel: 2, bot: 'Bot con IA', lema: 'Con tu menú, y con IA para probar', texto: 'Bandeja, cotizaciones, cobros, bot con menú sin límite y 1,500 respuestas con IA al mes' },
  negocio: { nombre: 'Negocio', precio: 49, nivel: 3, bot: 'Bot inteligente', lema: 'Entiende lo que escribe tu cliente y le responde', texto: 'Todo lo del Inicial, 3,000 respuestas con IA al mes y recordatorios automáticos' },
  acompanado: { nombre: 'Acompañado', precio: 89, nivel: 4, bot: 'Bot a tu medida', lema: 'Lo preparamos con la información de tu negocio', texto: 'Todo lo del Negocio, 10,000 respuestas con IA al mes (las primeras 2,000 con IA avanzada), el correo del negocio y te dejamos todo armado' },
};
export const DIAS_GRACIA = 3;
const NOMBRES_PLAN = { prueba: 'Prueba gratis', activo: 'Plan sin vencimiento', ...Object.fromEntries(Object.entries(PLANES_PAGOS).map(([k, v]) => [k, v.nombre])) };
export const nombrePlan = p => NOMBRES_PLAN[p] ?? 'Sin plan';

/**
 * El plan pagado (después de la prueba). Estados: 'sin-limite' (demostración, negocios de antes o sin fecha),
 * 'al-dia' (faltan más de 5 días), 'vence-pronto' (faltan `dias`), 'gracia' (venció; sigue funcionando hasta `gracia`)
 * y 'vencido' (pasaron los días de gracia: en pausa, igual que la prueba terminada).
 */
export function estadoPlan() {
  const N = D?.negocio;
  if (modo !== 'real' || !N || !PLANES_PAGOS[N.plan] || !N.pagado_hasta) return { estado: 'sin-limite' };
  const hasta = N.pagado_hasta, falta = new Date(hasta) - Date.now();
  const gracia = new Date(new Date(hasta).getTime() + DIAS_GRACIA * DIA).toISOString();
  if (falta > 5 * DIA) return { estado: 'al-dia', hasta };
  if (falta > 0) return { estado: 'vence-pronto', hasta, dias: Math.ceil(falta / DIA) };
  if (falta > -DIAS_GRACIA * DIA) return { estado: 'gracia', hasta, gracia };
  return { estado: 'vencido', hasta, gracia };
}
/** ¿El servidor tiene al negocio en pausa? (la prueba terminó sin plan, o el plan venció y pasó la gracia) */
export const enPausa = () => prueba().estado === 'terminada' || estadoPlan().estado === 'vencido';

let SUS = null;     // lo último de la función: { negocio, cobro, pagos, es_admin }
let ADMIN = null;   // para Administración: { negocios, pagos, cobro }
const SUS_DEMO = () => ({
  negocio: { plan: 'prueba', prueba_hasta: null, pagado_hasta: null }, pagos: [], es_admin: false, demo: true, en_linea: false, yappy_boton: 'demo',
  cobro: { yappy: '@enlazastudio (ejemplo)', banco: 'Banco de ejemplo', tipo_cuenta: 'Ahorros', numero_cuenta: '00-00-00-000000', titular: 'Enlaza Studio', nota: 'En la demostración los datos son de ejemplo.' },
});
export const suscripcion = () => SUS;
export const esAdminEnlaza = () => !!SUS?.es_admin;
/** Trae el plan, a dónde pagar y los pagos avisados. También actualiza el plan del negocio en la pantalla. */
export async function cargarSuscripcion() {
  if (modo !== 'real') { SUS ??= SUS_DEMO(); return SUS; }
  const r = await llamar('suscripcion', { accion: 'estado' });
  if (r.error) return r;
  SUS = r;
  const N = D?.negocio;
  if (N && r.negocio) Object.assign(N, { plan: r.negocio.plan ?? N.plan, prueba_hasta: r.negocio.prueba_hasta ?? null, pagado_hasta: r.negocio.pagado_hasta ?? null });
  return SUS;
}
/** Achica las fotos grandes antes de subirlas (las de celular pesan varios MB). PDF y HEIC van tal cual. */
async function archivoAEnviar(archivo) {
  const leer = f => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => mal(r.error); r.readAsDataURL(f); });
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type) || archivo.size < 1.5e6) return { tipo: archivo.type, datos: await leer(archivo) };
  try {
    const img = await createImageBitmap(archivo);
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(img.width * k); lienzo.height = Math.round(img.height * k);
    lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise(ok => lienzo.toBlob(ok, 'image/jpeg', .85));
    return { tipo: 'image/jpeg', datos: await leer(blob) };
  } catch (_) { return { tipo: archivo.type, datos: await leer(archivo) }; }
}
/** «Ya pagué»: plan, metodo ('yappy' | 'transferencia'), referencia, meses y la foto o PDF del comprobante (File). */
export async function avisarPago({ plan, metodo, referencia, meses = 1, archivo = null }) {
  if (archivo && archivo.size > 12e6) return { error: 'El comprobante pesa demasiado. Manda una captura de pantalla.' };
  if (modo !== 'real') {
    SUS ??= SUS_DEMO();
    const pago = { id: 'demo-' + Date.now(), plan, meses, metodo, referencia, monto: Math.round(PLANES_PAGOS[plan].precio * meses * 100) / 100,
      estado: 'por_confirmar', nota_admin: '', creado: new Date().toISOString(), comprobante_ruta: null };
    SUS.pagos = [pago, ...SUS.pagos];
    return { ok: true, pago, demo: true };
  }
  const cuerpo = { accion: 'avisar', plan, metodo, referencia, meses };
  if (archivo) {
    try { cuerpo.comprobante = await archivoAEnviar(archivo); } catch (_) { return { error: 'No se pudo leer el comprobante.' }; }
  }
  const r = await llamar('suscripcion', cuerpo);
  if (r.ok && SUS) SUS.pagos = [r.pago, ...(SUS.pagos ?? [])];
  return r;
}
/** Pagar con tarjeta o Yappy en la página segura de TiloPay: devuelve { url } (o { demo } en la demostración). */
export async function pagarEnLinea({ plan, metodo, meses = 1 }) {
  if (modo !== 'real') return { demo: true };
  return llamar('suscripcion', { accion: 'pagar_en_linea', plan, metodo, meses });
}
/** Al volver de TiloPay: el servidor le pregunta a TiloPay y, si se aprobó, activa el plan. { estado, pagado_hasta } */
export const verificarEnLinea = orden => llamar('suscripcion', { accion: 'verificar_en_linea', orden });
/** Botón de Yappy: crea la orden y Yappy le manda la solicitud a ese celular. { orden, pago } */
export const crearYappy = ({ plan, meses = 1, celular }) => llamar('suscripcion', { accion: 'yappy_crear', plan, meses, celular });
/** Una duda para el equipo de Enlaza: le llega por correo. */
export const enviarDuda = (mensaje, tema) => modo !== 'real' ? Promise.resolve({ ok: true, demo: true }) : llamar('suscripcion', { accion: 'duda', mensaje, tema });

// ---------- el Yappy del negocio: sus clientes le pagan en línea ----------
let YP = null;   // { disponible, configurado, comercio_id, puede_cambiar, sitio }; la clave nunca llega aquí
export const yappyNegocio = () => YP;
export async function cargarYappy() {
  if (modo !== 'real') { YP ??= { disponible: true, configurado: false, comercio_id: '', puede_cambiar: true, sitio: 'https://enlazastudio.com' }; return YP; }
  const r = await llamar('yappy-negocio', { accion: 'estado' });
  if (!r.error) YP = r;
  return r;
}
export async function guardarYappy(comercio_id, clave) {
  if (modo !== 'real') { YP = { ...YP, configurado: true, comercio_id }; return { ok: true, demo: true }; }
  const r = await llamar('yappy-negocio', { accion: 'guardar', comercio_id, clave });
  if (r.ok) await cargarYappy();
  return r;
}
export async function quitarYappy() {
  if (modo !== 'real') { YP = { ...YP, configurado: false, comercio_id: '' }; return { ok: true }; }
  const r = await llamar('yappy-negocio', { accion: 'quitar' });
  if (r.ok) await cargarYappy();
  return r;
}
// ---------- el TiloPay del negocio: sus clientes le pagan con tarjeta ----------
let TP = null;   // { disponible, configurado, api_user, puede_cambiar }; la contraseña y la llave nunca llegan aquí
export const tilopayNegocio = () => TP;
export async function cargarTiloPay() {
  if (modo !== 'real') { TP ??= { disponible: true, configurado: false, api_user: '', puede_cambiar: true }; return TP; }
  const r = await llamar('tilopay-negocio', { accion: 'estado' });
  if (!r.error) TP = r;
  return r;
}
export async function guardarTiloPay({ usuario, clave, llave }) {
  if (modo !== 'real') { TP = { ...TP, configurado: true, api_user: usuario }; return { ok: true, demo: true }; }
  const r = await llamar('tilopay-negocio', { accion: 'guardar', usuario, clave, llave });
  if (r.ok) await cargarTiloPay();
  return r;
}
export async function quitarTiloPay() {
  if (modo !== 'real') { TP = { ...TP, configurado: false, api_user: '' }; return { ok: true }; }
  const r = await llamar('tilopay-negocio', { accion: 'quitar' });
  if (r.ok) await cargarTiloPay();
  return r;
}
/** El enlace para que el cliente pague ese cobro en línea ('' si no está pendiente o el negocio no conectó cómo). */
export const enlacePago = cb => (YP?.configurado || TP?.configurado) && cb?.estado === 'pendiente' ? new URL(`pagar.html#${modo === 'real' ? cb.id : 'demo'}`, location.href).href : '';
/** Con qué se paga en ese enlace, para decirlo en el mensaje. */
export const comoSePaga = () => YP?.configurado && TP?.configurado ? 'Yappy o tarjeta' : YP?.configurado ? 'Yappy' : 'tarjeta';
/** En qué va esa orden: la confirma el aviso de Yappy al servidor. { estado, pagado_hasta } */
export const estadoYappy = orden => llamar('suscripcion', { accion: 'yappy_estado', orden });
/** Enlace (10 min) para ver el comprobante de un pago a Enlaza. */
export const verComprobantePago = pago_id => (modo === 'real' ? llamar('suscripcion', { accion: 'comprobante', pago_id }) : Promise.resolve({ error: 'En la demostración no hay comprobantes.' }));
// Administración (solo cuentas de enlaza_admins: el servidor lo revisa en cada llamada)
export const admin = () => ADMIN;
export async function cargarAdmin() {
  const r = await llamar('suscripcion', { accion: 'admin_lista' });
  if (!r.error) ADMIN = r;
  return r;
}
export const adminConfirmar = pago_id => llamar('suscripcion', { accion: 'admin_confirmar', pago_id });
export const adminRechazar = (pago_id, nota) => llamar('suscripcion', { accion: 'admin_rechazar', pago_id, nota });
export const adminPlan = (negocio_id, plan, pagado_hasta) => llamar('suscripcion', { accion: 'admin_plan', negocio_id, plan, pagado_hasta: pagado_hasta || null });
export const adminCobro = datos => llamar('suscripcion', { accion: 'admin_cobro', ...datos });

/** Las formas de pago en un texto para WhatsApp (bot y recordatorios de cobro). Vacío si no hay. */
export const textoPagos = () => D.pagos.length ? 'Formas de pago:\n' + D.pagos.map(p => `• ${p.titulo}: ${p.detalle}`).join('\n') : '';
/** Las filas del menú del bot, en el mismo orden que las ve el cliente (igual que en el servidor). */
export function filasBot(b = D.bot) {
  const filas = [];
  normalizarBot(b).opciones.forEach((o, i) => {
    const id = `op-${i}`, titulo = o.titulo.trim().slice(0, 24);
    if (!titulo) return;
    if (o.tipo === 'pagos') { if (D.pagos.length) filas.push({ id, tipo: 'pagos', titulo, respuesta: textoPagos() }); return; }
    if (o.tipo === 'humano') return filas.push({ id, tipo: 'humano', titulo, respuesta: BOT_HUMANO });
    if (o.tipo === 'submenu') {
      const hijos = o.opciones.filter(s => s.titulo.trim() && s.respuesta.trim()).slice(0, BOT_MAX_SUB)
        .map((s, j) => ({ id: `${id}-${j}`, titulo: s.titulo.trim().slice(0, 24), respuesta: s.respuesta }));
      if (hijos.length) filas.push({ id, tipo: 'submenu', titulo, respuesta: o.respuesta.trim() || 'Elige una opción:', hijos });
      return;
    }
    if (o.respuesta.trim()) filas.push({ id, tipo: 'texto', titulo, respuesta: o.respuesta });
  });
  return filas.slice(0, BOT_MAX_OPCIONES);
}
export const saludoBot = (b = D.bot) => (b.saludo || '¡Hola! ¿En qué te ayudamos?').replaceAll('{negocio}', D.negocio.nombre);
// (un chat cuyos mensajes todavía no se trajeron se ordena por la fecha de su último mensaje en la base)
const ultima = conv => conv.mensajes[conv.mensajes.length - 1]?.fecha ?? conv.ultimo_mensaje ?? conv.ultimo_entrante ?? '';

export function estadoCobro(cb) {
  if (cb.estado === 'pagado') return { id: 'pagado', texto: 'Pagado' };
  const dias = Math.round((new Date(cb.vence + 'T00:00') - hoy()) / DIA);
  // el cliente mandó el comprobante y falta revisarlo: sigue por cobrar, pero no se cuenta como vencido
  if (cb.estado === 'por_confirmar') return { id: 'por_confirmar', texto: 'Por confirmar', dias };
  if (dias < 0) return { id: 'vencido', texto: `Vencido hace ${-dias} ${-dias === 1 ? 'día' : 'días'}`, dias };
  if (dias === 0) return { id: 'pronto', texto: 'Vence hoy', dias };
  if (dias <= 2) return { id: 'pronto', texto: dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`, dias };
  return { id: 'ok', texto: `Vence en ${dias} días`, dias };
}

export function resumen() {
  const inicioHoy = hoy().toISOString();
  const inicioMes = new Date(hoy().getFullYear(), hoy().getMonth(), 1).toISOString();
  const abiertas = D.cotizaciones.filter(q => !['ganado', 'perdido'].includes(q.etapa));
  // «por seguir» = lo mismo que el tablero marca como «X días sin respuesta»
  const porSeguir = abiertas.filter(q => ['contactado', 'cotizado'].includes(q.etapa) && Date.now() - new Date(q.ultimo_contacto) >= 2 * DIA);
  const pendientes = D.cobros.filter(cb => cb.estado !== 'pagado');
  const semana = pendientes.filter(cb => { const e = estadoCobro(cb); return e.dias >= 0 && e.dias <= 7; });
  return {
    clientesNuevos: D.contactos.filter(x => x.creado >= inicioMes).length,
    clientesHoy: D.contactos.filter(x => x.creado >= inicioHoy).length,
    abiertas: abiertas.length, porSeguir: porSeguir.length,
    porCobrar: pendientes.reduce((s, cb) => s + saldo(cb), 0), venceSemana: semana.length,
    porConfirmar: pendientes.filter(cb => cb.estado === 'por_confirmar').length,
    vencidos: pendientes.filter(cb => estadoCobro(cb).id === 'vencido'),
    cobradoMes: entrado(D.cobros, inicioMes),
    ganadoMes: D.cotizaciones.filter(q => q.etapa === 'ganado' && (q.ganada_el || '') >= inicioMes).reduce((s, q) => s + q.monto, 0),
    nuevasMes: D.cotizaciones.filter(q => q.creada >= inicioMes).length,
  };
}

/* ---------- reportes: todo sale de lo que el negocio registró (nada inventado) ---------- */
export const PERIODOS = [['mes', 'Este mes'], ['3m', 'Últimos 3 meses'], ['anio', 'Este año'], ['todo', 'Todo']];
function desdePeriodo(p) {
  const h = hoy();
  if (p === 'mes') return new Date(h.getFullYear(), h.getMonth(), 1);
  if (p === '3m') return new Date(h.getFullYear(), h.getMonth() - 2, 1);
  if (p === 'anio') return new Date(h.getFullYear(), 0, 1);
  return new Date(0);
}
export function reporte(periodo = 'mes') {
  const desde = desdePeriodo(periodo).toISOString();
  const pagos = entradas(D.cobros).filter(e => e.fecha >= desde);   // pagos completos y abonos
  const ganadas = D.cotizaciones.filter(q => q.etapa === 'ganado' && (q.ganada_el || '') >= desde);
  // perdidas por la fecha en que se perdieron (las de antes de guardar esa fecha, por su último contacto)
  const perdidas = D.cotizaciones.filter(q => q.etapa === 'perdido' && (q.perdida_el || q.ultimo_contacto || '') >= desde);
  const conMonto = ganadas.filter(q => q.monto > 0);
  const pendientes = D.cobros.filter(cb => cb.estado !== 'pagado');
  // de dónde vienen: clientes que llegaron en el periodo, agrupados por el origen que se registró
  const nuevos = D.contactos.filter(x => (x.creado || '') >= desde);
  const grupos = {};
  for (const x of nuevos) { const o = (x.origen || '').trim() || 'Sin origen'; (grupos[o] ??= { origen: o, clientes: 0, cobrado: 0 }).clientes++; }
  for (const e of pagos) { const x = D.contactos.find(c => c.id === e.contacto_id); const o = (x?.origen || '').trim() || 'Sin origen'; if (grupos[o]) grupos[o].cobrado += e.monto; }
  const origenes = Object.values(grupos).sort((a, b) => b.clientes - a.clientes);
  // mejores clientes: los que más pagaron en el periodo
  const porCliente = {};
  for (const e of pagos) porCliente[e.contacto_id] = (porCliente[e.contacto_id] || 0) + e.monto;
  const mejores = Object.entries(porCliente).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([cid, total]) => ({ cliente: contacto(cid), total }));
  return {
    cobrado: entrado(D.cobros, desde), pagos: pagos.length,
    ganado: ganadas.reduce((s, q) => s + q.monto, 0), ganadas: ganadas.length, perdidas: perdidas.length,
    tasa: ganadas.length + perdidas.length ? Math.round(ganadas.length / (ganadas.length + perdidas.length) * 100) : null,
    ticket: conMonto.length ? conMonto.reduce((s, q) => s + q.monto, 0) / conMonto.length : null,
    porCobrar: pendientes.reduce((s, cb) => s + saldo(cb), 0), pendientes: pendientes.length,
    vencido: pendientes.filter(cb => estadoCobro(cb).id === 'vencido').reduce((s, cb) => s + saldo(cb), 0),
    clientesNuevos: nuevos.length, origenes, mejores,
    etapas: ETAPAS.map(e => { const qs = D.cotizaciones.filter(q => q.etapa === e.id); return { ...e, cantidad: qs.length, monto: qs.reduce((s, q) => s + q.monto, 0) }; }),
  };
}

/* ---------- tablero: lo que se calcula de las conversaciones (canales, rapidez, horas) y los consejos ---------- */
/** Minutos entre dos fechas ISO. */
const minutosEntre = (a, b) => (new Date(b) - new Date(a)) / 6e4;
/** El texto de un tiempo en minutos: «8 min», «1 h 20 min», «2 días». */
export function duracionTexto(min) {
  if (min == null) return '—';
  if (min < 1) return '< 1 min';
  if (min < 60) return `${Math.round(min)} min`;
  if (min < 48 * 60) { const h = Math.floor(min / 60), m = Math.round(min % 60); return m ? `${h} h ${m} min` : `${h} h`; }
  return `${Math.round(min / 1440)} días`;
}
/**
 * Lo que el tablero necesita además de reporte(): por canal (chats nuevos, mensajes y cobrado), qué tan rápido se
 * responde (la mediana del primer «out» después de un «in» del cliente, lo conteste el bot o una persona) y a qué
 * horas escriben los clientes. Todo con lo que hay en las conversaciones del periodo.
 */
export function tablero(periodo = 'mes') {
  const desde = desdePeriodo(periodo).toISOString();
  const canales = {};
  const fila = k => (canales[k] ??= { canal: k, nombre: CANALES[k]?.nombre ?? k, chats: 0, mensajes: 0, recibidos: 0, clientes: new Set(), cobrado: 0 });
  const esperas = [], esperasPersona = [], horas = Array(24).fill(0), dias = Array(7).fill(0);
  let sinRespuesta = 0;
  for (const c of D.conversaciones) {
    const k = canalDe(c), f = fila(k);
    const ms = c.mensajes.filter(m => (m.fecha || '') >= desde);
    if (!ms.length) continue;
    f.chats++; f.mensajes += ms.length; f.recibidos += ms.filter(m => m.dir === 'in' && m.origen !== 'sistema').length; f.clientes.add(c.contacto_id);
    let espera = null, esperaPersona = null;
    for (const m of [...c.mensajes].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
      if (m.dir === 'in' && m.origen !== 'sistema') {
        if (m.fecha >= desde) { const d = new Date(m.fecha); horas[d.getHours()]++; dias[d.getDay()]++; }
        espera ??= m.fecha; esperaPersona ??= m.fecha;
      } else if (m.dir === 'out') {
        if (espera && m.fecha >= desde) esperas.push(minutosEntre(espera, m.fecha));
        espera = null;
        if (m.origen !== 'bot' && m.origen !== 'automatizacion') {
          if (esperaPersona && m.fecha >= desde) esperasPersona.push(minutosEntre(esperaPersona, m.fecha));
          esperaPersona = null;
        }
      }
    }
    if (espera && espera >= desde) sinRespuesta++;
  }
  // lo cobrado por el canal del cliente (su chat más reciente)
  const canalCliente = {};
  for (const c of D.conversaciones) canalCliente[c.contacto_id] ??= canalDe(c);
  for (const e of entradas(D.cobros)) if (e.fecha >= desde && canalCliente[e.contacto_id]) fila(canalCliente[e.contacto_id]).cobrado += e.monto;
  const mediana = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), k = Math.floor(s.length / 2); return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  const lista = Object.values(canales).filter(f => f.chats || f.cobrado).map(f => ({ ...f, clientes: f.clientes.size })).sort((a, b) => b.chats - a.chats);
  return {
    canales: lista, horas, dias, sinRespuesta,
    respuesta: mediana(esperas), respuestaPersona: mediana(esperasPersona), respondidos: esperas.length,
  };
}

/**
 * Consejos para decidir: frases cortas con un número y qué hacer, a partir del reporte y del tablero.
 * Cada uno: { tono: 'rojo' | 'ambar' | 'verde' | 'azul', texto, accion: [texto, href] }. Los más urgentes primero.
 */
export function consejos(periodo = 'mes') {
  const R = reporte(periodo), T = tablero(periodo), S = resumen(), sal = [];
  const plata = n => '$' + Math.round(n).toLocaleString('es-PA');
  if (S.vencidos.length) sal.push({ tono: 'rojo', texto: `Tienes ${plata(S.vencidos.reduce((t, cb) => t + saldo(cb), 0))} vencido en ${S.vencidos.length} ${S.vencidos.length === 1 ? 'cobro' : 'cobros'}. Mándales un recordatorio hoy.`, accion: ['Ver cobros', '#/cobros'] });
  if (S.porConfirmar) sal.push({ tono: 'ambar', texto: `${S.porConfirmar} ${S.porConfirmar === 1 ? 'cliente dice que ya pagó' : 'clientes dicen que ya pagaron'}: confirma los comprobantes para no dejarlos esperando.`, accion: ['Confirmar', '#/cobros'] });
  if (T.sinRespuesta) sal.push({ tono: 'ambar', texto: `${T.sinRespuesta} ${T.sinRespuesta === 1 ? 'chat espera' : 'chats esperan'} respuesta. Cada hora que pasa baja la probabilidad de venta.`, accion: ['Responder', '#/conversaciones'] });
  if (S.porSeguir) sal.push({ tono: 'ambar', texto: `${S.porSeguir} ${S.porSeguir === 1 ? 'cotización lleva' : 'cotizaciones llevan'} días sin respuesta del cliente. Un mensaje de seguimiento suele cerrar la venta.`, accion: ['Ver cotizaciones', '#/presupuestos'] });
  if (T.respuestaPersona != null && T.respuestaPersona > 60) sal.push({ tono: 'azul', texto: `Una persona de tu equipo tarda ${duracionTexto(T.respuestaPersona)} en contestar (mediana). Si el bot atiende lo de siempre, tú respondes solo lo importante.`, accion: ['Revisar el bot', '#/bot'] });
  const top = T.canales[0], totalChats = T.canales.reduce((t, c) => t + c.chats, 0);
  if (top && totalChats >= 5 && T.canales.length > 1) sal.push({ tono: 'verde', texto: `${top.nombre} trae el ${Math.round(top.chats / totalChats * 100)}% de tus chats. Ponlo visible en tu página, tus redes y tus tarjetas.`, accion: ['Ver canales', '#/ajustes'] });
  const totalHoras = T.horas.reduce((a, b) => a + b, 0);
  if (totalHoras >= 30) {   // con menos, la «hora pico» sería casualidad
    let mejor = 0; for (let h = 0; h < 24; h++) if (T.horas[h] + T.horas[(h + 1) % 24] > T.horas[mejor] + T.horas[(mejor + 1) % 24]) mejor = h;
    const fuera = mejor < 8 || mejor >= 18;
    sal.push({ tono: 'azul', texto: `Tus clientes escriben más entre las ${horaTexto(mejor)} y las ${horaTexto((mejor + 2) % 24)}${fuera ? ': es fuera de horario, deja el bot encendido para no perderlos.' : ': ten a alguien atento a esa hora.'}`, accion: fuera ? ['Ver el bot', '#/bot'] : null });
  }
  if (R.tasa != null && R.ganadas + R.perdidas >= 5) sal.push(R.tasa >= 50
    ? { tono: 'verde', texto: `Cierras el ${R.tasa}% de tus cotizaciones. ¡Bien! Manda más cotizaciones: es tu mejor palanca.`, accion: ['Nueva cotización', '#/cotizaciones'] }
    : { tono: 'ambar', texto: `Cierras el ${R.tasa}% de tus cotizaciones. Responder en menos de 1 hora y dar seguimiento a los 2 días suele subirlo.`, accion: ['Ver cotizaciones', '#/presupuestos'] });
  if (!sal.length) sal.push({ tono: 'verde', texto: 'Todo al día: no hay cobros vencidos, chats esperando ni cotizaciones olvidadas.', accion: null });
  return sal;
}
const horaTexto = h => { const p = h < 12 ? 'a. m.' : 'p. m.', x = h % 12 || 12; return `${x}:00 ${p}`; };

/** La clave para guardar el tablero de esta persona en este negocio (en la demostración, una sola). */
export const claveTablero = () => modo === 'real' ? `enlaza-tablero:${nid()}:${usuario?.id ?? ''}` : 'enlaza-tablero:demo';

/** Lo cobrado mes a mes (los últimos `n` meses). Solo pagos registrados: nada de ejemplo en un negocio real. */
export function ventasPorMes(n = 6) {
  const meses = [];
  for (let k = n - 1; k >= 0; k--) {
    const d = new Date(hoy().getFullYear(), hoy().getMonth() - k, 1);
    const desde = d.toISOString(), hasta = new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString();
    const total = entrado(D.cobros, desde, hasta);
    meses.push([d.toLocaleDateString('es-PA', { month: 'short' }).replace('.', ''), total]);
  }
  // En la demostración los meses anteriores llevan cifras de ejemplo (la pantalla lo avisa).
  if (modo === 'demo') [2100, 2650, 2400, 3300, 3900, 4200, 3700, 4500, 5100, 4800, 5600].slice(-(n - 1)).forEach((v, j) => { meses[j][1] = v; });
  return meses;
}

// ---------- etapas automáticas: las cotizaciones avanzan solas (nunca retroceden) ----------
//   le escribes → Contactado · le envías la cotización → Cotizado · registras un cobro → Agendado
//   te paga → Ganado · 15 días sin respuesta → Perdido. Siempre se pueden mover a mano.
// El servidor hace lo mismo con «le escribes» cuando el mensaje sale por la API o desde el celular.
export const DIAS_PARA_PERDIDO = 15;
const AVANCE = ['nuevo', 'contactado', 'cotizado', 'agendado', 'ganado'];
const nombreEtapa = id => ETAPAS.find(e => e.id === id)?.nombre ?? id;
/** Guarda en la base la etapa y fechas de una cotización (perdida_el puede no existir todavía en la base). */
function guardarEtapa(q) {
  if (modo !== 'real') return;
  enSupabase(sinColumnasNuevas(c => sb.from('cotizaciones').update(c).eq('id', q.id),
    { etapa: q.etapa, ultimo_contacto: q.ultimo_contacto, ganada_el: q.ganada_el, perdida_el: q.perdida_el ?? null }, ['perdida_el']));
}
/** Cambia la etapa y sus fechas (ganada el / perdida el) solo en memoria. */
function ponerEtapa(q, etapa, tocar = true) {
  const ahora = new Date().toISOString();
  q.etapa = etapa;
  if (tocar) q.ultimo_contacto = ahora;
  q.ganada_el = etapa === 'ganado' ? ahora : null;
  q.perdida_el = etapa === 'perdido' ? ahora : null;
}
// soloLocal: el servidor ya lo cambió y lo anotó (p. ej. al enviar por la función whatsapp-enviar)
function moverSola(q, etapa, motivo, tocar = true, soloLocal = false) {
  ponerEtapa(q, etapa, tocar);
  if (soloLocal) return;
  guardarEtapa(q);
  registrar(etapa === 'ganado' ? 'pago' : 'cotizacion', `Cotización #${q.numero} pasó sola a ${nombreEtapa(etapa)}`, `${contacto(q.contacto_id).nombre} · ${motivo}`);
}
/** ¿La cotización va antes de «etapa» (y no está perdida)? Las etapas automáticas nunca retroceden. */
const vaAntes = (q, etapa) => q.etapa !== 'perdido' && AVANCE.indexOf(q.etapa) < AVANCE.indexOf(etapa);
/** Lleva a «etapa» las cotizaciones abiertas del cliente que van antes (todas, o solo la más reciente). */
function avanzarCliente(contacto_id, etapa, motivo, todas = false, soloLocal = false) {
  const atras = D.cotizaciones.filter(q => q.contacto_id === contacto_id && vaAntes(q, etapa))
    .sort((a, b) => b.creada.localeCompare(a.creada));
  (todas ? atras : atras.slice(0, 1)).forEach(q => moverSola(q, etapa, motivo, true, soloLocal));
  return atras.length > 0;
}
/** Le escribiste por WhatsApp: sus cotizaciones en «Nuevo» pasan a «Contactado».
 *  soloLocal: el mensaje salió por la función whatsapp-enviar, que ya las movió y lo anotó en la base. */
export function escribioCliente(contacto_id, { soloLocal = false } = {}) {
  const movio = avanzarCliente(contacto_id, 'contactado', 'le escribiste por WhatsApp', true, soloLocal);
  if (movio) guardar();
  return movio;
}
/** Le enviaste la cotización: pasa a «Cotizado» (si ya iba más adelante, solo cuenta como contacto).
 *  soloLocal: salió por la función whatsapp-enviar, que ya la movió y lo anotó en la base. */
export function enviarCotizacion(qid, { soloLocal = false } = {}) {
  const q = D.cotizaciones.find(x => x.id === qid); if (!q) return;
  if (AVANCE.indexOf(q.etapa) < AVANCE.indexOf('cotizado') && q.etapa !== 'perdido') moverSola(q, 'cotizado', 'le enviaste la cotización', true, soloLocal);
  else { q.ultimo_contacto = new Date().toISOString(); if (!soloLocal) enSupabase(sb?.from('cotizaciones').update({ ultimo_contacto: q.ultimo_contacto }).eq('id', qid)); }
  guardar();
}
/** Al cargar la demostración: las que llevan 15 días sin respuesta pasan a «Perdido» (en un negocio real lo hace el servidor). */
function revisarSinRespuesta() {
  const limite = Date.now() - DIAS_PARA_PERDIDO * DIA;
  const viejas = D.cotizaciones.filter(q => ['contactado', 'cotizado'].includes(q.etapa) && new Date(q.ultimo_contacto).getTime() < limite);
  viejas.forEach(q => moverSola(q, 'perdido', `${Math.floor((Date.now() - new Date(q.ultimo_contacto)) / DIA)} días sin respuesta`, false));
  if (viejas.length) guardar();
}

// ---------- escrituras (en pantalla al instante; en Supabase por detrás) ----------
function registrar(tipo, titulo, detalle) {
  const a = { id: uuid(), tipo, titulo, detalle, fecha: new Date().toISOString() };
  D.actividad.push(a);
  enSupabase(sb?.from('actividad').insert({ id: a.id, negocio_id: nid(), tipo, titulo, detalle }));
}

/** Crear cliente. Devuelve el cliente, o { error } si ya existe uno con ese teléfono. */
export function crearContacto({ nombre, telefono, origen, nota }) {
  const ya = clientePorTelefono(telefono);
  if (ya) return { error: `Ya tienes a ${ya.nombre} con ese teléfono.` };
  const x = { id: uuid(), nombre, telefono, origen, nota, creado: new Date().toISOString() };
  D.contactos.push(x);
  const wa_id = waNumero(telefono) || null;
  const anotar = () => registrar(origen === 'WhatsApp' ? 'whatsapp' : 'web', 'Nuevo cliente', `${nombre} · ${origen}`);
  if (modo === 'real') {
    // la actividad se anota solo si el cliente de verdad quedó guardado
    sb.from('contactos').insert({ id: x.id, negocio_id: nid(), nombre, telefono, wa_id, origen, nota })
      .then(({ error }) => { if (error) throw error; anotar(); })
      .catch(e => enSupabase(Promise.reject(e)));
  } else anotar();
  guardar(); return x;
}
export function editarContacto(cid, { nombre, telefono, origen, nota }) {
  const x = D.contactos.find(c => c.id === cid); if (!x) return {};
  const ya = clientePorTelefono(telefono, cid);
  if (ya) return { error: `Ya tienes a ${ya.nombre} con ese teléfono.` };
  Object.assign(x, { nombre, telefono, origen, nota });
  enSupabase(sb?.from('contactos').update({ nombre, telefono, wa_id: waNumero(telefono) || null, origen, nota }).eq('id', cid));
  guardar(); return x;
}
/** Solo la nota del cliente (desde el chat y su ficha). */
/** El cliente vuelve a recibir recordatorios y seguimientos (lo había pedido dejar). */
export function quitarBaja(cid) {
  const x = D.contactos.find(c => c.id === cid); if (!x?.baja) return;
  x.baja = null;
  enSupabase(sb?.from('contactos').update({ baja: null }).eq('id', cid));
  guardar();
}
export function guardarNota(cid, nota) {
  const x = D.contactos.find(c => c.id === cid); if (!x || (x.nota || '') === nota) return;
  x.nota = nota;
  enSupabase(sb?.from('contactos').update({ nota }).eq('id', cid));
  guardar();
}
/** Avisa a la pantalla cuando la base asigna el número definitivo (cotización o factura). */
let alNumerar = () => {};
const guardando = new Map();   // cotización recién creada → promesa de que ya está en la base
export function cuandoNumere(fn) { alNumerar = fn; }
// Productos de una cotización o un cobro: lo que alimenta «¿Qué productos vendí?» (columna de la migración 022).
const conLineas = l => (Array.isArray(l) && l.length ? { lineas: l } : {});
export function crearCotizacion({ contacto_id, servicio, monto, lineas }) {
  // Número provisional (el siguiente del negocio); el definitivo lo pone la base y se actualiza al responder.
  const base = modo === 'real' ? (D.negocio.ultima_cotizacion || 0) : 119;
  const q = { id: uuid(), numero: Math.max(base, ...D.cotizaciones.map(x => x.numero || 0)) + 1, contacto_id, servicio, monto: +monto || 0, etapa: 'nuevo', creada: new Date().toISOString(), ultimo_contacto: new Date().toISOString(), ganada_el: null, ...conLineas(lineas) };
  D.cotizaciones.push(q);
  if (modo === 'real') {
    const listo = sinColumnasNuevas(f => sb.from('cotizaciones').insert(f).select('numero').single(),
      { id: q.id, negocio_id: nid(), contacto_id, servicio, monto: q.monto, ...conLineas(lineas) }, ['lineas'])
      .then(({ data, error }) => {
        if (error) throw error;
        const cambio = q.numero !== data.numero; q.numero = data.numero; D.negocio.ultima_cotizacion = Math.max(D.negocio.ultima_cotizacion || 0, data.numero);
        registrar('cotizacion', `Nueva cotización #${q.numero}`, `${contacto(contacto_id).nombre} · ${servicio}`);
        if (cambio) alNumerar();
      });
    guardando.set(q.id, listo.catch(() => {}));
    listo.catch(e => enSupabase(Promise.reject(e)));
  } else registrar('cotizacion', `Nueva cotización #${q.numero}`, `${contacto(contacto_id).nombre} · ${servicio}`);
  guardar(); return q;
}
export function editarCotizacion(qid, { servicio, monto, lineas }) {
  const q = D.cotizaciones.find(x => x.id === qid); if (!q) return;
  q.servicio = servicio; q.monto = +monto || 0;
  // lineas: undefined no las toca; vacías, las quita
  const cambios = { servicio, monto: q.monto };
  if (lineas !== undefined && (lineas.length || q.lineas?.length)) cambios.lineas = q.lineas = lineas.length ? lineas : null;
  enSupabase(sb && sinColumnasNuevas(c => sb.from('cotizaciones').update(c).eq('id', qid), cambios, ['lineas']));
  guardar();
}
export function moverCotizacion(qid, etapa) {
  const q = D.cotizaciones.find(x => x.id === qid); if (!q || q.etapa === etapa || !ETAPAS.some(e => e.id === etapa)) return;
  ponerEtapa(q, etapa);
  guardarEtapa(q);
  const nombre = ETAPAS.find(e => e.id === etapa).nombre;
  registrar(etapa === 'ganado' ? 'pago' : 'cotizacion', `Cotización #${q.numero} → ${nombre}`, `${contacto(q.contacto_id).nombre} · ${q.servicio}`); guardar();
}
export function marcarSeguimiento(qid) {
  const q = D.cotizaciones.find(x => x.id === qid); q.ultimo_contacto = new Date().toISOString();
  enSupabase(sb?.from('cotizaciones').update({ ultimo_contacto: q.ultimo_contacto }).eq('id', qid));
  registrar('seguimiento', 'Seguimiento enviado', `Cotización #${q.numero} · ${contacto(q.contacto_id).nombre}`); guardar();
}
/** Número de factura para mostrar: #0001, #0002… (cada negocio cuenta desde el 1, sin fin). */
export const numFactura = n => n ? '#' + String(n).padStart(4, '0') : '#…';
// el contador del negocio (incluye facturas anuladas, que no se muestran pero sí gastaron su número)
export const siguienteFactura = () => Math.max(D.negocio.ultimo_cobro || 0, ...D.cobros.map(cb => cb.numero || 0)) + 1;
/** Cotizaciones abiertas del cliente (para elegir a cuál va un cobro), la más reciente primero. */
export const cotizacionesAbiertas = contacto_id => D.cotizaciones.filter(q => q.contacto_id === contacto_id && !['ganado', 'perdido'].includes(q.etapa))
  .sort((a, b) => b.creada.localeCompare(a.creada));
/**
 * Crear cobro. Con cotizacion_id, esa cotización pasa a «Agendado» (y a «Ganado» cuando se pague);
 * sin ella, como siempre: la cotización abierta más reciente del cliente.
 */
export function crearCobro({ contacto_id, concepto, monto, vence, cotizacion_id, lineas }) {
  const q = cotizacion_id ? D.cotizaciones.find(x => x.id === cotizacion_id && x.contacto_id === contacto_id) : null;
  const cb = { id: uuid(), numero: siguienteFactura(), contacto_id, concepto, monto: +monto || 0, vence, estado: 'pendiente', pagado_el: null, creado: new Date().toISOString(), abonos: [], cotizacion_id: q?.id ?? null, ...conLineas(lineas) };
  D.cobros.push(cb);
  D.negocio.ultimo_cobro = Math.max(D.negocio.ultimo_cobro || 0, cb.numero);
  const anotar = () => registrar('cobro', `Nuevo cobro · factura ${numFactura(cb.numero)}`, `${contacto(contacto_id).nombre} · ${dineroTexto(cb.monto)}`);
  // En la base el número lo pone el servidor (así dos personas nunca sacan el mismo); se actualiza al responder.
  if (modo === 'real') {
    const fila = { id: cb.id, negocio_id: nid(), contacto_id, concepto, monto: cb.monto, vence, ...(q ? { cotizacion_id: q.id } : {}), ...conLineas(lineas) };
    // si la cotización se acaba de crear, primero tiene que estar en la base
    const listo = Promise.resolve(q && guardando.get(q.id))
      .then(() => sinColumnasNuevas(f => sb.from('cobros').insert(f).select('numero').single(), fila, ['lineas']))
      .then(r => (faltaColumna(r.error) && 'cotizacion_id' in fila   // base sin la 004: tampoco tiene la columna de la cotización
        ? sinColumnasNuevas(f => sb.from('cobros').insert(f).select('numero').single(), fila, ['lineas', 'cotizacion_id']) : r))
      .then(({ data, error }) => {
        if (error) throw error;
        const cambio = cb.numero !== data.numero; cb.numero = data.numero; D.negocio.ultimo_cobro = Math.max(D.negocio.ultimo_cobro || 0, data.numero);
        anotar(); if (cambio) alNumerar();
      });
    guardando.set(cb.id, listo.catch(() => {}));
    listo.catch(e => enSupabase(Promise.reject(e)));
  } else anotar();
  if (!q) avanzarCliente(contacto_id, 'agendado', 'registraste un cobro');
  else if (vaAntes(q, 'agendado')) moverSola(q, 'agendado', `registraste la factura ${numFactura(cb.numero)}`);
  guardar(); return cb;
}
/** ¿Se pueden guardar abonos y la forma de pago? (en una cuenta real, desde la migración 027) */
export const puedeAbonar = () => modo !== 'real' || !!D.conAbonos;
/** El pago se guarda con una función de la base: suma el abono sin pisar otro que llegue a la vez y, si ya cubre el total, lo marca pagado. */
function guardarAbono(cb, abono) {
  if (modo !== 'real') return;
  enSupabase(Promise.resolve(guardando.get(cb.id)).then(() => sb.rpc('registrar_abono', { p_cobro: cb.id, p_abono: abono })));
}
const nuevoAbono = (monto, metodo, fecha, nota) => ({ monto, metodo, fecha, ...(nota ? { nota: String(nota).trim().slice(0, 200) } : {}) });
const soltarComprobante = cid => D.conversaciones.forEach(c => { if (c.espera_comprobante === cid) { c.espera_comprobante = null; c.espera_desde = null; } });

/** Marcar pagado. Devuelve true si además una cotización del cliente pasó sola a «Ganado».
 *  pagado_el: el servidor ya guardó el pago («Confirmar pago», función whatsapp-enviar): aquí solo se anota.
 *  metodo, nota y fecha: cómo y cuándo pagó (quedan como el último pago del cobro). */
let ultimoPago = null;   // para «Deshacer»: el cobro, sus pagos y cómo estaban las cotizaciones del cliente
export function marcarPagado(cid, { pagado_el = null, metodo = '', nota = '', fecha = '' } = {}) {
  const cb = D.cobros.find(x => x.id === cid); if (!cb || cb.estado === 'pagado') return false;
  ultimoPago = { cid, abonos: abonosDe(cb).slice(), cotizaciones: D.cotizaciones.filter(q => q.contacto_id === cb.contacto_id).map(q => ({ id: q.id, etapa: q.etapa, ultimo_contacto: q.ultimo_contacto, ganada_el: q.ganada_el, perdida_el: q.perdida_el ?? null })) };
  const resto = saldo(cb), cuando = pagado_el || fecha || new Date().toISOString();
  const abono = puedeAbonar() && resto > 0 && (metodo || nota || abonosDe(cb).length) ? nuevoAbono(resto, metodo, cuando, nota) : null;
  if (abono) cb.abonos = [...abonosDe(cb), abono];
  cb.estado = 'pagado'; cb.pagado_el = cuando;
  if (abono) guardarAbono(cb, abono);
  else if (!pagado_el) enSupabase(sb?.from('cobros').update({ estado: 'pagado', pagado_el: cb.pagado_el }).eq('id', cid));
  // el chat ya no espera el comprobante de este cobro
  soltarComprobante(cid);
  registrar('pago', `Pago registrado · factura ${numFactura(cb.numero)}`, `${contacto(cb.contacto_id).nombre} · ${dineroTexto(resto || cb.monto)}`);
  // con su cotización elegida, esa pasa a Ganado; si no, la abierta más reciente del cliente
  const q = cb.cotizacion_id && D.cotizaciones.find(x => x.id === cb.cotizacion_id);
  let movio;
  if (q) { movio = q.etapa !== 'ganado'; if (movio) moverSola(q, 'ganado', `pagó ${dineroTexto(cb.monto)}`); }
  else movio = avanzarCliente(cb.contacto_id, 'ganado', `pagó ${dineroTexto(cb.monto)}`);
  guardar(); return movio;
}
/** Un abono: entra una parte y el cobro sigue abierto. Si cubre lo que falta, es un pago completo. */
export function registrarAbono(cid, { monto, metodo = '', nota = '', fecha = '' }) {
  const cb = D.cobros.find(x => x.id === cid);
  if (!cb || cb.estado === 'pagado') return { error: 'Ese cobro ya no está por cobrar.' };
  if (!puedeAbonar()) return { error: 'Todavía no se pueden guardar abonos en tu cuenta.' };
  const n = Math.round(Number(monto) * 100) / 100;
  if (!(n > 0)) return { error: 'Escribe cuánto te abonó.' };
  if (n > saldo(cb)) return { error: `Solo faltan ${dineroTexto(saldo(cb))} de este cobro.` };
  if (n === saldo(cb)) return { completo: true, movio: marcarPagado(cid, { metodo, nota, fecha }) };
  ultimoPago = { cid, abonos: abonosDe(cb).slice(), cotizaciones: [] };
  const abono = nuevoAbono(n, metodo, fecha || new Date().toISOString(), nota);
  cb.abonos = [...abonosDe(cb), abono];
  if (cb.estado === 'por_confirmar') Object.assign(cb, { estado: 'pendiente', comprobante_recibido: null });
  soltarComprobante(cid);
  guardarAbono(cb, abono);
  registrar('pago', `Abono registrado · factura ${numFactura(cb.numero)}`, `${contacto(cb.contacto_id).nombre} · ${dineroTexto(n)} · restan ${dineroTexto(saldo(cb))}`);
  guardar(); return { ok: true, resto: saldo(cb) };
}
/** El cobro vuelve a pendiente (en pantalla y en la base), con los pagos que le quedan. */
function volverAPendiente(cb, detalle, abonos) {
  cb.estado = 'pendiente'; cb.pagado_el = null; cb.abonos = abonos;
  enSupabase(sb?.from('cobros').update({ estado: 'pendiente', pagado_el: null, ...(puedeAbonar() ? { abonos } : {}) }).eq('id', cb.id));
  registrar('cobro', `Pago deshecho · factura ${numFactura(cb.numero)}`, `${contacto(cb.contacto_id).nombre} · ${detalle}`);
}
/** Deshace el último «Pagado» o abono: el cobro queda como estaba y sus cotizaciones en la etapa que tenían. */
export function deshacerPago() {
  const u = ultimoPago; ultimoPago = null; if (!u) return;
  const cb = D.cobros.find(x => x.id === u.cid); if (!cb) return;
  if (cb.estado === 'pagado') volverAPendiente(cb, 'vuelve a pendiente', u.abonos);
  else {   // era un abono
    cb.abonos = u.abonos;
    enSupabase(Promise.resolve(guardando.get(cb.id)).then(() => sb?.from('cobros').update({ abonos: u.abonos }).eq('id', cb.id)));
    registrar('cobro', `Abono deshecho · factura ${numFactura(cb.numero)}`, contacto(cb.contacto_id).nombre);
  }
  u.cotizaciones.forEach(antes => {
    const q = D.cotizaciones.find(x => x.id === antes.id); if (!q || q.etapa === antes.etapa) return;
    Object.assign(q, antes);
    guardarEtapa(q);
  });
  guardar();
}
/**
 * «Marcar pendiente» un cobro ya pagado (se marcó por error o el pago no entró). Si es el último pago, es
 * lo mismo que «Deshacer». Si no, su cotización (si tiene una elegida y no le queda otro cobro pagado) vuelve
 * de Ganado a Agendado. Sin cotización elegida, las etapas no se tocan (no se sabe cuál fue).
 */
export function marcarPendiente(cid) {
  if (ultimoPago?.cid === cid) return deshacerPago();
  const cb = D.cobros.find(x => x.id === cid); if (!cb || cb.estado !== 'pagado') return;
  // se quita el pago que lo cerró; los abonos de antes se quedan
  const pagos = abonosDe(cb);
  volverAPendiente(cb, 'se marcó pendiente', abonado(cb) >= cb.monto ? pagos.slice(0, -1) : pagos);
  const q = cb.cotizacion_id && D.cotizaciones.find(x => x.id === cb.cotizacion_id);
  if (q && q.etapa === 'ganado' && !D.cobros.some(x => x.cotizacion_id === q.id && x.estado === 'pagado')) moverSola(q, 'agendado', `su factura ${numFactura(cb.numero)} volvió a pendiente`);
  guardar();
}
/** Anular un cobro (error de tipeo, se canceló el trabajo). Su número de factura no se vuelve a usar.
 *  Si su cotización estaba en «Agendado» y ya no le queda ningún cobro, vuelve a «Cotizado». */
export function anularCobro(cid) {
  const cb = D.cobros.find(x => x.id === cid); if (!cb) return;
  D.cobros = D.cobros.filter(x => x.id !== cid);
  if (ultimoPago?.cid === cid) ultimoPago = null;
  D.negocio.ultimo_cobro = Math.max(D.negocio.ultimo_cobro || 0, cb.numero || 0);
  enSupabase(sb?.from('cobros').update({ estado: 'anulado' }).eq('id', cid));
  registrar('cobro', `Cobro anulado · factura ${numFactura(cb.numero)}`, `${contacto(cb.contacto_id).nombre} · ${dineroTexto(cb.monto)}`);
  const q = cb.cotizacion_id && D.cotizaciones.find(x => x.id === cb.cotizacion_id);
  if (q && q.etapa === 'agendado' && !D.cobros.some(x => x.cotizacion_id === q.id)) moverSola(q, 'cotizado', `se anuló la factura ${numFactura(cb.numero)}`);
  guardar();
}
/**
 * «Confirmar pago»: el cobro queda pagado (su cotización pasa a Ganado, como con «Pagado») y se le avisa al cliente
 * por WhatsApp. En la cuenta real lo hace la función whatsapp-enviar (accion confirmar_pago): si el aviso no sale,
 * el pago queda confirmado igual. En la demostración se simula en el chat.
 * Devuelve { ok, movio, avisado, plantilla, aviso, conversacion_id } o { error }.
 */
export async function confirmarPago(cid, pago = {}) {
  const cb = D.cobros.find(x => x.id === cid);
  if (!cb) return { error: 'No encontramos ese cobro.' };
  if (cb.estado === 'pagado') return { error: 'Ese cobro ya está pagado.' };
  const gracias = textoPagoRecibido(cb);   // antes de marcarlo: lo que faltaba por pagar
  if (modo === 'demo') {
    const movio = marcarPagado(cid, pago);
    const conv = anotarEnChat(null, cb.contacto_id, { texto: gracias, tipo: 'text' });
    guardar();
    return { ok: true, movio, avisado: true, conversacion_id: conv.id };
  }
  await guardando.get(cid);
  const r = await llamar('whatsapp-enviar', { accion: 'confirmar_pago', cobro_id: cid });
  if (!r.ok) return { error: errorDeEnvio(r, 'No se pudo confirmar el pago. Inténtalo otra vez.') };
  // ya estaba pagado (otra persona o pestaña): se trae lo que hay en la base
  if (r.ya_pagado) { await cargarReal(); return { ok: true, ya_pagado: true, avisado: false, aviso: r.aviso }; }
  const movio = marcarPagado(cid, { ...pago, pagado_el: r.pagado_el || new Date().toISOString() });
  if (r.avisado) anotarEnChat(r.conversacion_id, cb.contacto_id, { texto: r.texto ?? gracias, tipo: r.plantilla ? 'template' : 'text' });
  return { ok: true, movio, avisado: !!r.avisado, plantilla: !!r.plantilla, conversacion_id: r.conversacion_id,
    aviso: r.avisado ? '' : (ERRORES_META[r.meta_code] || r.aviso || 'No se pudo enviar el mensaje por WhatsApp.') };
}

/**
 * «No corresponde»: el comprobante no sirve. El cobro vuelve a pendiente (el archivo se queda) y, dentro de las 24 h,
 * se le pide otra foto al cliente y el chat vuelve a esperar el comprobante; fuera de las 24 h, solo se marca.
 * Devuelve { ok, avisado, fuera24h, aviso, conversacion_id } o { error }.
 */
export async function rechazarComprobante(cid) {
  const cb = D.cobros.find(x => x.id === cid);
  if (!cb || cb.estado !== 'por_confirmar') return { error: 'Ese cobro no tiene un comprobante por confirmar.' };
  const anotar = avisado => registrar('cobro', `Comprobante no corresponde · factura ${numFactura(cb.numero)}`,
    `${contacto(cb.contacto_id).nombre} · ${avisado ? 'le pedimos otra foto' : 'vuelve a pendiente'}`);
  const esperar = conv => { if (conv) { conv.espera_comprobante = cid; conv.espera_desde = new Date().toISOString(); } };
  if (modo === 'demo') {
    cb.estado = 'pendiente'; cb.comprobante_recibido = null;
    const conv = anotarEnChat(null, cb.contacto_id, { texto: textoOtraFoto(cb), tipo: 'text' });
    esperar(conv); anotar(true); guardar();
    return { ok: true, avisado: true, conversacion_id: conv.id };
  }
  const r = await llamar('whatsapp-enviar', { accion: 'rechazar_comprobante', cobro_id: cid });
  if (!r.ok) {
    if (r.codigo === 'sin_comprobante') await cargarReal();   // cambió mientras tanto: se trae lo que hay
    return { error: errorDeEnvio(r, 'No se pudo marcar el comprobante. Inténtalo otra vez.') };
  }
  cb.estado = 'pendiente'; cb.comprobante_recibido = null;
  anotar(!!r.avisado);
  if (r.avisado) esperar(anotarEnChat(r.conversacion_id, cb.contacto_id, { texto: r.texto ?? textoOtraFoto(cb), tipo: 'text' }));
  return { ok: true, avisado: !!r.avisado, fuera24h: !!r.fuera24h, conversacion_id: r.conversacion_id,
    aviso: r.avisado ? '' : (ERRORES_META[r.meta_code] || r.aviso || 'No se pudo enviar el mensaje por WhatsApp.') };
}

/**
 * Enlace para ver un comprobante: en la cuenta real, un enlace firmado de Storage que dura 10 minutos (el bucket es
 * privado: solo los miembros del negocio pueden pedirlo); en la demostración, la imagen de ejemplo.
 * Devuelve { url, pdf } o { error }.
 */
export async function urlComprobante(ruta) {
  if (!ruta) return { error: 'No hay comprobante.' };
  if (modo !== 'real') return /^data:image\//.test(ruta) ? { url: ruta, pdf: false } : { error: 'No se pudo abrir el comprobante.' };
  const { data, error } = await sb.storage.from('comprobantes').createSignedUrl(ruta, 600);
  if (error || !data?.signedUrl) {
    console.error('[portal] comprobante', error);
    if (await revisarSesion(error)) return { error: 'Tu sesión venció. Vuelve a entrar.' };
    return { error: 'No se pudo abrir el comprobante. Inténtalo otra vez.' };
  }
  return { url: data.signedUrl, pdf: /\.pdf$/i.test(ruta) };
}

/** Montos para textos: con centavos solo si los tiene ($49.99, $650). */
export const dineroTexto = n => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(+n) ? 0 : 2, maximumFractionDigits: 2 });
export function marcarRecordatorio(cid) {
  const cb = D.cobros.find(x => x.id === cid);
  cb.recordado_el = new Date().toISOString();
  sb?.from('cobros').update({ recordado_el: cb.recordado_el }).eq('id', cid).then(() => {});   // sin la migración 024 no pasa nada
  registrar('cobro', 'Recordatorio de pago', `${contacto(cb.contacto_id).nombre} · ${estadoCobro(cb).texto.toLowerCase()}`); guardar();
}
export function alternarAutomatizacion(aid) {
  const a = D.automatizaciones.find(x => x.id === aid); a.activa = !a.activa;
  enSupabase(sb?.from('automatizaciones').upsert({ negocio_id: nid(), clave: aid, activa: a.activa, canal: a.canal }));
  guardar(); return a;
}
export function guardarBot(b) {
  D.bot = normalizarBot(b);
  enSupabase(sb && sinColumnasNuevas(d => sb.from('bots').upsert(d), { negocio_id: nid(), ...D.bot, actualizado: new Date().toISOString() }, ['modo', 'info_ia', 'conocimiento', 'flujo']));
  guardar(); return D.bot;
}
export function agregarPago({ tipo, titulo, detalle }) {
  const p = { id: uuid(), tipo, titulo, detalle, orden: D.pagos.length };
  D.pagos.push(p);
  enSupabase(sb?.from('metodos_pago').insert({ ...p, negocio_id: nid() }));
  guardar(); return p;
}
/** Cambiar el tipo, el nombre o lo que ve el cliente de una forma de pago (misma fila, mismo orden). */
export function editarPago(pid, { tipo, titulo, detalle }) {
  const p = D.pagos.find(x => x.id === pid); if (!p) return null;
  Object.assign(p, { tipo, titulo, detalle });
  enSupabase(sb?.from('metodos_pago').update({ tipo, titulo, detalle }).eq('id', pid));
  guardar(); return p;
}
/** Subir (-1) o bajar (+1) una forma de pago: es el orden en que salen en el bot y en los cobros. */
export function moverPago(pid, dir) {
  const i = D.pagos.findIndex(x => x.id === pid), j = i + dir;
  if (i < 0 || j < 0 || j >= D.pagos.length) return false;
  [D.pagos[i], D.pagos[j]] = [D.pagos[j], D.pagos[i]];
  // se guarda el orden de todas (las de antes podían tener números repetidos o con huecos)
  D.pagos.forEach((x, k) => {
    if (x.orden === k) return;
    x.orden = k;
    enSupabase(sb?.from('metodos_pago').update({ orden: k }).eq('id', x.id));
  });
  guardar(); return true;
}
/** Quitar una forma de pago. Devuelve lo que se quitó (para «Deshacer» con restaurarPago). */
export function quitarPago(pid) {
  const pos = D.pagos.findIndex(p => p.id === pid); if (pos < 0) return null;
  const [p] = D.pagos.splice(pos, 1);
  enSupabase(sb?.from('metodos_pago').delete().eq('id', pid));
  guardar(); return { p, pos };
}
/** «Deshacer» de quitarPago: vuelve a su lugar, con el mismo id y orden. */
export function restaurarPago({ p, pos }) {
  if (D.pagos.some(x => x.id === p.id)) return;
  D.pagos.splice(Math.min(pos, D.pagos.length), 0, p);
  enSupabase(sb?.from('metodos_pago').insert({ ...p, negocio_id: nid() }));
  guardar();
}
export function actualizarNegocio(campos) {
  const limpio = Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, String(v ?? '').trim()]));
  if (!limpio.nombre) delete limpio.nombre;   // el negocio nunca queda sin nombre
  Object.assign(D.negocio, limpio);
  const { nombre, dueno, correo, telefono } = D.negocio;
  enSupabase(sb?.from('negocios').update({ nombre, dueno, correo, telefono }).eq('id', nid()));
  guardar();
}
