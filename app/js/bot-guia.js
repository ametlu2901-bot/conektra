// «Lo que sabe tu bot»: la lista de temas del modo con IA (qué tiene cada uno y qué falta), preguntas frecuentes
// sugeridas y con qué probarlo. Sin pantalla, para probarlo solo; se dibuja en bot-flujo.js.

export const GIROS = [['comida', 'Comida'], ['salud', 'Salud'], ['belleza', 'Belleza'], ['tienda', 'Tienda'], ['servicios', 'Servicios'], ['otro', 'Otro']];
/** El ejemplo del cuadro «¿A qué se dedica tu negocio?», según el tipo que se toque. */
export const EJEMPLO_GIRO = {
  comida: 'Ej.: Tengo una cafetería. Abrimos de lunes a viernes de 8 a 5 y el café cuesta $3.',
  salud: 'Ej.: Somos un consultorio dental. Atendemos con cita de lunes a sábado y la limpieza cuesta $40.',
  belleza: 'Ej.: Tengo un salón de belleza. El corte cuesta $15 y las uñas $20. Se aparta con cita.',
  tienda: 'Ej.: Vendo ropa en línea. Las camisetas cuestan $12 y envío a todo el país por $5.',
  servicios: 'Ej.: Arreglamos aires acondicionados. La revisión cuesta $25 y agendamos de lunes a sábado.',
  otro: 'Ej.: Qué vendes o qué haces, cuánto cuesta y en qué horario atiendes.',
};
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
const recorte = (t, n = 70) => { t = String(t ?? '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
/** Los temas, en orden. listo: ya lo sabe (o no aplica). estado: configurado, revisar, sin (configurar), opcional o
    noaplica. resumen: lo que sabe (o para qué es). opcional: no cuenta para el avance. nuevas: recién importadas. */
/** @param {any} K @param {{ pagos?: string[], info?: string, nuevas?: Set<string>, hoy?: string }} [datos] */
export function temas(K, { pagos = [], info = '', nuevas = new Set(), hoy = '' } = {}) {
  const prods = (K.productos ?? []).filter(p => lleno(p.nombre));
  const sinPrecio = prods.filter(p => !lleno(p.precio)).length;
  const sucs = (K.sucursales ?? []).filter(s => lleno(s.horario) || lleno(s.direccion));
  const preg = (K.preguntas ?? []).filter(q => lleno(q.pregunta) && lleno(q.respuesta)).length;
  const mem = (K.memoria ?? []).filter(m => lleno(m.texto));
  const garantias = mem.filter(m => m.tipo === 'garantia');
  const promos = mem.filter(m => m.tipo === 'promocion'), reglas = mem.filter(m => m.tipo === 'regla');
  const datos = mem.filter(m => !['garantia', 'promocion', 'regla'].includes(m.tipo));
  const vencidas = hoy ? promos.filter(m => lleno(m.vence) && m.vence < hoy).length : 0;
  const d = K.delivery ?? {};
  const noAplica = K.noAplica ?? [];
  const tema = (id, nombre, desc, resumen, { opcional = false, revisar = '', no = '' } = {}) => {
    const estado = !resumen && no ? 'noaplica' : revisar ? 'revisar' : resumen ? (nuevas.has(id) ? 'revisar' : 'configurado') : opcional ? 'opcional' : 'sin';
    return { id, nombre, desc, opcional, listo: !!(resumen || no), estado, nuevo: nuevas.has(id),
      resumen: resumen ? (revisar ? `${resumen} · ${revisar}` : resumen) : no || desc };
  };
  return [
    tema('productos', 'Productos y precios', 'Lo que vendes y a cuánto.',
      prods.length ? `${prods.slice(0, 2).map(p => p.nombre.trim()).join(', ')}${prods.length > 2 ? ` y ${prods.length - 2} más` : ''}` : '',
      { revisar: sinPrecio ? `${sinPrecio} sin precio` : '' }),
    tema('sucursales', 'Horario y dirección', 'Cuándo atiendes y dónde estás.',
      sucs.length ? `${(sucs[0].horario || sucs[0].direccion).trim()}${sucs.length > 1 ? ` · ${unos(sucs.length, 'sucursal', 'sucursales')}` : ''}` : ''),
    tema('delivery', 'Entregas', 'Si llevas a domicilio, a dónde y cuánto cuesta.',
      d.hay === true ? `Sí haces entregas${lleno(d.zonas) ? ` · ${d.zonas.trim()}` : ''}` : '',
      { no: d.hay === false ? 'No ofreces entregas' : '' }),
    tema('pagos', 'Formas de pago', 'Cómo te pueden pagar.', pagos.join(', '),
      { no: noAplica.includes('pagos') ? 'No das formas de pago por el chat' : '' }),
    tema('preguntas', 'Preguntas frecuentes', 'Lo que te preguntan siempre.', preg ? unos(preg, 'respuesta guardada', 'respuestas guardadas') : '', { opcional: true }),
    tema('garantias', 'Garantías y devoluciones', 'Cambios, garantías y reembolsos.',
      garantias.length ? recorte(garantias[0].texto) + (garantias.length > 1 ? ` · ${garantias.length - 1} más` : '') : '',
      { opcional: true, no: noAplica.includes('garantias') ? 'No manejas garantías ni devoluciones' : '' }),
    tema('promos', 'Promociones y condiciones', 'Ofertas, abonos, anticipación y otras condiciones.',
      [promos.length && unos(promos.length, 'promoción', 'promociones'), reglas.length && unos(reglas.length, 'condición', 'condiciones')].filter(Boolean).join(' · '),
      { opcional: true, revisar: vencidas ? unos(vencidas, 'vencida', 'vencidas') : '', no: noAplica.includes('promos') ? 'No tienes promociones ni condiciones' : '' }),
    tema('memoria', 'Otros datos', 'Cualquier otra cosa que deba saber.',
      [datos.length && unos(datos.length, 'dato', 'datos'), lleno(info) && 'notas escritas'].filter(Boolean).join(' · '), { opcional: true }),
  ];
}
export const frecuentes = K => (FRECUENTES[K.giro] ?? FRECUENTES.otro)
  .filter(p => !(K.preguntas ?? []).some(q => q.pregunta.trim().toLowerCase() === p.toLowerCase()));

/** Preguntas para probar el bot, sacadas de lo que ya le enseñaron. */
export function preguntasDePrueba(K, hayPagos = false) {
  const p = (K.productos ?? []).find(x => lleno(x.nombre));
  const q = (K.preguntas ?? []).find(x => lleno(x.pregunta));
  const sucs = K.sucursales ?? [], mem = (K.memoria ?? []).filter(m => lleno(m.texto));
  const lista = [
    p ? `¿Cuánto cuesta ${p.nombre.trim()}?` : '',
    sucs.some(s => lleno(s.horario)) ? '¿Hasta qué hora abren?' : '',
    K.delivery?.hay != null ? '¿Hacen entregas?' : '',
    hayPagos ? '¿Cómo puedo pagar?' : '',
    sucs.some(s => lleno(s.direccion)) ? '¿Dónde están?' : '',
    mem.some(m => m.tipo === 'promocion') ? '¿Tienen alguna promoción?' : '',
    mem.some(m => m.tipo === 'garantia') ? '¿Puedo devolver o cambiar algo?' : '',
    q ? q.pregunta.trim() : '',
  ].filter(Boolean);
  // sin nada todavía: lo primero que pregunta cualquiera
  return lista.length ? [...new Set(lista)].slice(0, 5) : ['¿Cuánto cuesta?', '¿Hasta qué hora abren?'];
}

// ------------------------------------------------------------------ la ayuda de cada tema: qué se pregunta y un ejemplo
const EJEMPLOS = {
  comida: { productos: ['Desayuno completo — $6.50', 'Café con leche — $2', 'Pastel de chocolate (8 porciones) — $28'], preguntas: '¿Se puede pedir por encargo? — Sí, con 2 días de anticipación.' },
  salud: { productos: ['Consulta general — $30', 'Limpieza dental — $45', 'Control de seguimiento — $20'], preguntas: '¿Aceptan seguro? — Sí, trae tu carné y una identificación.' },
  belleza: { productos: ['Corte de cabello — $15', 'Barba — $8', 'Corte y barba — $20'], preguntas: '¿Atienden sin cita? — Sí, según haya turno.' },
  tienda: { productos: ['Camisa de algodón — $18', 'Jean clásico — $32', 'Gorra bordada — $12'], preguntas: '¿Aceptan cambios? — Sí, hasta 7 días con la factura.' },
  otro: { productos: ['Servicio básico — $25', 'Paquete completo — $60', 'Visita a domicilio — $10'], preguntas: '¿Con cuánta anticipación hay que pedir? — Con un día.' },
  servicios: { productos: ['Instalación de aire acondicionado — $85', 'Mantenimiento — $35', 'Revisión a domicilio — $15'], preguntas: '¿Dan garantía? — Sí, 3 meses por el trabajo.' },
};
const EJ_COMUNES = {
  garantias: ['Cambios hasta 7 días con la factura', 'Garantía de 3 meses por el trabajo'],
  promos: ['2x1 los martes, hasta el 31 de enero', 'Para apartar fecha se pide un abono del 50 %'],
  memoria: ['Tenemos estacionamiento para clientes', 'Damos factura fiscal'],
  sucursales: ['Lunes a sábado, 8 a. m. a 6 p. m.', 'Calle 50, local 4, frente al parque (o «solo por WhatsApp»)'],
  delivery: ['Zonas: toda la ciudad y San Miguelito', 'Costo: $3.50, gratis desde $30', 'Tiempo: 45 a 60 minutos'],
  pagos: ['Yappy al 6000-0000', 'Transferencia ACH (banco y cuenta)', 'Efectivo al recibir'],
};
const PREGUNTA = {
  garantias: ['¿Qué pasa si algo sale mal?', 'Plazos para cambios, garantías y reembolsos.'],
  promos: ['¿Tienes promociones o condiciones?', 'Ofertas con su fecha, abonos, anticipación, cancelaciones.'],
  productos: ['¿Qué productos o servicios ofreces?', 'Escribe cada uno con su precio. Con esto el bot contesta cuánto cuesta y arma cotizaciones.'],
  sucursales: ['¿Cuándo atiendes y dónde estás?', 'El bot lo usa cuando preguntan por el horario o cómo llegar.'],
  delivery: ['¿Haces entregas a domicilio?', 'Si haces, dile a qué zonas, cuánto cuesta y cuánto demora.'],
  pagos: ['¿Cómo te pueden pagar?', 'El bot manda estas formas de pago cuando el cliente las pide.'],
  preguntas: ['¿Qué te preguntan siempre?', 'Escribe la pregunta y la respuesta tal como la dirías tú.'],
  memoria: ['¿Algún otro dato?', 'Estacionamiento, factura, lo que te ayude a contestar.'],
};
/** Lo que se muestra al abrir un tema: la pregunta, para qué sirve y un ejemplo según el tipo de negocio. */
export function guiaTema(id, giro = '') {
  const [pregunta, ayuda] = PREGUNTA[id] ?? ['', ''];
  const E = EJEMPLOS[giro] ?? EJEMPLOS.belleza;
  const e = EJ_COMUNES[id] ?? E[id] ?? [];
  return { pregunta, ayuda, ejemplo: Array.isArray(e) ? e : [e] };
}
