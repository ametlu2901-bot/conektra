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

// ------------------------------------------------------------------ la ayuda de cada tema: qué se pregunta y un ejemplo
const EJEMPLOS = {
  comida: { productos: ['Desayuno completo — $6.50', 'Café con leche — $2', 'Pastel de chocolate (8 porciones) — $28'], preguntas: '¿Se puede pedir por encargo? — Sí, con 2 días de anticipación.', memoria: 'Los pasteles se piden con 2 días de anticipación y 50 % de abono.' },
  salud: { productos: ['Consulta general — $30', 'Limpieza dental — $45', 'Control de seguimiento — $20'], preguntas: '¿Aceptan seguro? — Sí, trae tu carné y una identificación.', memoria: 'Las citas se cancelan con 24 horas de anticipación.' },
  belleza: { productos: ['Corte de cabello — $15', 'Barba — $8', 'Corte y barba — $20'], preguntas: '¿Atienden sin cita? — Sí, según haya turno.', memoria: 'Para apartar hora se pide un abono de $5.' },
  tienda: { productos: ['Camisa de algodón — $18', 'Jean clásico — $32', 'Gorra bordada — $12'], preguntas: '¿Aceptan cambios? — Sí, hasta 7 días con la factura.', memoria: '2x1 en gorras los viernes.' },
  otro: { productos: ['Servicio básico — $25', 'Paquete completo — $60', 'Visita a domicilio — $10'], preguntas: '¿Con cuánta anticipación hay que pedir? — Con un día.', memoria: 'Para apartar fecha se pide un abono del 50 %.' },
  servicios: { productos: ['Instalación de aire acondicionado — $85', 'Mantenimiento — $35', 'Revisión a domicilio — $15'], preguntas: '¿Dan garantía? — Sí, 3 meses por el trabajo.', memoria: 'La visita se agenda con un día de anticipación.' },
};
const EJ_COMUNES = {
  sucursales: ['Lunes a sábado, 8 a. m. a 6 p. m.', 'Calle 50, local 4, frente al parque (o «solo por WhatsApp»)'],
  delivery: ['Zonas: toda la ciudad y San Miguelito', 'Costo: $3.50, gratis desde $30', 'Tiempo: 45 a 60 minutos'],
  pagos: ['Yappy al 6000-0000', 'Transferencia ACH (banco y cuenta)', 'Efectivo al recibir'],
};
const PREGUNTA = {
  productos: ['¿Qué productos o servicios ofreces?', 'Escribe cada uno con su precio. Con esto el bot contesta cuánto cuesta y arma cotizaciones.'],
  sucursales: ['¿Cuándo atiendes y dónde estás?', 'El bot lo usa cuando preguntan por el horario o cómo llegar.'],
  delivery: ['¿Haces entregas a domicilio?', 'Si haces, dile a qué zonas, cuánto cuesta y cuánto demora.'],
  pagos: ['¿Cómo te pueden pagar?', 'El bot manda estas formas de pago cuando el cliente las pide.'],
  preguntas: ['¿Qué te preguntan siempre?', 'Escribe la pregunta y la respuesta tal como la dirías tú.'],
  memoria: ['¿Alguna regla, promoción o dato más?', 'Anticipos, garantías, ofertas con fecha… Puedes dejarlo vacío.'],
};
/** Lo que se muestra al abrir un tema: la pregunta, para qué sirve y un ejemplo según el tipo de negocio. */
export function guiaTema(id, giro = '') {
  const [pregunta, ayuda] = PREGUNTA[id] ?? ['', ''];
  const E = EJEMPLOS[giro] ?? EJEMPLOS.belleza;
  const e = EJ_COMUNES[id] ?? E[id] ?? [];
  return { pregunta, ayuda, ejemplo: Array.isArray(e) ? e : [e] };
}
