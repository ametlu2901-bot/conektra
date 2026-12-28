// Modo bodega: la pantalla del teléfono o la tableta. Se escanea, se ve el producto y se anota en dos toques.
import * as L from './logica.js?v=112';
import { abrirCamara } from './camara.js?v=112';
import { reportar, estado, ponerFotos } from './incidentes.js?v=112';
import { abrirEntrega, verEntrega, deDonde, contenido } from './entregas.js?v=112';
import { S, $, al, esc, dinero, hoy, puede, quien, yo, mia, producto, avisar, repintar, dialogo, hacer } from './ui.js?v=112';

const cifra = n => Number(n || 0).toLocaleString('en-US');
const MOTIVOS = ['Se dañó', 'Se venció', 'Uso interno', 'Devolución al proveedor', 'Otro'];
const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
/** La bodega en la que está parada la persona: se recuerda mientras tenga acceso a ella. */
function aqui() {
  const V = mia();
  return V.bodegas.includes(S.ver.bBodega) ? S.ver.bBodega : V.bodegas[0];
}

// [id, botón, pregunta, permiso]
const ACCIONES = [
  ['entrada', 'Llegó', '¿Cuántos llegaron?', 'mover'],
  ['venta', 'Vendí', '¿Cuántos vendiste?', 'vender'],
  ['salida', 'Salió', '¿Cuántos salieron?', 'mover'],
  ['traslado', 'Enviar a otra bodega', '¿Cuántos envías?', 'mover'],
  ['conteo', 'Contar', '¿Cuántos hay?', 'mover'],
  ['apartar', 'Apartar', '¿Cuántos apartas?', 'mover'],
];

const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.800 7 12 7 12zM12 11.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z"/></svg>';
// Los dibujos de cada botón: se ven en la tableta y la computadora, no en el teléfono.
const DIBUJOS = {
  entrada: 'M12 3v11m-4-4l4 4 4-4M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4',
  venta: 'M3 12l9-9h8v8l-9 9zM15.5 8.5h.01',
  salida: 'M12 14V3M8 7l4-4 4 4M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4',
  traslado: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19.5a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM17 19.5a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z',
  conteo: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  apartar: 'M6 4h12v17l-6-4-6 4z',
  problema: 'M12 4l9.5 16h-19zM12 10v4.5M12 17.5h.01',
  aviso: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5',
};
const dibujo = id => `<svg class="b-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${DIBUJOS[id]}"/></svg>`;
// Lo que llega o se cuenta suele venir por caja; lo que se vende o se saca, suelto.
const porCajaAlEmpezar = ['entrada', 'traslado', 'conteo'];

/** Quien no pide al proveedor le escribe al encargado, con o sin un producto. */
export function escribirAlEncargado({ productoId = '', bodega = aqui() } = {}) {
  const p = productoId ? producto(productoId) : null;
  dialogo(`<h2>Mensaje al encargado</h2><p class="gris">${esc([p?.nombre, bodega].filter(Boolean).join(' · '))}</p>
    <label class="campo">Mensaje<textarea name="texto" rows="3" maxlength="300" placeholder="¿Qué le quieres avisar?">${p ? esc(`${p.stock[bodega] ? 'Se está acabando' : 'Se acabó'}: ${p.nombre}. Quedan ${cifra(p.stock[bodega] ?? 0)}.`) : ''}</textarea></label>`,
  'Enviar', async f => {
    const { error } = await hacer('avisarEncargado', { productoId, bodega, texto: f.texto.value });
    if (!error) avisar('Enviado. El encargado lo ve en su Resumen.');
    return error;
  });
}

/** Anotar dónde está: se escribe una vez y luego se escoge de la lista. */
function pedirLugar(p, bodega) {
  dialogo(`<h2>¿Dónde está?</h2><p class="gris">${esc(p.nombre)} · ${esc(bodega)}</p>
    <label class="campo">Pasillo, estante o posición<input name="lugar" list="lugares" maxlength="40" autocomplete="off" value="${esc(L.lugarDe(p, bodega))}" placeholder="A-3"></label>
    <datalist id="lugares">${L.lugaresDe(S.E, bodega).map(x => `<option value="${esc(x)}">`).join('')}</datalist>`, 'Guardar', async f => (await hacer('ponerLugar', { productoId: p.id, bodega, lugar: f.lugar.value })).error);
}

const escribe = () => !puede('pedir') && !puede('enviar');
const selector = () => mia().bodegas.length > 1 ? `<select id="b-bodega" aria-label="¿En qué bodega estás?">${mia().bodegas.map(b => opcion(b, b, aqui())).join('')}</select>` : `<b class="b-sola">${esc(aqui())}</b>`;

function inicio() {
  const V = mia(), bodega = aqui();
  const hechos = L.registro(S.E, hoy(), hoy()).filter(x => x.quien === quien()).slice(0, 6);
  const reportes = (V.incidentes ?? []).filter(i => i.quien === quien() && i.estado !== 'resuelto').reverse().slice(0, 4);
  const avisos = (V.avisos ?? []).filter(a => a.quien === quien()).reverse().slice(0, 4);
  const sinNombre = t => t.replace(new RegExp(`^${quien()}:? `), '');
  const porRecibir = puede('mover') ? L.porRecibir(S.E, [bodega]).map(x => `<li class="b-entrega"><span><button type="button" class="ent-abrir" data-detalle="${x.clase}:${esc(x.id)}">${esc(deDonde(x))} <i aria-hidden="true">›</i>${x.vistos.includes(yo().correo) ? '' : ' <em class="b-nuevo">Nuevo</em>'}</button>
    <small>${esc(contenido(x))}</small>${x.quien ? `<small>Lo mandó ${esc(x.quien)}</small>` : ''}</span><button type="button" class="btn-linea" data-entrega="${x.clase}:${esc(x.id)}">Recibir</button></li>`) : [];
  return `<div class="bodega">
    <header class="b-cab"><div><h1>Bodega</h1><p class="frase">${esc(yo().nombre.split(' ')[0])}</p></div>${selector()}</header>
    <div class="b-izq"><button type="button" class="b-escanear b-visor" id="b-escanear"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M7 12h10"/></svg>Escanear producto<small>Apunta la cámara a la etiqueta</small></button>
    <div class="b-buscar"><input type="search" id="b-buscar" placeholder="O escribe el nombre o el código" autocomplete="off" aria-label="Buscar un producto"><ul id="b-hallados"></ul></div>
    <button type="button" class="b-problema" id="b-problema">${dibujo('problema')}Reportar un problema</button>${escribe() ? `<button type="button" class="b-mensaje" id="b-mensaje">${dibujo('aviso')}Mensaje al encargado</button>` : ''}</div>
    <div class="b-der">${puede('mover') && !porRecibir.length ? `<section class="caja b-nada"><header><h2>Por recibir</h2></header><p class="gris">Nada en camino a ${esc(bodega)}.</p></section>` : ''}
    ${porRecibir.length ? `<section class="caja"><header><h2>Por recibir</h2><span>${porRecibir.length}</span></header><ul class="b-lista">${porRecibir.join('')}</ul></section>` : ''}
    ${avisos.length ? `<section class="caja"><header><h2>Tus mensajes al encargado</h2></header><ul class="b-lista">${avisos.map(a => `<li><span><b>${esc(a.texto)}</b><small>${esc(a.hora)} · ${a.visto ? 'Visto por ' + esc(a.visto) : 'Sin ver todavía'}</small></span></li>`).join('')}</ul></section>` : ''}
    ${reportes.length ? `<section class="caja"><header><h2>Tus reportes abiertos</h2></header><ul class="b-lista">${reportes.map(i => `<li><span><b>${esc(i.tipo)}</b><small>${esc(i.numero)} · ${esc(producto(i.productoId)?.nombre ?? i.detalle)}</small></span>${estado(i)}</li>`).join('')}</ul></section>` : ''}
    <section class="caja"><header><h2>Lo que anotaste hoy</h2></header><ul class="b-lista">${hechos.map(x => `<li><span><b>${esc(sinNombre(x.texto))}</b><small>${esc(x.hora)}</small></span></li>`).join('') || '<li class="gris">Todavía nada.</li>'}</ul></section>
  </div>
  </div>`;
}

function fichaCorta(p) {
  const V = mia(), bodega = aqui(), hay = p.stock[bodega] ?? 0, libre = L.vendible(S.E, p, bodega, hoy());
  const otras = V.bodegas.filter(b => b !== bodega).map(b => `${esc(b)} ${cifra(p.stock[b])}`).join(' · ');
  const acciones = ACCIONES.filter(([id, , , permiso]) => puede(permiso) && (id !== 'traslado' || S.E.bodegas.length > 1));
  const accion = acciones.find(a => a[0] === S.ver.bAccion);
  const verPrecio = puede('plata') || puede('vender');
  const unidad = p.unidad && p.unidad !== 'unidad' ? p.unidad : '';
  const lugar = L.lugarDe(p, bodega), caja = p.empaque?.nombre ?? 'caja', deCaja = L.trae(p), porCaja = !!deCaja && !!accion && (S.ver.bCaja ?? porCajaAlEmpezar.includes(accion[0]));
  const extra = !accion ? '' : {
    venta: `<label class="campo">Precio de cada uno<input name="precio" inputmode="decimal" placeholder="${p.precio ? dinero(p.precio) : '0.00'}"></label>`,
    salida: `<label class="campo">¿Por qué?<select name="motivo">${MOTIVOS.map(m => opcion(m, m)).join('')}</select></label>`,
    traslado: `<label class="campo">¿A qué bodega?<select name="destino">${S.E.bodegas.filter(b => b !== bodega).map(b => opcion(b, b)).join('')}</select></label>`,
    apartar: '<label class="campo">¿Para quién?<input name="nota" maxlength="80" autocomplete="off"></label>',
    entrada: '<details class="mas"><summary>Lote y vencimiento (opcional)</summary><div class="dos-campos"><label class="campo">Vence<input name="vence" type="date"></label><label class="campo">Lote<input name="lote" maxlength="40" autocomplete="off"></label></div></details>',
    conteo: '<p class="gris">Cuenta lo que ves en el estante y escríbelo.</p>',
  }[accion[0]];
  return `<div class="bodega">
    <header class="b-cab"><a class="enlace" href="#bodega">← Atrás</a>${selector()}</header>
    <div class="b-izq"><section class="caja b-prod"><h1>${esc(p.nombre)}</h1><p class="gris">${esc([p.codigo, L.categoriaDe(p)].filter(Boolean).join(' · '))}</p>
      <p class="b-hay"><b>${cifra(hay)}</b><span>${esc(unidad)} en ${esc(bodega)}${libre !== hay ? ` · ${cifra(libre)} disponibles` : ''}</span></p>
      ${L.enEmpaques(p, hay) ? `<p class="b-cajas">${esc(L.enEmpaques(p, hay))} <small>de ${cifra(deCaja)}</small></p>` : ''}
      <p class="b-lugar">${PIN}${lugar ? `<b>${esc(lugar)}</b>` : '<span>Sin lugar anotado</span>'}${puede('mover') || puede('productos') ? `<button type="button" class="enlace" id="b-lugar">${lugar ? 'Cambiar' : 'Anotar dónde está'}</button>` : ''}</p>
      <p class="gris">${[otras, verPrecio && p.precio ? `Precio ${dinero(p.precio)}` : '', p.vence ? `Vence ${esc(L.fechaLegible(p.vence, hoy()))}` : ''].filter(Boolean).join(' · ')}</p>
      <a class="enlace" href="#p/${esc(p.qr)}">Ver todos sus datos →</a></section>
    ${S.ver.bHecho ? `<p class="b-hecho" role="status">✓ ${esc(S.ver.bHecho)}</p><button type="button" class="b-escanear" id="b-escanear">Escanear otro</button>` : ''}</div>
    <div class="b-der"><div class="b-acciones">${acciones.map(([id, t]) => `<button type="button" data-accion-b="${id}" aria-pressed="${S.ver.bAccion === id}">${dibujo(id)}${t}</button>`).join('')}${escribe() ? `<button type="button" id="b-mensaje">${dibujo('aviso')}Avisar al encargado</button>` : ''}<button type="button" id="b-problema" class="mal">${dibujo('problema')}Problema</button></div>
    ${accion ? `<form class="caja b-anotar" novalidate><label class="b-pregunta" for="b-n">${accion[2]}${!porCaja && unidad ? ` <small>(${esc(unidad)})</small>` : ''}</label>
      ${deCaja ? `<div class="b-medida"><button type="button" data-caja="1" aria-pressed="${porCaja}">${esc(L.plural(2, caja))} de ${cifra(deCaja)}</button><button type="button" data-caja="" aria-pressed="${!porCaja}">${esc(unidad ? L.plural(2, unidad) : 'Unidades')}</button></div>` : ''}
      <div class="b-numero"><button type="button" data-mas="-1" aria-label="Uno menos">−</button><input id="b-n" name="cantidad" inputmode="decimal" autocomplete="off" placeholder="0"><button type="button" data-mas="1" aria-label="Uno más">+</button></div>
      ${porCaja ? `${accion[0] === 'conteo' ? '<label class="campo">Y sueltas<input name="sueltas" inputmode="decimal" autocomplete="off" placeholder="0"></label>' : ''}<p class="b-total" id="b-total" aria-live="polite"></p>` : ''}
      <div class="b-rapidos">${[5, 10, 20].map(n => `<button type="button" data-mas="${n}">+${n}</button>`).join('')}</div>
      ${extra}<p class="error" role="alert"></p><button class="btn b-guardar">Guardar</button></form>` : ''}</div>
  </div>`;
}

export function vistaBodega(codigo) {
  const p = codigo ? S.E.productos.find(p => p.qr === codigo) : null;
  if (codigo && !p) return '<div class="bodega"><div class="vacio"><p><b>Ese código no corresponde a ningún producto.</b></p><a class="enlace" href="#bodega">← Atrás</a></div></div>';
  return p ? fichaCorta(p) : inicio();
}

const abrir = p => { Object.assign(S.ver, { bAccion: '', bHecho: '', bCaja: null }); if (location.hash === '#bodega/' + p.qr) S.pintar(); else location.hash = 'bodega/' + p.qr; };

function escanear() {
  abrirCamara(texto => {
    const p = L.productoDeCodigo(S.E, texto);
    if (p) abrir(p); else avisar(`No hay ningún producto con el código ${texto.slice(0, 40)}`);
  });
}

/** Guarda lo anotado y devuelve el motivo si no se puede. */
async function anotar(p, accion, f) {
  const bodega = aqui(), antes = p.stock[bodega] ?? 0;
  let n = f.cantidad.value;
  if ($('[data-caja="1"][aria-pressed="true"]')) {                  // escribió cajas: se guarda en unidades
    const r = L.aUnidades(p, f.cantidad.value, f.sueltas?.value ?? '');
    if (r.error) return r.error;
    n = String(r.n);
  }
  const num = L.numero(n), cajas = L.enEmpaques(p, num) ? ` (${L.enEmpaques(p, num)})` : '';
  if (accion === 'conteo') {
    const r = await hacer('contar', { bodega, conteos: { [p.id]: n } });
    if (r.error) return r.error;
    S.ver.bHecho = !r.distintos ? `Cuadra: hay ${cifra(num)}.` : r.corregido ? `Quedó en ${cifra(num)}${cajas}. Antes decía ${cifra(antes)}; el encargado lo ve.`
      : `Contaste ${cifra(num)}${cajas} y el sistema decía ${cifra(antes)}. Queda avisado el encargado.`;
    return null;
  }
  const motivo = f.motivo?.value ?? '';
  const { error } = await hacer('mover', { tipo: accion, productoId: p.id, bodega, destino: f.destino?.value, cantidad: n, precio: f.precio?.value ?? '', nota: f.nota?.value ?? motivo, lote: f.lote?.value.trim() ?? '', vence: f.vence?.value ?? '' });
  if (error) return error;
  const queda = `Quedan ${cifra(producto(p.id).stock[bodega])}.`;
  S.ver.bHecho = {
    entrada: `Llegaron ${cifra(num)}${cajas}. ${queda}`, venta: `Venta anotada: ${cifra(num)}. ${queda}`, salida: `Salieron ${cifra(num)} (${motivo.toLowerCase()}). ${queda}`,
    traslado: `Enviados ${cifra(num)} a ${f.destino?.value}. Falta que allá confirmen.`, apartar: `Apartados ${cifra(num)}.`,
  }[accion];
  return null;
}

export function conectarBodega(codigo) {
  const p = codigo ? S.E.productos.find(p => p.qr === codigo) : null;
  al('#b-bodega', 'change', ev => { S.ver.bBodega = ev.target.value; S.ver.bHecho = ''; S.pintar(); });
  al('#b-escanear', 'click', escanear);
  al('#b-mensaje', 'click', () => escribirAlEncargado({ productoId: p?.id ?? '' }));
  al('#b-problema', 'click', () => reportar({ productoId: p?.id ?? '', bodega: aqui() }));
  if (!p) {
    al('#b-buscar', 'input', ev => {
      const t = L.paraBuscar(ev.target.value);
      const hay = t.length < 2 ? [] : S.E.productos.filter(x => L.paraBuscar(`${x.nombre} ${x.codigo} ${Object.values(x.campos).join(' ')} ${L.lugarDe(x, aqui())}`).includes(t)).slice(0, 6);
      $('#b-hallados').innerHTML = hay.map(x => `<li><button type="button" data-abrir="${esc(x.id)}"><b>${esc(x.nombre)}</b><small>${esc([x.codigo, L.lugarDe(x, aqui())].filter(Boolean).join(' · '))}</small><strong>${cifra(x.stock[aqui()])}</strong></button></li>`).join('') || (t.length < 2 ? '' : '<li class="gris">Ningún producto con eso.</li>');
      al('[data-abrir]', 'click', e => abrir(producto(e.currentTarget.dataset.abrir)));
    });
    al('#b-buscar', 'keydown', ev => { if (ev.key === 'Enter') $('[data-abrir]')?.click(); });
    al('[data-entrega]', 'click', ev => { const [clase, id] = ev.currentTarget.dataset.entrega.split(':'); abrirEntrega(clase, id); S.pintar(); });
    al('[data-detalle]', 'click', ev => { const [clase, id] = ev.currentTarget.dataset.detalle.split(':'); verEntrega(clase, id); S.pintar(); });
    ponerFotos($('#vista'));
    return;
  }
  al('#b-lugar', 'click', () => pedirLugar(p, aqui()));
  al('[data-accion-b]', 'click', ev => { S.ver.bAccion = ev.currentTarget.dataset.accionB; S.ver.bHecho = ''; S.ver.bCaja = null; S.pintar(); $('#b-n')?.focus(); });
  al('[data-caja]', 'click', ev => { S.ver.bCaja = !!ev.currentTarget.dataset.caja; S.pintar(); $('#b-n')?.focus(); });
  const total = () => {                                    // «3 cajas = 36»
    const f = $('.b-anotar')?.elements, donde = $('#b-total');
    if (!donde) return;
    const r = L.aUnidades(p, f.cantidad.value, f.sueltas?.value ?? '');
    donde.textContent = r.n ? `Son ${cifra(r.n)} ${p.unidad && p.unidad !== 'unidad' ? L.plural(r.n, p.unidad) : L.plural(r.n, 'unidad')}` : '';
  };
  al('.b-anotar input', 'input', total);
  al('[data-mas]', 'click', ev => { const c = $('#b-n'); c.value = Math.max(0, Math.round(((L.numero(c.value) ?? 0) + Number(ev.currentTarget.dataset.mas)) * 1000) / 1000); total(); });
  al('.b-anotar', 'submit', async ev => {
    ev.preventDefault();
    const form = ev.target;
    if (!form.isConnected || form.dataset.enviando) return;   // segundo toque sobre algo ya guardado
    form.dataset.enviando = '1';
    const error = await anotar(p, S.ver.bAccion, form.elements);
    delete form.dataset.enviando;
    if (error) { $('.error', form).textContent = error; return; }
    S.ver.bAccion = ''; repintar(); scrollTo(0, 0);
  });
}
