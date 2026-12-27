// Contestar con un toque: el horario y las formas de pago sin tener que redactar. Sin pantalla, para probarlo solo;
// se dibuja en bot-linea.js.
export const DIAS = [['semana', 'Lunes a viernes'], ['sabado', 'Lunes a sábado'], ['todos', 'Todos los días']];

const limpio = v => String(v ?? '').trim();
/** «18:30» → «6:30 p. m.»; vacío si no es una hora. */
export function horaCorta(v) {
  const [, h, m] = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(limpio(v)) ?? [];
  if (h === undefined) return '';
  return `${+h % 12 || 12}${m === '00' ? '' : `:${m}`} ${+h < 12 ? 'a. m.' : 'p. m.'}`;
}
/** La frase que se guarda como horario, o vacío si falta algo. */
export function fraseHorario({ dias = '', desde = '', hasta = '' } = {}) {
  const d = DIAS.find(x => x[0] === dias)?.[1], a = horaCorta(desde), b = horaCorta(hasta);
  return d && a && b ? `${d} de ${a} a ${b}` : '';
}

/** pide: el dato que hace falta para esa forma de pago (sin «pide», con marcarla basta). */
export const PAGOS = [
  { id: 'yappy', nombre: 'Yappy', tipo: 'yappy', pide: 'Tu número o usuario de Yappy', ejemplo: '6000-0000 o @minegocio',
    detalle: v => (v.startsWith('@') ? `Busca ${v} en el directorio de Yappy` : `Envía al ${v}`) },
  { id: 'efectivo', nombre: 'Efectivo', tipo: 'efectivo', detalle: () => 'Pagas al recibir o en el local' },
  { id: 'banco', nombre: 'Transferencia', tipo: 'banco', pide: 'Banco, tipo de cuenta, número y a nombre de quién', ejemplo: 'Banco, ahorros, número de cuenta, nombre',
    detalle: v => v },
  { id: 'tarjeta', nombre: 'Tarjeta', tipo: 'otro', detalle: () => 'Aceptamos tarjeta' },
];

/** Lo marcado convertido en formas de pago. falta: el nombre de la primera a la que le falta su dato. */
export function pagosDe(marcados = [], datos = {}) {
  const pagos = [];
  let falta = '';
  for (const p of PAGOS) {
    if (!marcados.includes(p.id)) continue;
    const v = limpio(datos[p.id]);
    if (p.pide && !v) { falta ||= p.nombre; continue; }
    pagos.push({ tipo: p.tipo, titulo: p.nombre, detalle: p.detalle(v).slice(0, 300) });
  }
  return { pagos, falta };
}
