// La línea de tiempo del modo con IA: qué secciones hay, en qué estado está cada una y a cuál se pasa después.
// El estado sale de los datos del negocio y de lo que el dueño decidió (omitir, confirmar), nunca de cuántos mensajes
// se mandaron. Sin pantalla, para probarlo solo; se dibuja en bot-linea.js.
import { GIROS, preguntasDePrueba } from './bot-guia.js?v=5';

/** temas: las partes de «lo que sabe tu bot» que viven en esa sección. opcional: no cuenta para el avance. */
export const SECCIONES = [
  { id: 'negocio', nombre: 'Información del negocio', desc: 'A qué te dedicas.', temas: [] },
  { id: 'productos', nombre: 'Productos y precios', desc: 'Lo que vendes y a cuánto.', temas: ['productos'] },
  { id: 'sucursales', nombre: 'Horarios y ubicación', desc: 'Cuándo atiendes y dónde estás.', temas: ['sucursales'] },
  { id: 'delivery', nombre: 'Entregas', desc: 'Si llevas a domicilio, a dónde y cuánto cuesta.', temas: ['delivery'] },
  { id: 'pagos', nombre: 'Formas de pago', desc: 'Cómo te pueden pagar.', temas: ['pagos'] },
  { id: 'extras', nombre: 'Preguntas y políticas', desc: 'Preguntas frecuentes, garantías, promociones y otros datos.', temas: ['preguntas', 'garantias', 'promos', 'memoria'], opcional: true },
  { id: 'personalidad', nombre: 'Personalidad del bot', desc: 'Cómo suena cuando le escriben.', temas: [], opcional: true },
  { id: 'atencion', nombre: 'Atención y límites', desc: 'Cuándo contesta, cuándo te pasa el chat y si cotiza.', temas: [], opcional: true },
  { id: 'publicar', nombre: 'Probar y publicar', desc: 'Pruébalo y publícalo cuando te guste.', temas: [] },
];
/** Cómo se agrupan en pantalla: el negocio, cómo se porta el bot y la salida. */
export const GRUPOS = [
  { titulo: 'Tu negocio', ids: ['negocio', 'productos', 'sucursales', 'delivery', 'pagos', 'extras'] },
  { titulo: 'Comportamiento del bot', ids: ['personalidad', 'atencion'] },
  { titulo: 'Puesta en marcha', ids: ['publicar'] },
];
export const ESTADOS = { pendiente: 'Pendiente', curso: 'En curso', revisar: 'Por revisar', completado: 'Completado', omitido: 'Omitido', noaplica: 'No aplica' };

/** Dónde se arregla un tema: «preguntas» vive en «extras» y los límites en «atención». */
export const seccionDeTema = id => (id === 'limites' ? 'atencion' : SECCIONES.find(s => s.id === id || s.temas.includes(id))?.id ?? 'productos');

const lleno = v => String(v ?? '').trim().length > 0;
const unos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Las secciones con su estado y su resumen.
 * T: lo que devuelve temas() de bot-guia. negocio: el nombre. omitidas: secciones saltadas «por ahora». hechas:
 * secciones que ya confirmó. activo: el bot está encendido. cambios: hay algo sin publicar.
 */
export function pasos(K, T, { negocio = '', omitidas = [], hechas = [], activo = false, cambios = false } = {}) {
  const tema = id => T.find(t => t.id === id);
  const uno = s => {
    if (s.id === 'negocio') {
      const giro = K.giro === 'otro' ? String(K.giroOtro ?? '').trim() : GIROS.find(g => g[0] === K.giro)?.[1] ?? '';
      const resumen = K.giro ? [negocio, giro || 'Otro'].filter(Boolean).join(' · ') : '';
      return { estado: !K.giro ? 'pendiente' : K.giro === 'otro' && !giro ? 'revisar' : 'completado', resumen };
    }
    if (s.id === 'personalidad') {
      const listo = activo || hechas.includes(s.id);
      return { estado: listo ? 'completado' : 'pendiente',
        resumen: listo ? `Trato ${K.tono === 'formal' ? 'formal' : 'cercano'} · ${K.chat?.botones === false ? 'solo texto' : 'con botones'}` : '' };
    }
    if (s.id === 'atencion') {
      const listo = activo || hechas.includes(s.id), h = K.limites?.horario;
      return { estado: listo ? 'completado' : 'pendiente',
        resumen: listo ? `${h?.activo ? `Contesta de ${h.desde} a ${h.hasta}` : 'Contesta a toda hora'} · ${K.cotizar?.activo ? 'prepara cotizaciones' : 'no cotiza'}` : '' };
    }
    if (s.id === 'publicar') {
      return { estado: activo && !cambios ? 'completado' : activo ? 'revisar' : 'pendiente',
        resumen: activo ? (cambios ? 'Tienes cambios sin publicar' : 'Publicado y encendido') : '' };
    }
    if (s.id === 'extras') {
      const suyos = s.temas.map(tema).filter(Boolean);
      const con = suyos.filter(t => t.listo && t.estado !== 'noaplica');
      const estado = suyos.some(t => t.estado === 'revisar') ? 'revisar' : con.length ? 'completado'
        : ['preguntas', 'garantias', 'promos'].every(id => tema(id)?.estado === 'noaplica' || (K.noAplica ?? []).includes(id)) ? 'noaplica' : 'pendiente';
      return { estado, resumen: estado === 'noaplica' ? 'No aplica' : con.map(t => t.resumen).join(' · ') };
    }
    const t = tema(s.temas[0]);
    if (!t) return { estado: 'pendiente', resumen: '' };
    if (t.estado === 'noaplica') return { estado: 'noaplica', resumen: t.resumen };
    let { resumen } = t, estado = t.estado === 'revisar' ? 'revisar' : t.listo ? 'completado' : 'pendiente';
    if (s.id === 'productos' && t.listo) {
      const prods = (K.productos ?? []).filter(p => lleno(p.nombre)), sin = prods.filter(p => !lleno(p.precio)).length;
      resumen = `${unos(prods.length, 'producto', 'productos')}${sin ? ` · ${sin} sin precio` : ''}`;
    }
    if (s.id === 'sucursales' && t.listo) {
      const hay = k => (K.sucursales ?? []).some(x => lleno(x[k]));
      const falta = !hay('horario') ? 'el horario' : !hay('direccion') ? 'la dirección' : '';
      if (falta) { estado = 'revisar'; resumen = `${resumen} · falta ${falta}`; }
    }
    if (s.id === 'delivery' && t.listo) {
      const d = K.delivery;
      if (!lleno(d.zonas) && !lleno(d.costo)) estado = 'revisar';
      resumen = ['Sí haces entregas', d.zonas, d.costo].filter(lleno).join(' · ') + (estado === 'revisar' ? ' · falta a dónde y cuánto' : '');
    }
    return { estado, resumen: t.listo ? resumen : '' };
  };
  return SECCIONES.map((s, n) => {
    const x = uno(s);
    // «omitido» solo vale mientras siga vacía: si después llegan datos, se ve lo que hay
    if (x.estado === 'pendiente' && omitidas.includes(s.id)) x.estado = 'omitido';
    return { ...s, n: n + 1, opcional: !!s.opcional, ...x };
  });
}

/** Las necesarias que ya están (o no aplican). */
export function avanceDe(lista) {
  const necesarias = lista.filter(s => !s.opcional && s.id !== 'publicar');
  return { hechos: necesarias.filter(s => s.estado === 'completado' || s.estado === 'noaplica' || (s.estado === 'revisar' && s.resumen)).length, total: necesarias.length };
}

/** El titular del avance. «Completa» solo si las necesarias están y nada impide publicar; lo que queda por revisar se dice aparte. */
export function titularDe(lista, faltan = 0) {
  const { hechos, total } = avanceDe(lista);
  const revisar = lista.filter(s => s.id !== 'publicar' && s.estado === 'revisar').length;
  const completa = hechos === total && !faltan;
  const notas = [
    revisar ? unos(revisar, 'revisión pendiente', 'revisiones pendientes') : '',
    hechos === total && faltan ? `${faltan === 1 ? 'falta 1 cosa' : `faltan ${faltan} cosas`} para publicar` : '',
  ].filter(Boolean).join(' · ');
  return { hechos, total, completa, titulo: completa ? 'Configuración básica completa' : `Configuración básica: ${hechos} de ${total}`, nota: notas };
}

/** A cuál pasar después de «desde»: la siguiente sin hacer, en orden y dando la vuelta. Lo omitido no se vuelve a
    proponer. Si no queda ninguna, «publicar». */
export function siguienteSeccion(lista, desde = '', omitidas = []) {
  const n = lista.findIndex(s => s.id === desde);
  const vuelta = [...lista.slice(n + 1), ...lista.slice(0, Math.max(0, n))];
  return vuelta.find(s => s.id !== 'publicar' && (s.estado === 'pendiente' || s.estado === 'revisar') && !omitidas.includes(s.id))?.id ?? 'publicar';
}

/** Con qué probar el bot según lo que se está llenando. */
export function ideasDe(seccion, K, hayPagos = false) {
  const p = (K.productos ?? []).find(x => lleno(x.nombre)), q = (K.preguntas ?? []).find(x => lleno(x.pregunta));
  const POR = {
    productos: [p ? `¿Cuánto cuesta ${p.nombre.trim()}?` : '¿Cuánto cuesta?', '¿Qué venden?'],
    sucursales: ['¿Hasta qué hora abren?', '¿Dónde están?'],
    delivery: ['¿Hacen entregas?', '¿Cuánto cuesta el envío?'],
    pagos: ['¿Cómo puedo pagar?'],
    extras: [q ? q.pregunta.trim() : '¿Dan factura?', '¿Tienen alguna promoción?'],
    personalidad: ['Hola, buenas', 'Quiero información'],
    atencion: ['Quiero hablar con alguien', '¿Me das una cotización?'],
  };
  // con poco guardado, se completa con lo que un cliente preguntaría igual
  return POR[seccion] ?? [...[...new Set([...preguntasDePrueba(K, hayPagos), '¿Qué venden?', '¿Hasta qué hora abren?'])].slice(0, 3), 'Quiero hablar con alguien'];
}
