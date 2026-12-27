/* Enlaza Cuentas — el asistente con IA, del lado de la app.
   La conversación vive aquí (y en sessionStorage). Cada vuelta: la app manda la conversación al servidor
   (función cuadre-asistente), Claude responde con texto o pide herramientas. Las que leen se corren solas con los datos
   de la persona; las que cambian algo esperan su confirmación (tarjeta «¿Lo registro?»). En la demostración responde un
   asistente de ejemplo con las mismas herramientas.
   Probado en pruebas/asistente.test.js (con un db de mentira). */

export const CAMBIAN = new Set(['registrar_gasto', 'registrar_venta', 'registrar_cobro', 'pagar_factura', 'aplicar_sugerencias']);
// qué permiso pide cada una: lo mismo que exige la base (quien «registra» anota ventas y gastos; cobros, pagos y banco son de la contabilidad)
const NECESITA = { registrar_gasto: 'registrar', registrar_venta: 'registrar', registrar_cobro: 'contabilidad', pagar_factura: 'contabilidad', aplicar_sugerencias: 'contabilidad' };
const c2 = n => Math.round((Number(n) || 0) * 100) / 100;
const usd = n => `$${c2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const corto = (s, n = 80) => String(s ?? '').slice(0, n);

/** Las herramientas, con el db (datos.js) y el módulo contable que se les pasen. Cada una devuelve un objeto (va como JSON a Claude). */
export function herramientas(db, C, { mesActual, ir } = {}) {
  const p = db.permisos(), mesDe = m => /^\d{4}-\d{2}$/.test(m ?? '') ? m : mesActual();
  const fila = (x, tipo) => tipo === 'ventas' ? { id: x.id, fecha: x.fecha, cliente: corto(x.cliente), concepto: corto(x.concepto), monto: c2(x.monto), forma: x.forma, factura: x.numero_factura || undefined }
    : tipo === 'gastos' ? { id: x.id, fecha: x.fecha, proveedor: corto(x.proveedor), concepto: corto(x.concepto), categoria: x.categoria, monto: c2(x.monto), itbms: c2(x.itbms), forma: x.forma, factura: x.numero_factura || undefined }
    : { id: x.id, fecha: x.fecha, descripcion: corto(x.descripcion), monto: c2(x.monto), cuadrado: !!(x.cuadra_tipo || x.contra_cuenta) };
  const FORMAS = ['efectivo', 'yappy', 'transferencia', 'tarjeta', 'credito', 'otro'];
  const normal = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const PISTAS = [[/insumo|materia|mercan|harina|compra|ingredient|inventar/, 'Compras e insumos'], [/alquiler|renta|arrend/, 'Alquiler'], [/luz|agua|internet|telefon|servicio|electric|ensa|naturgy|cable/, 'Servicios (luz, agua, internet)'],
    [/gasolina|combust|transporte|taxi|uber|flete/, 'Transporte y combustible'], [/publicidad|anuncio|marketing|facebook|instagram/, 'Publicidad'], [/comision|banco|cargo/, 'Comisiones y bancos'],
    [/impuesto|dgi|municip|tasa/, 'Impuestos'], [/manten|repar|ferret/, 'Mantenimiento'], [/planilla|salario|sueldo/, 'Planilla']];
  const categoria = c => { const cats = db.categorias?.() ?? []; const n = normal(c); const exacta = cats.find(x => normal(x) === n); if (exacta) return exacta;
    const pista = PISTAS.find(([re]) => re.test(n))?.[1]; return cats.includes(pista) ? pista : cats.find(x => n && normal(x).includes(n)) ?? 'Otros'; };
  /** Las sugerencias del banco de un mes que cumplen lo pedido: grupos, texto que debe tener (o no) el movimiento. */
  const elegirSugerencias = ({ mes, grupos, contiene = '', excepto = '' } = {}) => {
    const m0 = mesDe(mes), si = normal(contiene).trim(), no = normal(excepto).trim();
    return db.sugerenciasPorGrupo(db.banco().filter(m => m.fecha.startsWith(m0)))
      .filter(g => !Array.isArray(grupos) || !grupos.length || grupos.includes(g.grupo))
      .flatMap(g => g.movimientos)
      .filter(({ m, s }) => { const t = normal(`${m.descripcion} ${s.texto}`); return (!si || t.includes(si)) && (!no || !t.includes(no)); });
  };
  /** Por qué esta persona no puede hacer eso (o null). Se revisa antes de ofrecer la tarjeta: nunca decir «Listo» a algo que no se guarda. */
  const negado = nombre => {
    if (!NECESITA[nombre]) return null;
    if (db.listo?.() && db.habilitado && !db.habilitado()) return { error: 'El plan está vencido: se puede consultar, pero no registrar.' };
    if (db.permisos()[NECESITA[nombre]]) return null;
    return { error: NECESITA[nombre] === 'registrar' ? 'Tu rol es «solo mira»: puedes consultar, pero no registrar.' : 'Tu rol no permite registrar cobros, pagos ni cambios del banco: eso lo hace el dueño o el contador.' };
  };
  const H = {
    /** Antes de mostrar la tarjeta: el pedido tal como se va a guardar. */
    preparar: (nombre, x = {}) => {
      const fecha = FECHA.test(x.fecha ?? '') ? x.fecha : new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
      if (nombre === 'registrar_gasto') return { ...x, fecha, categoria: categoria(x.categoria || x.concepto), forma: FORMAS.includes(x.forma) ? x.forma : 'otro', monto: c2(x.monto), itbms: c2(x.itbms) };
      if (nombre === 'registrar_venta') return { ...x, fecha, forma: FORMAS.includes(x.forma) ? x.forma : 'otro', monto: c2(x.monto), itbms: c2(x.itbms) };
      if (nombre === 'aplicar_sugerencias') { const L = elegirSugerencias(x); return { ...x, mes: mesDe(x.mes), cantidad: L.length, total: c2(L.reduce((s, { m }) => s + m.monto, 0)),
        grupos_elegidos: [...new Set(L.map(({ s }) => db.GRUPOS_SUGERENCIA[s.grupo]?.titulo ?? s.grupo))] }; }
      return { ...x, fecha, monto: c2(x.monto) };
    },
    resumen_del_mes: ({ mes } = {}) => { const m = mesDe(mes), R = db.mes(m), L = p.ver && db.libro && C?.resultados ? C.resultados(db.libro(), `${m}-01`, `${m}-31`) : null;
      return { mes: m, nota: 'entro y salio van con ITBMS y sin planilla; segun_los_libros va sin ITBMS y con planilla (es lo que muestran Resumen y Estados)',
        ...(L ? { segun_los_libros: { ingresos: c2(L.totalIngresos), gastos: c2(L.totalGastos), resultado: c2(L.utilidad) } } : {}), entro: c2(R.entro), salio: c2(R.salio), queda: c2(R.queda), ventas: R.ventas.length, gastos: R.gastos.length,
        gastos_por_categoria: R.porCategoria.slice(0, 8).map(x => ({ categoria: x.nombre, monto: c2(x.monto) })),
        ventas_por_sucursal: R.porSucursal.slice(0, 8).map(x => ({ sucursal: x.nombre, monto: c2(x.monto) })),
        ...(p.ver ? { banco_sin_cuadrar: R.sinCuadrar, itbms_neto_aprox: c2(R.itbmsNeto) } : {}), mes_cerrado: db.mesCerrado(m) }; },
    buscar: ({ tipo, texto = '', desde = '', hasta = '' } = {}) => {
      if (tipo === 'banco' && !p.ver) return { error: 'Tu rol no ve el banco.' };
      const lista = tipo === 'ventas' ? db.ventas() : tipo === 'gastos' ? db.gastos() : tipo === 'banco' ? db.banco() : null;
      if (!lista) return { error: 'tipo debe ser ventas, gastos o banco' };
      const t = String(texto).toLowerCase().trim();
      const r = lista.filter(x => (!desde || x.fecha >= desde) && (!hasta || x.fecha <= hasta) && (!t || [x.cliente, x.proveedor, x.concepto, x.descripcion, x.categoria, x.numero_factura].some(v => String(v ?? '').toLowerCase().includes(t))))
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      return { total_encontrados: r.length, ...(p.ver ? { suma: c2(r.reduce((s, x) => s + (+x.monto || 0), 0)) } : {}), resultados: r.slice(0, 25).map(x => fila(x, tipo)) };
    },
    pendientes: () => { const m = mesActual(), R = db.mes(m);
      return { por_revisar_en_bandeja: db.porRevisar().length, documentos: db.porRevisar().slice(0, 5).map(b => db.avisoDe(b)),
        ...(p.ver ? { banco_sin_cuadrar: R.sinCuadrar,
          por_cobrar_vencido: c2(db.porCobrar().filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0)),
          por_pagar_vencido: c2(db.porPagar().filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0)),
          falta_para_cerrar_el_mes: db.mesCerrado(m) ? [] : db.listaDeCierre(m).filter(x => !x.ok).map(x => x.texto),
          proximos_vencimientos: db.proximos(21).slice(0, 8).map(x => ({ fecha: x.fecha, que: x.titulo, dias: x.dias })) } : {}) }; },
    por_cobrar: () => ({ total: c2(db.porCobrar().reduce((s, x) => s + x.saldo, 0)), facturas: db.porCobrar().slice(0, 40).map(x => ({ venta_id: x.venta.id, cliente: corto(x.venta.cliente), factura: x.venta.numero_factura || undefined, fecha: x.venta.fecha, saldo: c2(x.saldo), vence: x.vence, estado: x.estado, dias: x.dias })) }),
    por_pagar: () => ({ total: c2(db.porPagar().reduce((s, x) => s + x.saldo, 0)), facturas: db.porPagar().slice(0, 40).map(x => ({ gasto_id: x.gasto.id, proveedor: corto(x.gasto.proveedor), factura: x.gasto.numero_factura || undefined, fecha: x.gasto.fecha, saldo: c2(x.saldo), vence: x.vence, estado: x.estado, dias: x.dias })) }),
    estados_financieros: ({ desde, hasta } = {}) => {
      if (!FECHA.test(desde ?? '') || !FECHA.test(hasta ?? '')) return { error: 'desde y hasta son fechas AAAA-MM-DD' };
      const A = db.libro(), R = C.resultados(A, desde, hasta), B = C.balance(A, hasta);
      return { resultados: { ingresos: c2(R.totalIngresos), costo_de_ventas: c2(R.costoVentas), utilidad_bruta: c2(R.utilidadBruta), margen_bruto_pct: R.margenBruto, gastos: c2(R.totalGastos), utilidad: c2(R.utilidad),
          gastos_por_cuenta: R.gastos.slice(0, 12).map(x => ({ cuenta: x.nombre, monto: c2(x.monto) })) },
        balance: { activos: c2(B.totalActivos), pasivos: c2(B.totalPasivos), patrimonio: c2(B.totalPatrimonio), cuadra: B.cuadra } };
    },
    itbms: ({ mes } = {}) => { const m = mesDe(mes), I = db.itbms430(m);
      return { mes: m, ventas_gravadas: c2(I.ventasGravadas), itbms_cobrado: c2(I.debito), compras_gravadas: c2(I.comprasGravadas), credito_fiscal: c2(I.credito), por_tasa: I.porTasa,
        retenciones: c2(I.retenciones), saldo_anterior_a_favor: c2(I.saldoAnterior), a_pagar: c2(I.aPagar), saldo_a_favor_siguiente: c2(I.saldoSiguiente),
        facturas_sin_ruc: (I.facturasSinRuc ?? []).length, credito_sin_ruc_no_usado: c2(I.creditoSinRuc), vence: 'el 15 del mes siguiente' }; },
    planilla: () => ({ empleados: db.empleados().filter(e => !e.salida).map(e => ({ nombre: corto(e.nombre), cargo: corto(e.cargo), salario: c2(e.salario), pago: e.pago })),
      ultimas_planillas: db.planillas().slice(-4).map(x => { const T = db.totalesDe(x); return { periodo: db.nombrePlanilla(x), estado: x.estado, bruto: c2(T.bruto), neto: c2(T.neto), costo_total: c2(T.costo) }; }),
      prestaciones: db.prestacionesActuales().slice(0, 30) }),
    ir_a: ({ seccion } = {}) => { ir?.(seccion); return { ok: true, seccion }; },
    sugerencias_del_banco: ({ mes } = {}) => {
      if (!p.ver) return { error: 'Tu rol no ve el banco.' };
      const m0 = mesDe(mes);
      return { mes: m0, grupos: db.sugerenciasPorGrupo(db.banco().filter(m => m.fecha.startsWith(m0))).map(g => ({ grupo: g.grupo, que_es: g.titulo, que_hace: g.que,
        cuenta_propuesta: g.contra ?? undefined, cantidad: g.movimientos.length, total: c2(g.total),
        ejemplos: g.movimientos.slice(0, 6).map(({ m, s }) => ({ id: m.id, fecha: m.fecha, descripcion: corto(m.descripcion), monto: c2(m.monto), sugerencia: s.texto })) })) };
    },
    // las que cambian algo (la app las corre solo después del «sí» de la persona)
    registrar_gasto: x => { const g = { fecha: FECHA.test(x.fecha ?? '') ? x.fecha : undefined, proveedor: x.proveedor, concepto: x.concepto ?? '', categoria: x.categoria || 'Otros', monto: c2(x.monto), itbms: c2(x.itbms), forma: x.forma || 'otro', numero_factura: x.numero_factura ?? '' };
      const [n] = db.agregarGastos([g]); return n ? { ok: true, id: n.id, registrado: fila(n, 'gastos') } : { error: 'No se pudo registrar: revisa la fecha (¿mes cerrado?) y el monto.' }; },
    registrar_venta: x => { const [n] = db.agregarVentas([{ fecha: x.fecha, cliente: x.cliente ?? '', concepto: x.concepto ?? '', monto: c2(x.monto), itbms: x.itbms == null && db.cobraItbms() ? c2(c2(x.monto) * 7 / 107) : c2(x.itbms), forma: x.forma || 'otro', numero_factura: x.numero_factura ?? '' }]);
      return n ? { ok: true, id: n.id, registrado: fila(n, 'ventas') } : { error: 'No se pudo registrar: revisa la fecha (¿mes cerrado?) y el monto.' }; },
    registrar_cobro: x => { const r = db.registrarCobro({ venta_id: x.venta_id, fecha: x.fecha, monto: x.monto, forma: x.forma || 'transferencia' }); return r.error ? { error: r.error } : { ok: true, saldo_que_queda: c2(r.saldo) }; },
    aplicar_sugerencias: x => {
      const L = elegirSugerencias(x), cuenta = /^[1-5]\d{3}(-\d{2})?$/.test(x.cuenta ?? '') ? x.cuenta : undefined;
      let hechos = 0, fallas = 0;
      for (const { m } of L) db.aplicarSugerencia(m.id, { contra: cuenta }).error ? fallas++ : hechos++;
      return { ok: true, aplicadas: hechos, ya_no_tenian_sugerencia: fallas };
    },
    pagar_factura: x => { const r = db.registrarPago({ gasto_id: x.gasto_id, fecha: x.fecha, monto: x.monto, forma: x.forma || 'transferencia' }); return r.error ? { error: r.error } : { ok: true, saldo_que_queda: c2(r.saldo) }; },
  };
  for (const nombre of CAMBIAN) { const hacer = H[nombre]; H[nombre] = x => negado(nombre) ?? hacer(x); }
  // quien «registra» no ve totales ni nada de la contabilidad (el servidor tampoco le ofrece estas herramientas)
  if (!p.ver) for (const nombre of ['resumen_del_mes', 'por_cobrar', 'por_pagar', 'estados_financieros', 'itbms', 'planilla']) H[nombre] = () => ({ error: 'Los totales y la contabilidad los ve el dueño o el contador.' });
  // «negado» no es una herramienta que se le pueda pedir al modelo: queda fuera de las que se recorren por nombre
  return Object.defineProperty(H, 'negado', { value: negado });
}

/** Lo que se le muestra a la persona para confirmar una herramienta que cambia algo. */
export function propuesta(nombre, x = {}) {
  const f = x.fecha ? ` · ${x.fecha}` : '';
  if (nombre === 'registrar_gasto') return { titulo: '¿Registro este gasto?', lineas: [`${x.proveedor || 'Sin proveedor'} · ${usd(x.monto)}${f}`, [x.categoria, x.itbms ? `ITBMS ${usd(x.itbms)}` : '', x.forma === 'credito' ? 'a crédito' : x.forma].filter(Boolean).join(' · ')] };
  if (nombre === 'registrar_venta') return { titulo: '¿Registro esta venta?', lineas: [`${x.cliente || 'Venta'} · ${usd(x.monto)}${f}`, [x.concepto, x.itbms ? `ITBMS ${usd(x.itbms)}` : '', x.forma === 'credito' ? 'a crédito' : x.forma].filter(Boolean).join(' · ')] };
  if (nombre === 'registrar_cobro') return { titulo: '¿Registro este cobro?', lineas: [`${usd(x.monto)}${f}`, x.forma || 'transferencia'] };
  if (nombre === 'aplicar_sugerencias') return { titulo: `¿Aplico ${x.cantidad === 1 ? '1 sugerencia' : `${x.cantidad ?? 0} sugerencias`} del banco?`, lineas: [(x.grupos_elegidos ?? []).join(' · ') || 'Sin sugerencias que cumplan eso', [x.mes, x.contiene ? `solo con «${x.contiene}»` : '', x.excepto ? `menos las que dicen «${x.excepto}»` : '', x.cuenta ? `en la cuenta ${x.cuenta}` : '', x.total !== undefined ? `total ${usd(x.total)}` : ''].filter(Boolean).join(' · ')] };
  if (nombre === 'pagar_factura') return { titulo: '¿Registro este pago al proveedor?', lineas: [`${usd(x.monto)}${f}`, x.forma || 'transferencia'] };
  return { titulo: '¿Lo hago?', lineas: [] };
}

/** Texto del asistente a HTML seguro: escapa todo y solo permite **negritas**, listas con «- » y enlaces a secciones [texto](#/seccion). */
export function aHtml(texto, esc) {
  // enlaces a secciones → botón; montos ($1,234.56) resaltados; **negrita**; listas con niveles (2+ espacios = sublista); «## título»
  const inline = t => t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])(−?-?\$\s?\d[\d,]*(?:\.\d{2})?)/g, '$1<span class="cu-asis__monto">$2</span>')
    .replace(/\[([^\]]+)\]\((#\/[a-z]+)\)/g, '<a class="cu-asis__ir" href="$2">$1 →</a>');
  const lineas = esc(String(texto ?? '')).split('\n');
  let html = '', nivel = 0, num = false;
  const cerrar = hasta => { while (nivel > hasta) { html += num && nivel === 1 ? '</ol>' : '</ul>'; nivel--; } };
  for (const l of lineas) {
    const m = /^(\s*)(?:([-•*])|(\d+)[.)])\s+(.*)$/.exec(l);
    if (m) {
      const quiere = m[1].replace(/\t/g, '  ').length >= 2 ? 2 : 1;
      if (quiere === 1 && nivel === 0) num = !!m[3];
      while (nivel < quiere) { html += num && nivel === 0 ? '<ol>' : '<ul>'; nivel++; }
      cerrar(quiere);
      html += `<li>${inline(m[4])}</li>`; continue;
    }
    cerrar(0);
    const t = /^\s*#{1,4}\s+(.*)$/.exec(l);
    if (t) { html += `<p class="cu-asis__tit">${inline(t[1])}</p>`; continue; }
    if (l.trim()) html += `<p>${inline(l)}</p>`;
  }
  cerrar(0);
  return html;
}

/**
 * Una conversación. pedir(mensajes) → { content, stop_reason } o { error }. correr: las herramientas.
 * confirmar(nombre, input) → Promise<boolean> (la tarjeta de la pantalla). alCambiar() redibuja.
 */
export function conversacion({ pedir, correr, confirmar, alCambiar = () => {}, guardado = [] }) {
  const mensajes = guardado;
  let ocupado = false;
  async function enviar(texto, contexto = '') {
    if (ocupado || !String(texto).trim()) return;
    const pregunta = String(texto).slice(0, 4000), ctx = String(contexto ?? '').slice(0, 4000).replace(/<\/?contexto>/g, '');
    ocupado = true; mensajes.push({ role: 'user', content: ctx ? [{ type: 'text', text: `<contexto>\n${ctx}\n</contexto>` }, { type: 'text', text: pregunta }] : pregunta }); alCambiar();
    try {
      for (let vuelta = 0; vuelta < 8; vuelta++) {
        // a la API va solo { role, content }, siempre igual a como se mandó antes (solo se agrega al final)
        const r = await pedir(mensajes.map(({ role, content }) => ({ role, content })));
        if (r.error) { mensajes.push({ role: 'assistant', content: [{ type: 'text', text: r.error }], error: true }); break; }
        mensajes.push({ role: 'assistant', content: r.content }); alCambiar();
        if (r.stop_reason !== 'tool_use') break;
        const resultados = [];
        for (const t of r.content.filter(b => b.type === 'tool_use')) {
          let salida;
          const no = CAMBIAN.has(t.name) ? correr.negado?.(t.name) : null;
          if (!correr[t.name] || t.name === 'preparar' || t.name === 'negado') salida = { error: 'Esa herramienta no existe aquí.' };
          else if (no) salida = no;
          else {
            const entrada = CAMBIAN.has(t.name) && correr.preparar ? correr.preparar(t.name, t.input ?? {}) : (t.input ?? {});
            if (CAMBIAN.has(t.name) && !(await confirmar(t.name, entrada))) salida = { error: 'La persona no lo aprobó. No se registró nada.' };
            else { try { salida = correr[t.name](entrada); } catch (e) { salida = { error: 'No se pudo: ' + (e?.message || 'error') }; } }
          }
          resultados.push({ type: 'tool_result', tool_use_id: t.id, content: JSON.stringify(salida), ...(salida?.error ? { is_error: true } : {}) });
        }
        mensajes.push({ role: 'user', content: resultados }); alCambiar();
      }
    } finally { ocupado = false; alCambiar(); }
  }
  /** Lo que se dibuja: burbujas de la persona y del asistente (sin los resultados de herramientas). */
  const burbujas = () => mensajes.flatMap(m => m.role === 'user'
    ? (typeof m.content === 'string' ? [{ de: 'persona', texto: m.content }] : m.content[0]?.type === 'text' ? [{ de: 'persona', texto: m.content[m.content.length - 1].text }] : [])
    : (Array.isArray(m.content) ? m.content.filter(b => b.type === 'text' && b.text.trim()).map(b => ({ de: 'asistente', texto: b.text, error: !!m.error })) : []));
  // la conversación que se manda: sin las marcas propias de la pantalla
  const paraEnviar = () => mensajes.map(({ role, content }) => ({ role, content }));
  return { enviar, burbujas, paraEnviar, mensajes, get ocupado() { return ocupado; } };
}

/** El asistente de ejemplo de la demostración: entiende unas pocas preguntas y usa las mismas herramientas. */
export function asistenteDeEjemplo(correr) {
  let n = 0; const id = () => `ej-${++n}`;
  return async mensajes => {
    const ultimo = mensajes[mensajes.length - 1];
    // respuesta a herramientas: redactar con lo que devolvieron
    if (Array.isArray(ultimo.content) && ultimo.content[0]?.type === 'tool_result') {
      const pedidas = mensajes[mensajes.length - 2].content.filter(b => b.type === 'tool_use');
      const r = JSON.parse(ultimo.content[0].content), t = pedidas[0]?.name;
      const texto = r.error ? `No se hizo: ${r.error}`
        : t === 'resumen_del_mes' ? `En **${r.mes}** ${r.segun_los_libros ? `tus libros dan ingresos de **${usd(r.segun_los_libros.ingresos)}** y gastos de **${usd(r.segun_los_libros.gastos)}** (sin ITBMS, con planilla): ${r.segun_los_libros.resultado >= 0 ? 'ganancia' : 'pérdida'} de **${usd(Math.abs(r.segun_los_libros.resultado))}**` : `entraron **${usd(r.entro)}** y salieron **${usd(r.salio)}**: te quedan **${usd(r.queda)}**`}.\n${r.gastos_por_categoria.slice(0, 3).map(x => `- ${x.categoria}: ${usd(x.monto)}`).join('\n')}${r.banco_sin_cuadrar ? `\nTienes ${r.banco_sin_cuadrar} movimientos del banco sin cuadrar. [Ir a Banco](#/banco)` : ''}`
        : t === 'pendientes' ? `Esto es lo que te falta:\n${[r.por_revisar_en_bandeja ? `- ${r.por_revisar_en_bandeja} documentos por revisar en la [Bandeja](#/bandeja)` : '', r.banco_sin_cuadrar ? `- ${r.banco_sin_cuadrar} movimientos sin cuadrar en el [Banco](#/banco)` : '', r.por_cobrar_vencido ? `- ${usd(r.por_cobrar_vencido)} por cobrar vencido` : '', r.por_pagar_vencido ? `- ${usd(r.por_pagar_vencido)} vencido a proveedores` : '', ...(r.falta_para_cerrar_el_mes ?? []).slice(0, 3).map(x => `- Para cerrar el mes: ${x}`)].filter(Boolean).join('\n') || '- Nada: estás al día.'}`
        : t === 'itbms' ? `ITBMS de **${r.mes}**: cobraste **${usd(r.itbms_cobrado)}** y pagaste **${usd(r.credito_fiscal)}** en compras con RUC. ${r.a_pagar ? `Te toca pagar **${usd(r.a_pagar)}**` : `Quedas con **${usd(r.saldo_a_favor_siguiente)}** a favor`}, a más tardar el 15 del mes siguiente. Confírmalo con tu contador antes de declarar.`
        : t === 'por_cobrar' ? (r.facturas.length ? `Te deben **${usd(r.total)}**:\n${r.facturas.slice(0, 5).map(f => `- ${f.cliente || 'Cliente'}: ${usd(f.saldo)}`).join('\n')}\nEstán en [Ventas](#/ventas).` : 'Nadie te debe: no hay ventas a crédito pendientes.')
        : t === 'por_pagar' ? (r.facturas.length ? `Debes **${usd(r.total)}** a proveedores:\n${r.facturas.slice(0, 5).map(f => `- ${f.proveedor}: ${usd(f.saldo)}`).join('\n')}\nEstán en [Proveedores](#/proveedores).` : 'No le debes nada a ningún proveedor.')
        : t === 'sugerencias_del_banco' ? (r.grupos.length ? `Esto es lo que se parece a tus movimientos pendientes:\n${r.grupos.map(g => `- ${g.que_es}: ${g.cantidad} por ${usd(g.total)}`).join('\n')}\nRevísalos en [Banco](#/banco): nada se concilia sin tu confirmación.` : 'No encontré coincidencias para lo pendiente. En [Banco](#/banco) puedes compararlos uno por uno.')
        : t === 'registrar_gasto' ? `Listo: registré el gasto de **${r.registrado.proveedor}** por **${usd(r.registrado.monto)}** en [Gastos](#/gastos).`
        : t === 'ir_a' ? 'Te llevé allá.' : 'Listo.';
      return { content: [{ type: 'text', text: texto }], stop_reason: 'end_turn' };
    }
    const q = String(typeof ultimo.content === 'string' ? ultimo.content : ultimo.content.at(-1)?.text ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const herramienta = (name, input = {}, antes = '') => ({ content: [...(antes ? [{ type: 'text', text: antes }] : []), { type: 'tool_use', id: id(), name, input }], stop_reason: 'tool_use' });
    const gasto = /registra(r)?\s+(un\s+)?gasto\s+(de|a)\s+(.+?)\s+(por|de)\s+\$?\s*([\d.,]+)/.exec(q);
    if (gasto) return herramienta('registrar_gasto', { fecha: new Date().toISOString().slice(0, 10), proveedor: gasto[4].replace(/\b\w/g, c => c.toUpperCase()), monto: +gasto[6].replace(',', ''), categoria: 'Otros', forma: 'efectivo' });
    if (/itbms|impuesto/.test(q)) return herramienta('itbms');
    if (/me deben?|por cobrar|cobrar/.test(q)) return herramienta('por_cobrar');
    if (/pago|debo/.test(q)) return herramienta('por_pagar');
    if (/movimiento|coincidir/.test(q)) return herramienta('sugerencias_del_banco');
    if (/gastando/.test(q)) return herramienta('resumen_del_mes');
    if (/falta|pendiente|cerrar|que hago|que tengo/.test(q)) return herramienta('pendientes');
    if (/como voy|vendi|resumen|gane|mes/.test(q)) return herramienta('resumen_del_mes');
    if (/banco/.test(q)) return herramienta('ir_a', { seccion: 'banco' }, 'Te llevo al Banco: ahí cuadras cada movimiento con una venta, un cobro, un gasto o un pago.');
    return { content: [{ type: 'text', text: 'Soy el asistente de ejemplo de la demostración: entiendo pocas cosas. Prueba con:\n- ¿Cómo voy este mes?\n- ¿Qué me falta para cerrar el mes?\n- ¿Cuánto ITBMS pago?\n- Registra un gasto de Super 99 por 45.50\nCon el asistente de verdad (con IA) puedes preguntarle lo que quieras de tu negocio.' }], stop_reason: 'end_turn' };
  };
}
