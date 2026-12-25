// «Importar información del negocio»: junta lo que se leyó de uno o varios materiales, lo compara con lo que el bot ya
// sabe y arma la revisión: qué es nuevo, qué completa algo y qué hay que elegir porque dice dos cosas distintas.
// Nada se guarda solo: aplicar() escribe únicamente lo que el dueño dejó marcado y ya eligió.
// Sin pantalla ni red, para probarlo solo; la revisión se dibuja en bot-flujo.js.

export const ORDEN = ['negocio', 'productos', 'sucursales', 'delivery', 'pagos', 'preguntas', 'garantias', 'promos', 'memoria'];
/** En qué sección se ve cada tipo de la memoria del negocio. */
export const seccionDeMemoria = tipo => (tipo === 'garantia' ? 'garantias' : tipo === 'promocion' || tipo === 'regla' ? 'promos' : 'memoria');

const limpio = v => String(v ?? '').trim();
/** Para comparar: sin mayúsculas, acentos, espacios de más ni punto final. */
export const norm = v => limpio(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').replace(/[\s.]+$/, '');
/** «$4», «4.00» y «B/. 4» son el mismo precio. */
export const normPrecio = v => {
  const t = limpio(v).replace(/B\/\.?|US\$|USD|\$|\s|,(?=\d{3}\b)/gi, '');
  return /^\d+([.,]\d+)?$/.test(t) ? String(Number(t.replace(',', '.'))) : norm(v);
};

/** Un dato con lo que ya había (antes) y lo que trae cada material. Con más de un valor distinto hay que elegir. */
function campo(k, etiqueta, antes, nuevos, comparar = norm) {
  const opciones = [];
  const suma = (valor, fuente, actual) => {
    if (!limpio(valor)) return;
    const ya = opciones.find(o => comparar(o.valor) === comparar(valor));
    if (ya) { if (fuente && !ya.fuentes.includes(fuente)) ya.fuentes.push(fuente); return; }
    opciones.push({ valor: limpio(valor), fuentes: fuente ? [fuente] : [], actual });
  };
  suma(antes, '', true);
  for (const n of nuevos) suma(n.valor, n.fuente, false);
  const elegir = opciones.length > 1;
  return { k, etiqueta, antes: limpio(antes), opciones, elegir, cambia: opciones.some(o => !o.actual), valor: elegir ? null : opciones[0]?.valor ?? '' };
}
const agrupar = (lista, clave) => {
  const grupos = new Map();
  for (const x of lista) { const k = clave(x); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(x); }
  return [...grupos];
};
const valores = (grupo, k) => grupo.map(x => ({ valor: x[k], fuente: x._fuente }));

/**
 * lecturas: [{ fuente: 'menu.pdf', L }] (L como lo devuelve bot-leer). K: el conocimiento del borrador. pagos: las
 * formas de pago guardadas. seccion: si se importó desde una sección, solo esa.
 * Devuelve { items, repetidos, fuentes, notas: [] }.
 */
export function revision(lecturas, K, pagos = [], seccion = '') {
  const todo = k => lecturas.flatMap(({ fuente, L }) => (Array.isArray(L?.[k]) ? L[k] : []).map(x => ({ ...x, _fuente: fuente })));
  const items = [];
  let repetidos = 0;
  const poner = (sec, tipo, ref, campos, extra = {}) => {
    const nuevo = ref === null;
    if (!nuevo && !campos.some(c => c.cambia)) { repetidos++; return; }
    items.push({ id: `r${items.length}`, seccion: sec, tipo, ref, nuevo, incluir: true, campos, ...extra });
  };

  // a qué se dedica: solo se propone si todavía no lo dijo (no se le cambia lo que ya eligió)
  const oficio = lecturas.map(l => ({ ...l.L?.negocio, _fuente: l.fuente })).filter(n => n.giro);
  if (oficio.length && !K.giro) {
    const n = oficio[0];
    items.push({ id: `r${items.length}`, seccion: 'negocio', tipo: 'negocio', ref: null, nuevo: true, incluir: true,
      campos: [campo('giro', 'Tipo de negocio', '', [{ valor: n.giro, fuente: n._fuente }]), campo('rubro', 'De qué es', '', [{ valor: n.de_que_es, fuente: n._fuente }])] });
  }
  // atiende solo por internet: queda como su «dirección», para no volver a pedirla
  const enLinea = lecturas.some(l => l.L?.negocio?.solo_en_linea) && !(K.sucursales ?? []).some(s => limpio(s.direccion));

  for (const [clave, g] of agrupar(todo('productos').filter(p => limpio(p.nombre)), p => norm(p.nombre))) {
    const ya = (K.productos ?? []).find(p => norm(p.nombre) === clave);
    poner('productos', 'producto', ya ? clave : null, [
      campo('nombre', 'Producto o servicio', ya?.nombre, valores(g, 'nombre')),
      campo('precio', 'Precio', ya?.precio, valores(g, 'precio'), normPrecio),
      campo('detalle', 'Detalle', ya?.detalle, valores(g, 'detalle')),
    ]);
  }

  // un local sin nombre es el mismo que ya tiene (o el único que trae el material)
  const locales = (K.sucursales ?? []).filter(s => limpio(s.nombre) || limpio(s.direccion) || limpio(s.horario));
  const traidos = todo('sucursales');
  if (enLinea && !traidos.some(s => limpio(s.direccion))) traidos.push({ nombre: '', direccion: 'Solo en línea (sin local)', horario: '', mapa: '', _fuente: lecturas[0].fuente });
  const nombres = [...new Set(traidos.map(s => norm(s.nombre)).filter(Boolean))];
  const claveLocal = s => {
    const n = norm(s.nombre);
    if (locales.length === 1 && (!n || (!norm(locales[0].nombre) && nombres.length === 1))) return norm(locales[0].nombre);
    if (n) return n;
    return nombres.length === 1 ? nombres[0] : locales.length ? norm(locales[0].nombre) : '';
  };
  for (const [clave, g] of agrupar(traidos, claveLocal)) {
    const ya = locales.find(s => norm(s.nombre) === clave);
    poner('sucursales', 'sucursal', ya ? clave : null, [
      campo('horario', 'Horario', ya?.horario, valores(g, 'horario')),
      campo('direccion', 'Dirección', ya?.direccion, valores(g, 'direccion')),
      campo('nombre', 'Nombre del local', ya?.nombre, valores(g, 'nombre')),
      campo('mapa', 'Enlace del mapa', ya?.mapa, valores(g, 'mapa')),
    ]);
  }

  const envios = todo('delivery');
  if (envios.length) {
    const d = K.delivery ?? {};
    const hay = v => (v.hay || (v.zonas || v.costo ? 'si' : ''));
    const campos = [
      campo('hay', '¿Haces entregas?', d.hay === true ? 'si' : d.hay === false ? 'no' : '', envios.map(x => ({ valor: hay(x), fuente: x._fuente }))),
      campo('zonas', 'Zonas', d.zonas, valores(envios, 'zonas')),
      campo('costo', 'Costo', d.costo, valores(envios, 'costo')),
      campo('tiempo', 'Tiempo', d.tiempo, valores(envios, 'tiempo')),
      campo('minimo', 'Pedido mínimo', d.minimo, valores(envios, 'minimo')),
    ];
    const vacio = d.hay == null && !['zonas', 'costo', 'tiempo', 'minimo'].some(k => limpio(d[k]));
    poner('delivery', 'delivery', vacio ? null : 'delivery', campos);
  }

  const cobros = todo('pagos');
  for (const [, g] of agrupar(cobros, p => `${p.tipo} ${norm(p.titulo)}`)) {
    const { tipo } = g[0];
    const delTipo = pagos.filter(p => p.tipo === tipo);
    const ya = pagos.find(p => g.some(x => norm(x.detalle) && norm(x.detalle) === norm(p.detalle)))
      ?? delTipo.find(p => norm(p.titulo) === norm(g[0].titulo))
      ?? (delTipo.length === 1 && cobros.filter(p => p.tipo === tipo).every(p => norm(p.titulo) === norm(g[0].titulo)) ? delTipo[0] : null);
    poner('pagos', 'pago', ya ? ya.id : null, [
      campo('titulo', 'Nombre', ya?.titulo, ya ? [] : valores(g, 'titulo')),
      campo('detalle', 'Lo que ve el cliente', ya?.detalle, valores(g, 'detalle')),
    ], { pago: tipo });
  }

  for (const [clave, g] of agrupar(todo('preguntas').filter(q => limpio(q.pregunta) && limpio(q.respuesta)), q => norm(q.pregunta))) {
    const ya = (K.preguntas ?? []).find(q => norm(q.pregunta) === clave);
    poner('preguntas', 'pregunta', ya ? clave : null, [
      campo('pregunta', 'Pregunta', ya?.pregunta, valores(g, 'pregunta')),
      campo('respuesta', 'Respuesta', ya?.respuesta, valores(g, 'respuesta')),
    ]);
  }

  // memoria: se agrupa por la frase; si dice que contradice otra, se junta con ella para que elija
  const frases = todo('memoria').filter(m => limpio(m.texto));
  const guardadas = (K.memoria ?? []).filter(m => limpio(m.texto));
  const raiz = new Map();
  for (const m of frases) {
    const c = norm(m.contradice), t = norm(m.texto);
    if (c && c !== t && (guardadas.some(x => norm(x.texto) === c) || frases.some(x => norm(x.texto) === c))) raiz.set(t, raiz.get(c) ?? c);
  }
  for (const [clave, g] of agrupar(frases, m => raiz.get(norm(m.texto)) ?? norm(m.texto))) {
    const ya = guardadas.find(x => norm(x.texto) === clave);
    const tipo = ya?.tipo ?? g[0].tipo;
    const campos = [campo('texto', 'Texto', ya?.texto, valores(g, 'texto'))];
    if (tipo === 'promocion') campos.push(campo('vence', 'Válida hasta', ya?.vence, valores(g, 'vence')));
    poner(seccionDeMemoria(tipo), 'memoria', ya ? clave : null, campos, { memoria: tipo });
  }

  const elegidos = seccion ? items.filter(i => i.seccion === seccion) : items;
  return {
    items: elegidos.sort((a, b) => ORDEN.indexOf(a.seccion) - ORDEN.indexOf(b.seccion)),
    fuera: items.length - elegidos.length,
    repetidos,
    fuentes: lecturas.map(l => l.fuente),
  };
}

/** Qué es cada dato: nuevo, completa algo que faltaba, choca con lo guardado o los materiales no coinciden. */
export function estadoItem(item) {
  const conflicto = item.campos.filter(c => c.elegir);
  if (conflicto.some(c => c.antes)) return 'cambia';
  if (conflicto.length) return 'elegir';
  return item.nuevo ? 'nuevo' : 'completa';
}
/** Datos marcados en los que todavía no se eligió cuál es el correcto. */
export const sinElegir = items => items.filter(i => i.incluir).reduce((n, i) => n + i.campos.filter(c => c.valor === null).length, 0);
/** «Usar lo nuevo» / «Conservar lo mío»: resuelve de una vez lo que choca con lo guardado. */
export function resolverTodo(items, nuevo) {
  for (const i of items) {
    for (const c of i.campos) {
      if (!c.elegir || !c.antes) continue;
      const otras = c.opciones.filter(o => !o.actual);
      if (!nuevo) c.valor = c.antes;
      else if (otras.length === 1) c.valor = otras[0].valor;
    }
  }
}

/**
 * Escribe en K (y en las formas de pago) lo que quedó marcado. topes: { productos, sucursales, preguntas, memoria }.
 * pagos: { lista, agregar, editar }. Devuelve { guardados, secciones: [], sinLugar }.
 */
export function aplicar(items, K, pagos, topes) {
  let guardados = 0, sinLugar = 0;
  const secciones = new Set();
  const vacia = f => !Object.entries(f).some(([k, v]) => k !== 'tipo' && limpio(v));
  for (const k of ['productos', 'sucursales', 'preguntas', 'memoria']) K[k] = (K[k] ?? []).filter(f => !vacia(f));
  const agregar = (k, fila) => {
    if (K[k].length >= topes[k]) { sinLugar++; return false; }
    K[k].push(fila); return true;
  };
  for (const item of items.filter(i => i.incluir)) {
    // solo lo que tiene valor: lo vacío no borra nada
    const v = Object.fromEntries(item.campos.filter(c => limpio(c.valor)).map(c => [c.k, limpio(c.valor)]));
    let ok = false;
    const poner = (k, ya, base) => { if (ya) { Object.assign(ya, v); return true; } return agregar(k, { ...base, ...v }); };
    if (item.tipo === 'negocio' && v.giro) { K.giro = v.giro; if (v.giro === 'otro' && v.rubro) K.giroOtro = v.rubro; ok = true; }
    else if (item.tipo === 'producto' && v.nombre) ok = poner('productos', K.productos.find(p => norm(p.nombre) === item.ref), { nombre: '', precio: '', detalle: '' });
    else if (item.tipo === 'sucursal') ok = poner('sucursales', item.ref === null ? null : K.sucursales.find(s => norm(s.nombre) === item.ref), { nombre: '', direccion: '', horario: '', mapa: '' });
    else if (item.tipo === 'pregunta' && v.pregunta && v.respuesta) ok = poner('preguntas', K.preguntas.find(q => norm(q.pregunta) === item.ref), { pregunta: '', respuesta: '' });
    else if (item.tipo === 'memoria' && v.texto) ok = poner('memoria', K.memoria.find(m => norm(m.texto) === item.ref), { tipo: item.memoria, texto: '', vence: '' });
    else if (item.tipo === 'delivery') {
      const { hay, ...resto } = v;
      Object.assign(K.delivery, resto);
      if (hay) K.delivery.hay = hay === 'si';
      else if (K.delivery.hay == null && (resto.zonas || resto.costo)) K.delivery.hay = true;
      ok = true;
    } else if (item.tipo === 'pago') {
      const ya = item.ref === null ? null : pagos.lista.find(p => p.id === item.ref);
      const x = { tipo: item.pago, titulo: v.titulo || ya?.titulo || '', detalle: v.detalle || ya?.detalle || '' };
      if (ya) pagos.editar(ya.id, x); else pagos.agregar(x);
      ok = true;
    }
    if (ok) { guardados++; secciones.add(item.seccion); }
  }
  return { guardados, secciones: [...secciones], sinLugar };
}
