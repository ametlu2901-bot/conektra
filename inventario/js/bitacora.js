// El registro de quién cambió la configuración: equipo, permisos, gente de bodega, tablets y bodegas.
// La mercancía y el dinero ya dejan su rastro donde cambian; esto es para lo que decide quién puede tocarlos.
const lista = x => Array.isArray(x) ? x.join(', ') || 'ninguna' : 'todas';
const acceso = (E, x) => `${E.rangos.find(r => r.id === x.rango)?.nombre ?? '—'} (bodegas: ${lista(x.bodegas)})`;
const rolPos = (E, id) => E.rolesPos?.find(r => r.id === id)?.nombre ?? '—';
const rango = (E, id) => E.rangos.find(r => r.id === id);
const tope = r => r?.tope == null ? 'sin límite' : `$${r.tope}`;
const persona = (E, correo) => E.personas.find(p => p.correo === correo);
const invitado = (E, correo) => E.invitaciones.find(i => i.correo === correo);
const empleado = (E, id) => E.empleados?.find(e => e.id === id);
const nombreDe = (lista, id) => lista.find(([x]) => x === id)?.[1] ?? id;

const CAMPOS_PRODUCTO = [['nombre', 'nombre'], ['codigo', 'código'], ['unidad', 'unidad'], ['minimo', 'mínimo'], ['precio', 'precio']];
const CAMPOS_PROVEEDOR = [['nombre', 'nombre'], ['correo', 'correo'], ['contacto', 'contacto'], ['telefono', 'teléfono']];
const antesDespues = (campos, a, b) => cambios(campos.map(([k, t]) => [t, String(a[k] ?? ''), String(b[k] ?? '')]));
const CAMPOS_FICHA = [['codigo', 'código'], ['direccion', 'dirección'], ['contacto', 'encargado'], ['telefono', 'teléfono']];
/** Lo que cambió de una ficha, con el antes y el después. */
const cambios = pares => pares.filter(([, a, b]) => (a ?? '') !== (b ?? '')).map(([t, a, b]) => `${t}: «${a || 'vacío'}» → «${b || 'vacío'}»`);

/**
 * Cada una dice en una frase qué cambió, comparando los datos de antes (`A`) con los de ahora (`E`).
 * `d` es lo que mandó quien lo hizo: nunca se escribe tal cual un PIN ni una clave.
 * Devuelve '' si al final no cambió nada.
 */
const FRASES = {
  // nombre, precio y compañía: quién lo cambió y de qué a qué. El costo va aparte: no lo ve quien no ve dinero.
  guardarProducto: (A, E, d, x, r) => {
    const a = A.producto, b = E.productos.find(p => p.id === r.id);
    if (!b) return '';
    if (!a) return `creó el producto ${b.nombre}`;
    const que = antesDespues(CAMPOS_PRODUCTO, a, b), costo = antesDespues([['costo', 'costo']], a, b);
    return [que.length && `cambió ${b.nombre}; ${que.join('; ')}`, costo.length && { texto: `cambió ${b.nombre}; ${costo[0]}`, plata: true }];
  },
  guardarProveedor: (A, E, d) => {
    const a = A.proveedor, b = a ? E.proveedores.find(v => v.id === a.id) : E.proveedores.at(-1);
    if (!a) return b ? `creó el proveedor ${b.nombre} (${b.correo})` : '';
    const que = b ? antesDespues(CAMPOS_PROVEEDOR, a, b) : [];
    return que.length ? `cambió el proveedor ${b.nombre}; ${que.join('; ')}` : '';
  },
  configurarCorreo: (A, E) => {
    const que = antesDespues([['direccion', 'salen desde'], ['copia', 'copia a'], ['modo', 'modo']], A.correo ?? {}, E.correo ?? {});
    return que.length ? `cambió el correo de la empresa; ${que.join('; ')}` : '';
  },
  ponerMeta: (A, E) => JSON.stringify(A.metas) !== JSON.stringify(E.metas) ? 'cambió las metas de venta' : '',
  guardarMetas: (A, E) => JSON.stringify(A.metas) !== JSON.stringify(E.metas) ? 'cambió las metas de venta' : '',
  editarCliente: (A, E, d) => {
    const a = A.cliente, b = E.clientes.find(c => c.id === d.clienteId);
    const que = a && b ? [['telefono', 'teléfono'], ['correo', 'correo'], ['nombre', 'nombre']].filter(([k]) => (a[k] ?? '') !== (b[k] ?? '')).map(([, t]) => t) : [];
    return que.length ? `cambió los datos del cliente ${b.nombre}: ${que.join(', ')}` : '';
  },
  quitarLinea: A => A.linea ? { texto: `quitó del extracto la línea del ${A.linea.fecha}: ${A.linea.concepto ?? A.linea.descripcion ?? ''} (${A.linea.monto})`, tipo: 'banco' } : '',
  invitar: (A, E, d) => { const c = String(d.correo ?? '').trim().toLowerCase(), i = invitado(E, c); return i ? `invitó a ${c} como ${acceso(E, i)}` : ''; },
  cancelarInvitacion: (A, E, d) => invitado(A, d.correo) && !invitado(E, d.correo) ? `canceló la invitación de ${d.correo}` : '',
  aceptarInvitacion: (A, E, d) => `${String(d.correo ?? '')} entró al equipo`,
  editarPersona: (A, E, d) => {
    const a = persona(A, d.correo), b = persona(E, d.correo);
    return a && b && acceso(A, a) !== acceso(E, b) ? `cambió el acceso de ${b.nombre}: ${acceso(A, a)} → ${acceso(E, b)}` : '';
  },
  quitarPersona: (A, E, d) => { const a = persona(A, d.correo); return a && !persona(E, d.correo) ? `quitó del equipo a ${a.nombre}, que era ${acceso(A, a)}` : ''; },
  aprobarSolicitud: (A, E, d) => { const p = persona(E, d.correo); return p ? `dejó entrar a ${p.nombre} (${p.correo}) como ${acceso(E, p)}` : ''; },
  rechazarSolicitud: (A, E, d) => A.solicitudes.some(s => s.correo === d.correo) ? `no dejó entrar a ${d.correo}` : '',
  crearRango: (A, E) => { const r = E.rangos.find(r => !rango(A, r.id)); return r ? `creó el rango ${r.nombre}` : ''; },
  borrarRango: (A, E, d) => { const r = rango(A, d.rango); return r && !rango(E, d.rango) ? `borró el rango ${r.nombre}` : ''; },
  cambiarPermiso: (A, E, d, { PERMISOS }) => {
    const a = rango(A, d.rango), b = rango(E, d.rango), tenia = a?.permisos.includes(d.permiso), tiene = b?.permisos.includes(d.permiso);
    return tenia === tiene ? '' : `al rango ${b.nombre} le ${tiene ? 'dio' : 'quitó'} «${nombreDe(PERMISOS, d.permiso)}»`;
  },
  cambiarTope: (A, E, d) => { const a = rango(A, d.rango), b = rango(E, d.rango); return b && tope(a) !== tope(b) ? `cambió hasta cuánto envía ${b.nombre}: ${tope(a)} → ${tope(b)}` : ''; },
  cambiarDominio: (A, E) => A.dominio !== E.dominio ? `cambió el dominio para pedir entrar: ${A.dominio || 'ninguno'} → ${E.dominio || 'ninguno'}` : '',

  guardarEmpleado: (A, E, d, x, r) => {
    const a = empleado(A, r.id), b = empleado(E, r.id);
    if (!b) return '';
    if (!a) return `agregó a ${b.nombre} al POS como ${rolPos(E, b.rol)} (bodegas: ${lista(b.bodegas)})`;
    const que = cambios([['nombre', a.nombre, b.nombre], ['puesto', a.puesto, b.puesto], ['rol', rolPos(A, a.rol), rolPos(E, b.rol)], ['bodegas', lista(a.bodegas), lista(b.bodegas)]]);
    if (a.pin?.huella !== b.pin?.huella) que.push('puso un PIN nuevo');
    return que.length ? `cambió a ${b.nombre} en el POS; ${que.join('; ')}` : '';
  },
  activarEmpleado: (A, E, d) => { const a = empleado(A, d.id), b = empleado(E, d.id); return b && (a.activo !== false) !== (b.activo !== false) ? `${b.activo !== false ? 'activó' : 'desactivó'} a ${b.nombre} en el POS` : ''; },
  asignarBodega: (A, E, d) => { const a = empleado(A, d.id), b = empleado(E, d.id); return b && lista(a.bodegas) !== lista(b.bodegas) ? `${d.dentro ? `asignó a ${b.nombre} a` : `sacó a ${b.nombre} de`} ${d.bodega}` : ''; },
  permisoPos: (A, E, d, { PERMISOS_POS }) => {
    const a = A.rolesPos.find(r => r.id === d.rol), b = E.rolesPos.find(r => r.id === d.rol), tenia = a?.permisos.includes(d.permiso), tiene = b?.permisos.includes(d.permiso);
    return tenia === tiene ? '' : `en el POS, al rol ${b.nombre} le ${tiene ? 'dio' : 'quitó'} «${nombreDe(PERMISOS_POS, d.permiso)}»`;
  },
  desconectarTablet: (A, E, d) => { const t = A.tablets?.find(t => t.id === d.id); return t ? `desconectó la tablet «${t.nombre}» de ${t.bodega}` : ''; },
  guardarArea: (A, E, d) => {
    const antes = A.areas?.[d.bodega] ?? [], ahora = E.areas?.[d.bodega] ?? [], mas = ahora.find(x => !antes.includes(x)), menos = antes.find(x => !ahora.includes(x));
    return mas ? `creó el área ${mas} en ${d.bodega}` : menos ? `quitó el área ${menos} de ${d.bodega}` : '';
  },
  agregarBodega: (A, E) => { const n = E.bodegas.find(b => !A.bodegas.includes(b)); return n ? `creó la bodega ${n}` : ''; },
  guardarFicha: (A, E, d) => {
    const a = A.fichas?.[d.bodega] ?? {}, b = E.fichas?.[d.bodega] ?? {};
    const que = cambios(CAMPOS_FICHA.map(([k, t]) => [t, a[k], b[k]]));
    return que.length ? `cambió los datos de ${d.bodega}; ${que.join('; ')}` : '';
  },
  archivarBodega: (A, E, d) => E.archivadas?.includes(d.bodega) && !A.archivadas?.includes(d.bodega) ? `archivó la bodega ${d.bodega}` : '',
  reactivarBodega: (A, E, d) => A.archivadas?.includes(d.bodega) && E.bodegas.includes(d.bodega) ? `reactivó la bodega ${d.bodega}` : '',
};

export const seAnota = nombre => Object.hasOwn(FRASES, nombre);
const EQUIPO = ['personas', 'invitaciones', 'solicitudes', 'rangos', 'dominio', 'empleados', 'rolesPos', 'tablets', 'areas', 'fichas', 'bodegas', 'archivadas'];
const PARTES = {
  guardarProducto: (E, d) => ({ producto: E.productos.find(p => p.id === d.id) }),
  guardarProveedor: (E, d) => ({ proveedor: E.proveedores.find(v => v.id === d.id) }),
  configurarCorreo: E => ({ correo: E.correo }),
  ponerMeta: E => ({ metas: E.metas }),
  guardarMetas: E => ({ metas: E.metas }),
  editarCliente: (E, d) => ({ cliente: E.clientes.find(c => c.id === d.clienteId) }),
  quitarLinea: (E, d) => ({ linea: E.extracto?.find(l => l.id === d.lineaId) }),
};
/** Solo las partes que miran las frases: copiar toda la empresa en cada cambio saldría caro. */
export const fotoDe = (E, nombre, datos) => structuredClone(PARTES[nombre]?.(E, datos ?? {})
  ?? Object.fromEntries(EQUIPO.filter(k => E[k] !== undefined).map(k => [k, E[k]])));
/** Lo que hay que anotar: una lista de { texto, tipo?, plata? }. */
export const anotaciones = (nombre, antes, E, datos, nombres, resultado) => [FRASES[nombre](antes, E, datos ?? {}, nombres, resultado ?? {})].flat()
  .filter(Boolean).map(x => typeof x === 'string' ? { texto: x } : x);
