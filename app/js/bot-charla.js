// Lo que la línea de tiempo le pregunta al dueño (no a sus clientes): qué preguntar según lo que falta, qué significan
// las respuestas cortas y cómo se ajusta una lectura a la pregunta que se hizo. Sin pantalla ni red, para probarlo
// solo; se dibuja en bot-linea.js.
import { norm } from './bot-importar.js?v=2';

const lleno = v => String(v ?? '').trim().length > 0;
const OFRECES = {
  comida: ['¿Qué vendes y a cuánto?', 'Ej.: Desayuno $6.50, café con leche $2, pastel de chocolate $28'],
  salud: ['¿Qué servicios ofreces y cuánto cuestan?', 'Ej.: Consulta general $30, limpieza dental $45'],
  belleza: ['¿Qué servicios ofreces y cuánto cuestan?', 'Ej.: Corte $12, barba $8, tinte desde $25'],
  tienda: ['¿Qué productos vendes y a cuánto?', 'Ej.: Camisa $18, jean $32, gorra $12'],
  servicios: ['¿Qué servicios ofreces y cuánto cuestan?', 'Ej.: Mantenimiento $35, instalación $85'],
  otro: ['¿Qué productos o servicios ofreces y a cuánto?', 'Ej.: Servicio básico $25, paquete completo $60'],
};
const memoriaDe = (K, ...tipos) => (K.memoria ?? []).some(m => tipos.includes(m.tipo) && lleno(m.texto));
const sinPrecio = K => (K.productos ?? []).filter(p => lleno(p.nombre) && !lleno(p.precio));
const local = (K, campo) => (K.sucursales ?? []).some(s => lleno(s[campo]));

/** Las preguntas, en orden. listo: ya no hace falta preguntarla. no: la respuesta rápida «No aplica». */
const PREGUNTAS = [
  { id: 'giro', seccion: 'negocio', listo: K => !!K.giro || (K.productos ?? []).some(p => lleno(p.nombre)),
    texto: () => 'Cuéntame, ¿a qué se dedica tu negocio?', ejemplo: () => 'Ej.: Tengo una peluquería. El corte cuesta $12 y abrimos de lunes a sábado de 9 a 6.' },
  { id: 'productos', seccion: 'productos', listo: K => (K.productos ?? []).some(p => lleno(p.nombre)),
    texto: K => (OFRECES[K.giro] ?? OFRECES.otro)[0], ejemplo: K => (OFRECES[K.giro] ?? OFRECES.otro)[1] },
  { id: 'precios', seccion: 'productos', listo: K => !sinPrecio(K).length,
    texto: K => { const s = sinPrecio(K); return `¿Cuánto cuesta ${s.slice(0, 3).map(p => `«${p.nombre.trim()}»`).join(', ')}${s.length > 3 ? ` y ${s.length - 3} más` : ''}?`; },
    ejemplo: K => `Ej.: ${sinPrecio(K)[0]?.nombre.trim() ?? 'Corte'} $12` },
  { id: 'horario', seccion: 'sucursales', listo: K => local(K, 'horario'), texto: () => '¿Qué días y a qué horas atiendes?', ejemplo: () => 'Ej.: Lunes a sábado de 9 a. m. a 6 p. m.' },
  { id: 'direccion', seccion: 'sucursales', listo: K => local(K, 'direccion'), no: 'Atiendo solo en línea',
    texto: () => '¿Dónde está ubicado tu negocio?', ejemplo: () => 'Ej.: Calle 50, local 4, frente al parque' },
  { id: 'delivery', seccion: 'delivery', listo: K => K.delivery?.hay === true || K.delivery?.hay === false, no: 'No ofrecemos entregas', si: 'Sí, hacemos entregas',
    texto: () => '¿Haces entregas a domicilio?', ejemplo: () => 'Ej.: Sí, en toda la ciudad por $3.50' },
  { id: 'envio', seccion: 'delivery', listo: K => K.delivery?.hay !== true || lleno(K.delivery.zonas) || lleno(K.delivery.costo),
    texto: () => '¿A qué zonas entregas y cuánto cobras?', ejemplo: () => 'Ej.: San Francisco y Obarrio, $3, en 45 minutos' },
  { id: 'pagos', seccion: 'pagos', listo: (K, { pagos }) => pagos.length > 0, no: 'No doy formas de pago por el chat',
    texto: () => '¿Cómo te pueden pagar?', ejemplo: () => 'Ej.: Yappy al 6000-0000, transferencia y efectivo' },
  { id: 'preguntas', seccion: 'preguntas', opcional: true, listo: K => (K.preguntas ?? []).some(q => lleno(q.pregunta) && lleno(q.respuesta)), no: 'No se me ocurre ninguna',
    texto: () => '¿Qué te preguntan siempre tus clientes? Dime la pregunta y lo que contestas.', ejemplo: () => 'Ej.: ¿Tienen estacionamiento? Sí, gratis para clientes.' },
  { id: 'garantias', seccion: 'garantias', opcional: true, listo: K => memoriaDe(K, 'garantia'), no: 'No manejamos garantías ni devoluciones',
    texto: () => '¿Manejas garantías, cambios o devoluciones?', ejemplo: () => 'Ej.: Cambios hasta 7 días con la factura' },
  { id: 'promos', seccion: 'promos', opcional: true, listo: K => memoriaDe(K, 'promocion', 'regla'), no: 'No tenemos promociones ni condiciones',
    texto: () => '¿Tienes promociones o condiciones que el cliente deba saber?', ejemplo: () => 'Ej.: 2x1 los martes; para apartar fecha se pide un abono del 50 %' },
  { id: 'atencion', seccion: 'atencion', opcional: true, listo: (K, { hechas }) => hechas.includes('atencion'),
    texto: () => 'Por último: el bot contesta a toda hora y te pasa el chat cuando no sabe algo o piden una persona. ¿Lo dejamos así?', ejemplo: () => '' },
];
/** «No aplica» guardado en los datos: la sección que marca cada pregunta. */
const NO_APLICA = { pagos: 'pagos', preguntas: 'preguntas', garantias: 'garantias', promos: 'promos' };

/** La siguiente pregunta, o null si no queda ninguna. omitidas y despues: las que el dueño saltó. */
export function siguiente(K, { pagos = [], omitidas = [], despues = [], hechas = [] } = {}) {
  const datos = { pagos, hechas };
  const p = PREGUNTAS.find(q => !omitidas.includes(q.id) && !despues.includes(q.id) && !(K.noAplica ?? []).includes(NO_APLICA[q.id]) && !q.listo(K, datos));
  return p ? { id: p.id, seccion: p.seccion, opcional: !!p.opcional, texto: p.texto(K), ejemplo: p.ejemplo(K), no: p.no ?? '', si: p.si ?? '' } : null;
}
export const preguntaPorId = id => PREGUNTAS.find(q => q.id === id);
/** La pregunta que toca dentro de una sección de la línea de tiempo, o null si ahí no falta nada. */
export function preguntaDe(seccion, K, { pagos = [], saltadas = [] } = {}) {
  const secciones = seccion === 'extras' ? ['preguntas', 'garantias', 'promos'] : [seccion];
  const p = PREGUNTAS.find(q => secciones.includes(q.seccion) && !saltadas.includes(q.id) && !(K.noAplica ?? []).includes(NO_APLICA[q.id])
    && !(q.id === 'giro' ? !!K.giro : q.listo(K, { pagos, hechas: [] })));
  return p ? { id: p.id, texto: p.texto(K), ejemplo: p.ejemplo(K), no: p.no ?? '', si: p.si ?? '' } : null;
}

/** Respuestas que se entienden sin IA: saltar, no aplica, sí o no. null = hay que leer el mensaje. */
export function respuestaCorta(id, texto) {
  const t = norm(texto).replace(/[!¡,]/g, '');
  if (/^(omitir|omitir por ahora|saltar|salta|paso|luego|mas tarde)$/.test(t)) return 'omitir';
  if (/^(despues|editar despues|lo lleno despues|lo hago despues)$/.test(t)) return 'despues';
  const p = preguntaPorId(id);
  if (p?.no && (/^(no aplica|ninguna?|nada)$/.test(t) || t === norm(p.no))) return 'noaplica';
  if (/^(no|nop|no tenemos|no hacemos|no manejamos|no ofrecemos|todavia no|por ahora no)$/.test(t)) {
    if (p?.no) return 'noaplica';
    if (id === 'atencion') return 'ajustar';
  }
  if (/^(si|sip|claro|correcto|asi esta bien|dejalo asi|esta bien|ok|okay|dale|listo)( claro| por favor)?$/.test(t)) {
    if (id === 'delivery') return 'si';
    if (id === 'atencion') return 'ok';
  }
  return null;
}
/** Con una propuesta en pantalla, un «sí» o un «no» escrito contesta a la propuesta: no es un dato nuevo. */
export function sobrePropuesta(texto) {
  const t = norm(texto).replace(/[!¡,]/g, '');
  if (/^(si|sip|ok|okay|dale|listo|correcto|guardar|guardalo|esta bien|si guardar|si guardalo)( por favor)?$/.test(t)) return 'guardar';
  if (/^(no|nop|no guardar|no lo guardes|descartar|omitir|cancelar)$/.test(t)) return 'descartar';
  return null;
}
/** Aplica «No aplica» a los datos. */
export function marcarNoAplica(id, K) {
  if (id === 'delivery' || id === 'envio') K.delivery.hay = false;
  else if (id === 'direccion') {
    const s = K.sucursales[0] ?? (K.sucursales[0] = { nombre: '', direccion: '', horario: '', mapa: '' });
    s.direccion = 'Solo en línea (sin local)';
  } else if (NO_APLICA[id] && !K.noAplica.includes(NO_APLICA[id])) K.noAplica = [...K.noAplica, NO_APLICA[id]];
}

const RUBROS = [
  ['belleza', /\b(peluqueria|barberia|salon de belleza|salon de unas|estetica|spa|maquillaje)\b/],
  ['comida', /\b(panaderia|restaurante|cafeteria|fonda|pasteleria|reposteria|pizzeria|heladeria|comida|catering)\b/],
  ['salud', /\b(clinica|consultorio|dentista|odontologia|veterinaria|farmacia|fisioterapia|medico|optica)\b/],
  ['tienda', /\b(tienda|boutique|ferreteria|floristeria|libreria|zapateria|minisuper|venta de)\b/],
  ['servicios', /\b(taller|mudanzas?|acarreos|instalacion|reparacion|limpieza|lavanderia|abogados?|contabilidad|fotografia|transporte)\b/],
];
const CON_TILDE = { peluqueria: 'peluquería', barberia: 'barbería', 'salon de unas': 'salón de uñas', 'salon de belleza': 'salón de belleza', estetica: 'estética', panaderia: 'panadería', cafeteria: 'cafetería', pasteleria: 'pastelería', reposteria: 'repostería', pizzeria: 'pizzería', heladeria: 'heladería', clinica: 'clínica', odontologia: 'odontología', medico: 'médico', optica: 'óptica', ferreteria: 'ferretería', floristeria: 'floristería', libreria: 'librería', zapateria: 'zapatería', reparacion: 'reparación', lavanderia: 'lavandería', fotografia: 'fotografía' };
/** «Tengo una peluquería»: la frase solo dice a qué se dedica, no hace falta guardarla como dato aparte. */
export const soloDiceOficio = texto => {
  const t = norm(texto);
  return t.split(' ').length <= 6 && /^(tengo|somos|soy|es|mi negocio es)\b/.test(t) && RUBROS.some(([, re]) => re.test(t));
};
/** Sin IA (la demostración): a qué se dedica, si lo dice. */
export function negocioDelTexto(texto) {
  const t = norm(texto);
  const solo = /\b(solo (en linea|online|por internet|por whatsapp|por instagram)|no (tenemos|tengo) local|negocio digital|tienda virtual)\b/.test(t);
  for (const [giro, re] of RUBROS) {
    const m = re.exec(t);
    if (m) return { giro, de_que_es: CON_TILDE[m[1]] ?? m[1], solo_en_linea: solo };
  }
  return solo ? { giro: '', de_que_es: '', solo_en_linea: true } : null;
}

/** Sin IA: lo que se contestó a una pregunta va a su sección aunque las palabras no la delaten. Con IA no se usa. */
export function segunPregunta(L, id, texto) {
  const t = texto.trim().replace(/\s+/g, ' ');
  const soloSueltos = () => L.memoria.every(m => m.tipo === 'dato' || m.tipo === 'regla');
  const local = () => L.sucursales[0] ?? (L.sucursales[0] = { nombre: '', direccion: '', horario: '', mapa: '' });
  // si contestó otra cosa (un precio, una forma de pago), no es la dirección ni el horario
  const otraCosa = !!(L.productos.length || L.delivery.length || L.preguntas.length || L.pagos?.length) || /\$/.test(t);
  if (id === 'direccion' && !otraCosa && !L.sucursales.some(s => s.direccion || s.horario) && soloSueltos()) { local().direccion = t.slice(0, 200); L.memoria = []; }
  if (id === 'horario' && !otraCosa && !L.sucursales.some(s => s.horario) && soloSueltos() && /\d/.test(t)) { local().horario = t.slice(0, 160); L.memoria = []; }
  if ((id === 'envio' || id === 'delivery') && !L.delivery.length) {
    const precio = t.match(/(?:B\/\.?\s*|\$\s*)\d+(?:[.,]\d{1,2})?/)?.[0] ?? '';
    const zonas = t.replace(precio, '').replace(/\b(s[ií]|por|cuesta|cobramos|a)\b/gi, ' ').replace(/[\s,.;]+/g, ' ').trim();
    if (precio || zonas) { L.delivery = [{ hay: 'si', zonas: zonas.slice(0, 300), costo: precio, tiempo: '', minimo: '' }]; L.memoria = []; L.productos = []; }
  }
  if (id === 'precios' || id === 'productos') {
    if (!L.productos.length) {
      // «corte 12, barba 8» sin signo de dólar: en esta pregunta los números son precios
      const partes = t.split(/\s*(?:,|;|\n| y )\s*/).map(x => x.match(/^(.*?[a-záéíóúñ)])\s*(?:a |en )?(\d{1,5}(?:[.,]\d{1,2})?)$/i)).filter(Boolean);
      if (partes.length) { L.productos = partes.map(m => ({ nombre: m[1].trim().slice(0, 80), precio: '$' + m[2].replace(',', '.'), detalle: '' })); L.memoria = []; }
    }
  }
  if (id === 'preguntas' && !L.preguntas.length) {
    const m = t.match(/^(¿?[^?]+\?)\s*(.+)$/);
    if (m) { L.preguntas = [{ pregunta: m[1].trim().slice(0, 160), respuesta: m[2].trim().slice(0, 600) }]; L.memoria = []; L.pagos = []; L.sucursales = []; }
  }
  if (id === 'garantias' && soloSueltos() && L.memoria.length) L.memoria = [{ tipo: 'garantia', texto: t.slice(0, 400), vence: '', contradice: '' }];
  if (id === 'promos' && soloSueltos() && L.memoria.length) L.memoria = [{ tipo: 'regla', texto: t.slice(0, 400), vence: '', contradice: '' }];
  return L;
}

/** Cómo se lee una propuesta en una línea: [rótulo, valor]. */
export function enUnaLinea(item) {
  const v = k => item.campos.find(c => c.k === k)?.valor ?? item.campos.find(c => c.k === k)?.opciones.map(o => o.valor).join(' o ') ?? '';
  const junto = (...x) => x.filter(lleno).join(' · ');
  if (item.tipo === 'negocio') { const g = v('giro'), de = v('rubro'), tipo = g === 'otro' ? 'Otro' : g.charAt(0).toUpperCase() + g.slice(1); return de ? [de.charAt(0).toUpperCase() + de.slice(1), tipo] : [tipo, '']; }
  if (item.tipo === 'producto') return [v('nombre'), junto(v('precio') || 'sin precio', v('detalle'))];
  if (item.tipo === 'sucursal') return [item.campos.find(c => c.k === 'horario')?.cambia && !item.campos.find(c => c.k === 'direccion')?.cambia ? 'Horario' : 'Local', junto(v('horario'), v('direccion'), v('nombre'))];
  if (item.tipo === 'delivery') return ['Entregas', junto(v('hay') === 'no' ? 'No' : 'Sí', v('zonas'), v('costo'), v('tiempo'), v('minimo') && `mínimo ${v('minimo')}`)];
  if (item.tipo === 'pago') return [v('titulo') || 'Forma de pago', v('detalle')];
  if (item.tipo === 'pregunta') return [v('pregunta'), v('respuesta')];
  const rotulo = { garantia: 'Garantía', promocion: 'Promoción', regla: 'Condición', dato: 'Dato' }[item.memoria] ?? 'Dato';
  return [rotulo, junto(v('texto'), v('vence') && `hasta ${v('vence')}`)];
}
