// «Lo que sabe tu bot»: la lista de temas del modo con IA (qué tiene cada uno y qué falta), preguntas frecuentes
// sugeridas y con qué probarlo. Sin pantalla, para probarlo solo; se dibuja en bot-flujo.js.

export const GIROS = [['comida', 'Comida'], ['salud', 'Salud'], ['belleza', 'Belleza'], ['tienda', 'Tienda'], ['servicios', 'Servicios'], ['otro', 'Otro']];
const FRECUENTES = {
  comida: ['¿Tienen opciones sin gluten o vegetarianas?', '¿Se puede pedir por encargo?', '¿Hacen pedidos para eventos?'],
  salud: ['¿Cómo agendo una cita?', '¿Cuánto dura la cita?', '¿Aceptan seguro?'],
  belleza: ['¿Cómo aparto una cita?', '¿Piden abono para reservar?', '¿Atienden sin cita?'],
  tienda: ['¿Aceptan cambios o devoluciones?', '¿Envían al interior?', '¿Tienen local para verlo?'],
  servicios: ['¿Cómo pido una cotización?', '¿Con cuánta anticipación se agenda?', '¿Dan factura?'],
  otro: ['¿Tienen estacionamiento?', '¿Dan factura?', '¿Con cuánta anticipación hay que pedir?'],
};
const lleno = v => String(v ?? '').trim().length > 0;

const unos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
/** Los temas, en orden. listo: ya lo sabe. resumen: lo que sabe (o qué falta). opcional: no cuenta para el avance. */
/** @param {any} K @param {{ pagos?: string[], info?: string }} [datos] */
export function temas(K, { pagos = [], info = '' } = {}) {
  const prods = (K.productos ?? []).filter(p => lleno(p.nombre));
  const sinPrecio = prods.filter(p => !lleno(p.precio)).length;
  const sucs = (K.sucursales ?? []).filter(s => lleno(s.horario) || lleno(s.direccion));
  const preg = (K.preguntas ?? []).filter(q => lleno(q.pregunta) && lleno(q.respuesta)).length;
  const mem = (K.memoria ?? []).filter(m => lleno(m.texto)).length;
  const d = K.delivery ?? {};
  const tema = (id, nombre, resumen, falta, opcional = false) => ({ id, nombre, listo: !!resumen, resumen: resumen || falta, opcional });
  return [
    tema('productos', 'Qué vendes y precios',
      prods.length ? `${prods.slice(0, 2).map(p => p.nombre.trim()).join(', ')}${prods.length > 2 ? ` y ${prods.length - 2} más` : ''}${sinPrecio ? ` · ${sinPrecio} sin precio` : ''}` : '',
      'Falta: qué vendes y a cuánto'),
    tema('sucursales', 'Horario y dirección',
      sucs.length ? `${(sucs[0].horario || sucs[0].direccion).trim()}${sucs.length > 1 ? ` · ${unos(sucs.length, 'sucursal', 'sucursales')}` : ''}` : '',
      'Falta: cuándo atiendes y dónde estás'),
    tema('delivery', 'Entregas',
      d.hay === true ? `Sí haces entregas${lleno(d.zonas) ? ` · ${d.zonas.trim()}` : ''}` : d.hay === false ? 'No haces entregas' : '',
      'Falta: dinos si haces entregas'),
    tema('pagos', 'Cómo te pagan', pagos.join(', '), 'Falta: tus formas de pago'),
    tema('preguntas', 'Preguntas frecuentes', preg ? unos(preg, 'respuesta guardada', 'respuestas guardadas') : '', 'Falta: lo que más te preguntan'),
    tema('memoria', 'Reglas, promociones y otros datos',
      [mem && unos(mem, 'regla o dato', 'reglas y datos'), lleno(info) && 'otros datos'].filter(Boolean).join(' · '),
      'Opcional: anticipos, garantías, ofertas…', true),
  ];
}
export const frecuentes = K => (FRECUENTES[K.giro] ?? FRECUENTES.otro)
  .filter(p => !(K.preguntas ?? []).some(q => q.pregunta.trim().toLowerCase() === p.toLowerCase()));

/** Preguntas para probar el bot, sacadas de lo que ya le enseñaron. */
export function preguntasDePrueba(K, hayPagos = false) {
  const p = (K.productos ?? []).find(x => lleno(x.nombre));
  const q = (K.preguntas ?? []).find(x => lleno(x.pregunta));
  const lista = [
    p ? `¿Cuánto cuesta ${p.nombre.trim()}?` : '¿Cuánto cuesta?',
    '¿Hasta qué hora abren?',
    K.delivery?.hay != null ? '¿Hacen entregas?' : '',
    hayPagos ? '¿Cómo puedo pagar?' : '',
    q ? q.pregunta.trim() : '',
  ].filter(Boolean);
  return [...new Set(lista)].slice(0, 4);
}
