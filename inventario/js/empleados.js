// La gente de bodega: entra al POS con un usuario y contraseña propios, no con correo, y confirma con su PIN. Sus roles
// van aparte de los rangos del panel.
// También las tablets vinculadas. Lo usan el panel, el POS y el servidor.
const limpio = s => String(s ?? '').trim();

export const PERMISOS_POS = [
  ['recibir', 'Recibir'],
  ['despachar', 'Despachar'],
  ['trasladar', 'Trasladar'],
  ['contar', 'Contar'],
  ['danado', 'Reportar dañado'],
  ['devolucion', 'Devoluciones'],
  ['sinExistencia', 'Autorizar lo que no hay'],
  ['anular', 'Anular'],
  ['ajustar', 'Ajustar existencias'],
  ['cerrar', 'Cerrar turno'],
];
const ROLES_INICIALES = () => [
  { id: 'pb', nombre: 'Bodeguero', permisos: ['recibir', 'despachar', 'trasladar', 'contar', 'danado'] },
  { id: 'pe', nombre: 'Encargado', permisos: PERMISOS_POS.map(([id]) => id) },
  { id: 'pc', nombre: 'Solo consulta', permisos: [] },
];
export const LARGO_PIN = 6;

/** A lo guardado antes de que hubiera POS se le ponen las listas vacías y los roles iniciales. */
export function completarPos(E) {
  E.empleados ??= [];
  E.rolesPos ??= ROLES_INICIALES();
  E.tablets ??= [];
  E.areas ??= {};
  E.documentos ??= [];
  return E;
}

// ---------- huella del PIN y de la tablet ----------
// SHA-256 escrito aquí porque tiene que dar lo mismo, y al instante, en el navegador sin internet y en el servidor.
const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
const gira = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256(texto) {
  const datos = new TextEncoder().encode(String(texto));
  const bytes = new Uint8Array(((datos.length + 72) >> 6) << 6);
  bytes.set(datos);
  bytes[datos.length] = 0x80;
  const vista = new DataView(bytes.buffer);
  vista.setUint32(bytes.length - 4, datos.length * 8);
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  for (let inicio = 0; inicio < bytes.length; inicio += 64) {
    for (let i = 0; i < 16; i++) w[i] = vista.getUint32(inicio + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = gira(w[i - 15], 7) ^ gira(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = gira(w[i - 2], 17) ^ gira(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (gira(e, 6) ^ gira(e, 11) ^ gira(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((gira(a, 2) ^ gira(a, 13) ^ gira(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + t1) >>> 0, c, b, a, (t1 + t2) >>> 0];
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
  }
  return H.map(v => v.toString(16).padStart(8, '0')).join('');
}

export const azar = (bytes = 16) => [...globalThis.crypto.getRandomValues(new Uint8Array(bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
const huellaPin = (pin, sal) => { let h = sha256(`${sal}:${pin}`); for (let i = 0; i < 500; i++) h = sha256(h + sal); return h; };
export const pinCoincide = (empleado, pin) => !!empleado?.pin && huellaPin(limpio(pin), empleado.pin.sal) === empleado.pin.huella;

// ---------- usuario y contraseña de la tablet ----------
export const LARGO_CLAVE = 6;
export const usuarioDe = v => limpio(v).toLowerCase();
/** '' si sirven; si no, por qué no. Lo vacío no se revisa: quien no cambia algo no lo manda. */
export function accesoMalo(usuario, clave) {
  if (usuario && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(usuario)) return 'El usuario lleva de 3 a 30 letras o números, sin espacios ni tildes.';
  if (clave && (clave.length < LARGO_CLAVE || clave.length > 100)) return `La contraseña lleva al menos ${LARGO_CLAVE} letras o números.`;
  return '';
}
/** La contraseña nunca se guarda: se guarda esta huella, lenta a propósito. Pide una página segura (https o localhost). */
export async function huellaClave(clave, sal) {
  const texto = new TextEncoder();
  const base = await globalThis.crypto.subtle.importKey('raw', texto.encode(String(clave)), 'PBKDF2', false, ['deriveBits']);
  const bits = await globalThis.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: texto.encode(sal), iterations: 100000 }, base, 256);
  return [...new Uint8Array(bits)].map(x => x.toString(16).padStart(2, '0')).join('');
}

// ---------- quién puede qué ----------
export const rolDe = (E, empleado) => E.rolesPos.find(r => r.id === empleado?.rol);
export const puedePos = (E, empleado, permiso) => !!empleado && empleado.activo !== false && !!rolDe(E, empleado)?.permisos.includes(permiso);
export const entraEn = (empleado, bodega) => !!empleado && empleado.activo !== false && (!empleado.bodegas || empleado.bodegas.includes(bodega));
export const gentePos = (E, bodega) => E.empleados.filter(e => entraEn(e, bodega)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
/** Cómo se firma en el historial: el primer nombre, o el completo si hay dos iguales. */
export const firmaPos = (E, empleado) => {
  const corto = empleado.nombre.split(' ')[0];
  return E.empleados.some(o => o.id !== empleado.id && o.nombre.split(' ')[0] === corto) ? empleado.nombre : corto;
};

// ---------- cambios desde el panel ----------
const misBodegas = (E, yo) => yo.bodegas ? E.bodegas.filter(b => yo.bodegas.includes(b)) : [...E.bodegas];
/** Quien solo tiene unas bodegas maneja solo a la gente que es enteramente de ellas. */
export const manejaEmpleado = (E, yo, empleado) => !yo.bodegas || (Array.isArray(empleado.bodegas) && empleado.bodegas.every(b => yo.bodegas.includes(b)));

export function guardarEmpleado(E, yo, { id, nombre, puesto, rol, bodegas, pin, usuario }) {
  completarPos(E);
  const actual = id ? E.empleados.find(e => e.id === id) : null;
  if (id && !actual) return 'Esa persona ya no está.';
  if (actual && !manejaEmpleado(E, yo, actual)) return 'Esa persona también trabaja en bodegas que no son tuyas.';
  const n = limpio(nombre).slice(0, 60), clave = limpio(pin), u = usuarioDe(usuario);
  if (!n) return 'Escribe el nombre.';
  if (accesoMalo(u)) return accesoMalo(u);
  if (u && E.empleados.some(e => e !== actual && e.usuario === u)) return 'Ese usuario ya está ocupado. Prueba con otro.';
  if (!E.rolesPos.some(r => r.id === rol)) return 'Elige el rol.';
  const suyas = bodegas === null ? null : [...new Set(bodegas)].filter(b => E.bodegas.includes(b));
  if (suyas === null && yo.bodegas) return 'Solo puedes dar acceso a tus bodegas.';
  if (suyas && !suyas.length) return 'Elige al menos una bodega.';
  if (suyas && yo.bodegas && suyas.some(b => !yo.bodegas.includes(b))) return 'Solo puedes dar acceso a tus bodegas.';
  if (!actual && !clave) return `Ponle un PIN de ${LARGO_PIN} números.`;
  if (clave) {
    if (!new RegExp(`^\\d{${LARGO_PIN}}$`).test(clave)) return `El PIN lleva ${LARGO_PIN} números.`;
    if (/^(\d)\1+$/.test(clave) || ['123456', '654321'].includes(clave)) return 'Ese PIN se adivina fácil. Usa otro.';
    // con el PIN se sabe quién autoriza: no puede haber dos iguales
    if (E.empleados.some(e => e !== actual && pinCoincide(e, clave))) return 'Ese PIN no se puede usar. Elige otro.';
  }
  const datos = { nombre: n, puesto: limpio(puesto).slice(0, 40), rol, bodegas: suyas, ...(u && { usuario: u }) };
  if (clave) { const sal = azar(8); datos.pin = { sal, huella: huellaPin(clave, sal) }; }
  if (actual) { Object.assign(actual, datos); return { id: actual.id }; }
  const nuevo = { id: 'em' + azar(5), activo: true, ...datos };
  E.empleados.push(nuevo);
  return { id: nuevo.id };
}

export function activarEmpleado(E, yo, id, activo) {
  completarPos(E);
  const e = E.empleados.find(e => e.id === id);
  if (!e) return 'Esa persona ya no está.';
  if (!manejaEmpleado(E, yo, e)) return 'Esa persona también trabaja en bodegas que no son tuyas.';
  e.activo = !!activo;
  return null;
}

/** Desde la ficha de una bodega: meter o sacar a alguien. */
export function asignarBodega(E, yo, id, bodega, dentro) {
  completarPos(E);
  const e = E.empleados.find(e => e.id === id);
  if (!e) return 'Esa persona ya no está.';
  if (!misBodegas(E, yo).includes(bodega)) return 'Esa bodega no es tuya.';
  if (!manejaEmpleado(E, yo, e)) return 'Esa persona también trabaja en bodegas que no son tuyas.';
  const tenia = e.bodegas ?? [...E.bodegas];
  const quedan = dentro ? [...new Set([...tenia, bodega])] : tenia.filter(b => b !== bodega);
  if (!quedan.length) return `${e.nombre} quedaría sin bodega. Desactiva a la persona si ya no trabaja aquí.`;
  e.bodegas = quedan;
  return null;
}

export function permisoPos(E, yo, rol, permiso, activo) {
  completarPos(E);
  if (yo.bodegas) return 'Los roles los cambia quien ve todas las bodegas.';
  const r = E.rolesPos.find(r => r.id === rol);
  if (!r || !PERMISOS_POS.some(([p]) => p === permiso)) return 'Eso ya no está.';
  r.permisos = activo ? [...new Set([...r.permisos, permiso])] : r.permisos.filter(p => p !== permiso);
  return null;
}

export function desconectarTablet(E, yo, id) {
  completarPos(E);
  const t = E.tablets.find(t => t.id === id && t.activa);
  if (!t) return 'Esa tablet ya estaba desconectada.';
  if (!misBodegas(E, yo).includes(t.bodega)) return 'Esa bodega no es tuya.';
  t.activa = false;
  delete t.huella;
  return null;
}
