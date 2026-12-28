// Enlaza Inventario: menú y Resumen. Cada una de las demás pantallas tiene su archivo.
import * as L from './logica.js?v=112';
import { S, $, $$, al, esc, dinero, hoy, cuando, puede, mia, yo, producto, dialogo, avisar, repintar, cargar, reiniciar, empezar, limpiarVer, hacer, deshacerImportacion, salir, esTelefono } from './ui.js?v=112';
import { enLaWeb } from './nube.js?v=112';
import { pantallaEntrada } from './entrada.js?v=112';
import { conectarMenu, pintarMenu, pintarPestanas } from './menu.js?v=112';
import { vistaImportar, conectarImportar } from './importar.js?v=112';
import { vistaProductos, conectarProductos, fichaDatos } from './productos.js?v=112';
import { vistaPedidos, conectarPedidos } from './pedidos.js?v=112';
import { vistaClientes, conectarClientes } from './clientes.js?v=112';
import { aQuienCobrar, porDespachar } from './cobros.js?v=112';
import { veBanco } from './dinero.js?v=112';
import { vistaBancos, conectarBancos } from './bancos.js?v=112';
import { vistaFicha, conectarFicha } from './ficha.js?v=112';
import { vistaTablero, conectarTablero } from './tablero.js?v=112';
import { vistaHistorial, conectarHistorial } from './historial.js?v=112';
import { vistaEquipo, conectarEquipo } from './equipo.js?v=112';
import { vistaConexiones, conectarConexiones } from './conexiones.js?v=112';
import { vistaBodega, conectarBodega, escribirAlEncargado } from './bodega.js?v=112';
import { vistaIncidentes, conectarIncidentes } from './incidentes.js?v=112';
import { vistaEntregas, conectarEntregas, abrirEntrega } from './entregas.js?v=112';
import { faltanPasos, vistaPasos, conectarPasos } from './inicio.js?v=112';

// ---------- resumen ----------
function contestar(q) {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return '';
  const hallados = mia().productos.filter(p => `${p.nombre} ${p.codigo} ${Object.values(p.campos).join(' ')}`.toLowerCase().includes(s) && (!yo().bodegas || Object.keys(p.stock).length));
  if (!hallados.length) return 'No encontré ningún producto con eso.';
  if (hallados.length > 1) return `${hallados.length} productos coinciden. Presiona Enter para verlos.`;
  const p = hallados[0];
  return `${p.nombre}: ${Object.entries(p.stock).map(([b, n]) => `${b} ${n}`).join(' · ') || 'sin existencia'} · total ${L.total(p)}`;
}

/** Lo más urgente de cada producto, para ordenar la tabla y ponerle su etiqueta. */
const URGENCIA = { diferencia: [0, 'r', 'No cuadra'], aviso: [1, 'a', 'Te avisaron'], corregido: [4, '', 'Corregido'], vence: [1, 'r', 'Vence pronto'], apartado: [1, 'r', 'Sin mercancía'], precio: [2, 'r', 'Cambió el precio'], incidente: [1, 'r', 'Incidente'], traslado: [3, '', 'En traslado'], bajo: [4, 'a', 'Por agotarse'], parado: [5, 'r', 'Parado'] };
const TOPE = 5;
const num = n => n.toLocaleString('en-US');
const enlace = (a, texto, extra = '') => `<a class="enlace" href="#${a}"${extra}>${texto} →</a>`;

/** Solo los productos con alguna alerta, los más urgentes primero. El catálogo completo está en Productos. */
function existencias(V, pend, plata) {
  const dia = hoy(), marcas = new Map();
  const marcar = (id, tipo) => { const m = URGENCIA[tipo]; if (id && m && m[0] < (marcas.get(id)?.[0] ?? 9)) marcas.set(id, m); };
  for (const x of pend) marcar(x.productoId ?? S.E.traslados.find(t => t.id === x.trasladoId)?.productoId, x.tipo);
  if (plata) for (const p of V.productos) if (L.rotacion(p, dia) === 'parado' && L.total(p)) marcar(p.id, 'parado');
  const visibles = V.productos.filter(p => !yo().bodegas || Object.keys(p.stock).length);
  const orden = visibles.filter(p => marcas.has(p.id)).map(p => [marcas.get(p.id), p]).sort((x, y) => x[0][0] - y[0][0] || x[1].nombre.localeCompare(y[1].nombre, 'es'));
  const etiqueta = m => `<span class="est ${m[1]}">${m[2]}</span>`;
  const celda = (p, b, tope) => {
    const n = p.stock[b];
    return n === undefined ? '<td class="n"><span class="niv sin">—<i></i></span></td>'
      : `<td class="n"><span class="niv ${n === 0 || L.estaBajo(p, b, S.E) ? 'bajo' : ''}">${num(n)}<i><s style="width:${tope ? Math.max(0, Math.round(n / tope * 100)) : 0}%"></s></i></span></td>`;
  };
  const irA = (b, texto) => `<a href="#productos" data-ver-bodega="${esc(b)}" title="Ver los productos de ${esc(b)}">${texto}</a>`;
  return { cuantos: visibles.length, tabla: `<table class="t-exist"><thead><tr><th class="extra">Código</th><th>Producto</th>${V.bodegas.map(b => `<th class="n">${irA(b, esc(b))}</th>`).join('')}<th class="n">Total</th><th class="extra">Estado</th></tr></thead>
    <tbody>${orden.slice(0, TOPE).map(([m, p]) => { const tope = Math.max(...V.bodegas.map(b => p.stock[b] || 0)); return `<tr data-fila="${esc(p.id)}"><td class="extra">${p.codigo ? `<span class="cod">${esc(p.codigo)}</span>` : ''}</td><td class="p-nom"><button type="button">${esc(p.nombre)}</button><span class="solo-movil">${etiqueta(m)}</span></td>${V.bodegas.map(b => celda(p, b, tope)).join('')}<td class="n"><b>${num(L.total(p))}</b></td><td class="extra">${etiqueta(m)}</td></tr>`; }).join('') || `<tr><td colspan="${V.bodegas.length + 4}" class="gris">${visibles.length ? 'Ningún producto con alertas.' : 'Todavía no hay productos aquí.'}</td></tr>`}</tbody>
    ${plata ? `<tfoot><tr><td class="extra"></td><td>Valor</td>${V.bodegas.map(b => `<td class="n">${irA(b, dinero(L.valorBodega(V, b)))}</td>`).join('')}<td class="n">${dinero(V.bodegas.reduce((s, b) => s + L.valorBodega(V, b), 0))}</td><td class="extra"></td></tr></tfoot>` : ''}</table>` };
}

// ---------- las demás áreas, en corto ----------
function vendidoHoy(V) {
  const p = L.pulso(V, hoy(), cuando().hora);
  const contra = (va, antes, que) => antes ? `<em class="${va < antes ? 'baja' : 'sube'}">${va < antes ? '▼' : '▲'} ${Math.abs((va - antes) / antes * 100).toFixed(1)}%</em> ${que}` : `sin ventas ${que.replace('vs. ', '')}`;
  return `<a class="r-hoy" href="#tablero" data-tablero title="Abrir el Tablero"><small>Vendido hoy</small><b>${dinero(p.hoy)}</b><span>${contra(p.hoy, p.ayer, 'vs. ayer a esta hora')}</span><span>7 días: ${dinero(p.semana)}${p.antes ? ` <em class="${p.semana < p.antes ? 'baja' : 'sube'}">${p.semana < p.antes ? '▼' : '▲'} ${Math.abs((p.semana - p.antes) / p.antes * 100).toFixed(1)}%</em>` : ''}</span></a>`;
}
const tarjeta = (titulo, ir, destacado, nota, filas, vacio) => `<section class="caja r-area"><header><h2>${titulo}</h2>${ir}</header>
  ${destacado ? `<p class="r-dato"><b>${destacado}</b><span>${nota}</span></p>` : ''}<ul>${filas.join('') || `<li class="gris">${vacio}</li>`}</ul></section>`;
const fila = (atributos, titulo, detalle) => `<li><button type="button" ${atributos}><b>${titulo}</b><small>${detalle}</small></button></li>`;

function tarjetaPedidos(V, plata) {
  const abiertos = V.pedidos.filter(o => !['recibido', 'cancelado'].includes(o.estado));
  const camino = abiertos.filter(o => o.tipo !== 'consulta' && (o.estado === 'enviado' || o.estado === 'confirmado'));
  const esperan = abiertos.filter(o => o.estado === 'enviado').length;
  const proximo = camino.find(o => o.llega) ?? camino.at(-1);
  const porLlegar = camino.reduce((s, o) => s + L.totalPedido(o), 0);
  const prov = o => L.elProveedor(S.E, o.proveedorId)?.nombre ?? 'Sin proveedor';
  const como = o => o.llega ? `llega ${esc(o.llega)}` : { borrador: 'sin enviar', aprobar: 'por aprobar', enviado: 'sin respuesta todavía', confirmado: 'respondido, sin fecha' }[o.estado];
  const orden = [...(proximo ? [proximo] : []), ...abiertos.filter(o => o !== proximo)];
  return tarjeta('Pedidos a proveedores', enlace('pedidos', 'Ver'), plata ? dinero(porLlegar) : String(camino.length),
    `${plata ? 'por llegar · ' : 'en camino · '}${abiertos.length} ${L.plural(abiertos.length, 'activo')}, ${esperan} esperando respuesta`,
    orden.slice(0, 3).map(o => fila(`data-ir-pedido="${esc(o.id)}"`, `${o === proximo ? 'Próximo: ' : ''}${esc(L.nombrePedido(o))} · ${esc(prov(o))}`, `${como(o)} · ${esc(o.bodega)}${plata && o.tipo !== 'consulta' ? ` · ${dinero(L.totalPedido(o))}` : ''}`)), 'No hay pedidos abiertos.');
}

function tarjetaClientes(V) {
  const dia = hoy(), deben = aQuienCobrar(S.E, dia).filter(x => x.vencido), salen = porDespachar(V);
  const vencido = deben.reduce((s, x) => s + x.vencido, 0);
  // Se reparten los tres renglones: lo más atrasado y, si hay, lo que falta por entregar.
  const cobrar = deben.slice(0, salen.length ? 2 : 3).map(x => fila('data-ir-clientes="cobrar"', esc(x.cliente.nombre), `<span class="malo">Debe ${dinero(x.vencido)}</span> · vencido hace ${x.dias} ${L.plural(x.dias, 'día')}`));
  const entregar = salen.slice(0, 3 - cobrar.length).map(a => fila('data-ir-clientes="despachar"', esc(S.E.clientes.find(c => c.id === a.clienteId).nombre), `Por despachar: ${num(a.cantidad)} ${esc(producto(a.productoId).nombre)} · ${esc(a.bodega)}`));
  return tarjeta('Clientes', enlace('clientes', 'Ver'), dinero(vencido),
    `vencido · ${deben.length} ${L.plural(deben.length, 'cliente')} · ${salen.length} por despachar`, [...cobrar, ...entregar], 'Nada pendiente con clientes.');
}

function tarjetaEquipo(V) {
  const cobros = puede('vender') || puede('plata');
  const lista = L.registro(V, hoy(), hoy()).filter(x => x.tipo !== 'venta' && (cobros || (x.tipo !== 'cobro' && x.tipo !== 'cotizacion')) && (x.tipo !== 'banco' || veBanco(S.E, yo()))).slice(0, 4);
  const sinNombre = x => { const t = x.texto.replace(new RegExp(`^${x.quien}:? `), ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  return tarjeta('Actividad del equipo', puedeVer('historial') ? enlace('historial', 'Historial') : '', '', '',
    lista.map(x => `<li class="r-mov"><time>${esc(x.hora)}</time><div><b>${esc(x.quien)}</b><small title="${esc(sinNombre(x))}">${esc(sinNombre(x))}</small></div></li>`), 'Sin movimientos todavía hoy.');
}

/** Las cifras de quien no ve plata: sumar arroz con aceite no dice nada; lo que llega y lo que falta, sí. */
function sinPlata(V, pend) {
  const caja = (a, extra, titulo, n, nota) => `<a href="#${a}"${extra}><small>${titulo}</small><b>${num(n)}</b><span>${nota}</span></a>`;
  const cuantos = f => V.productos.filter(f).length;
  return `<div><small>Por atender</small><b>${num(pend.length)}</b><span>${esc(V.bodegas.join(', '))}</span></div>`
    + (puede('mover') ? caja('entregas', '', 'Por recibir', L.porRecibir(S.E, V.bodegas).length, 'Ver lo que viene →') : '')
    + caja('productos', ' data-ver-marca="bajo"', 'Por agotarse', cuantos(p => V.bodegas.some(b => L.estaBajo(p, b, S.E))), 'Ver cuáles →')
    + caja('productos', ' data-ver-marca="vence"', 'Vence pronto', cuantos(p => L.porVencer(p, hoy())), 'Ver cuáles →');
}

function vistaResumen() {
  const V = mia(), plata = puede('plata');
  const conPasos = faltanPasos();
  if (conPasos && !S.E.productos.length) return `<div class="resumen nuevo"><div class="saludo"><div><h1>Bienvenido, ${esc(yo().nombre.split(' ')[0])}</h1><p class="frase">${esc(S.E.empresa)} ya está lista. Empieza por aquí.</p></div></div>${vistaPasos()}</div>`;
  const pend = L.tareas(S.E, yo(), hoy(), null), r = L.reparto(V.productos, hoy());
  const pct = n => r.total ? Math.round(n / r.total * 100) : 0;
  const cifra = (titulo, valor, nota, extra = '') => `<div><small>${titulo}</small><b>${valor}</b>${extra}<span>${nota}</span></div>`;
  const deRotacion = (clase, titulo, clave) => `<a class="r-${clase}" href="#productos" data-rota="${clave}" title="Ver cuáles"><small>${titulo}</small><b>${dinero(r[clave])}</b><i class="medida"><s style="width:${pct(r[clave])}%"></s></i><span>${pct(r[clave])} % de la mercancía</span></a>`;
  const cifras = plata
    ? vendidoHoy(V)
      + cifra('Valor en inventario', dinero(r.total), `<a href="#productos" data-inventario>${num(V.productos.length)} ${L.plural(V.productos.length, 'producto')} en ${V.bodegas.length} ${L.plural(V.bodegas.length, 'bodega')} →</a>`)
      + deRotacion('bien', 'Se vende bien', 'bien') + deRotacion('lento', 'Va lento', 'lento') + deRotacion('parado', 'Parado hace 90 días', 'parado')
      + (r.sin ? deRotacion('sin', 'Sin ventas todavía', 'sin') : '')
    : sinPlata(V, pend);
  const x = existencias(V, pend, plata);
  const dia = new Date().toLocaleDateString('es-PA', { day: 'numeric', month: 'long' });
  const detalle = t => `${t.tipo === 'bajo' ? `Quedan ${t.cifra} · ` : t.tipo === 'traslado' ? `${t.cifra} unidades · ` : t.tipo === 'vence' && !t.vencidos ? `${t.cifra} en total · ` : ''}${t.pedidoId && t.tipo === 'bajo' ? t.detalle.replace(/ · pedido(,| sin| por) [^·]*$/, '') : t.detalle}`;
  // Si lo que falta ya está en un pedido, se avisa para no pedirlo dos veces.
  const yaPedido = t => {
    const o = t.tipo === 'bajo' && t.pedidoId && S.E.pedidos.find(o => o.id === t.pedidoId);
    return o ? `<span class="est ya">${o.estado === 'enviado' || o.estado === 'confirmado' ? 'Ya pedido' : 'Pedido sin enviar'}</span>` : '';
  };
  return `<div class="resumen">
    <div class="saludo"><div><h1>Resumen</h1><p class="frase">${dia} · ${esc(yo().bodegas ? V.bodegas.join(', ') : 'todo el negocio')}</p></div>
      <div class="preguntar"><input id="pregunta" type="search" placeholder="Buscar o escanear un producto" aria-label="Buscar un producto"><p class="respuesta" id="respuesta" aria-live="polite"></p></div></div>
    ${conPasos ? vistaPasos() : ''}
    <div class="r-cifras">${cifras}</div>
    <div class="cambia"><button type="button" data-movil="atender" aria-pressed="${S.ver.movil !== 'bodegas'}">Por atender (${pend.length})</button><button type="button" data-movil="bodegas" aria-pressed="${S.ver.movil === 'bodegas'}">Existencias</button></div>
    <div class="dos${S.ver.movil === 'bodegas' ? ' ver-bodegas' : ''}">
      <div class="r-izq">
        <section class="caja lado-bodegas"><header><h2>Existencias por bodega</h2><span>Lo que necesita atención</span></header><div class="ancho">${x.tabla}</div>
          <p class="r-pie">${enlace('productos', x.cuantos === 1 ? 'Ver el producto' : `Ver los ${num(x.cuantos)} productos`, ' data-inventario')}</p></section>
        <div class="r-negocio">${puedeVer('pedidos') ? tarjetaPedidos(V, plata) : ''}${puedeVer('clientes') ? tarjetaClientes(V) : ''}${tarjetaEquipo(V)}</div>
      </div>
      <section class="caja lado-atender"><header><h2>Por atender</h2><span>${pend.length}</span></header><ul class="r-tareas rueda">${pend.slice(0, 100).map(t => `
        <li class="${URGENCIA[t.tipo]?.[1] ?? ''}"><i></i><div><p>${esc(t.titulo)}</p><small>${esc(detalle(t))}</small>${yaPedido(t)}</div>
          ${t.puede ? `<button type="button" class="btn-linea mini" data-accion="${t.accion}" data-producto="${esc(t.productoId ?? '')}" data-pedido="${esc(t.pedidoId ?? '')}"  data-traslado="${esc(t.trasladoId ?? '')}" data-incidente="${esc(t.incidenteId ?? '')}" data-aviso="${esc(t.avisoId ?? '')}" data-en="${esc(t.bodega)}">${t.accion}</button>` : '<span></span>'}</li>`).join('') || '<li class="nada gris">Todo en orden.</li>'}${pend.length > 100 ? `<li class="nada gris">y ${pend.length - 100} más</li>` : ''}</ul></section>
    </div>
  </div>`;
}

/** El mensaje de bodega: desde aquí el encargado pide al proveedor o lo marca como visto. */
function verAviso(id) {
  const a = S.E.avisos.find(a => a.id === id), p = a.productoId && producto(a.productoId);
  const visto = () => hacer('atenderAviso', { id });
  dialogo(`<h2>Mensaje de ${esc(a.quien)}</h2><p class="gris">${esc([p?.nombre, a.bodega, a.hora].filter(Boolean).join(' · '))}</p><p>${esc(a.texto)}</p>
    ${p && (puede('pedir') || puede('enviar')) ? '<p><button type="button" class="btn-linea" data-pedirlo>Pedir al proveedor</button></p>' : ''}`, 'Ya lo vi', async () => (await visto()).error);
  al('[data-pedirlo]', 'click', async () => {
    const r = await hacer('pedir', { productoId: a.productoId, bodega: a.bodega });
    if (r.error) return avisar(r.error);
    await visto();
    $('#dialogo').close(); S.ver.pedido = r.id; S.ver.pTab = null; repintar(); location.hash = 'pedidos';
  }, $('#dialogo'));
}

function atender(d) {
  if (d.accion === 'Pedir') {
    hacer('pedir', { productoId: d.producto, bodega: d.en }).then(r => { if (r.error) return avisar(r.error); S.ver.pedido = r.id; S.ver.pTab = null; repintar(); location.hash = 'pedidos'; });
  } else if (d.accion === 'Avisar') escribirAlEncargado({ productoId: d.producto, bodega: d.en });
  else if (d.accion === 'Contar') { S.ver.bBodega = d.en; location.hash = 'bodega/' + producto(d.producto).qr; }
  else if (d.accion === 'Visto') hacer('ajustar', { productoId: d.producto, bodega: d.en }).then(r => { if (r.error) return avisar(r.error); repintar(); });
  else if (d.accion === 'Ver aviso') verAviso(d.aviso);
  else if (d.accion === 'Ver apartado') fichaDatos(d.producto);
  else if (d.accion === 'Ver pedido' || d.accion === 'Revisar') { S.ver.pedido = d.pedido; S.ver.pTab = null; location.hash = 'pedidos'; }
  else if (d.accion === 'Ver') { S.ver.pModo = 'vencimientos'; S.ver.lFiltro = ''; location.hash = 'productos'; }
  else if (d.accion === 'Confirmar') abrirEntrega('traslado', d.traslado);
  else if (d.accion === 'Ver incidente') { S.ver.iSel = d.incidente; S.ver.iEstado = 'abiertos'; location.hash = 'incidentes'; }
  else if (d.accion === 'Ver entrega') { S.ver.eEstado = ''; S.ver.eBodega = d.en; location.hash = 'entregas'; }
  else if (d.accion === 'Ajustar') {
    const dif = S.E.diferencias.find(x => x.productoId === d.producto && x.bodega === d.en), p = producto(d.producto);
    dialogo(`<h2>Ajustar ${esc(p.nombre)} en ${esc(d.en)}</h2><p>Al contar había ${dif.contado} y el sistema decía ${dif.sistema}. El ajuste suma o resta esa diferencia.</p>
      <label class="campo">Motivo<input name="motivo" maxlength="80" autocomplete="off" placeholder="Dañado, perdido, error al anotar…"></label>`, 'Ajustar', async f => (await hacer('ajustar', { productoId: d.producto, bodega: d.en, motivo: f.motivo.value })).error);
  }
}

function conectarResumen() {
  conectarPasos();
  if (!$('#pregunta')) return;
  const inventario = (rota, bodega = '') => { Object.assign(S.ver, { pModo: 'inventario', rota, busca: '', marca: '', cat: '', filtroBodega: bodega }); };
  al('[data-inventario]', 'click', () => inventario(''));
  al('[data-ver-marca]', 'click', ev => { inventario(''); S.ver.marca = ev.currentTarget.dataset.verMarca; });
  al('[data-rota]', 'click', ev => inventario(ev.currentTarget.dataset.rota));
  al('[data-ver-bodega]', 'click', ev => inventario('', ev.currentTarget.dataset.verBodega));
  al('[data-tablero]', 'click', () => { Object.assign(S.ver, { tModo: 'dia', tDia: '' }); });
  al('[data-ir-pedido]', 'click', ev => { S.ver.pedido = ev.currentTarget.dataset.irPedido; S.ver.pTab = null; location.hash = 'pedidos'; });
  al('[data-ir-clientes]', 'click', ev => { S.ver.cliTab = ev.currentTarget.dataset.irClientes; location.hash = 'clientes'; });
  al('[data-fila]', 'click', ev => fichaDatos(ev.currentTarget.dataset.fila));
  al('[data-movil]', 'click', ev => { S.ver.movil = ev.currentTarget.dataset.movil; S.pintar(); });
  al('[data-accion]', 'click', ev => atender(ev.currentTarget.dataset));
  al('#pregunta', 'input', ev => { $('#respuesta').textContent = contestar(ev.target.value); });
  al('#pregunta', 'keydown', ev => { if (ev.key === 'Enter') { S.ver.pModo = 'inventario'; S.ver.busca = ev.target.value.trim(); S.ver.filtroBodega = ''; location.hash = 'productos'; } });
}

// ---------- menú ----------
const PANTALLAS = {
  resumen: { ver: vistaResumen, conectar: conectarResumen },
  tablero: { ver: vistaTablero, conectar: conectarTablero, permisos: ['plata'] },
  productos: { ver: vistaProductos, conectar: conectarProductos },
  pedidos: { ver: vistaPedidos, conectar: conectarPedidos, permisos: ['pedir', 'enviar'] },
  clientes: { ver: vistaClientes, conectar: conectarClientes, permisos: ['vender', 'plata'] },
  bancos: { ver: vistaBancos, conectar: conectarBancos, permisos: ['plata'], si: () => veBanco(S.E, yo()) },
  historial: { ver: vistaHistorial, conectar: conectarHistorial, permisos: ['plata', 'ajustar'] },
  equipo: { ver: vistaEquipo, conectar: conectarEquipo, permisos: ['equipo'] },
  conexiones: { ver: vistaConexiones, conectar: conectarConexiones, si: () => L.rangoDe(S.E, yo())?.dueno === true },
  bodega: { ver: vistaBodega, conectar: conectarBodega },
  incidentes: { ver: vistaIncidentes, conectar: conectarIncidentes },
  entregas: { ver: vistaEntregas, conectar: conectarEntregas, permisos: ['mover', 'enviar', 'equipo'] },
};
const puedeVer = nombre => PANTALLAS[nombre] && (!PANTALLAS[nombre].permisos || PANTALLAS[nombre].permisos.some(puede)) && (PANTALLAS[nombre].si?.() ?? true);

let antes = '';
S.pintar = () => {
  const pedida = location.hash.slice(1), qr = /^p\/([A-Za-z0-9]+)$/.exec(pedida)?.[1].toUpperCase();
  const enBodega = /^bodega\/([A-Za-z0-9]+)$/.exec(pedida)?.[1].toUpperCase();
  // En el teléfono, quien no ve el dinero entra directo al modo bodega.
  const inicio = !pedida && esTelefono() && !puede('plata') ? 'bodega' : 'resumen';
  const nombre = qr ? 'ficha' : enBodega ? 'bodega' : puedeVer(pedida) ? pedida : inicio;
  if (!enBodega) Object.assign(S.ver, { bAccion: '', bHecho: '' });
  if (nombre !== 'productos') S.ver.conteo = null;
  document.body.classList.toggle('en-resumen', nombre === 'resumen');
  document.body.classList.toggle('llena', nombre === 'tablero' || nombre === 'historial' || nombre === 'incidentes' || nombre === 'entregas' || (nombre === 'productos' && !S.ver.conteo) );
  const importando = S.ver.importa?.seccion === nombre;
  if (importando) document.body.classList.toggle('llena', !!S.ver.archivo);
  $$('nav a').forEach(a => { a.hidden = !puedeVer(a.hash.slice(1)); a.toggleAttribute('aria-current', a.hash === '#' + (qr ? 'productos' : nombre)); });
  pintarMenu(L.rangoDe(S.E, yo())?.nombre ?? '', L.tareas(S.E, yo(), hoy(), null).length);
  $('#por-revisar').textContent = (mia().incidentes ?? []).filter(i => i.estado === 'nuevo').length || '';
  $('#por-recibir').textContent = (puede('mover') ? L.porRecibir(S.E, mia().bodegas).filter(x => !x.vistos.includes(yo().correo)).length : 0) || '';
  $('#por-cobrar').textContent = aQuienCobrar(S.E, hoy()).filter(x => x.vencido).length || '';
  const actual = importando ? 'importar' : qr ? 'ficha' : nombre;
  document.body.dataset.p = actual;
  pintarPestanas(actual);
  $('#como').innerHTML = S.E.personas.map(p => `<option value="${esc(p.correo)}"${p.correo === yo().correo ? ' selected' : ''}>${esc(p.nombre.split(' ')[0])} · ${esc(L.rangoDe(S.E, p)?.nombre ?? '')}</option>`).join('');
  if (nombre === 'bodega') {
    $('#vista').innerHTML = vistaBodega(enBodega);
    if (antes !== nombre + enBodega) scrollTo(0, 0);
    antes = nombre + enBodega;
    return conectarBodega(enBodega);
  }
  if (antes !== nombre) { const m = $('#vista'); m.classList.remove('entra'); void m.offsetWidth; m.classList.add('entra'); antes = nombre; scrollTo(0, 0); }
  if (qr) { $('#vista').innerHTML = vistaFicha(qr); return conectarFicha(qr); }
  if (importando) { $('#vista').innerHTML = vistaImportar(); return conectarImportar(); }
  const d = S.ver.deshacer;
  $('#vista').innerHTML = (d?.seccion === nombre ? `<p class="hecho">${esc(d.texto)} <button type="button" class="enlace" id="deshacer">Deshacer</button></p>` : '') + PANTALLAS[nombre].ver();
  PANTALLAS[nombre].conectar();
  for (const b of $$('#vista .seg [aria-pressed="true"]')) {            // en celular la fila de pestañas se desliza
    const fila = b.parentElement, sobra = b.getBoundingClientRect().right - fila.getBoundingClientRect().right;
    if (sobra > -4) fila.scrollLeft += sobra + 4;
  }
  al('[data-importar]', 'click', ev => { S.ver.importa = { tipo: ev.currentTarget.dataset.importar, seccion: nombre }; S.ver.archivo = null; S.pintar(); });
  al('#deshacer', 'click', async () => { const r = await deshacerImportacion(d.copia); repintar(); avisar(r.error || 'Importación deshecha'); });
};

/** La pantalla sigue al día: a medianoche pasa sola a la fecha nueva, y el tablero de hoy se pone al corriente cada 5 minutos. */
function seguirElDia() {
  let dia = hoy(), vuelta = Date.now();
  const revisar = () => {
    // nunca mientras alguien está escribiendo o contando: se perdería lo escrito
    if (document.hidden || document.querySelector('dialog[open]') || S.ver.conteo || S.ver.bAccion || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) return;
    const otroDia = hoy() !== dia, alCorriente = location.hash === '#tablero' && !S.ver.tDia && Date.now() - vuelta >= 300000;
    if (!otroDia && !alCorriente) return;
    dia = hoy(); vuelta = Date.now();
    S.pintar();
  };
  setInterval(revisar, 60000);
  document.addEventListener('visibilitychange', revisar);
}

addEventListener('hashchange', () => {
  if (/^#enlace=/.test(location.hash)) location.reload();          // pegaron la invitación en una pestaña ya abierta
  else if (S.E) S.pintar();
});
// Un lector de códigos «escribe» lo que lee y da Enter: en cualquier buscador abre la ficha.
addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || ev.target.type !== 'search') return;
  const c = L.codigoLeido(S.E, ev.target.value);
  if (c) { ev.preventDefault(); ev.stopImmediatePropagation(); location.hash = (location.hash.startsWith('#bodega') ? 'bodega/' : 'p/') + c; }
}, true);
$('#como').addEventListener('change', ev => { S.como = ev.target.value; limpiarVer(); S.pintar(); });
$('#empezar').addEventListener('click', () => enLaWeb ? location.assign(location.pathname + '#registro') : dialogo(`<h2>Empezar con mi empresa</h2><p class="gris">Se borra lo que hay en esta computadora y la app queda vacía, lista para tus datos.</p>
  <label class="campo">Nombre de la empresa<input name="empresa" maxlength="60" autocomplete="off"></label>
  <div class="dos-campos"><label class="campo">Tu nombre<input name="dueno" maxlength="60" autocomplete="off"></label><label class="campo">Tu correo<input name="correo" type="email" maxlength="80" autocomplete="off"></label></div>
  <label class="campo">Tus bodegas o sucursales (una por línea)<textarea name="bodegas" rows="3" placeholder="Central&#10;Chitré"></textarea></label>`, 'Borrar y empezar', f => {
  const datos = { empresa: f.empresa.value.trim(), dueno: f.dueno.value.trim(), correo: f.correo.value.trim().toLowerCase(), bodegas: f.bodegas.value.split('\n').map(x => x.trim().slice(0, 40)).filter(Boolean) };
  if (!datos.empresa || !datos.dueno) return 'Escribe el nombre de la empresa y el tuyo.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) return 'Escribe un correo válido.';
  if (!datos.bodegas.length) return 'Anota al menos una bodega.';
  empezar(datos);
  location.hash = 'resumen'; S.pintar(); avisar('Listo. Empieza por registrar o importar tus productos.');
  return null;
}));
$('#salir').addEventListener('click', salir);
$('#reiniciar').addEventListener('click', () => { reiniciar(); location.hash = 'resumen'; S.pintar(); avisar('Demostración reiniciada'); });
// una invitación o una contraseña nueva; se guarda por si hay que ir a Google y volver
const deEnlace = new URLSearchParams(location.search).has('demo') ? undefined
  : /^#enlace=([\w-]+)$/.exec(location.hash)?.[1] ?? sessionStorage.getItem('inventario-invitacion') ?? undefined;
// quien escanea un QR sin haber entrado: al entrar (con correo o con Google) se le abre ese producto
const escaneado = /^#p\/[A-Za-z0-9]+$/.exec(location.hash)?.[0];
if (deEnlace || await cargar() === 'afuera') {
  if (escaneado) try { sessionStorage.setItem('inventario-ficha', escaneado); } catch (_) { /* sin almacenamiento */ }
  pantallaEntrada(deEnlace, S.afuera);
} else {
  if (S.servidor) {
    document.body.classList.add('nube');
    try {
      const ficha = sessionStorage.getItem('inventario-ficha');
      if (ficha && !escaneado) history.replaceState(null, '', location.pathname + location.search + ficha);
      sessionStorage.removeItem('inventario-ficha');
    } catch (_) { /* sin almacenamiento */ }
  }
  conectarMenu();
  S.pintar();
  seguirElDia();
}
// En la web, la demostración lleva a crear la cuenta de verdad.
if (enLaWeb && !S.servidor) $('#empezar').textContent = 'Crear mi cuenta';
if (enLaWeb) document.body.classList.add('web');
