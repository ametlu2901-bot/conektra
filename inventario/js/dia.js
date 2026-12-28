// Tablero del día: cuánto va, a qué ritmo, contra qué meta, en qué bodega y venta por venta.
import * as L from './logica.js?v=112';
import { S, $, al, esc, dinero, dineroEje, hoy, puede, yo, mia, producto, dialogo, avisar, conectarTips, hacer } from './ui.js?v=112';

const PERIODOS = [['dia', 'Hoy'], ['ayer', 'Ayer'], ['7', '7 días'], ['30', '30 días'], ['mes', 'Mes'], ['pasado', 'Mes ant.'], ['rango', 'Rango']];
const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
const plata = n => dinero(n);
const n0 = x => x.toLocaleString('en-US');
const largo = fecha => { const t = new Date(fecha + 'T12:00:00').toLocaleDateString('es-PA', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const relojAhora = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const hora12 = h => `${((h + 11) % 12) + 1}${h % 24 < 12 ? 'a' : 'p'}`;

/** Qué se está mirando: la bodega, el día (hoy, salvo que se haya ido a otro) y las ventas de ese día. */
function contexto() {
  const V = mia(), bodega = V.bodegas.includes(S.ver.tBodega) ? S.ver.tBodega : '', bodegas = bodega ? [bodega] : V.bodegas, real = hoy();
  const ultima = V.ventas.reduce((m, v) => !v.anulada && v.fecha <= real && v.fecha > m && bodegas.includes(v.bodega) ? v.fecha : m, '');
  const dia = S.ver.tDia || real;              // vacío = hoy, y así pasa solo al día siguiente
  return { V, bodega, bodegas, dia, ultima, esHoy: dia === real, ventas: L.ventasEn(V, dia, dia, bodega) };
}

// ---------- lo grande ----------
function heroe(c, r) {
  const t = L.cifras(c.ventas), [entero, centavos] = t.facturado.toFixed(2).split('.');
  const esperado = r.meta * r.parteAhora, pct = esperado ? Math.round((t.facturado - esperado) / esperado * 100) : null;
  const chip = pct === null ? '' : `<p class="chip ${pct < 0 ? 'baja' : 'sube'}">${pct < 0 ? '▼' : '▲'} <b>${Math.abs(pct)} % ${c.esHoy ? (pct < 0 ? 'detrás' : 'adelante') : (pct < 0 ? 'por debajo' : 'por encima')}</b> ${c.esHoy ? 'del ritmo · esperado' : 'de la meta baja ·'} ${plata(esperado)}</p>`;
  return `<section class="heroe"><h2>Venta ${c.esHoy ? 'de hoy' : 'del día'}</h2>
    <p class="monto"><sup>$</sup>${n0(Number(entero))}<small>.${centavos}</small></p>${chip}
    <div class="tres"><div><b>${n0(t.n)}</b><span>${L.plural(t.n, 'venta')}</span></div><div><b>${dinero(t.n ? t.facturado / t.n : 0)}</b><span>venta promedio</span></div><div><b>${(t.facturado ? t.ganancia / t.facturado * 100 : 0).toFixed(1)}%</b><span>de margen</span></div></div></section>`;
}

function grafico(c, r) {
  const d = r.desde, ancho = r.hasta - d || 1, max = Math.max(1, r.meta, ...r.real.map(p => p[1])) * 1.08;
  const base = 10 ** Math.floor(Math.log10(max / 4)), paso = base * ([1, 2, 2.5, 5, 10].find(m => base * m >= max / 4)), tope = paso * Math.ceil(max / paso);
  const x = h => (h - d) / ancho * 100, y = v => 100 - v / tope * 100;
  const linea = puntos => puntos.map(([h, v], i) => `${i ? 'L' : 'M'}${x(h).toFixed(2)} ${y(v).toFixed(2)}`).join(' ');
  const real = r.real, fin = real.at(-1), marcas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso);
  const cada = Math.max(1, Math.ceil(ancho / 8));
  const franjas = real.slice(1).map(([h, v], i) => `<i tabindex="0" style="left:${x(d + i)}%;width:${100 / ancho}%" data-tip="${hora12(d + i)} a ${hora12(d + i + 1)}: ${plata(v - real[i][1])} · van ${plata(v)}"></i>`).join('');
  // al final de la gráfica las dos cifras caen juntas: la del punto más bajo se escribe debajo
  const chocan = r.meta && x(fin[0]) > 60, bajo = !chocan ? '' : fin[1] >= r.meta ? 'meta' : 'real';
  return `<section class="ritmo"><div class="cab"><div><h2>Ritmo ${c.esHoy ? 'del día' : 'de ese día'}</h2><small>venta acumulada por hora</small></div>
      <p class="clave"><span><i class="l-real"></i>Venta real</span>${r.meta ? '<span><i class="l-meta"></i>Ritmo para la meta baja</span>' : ''}</p></div>
    <div class="curva">
      <div class="eje" aria-hidden="true">${marcas.map(m => `<span style="top:${y(m)}%">${dineroEje(m)}</span>`).join('')}</div>
      <div class="lienzo">${marcas.map(m => `<hr style="top:${y(m)}%">`).join('')}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${r.meta ? `<path class="l-meta" d="${linea(r.esperado.map(([h, p]) => [h, p * r.meta]))}"/>` : ''}${real.length > 1 ? `<path class="l-real" d="${linea(real)}"/>` : ''}</svg>
        ${fin[1] > 0 ? `<b class="punto${bajo === 'real' ? ' abajo' : ''}" style="left:${x(fin[0])}%;top:${y(fin[1])}%"><span>${plata(fin[1])}</span></b>` : ''}
        ${r.meta ? `<b class="fin${bajo === 'meta' ? ' abajo' : ''}" style="left:100%;top:${y(r.meta)}%"><span>Meta baja ${plata(r.meta)}</span></b>` : ''}${franjas}</div>
      <div class="horas" aria-hidden="true">${Array.from({ length: ancho + 1 }, (_, i) => i % cada ? '' : `<span style="left:${i / ancho * 100}%">${hora12(d + i)}</span>`).join('')}</div>
    </div></section>`;
}

function anillo(c) {
  const porMes = S.ver.metaVer === 'mes';
  const meta = L.metaDe(S.E, porMes ? 'mes' : 'dia', c.bodegas, c.dia);
  const va = porMes ? L.cifras(L.ventasEn(c.V, c.dia.slice(0, 7) + '-01', c.dia, c.bodega)).facturado : L.cifras(c.ventas).facturado;
  const [clave, nombre] = L.NIVELES.find(([k]) => va < meta[k]) ?? L.NIVELES.at(-1);
  const objetivo = meta[clave], pct = objetivo ? Math.round(va / objetivo * 100) : 0, vuelta = 2 * Math.PI * 52;
  const corta = v => plata(v).replace(/\.00$/, '');          // las metas redondas, sin «.00»
  const largas = L.NIVELES.some(([k]) => meta[k] && corta(meta[k]).length > 8);
  return `<section class="meta"><div class="cab"><h2>Meta ${porMes ? 'del mes' : 'del día'}</h2>
      <span class="seg">${[['dia', 'Día'], ['mes', 'Mes']].map(([v, t]) => `<button type="button" data-meta-ver="${v}" aria-pressed="${(S.ver.metaVer ?? 'dia') === v}">${t}</button>`).join('')}</span></div>
    <div class="anillo"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="va" cx="60" cy="60" r="52" stroke-dasharray="${(Math.min(100, pct) / 100 * vuelta).toFixed(1)} ${vuelta.toFixed(1)}"/></svg>
      <p><b>${objetivo ? `${pct} %` : '—'}</b><span>${objetivo ? `de la meta ${nombre.toLowerCase()}` : 'sin meta'}</span></p></div>
    <p class="falta">${!objetivo ? 'Todavía no hay historial para proponer una meta. Puedes ponerla tú.' : va >= meta.oro ? `¡Meta oro! Pasaste por ${plata(va - meta.oro)}` : `Faltan <b>${plata(objetivo - va)}</b> para la meta ${nombre.toLowerCase()}`}</p>
    <div class="niveles${largas ? ' largas' : ''}">${L.NIVELES.map(([k, t]) => `<div class="${va >= meta[k] && meta[k] ? 'lograda' : k === clave && objetivo ? 'sigue' : ''}"><span>${t}</span><b>${meta[k] ? corta(meta[k]) : '—'}</b></div>`).join('')}</div>
    ${puede('metas') ? `<button type="button" class="${objetivo ? 'btn-linea' : 'btn'} poner-meta" id="metas">${objetivo ? 'Cambiar meta' : 'Poner meta'}</button>` : ''}</section>`;
}

// ---------- bodegas ----------
function ranking(c) {
  const clave = S.ver.tPer ?? 'dia';
  const [desde, hasta] = L.rango(c.dia, clave, S.ver.tDesde || c.dia, S.ver.tHasta || c.dia);
  const fila = bodegas => {
    const t = L.cifras(bodegas.flatMap(b => L.ventasEn(c.V, desde, hasta, b)));
    return { ...t, costo: t.facturado - t.ganancia, meta: L.metaPeriodo(S.E, bodegas, clave, desde, hasta) };
  };
  const filas = c.bodegas.map(b => ({ nombre: b, ...fila([b]) })).sort((a, b) => b.facturado - a.facturado);
  const tope = Math.max(1, ...filas.map(f => Math.max(f.facturado, f.meta)));
  const una = (f, puesto, max) => `<li><span class="puesto">${puesto}</span>
    <div class="quien"><b>${esc(f.nombre)}</b><small>${n0(f.n)} ${L.plural(f.n, 'venta')} · ${dinero(f.n ? f.facturado / f.n : 0)} promedio</small></div>
    <div class="doble" tabindex="0" data-tip="${esc(f.nombre)}: costó ${plata(f.costo)} · ganancia ${plata(f.ganancia)} · meta ${plata(f.meta)}">
      <span class="pista"><i class="costo" style="width:${f.costo / max * 100}%"></i><i class="gana" style="width:${f.ganancia / max * 100}%"></i>${f.meta ? `<em style="left:${Math.min(100, f.meta / max * 100)}%"></em>` : ''}</span>
      <small><i class="costo"></i>${plata(f.costo)} <i class="gana"></i>${plata(f.ganancia)}</small></div>
    <div class="total-b"><b>${dinero(f.facturado)}</b><small>${f.meta ? Math.round(f.facturado / f.meta * 100) + ' % de su meta' : 'sin meta'}</small></div></li>`;
  const todo = filas.length > 1 ? { nombre: c.bodega || 'Total', ...fila(c.bodegas) } : null;
  return `<section class="bodegas-d"><div class="cab"><div><h2>Bodegas</h2><small>${desde === hasta ? largo(desde).toLowerCase() : `del ${desde} al ${hasta}`} · <i class="costo"></i>costo <i class="gana"></i>ganancia · la raya es la meta baja</small></div></div>
    <div class="seg periodos">${PERIODOS.map(([v, t]) => `<button type="button" data-per="${v}" aria-pressed="${v === clave}">${v === 'dia' && !c.esHoy ? 'Ese día' : t}</button>`).join('')}</div>
    ${clave === 'rango' ? `<p class="fechas"><label>Desde <input type="date" id="t-desde" value="${S.ver.tDesde || c.dia}"></label> <label>hasta <input type="date" id="t-hasta" value="${S.ver.tHasta || c.dia}"></label></p>` : ''}
    <ol class="ranking">${filas.map((f, i) => una(f, i + 1, tope)).join('')}${todo ? una(todo, 'Σ', Math.max(todo.facturado, todo.meta, 1)) : ''}</ol></section>`;
}

// ---------- venta por venta ----------
function filtradas(c) {
  const busca = (S.ver.vBusca ?? '').toLowerCase(), minutos = h => { const [a, b] = String(h || '0:0').split(':'); return a * 60 + Number(b); };
  const lista = c.ventas.map(v => ({ ...v, nombre: producto(v.productoId)?.nombre ?? '', monto: v.cantidad * v.precio }))
    .filter(v => (!S.ver.vBodega || v.bodega === S.ver.vBodega) && (!S.ver.vQuien || v.quien === S.ver.vQuien) && (!busca || `${v.nombre} ${v.quien}`.toLowerCase().includes(busca)));
  return lista.sort(S.ver.vOrden === 'hora' ? (a, b) => minutos(b.hora) - minutos(a.hora) : (a, b) => b.monto - a.monto);
}
function ventasDelDia(c) {
  const t = L.cifras(c.ventas), gente = [...new Set(c.ventas.map(v => v.quien))].sort();
  const ultima = [...c.ventas].sort((a, b) => parseInt(b.hora, 10) - parseInt(a.hora, 10) || b.hora.localeCompare(a.hora))[0];
  return `<section class="ventas-d"><div class="cab"><div><h2>Ventas ${c.esHoy ? 'de hoy' : 'del día'}</h2><small>${n0(t.n)} ${L.plural(t.n, 'venta')} · ${dinero(t.facturado)} · promedio ${dinero(t.n ? t.facturado / t.n : 0)}</small></div>
      ${ultima ? `<p class="ultima"><span>Última venta</span> <b>${esc(ultima.hora)}</b> <em>${esc(ultima.bodega)} · ${esc(producto(ultima.productoId)?.nombre ?? '')}</em> <b>${dinero(ultima.cantidad * ultima.precio)}</b></p>` : ''}</div>
    <div class="herramientas"><input id="v-busca" type="search" value="${esc(S.ver.vBusca ?? '')}" placeholder="Buscar producto o vendedor" aria-label="Buscar producto o vendedor">
      ${c.bodegas.length > 1 ? `<select id="v-bodega" aria-label="Bodega de la venta">${opcion('', 'Todas las bodegas', S.ver.vBodega)}${c.bodegas.map(b => opcion(b, b, S.ver.vBodega)).join('')}</select>` : ''}
      <select id="v-quien" aria-label="Vendedor">${opcion('', 'Todos', S.ver.vQuien)}${gente.map(g => opcion(g, g, S.ver.vQuien)).join('')}</select>
      <select id="v-orden" aria-label="Orden">${opcion('monto', 'Mayor monto', S.ver.vOrden)}${opcion('hora', 'Más reciente', S.ver.vOrden)}</select>
      <button type="button" class="btn-linea" id="exportar">Exportar</button></div>
    <div class="ventas-caja"><table><thead><tr><th>#</th><th>Producto</th><th class="extra">Bodega</th><th class="extra">Vendedor</th><th>Hora</th><th class="n">Monto</th></tr></thead><tbody></tbody></table></div>
    <div class="paginas"></div></section>`;
}
/** La tabla se llena aparte: buscar o cambiar de página no redibuja todo el tablero. */
function llenarVentas(c) {
  const caja = $('.ventas-caja');
  if (!caja) return;
  const caben = matchMedia('(min-width: 1240px) and (min-height: 620px)').matches ? Math.max(3, Math.floor((caja.clientHeight - 30) / 30)) : 10;
  const lista = filtradas(c), paginas = Math.max(1, Math.ceil(lista.length / caben)), p = Math.min(S.ver.vPagina ?? 0, paginas - 1), desde = p * caben;
  S.ver.vPagina = p;
  const color = b => `c${Math.max(0, S.E.bodegas.indexOf(b)) % 5}`;
  $('tbody', caja).innerHTML = lista.slice(desde, desde + caben).map((v, i) => `<tr><td class="puesto-t${desde + i < 3 && S.ver.vOrden !== 'hora' ? ' top' : ''}">${desde + i + 1}</td><td class="prod">${esc(v.nombre)} <small>× ${n0(v.cantidad)}</small></td><td class="extra"><i class="dot ${color(v.bodega)}"></i>${esc(v.bodega)}</td><td class="extra">${esc(v.quien)}</td><td>${esc(v.hora || '—')}</td><td class="n"><b>${dinero(v.monto)}</b></td></tr>`).join('') || '<tr><td colspan="6" class="gris">Sin ventas.</td></tr>';
  const nums = [...new Set([0, p - 1, p, p + 1, paginas - 1])].filter(x => x >= 0 && x < paginas);
  $('.paginas').innerHTML = `<small>${lista.length ? `Mostrando ${n0(desde + 1)}–${n0(Math.min(lista.length, desde + caben))} de ${n0(lista.length)}` : 'Nada que mostrar'}</small>
    <span><button type="button" data-pag="${p - 1}"${p ? '' : ' disabled'} aria-label="Anterior">‹</button>${nums.map((x, i) => `${i && x - nums[i - 1] > 1 ? '<em>…</em>' : ''}<button type="button" data-pag="${x}" aria-current="${x === p}">${x + 1}</button>`).join('')}<button type="button" data-pag="${p + 1}"${p < paginas - 1 ? '' : ' disabled'} aria-label="Siguiente">›</button></span>`;
  al('[data-pag]', 'click', ev => { S.ver.vPagina = Number(ev.currentTarget.dataset.pag); llenarVentas(c); });
}
function exportar(c) {
  const lista = filtradas(c);
  if (!lista.length) return avisar('No hay ventas para exportar.');
  const filas = [['Fecha', 'Hora', 'Código', 'Producto', 'Cantidad', 'Precio', 'Total', 'Vendedor', 'Bodega'],
    ...lista.map(v => [v.fecha, v.hora, producto(v.productoId)?.codigo ?? '', v.nombre, v.cantidad, v.precio, v.monto.toFixed(2), v.quien, v.bodega])];
  const url = URL.createObjectURL(new Blob(['\ufeff' + L.aCSV(filas)], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `ventas-${c.dia}.csv` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- metas ----------
/** Una sola meta a la vez: se escribe la baja y las otras se llenan solas. */
function ponerMeta(fecha, para) {
  let tipo = S.ver.metaVer ?? 'dia';
  const propias = new Set(), unaSola = S.E.bodegas.length === 1;
  const d = dialogo(`<h2>Meta de venta</h2>
    <div class="meta-para"><span class="seg">${[['dia', 'Del día'], ['mes', 'Del mes']].map(([v, t]) => `<button type="button" data-tipo="${v}" aria-pressed="${v === tipo}">${t}</button>`).join('')}</span>
      <select name="para" aria-label="Para"${unaSola ? ' hidden' : ''}>${['', ...S.E.bodegas].map(b => opcion(b, b || 'Toda la empresa', unaSola ? '' : para)).join('')}</select></div>
    <label class="campo meta-grande"><span id="meta-pregunta"></span><span><b>$</b><input name="baja" inputmode="decimal" autocomplete="off" autofocus></span></label>
    <p class="gris">Las otras tres se calculan solas. Cámbialas si quieres.</p>
    <div class="meta-tres">${L.NIVELES.slice(1).map(([k, t]) => `<label class="campo">${t}<input name="${k}" inputmode="decimal" autocomplete="off"></label>`).join('')}</div>
    <button type="button" class="enlace" id="meta-tabla">Ver todas juntas en una tabla</button>`, 'Guardar meta', async f => {
    const quien = f.para.value;
    const { error } = await hacer('ponerMeta', { tipo, para: quien, niveles: Object.fromEntries(L.NIVELES.map(([k]) => [k, f[k].value])) });
    if (!error) { S.ver.metaVer = tipo; avisar(`Meta ${tipo === 'dia' ? 'del día' : 'del mes'} guardada: ${quien || 'toda la empresa'}`); }
    return error;
  });
  const f = $('form', d).elements;
  const llenar = () => {
    const quien = f.para.value, puesta = S.E.metas?.[tipo]?.[quien] ?? {};
    const propuesta = L.metaDe(S.E, tipo, quien ? [quien] : S.E.bodegas, fecha);
    for (const [k] of L.NIVELES) { f[k].value = puesta[k] ?? ''; f[k].placeholder = propuesta[k] ? Math.round(propuesta[k]) : ''; }
    $('#meta-pregunta', d).textContent = `¿Cuánto quieres vender como mínimo en un ${tipo === 'dia' ? 'día' : 'mes'}?`;
    propias.clear();
  };
  al('[data-tipo]', 'click', ev => {
    tipo = ev.currentTarget.dataset.tipo;
    for (const b of d.querySelectorAll('[data-tipo]')) b.setAttribute('aria-pressed', b.dataset.tipo === tipo);
    llenar();
  }, d);
  al('[name=para]', 'change', llenar, d);
  al('.meta-tres input', 'input', ev => { const { name, value } = ev.target; value ? propias.add(name) : propias.delete(name); }, d);
  al('[name=baja]', 'input', ev => {
    const n = L.numero(ev.target.value);
    for (const [k, v] of Object.entries(L.escalones(n > 0 ? n : 0))) if (!propias.has(k)) f[k].value = v || '';
  }, d);
  al('#meta-tabla', 'click', () => configurarMetas(fecha), d);
  llenar();
}

function configurarMetas(fecha) {
  const filas = ['', ...S.E.bodegas];
  const tabla = (tipo, titulo) => `<h2 class="titulo-bloque">${titulo}</h2><div class="ancho"><table class="metas-t"><thead><tr><th>Para</th>${L.NIVELES.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>
    ${filas.map((b, i) => { const sugerida = L.metaDe(S.E, tipo, b ? [b] : S.E.bodegas, fecha); return `<tr><td>${esc(b || 'Toda la empresa')}</td>${L.NIVELES.map(([k, t]) => `<td><input name="${tipo}.${i}.${k}" inputmode="decimal" autocomplete="off" value="${S.E.metas?.[tipo]?.[b]?.[k] ?? ''}" placeholder="${sugerida[k] ? Math.round(sugerida[k]) : '—'}" aria-label="Meta ${t.toLowerCase()} ${tipo === 'dia' ? 'del día' : 'del mes'}, ${esc(b || 'toda la empresa')}"></td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  dialogo(`<h2>Metas de venta</h2><p class="gris">Pon tus montos. Lo que dejes vacío lo calculamos con tu historial, cuando lo haya (se ve en gris). Si no pones la de toda la empresa, es la suma de las bodegas.</p>
    ${tabla('dia', 'Del día')}${tabla('mes', 'Del mes')}`, 'Guardar metas', async f => {
    const nuevas = { dia: {}, mes: {} };
    for (const tipo of ['dia', 'mes']) filas.forEach((b, i) => { nuevas[tipo][b] = Object.fromEntries(L.NIVELES.map(([k]) => [k, f[`${tipo}.${i}.${k}`].value])); });
    const { error } = await hacer('guardarMetas', { nuevas });
    if (!error) avisar('Metas guardadas');
    return error;
  }, 'ancha');
}

// ---------- pantalla ----------
export function vistaDia(pestanas) {
  const c = contexto(), meta = L.metaDe(S.E, 'dia', c.bodegas, c.dia).baja;
  const r = { ...L.ritmo(c.V, c.dia, c.bodegas, c.esHoy ? relojAhora() : 24), meta };
  if (!c.esHoy) r.parteAhora = 1;
  const clave = `${c.dia}|${c.bodega}`, entra = S.ver.animado !== clave;
  S.ver.animado = clave;
  return `<div class="pantalla dia${entra ? ' entra' : ''}">
    <div class="saludo"><div class="titulo-dia"><small>TABLERO · ${esc((c.bodega || (yo().bodegas ? 'Mis bodegas' : 'Toda la empresa')).toUpperCase())}${c.esHoy ? ' · HOY' : ''}</small>
        <h1><button type="button" data-dia="-1" aria-label="Día anterior">‹</button> ${esc(largo(c.dia))} <button type="button" data-dia="1" aria-label="Día siguiente"${c.esHoy ? ' disabled' : ''}>›</button></h1></div>
      <div class="filtros">${pestanas}
        <select id="t-bodega" aria-label="Bodega">${opcion('', yo().bodegas ? 'Mis bodegas' : 'Todas las bodegas', c.bodega)}${c.V.bodegas.map(b => opcion(b, b, c.bodega)).join('')}</select>
        ${puede('importar') ? '<button type="button" class="btn-linea" data-importar="ventas">Importar ventas</button>' : ''}
        ${c.esHoy ? '' : '<button type="button" class="enlace" data-dia="hoy">Ir a hoy</button>'}
        ${c.esHoy && !c.ventas.length && c.ultima && c.ultima < c.dia ? `<button type="button" class="enlace" data-dia="ultima">Sin ventas todavía hoy · ver el ${esc(L.fechaLegible(c.ultima, c.dia))}</button>` : ''}</div></div>
    <div class="d-arriba">${heroe(c, r)}${grafico(c, r)}${anillo(c)}</div>
    <div class="d-abajo">${ranking(c)}${ventasDelDia(c)}</div>
    <p id="tip" hidden></p></div>`;
}

export function conectarDia() {
  const c = contexto();
  conectarTips();
  llenarVentas(c);
  const otra = fn => ev => { fn(ev); S.pintar(); };
  al('[data-dia]', 'click', otra(ev => {
    const paso = ev.currentTarget.dataset.dia;
    const otroDia = paso === 'hoy' ? '' : paso === 'ultima' ? c.ultima : new Date(Date.parse(c.dia) + Number(paso) * 86400000).toISOString().slice(0, 10);
    S.ver.tDia = otroDia === hoy() ? '' : otroDia;
    S.ver.vPagina = 0;
  }));
  al('#t-bodega', 'change', otra(ev => { S.ver.tBodega = ev.target.value; S.ver.vBodega = ''; S.ver.vQuien = ''; S.ver.vPagina = 0; }));
  al('[data-meta-ver]', 'click', otra(ev => { S.ver.metaVer = ev.currentTarget.dataset.metaVer; }));
  al('[data-per]', 'click', otra(ev => { S.ver.tPer = ev.currentTarget.dataset.per; }));
  al('#t-desde', 'change', otra(ev => { S.ver.tDesde = ev.target.value; }));
  al('#t-hasta', 'change', otra(ev => { S.ver.tHasta = ev.target.value; }));
  al('#metas', 'click', () => ponerMeta(c.dia, c.bodega));
  al('#exportar', 'click', () => exportar(c));
  const filtrar = (id, campo, evento = 'change') => al(id, evento, ev => { S.ver[campo] = ev.target.value; S.ver.vPagina = 0; llenarVentas(c); });
  filtrar('#v-busca', 'vBusca', 'input');
  filtrar('#v-bodega', 'vBodega');
  filtrar('#v-quien', 'vQuien');
  filtrar('#v-orden', 'vOrden');
}
