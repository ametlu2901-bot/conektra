// Banco: movimientos, conciliación, sugerencias, reglas y liquidaciones de plataformas.
import * as db from '../datos.js?v=a362364d';
import * as C from '../contabilidad.js?v=4d2ad3a8';
import { I } from '../iconos.js?v=08f49dad';
import { CLASES, palabrasClave, saldoCorrido, saldosDelMes } from '../banco.js?v=815eb212';
import { PLATAFORMAS_CON_LECTOR, leerEstados } from '../plataformas.js?v=7795321c';
import { propuesta } from '../asistente.js?v=dcdc6a3f';
import { contextoAsistente, laCharla } from './asistente.js?v=1617b455';
import { dialogoApertura } from './cierre.js?v=6bd68a3f';
import { antesDeCambiarDeNegocio, alCambiarDeNegocio, cifras, leyendo, $, $$, V, aBase64, aviso, bancoTab, cabecera, campo, cerrado, cuentaSel, dialogo, dinero, esc, fechaCorta, fijar, irAlMesConDatos, limiteBanco, mes, mesSolo, nombreMes, opciones, ordenando, periodoBanco, plural, render } from './comun.js?v=05028c2e';
import { botonImprimir, impreso } from './libros.js?v=6bd68a3f';
import { avisoRepetido, camposGasto, validar, zona } from './movimientos.js?v=6bd68a3f';

let tipoBanco = '';
let reglaPropuesta = null;
let buscarBanco = '';
let filtroBanco = 'pendientes';   // lo que se ve: 'pendientes' | 'cuadrados' | 'todos'
let sentidoBanco = '';           // '' | 'entra' | 'sale'
let verSugeridos = false;        // los que ya tienen sugerencia se ven como un renglón hasta pedirlos
let cambiando = null;            // el movimiento ya cuadrado al que se le está cambiando el cuadre
const pendiente = m => !m.cuadra_tipo || (m.cuadra_tipo === 'otro' && !m.contra_cuenta);
let tBuscar;
// ------------------------------------------------------------------ conciliación por forma de pago
/** Por mes: lo vendido en cada forma de pago contra lo que llegó al banco por su canal (en el mes de la venta). */
function porFormaDePago(meses) {
  const R = db.conciliacionFormas(), F = [['tarjeta', 'Tarjeta (crédito)'], ['clave', 'Clave (débito)'], ['yappy', 'Yappy'], ['plataforma', 'Plataformas de delivery'], ['vales', 'Vales (Pluxee)'], ['efectivo', 'Efectivo']];
  const sumar = (f, campo) => meses.reduce((a, m) => a + (R[m]?.[f]?.[campo] ?? 0), 0);
  const fila = (nombre, v, l, nota = '') => { const pct = v ? l / v * 100 : null, d = l - v;
    return `<tr><td>${esc(nombre)}${nota ? `<small class="tenue">${esc(nota)}</small>` : ''}</td><td class="num">${dinero(v)}</td><td class="num">${dinero(l)}</td><td class="num ${Math.abs(d) > Math.max(1, v * 0.02) ? 'rojo' : ''}">${d >= 0 ? '+' : ''}${dinero(d)}</td><td class="num"><b>${pct === null ? '—' : pct.toFixed(1) + ' %'}</b></td></tr>`; };
  const filas = F.filter(([f]) => sumar(f, 'vendido') || sumar(f, 'llego')).map(([f, n]) => fila(n, sumar(f, 'vendido'), sumar(f, 'llego'),
    f === 'plataforma' ? 'Llega con la comisión de la plataforma descontada' : f === 'efectivo' ? 'Depósitos de caja; llegan con desfase' : ''));
  const tv = sumar('tarjeta', 'vendido') + sumar('clave', 'vendido'), tl = sumar('tarjeta', 'llego') + sumar('clave', 'llego') + sumar('enlinea', 'llego');
  if (!filas.length) return '';
  const presentes = F.filter(([f]) => sumar(f, 'vendido'));
  const pctDe = (m, f) => { const x = R[m]?.[f]; return x?.vendido ? `${(x.llego / x.vendido * 100).toFixed(1)} %` : '—'; };
  const pctTarj = m => { const v = (R[m]?.tarjeta?.vendido ?? 0) + (R[m]?.clave?.vendido ?? 0), l = (R[m]?.tarjeta?.llego ?? 0) + (R[m]?.clave?.llego ?? 0) + (R[m]?.enlinea?.llego ?? 0); return v ? `${(l / v * 100).toFixed(1)} %` : '—'; };
  const porMes = meses.length > 1 ? `<h4 class="cu-mini-t">Mes por mes (llegó ÷ vendido)</h4><div class="cu-tabla-scroll"><table class="cu-estado"><thead><tr><th>Mes</th>${presentes.map(([, n]) => `<th class="num">${esc(n.split(' (')[0])}</th>`).join('')}<th class="num">Tarjetas en total</th></tr></thead>
    <tbody>${meses.filter(m => R[m]).map(m => `<tr><td>${esc(nombreMes(m))}</td>${presentes.map(([f]) => `<td class="num">${pctDe(m, f)}</td>`).join('')}<td class="num"><b>${pctTarj(m)}</b></td></tr>`).join('')}</tbody></table></div>` : '';
  return `<section class="caja cu-caja cu-por-forma"><h3>Por forma de pago${meses.length > 1 ? ' · todo el período' : ''}</h3>${R.hasta ? `<p class="nota">Con el extracto hasta el ${fechaCorta(R.hasta)}: lo vendido después todavía no tenía por qué llegar.</p>` : ''}
    <p class="tenue">Lo vendido en cada forma de pago contra lo que llegó al banco por ese canal, contando cada depósito en el día de su venta (tarjeta 2 días hábiles antes, Clave y Yappy 1). Lo que no cuadra depósito por depósito (el banco corta el lote a otra hora) se compensa en el mes.</p>
    <div class="cu-tabla-scroll"><table class="cu-estado"><thead><tr><th>Forma de pago</th><th class="num">Vendido</th><th class="num">Llegó al banco</th><th class="num">Diferencia</th><th class="num">%</th></tr></thead><tbody>${filas.join('')}
      ${tv ? `<tr class="cu-dl__total">${fila('Tarjetas en total', tv, tl, 'Crédito, Clave y pagos en línea juntos (en la caja a veces se anota una por otra)').slice(4)}` : ''}</tbody></table></div>${porMes}</section>`;
}

// ------------------------------------------------------------------ sugerencias del banco: qué hace cada una y revisarlas antes
const HECHO_SUG = { comision: 'Listo: registrado como comisión del banco', efectivo: 'Listo: depósito de efectivo (de la caja al banco)', lote: 'Listo: cuadrado con sus ventas', plataforma: 'Listo: cuadrado con sus ventas y la comisión separada', planilla: 'Listo: pago de planilla registrado', agrupado: 'Listo: facturas pagadas' };
/** Lo que hará una sugerencia, en una frase, para la ayuda al pasar el mouse. */
function queHaraSug(sg) { return `${db.GRUPOS_SUGERENCIA[sg.grupo]?.que ?? 'Cuadra el movimiento.'} Si te equivocas, lo deshaces eligiendo «Sin cuadrar».`; }
function revisarSugerencias() {
  const anio = mes.slice(0, 4), enPeriodo = f => periodoBanco === 'mes' ? f.startsWith(mes) : periodoBanco === 'anio' ? f.startsWith(anio) : true;
  const grupos = db.sugerenciasPorGrupo(db.movimientosDe(cuentaSel).filter(m => enPeriodo(m.fecha)));
  if (!grupos.length) return aviso(periodoBanco === 'mes' ? 'No hay sugerencias este mes.' : 'No hay sugerencias en este periodo.');
  const gastos = db.catalogo().filter(([, , t]) => t === 'gasto');
  const d = document.createElement('dialog'); d.className = 'dialogo dialogo--ancho cu-rs';
  d.setAttribute('aria-labelledby', 'rs-titulo');
  const ejemplo = ({ m, s }) => `<li><span class="tenue">${fechaCorta(m.fecha)}</span><span>${esc(m.descripcion)}</span><b class="${m.monto < 0 ? 'rojo' : ''}">${dinero(m.monto)}</b><small>${esc(s.texto)}</small></li>`;
  d.innerHTML = `<form method="dialog"><header><h3 id="rs-titulo">Revisar sugerencias de ${periodoBanco === 'mes' ? mesSolo(mes) : periodoBanco === 'anio' ? mes.slice(0, 4) : 'todo'}</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="dialogo__campos"><p class="tenue">Esto es lo que Enlaza Cuentas propone hacer con lo que está sin cuadrar. Quita lo que no quieras y elige la cuenta donde va cada cosa.</p>
    ${grupos.map(g => `<section class="cu-rs__grupo"><label class="cu-rs__cab"><input type="checkbox" name="g-${g.grupo}" checked><span><b>${esc(g.titulo)}</b><small>${plural(g.movimientos.length, 'movimiento', 'movimientos')} · ${dinero(g.total)}</small></span></label>
      <p class="cu-rs__que">${esc(g.que)}</p>
      ${g.cuenta ? `<label class="cu-rs__cuenta">Registrar en <select name="c-${g.grupo}">${gastos.map(([c, n]) => `<option value="${c}"${c === g.contra ? ' selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select></label>` : ''}
      <details><summary>Ver ${g.movimientos.length > 5 ? 'ejemplos' : 'cuáles'}</summary><ul class="cu-rs__lista">${g.movimientos.slice(0, 5).map(ejemplo).join('')}</ul>${g.movimientos.length > 5 ? `<p class="tenue">…y ${g.movimientos.length - 5} más.</p>` : ''}</details></section>`).join('')}
    ${db.asistenteActivo() ? `<section class="cu-rs__asis"><label for="rs-instruccion"><b>¿Quieres que lo haga distinto?</b> Díselo al asistente con tus palabras.</label>
      <textarea id="rs-instruccion" rows="2" maxlength="600" placeholder="Por ejemplo: aplica todo menos las comisiones de Yappy, o explícame por qué este depósito va con PedidosYa"></textarea>
      <button type="button" class="btn btn--suave" id="rs-asistente">${I.estrella} Pedírselo al asistente</button></section>` : ''}
    </div><p class="dialogo__error" role="alert"></p>
    <footer><button type="button" class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--tinta" value="ok" id="rs-aplicar">Aplicar las elegidas</button></footer></form>`;
  document.body.append(d); d.showModal();
  const elegidas = () => grupos.filter(g => $(`[name="g-${g.grupo}"]`, d)?.checked);
  const contar = () => { const n = elegidas().reduce((x, g) => x + g.movimientos.length, 0); const b = $('#rs-aplicar', d); b.textContent = n ? `Aplicar ${plural(n, 'sugerencia', 'sugerencias')}` : 'Elige al menos una'; b.disabled = !n; };
  $$('input[type=checkbox]', d).forEach(c => c.addEventListener('change', contar)); contar();
  $$('[data-cerrar]', d).forEach(b => b.addEventListener('click', () => d.close()));
  d.addEventListener('close', () => d.remove());
  $('#rs-asistente', d)?.addEventListener('click', () => {
    const texto = ($('#rs-instruccion', d)?.value ?? '').trim();
    if (!texto) { $('.dialogo__error', d).textContent = 'Escribe qué quieres que haga o qué quieres saber.'; return; }
    d.close(); fijar.asistenteAbierto(true); render();
    laCharla().enviar(`Sobre las sugerencias del banco de ${mes}: ${texto}`, contextoAsistente()).then(() => $('#asis-texto')?.focus());
  });
  $('form', d).addEventListener('submit', () => {
    let n = 0, fallas = 0;
    for (const g of elegidas()) {
      const contra = g.cuenta ? $(`[name="c-${g.grupo}"]`, d)?.value : undefined;
      for (const { m } of g.movimientos) db.aplicarSugerencia(m.id, { contra }).error ? fallas++ : n++;
    }
    render(); aviso(`${plural(n, 'movimiento cuadrado', 'movimientos cuadrados')}${fallas ? ` · ${fallas} ya no tenían sugerencia (cambió algo al aplicar las otras)` : ''}`);
  });
}

// ------------------------------------------------------------------ ordenar el banco con IA y crear reglas de los filtros
/** «Ordenando»: barras que se acomodan solas y el avance (con brillo mientras la IA lee el bloque que va). */
function animacionOrdenando() {
  const { hecho = 0, de = 1 } = ordenando, pct = Math.round(hecho / de * 100);
  return `<span class="cu-ordenando" role="status" aria-live="polite"><i class="cu-ord" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></i>
    <span class="cu-ord__txt"><b>La IA está ordenando tu banco</b><small>${hecho} de ${plural(de, 'tipo de movimiento', 'tipos de movimiento')} · ${pct} %</small></span>
    <i class="cu-ord__barra" aria-hidden="true"><b style="width:${Math.max(4, pct)}%"></b></i></span>`;
}
/** Un texto del banco más corto: sin números de cuenta largos ni separadores («BANCA EN LINEA TRANSFERENCIA A 0301… ASAMBLEA… -| Gastos…» → «Transferencia a ASAMBLEA… · Gastos…»). */
const textoBanco = t => {
  if (!/^(BANCA EN L[IÍ]NEA|TRANSFERENCIA|ACH)\b/i.test(String(t ?? ''))) return String(t ?? '');   // depósitos y comisiones: tal cual (el número de comercio dice la sucursal)
  let x = String(t ?? '').replace(/^BANCA EN L[IÍ]NEA\s+/i, '').replace(/^TRANSFERENCIA A\s+/i, 'Transferencia a ').replace(/^([A-Z][A-Z ]{1,20}?) - BANK\s+/i, 'A ');
  x = x.replace(/\b\d{7,}\b/g, '').split(/\s*-\|\s*/).map(p => p.trim()).filter(p => p && !/^[\d\s]+$/.test(p));
  return [...new Set(x)].join(' · ').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').replace(/\s+·/g, ' ·').trim() || String(t ?? '');
};
/** Si el mes que se mira está vacío pero hay datos en otros meses: un botón para ir al más cercano (el último antes de
    este, o si no el primero después). Así nadie cree que se perdió lo que subió por estar mirando otro mes. */
function subirLiquidaciones() {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.zip,.pdf', multiple: true });
  input.addEventListener('change', async () => {
    if (!input.files?.length) return;
    aviso('Leyendo las liquidaciones…');
    let r;
    // lo que la app no sabe leer sola (otra plataforma), lo lee la IA; en la demostración, no
    const conIA = db.enModoReal() ? async ({ nombre, textos, bytes }) => {
      const r = await db.leerConIA('liquidacion', textos.length ? { nombre, texto: textos.join('\n').slice(0, 30000) } : { nombre, pdf: await aBase64(bytes) });
      return r?.liquidacion ?? null;
    } : null;
    liquidando = true;
    try { r = await leerEstados([...input.files], { conIA }); } catch (e) { liquidando = false; console.error('[cuadre]', e); return aviso('No se pudieron leer esos archivos. Sube el zip tal como lo baja el portal de la plataforma, o los PDF de cada período.', true); }
    if (!r.estados.length) return aviso(conIA ? 'No encontré liquidaciones de plataformas en esos archivos.' : `No reconocí liquidaciones en esos archivos. En la demostración Enlaza Cuentas lee solo las de ${PLATAFORMAS_CON_LECTOR.join(', ')}.`, true);
    liquidando = false;
    db.guardarEstados(r.estados);
    const { cuadradas, semanas } = db.cuadrarPlataformas();
    render();
    const ok = semanas.filter(x => x.partes), no = semanas.filter(x => x.motivo), suma = (l, f) => l.reduce((a, x) => a + f(x), 0);
    const comision = suma(ok, x => x.partes.filter(p => p.tipo === 'cuenta').reduce((a, p) => a + p.monto, 0));
    const porque = x => x.motivo === 'sin-deposito' ? `todavía no está en el extracto el depósito de ${dinero(x.estado.total)}`
      : x.motivo === 'faltan-ventas' ? `${esc(x.estado.plataforma)} reporta ${dinero(x.reporta)} en ventas y en la caja hay ${dinero(x.caja)}: faltan ${dinero(x.reporta - x.caja)} por anotar`
      : `${esc(x.estado.plataforma)} reporta ${dinero(x.reporta)} y en la caja hay ${dinero(x.caja)}: revisa ese período`;
    const plataformas = [...new Set(r.estados.map(e => e.plataforma))];
    const semana = e => `${plataformas.length > 1 ? `${esc(e.plataforma)}, ` : ''}${fechaCorta(e.desde)} al ${fechaCorta(e.hasta)}`;
    dialogo('Liquidaciones de plataformas', `<p>Leí <b>${plural(r.estados.length, 'liquidación', 'liquidaciones')}</b> de ${esc(plataformas.join(', '))} (del ${fechaCorta(r.estados[0].desde)} al ${fechaCorta(r.estados.at(-1).hasta)}).</p>
      <p>${cuadradas ? `<b>${plural(cuadradas, 'depósito cuadrado', 'depósitos cuadrados')}</b> con su período: ventas ${dinero(suma(ok, x => x.reporta))} y lo que retuvo la plataforma ${dinero(-comision)} (comisión y cargos como gasto; el ITBMS de la comisión, como crédito fiscal).` : 'No había depósitos nuevos para cuadrar.'}
      ${suma(ok, x => x.sobra) > 0.005 ? ` En la caja hay ${dinero(suma(ok, x => x.sobra))} más que lo que reporta la plataforma en esos períodos (pedidos rechazados o cancelados): quedan sin cuadrar para que los revises.` : ''}</p>
      ${no.length ? `<p class="cu-mini-t">Sin cuadrar</p><ul class="cu-conc__lista">${no.map(x => `<li><span>${semana(x.estado)}: ${porque(x)}</span></li>`).join('')}</ul>` : ''}
      ${r.conIA ? `<p class="nota">${plural(r.conIA, 'archivo lo leyó', 'archivos los leyó')} la IA (no son de una plataforma que Enlaza Cuentas lea sola); revisé que cada resumen sume.</p>` : ''}
      ${r.sinLeer ? `<p class="nota">${plural(r.sinLeer, 'archivo quedó', 'archivos quedaron')} sin leer: la IA lee hasta 20 por vez. Súbelos de nuevo.</p>` : ''}
      ${r.ignorados.length ? `<p class="nota">No reconocí como liquidación: ${esc(r.ignorados.slice(0, 5).join(', '))}${r.ignorados.length > 5 ? '…' : ''}</p>` : ''}`, () => {}, 'Listo');
  });
  input.click();
}
async function ordenarBanco() {
  fijar.ordenando({ hecho: 0, de: db.patronesSinOrdenar().length }); render();
  const r = await db.ordenarConIA((hecho, de) => { fijar.ordenando({ hecho, de }); render(); });
  fijar.ordenando(''); render();
  if (r.error) return aviso(r.error, true);
  aviso(r.nuevos ? `Listo: ${plural(r.nuevos, 'tipo nuevo', 'tipos nuevos')}. Filtra arriba por proveedor, socio, impuestos…` : 'No había nada nuevo que ordenar.');
  if (db.reglasDeFiltros().length) crearReglasIA();
}
function crearReglasIA() {
  const L = db.reglasDeFiltros(); if (!L.length) return aviso('No hay reglas nuevas que crear.');
  const nombreCta = c => db.catalogo().find(([x]) => x === c)?.[1] ?? c;
  dialogo('Reglas para que el banco se clasifique solo', `<p class="tenue">Con lo que ordenó la IA, estas reglas clasifican solos los movimientos que se repiten, ahora y cuando subas el próximo extracto. Quita las que no quieras; puedes borrarlas después en Banco › Reglas.</p>
    <ul class="cu-rs__lista cu-reglas-ia">${L.map((r, i) => `<li><label><input type="checkbox" name="r${i}" checked> Si dice <b>«${esc(r.contiene)}»</b> y ${r.sentido === 'entra' ? 'entra' : 'sale'} dinero → <b>${esc(nombreCta(r.contra_cuenta))}</b></label><small>${esc(r.tipo)}${r.nombre && r.nombre !== r.tipo ? ` · ${esc(r.nombre)}` : ''} · ${plural(r.n, 'movimiento', 'movimientos')}</small></li>`).join('')}</ul>`,
    x => {
      let n = 0; L.forEach((r, i) => { if (x[`r${i}`]) { const g = db.guardarRegla(r); if (!g?.error) n++; } });
      if (!n) return 'Elige al menos una regla.';
      const c = db.aplicarReglas(); render(); aviso(`${plural(n, 'regla creada', 'reglas creadas')} · ${plural(c, 'movimiento clasificado', 'movimientos clasificados')}`);
    }, 'Crear las reglas');
}

// ------------------------------------------------------------------ banco: movimientos, conciliación y reglas
const seleccion = new Set();
let liquidando = false;
antesDeCambiarDeNegocio(() => liquidando);
alCambiarDeNegocio(() => { tipoBanco = ''; reglaPropuesta = null; buscarBanco = ''; filtroBanco = 'pendientes'; sentidoBanco = ''; verSugeridos = false; cambiando = null; seleccion.clear(); });
export const cuentaActual = () => { const L = db.cuentasBancarias(); return L.find(c => c.cuenta_contable === cuentaSel) ?? L[0]; };
const nombreCuenta = (c, monto = null) => c === 'traspaso' ? 'Traspaso recibido (ya contado en la otra cuenta)'
  : (monto !== null && CLASES.find(k => k.contra === c && (k.sentido === 'ambos' || (k.sentido === 'sale') === (monto < 0)))?.nombre) || C.cuenta(c).nombre;
/** Opciones para clasificar un movimiento en una cuenta: las de siempre, traspasos y todo el catálogo. */
function opcionesClasificar(m, actual = '', { dividiendo = false } = {}) {
  const sale = m.monto < 0, propia = cuentaActual().cuenta_contable;
  const rapidas = CLASES.filter(c => c.sentido === 'ambos' || (c.sentido === 'sale') === sale);
  const otrasCtas = db.cuentasBancarias().filter(c => c.cuenta_contable !== propia);
  const op = (v, t) => `<option value="cuenta:${v}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
  return `<optgroup label="Clasificar como">${rapidas.map(c => op(c.contra, c.nombre)).join('')}</optgroup>
    ${otrasCtas.length && (sale || !dividiendo) ? `<optgroup label="Entre tus cuentas">${sale ? otrasCtas.map(c => op(c.cuenta_contable, `Traspaso a ${c.nombre}`)).join('') : op('traspaso', 'Traspaso recibido de otra cuenta')}</optgroup>` : ''}
    <optgroup label="Otra cuenta del catálogo">${db.catalogo().filter(([c]) => c !== propia && !rapidas.some(r => r.contra === c) && !(!sale && c.startsWith('1102'))).map(([c, n]) => op(c, `${c} · ${n}`)).join('')}</optgroup>`;
}
/** Lo que se ofrece para un movimiento sin cuadrar y sin candidato, según su tipo: un aporte de socio, la planilla, la CSS o
    un impuesto no son una venta ni un gasto suelto, y los depósitos de tarjeta, Yappy o efectivo cuadran con ventas que ya existen. */
function accionRapida(m) {
  const t = db.tipoDe(m)?.categoria, sale = m.monto < 0, cta = db.TIPOS_BANCO[t]?.cuenta?.[sale ? 'sale' : 'entra'];
  if (t === 'salario') return `<button type="button" class="enlace-btn" data-ir-planilla="${esc(m.fecha.slice(0, 7))}" title="Los pagos de planilla se cuadran desde Planilla, no como gasto suelto">Es un pago de planilla</button>`;
  const TXT = { socio: sale ? 'Es un retiro de socio' : 'Es un aporte de socio', prestamo: sale ? 'Es el pago de un préstamo' : 'Es un préstamo recibido', css: 'Es el pago de la CSS' };
  // el ITBMS y la renta que se le pagan a la DGI bajan lo que se debe (2102 y 2105): no son gasto. Los demás impuestos sí.
  if (t === 'impuesto' && sale) {
    const boton = (contra, texto, titulo) => `<button type="button" class="enlace-btn" data-clasificar-mov="${esc(m.id)}" data-contra="${contra}" title="${titulo}">${texto}</button>`;
    const esItbms = /ITBMS/i.test(m.descripcion), esRenta = /\bISR\b|SOBRE LA RENTA/i.test(m.descripcion);
    return [esRenta ? '' : boton('2102', 'Es el pago del ITBMS', 'Baja lo que debes de ITBMS; no es un gasto'), esItbms ? '' : boton('2105', 'Es el impuesto sobre la renta', 'Baja lo que debes de renta (o queda como anticipo); no es un gasto'),
      esItbms || esRenta ? '' : boton('5108', 'Es otro impuesto', 'Se registra como gasto de impuestos')].filter(Boolean).join(' ');
  }
  if (cta && TXT[t]) return `<button type="button" class="enlace-btn" data-clasificar-mov="${esc(m.id)}" data-contra="${esc(cta)}" title="Se registra en ${esc(nombreCuenta(cta, m.monto))}, no como ${sale ? 'gasto' : 'venta'}">${TXT[t]}</button>`;
  if (['tarjeta', 'clave', 'enlinea', 'yappy', 'plataforma', 'vales', 'traspaso', 'devolucion'].includes(t)) return '';   // cuadran con ventas o con otra cuenta, no son ventas nuevas
  const viejo = !sale && primerosMeses(m.fecha) ? ` <button type="button" class="enlace-btn" data-cobro-viejo="${esc(m.id)}" title="Una factura de antes de empezar no es una venta de este mes">Es el cobro de una factura de antes de empezar</button>` : '';
  return `<button type="button" class="enlace-btn" data-${sale ? 'gasto' : 'venta'}-mov="${esc(m.id)}">Registrar como ${sale ? 'gasto' : 'venta'}</button>${viejo}`;
}
/** X5: ¿el depósito es de los primeros meses (hasta 4 después de los saldos iniciales, o los 2 primeros con datos)? Ahí un
    depósito sin venta puede ser el cobro de una factura de antes de empezar, que no debe contar como venta nueva. */
function primerosMeses(f) {
  const ap = db.apertura();
  if (ap) return f <= new Date(Date.parse(ap.fecha + 'T12:00Z') + 122 * 864e5).toISOString().slice(0, 10);
  return db.mesesConDatos().slice(0, 2).includes(f.slice(0, 7));
}
function dialogoCobroViejo(mid) {
  const m = db.banco().find(x => x.id === mid); if (!m) return;
  const ap = db.apertura();
  if (ap) return dialogo('Cobro de una factura de antes de empezar', `<p>Los <b>${dinero(m.monto)}</b> del ${fechaCorta(m.fecha)} se registran contra tus saldos iniciales (Utilidades retenidas), no como venta: esa venta se hizo antes del ${fechaCorta(ap.fecha)}, así que no infla las ventas del mes.</p>
    <p class="tenue">Si quieres que aparezca en el estado de cuenta del cliente, anula los saldos iniciales en Libros y vuelve a cargarlos con esa factura en «Clientes que te deben».</p>`, () => {
    if (!db.clasificar(mid, '3102')) return 'No se pudo: ¿el mes está cerrado?';
    render(); aviso('Listo: cobro de una factura de antes de empezar, fuera de las ventas del mes');
  }, 'Registrarlo así');
  return dialogo('Cobro de una factura de antes de empezar', `<p>Para que los <b>${dinero(m.monto)}</b> no cuenten como venta nueva, carga tus saldos iniciales con esa factura en «Clientes que te deben». Después este depósito se cuadra con ella.</p>`, () => {
    setTimeout(() => dialogoApertura({ mes: db.mesesConDatos()[0] || m.fecha.slice(0, 7), cobro: m.monto }), 0);
  }, 'Cargar saldos iniciales');
}
/** X4: un depósito de efectivo que se puede armar de varias formas con tus días de efectivo: las opciones, para elegir. */
function opcionesDeEfectivo(m) {
  const o = !m.cuadra_tipo ? db.opcionesEfectivo(m.id) : []; if (!o.length) return '';
  const dias = x => x.desde === x.hasta ? fechaCorta(x.desde) : `${fechaCorta(x.desde)} al ${fechaCorta(x.hasta)}`;
  return `<div class="cu-sug cu-efectivo">${I.rayo}<span>Este depósito se puede armar de ${o.length} formas con tus ventas en efectivo, por eso no se cuadró solo. ¿Cuál es?</span>
    <span class="cu-efectivo__ops">${o.map((x, k) => `<button type="button" class="btn btn--mini btn--suave" data-efectivo-op="${esc(m.id)}" data-op-k="${k}">${esc(x.suc || 'Sin sucursal')} · ${dias(x)} (${x.ventas} ${x.ventas === 1 ? 'venta' : 'ventas'})</button>`).join('')}</span></div>`;
}
/** El mismo monto que una factura, pero el banco no la nombra: se pregunta en vez de registrar el pago solo. */
const confirmarPago = (m, c) => `<div class="cu-sug">${I.rayo}<span>Mismo monto: ${esc(c.texto)}</span><button type="button" class="btn btn--mini btn--tinta" data-cuadrar-con="${esc(m.id)}" data-que="${esc(`${c.tipo}:${c.id}`)}">Sí, es ${c.tipo === 'pagar' ? 'ese pago' : 'ese cobro'}</button></div>`;
/** Para decirlo cuando cambiar el cuadre deshace un pago o cobro que se había registrado desde ese movimiento. */
const seAnula = mid => db.creadosPor(db.banco().find(x => x.id === mid)).length ? ' · se anuló el pago que se había registrado desde este movimiento' : '';
const unAsiento = m => m.partes?.length === 1 && ['activo', 'asiento', 'recurrente'].includes(m.partes[0].tipo);
const textoDividido = m => unAsiento(m) ? db.textoCuadre(m) : `Dividido en ${plural(m.partes?.length ?? 0, 'parte', 'partes')}`;
function filaHecha(m, saldo) {
  const cerrado = db.mesCerrado(m.fecha);
  const t = db.tipoDe(m), detalle = [t?.nombre, m.referencia && `Ref. ${m.referencia}`, m.regla_id && 'Por una regla'].filter(Boolean).join(' · ');
  const texto = m.cuadra_tipo === 'otro' ? nombreCuenta(m.contra_cuenta, m.monto) : m.cuadra_tipo === 'varios' ? textoDividido(m) : db.textoCuadre(m);
  return `<tr class="cu-hecha"><td class="cu-chk"><input type="checkbox" data-sel="${esc(m.id)}"${seleccion.has(m.id) ? ' checked' : ''} aria-label="Elegir"></td><td class="tenue">${fechaCorta(m.fecha)}</td>
    <td${detalle ? ` title="${esc(detalle)}"` : ''}><b>${esc(m.descripcion || 'Movimiento')}</b>${m.nota ? `<small>${esc(m.nota)}</small>` : ''}</td>
    <td class="num cu-monto"><b class="${m.monto > 0 ? 'verde' : ''}">${m.monto > 0 ? '+' : ''}${dinero(m.monto)}</b></td>${saldo !== undefined ? `<td class="num tenue">${dinero(saldo)}</td>` : ''}
    <td><span class="cu-hecho">${I.check}<span>${esc(texto)}</span>${cerrado ? '<small class="tenue">mes cerrado</small>' : `<button type="button" class="enlace-btn" data-cambiar-mov="${esc(m.id)}">Cambiar</button>`}</span></td>
    <td class="acciones">${cerrado ? '' : `<button type="button" class="icono-btn" data-borrar-mov="${esc(m.id)}" aria-label="Quitar">${I.basura}</button>`}</td></tr>`;
}
/** Un depósito de tarjetas que llegó con menos: se pregunta si el banco ya le quitó la comisión y, si dice que sí, se cuadra. */
function preguntaComision(m) {
  const L = db.posibleComision(m); if (!L) return '';
  return `<div class="cu-sug">${I.rayo}<span>Parece tu depósito de tarjetas: ${plural(L.ventas.length, 'venta', 'ventas')} por ${dinero(L.total)} menos ${dinero(L.comision)} de comisión (${L.pct} %). ¿Tu banco la descuenta antes de depositar?</span><button type="button" class="btn btn--mini btn--tinta" data-con-comision="${esc(m.id)}">Sí, cuadrar así</button></div>`;
}
function cuadrarConComision(mid) {
  db.ponerComisionEnDeposito(true); const r = db.aplicarSugerencia(mid); render();
  aviso(r.error || 'Cuadrado. Desde ahora los depósitos de tarjeta se sugieren menos la comisión (lo cambias en Banco › Reglas).', !!r.error);
}
function filaMovimiento(m, saldo) {
  if (!pendiente(m) && m.id !== cambiando) return filaHecha(m, saldo);
  const c = db.candidatos(m), actual = m.cuadra_tipo === 'otro' ? (m.contra_cuenta ? `cuenta:${m.contra_cuenta}` : 'otro') : m.cuadra_tipo === 'varios' ? 'varios' : m.cuadra_tipo ? `${m.cuadra_tipo}:${m.cuadra_id}` : '';
  const ya = m.cuadra_tipo && !['otro', 'varios'].includes(m.cuadra_tipo) && !c.some(x => `${x.tipo}:${x.id}` === actual) ? `<option value="${esc(actual)}" selected>${esc(db.textoCuadre(m))}</option>` : '';
  const opciones = `<option value="">Sin cuadrar</option>${ya}${m.cuadra_tipo === 'otro' && !m.contra_cuenta ? '<option value="otro" selected>Otro (sin cuenta: clasifícalo)</option>' : ''}${m.cuadra_tipo === 'varios' ? `<option value="varios" selected>${esc(textoDividido(m))}</option>` : ''}
    ${c.length ? `<optgroup label="Cuadra con">${c.map(x => `<option value="${esc(`${x.tipo}:${x.id}`)}"${`${x.tipo}:${x.id}` === actual ? ' selected' : ''}>${esc(x.texto)}${x.dias ? ` (${Math.round(x.dias)} d)` : ''}</option>`).join('')}</optgroup>` : ''}
    ${opcionesClasificar(m, m.contra_cuenta || '')}<optgroup label="Más"><option value="dividir">Dividir en varias partes…</option></optgroup>`;
  const sinCuenta = m.cuadra_tipo === 'otro' && !m.contra_cuenta, cerrado = db.mesCerrado(m.fecha);
  return `<tr class="${!m.cuadra_tipo || sinCuenta ? 'cu-sin' : ''}"><td class="cu-chk"><input type="checkbox" data-sel="${esc(m.id)}"${seleccion.has(m.id) ? ' checked' : ''} aria-label="Elegir"></td><td class="tenue">${fechaCorta(m.fecha)}</td>
    <td><b>${esc(m.descripcion || 'Movimiento')}</b>${(() => { const t = db.tipoDe(m); return t ? `<small class="cu-tipo cu-tipo--${esc(t.categoria)}">${esc(t.nombre)}</small>` : ''; })()}${m.referencia ? `<small>Ref. ${esc(m.referencia)}</small>` : ''}${m.regla_id ? '<small class="cu-auto">Por una regla</small>' : ''}${m.nota ? `<small>${esc(m.nota)}</small>` : ''}</td>
    <td class="num cu-monto"><b class="${m.monto > 0 ? 'verde' : ''}">${m.monto > 0 ? '+' : ''}${dinero(m.monto)}</b></td>${saldo !== undefined ? `<td class="num tenue">${dinero(saldo)}</td>` : ''}
    <td><select class="cu-cuadra" data-cuadrar="${esc(m.id)}" aria-label="Con qué cuadra"${cerrado ? ' disabled title="Ese mes está cerrado"' : ''}>${opciones}</select>
      ${(() => { if (cerrado || (!m.cuadra_tipo && db.opcionesEfectivo(m.id).length)) return '';   // X4: las opciones de abajo ya dicen qué hacer
        const sg = !m.cuadra_tipo && db.sugerencia(m); return sg ? `<div class="cu-sug">${I.rayo}<span>${esc(sg.texto)}</span><span class="cu-ayuda" tabindex="0" role="note" aria-label="${esc(queHaraSug(sg))}" data-ayuda="${esc(queHaraSug(sg))}">?</span><button type="button" class="btn btn--mini btn--tinta" data-aplicar-sug="${esc(m.id)}">Aplicar</button></div>`
        : !m.cuadra_tipo && db.posibleComision(m) ? preguntaComision(m) : !m.cuadra_tipo && !c.length ? accionRapida(m) : !m.cuadra_tipo && c.length === 1 && (c[0].tipo === 'pagar' || c[0].tipo === 'cobrar') ? confirmarPago(m, c[0]) : ''; })()}${opcionesDeEfectivo(m)}${!cerrado && pendiente(m) ? `<button type="button" class="enlace-btn cu-comparar-btn" data-comparar="${esc(m.id)}">Comparar lado a lado</button>` : ''}</td>
    <td class="acciones">${cerrado ? '' : `<button type="button" class="icono-btn" data-borrar-mov="${esc(m.id)}" aria-label="Quitar">${I.basura}</button>`}</td></tr>`;
}
V.banco = () => {
  const L = db.cuentasBancarias(), cta = cuentaActual(); fijar.cuentaSel(cta.cuenta_contable);
  // el periodo: el mes que se mira, su año entero o todo lo que hay
  const anio = mes.slice(0, 4), enPeriodo = f => periodoBanco === 'mes' ? f.startsWith(mes) : periodoBanco === 'anio' ? f.startsWith(anio) : true;
  const todos = db.movimientosDe(cuentaSel).filter(m => enPeriodo(m.fecha));
  const mesesP = periodoBanco === 'mes' ? [mes] : [...new Set(todos.map(m => m.fecha.slice(0, 7)))].sort();
  const extP = periodoBanco === 'mes' ? db.extracto(cuentaSel, mes) : { saldo_inicial: mesesP.length ? db.extracto(cuentaSel, mesesP[0]).saldo_inicial ?? null : null, saldo_final: mesesP.length ? db.extracto(cuentaSel, mesesP.at(-1)).saldo_final ?? null : null };
  const S = saldosDelMes(todos, extP), corrido = saldoCorrido(todos, S.inicial);
  const nombreP = periodoBanco === 'mes' ? mesSolo(mes) : periodoBanco === 'anio' ? anio : 'todo';
  const periodoBar = `<div class="seg cu-periodo-banco" role="group" aria-label="Periodo">${[['mes', nombreMes(mes)], ['anio', `Año ${anio}`], ['todo', 'Todo']].map(([id, t]) => `<button type="button" data-periodo-banco="${id}" aria-pressed="${periodoBanco === id}">${esc(t)}</button>`).join('')}</div>`;
  // en año o todo: un renglón por mes, para ver dónde falta y entrar a ese mes
  const porMes = periodoBanco === 'mes' ? '' : (() => {
    const filas = mesesP.map(m => { const L = todos.filter(x => x.fecha.startsWith(m)), e = db.extracto(cuentaSel, m);
      const ent = L.filter(x => x.monto > 0).reduce((a, x) => a + x.monto, 0), sal = L.filter(x => x.monto < 0).reduce((a, x) => a - x.monto, 0);
      const sin = L.filter(x => !x.cuadra_tipo || (x.cuadra_tipo === 'otro' && !x.contra_cuenta)).length;
      return `<tr><td><button type="button" class="enlace-btn" data-ir-mes="${m}">${esc(nombreMes(m))}</button></td><td class="num">${L.length}</td><td class="num verde">+${dinero(ent)}</td><td class="num">−${dinero(sal)}</td>
        <td class="num">${e.saldo_final !== null && e.saldo_final !== undefined ? dinero(e.saldo_final) : '<span class="tenue">—</span>'}</td><td class="num">${sin ? `<span class="pill pill--aviso">${sin}</span>` : `<span class="pill pill--pagado">${I.check}</span>`}</td></tr>`; }).join('');
    return `<details class="caja cu-caja cu-por-mes" open><summary><b>Mes por mes</b> <span class="tenue">· toca un mes para verlo solo</span></summary>
      <div class="cu-tabla-scroll"><table class="cu-estado"><thead><tr><th>Mes</th><th class="num">Movimientos</th><th class="num">Entró</th><th class="num">Salió</th><th class="num">Saldo final</th><th class="num">Sin cuadrar</th></tr></thead><tbody>${filas}</tbody></table></div></details>`;
  })();
  const sinCuadrar = todos.filter(pendiente).length;
  const cuentasBar = `<div class="cu-cuentas">${L.map(c => `<button type="button" class="cu-cta${c.cuenta_contable === cuentaSel ? ' activo' : ''}" data-cuenta-sel="${c.cuenta_contable}"><b>${esc(c.nombre)}</b><small>${esc([c.banco, c.ultimos4 && `··${c.ultimos4}`].filter(Boolean).join(' ')) || C.cuenta(c.cuenta_contable).codigo}</small></button>`).join('')}
    <button type="button" class="cu-cta cu-cta--mas cu-cta--editar" id="editar-cuenta" title="Cambiar el nombre, el banco o el tipo de ${esc(cta.nombre)}">${I.lapiz}<b>Editar cuenta</b></button>
    <button type="button" class="cu-cta cu-cta--mas" id="nueva-cuenta">${I.mas}<b>Agregar cuenta</b></button></div>`;
  const tabs = [['movimientos', 'Movimientos'], ['conciliacion', 'Conciliación bancaria'], ['reglas', `Reglas${db.reglas().length ? ` (${db.reglas().length})` : ''}`]].map(([id, t]) => `<button type="button" role="tab" data-banco-tab="${id}" aria-selected="${bancoTab === id}">${t}</button>`).join('');
  let cuerpo = '';
  if (bancoTab === 'movimientos') {
    const estado = S.diferencia === null ? (db.mesCerrado(mes) ? '' : `<button type="button" class="enlace-btn" data-saldos title="Con ellos se revisa que no falte ningún movimiento">Escribe los saldos del extracto</button>`)
      : S.diferencia === 0 ? `<span class="pill pill--pagado">${I.check} Extracto completo</span>` : `<span class="pill pill--vencido" title="El saldo final del extracto no coincide con la suma">Faltan movimientos por ${dinero(Math.abs(S.diferencia))}</span>`;
    const K = periodoBanco === 'mes' ? db.conciliacionDe(cuentaSel, mes) : null;
    const pend = todos.filter(pendiente), entran = pend.filter(m => m.monto > 0).reduce((a, m) => a + m.monto, 0), salen = pend.filter(m => m.monto < 0).reduce((a, m) => a - m.monto, 0);
    const banco = S.final ?? S.calculado;
    const dif = !K || K.diferencia === null || !todos.length ? null : Math.abs(K.saldoBanco - K.saldoLibros);
    const saldos = cifras([
      { t: 'Saldo en el banco', v: banco === null ? '—' : dinero(banco), s: S.final !== null ? 'según el extracto' : banco !== null ? 'calculado con los movimientos' : 'faltan los saldos del extracto' },
      { t: 'Por conciliar', v: plural(sinCuadrar, 'movimiento', 'movimientos'), s: sinCuadrar ? `entran ${dinero(entran)} · salen ${dinero(salen)}` : todos.length ? 'todo conciliado' : 'sin movimientos', clase: sinCuadrar ? 'cu-tres__c--ambar' : '' },
      { t: 'Diferencia sin explicar', v: dif === null ? '—' : dinero(K.cuadra ? 0 : Math.abs(K.diferencia)), s: !K ? 'se mira mes por mes' : dif === null ? 'falta el saldo del extracto' : `banco y libros difieren en ${dinero(dif)}${K.cuadra ? ', y lo pendiente lo explica' : ''} · <button type="button" class="enlace-btn" data-banco-tab="conciliacion">ver</button>`, clase: dif !== null && !K.cuadra ? 'cu-tres__c--mal' : '' },
    ]) + `<div class="cu-saldos-linea cu-saldos-linea--suelta"><span>Saldo inicial <b>${S.inicial === null ? '—' : dinero(S.inicial)}</b></span><span>Entró <b class="verde">+${dinero(S.entradas)}</b></span><span>Salió <b>−${dinero(S.salidas)}</b></span>${estado}
      <span class="cu-saldos-linea__acc">${db.mesCerrado(mes) ? '' : `<button type="button" class="btn btn--mini btn--suave" data-saldos>${I.lapiz} Saldos</button>`}</span></div>`;
    const vistas = { pendientes: sinCuadrar, cuadrados: todos.length - sinCuadrar, todos: todos.length };
    const enVista = todos.filter(m => filtroBanco === 'pendientes' ? pendiente(m) : filtroBanco === 'cuadrados' ? !pendiente(m) : true);
    let lista = enVista.filter(m => sentidoBanco === 'entra' ? m.monto > 0 : sentidoBanco === 'sale' ? m.monto < 0 : true);
    if (buscarBanco) { const q = buscarBanco.toLowerCase(); lista = lista.filter(m => `${m.descripcion} ${m.referencia} ${m.monto} ${db.tipoDe(m)?.nombre ?? ''}`.toLowerCase().includes(q)); }
    const T = db.tiposDe(enVista);
    if (tipoBanco && (tipoBanco === '_sin' ? !T.sinTipo : !T.tipos.some(t => t.categoria === tipoBanco))) tipoBanco = '';
    if (tipoBanco) lista = lista.filter(m => tipoBanco === '_sin' ? !db.tipoDe(m) : db.tipoDe(m)?.categoria === tipoBanco);
    const sinOrdenar = db.enModoReal() ? db.patronesSinOrdenar().length : 0, reglasIA = db.reglasDeFiltros().length;
    const chip = (id, t, n) => `<button type="button" class="cu-filtro" data-tipo-banco="${id}" aria-pressed="${tipoBanco === id}">${esc(t)}${n !== undefined ? ` <b>${n}</b>` : ''}</button>`;
    const variosTipos = (enVista.length > 8 && T.tipos.length + (T.sinTipo ? 1 : 0) > 1) || tipoBanco;   // con pocos se ven todos
    const tiposBar = variosTipos || sinOrdenar || reglasIA ? `<div class="cu-tipos" role="group" aria-label="Filtrar por tipo de movimiento">${variosTipos ? `<span class="tenue">Tipo:</span>${chip('', 'Todos')}${T.tipos.map(t => chip(t.categoria, t.nombre, t.n)).join('')}${T.sinTipo ? chip('_sin', 'Sin tipo', T.sinTipo) : ''}` : ''}
      ${ordenando ? animacionOrdenando() : sinOrdenar ? `<button type="button" class="btn btn--mini btn--tinta" id="ordenar-ia" title="La IA básica lee los movimientos que no se reconocen solos y les pone tipo (proveedores, socios, impuestos…). Cuesta centavos.">${I.estrella} Ordenar con IA</button>` : ''}
      ${reglasIA && !ordenando ? `<button type="button" class="btn btn--mini btn--suave" id="reglas-ia" title="Reglas para clasificar solos los que se repiten (comisiones, impuestos, servicios…)">Crear ${plural(reglasIA, 'regla', 'reglas')}</button>` : ''}</div>` : '';
    for (const id of [...seleccion]) if (!todos.some(m => m.id === id)) seleccion.delete(id);
    const vistasBar = `<div class="cu-tipos cu-vistas" role="group" aria-label="Qué movimientos ver">${[['pendientes', 'Por conciliar'], ['cuadrados', 'Conciliados'], ['todos', 'Todos']].map(([id, t]) => `<button type="button" class="cu-filtro" data-filtro-banco="${id}" aria-pressed="${filtroBanco === id}">${t} <b>${vistas[id]}</b></button>`).join('')}</div>`;
    const masiva = seleccion.size ? `<div class="cu-masiva"><b>${plural(seleccion.size, 'movimiento elegido', 'movimientos elegidos')}</b><select id="clasificar-varios" aria-label="Clasificar los elegidos"><option value="">Clasificar como…</option>${opcionesClasificar({ monto: (todos.find(m => seleccion.has(m.id) && pendiente(m)) ?? todos.find(m => seleccion.has(m.id)))?.monto ?? -1 })}</select><button type="button" class="btn btn--mini btn--suave" id="descuadrar-varios">Dejar sin cuadrar</button><button type="button" class="btn btn--mini btn--suave" id="soltar-seleccion">Cancelar</button></div>` : '';
    const propuesta = reglaPropuesta ? `<div class="cu-propuesta">${I.rayo}<span>¿Siempre que un movimiento diga <b>«${esc(reglaPropuesta.contiene)}»</b>, clasificarlo como <b>${esc(reglaPropuesta.nombre)}</b>?</span><button type="button" class="btn btn--mini btn--tinta" id="crear-regla-prop">Crear regla</button><button type="button" class="btn btn--mini btn--suave" id="no-regla">No</button></div>` : '';
    // en un mes se cuentan; en año o todo (miles de movimientos) se calculan al abrir la ventana
    const conSug = periodoBanco === 'mes' ? todos.filter(m => !m.cuadra_tipo && db.sugerencia(m)).length : todos.some(m => !m.cuadra_tipo) ? -1 : 0;
    // en «Por conciliar», lo que ya tiene sugerencia va aparte de lo que hay que decidir a mano
    const listo = m => !m.cuadra_tipo && !db.opcionesEfectivo(m.id).length && !!db.sugerencia(m);
    const ordenados = [...lista].sort((a, z) => z.fecha.localeCompare(a.fecha) || String(z.id).localeCompare(String(a.id)));
    const separar = filtroBanco === 'pendientes' && (periodoBanco === 'mes' || lista.length <= 300);
    const listos = separar ? ordenados.filter(listo) : [], deciden = separar ? ordenados.filter(m => !listos.includes(m)) : ordenados;
    const abiertos = verSugeridos || !!(buscarBanco || tipoBanco || sentidoBanco);
    const conSaldo = filtroBanco === 'todos' && corrido.size > 0, columnas = conSaldo ? 7 : 6;
    const fila = m => filaMovimiento(m, conSaldo ? corrido.get(m.id) : undefined);
    const botonSug = conSug ? `<button type="button" class="btn btn--mini btn--tinta" id="aplicar-sugerencias" title="Abre una ventana para ver qué hará cada sugerencia antes de aplicarla">${I.rayo} Revisar ${conSug > 0 ? plural(conSug, 'sugerencia', 'sugerencias') : 'sugerencias'}</button>` : '';
    const grupo = (titulo, extra = '') => `<tr class="cu-grupo"><td colspan="${columnas}"><div><b>${titulo}</b>${extra}</div></td></tr>`;
    const visibles = [...(abiertos ? listos : []), ...deciden.slice(0, limiteBanco)];
    const vacio = !todos.length ? `No hay movimientos de ${esc(cta.nombre)} ${periodoBanco === 'mes' ? `en ${esc(mesSolo(mes))}` : 'en este periodo'}. ${(periodoBanco === 'mes' && irAlMesConDatos(db.movimientosDe(cuentaSel), 'movimiento', 'movimientos')) || 'Sube el extracto.'}`
      : filtroBanco === 'pendientes' && !sinCuadrar ? `${I.check} Todo cuadra: no queda nada por conciliar. <button type="button" class="btn btn--mini btn--suave" data-filtro-banco="cuadrados">Ver lo conciliado</button>` : 'Nada con ese filtro.';
    const cuerpoTabla = !lista.length ? `<tr><td colspan="${columnas}" class="vacio">${vacio}</td></tr>`
      : (listos.length ? grupo(`Listos para aceptar · ${listos.length}`, `<span class="tenue">ya tienen sugerencia</span><span class="cu-grupo__acc"><button type="button" class="enlace-btn" data-ver-sugeridos aria-expanded="${abiertos}">${abiertos ? 'Ocultar' : 'Ver uno por uno'}</button>${botonSug}</span>`) + (abiertos ? listos.map(fila).join('') : '') : '')
        + (listos.length && deciden.length ? grupo(`Te toca decidir · ${deciden.length}`) : '') + deciden.slice(0, limiteBanco).map(fila).join('');
    cuerpo = saldos + porMes + (db.mesCerrado(mes) || (todos.length && !leyendo) ? '' : zona('banco')) + `
      <div class="cu-acc cu-acc--banco">${vistasBar}<select id="sentido-banco" aria-label="Entradas o salidas">${[['', 'Entradas y salidas'], ['entra', 'Solo entradas'], ['sale', 'Solo salidas']].map(([v, t]) => `<option value="${v}"${sentidoBanco === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <input type="search" id="buscar-banco" placeholder="Buscar en el extracto" value="${esc(buscarBanco)}" aria-label="Buscar movimiento">
        <span class="cu-acc--banco__der"><button type="button" class="btn btn--mini btn--suave" id="cuadrar-solos"${sinCuadrar ? '' : ' disabled'}>${I.check} Cuadrar solos</button>${db.hayPlataformas() ? `<button type="button" class="btn btn--mini btn--suave" id="liquidaciones" title="Sube los estados de cuenta que te manda tu plataforma de delivery o de vales (el zip de su portal o los PDF): cada depósito se cuadra con sus ventas y la comisión exacta">${I.subir} Liquidaciones de plataformas</button>` : ''}${listos.length ? '' : botonSug}</span></div>
      ${tiposBar}${propuesta}${masiva}
      <div class="caja caja--tabla"><table class="tabla cu-tabla cu-banco"><thead><tr><th class="cu-chk"><input type="checkbox" id="sel-todos" aria-label="Elegir todos"${visibles.length && visibles.every(m => seleccion.has(m.id)) ? ' checked' : ''}></th><th>Fecha</th><th>Movimiento</th><th class="num">Monto</th>${conSaldo ? '<th class="num">Saldo</th>' : ''}<th>Cuadra con</th><th></th></tr></thead>
        <tbody>${cuerpoTabla}</tbody></table></div>
      ${deciden.length > limiteBanco ? `<div class="cu-mas-banco"><span class="tenue">Viendo ${limiteBanco} de ${deciden.length}, los más recientes primero.</span><button type="button" class="btn btn--suave" id="mas-banco">Ver ${Math.min(100, deciden.length - limiteBanco)} más</button>${deciden.length - limiteBanco > 100 ? `<button type="button" class="btn btn--suave" id="todo-banco">Ver todos (${deciden.length})</button>` : ''}</div>` : ''}`;
  } else if (bancoTab === 'conciliacion' && periodoBanco !== 'mes') {
    const filas = mesesP.map(m => { const K = db.conciliacionDe(cuentaSel, m);
      const estado = K.diferencia === null ? '<span class="tenue">Falta el saldo del extracto</span>' : K.cuadra ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : `<span class="pill pill--vencido">Diferencia ${dinero(Math.abs(K.diferencia))}</span>`;
      const pend = K.entSin.length + K.salSin.length;
      return `<tr><td><button type="button" class="enlace-btn" data-ir-mes="${m}" data-ir-conc="1">${esc(nombreMes(m))}</button></td><td class="num">${K.saldoBanco === null ? '—' : dinero(K.saldoBanco)}</td><td class="num">${dinero(K.saldoLibros)}</td><td class="num">${pend ? `${pend} · ${dinero(K.entSin.concat(K.salSin).reduce((a, x) => a + x.monto, 0))}` : '—'}</td><td>${estado}</td></tr>`; }).join('');
    cuerpo = impreso(`Conciliación bancaria · ${cta.nombre} · ${nombreP}`) + `<section class="caja cu-caja"><h3>Conciliación mes por mes · ${esc(nombreP === 'todo' ? 'todo' : `año ${nombreP}`)}</h3>
      <p class="tenue">Cada mes, el saldo del banco contra el de tus libros. Toca un mes para ver su conciliación completa.</p>
      <div class="cu-tabla-scroll"><table class="cu-estado"><thead><tr><th>Mes</th><th class="num">Saldo del banco</th><th class="num">Saldo en libros</th><th class="num">Sin registrar</th><th>Estado</th></tr></thead><tbody>${filas || '<tr><td colspan="5" class="tenue">No hay movimientos en este periodo.</td></tr>'}</tbody></table></div></section>` + porFormaDePago(mesesP);
  } else if (bancoTab === 'conciliacion' && !db.movimientosDe(cuentaSel).some(m => m.fecha.startsWith(mes))) {
    // sin movimientos del mes no hay nada que conciliar: pedir el extracto en vez de mostrar números que confunden
    cuerpo = `<div class="caja cu-cerrado">${I.info}<span><b>Todavía no subiste los movimientos de ${esc(nombreMes(mes))}</b> de ${esc(cta.nombre)}. Sube el extracto del banco y la conciliación se arma sola. ${irAlMesConDatos(db.movimientosDe(cuentaSel), 'movimiento', 'movimientos')} <button type="button" class="btn btn--mini btn--tinta" data-banco-tab="movimientos">Subir el extracto</button></span></div>`;
  } else if (bancoTab === 'conciliacion') {
    const K = db.conciliacionDe(cuentaSel, mes), ini = `${mes}-01`;
    const sum = l => l.reduce((s, x) => s + x.monto, 0);
    // cada lista, agrupada (por tipo de movimiento del banco, o por sucursal en lo que está en tránsito) con su total;
    // cada grupo se abre para ver el detalle. Lo de meses anteriores va aparte, también agrupado.
    const porId = new Map(db.banco().map(m => [m.id, m]));
    const grupoDe = x => {
      const m = x.id && porId.get(x.id);
      if (m) { const t = db.tipoDe(m); if (t) return t.nombre; const d = String(m.descripcion).toUpperCase();
        return /TRANSFERENCIA A|BANCA EN L.NEA/.test(d) ? (m.monto < 0 ? 'Transferencias enviadas' : 'Transferencias recibidas') : /^DEPOSITO\b/.test(d) ? 'Depósitos' : m.monto < 0 ? 'Otras salidas' : 'Otras entradas'; }
      return String(x.texto).split(' (')[0];   // «Venta · Costa del Este»
    };
    const agrupar = l => { const g = new Map(); for (const x of l) { const k = grupoDe(x); (g.get(k) ?? g.set(k, []).get(k)).push(x); } return [...g].map(([nombre, xs]) => ({ nombre, xs, total: sum(xs) })).sort((a, b) => Math.abs(b.total) - Math.abs(a.total)); };
    const filasLista = l => l.map(x => `<li><span>${fechaCorta(x.fecha)} · ${esc(textoBanco(x.texto))}</span><b>${dinero(x.monto)}</b></li>`).join('');
    const grupos = (l, max = 40) => agrupar(l).map(g => `<details class="cu-conc__grupo"><summary><span>${esc(g.nombre)} <span class="tenue">· ${g.xs.length}</span></span><b>${dinero(g.total)}</b></summary><ul class="cu-conc__lista">${filasLista(g.xs.slice(0, max))}</ul>${g.xs.length > max ? `<p class="nota">Y ${g.xs.length - max} más: míralos en Movimientos.</p>` : ''}</details>`).join('');
    const lista = (l, vacio) => {
      const del = l.filter(x => x.fecha >= ini), antes = l.filter(x => x.fecha < ini);
      if (!l.length) return `<p class="tenue cu-conc__vacio">${vacio}</p>`;
      return (del.length ? grupos(del) : `<p class="tenue cu-conc__vacio">Ninguna de ${esc(mesSolo(mes))}.</p>`)
        + (antes.length ? `<details class="cu-conc__antes"><summary><span>De meses anteriores: ${plural(antes.length, 'partida', 'partidas')}</span><b>${dinero(sum(antes))}</b></summary>${grupos(antes, 30)}</details>` : '');
    };
    const cuantas = (l) => { const d = l.filter(x => x.fecha >= ini).length; return d === l.length ? plural(l.length, 'partida', 'partidas') : `${l.length} (${d} de ${mesSolo(mes)})`; };
    // ¿la diferencia es justo el saldo con que empezó la cuenta? Entonces faltan los saldos iniciales
    const primerMes = db.movimientosDe(cuentaSel).map(x => x.fecha.slice(0, 7)).sort()[0];
    const saldoInicio = primerMes ? db.extracto(cuentaSel, primerMes).saldo_inicial : null;
    const faltaApertura = !db.apertura() && saldoInicio && K.diferencia !== null && Math.abs(Math.abs(K.diferencia) - Math.abs(saldoInicio)) < 0.01;
    const filaExp = (txt, l, signo = 1) => l.length ? `<tr><td>${txt} <span class="tenue">· ${cuantas(l)}</span></td><td class="num">${dinero(signo * sum(l))}</td></tr>` : '';
    cuerpo = impreso(`Conciliación bancaria · ${cta.nombre} · ${nombreMes(mes)}`) + (K.saldoBanco === null ? `<div class="caja cu-cerrado">${I.info}<span>Para conciliar, escribe el saldo del extracto del banco. <button type="button" class="btn btn--mini btn--tinta" data-saldos>Escribir saldos</button></span></div>` : '')
      + (faltaApertura ? `<div class="caja cu-cerrado cu-conc-aviso">${I.info}<span><b>La diferencia es justo el saldo con que empezó la cuenta</b> (${dinero(saldoInicio)} al empezar ${esc(nombreMes(primerMes))}). Falta cargar los saldos iniciales: con eso la conciliación cuadra. <button type="button" class="btn btn--mini btn--tinta" data-apertura-banco="${esc(primerMes)}" data-apertura-monto="${saldoInicio}">Cargar saldo inicial</button></span></div>` : '') + `
      <section class="caja cu-caja cu-conc-resumen"><h3>Conciliación de ${esc(nombreMes(mes))}</h3>
        <div class="cu-conc-tres">
          <div><small>El banco dice</small><b>${K.saldoBanco === null ? '—' : dinero(K.saldoBanco)}</b><span>saldo del extracto al ${fechaCorta(K.fin)}</span></div>
          <div><small>Tus libros dicen</small><b>${dinero(K.saldoLibros)}</b><span>cuenta ${esc(cuentaSel)} al ${fechaCorta(K.fin)}</span></div>
          <div class="${K.diferencia === null ? '' : K.cuadra ? 'cu-conc-ok' : 'cu-conc-mal'}"><small>${K.cuadra ? 'Cuadra' : 'Queda sin explicar'}</small><b>${K.diferencia === null ? '—' : K.cuadra ? I.check : dinero(Math.abs(K.diferencia))}</b><span>${K.diferencia === null ? 'falta el saldo del extracto' : K.cuadra ? 'todo lo que falta está explicado abajo' : 'después de lo de abajo'}</span></div>
        </div>
        ${K.saldoBanco === null ? '' : `<p class="tenue cu-conc-por">Entre el banco y tus libros hay ${dinero(Math.abs(K.saldoBanco - K.saldoLibros))} de diferencia. De dónde sale:</p>
        <table class="cu-estado cu-conc-tabla"><tbody>
          ${filaExp('Ventas y cobros anotados que el banco todavía no muestra', K.depTransito, -1)}
          ${filaExp('Pagos anotados que el banco todavía no muestra', K.pagTransito, -1)}
          ${filaExp('Entradas del banco que falta registrar', K.entSin)}
          ${filaExp('Salidas del banco que falta registrar (comisiones, cargos…)', K.salSin)}
          <tr class="cu-dl__total"><td>${K.cuadra ? 'Con eso, banco y libros dan lo mismo' : 'Queda sin explicar'}</td><td class="num">${K.cuadra ? dinero(0) : dinero(K.diferencia)}</td></tr>
        </tbody></table>`}</section>
      <div class="cu-fila"><section class="caja cu-caja cu-conc"><h3>Anotado, pero el banco todavía no lo muestra</h3>
        <span class="cu-mini-t">Ventas y cobros (depósitos en tránsito)</span>${lista(K.depTransito, 'Ninguno.')}
        <span class="cu-mini-t">Pagos (cheques o transferencias en tránsito)</span>${lista(K.pagTransito, 'Ninguno.')}</section>
      <section class="caja cu-caja cu-conc"><h3>En el banco, pero falta registrarlo</h3>
        <span class="cu-mini-t">Entradas</span>${lista(K.entSin, 'Ninguna.')}
        <span class="cu-mini-t">Salidas (comisiones, cargos…)</span>${lista(K.salSin, 'Ninguna.')}</section></div>
      <section class="caja cu-caja cu-conc-final">${K.diferencia === null ? '<p class="tenue">Falta el saldo del extracto.</p>' : K.cuadra ? `<p class="cu-al-dia">${I.check}<span><b>La conciliación cuadra.</b>${K.entSin.length + K.salSin.length ? ` Registra ${K.entSin.length + K.salSin.length === 1 ? 'la partida' : `las ${K.entSin.length + K.salSin.length} partidas`} del banco que faltan para que los libros queden al día.` : ''}</span></p>`
        : `<p><span class="pill pill--vencido">Quedan ${dinero(Math.abs(K.diferencia))} sin explicar</span> ${faltaApertura ? 'Son los saldos iniciales (ver arriba).' : 'Revisa: un movimiento que falta en el extracto, un saldo mal escrito o algo registrado dos veces.'}</p>`}
        ${K.salSin.length + K.entSin.length ? `<button type="button" class="btn btn--suave" data-banco-tab="movimientos" data-filtro-ir="pendientes">Ver lo que falta registrar</button>` : ''} ${botonImprimir}</section>` + porFormaDePago([mes]);
  } else {
    const R = db.reglas();
    cuerpo = `<section class="caja cu-caja"><h3>Reglas del banco</h3><p class="tenue">Cuando un movimiento dice ciertas palabras, Enlaza Cuentas lo clasifica solo al importar el extracto (después de cuadrar lo que tiene factura).</p>
      ${R.length ? `<table class="cu-estado cu-reglas"><thead><tr><th>Si el movimiento dice</th><th>Cuando</th><th>Se clasifica como</th><th></th></tr></thead><tbody>${R.map(r => `<tr><td><b>«${esc(r.contiene)}»</b></td><td class="tenue">${r.sentido === 'entra' ? 'Entra dinero' : r.sentido === 'sale' ? 'Sale dinero' : 'Siempre'}</td><td>${esc(r.nombre || nombreCuenta(r.contra_cuenta))} <span class="mono tenue">${esc(r.contra_cuenta)}</span></td><td class="acciones"><button type="button" class="icono-btn" data-quitar-regla="${esc(r.id)}" aria-label="Quitar regla">${I.basura}</button></td></tr>`).join('')}</tbody></table>` : '<p class="tenue">Todavía no hay reglas.</p>'}
      <form id="form-regla" class="cu-form-regla">${campo('Si el movimiento dice', '<input name="contiene" required minlength="2" maxlength="80" placeholder="Ej.: CARGO POR MANEJO">')}
        ${campo('Cuando', '<select name="sentido"><option value="sale">Sale dinero</option><option value="entra">Entra dinero</option><option value="ambos">Siempre</option></select>')}
        ${campo('Clasificar como', `<select name="contra_cuenta">${CLASES.map(c => `<option value="${c.contra}">${esc(c.nombre)}</option>`).join('')}${db.catalogo().filter(([c]) => !CLASES.some(k => k.contra === c)).map(([c, n]) => `<option value="${c}">${c} · ${esc(n)}</option>`).join('')}</select>`)}
        <button class="btn btn--tinta">${I.mas} Agregar regla</button></form>
      ${R.length ? `<button type="button" class="btn btn--suave" id="aplicar-reglas">${I.rayo} Aplicar a lo que está sin cuadrar</button>` : ''}</section>
      <section class="caja cu-caja"><h3>Cómo deposita tu banco las tarjetas</h3>
        <p class="tenue">Banco General deposita la venta completa de cada lote (de una sucursal, a los 2 días hábiles; la Clave al día siguiente) y cobra la comisión aparte, en otro movimiento. Así Enlaza Cuentas cuadra al centavo y nunca pone una comisión que no existe; lo que no cuadra exacto queda sin cuadrar para que lo revise tu contador.</p>
        <label class="cu-check"><input type="checkbox" id="comision-en-deposito"${db.comisionEnDeposito() ? ' checked' : ''}> Mi banco deposita las tarjetas ya sin la comisión</label>
        ${db.comisionEnDeposito() ? `<form id="form-comision" class="cu-comision">${campo('Comisión máxima (%)', `<input name="comision" type="number" step="0.1" min="0" max="20" value="${db.comisionMaxima()}">`)}<button class="btn btn--suave">Guardar</button></form>` : ''}</section>`;
  }
  const subir = bancoTab === 'movimientos' && !leyendo && !db.mesCerrado(mes) && todos.length ? zona('banco', true) : '';
  return cabecera('Banco y conciliación', 'El extracto contra lo que tienes anotado.', bancoTab === 'conciliacion' ? botonImprimir : subir)
    + cerrado() + cuentasBar + `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${tabs}</div>${bancoTab !== 'reglas' ? periodoBar : ''}</div>` + cuerpo;
};
/** Por qué se propone un registro para un movimiento: solo lo que de verdad coincide. */
function porQue(m, c) {
  const L = ['mismo monto'];
  if (c.dias === 0) L.push(c.desde && c.fecha !== m.fecha ? 'dentro del plazo de esa factura' : 'el mismo día');
  else L.push(`${Math.round(c.dias)} ${Math.round(c.dias) === 1 ? 'día' : 'días'} de diferencia`);
  const limpio = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const nombre = c.nombre || String(c.texto).split(' · ')[1] || '';
  const palabra = limpio(nombre).split(/[^A-Z0-9]+/).find(p => p.length >= 4 && limpio(m.descripcion).includes(p));
  if (palabra) L.push(`el banco menciona «${palabra}»`);
  return L.join(' · ');
}
/** El movimiento del banco a la izquierda y lo que hay en tus cuentas a la derecha: se elige y se confirma. Nada se cuadra solo aquí. */
function dialogoComparar(mid) {
  const m = db.banco().find(x => x.id === mid); if (!m) return;
  if (db.mesCerrado(m.fecha)) return aviso('Ese mes está cerrado: reábrelo para conciliar.', true);
  const c = db.candidatos(m), sg = !m.cuadra_tipo && db.sugerencia(m), t = db.tipoDe(m), sale = m.monto < 0;
  const lado = `<div class="cu-cotejo__banco"><small>En el banco · ${esc(cuentaActual().nombre)}</small><b class="cu-cotejo__monto${sale ? '' : ' verde'}">${sale ? '−' : '+'}${dinero(Math.abs(m.monto))}</b>
    <dl><div><dt>Fecha</dt><dd>${fechaCorta(m.fecha)}</dd></div><div><dt>Detalle</dt><dd>${esc(m.descripcion || 'Movimiento')}</dd></div>${m.referencia ? `<div><dt>Referencia</dt><dd>${esc(m.referencia)}</dd></div>` : ''}${t ? `<div><dt>Tipo</dt><dd>${esc(t.nombre)}</dd></div>` : ''}</dl></div>`;
  const sugerida = sg ? `<div class="cu-cotejo__sug">${I.rayo}<span><b>${esc(sg.texto)}</b><small>${esc(queHaraSug(sg))}</small></span><button type="button" class="btn btn--mini btn--tinta" data-comp="sugerencia">Aplicar</button></div>` : '';
  const opciones = c.map((x, i) => `<label class="cu-cotejo__op"><input type="radio" name="que" value="${esc(`${x.tipo}:${x.id}`)}"${c.length === 1 && x.dias <= 15 ? ' checked' : ''}><span><b>${esc(x.texto)}</b><small>${fechaCorta(x.fecha)} · ${dinero(Math.abs(m.monto))} · ${esc(porQue(m, x))}</small>${x.dias > 15 ? '<small class="ambar">Las fechas están lejos: revísalo bien.</small>' : ''}${x.tipo === 'pagar' || x.tipo === 'cobrar' ? `<small>Al conciliar se registra el ${x.tipo === 'pagar' ? 'pago' : 'cobro'} de esa factura.</small>` : ''}</span></label>`).join('');
  const conComision = sg ? '' : preguntaComision(m).replace('data-con-comision', 'data-comp="comision" data-mov');
  const sinNada = !c.length && !sg && !conComision ? '<p class="cu-cotejo__nada">No hay ninguna venta, gasto ni pago anotado por este monto. Elige qué hacer:</p>' : '';
  const otras = `<div class="cu-cotejo__otras"><button type="button" class="btn btn--mini btn--suave" data-comp="registrar">${I.mas} Registrar como ${sale ? 'gasto' : 'venta'}</button><button type="button" class="btn btn--mini btn--suave" data-comp="dividir">Dividir en varias partes</button><button type="button" class="btn btn--mini btn--suave" data-comp="clasificar">Clasificarlo en una cuenta</button></div>`;
  const d = dialogo('Conciliar movimiento', `<div class="cu-cotejo">${lado}<div class="cu-cotejo__libros"><small>En tus cuentas</small>${sugerida}${conComision}${opciones}${sinNada}${otras}</div></div>`, x => {
    if (!x.que) return 'Elige con cuál se concilia.';
    const [tipo, id] = x.que.split(':'); db.cuadrar(mid, tipo, id); render(); aviso(tipo === 'pagar' ? 'Pago registrado y conciliado' : tipo === 'cobrar' ? 'Cobro registrado y conciliado' : 'Conciliado');
  }, 'Conciliar con el elegido');
  d.classList.add('cu-comparar');
  if (!c.length) { $('footer button[value="ok"]', d).remove(); $('footer [data-cerrar]', d).textContent = 'Cerrar'; }
  d.addEventListener('click', e => {
    const q = e.target.closest('[data-comp]')?.dataset.comp; if (!q) return;
    d.close();
    if (q === 'sugerencia') { const r = db.aplicarSugerencia(mid); render(); return aviso(r.error || HECHO_SUG[r.grupo] || 'Listo: conciliado', !!r.error); }
    if (q === 'comision') return cuadrarConComision(mid);
    if (q === 'dividir') return dialogoDividir(mid);
    if (q === 'registrar') { if (sale) return dialogoGastoMov(mid); const x = db.ventaDesdeMovimiento(mid); render(); return x ? aviso('Registrado como venta. Puedes editarla en Ventas.') : aviso('Ese mes está cerrado: reábrelo para registrar la venta.', true); }
    $(`[data-cuadrar="${CSS.escape(mid)}"]`)?.focus();
  });
}
function dialogoSaldos() {
  const e = db.extracto(cuentaSel, mes);
  dialogo(`Saldos del extracto · ${nombreMes(mes)}`, `<p class="tenue">Cópialos del estado de cuenta de ${esc(cuentaActual().nombre)}. Con ellos, Enlaza Cuentas revisa que no falte ningún movimiento y hace la conciliación.</p>
    ${campo('Saldo inicial', `<input name="saldo_inicial" type="number" step="0.01" value="${e.saldo_inicial ?? ''}">`)}${campo('Saldo final', `<input name="saldo_final" type="number" step="0.01" value="${e.saldo_final ?? ''}">`)}`, d => { const r = db.guardarExtracto(cuentaSel, mes, d); if (r.error) return r.error; render(); aviso('Saldos guardados'); }, 'Guardar');
}
function dialogoCuenta(c = null) {
  dialogo(c ? `Editar ${c.nombre}` : 'Agregar cuenta bancaria', `${campo('Nombre', `<input name="nombre" required maxlength="80" value="${esc(c?.nombre ?? '')}" placeholder="Ej.: Ahorros BAC">`)}${campo('Banco', `<input name="banco" maxlength="80" value="${esc(c?.banco ?? '')}" placeholder="Ej.: Banco General">`)}
    <div class="cu-dos">${campo('Últimos 4 números', `<input name="ultimos4" inputmode="numeric" maxlength="4" value="${esc(c?.ultimos4 ?? '')}">`)}${campo('Tipo', `<select name="tipo">${[['corriente', 'Corriente'], ['ahorros', 'Ahorros'], ['yappy', 'Yappy'], ['otra', 'Otra']].map(([v, t]) => `<option value="${v}"${v === (c?.tipo ?? 'corriente') ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}</div>
    <p class="nota">Cada cuenta lleva su propia cuenta contable (${c ? esc(c.cuenta_contable) : 'la siguiente libre: 1102-02, 1102-03…'}). No pongas el número completo de la cuenta.</p>`, d => {
    const r = db.guardarCuenta(d, c?.id ?? null); if (r.error) return r.error; fijar.cuentaSel(r.cuenta.cuenta_contable); render(); aviso(c ? 'Cuenta guardada' : `Cuenta agregada: ${r.cuenta.nombre}`);
  }, c ? 'Guardar' : 'Agregar');
}
function dialogoDividir(mid) {
  const m = db.banco().find(x => x.id === mid); if (!m) return;
  const sale = m.monto < 0, total = Math.abs(m.monto);
  const usados = new Set(db.banco().filter(x => x.id !== mid).flatMap(x => [...(x.cuadra_id ? [x.cuadra_id] : []), ...(x.partes ?? []).map(p => p.id).filter(Boolean)]));
  const items = sale
    ? [...db.porPagar().map(x => [`pagar:${x.gasto.id}`, `Pagar a ${x.gasto.proveedor} · factura del ${fechaCorta(x.gasto.fecha)}`, x.saldo]),
       ...db.gastos().filter(g => g.forma !== 'credito' && g.forma !== 'efectivo' && !usados.has(g.id)).slice(-40).map(g => [`gasto:${g.id}`, `Gasto · ${g.proveedor || g.concepto} · ${fechaCorta(g.fecha)}`, g.monto])]
    : [...db.porCobrar().map(x => [`cobrar:${x.venta.id}`, `Cobro a ${x.venta.cliente} · venta del ${fechaCorta(x.venta.fecha)}`, x.saldo]),
       ...db.ventas().filter(v => v.forma !== 'efectivo' && v.forma !== 'credito' && !usados.has(v.id)).slice(-40).map(v => [`venta:${v.id}`, `Venta · ${v.sucursal || v.cliente || v.concepto} · ${fechaCorta(v.fecha)}`, v.monto])];
  const opciones = `<option value="">Qué es…</option>${items.length ? `<optgroup label="${sale ? 'Facturas y gastos' : 'Ventas'}">${items.map(([v, t, mto]) => `<option value="${esc(v)}" data-monto="${mto}">${esc(t)} · ${dinero(mto)}</option>`).join('')}</optgroup>` : ''}${opcionesClasificar(m, '', { dividiendo: true })}`;
  const linea = () => `<div class="cu-linea cu-linea--div"><select name="que" aria-label="Qué es">${opciones}</select><input name="monto" type="number" step="0.01" min="0" placeholder="Monto" aria-label="Monto"><button type="button" class="icono-btn" data-quitar-linea aria-label="Quitar">${I.cerrar}</button></div>`;
  const d = dialogo('Dividir el movimiento', `<p class="tenue"><b>${esc(m.descripcion)}</b> · ${fechaCorta(m.fecha)} · ${dinero(total)}. Reparte el monto: cada parte es una factura, un pago o una cuenta.</p>
    <div class="cu-lineas-ed" id="partes">${linea()}${linea()}</div><button type="button" class="btn btn--mini btn--suave" id="mas-parte">${I.mas} Otra parte</button><p class="cu-sumas" id="suma-partes"></p>`, () => {
    const partes = $$('.cu-linea--div', d).map(f => { const [tipo, id] = String($('[name=que]', f).value).split(':'); return tipo === 'cuenta' ? { tipo, contra: id, monto: +$('[name=monto]', f).value } : { tipo, id, monto: +$('[name=monto]', f).value }; }).filter(p => p.tipo && p.monto > 0);
    const nota = seAnula(mid), r = db.dividir(mid, partes); if (r.error) return r.error; render(); aviso(`Movimiento dividido${nota}`);
  }, 'Dividir');
  d.classList.add('dialogo--medio');
  const suma = () => { const t = $$('.cu-linea--div [name=monto]', d).reduce((s, i) => s + (+i.value || 0), 0); const falta = Math.round((total - t) * 100) / 100; $('#suma-partes', d).innerHTML = `Partes: <b>${dinero(t)}</b> de ${dinero(total)} ${falta === 0 ? '<span class="pill pill--pagado">Cuadra</span>' : `· ${falta > 0 ? 'faltan' : 'sobran'} <b>${dinero(Math.abs(falta))}</b>`}`; };
  d.addEventListener('input', suma); suma();
  d.addEventListener('change', e => { const sel = e.target.closest('[name=que]'); if (!sel) return; const mto = sel.selectedOptions[0]?.dataset.monto, inp = $('[name=monto]', sel.parentElement); if (mto && !inp.value) { inp.value = mto; suma(); } });
  $('#mas-parte', d).addEventListener('click', () => $('#partes', d).insertAdjacentHTML('beforeend', linea()));
  d.addEventListener('click', e => { const b = e.target.closest('[data-quitar-linea]'); if (b && $$('.cu-linea--div', d).length > 2) { b.closest('.cu-linea').remove(); suma(); } });
}
/** El gasto de un movimiento del banco: se muestra lleno con lo que se sabe y no se guarda hasta confirmarlo. */
function dialogoGastoMov(mid) {
  const p = db.propuestaGasto(mid); if (!p) return;
  if (db.mesCerrado(p.fecha)) return aviso('Ese mes está cerrado: reábrelo para registrar el gasto.', true);
  const repetido = avisoRepetido();
  const d = dialogo('Registrar como gasto', `<p class="tenue">Salieron <b>${dinero(p.monto)}</b> del banco el ${fechaCorta(p.fecha)}. Completa lo que diga la factura: con el RUC y el ITBMS cuenta para tu crédito fiscal.</p>${camposGasto(p)}`, x => {
    const er = validar(x); if (er) return er;
    if (Math.round(+x.monto * 100) !== Math.round(p.monto * 100)) return `El total tiene que ser lo que salió del banco (${dinero(p.monto)}). Si este pago es de varias cosas, usa «Dividir en varias partes».`;
    const rep = repetido(x); if (rep) return rep;
    const g = db.gastoDesdeMovimiento(mid, x); if (!g) return 'No se pudo: ¿el mes de la fecha está cerrado?';
    render(); aviso(`Registrado como gasto (${g.categoria}) y cuadrado con el banco.`);
  }, 'Registrar gasto');
  const categoria = $('[name=categoria]', d);
  categoria.required = true;
  if (!p.categoria) { categoria.insertAdjacentHTML('afterbegin', '<option value="">Elige la categoría…</option>'); categoria.value = ''; }
  $$('[name=forma] option[value=credito], [name=forma] option[value=efectivo]', d).forEach(o => o.remove());   // ya salió del banco
}
/** Clasificar un movimiento y, si no hay regla para él, proponer una. */
function dialogoCobroCliente(mid) {
  const m = db.banco().find(x => x.id === mid); if (!m) return;
  const L = [...db.porCobrar()].sort((a, b) => Math.abs(a.saldo - m.monto) - Math.abs(b.saldo - m.monto));   // la del mismo monto, primero
  return dialogo('¿Qué factura te pagó?', `<p class="tenue">Entraron <b>${dinero(m.monto)}</b> el ${fechaCorta(m.fecha)}. Elige la factura para que deje de salir como pendiente.</p>
    ${campo('Factura por cobrar', `<select name="venta">${L.map(x => `<option value="${esc(x.venta.id)}">${esc(x.venta.cliente || 'Cliente')} · ${fechaCorta(x.venta.fecha)} · debe ${dinero(x.saldo)}</option>`).join('')}</select>`)}`, d => {
    const x = L.find(y => y.venta.id === d.venta);
    if (m.monto > x.saldo + 0.004) return `Entró más de lo que debe esa factura (${dinero(x.saldo)}). Usa «Dividir en varias partes».`;
    if (m.fecha < x.venta.fecha) return 'El depósito es anterior a esa factura.';
    const nota = seAnula(mid); db.cuadrar(mid, 'cobrar', d.venta); render(); aviso(`Cobro registrado${nota}`);
  }, 'Registrar el cobro');
}
function clasificarMov(mid, contra) {
  const m = db.banco().find(x => x.id === mid);
  if (m && contra === '1103' && m.monto > 0 && db.porCobrar().length) { render(); return dialogoCobroCliente(mid); }
  const nota = m ? seAnula(mid) : '';
  if (!m || !db.clasificar(mid, contra)) return aviso('No se pudo (¿el mes está cerrado?).', true);
  const palabras = palabrasClave(m.descripcion);
  reglaPropuesta = contra !== 'traspaso' && palabras && !db.reglas().some(r => m.descripcion.toUpperCase().includes(r.contiene.toUpperCase())) ? { contiene: palabras, contra_cuenta: contra, sentido: m.monto < 0 ? 'sale' : 'entra', nombre: nombreCuenta(contra, m.monto) } : null;
  render(); aviso(`Clasificado: ${nombreCuenta(contra, m.monto)}${nota}`);
}


/** Clasificar los elegidos: solo los que faltan por resolver y van en el mismo sentido; lo ya cuadrado no se pisa. */
function clasificarVarios(contra) {
  const L = db.banco().filter(m => seleccion.has(m.id)), ref = L.find(pendiente);
  if (!ref) { render(); return aviso('Los elegidos ya están cuadrados. Para cambiarlos, primero usa «Dejar sin cuadrar».', true); }
  if (contra === '1103' && db.porCobrar().length) { render(); return aviso('Para un cobro de cliente elige la factura de cada depósito, uno por uno.', true); }
  let n = 0; for (const m of L) if (pendiente(m) && (m.monto > 0) === (ref.monto > 0) && db.clasificar(m.id, contra)) n++;
  const resto = L.length - n;
  seleccion.clear(); render();
  return aviso(`${plural(n, 'movimiento clasificado', 'movimientos clasificados')}: ${nombreCuenta(contra, ref.monto)}${resto ? ` · ${resto} sin tocar (ya cuadrados o de ${ref.monto > 0 ? 'salida' : 'entrada'})` : ''}`);
}
/** Desde la cartera del despacho: todo lo que falta por conciliar, en la cuenta que más tiene. */
export function verPorConciliar() {
  const faltan = c => db.movimientosDe(c.cuenta_contable).filter(pendiente).length;
  const c = [...db.cuentasBancarias()].sort((x, y) => faltan(y) - faltan(x))[0];
  if (c) fijar.cuentaSel(c.cuenta_contable);
  fijar.periodoBanco('todo'); fijar.bancoTab('movimientos');
  filtroBanco = 'pendientes'; sentidoBanco = ''; tipoBanco = ''; buscarBanco = ''; verSugeridos = false; seleccion.clear();
}
/** Para la lista de cierre: abre los movimientos del mes; con `sinCuadrar`, solo los pendientes y en la cuenta que los tiene. */
export function verBanco(sinCuadrar) {
  filtroBanco = 'pendientes'; sentidoBanco = ''; tipoBanco = ''; buscarBanco = ''; cambiando = null;
  fijar.limiteBanco(100); fijar.bancoTab('movimientos'); fijar.periodoBanco('mes'); seleccion.clear();
  const c = sinCuadrar && db.cuentasBancarias().find(c => db.movimientosDe(c.cuenta_contable).some(m => m.fecha.startsWith(mes) && (!m.cuadra_tipo || (m.cuadra_tipo === 'otro' && !m.contra_cuenta))));
  if (c) fijar.cuentaSel(c.cuenta_contable);
}
/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarBanco(v) {
  $('#liquidaciones')?.addEventListener('click', subirLiquidaciones);
  $('#cuadrar-solos')?.addEventListener('click', () => { const n = db.cuadrarSolos(); render(); aviso(n ? `${plural(n, 'movimiento cuadró', 'movimientos cuadraron')}` : 'No hay más cuadres seguros. Elige a mano los que quedan.', !n); });
  if (!v) return;
  $('#nueva-cuenta')?.addEventListener('click', () => dialogoCuenta());
  $('#editar-cuenta')?.addEventListener('click', () => { const c = cuentaActual(); dialogoCuenta(c?.id ? c : null); });
  $('#aplicar-sugerencias')?.addEventListener('click', revisarSugerencias);
  $('#ordenar-ia')?.addEventListener('click', ordenarBanco);
  $('#mas-banco')?.addEventListener('click', () => { S.limiteBanco(limiteBanco + (100)); render(); });
  $('#todo-banco')?.addEventListener('click', () => { fijar.limiteBanco(Infinity); render(); });
  $('#reglas-ia')?.addEventListener('click', crearReglasIA);
  $('#comision-en-deposito')?.addEventListener('change', e => { db.ponerComisionEnDeposito(e.target.checked); render(); aviso(e.target.checked ? 'Listo: las sugerencias separan la comisión del depósito' : 'Listo: cuadre al centavo, la comisión va aparte'); });
  $('#form-comision')?.addEventListener('submit', e => { e.preventDefault(); if (String(new FormData(e.target).get('comision')).trim() === '') return aviso('Escribe la comisión máxima (%).', true); const v = db.ponerComisionMaxima(new FormData(e.target).get('comision')); render(); aviso(`Comisión máxima: ${v} %`); });
  $('#buscar-banco')?.addEventListener('input', e => { buscarBanco = e.target.value; clearTimeout(tBuscar); tBuscar = setTimeout(() => { render(); const i = $('#buscar-banco'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
  $('#descuadrar-varios')?.addEventListener('click', () => {
    const L = db.banco().filter(m => seleccion.has(m.id) && m.cuadra_tipo && !db.mesCerrado(m.fecha)); if (!L.length) return aviso('Ninguno de los elegidos está cuadrado.', true);
    const k = L.reduce((n, m) => n + db.creadosPor(m).length, 0);
    dialogo('Dejar sin cuadrar', `<p>${plural(L.length, 'movimiento queda', 'movimientos quedan')} sin cuadrar.${k ? ` También se ${k === 1 ? 'anula el pago o cobro que se registró' : `anulan los ${k} pagos o cobros que se registraron`} desde el banco: las facturas vuelven a quedar pendientes.` : ''}</p>`, () => {
      for (const m of L) db.cuadrar(m.id, null); seleccion.clear(); render(); aviso(`${plural(L.length, 'movimiento', 'movimientos')} sin cuadrar`);
    }, 'Dejar sin cuadrar');
  });
  $('#soltar-seleccion')?.addEventListener('click', () => { seleccion.clear(); render(); });
  $('#crear-regla-prop')?.addEventListener('click', () => { const r = db.guardarRegla(reglaPropuesta); reglaPropuesta = null; const n = r.error ? 0 : db.aplicarReglas(); render(); aviso(r.error || `Regla creada${n ? ` · clasificó ${plural(n, 'movimiento más', 'movimientos más')}` : ''}`, !!r.error); });
  $('#no-regla')?.addEventListener('click', () => { reglaPropuesta = null; render(); });
  $('#form-regla')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarRegla(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso('Regla agregada'); });
  $('#aplicar-reglas')?.addEventListener('click', () => { const n = db.aplicarReglas(); render(); aviso(n ? `${plural(n, 'movimiento clasificado', 'movimientos clasificados')} por las reglas` : 'Ninguna regla aplica a lo que está sin cuadrar.', !n); });
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.efectivoOp) { const r = db.cuadrarEfectivo(d.efectivoOp, +d.opK); render(); return aviso(r.error || 'Listo: el depósito de efectivo quedó cuadrado con esas ventas', !!r.error); }
    if (d.cobroViejo) return dialogoCobroViejo(d.cobroViejo);
    if (d.conComision) return cuadrarConComision(d.conComision);
    if (d.aplicarSug) { const r = db.aplicarSugerencia(d.aplicarSug); render(); return aviso(r.error || HECHO_SUG[r.grupo] || 'Listo: cuadrado', !!r.error); }
    if (d.aperturaBanco) return dialogoApertura({ mes: d.aperturaBanco, bancos: { [cuentaSel]: Number(d.aperturaMonto) } });
    if (d.bancoTab) { fijar.bancoTab(d.bancoTab); if (d.filtroIr) filtroBanco = d.filtroIr; return render(); }
    if (d.cuentaSel) { fijar.cuentaSel(d.cuentaSel); seleccion.clear(); return render(); }
    if (d.filtroBanco) { filtroBanco = d.filtroBanco; cambiando = null; seleccion.clear(); fijar.limiteBanco(100); return render(); }
    if (d.verSugeridos !== undefined) { verSugeridos = t.getAttribute('aria-expanded') !== 'true'; return render(); }
    if (d.cambiarMov) { cambiando = d.cambiarMov; render(); return $(`[data-cuadrar="${CSS.escape(d.cambiarMov)}"]`)?.focus(); }
    if (d.tipoBanco !== undefined) { tipoBanco = d.tipoBanco; fijar.limiteBanco(100); return render(); }
    if (d.periodoBanco) { fijar.periodoBanco(d.periodoBanco); fijar.limiteBanco(100); seleccion.clear(); return render(); }
    if (d.saldos !== undefined) return dialogoSaldos();
    if (d.quitarRegla) { const x = db.reglas().find(r => r.id === d.quitarRegla); return x && dialogo('Quitar la regla', `<p>Los movimientos que digan <b>«${esc(x.contiene)}»</b> ya no se clasifican solos. Lo que ya está clasificado no cambia.</p>`, () => { db.quitarRegla(x.id); render(); aviso('Regla quitada'); }, 'Quitar'); }
    if (d.borrarMov) return dialogo('Quitar el movimiento', `<p>Se quita del extracto cargado. No cambia nada en tu banco.${seAnula(d.borrarMov) ? ' <b>También se anula el pago o cobro que se registró desde este movimiento.</b>' : ''}</p>`, () => { db.borrarMovimiento(d.borrarMov); render(); }, 'Quitar');
    if (d.comparar) return dialogoComparar(d.comparar);
    if (d.cuadrarCon) { const [tipo, id] = d.que.split(':'); db.cuadrar(d.cuadrarCon, tipo, id); render(); return aviso(tipo === 'pagar' ? 'Pago registrado y cuadrado' : 'Cobro registrado y cuadrado'); }
    if (d.gastoMov) return dialogoGastoMov(d.gastoMov);
    if (d.ventaMov) { const x = db.ventaDesdeMovimiento(d.ventaMov); render(); return x ? aviso('Registrado como venta. Puedes editarla en Ventas.') : aviso('Ese mes está cerrado: reábrelo para registrar la venta.', true); }
    if (d.clasificarMov) { const ok = db.clasificar(d.clasificarMov, d.contra); render(); return aviso(ok ? `Listo: ${nombreCuenta(d.contra)}.` : 'No se pudo (¿el mes está cerrado?).', !ok); }
    if (d.irPlanilla) { fijar.mes(d.irPlanilla); location.hash = '#/planilla'; return; }
  });
  v.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'clasificar-varios' && t.value) return clasificarVarios(t.value.split(':')[1]);
    if (t.dataset.sel) { if (t.checked) seleccion.add(t.dataset.sel); else seleccion.delete(t.dataset.sel); return render(); }
    if (t.id === 'sel-todos') { $$('[data-sel]').forEach(c => t.checked ? seleccion.add(c.dataset.sel) : seleccion.delete(c.dataset.sel)); return render(); }
    if (t.id === 'sentido-banco') { sentidoBanco = t.value; fijar.limiteBanco(100); return render(); }
    if (t.dataset.cuadrar !== undefined) {
      const mid = t.dataset.cuadrar, v = t.value; cambiando = null;
      if (v === 'dividir') { render(); return dialogoDividir(mid); }
      if (v.startsWith('cuenta:')) return clasificarMov(mid, v.slice(7));
      if (v === 'varios' || v === 'otro') return;
      const [tipo, rid] = v ? v.split(':') : [null, null], nota = seAnula(mid); db.cuadrar(mid, tipo, rid); render(); if (nota) aviso(`Cambiado${nota}`); }
  });
}
