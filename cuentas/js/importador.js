/* Enlaza Cuentas — importar tablas (Excel, CSV, JSON) con vista previa, como el asistente de importación de Excel.
   1. Las primeras filas del archivo, con un selector arriba de cada columna: qué es (fecha, monto, proveedor…).
      Enlaza Cuentas lo adivina por los títulos; la persona lo corrige.
   2. «Así quedará»: cada fila ya interpretada, con las que tienen error marcadas y el porqué.
   3. «Importar N filas»: solo las que están bien. Nada entra sin que la persona lo vea primero. */

const CAMPOS = {
  banco: [['fecha', 'Fecha', /fecha/], ['descripcion', 'Descripción', /descrip|concepto|detalle|movimiento|transacc/], ['monto', 'Monto (+ entra, − sale)', /^monto|importe|^valor/],
    ['credito', 'Entró (crédito)', /credito|deposito|abono|entrada|ingreso/], ['debito', 'Salió (débito)', /debito|retiro|cargo|salida|egreso/], ['referencia', 'Referencia', /^ref|referencia|documento|numero|recibo/]],
  gastos: [['fecha', 'Fecha', /fecha/], ['proveedor', 'Proveedor', /proveedor|comercio|empresa|tienda|emisor|razon/], ['proveedor_ruc', 'RUC del proveedor', /ruc/],
    ['concepto', 'Concepto', /concepto|descrip|detalle|producto/], ['categoria', 'Categoría', /categoria|tipo de gasto/], ['monto', 'Total', /total|monto|importe|valor/],
    ['itbms', 'ITBMS', /itbms|impuesto|iva|tax/], ['forma', 'Forma de pago', /forma|pago|metodo/],
    ['vence', 'Vence (si es a crédito)', /^vence|vencimiento|due/], ['numero_factura', 'Número de factura', /factura|^num|numero|^no\.?$/]],
  ventas: [['fecha', 'Fecha', /fecha|date/], ['cliente', 'Cliente', /cliente|customer|comprador/], ['cliente_ruc', 'RUC del cliente', /ruc/], ['concepto', 'Concepto', /concepto|descrip|detalle|producto|item/],
    ['sucursal', 'Sucursal', /sucursal|tienda|local|branch|store/], ['monto', 'Total', /total|monto|importe|valor|amount/], ['itbms', 'ITBMS', /itbms|impuesto|iva|tax/],
    ['forma', 'Forma de pago', /forma|pago|metodo|payment/], ['referencia', 'Referencia', /^ref|referencia|factura|recibo|ticket|numero|orden|order|id$/]],
};
const sinAcentos = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
export function numero(v) {
  if (typeof v === 'number') return v;
  let t = String(v ?? '').replace(/B\/\./gi, '').trim(); if (!t) return NaN;
  const neg = /^\(.*\)$/.test(t) || /^[$\s]*-/.test(t) || /-\s*$/.test(t);
  t = t.replace(/[^\d.,]/g, '');
  // con punto y coma, el último es el decimal (1.234,56 o 1,234.56); con solo coma, es decimal si lleva 1 o 2 cifras después
  const decimalComa = t.includes('.') && t.includes(',') ? t.lastIndexOf(',') > t.lastIndexOf('.') : /,\d{1,2}$/.test(t);
  t = decimalComa ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  const n = parseFloat(t); return Number.isFinite(n) ? (neg ? -n : n) : NaN;
}
/** «2026-12-03», «03/12/2026» o «3-12-26» (día primero, como en Panamá) → «2026-12-03»; si no, vacío. */
export function fecha(v) {
  const t = String(v ?? '').trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return valida(`${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`);
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (m) return valida(`${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
  return '';
}
const valida = f => { const d = new Date(f + 'T12:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === f ? f : ''; };
const FORMA_TXT = { credito: 'A crédito', yappy: 'Yappy', efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', otro: 'Otro' };
const forma = v => { const t = sinAcentos(v); return /tarjeta|tdc|visa|master|clave|card/.test(t) ? 'tarjeta' : /yappy/.test(t) ? 'yappy' : /efectivo|cash|contado/.test(t) ? 'efectivo' : /credito|credit/.test(t) ? 'credito' : /transfer|ach|banca|deposito/.test(t) ? 'transferencia' : 'otro'; };

/** Cómo le dice la gente a cada categoría: «Insumos» es «Compras e insumos», «Internet y teléfono» son los servicios… */
const PISTAS = [[/insumo|materia|mercan|harina|compra|ingredient|inventar|empaque|envase|desechable|bebida|aliment/, 'Compras e insumos'], [/impuesto|dgi|municip|tasa/, 'Impuestos'], [/alquiler|renta|arrend/, 'Alquiler'],
  [/luz|agua|internet|telefon|celular|servicio|electric|energia|ensa|naturgy|cable/, 'Servicios (luz, agua, internet)'], [/gasolina|combust|transporte|taxi|uber|flete|peaje|envio/, 'Transporte y combustible'], [/publicidad|anuncio|marketing|mercadeo|facebook|instagram/, 'Publicidad'],
  [/comision|banco|bancari|cargo/, 'Comisiones y bancos'], [/manten|repar|ferret|limpieza|aseo|fumig/, 'Mantenimiento'], [/planilla|salario|sueldo/, 'Planilla']];
/** La categoría del negocio que más se parece a ese nombre; 'Otros' si ninguna. */
export function adivinarCategoria(nombre, categorias = []) {
  const n = sinAcentos(nombre); if (!n) return 'Otros';
  const exacta = categorias.find(c => sinAcentos(c) === n); if (exacta) return exacta;
  const pista = PISTAS.find(([re]) => re.test(n))?.[1]; if (categorias.includes(pista)) return pista;
  return categorias.find(c => sinAcentos(c).includes(n) || sinAcentos(c).startsWith(n.slice(0, 5))) ?? 'Otros';
}
/** La fila de títulos: la primera que tenga «fecha»; si ninguna, la primera con varias palabras. */
export function filaTitulos(filas) {
  const k = filas.findIndex(f => f.some(c => /fecha|date/.test(sinAcentos(c)))); if (k >= 0) return k;
  const j = filas.findIndex(f => f.filter(c => c && isNaN(numero(c))).length >= 2); return j >= 0 ? j : 0;
}
/** Qué campo es cada columna, adivinado por el título (cada campo una sola vez). */
export function adivinar(tipo, titulos) {
  const usados = new Set();
  return titulos.map(t => { const x = sinAcentos(t); const c = CAMPOS[tipo].find(([id, , re]) => !usados.has(id) && re.test(x)); if (c) usados.add(c[0]); return c ? c[0] : ''; });
}
/** Una fila del archivo → el registro, o { error }. mapa: columna → campo. */
/* op: cerrado(fecha) → si ese mes no admite cambios; egresosEnNegativo: el archivo de gastos trae todo con signo menos;
   tasaItbms: el archivo de ventas no trae ITBMS y los totales lo incluyen con esa tasa (0 = exentas);
   categorias: lo que la persona eligió para un nombre de categoría del archivo ({ nombre del archivo: categoría }). */
export function interpretar(tipo, fila, mapa, categorias = [], op = {}) {
  const v = {}; mapa.forEach((c, k) => { if (c) v[c] = fila[k]; });
  const out = { fecha: fecha(v.fecha) };
  if (!out.fecha) return { error: v.fecha ? `Fecha que no se entiende: «${v.fecha}»` : 'Sin fecha' };
  if (op.cerrado?.(out.fecha)) return { error: `${out.fecha}: es de un mes cerrado` };
  if (tipo === 'banco') {
    let m = numero(v.monto);
    if (!Number.isFinite(m)) { const cr = numero(v.credito), de = numero(v.debito); m = (Number.isFinite(cr) ? Math.abs(cr) : 0) - (Number.isFinite(de) ? Math.abs(de) : 0); }
    if (!m) return { error: 'Sin monto' };
    return { ...out, descripcion: String(v.descripcion ?? '').trim(), monto: m, referencia: String(v.referencia ?? '').trim() };
  }
  const crudo = numero(v.monto), monto = Math.abs(crudo); if (!(monto > 0)) return { error: v.monto ? `Monto que no se entiende: «${v.monto}»` : 'Sin monto' };
  if (crudo < 0 && !op.egresosEnNegativo) return { error: `Monto negativo (devolución o crédito): regístralo como nota de crédito en su ${tipo === 'ventas' ? 'venta' : 'factura'}` };
  const conTasa = tipo === 'ventas' && op.tasaItbms !== undefined;
  const itbms = conTasa ? Math.round(monto * op.tasaItbms / (100 + op.tasaItbms) * 100) / 100 : Math.abs(numero(v.itbms)) || 0; if (itbms > monto) return { error: 'El ITBMS es mayor que el total' };
  const cat = op.categorias?.[String(v.categoria ?? '').trim()] ?? adivinarCategoria(v.categoria, categorias);
  if (tipo === 'gastos') {
    // a crédito: el vencimiento de la factura (si no viene, el que dé el proveedor) y su número, para no repetirla
    const vence = fecha(v.vence); if (v.vence && !vence) return { error: `Vencimiento que no se entiende: «${v.vence}»` };
    return { ...out, proveedor: String(v.proveedor ?? '').trim(), proveedor_ruc: String(v.proveedor_ruc ?? '').trim(), concepto: String(v.concepto ?? '').trim(), categoria: cat, monto, itbms, forma: forma(v.forma),
      ...(vence ? { vence } : {}), ...(String(v.numero_factura ?? '').trim() ? { numero_factura: String(v.numero_factura).trim().slice(0, 40) } : {}) };
  }
  return { ...out, cliente: String(v.cliente ?? '').trim(), cliente_ruc: String(v.cliente_ruc ?? '').trim(), concepto: String(v.concepto ?? '').trim(), sucursal: String(v.sucursal ?? '').trim(), monto, itbms, ...(conTasa ? { tasa_itbms: op.tasaItbms } : {}), forma: forma(v.forma), referencia: String(v.referencia ?? '').trim() };
}

/**
 * Abre la vista previa y devuelve una promesa con los registros elegidos (o null si cancela).
 * u = { esc, dinero, categorias }.
 */
export function abrirImportador(tipo, leido, u) {
  const { esc, dinero } = u;
  return new Promise(listo => {
    let hoja = 0, titulos = filaTitulos(leido.hojas[0].filas), mapa = adivinar(tipo, leido.hojas[0].filas[titulos] ?? []), tasa = 7;
    const elegidas = {};   // categoría del archivo → la que eligió la persona
    const d = document.createElement('dialog'); d.className = 'dialogo dialogo--ancho cu-importar';
    document.body.append(d);
    const columnasDe = () => leido.hojas[hoja].filas;
    const dibujar = () => {
      const filas = columnasDe(), cab = filas[titulos] ?? [], datos = filas.slice(titulos + 1).filter(f => f.some(c => String(c).trim()));
      const n = Math.min(cab.length || Math.max(...filas.map(f => f.length)), 14);
      const colMonto = mapa.indexOf('monto'), montos = tipo === 'gastos' && colMonto >= 0 ? datos.map(f => numero(f[colMonto])).filter(Number.isFinite) : [];
      const sinItbms = tipo === 'ventas' && u.cobraItbms && !mapa.includes('itbms');
      const op = { cerrado: u.cerrado, egresosEnNegativo: montos.length > 0 && montos.every(x => x < 0), tasaItbms: sinItbms ? tasa : undefined, categorias: elegidas };
      // las categorías del archivo que aquí se llaman distinto: se ve a cuál va cada una y se puede cambiar antes de importar
      const colCat = tipo === 'gastos' ? mapa.indexOf('categoria') : -1, cats = u.categorias ?? [];
      const distintas = colCat < 0 ? [] : [...new Set(datos.map(f => String(f[colCat] ?? '').trim()).filter(Boolean))].filter(x => !cats.some(c => sinAcentos(c) === sinAcentos(x))).slice(0, 30);
      const res = datos.map(f => interpretar(tipo, f, mapa, u.categorias, op));
      const bien = res.filter(r => !r.error).length, mal = res.length - bien;
      const opciones = k => `<option value="">— No usar —</option>${CAMPOS[tipo].map(([id, t]) => `<option value="${id}"${mapa[k] === id ? ' selected' : ''}>${t}</option>`).join('')}`;
      const crudo = `<div class="cu-imp__tabla"><table><thead><tr>${Array.from({ length: n }, (_, k) => `<th><select data-col="${k}" aria-label="Qué es la columna ${k + 1}" class="${mapa[k] ? 'cu-imp__usada' : ''}">${opciones(k)}</select><small>${esc(cab[k] ?? `Columna ${k + 1}`)}</small></th>`).join('')}</tr></thead>
        <tbody>${datos.slice(0, 5).map(f => `<tr>${Array.from({ length: n }, (_, k) => `<td class="${mapa[k] ? '' : 'tenue'}">${esc(f[k] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      const ver = tipo === 'banco' ? [['fecha', 'Fecha'], ['descripcion', 'Descripción'], ['monto', 'Monto']] : tipo === 'gastos' ? [['fecha', 'Fecha'], ['proveedor', 'Proveedor'], ['categoria', 'Categoría'], ['itbms', 'ITBMS'], ['monto', 'Total']]
        : [['fecha', 'Fecha'], ['cliente', 'Cliente'], ['sucursal', 'Sucursal'], ['forma', 'Forma'], ['itbms', 'ITBMS'], ['monto', 'Total']];
      const celda = (r, c) => c === 'monto' || c === 'itbms' ? `<td class="num">${dinero(r[c])}</td>` : `<td>${esc(c === 'forma' ? FORMA_TXT[r[c]] : r[c] || '')}</td>`;
      const asi = `<div class="cu-imp__tabla"><table><thead><tr>${ver.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${res.slice(0, 8).map(r => r.error ? `<tr class="cu-imp__mal"><td colspan="${ver.length}">${esc(r.error)} — no se importa</td></tr>` : `<tr>${ver.map(([c]) => celda(r, c)).join('')}</tr>`).join('')}</tbody></table></div>`;
      d.innerHTML = `<form method="dialog"><header><h3>Revisa antes de importar</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">✕</button></header>
        <div class="dialogo__campos">
          <p class="tenue">«${esc(leido.nombre)}». Arriba de cada columna, elige qué es; abajo ves cómo quedará.</p>
          <div class="cu-imp__op">${leido.hojas.length > 1 ? `<label>Hoja <select data-hoja>${leido.hojas.map((h, k) => `<option value="${k}"${k === hoja ? ' selected' : ''}>${esc(h.nombre)}</option>`).join('')}</select></label>` : ''}
            <label>Títulos en la fila <select data-titulos>${Array.from({ length: Math.min(8, filas.length) }, (_, k) => `<option value="${k}"${k === titulos ? ' selected' : ''}>${k + 1}</option>`).join('')}</select></label>
            ${sinItbms ? `<label>Tu archivo no trae el ITBMS <select data-tasa>${[[7, 'Los totales lo incluyen (7 %)'], [10, 'Los totales lo incluyen (10 %)'], [15, 'Los totales lo incluyen (15 %)'], [0, 'Son ventas exentas']].map(([t, n]) => `<option value="${t}"${t === tasa ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}</div>
          <h4>Tu archivo</h4>${crudo}
          ${distintas.length ? `<h4>Tus categorías</h4><p class="tenue">Estas se llaman distinto aquí. Revisa a cuál va cada una.</p>
          <div class="cu-imp__op">${distintas.map((x, k) => { const va = elegidas[x] ?? adivinarCategoria(x, cats); return `<label>«${esc(x)}» va en <select data-cat="${k}">${cats.map(c => `<option${c === va ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`; }).join('')}</div>` : ''}
          <h4>Así quedará</h4>${asi}${res.length > 8 ? `<p class="tenue">… y ${res.length - 8} filas más.</p>` : ''}
          <p class="cu-imp__resumen"><b>${bien} ${bien === 1 ? 'fila lista' : 'filas listas'}</b>${mal ? ` · <span class="rojo">${mal} con error (no se importan)</span>` : ''}</p>
        </div>
        <footer><button type="button" class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--tinta" value="ok"${bien ? '' : ' disabled'}>Importar ${bien} ${bien === 1 ? 'fila' : 'filas'}</button></footer></form>`;
      d.querySelectorAll('[data-cat]').forEach(s => s.addEventListener('change', e => { e.stopPropagation(); elegidas[distintas[+s.dataset.cat]] = s.value; dibujar(); }));
      d.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', () => { d.close(); }));
      d.querySelector('form').addEventListener('submit', () => { listo(res.filter(r => !r.error)); resuelto = true; });
    };
    let resuelto = false;
    d.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.col !== undefined) { const k = +t.dataset.col; if (t.value) mapa = mapa.map((c, j) => (j !== k && c === t.value ? '' : c)); mapa[k] = t.value; }
      else if (t.dataset.hoja !== undefined) { hoja = +t.value; titulos = filaTitulos(columnasDe()); mapa = adivinar(tipo, columnasDe()[titulos] ?? []); }
      else if (t.dataset.titulos !== undefined) { titulos = +t.value; mapa = adivinar(tipo, columnasDe()[titulos] ?? []); }
      else if (t.dataset.tasa !== undefined) tasa = +t.value;
      dibujar();
    });
    d.addEventListener('close', () => { d.remove(); if (!resuelto) listo(null); });
    dibujar(); d.showModal();
  });
}
