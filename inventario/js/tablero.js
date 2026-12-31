// Tablero: en una sola pantalla, cuánto se vende, qué, cuándo, quién y qué se le compra a cada proveedor.
import * as L from './logica.js?v=116';
import { vistaDia, conectarDia } from './dia.js?v=116';
import { S, al, esc, dinero, dineroEje, hoy, puede, yo, mia, producto, proveedor, dialogo, conectarTips } from './ui.js?v=116';

export const PERIODOS = [['30', 'Últimos 30 días'], ['mes', 'Este mes'], ['pasado', 'El mes pasado'], ['6m', 'Últimos 6 meses']];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DIAS_LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
const plata = n => dinero(n);
// 8 → «8a», «8 a. m.»
const horaCorta = h => `${((h + 11) % 12) + 1}${h % 24 < 12 ? 'a' : 'p'}`;
const horaLarga = h => `${((h + 11) % 12) + 1} ${h % 24 < 12 ? 'a. m.' : 'p. m.'}`;
const ventasN = n => `${n} ${L.plural(n, 'venta')}`;

// ---------- gráficos ----------
/** Columnas desde cero; `series` son los colores (1 o 2) y cada grupo trae un valor por serie. */
function columnas(grupos, series) {
  const max = Math.max(1, ...grupos.flatMap(g => g.valores));
  const base = 10 ** Math.floor(Math.log10(max / 4)), paso = base * ([1, 2, 2.5, 5, 10].find(m => base * m >= max / 4));
  const tope = paso * Math.ceil(max / paso), marcas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso);
  return `${series.length > 1 ? `<p class="clave">${series.map((s, i) => `<span><i class="s${i + 1}"></i>${esc(s)}</span>`).join('')}</p>` : ''}
    <div class="grafico">
      <div class="eje" aria-hidden="true">${marcas.map(m => `<span style="bottom:${m / tope * 100}%">${dineroEje(m)}</span>`).join('')}</div>
      <div class="lienzo">${marcas.map(m => `<hr style="bottom:${m / tope * 100}%">`).join('')}
        <div class="cols">${grupos.map(g => `<div class="grupo" tabindex="0" role="img" data-tip="${esc(g.tip)}" aria-label="${esc(g.tip)}">${g.valores.map((v, i) => `<i class="s${i + 1}" style="height:${v / tope * 100}%"></i>`).join('')}</div>`).join('')}</div></div>
      <div class="rotulos" aria-hidden="true">${grupos.map(g => `<span>${esc(g.etiqueta)}</span>`).join('')}</div>
    </div>`;
}
/** Barras acostadas, ya ordenadas. `detalle` es un renglón chico debajo. */
function barras(filas, vacio) {
  const max = Math.max(1, ...filas.map(f => f.monto));
  return filas.length ? `<ul class="barras">${filas.map(f => `<li tabindex="0" data-tip="${esc(f.tip)}"><span class="que">${esc(f.nombre)}</span><span class="pista"><i style="width:${f.monto / max * 100}%"></i></span><b>${plata(f.monto)}</b>${f.detalle ? `<small>${esc(f.detalle)}</small>` : ''}</li>`).join('')}</ul>` : `<p class="gris">${vacio}</p>`;
}
const tabla = (titulos, filas) => `<div class="ancho"><table><thead><tr>${titulos.map((t, i) => `<th${i ? ' class="n"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr>${f.map((c, i) => `<td${i ? ' class="n"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

function cambio(ahora, antes) {
  if (!antes) return '<small>&nbsp;</small>';
  const pct = Math.round((ahora - antes) / antes * 100);
  return `<small class="${pct < 0 ? 'baja' : 'sube'}">${pct < 0 ? '▼' : '▲'} ${Math.abs(pct)} % contra el período anterior</small>`;
}
const cifra = (rotulo, valor, abajo, clase = '') => `<div class="cifra-t ${clase}"><span>${rotulo}</span><b>${valor}</b>${abajo}</div>`;

// ---------- pantalla ----------
let numeros = {};   // las tablas detrás de cada gráfico, para «Ver tabla»

const panel = (clase, titulo, contenido, tablaDe) => `<section class="panel ${clase}">
  <div class="cab"><h2>${titulo}</h2>${tablaDe ? `<button type="button" class="enlace" data-numeros="${tablaDe}">Ver tabla →</button>` : ''}</div>${contenido}</section>`;

const ultimo = (o, accion) => [...(o.historia ?? [])].reverse().find(h => h.accion === accion);
const comoQuedo = o => o.estado === 'cancelado' ? `<span class="malo">Canceló ${esc(ultimo(o, 'canceló')?.quien ?? '')}</span>`
  : o.estado === 'recibido' ? `Recibió ${esc(ultimo(o, 'recibió')?.quien ?? '')}`
    : { borrador: 'Sin enviar', aprobar: 'Por aprobar', enviado: 'Enviado', confirmado: 'Respondido' }[o.estado];

function panelCompras(V, c, bodega) {
  // Del último pedido al primero, por su número.
  const orden = o => Number(String(o.numero).replace(/\D/g, ''));
  const pedidos = V.pedidos.filter(o => !bodega || o.bodega === bodega)
    .sort((a, b) => orden(b) - orden(a)).slice(0, 5);
  return `<div class="rueda"><table class="apretada"><thead><tr><th>Proveedor</th><th class="n">Llegó</th><th class="n">Por llegar</th></tr></thead><tbody>
      ${c.porProveedor.map(g => `<tr><td>${esc(proveedor(g.proveedorId)?.nombre ?? 'Sin proveedor')}</td><td class="n">${plata(g.recibido)}</td><td class="n">${plata(g.porLlegar)}</td></tr>`).join('') || '<tr><td colspan="3" class="gris">Sin compras en este período.</td></tr>'}</tbody></table>
    <h3>Últimos pedidos: quién hizo qué</h3>
    <table class="apretada"><thead><tr><th>Pedido</th><th class="n">Total</th><th>Lo pidió</th><th>En qué quedó</th></tr></thead><tbody>
      ${pedidos.map(o => `<tr><td><button type="button" class="nombre" data-ver-pedido="${esc(o.id)}">${esc(o.numero)}</button></td><td class="n">${plata(L.totalPedido(o))}</td><td>${esc(ultimo(o, 'pidió')?.quien ?? '—')}</td><td>${comoQuedo(o)}</td></tr>`).join('') || '<tr><td colspan="4" class="gris">Sin pedidos.</td></tr>'}</tbody></table></div>`;
}

const pestanas = () => `<span class="seg">${[['dia', 'Día'], ['analisis', 'Análisis']].map(([v, t]) => `<button type="button" data-modo="${v}" aria-pressed="${(S.ver.tModo === 'analisis') === (v === 'analisis')}">${t}</button>`).join('')}</span>`;

export function vistaTablero() {
  if (S.ver.tModo !== 'analisis') return vistaDia(pestanas());
  const V = mia(), bodega = V.bodegas.includes(S.ver.tBodega) ? S.ver.tBodega : '';
  const clave = S.ver.periodo ?? '30', per = L.periodo(hoy(), clave), ventas = L.ventasEn(V, per.desde, per.hasta, bodega);
  const c = L.cifras(ventas), a = per.antes ? L.cifras(L.ventasEn(V, ...per.antes, bodega)) : null, co = L.compras(V, per.desde, per.hasta, bodega);
  const meses = L.porMes(V, hoy(), 6, bodega), nombreMes = m => MESES[Number(m.slice(5)) - 1];
  const dias = L.porDia(ventas), horas = L.porHora(ventas), personas = L.porPersona(ventas), productos = L.porProducto(ventas);
  const mejor = lista => lista.reduce((x, y) => y.monto > x.monto ? y : x);
  numeros = {
    mes: ['Por mes', tabla(['Mes', 'Facturado', 'Ganancia', 'Comprado'], meses.map(m => [nombreMes(m.mes) + ' ' + m.mes.slice(0, 4), plata(m.facturado), plata(m.ganancia), plata(m.compras)]))],
    producto: ['Lo que más se vende', tabla(['Producto', 'Unidades', 'Facturado'], productos.map(g => [producto(g.clave).nombre, g.unidades, plata(g.monto)]))],
    persona: ['Quién vende más', tabla(['Persona', 'Ventas', 'Facturado'], personas.map(g => [g.clave, g.n, plata(g.monto)]))],
    dia: ['Por día de la semana', tabla(['Día', 'Ventas', 'Facturado'], dias.map(x => [DIAS[x.clave], x.n, plata(x.monto)]))],
    hora: ['Por hora', tabla(['Hora', 'Ventas', 'Facturado'], horas.map(x => [horaLarga(x.clave), x.n, plata(x.monto)]))],
  };
  const vacio = '<p class="gris">Sin ventas en este período.</p>';
  return `<div class="pantalla">
    <div class="saludo"><div><h1>Tablero</h1><p class="frase">Cómo va el negocio en el período.</p></div><div class="filtros">
      ${pestanas()}
      ${puede('importar') ? '<button type="button" class="btn-linea" data-importar="ventas">Importar ventas</button>' : ''}
      <select id="t-periodo" aria-label="Período">${PERIODOS.map(([v, t]) => opcion(v, t, clave)).join('')}</select>
      <select id="t-bodega" aria-label="Bodega">${opcion('', yo().bodegas ? 'Mis bodegas' : 'Todas las bodegas', bodega)}${V.bodegas.map(b => opcion(b, b, bodega)).join('')}</select></div></div>
    <div class="cifras">
      ${cifra('Facturado', plata(c.facturado), cambio(c.facturado, a?.facturado), 'grande')}
      ${cifra('Ganancia antes de gastos', plata(c.ganancia), c.facturado ? `<small><strong>${(c.ganancia / c.facturado * 100).toFixed(1)}% de margen</strong> · ${dinero(c.ganancia / c.facturado * 100)} de cada $100</small>` : '<small>&nbsp;</small>')}
      ${cifra('Ventas', c.n.toLocaleString('en-US'), c.n ? `<small>${dinero(c.facturado / c.n)} cada una en promedio</small>` : '<small>&nbsp;</small>')}
      ${cifra('Mercancía que llegó', plata(co.recibido), '<small>comprada a proveedores</small>')}
      ${cifra('Pedido y por llegar', plata(co.porLlegar), `<small>${co.sinEnviar ? plata(co.sinEnviar) + ' más sin enviar' : 'a hoy'}</small>`)}
    </div>
    <div class="mosaico">
      ${panel('p-mes', 'Facturado y comprado, últimos 6 meses', columnas(meses.map(m => ({ etiqueta: nombreMes(m.mes), valores: [m.facturado, m.compras], tip: `${nombreMes(m.mes)}: facturado ${plata(m.facturado)} en ${ventasN(m.n)} · ganancia ${plata(m.ganancia)} · comprado ${plata(m.compras)}` })), ['Facturado', 'Comprado']), 'mes')}
      ${panel('p-producto', 'Lo que más se vende', `<div class="rueda">${barras(productos.slice(0, 10).map(g => { const p = producto(g.clave); return { nombre: p.nombre, monto: g.monto, detalle: `${g.unidades.toLocaleString('en-US')} ${L.plural(g.unidades, p.unidad)}`, tip: `${p.nombre}: ${g.unidades} ${L.plural(g.unidades, p.unidad)} en ${ventasN(g.n)} · ${plata(g.monto)}` }; }), 'Sin ventas en este período.')}</div>`, 'producto')}
      ${panel('p-persona', 'Quién vende más', `<div class="rueda">${barras(personas.map(g => ({ nombre: g.clave, monto: g.monto, detalle: `${ventasN(g.n)} · ${dinero(g.monto / g.n)} cada una`, tip: `${g.clave}: ${ventasN(g.n)} · ${plata(g.monto)}` })), 'Sin ventas en este período.')}</div>`, 'persona')}
      ${panel('p-dia', ventas.length ? `Por día · el fuerte es el ${DIAS_LARGOS[mejor(dias).clave]} (${plata(mejor(dias).monto)})` : 'Por día', ventas.length ? columnas(dias.map(x => ({ etiqueta: DIAS[x.clave], valores: [x.monto], tip: `${DIAS[x.clave]}: ${plata(x.monto)} en ${ventasN(x.n)}` })), ['Facturado']) : vacio, 'dia')}
      ${panel('p-hora', ventas.length ? `Por hora · la fuerte es de ${horaLarga(mejor(horas).clave)} a ${horaLarga(mejor(horas).clave + 1)} (${plata(mejor(horas).monto)})` : 'Por hora', ventas.length ? columnas(horas.map(x => ({ etiqueta: horaCorta(x.clave), valores: [x.monto], tip: `De ${horaLarga(x.clave)} a ${horaLarga(x.clave + 1)}: ${plata(x.monto)} en ${ventasN(x.n)}` })), ['Facturado']) : vacio, 'hora')}
      ${panel('p-compras', 'Compras a proveedores', panelCompras(V, co, bodega))}
    </div>
    <p id="tip" hidden></p></div>`;
}

export function conectarTablero() {
  al('[data-modo]', 'click', ev => { S.ver.tModo = ev.currentTarget.dataset.modo; S.pintar(); });
  if (S.ver.tModo !== 'analisis') return conectarDia();
  conectarTips();
  al('#t-periodo', 'change', ev => { S.ver.periodo = ev.target.value; S.pintar(); });
  al('#t-bodega', 'change', ev => { S.ver.tBodega = ev.target.value; S.pintar(); });
  al('[data-numeros]', 'click', ev => { const [titulo, html] = numeros[ev.currentTarget.dataset.numeros]; dialogo(`<h2>${titulo}</h2>${html}`, null); });
  al('[data-ver-pedido]', 'click', ev => { S.ver.pedido = ev.currentTarget.dataset.verPedido; S.ver.pTab = null; location.hash = 'pedidos'; });
}
