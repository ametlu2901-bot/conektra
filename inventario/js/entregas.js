// Entregas: el gerente avisa lo que va para cada bodega y la gente de esa bodega lo recibe.
// También salen aquí los pedidos a proveedores ya enviados y los traslados: todo lo que va en camino.
import * as L from './logica.js?v=120';
import { CAMPO_FOTOS, conectarFotos, nombresDeFotos, guardarFotos, miniaturas, verFotos, ponerFotos } from './incidentes.js?v=120';
import { S, $, al, esc, hoy, puede, quien, yo, mia, producto, dialogo, avisar, guardar, campoProducto, conectarProducto, hacer } from './ui.js?v=120';

const cifra = n => Number(n || 0).toLocaleString('en-US');
const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
const fecha = f => /^\d{4}-\d\d-\d\d$/.test(f) ? L.fechaLegible(f, hoy()) : f;
export const deDonde = x => x.clase === 'pedido' ? `Pedido ${x.numero} a ${x.de}` : x.clase === 'traslado' ? `Traslado desde ${x.de}` : `${x.numero} · viene de ${x.de}`;
export const contenido = x => x.lineas.map(l => `${cifra(l.cantidad)} ${l.nombre}`).join(', ');
/** Todo lo que ayuda a reconocer lo que viene: empaque, datos del producto y dónde va. */
function datosDe(l, bodega) {
  const p = producto(l.productoId);
  if (!p) return '';
  const lugar = L.lugarDe(p, bodega), empaques = L.enEmpaques(p, l.cantidad);
  return [empaques && `${empaques} de ${cifra(L.trae(p))}`, ...Object.entries(p.campos ?? {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    p.codigo && `Código ${p.codigo}`, lugar && `Va en ${lugar}`].filter(Boolean).join(' · ');
}
const enlaceWhatsApp = x => `https://wa.me/?text=${encodeURIComponent(`Va en camino a ${x.bodega}: ${contenido(x)}. Viene de ${x.de}.${x.llega ? ` Llega ${fecha(x.llega)}.` : ''}${x.nota ? ` ${x.nota}` : ''} Recíbanlo en Enlaza Inventario.`)}`;
const botonWhatsApp = (x, texto) => `<a class="btn-linea f-wa" href="${esc(enlaceWhatsApp(x))}" target="_blank" rel="noopener noreferrer">${texto}</a>`;
const hallar = (clase, id) => L.porRecibir(S.E, S.E.bodegas).find(x => x.clase === clase && x.id === id);

/** El formulario del gerente: un bloque por producto (qué es, quién lo envía y cuánto va a cada bodega) y abajo, en palabras, lo que recibe cada una. */
export function avisarEntrega() {
  const de = [...S.E.proveedores.map(v => v.nombre), 'Oficina'];
  let cuantos = 0;
  const bloque = () => `<section class="ent-bloque">
    <div class="ent-cabeza" hidden><p><b class="ent-nombre"></b><span class="ent-codigo"></span><span class="ent-envia" hidden>Lo envía <span></span> · <button type="button" class="ent-enlace" data-cambiar>cambiar</button></span></p>
      <button type="button" class="ent-x" aria-label="Quitar este producto">×</button></div>
    ${campoProducto('', cuantos ? `elige-p${cuantos++}` : (cuantos++, 'elige-p'))}
    <div class="ent-resto" hidden>
      <label class="campo ent-quien">¿Quién lo envía?<input data-origen list="ent-de" maxlength="80" autocomplete="off" placeholder="Proveedor u oficina"></label>
      <p class="ent-pregunta"><span></span><button type="button" class="ent-enlace" data-medida></button></p>
      <div class="ent-reparto">${S.E.bodegas.map(b => `<label class="campo">${esc(b)}<input data-bodega inputmode="decimal" autocomplete="off" placeholder="0"></label>`).join('')}</div>
      <button type="button" class="ent-enlace" data-con-detalle>+ Añadir marca, peso o códigos</button>
      <div class="ent-extras" hidden>
        <div class="ent-extra"><label class="campo">Tamaño, color o marca<input data-detalle maxlength="80" autocomplete="off"></label>
          <label class="campo ent-peso">Peso que llega<span><input data-peso inputmode="decimal" autocomplete="off"><select data-peso-en aria-label="Medida del peso"><option>lb</option><option>kg</option></select></span></label></div>
        <p class="ent-sin-cant">Para anotar códigos por pieza, escribe arriba cuánto va a cada bodega.</p>
        ${S.E.bodegas.map(b => `<label class="campo ent-codigos"><span>Códigos que van a ${esc(b)} <small></small></span><textarea data-codigos rows="2" spellcheck="false" placeholder="Uno por línea. Ej.: DOT4521 Michelin"></textarea></label>`).join('')}
      </div>
    </div></section>`;
  const d = dialogo(`<h2>Avisar que viene mercancía</h2><p class="gris">Se suma al inventario cuando cada bodega confirme que llegó.</p>
    <datalist id="ent-de">${de.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <div id="ent-bloques">${bloque()}</div>
    <button type="button" class="btn-linea" id="ent-mas">+ Agregar otro producto</button>
    <div class="ent-cuando"><label class="campo">Llega el (opcional)<input name="llega" type="date"></label>
      <label class="campo">Nota para quien recibe (opcional)<input name="nota" maxlength="300" autocomplete="off" placeholder="Viene en el camión de la tarde"></label></div>
    <div class="ent-resumen" aria-live="polite" hidden></div>`, 'Enviar aviso', async f => {
    const llenos = bloques().filter(c => !vacio(c));
    const no = llenos.length ? llenos.map(falta).find(Boolean) : 'Elige el producto.';
    if (no) return no;
    const r = await hacer('anunciarEntrega', { repartos: repartos(llenos.map(leer)), llega: f.llega.value, nota: f.nota.value });
    if (r.error) return r.error;
    setTimeout(() => {
      const xs = r.entregas.map(a => hallar('entrega', a.id));
      if (xs.length === 1) return dialogo(`<h2>Aviso ${esc(xs[0].numero)} listo</h2><p>Ya le aparece a la gente de ${esc(xs[0].bodega)} en el POS de su bodega.</p><p class="p-botones">${botonWhatsApp(xs[0], 'Avisar también por WhatsApp')}</p>`, null);
      dialogo(`<h2>${xs.length} avisos listos</h2><p>Cada bodega ve lo suyo en su pantalla.</p>
        <ul class="lista">${xs.map(x => `<li><b>${esc(x.bodega)}</b> · ${esc(x.numero)} · de ${esc(x.de)}<br><small>${esc(contenido(x))}</small> ${botonWhatsApp(x, 'Avisar por WhatsApp')}</li>`).join('')}</ul>`, null);
    });
    return null;
  }, 'ancha');

  const bloques = () => [...d.querySelectorAll('.ent-bloque')];
  const elegido = c => producto($('[name=productoId]', c).value);
  const vacio = c => !elegido(c) && !$('.elige input[type=text]', c).value.trim();
  /** Lo escrito en un bloque; las cantidades en unidades, aunque se hayan contado en cajas. */
  const leer = c => {
    const p = elegido(c), enCajas = c.dataset.medida === 'caja';
    const van = [...c.querySelectorAll('[data-bodega]')].map((x, i) => [S.E.bodegas[i], x.value.trim()]).filter(([, v]) => v !== '' && L.numero(v) !== 0)
      .map(([b, v]) => { const n = L.numero(v); return [b, n === null ? v : enCajas ? n * L.trae(p) : n]; });
    const codigos = Object.fromEntries([...c.querySelectorAll('[data-codigos]')].map((x, i) => [S.E.bodegas[i], x.value.split('\n').map(y => y.trim()).filter(Boolean)]));
    const peso = L.aceptaDecimales(p.unidad) ? '' : $('[data-peso]', c).value.trim();
    const detalle = [$('[data-detalle]', c).value.trim(), peso && `peso ${peso} ${$('[data-peso-en]', c).value}`].filter(Boolean).join(' · ');
    return { p, van, codigos, peso, de: $('[data-origen]', c).value.trim(), detalle };
  };
  const falta = c => {
    if (!elegido(c)) return 'Elige el producto.';
    const { p, de, van, codigos, peso } = leer(c);
    if (!de) return `Escribe quién envía ${p.nombre}.`;
    if (!van.length) return `Escribe cuántos van de ${p.nombre}.`;
    if (van.some(([, n]) => !(n > 0))) return `Revisa la cantidad de ${p.nombre}: no es un número.`;
    if (peso && !(L.numero(peso) > 0)) return `Revisa el peso de ${p.nombre}: no es un número.`;
    const todos = Object.values(codigos).flat().map(x => x.toLowerCase()), repetido = todos.find((x, i) => todos.indexOf(x) !== i);
    if (repetido) return `El código ${repetido.toUpperCase()} está repetido en ${p.nombre}.`;
    for (const [b, lista] of Object.entries(codigos)) {
      const n = van.find(([en]) => en === b)?.[1] ?? 0;
      if (lista.length && !n) return `Anota cuánto va a ${b}: pusiste códigos de ${p.nombre}.`;
      if (lista.length > n && !L.aceptaDecimales(p.unidad)) return `En ${b} hay ${lista.length} códigos de ${p.nombre} y solo van ${cifra(n)}.`;
    }
    return van.map(([, n]) => L.sinPedazos(p.unidad, n)).find(Boolean);
  };
  // un aviso por cada bodega y cada origen: lo de un proveedor se recibe aparte de lo de otro
  const repartos = todos => S.E.bodegas.flatMap(bodega => [...new Set(todos.map(x => x.de))].map(origen => ({ bodega, de: origen,
    lineas: todos.filter(x => x.de === origen).flatMap(x => x.van.filter(([b]) => b === bodega).map(([, cantidad]) => ({ productoId: x.p.id, cantidad, detalle: x.detalle, codigos: x.codigos[bodega] }))) }))).filter(r => r.lineas.length);
  // «galón» → «galones»; las abreviaturas (lb, kg, oz) se quedan como están
  const medidaDe = p => !p.unidad || p.unidad === 'unidad' ? '' : p.unidad.length > 2 && /[aeiouáéíóú]/i.test(p.unidad) && !p.unidad.endsWith('s') ? L.plural(2, p.unidad) : p.unidad;
  const juntar = nombres => nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0];
  const resumir = () => {
    $('.error', d).textContent = '';                  // ya se está corrigiendo
    const todos = bloques(), datos = todos.filter(c => elegido(c)).map(leer);
    todos.forEach(c => {                              // una casilla de códigos solo para cada bodega a la que va algo
      const cuanto = [...c.querySelectorAll('[data-bodega]')].map(x => L.numero(x.value) || 0);
      $('.ent-sin-cant', c).hidden = cuanto.some(n => n > 0);
      c.querySelectorAll('.ent-codigos').forEach((x, i) => {
        const hay = $('textarea', x).value.split('\n').filter(y => y.trim()).length;
        x.hidden = !cuanto[i] && !hay;
        $('small', x).textContent = hay ? `· ${hay} ${L.plural(hay, 'anotado')}` : '';
      });
    });
    todos.forEach(c => { $('.ent-cabeza', c).hidden = !elegido(c) && todos.length < 2; if (!elegido(c)) $('.ent-nombre', c).textContent = 'Otro producto'; });
    const filas = S.E.bodegas.map(b => ({ b, cosas: datos.flatMap(x => x.van.filter(([en, n]) => en === b && n > 0).map(([, n]) => `${cifra(n)} ${medidaDe(x.p) ? `${medidaDe(x.p)} de ` : ''}${x.p.nombre}${x.codigos[b].length ? ` (${x.codigos[b].length} con código)` : ''}`)) })).filter(x => x.cosas.length);
    const caja = $('.ent-resumen', d);
    caja.hidden = !filas.length;
    caja.innerHTML = filas.length ? `<p>Así le llega a cada bodega</p>${filas.map(x => {
      const gente = L.reciben(S.E, x.b).map(p => p.nombre.split(' ')[0]);
      return `<div><b>${esc(x.b)}</b><span>${esc(x.cosas.join(', '))}<small>${esc(gente.length ? `${gente.length > 1 ? 'Reciben' : 'Recibe'} ${juntar(gente)}` : 'Nadie puede recibir todavía')}</small></span></div>`;
    }).join('')}` : '';
    $('.pie .btn', d).textContent = filas.length ? `Avisar a ${filas.length} ${L.plural(filas.length, 'bodega')}` : 'Enviar aviso';
  };
  /** Cómo se cuenta: por cajas si el producto viene en caja, o en su medida (unidades, lb, kg…). */
  const preguntar = c => {
    const p = elegido(c), enCajas = c.dataset.medida === 'caja', cajas = L.trae(p) ? L.plural(2, p.empaque.nombre) : '';
    const medida = enCajas ? `${cajas} de ${cifra(L.trae(p))}` : medidaDe(p);
    $('.ent-pregunta span', c).textContent = `¿Cuánto va a cada bodega${medida ? `, en ${medida}` : ''}?`;
    const boton = $('[data-medida]', c);
    boton.hidden = !cajas; boton.textContent = `contar en ${enCajas ? L.plural(2, p.unidad || 'unidad') : cajas}`;
  };
  const conectar = c => {
    conectarProducto(c, p => {
      if (!p) return;
      const proveedor = S.E.proveedores.find(v => v.id === p.proveedorId)?.nombre ?? '';
      $('.ent-nombre', c).textContent = p.nombre;
      $('.ent-envia span', c).textContent = proveedor;
      $('.ent-codigo', c).textContent = p.codigo ? `Código ${p.codigo}` : '';
      $('.ent-peso', c).hidden = L.aceptaDecimales(p.unidad);      // si ya se cuenta por peso, la cantidad es el peso
      $('[data-origen]', c).value = proveedor;
      $('.ent-envia', c).hidden = !proveedor;
      $('.ent-quien', c).hidden = !!proveedor;       // si el producto ya tiene proveedor, no hay que preguntar
      $('.elige', c).hidden = true;
      $('.ent-resto', c).hidden = false;
      c.dataset.medida = L.trae(p) ? 'caja' : '';
      preguntar(c); resumir();
      (proveedor ? $('[data-bodega]', c) : $('[data-origen]', c)).focus();
    });
    $('[data-cambiar]', c).onclick = () => { $('.ent-envia', c).hidden = true; $('.ent-quien', c).hidden = false; $('[data-origen]', c).select(); };
    $('[data-medida]', c).onclick = () => { c.dataset.medida = c.dataset.medida === 'caja' ? '' : 'caja'; preguntar(c); resumir(); };
    $('[data-con-detalle]', c).onclick = ev => { ev.currentTarget.hidden = true; $('.ent-extras', c).hidden = false; resumir(); $('[data-detalle]', c).focus(); };
    $('.ent-x', c).onclick = () => {
      if (bloques().length > 1) c.remove(); else { c.outerHTML = bloque(); conectar(bloques()[0]); }
      $('.error', d).textContent = ''; resumir();
    };
    c.addEventListener('input', resumir);
  };
  conectar(bloques()[0]);
  $('#ent-mas', d).onclick = () => {
    let ultimo = bloques().at(-1);
    if (!vacio(ultimo)) {
      $('#ent-bloques', d).insertAdjacentHTML('beforeend', bloque());
      conectar(ultimo = bloques().at(-1));
    }
    $('.error', d).textContent = '';
    resumir();
    $('.elige input[type=text]', ultimo).focus();
  };
}

const leToca = x => puede('mover') && mia().bodegas.includes(x.bodega);
function marcarVisto(x, clase, id) {
  if (!x.vistos.includes(yo().correo)) hacer('marcarVisto', { clase, id }).then(() => { guardar(); if (S.servidor) S.pintar(); });
}

/** Tocar la entrega: todo lo que se sabe de ella, sin formulario. */
export function verEntrega(clase, id) {
  const pendiente = hallar(clase, id), x = pendiente ?? L.recibidas(S.E, S.E.bodegas).find(y => y.clase === clase && y.id === id);
  if (!x) return avisar('Eso ya no está.');
  const recibe = !!pendiente && leToca(x);
  if (recibe) marcarVisto(x, clase, id);
  const datos = [`Para ${x.bodega}`, x.quien && `Lo mandó ${x.quien}`, x.fecha && fecha(x.fecha), pendiente && x.llega && `llega ${fecha(x.llega)}`,
    !pendiente && x.recibio && `${x.cancelada ? 'Canceló' : 'Recibió'} ${x.recibio}`].filter(Boolean).join(' · ');
  dialogo(`<h2>${esc(deDonde(x))}</h2><p class="gris">${esc(datos)}</p>
    ${x.nota ? `<p class="ent-nota">${esc(x.nota)}</p>` : ''}
    <p class="rotulo">${pendiente ? 'Debe llegar' : x.cancelada ? 'Iba a llegar' : 'Llegó'}</p>
    <ul class="ent-cosas">${x.lineas.map(l => `<li><b class="ent-cant">${cifra(l.cantidad)}</b><div><b>${esc(l.nombre)}</b>${l.detalle ? `<span>${esc(l.detalle)}</span>` : ''}${l.codigos ? `<span class="ent-cods">Códigos: ${esc(l.codigos.join(' · '))}</span>` : ''}<small>${esc(datosDe(l, x.bodega))}</small></div></li>`).join('')}</ul>
    ${pendiente && !recibe && clase === 'entrega' ? `<p class="p-botones">${botonWhatsApp(x, 'Recordar por WhatsApp')}</p>` : ''}`,
  recibe ? 'Recibir' : null, async () => { setTimeout(() => abrirEntrega(clase, id)); return null; });
}

/** Recibir: solo lo que hay que contestar. */
export function abrirEntrega(clase, id) {
  const x = hallar(clase, id);
  if (!x) return avisar('Eso ya se recibió.');
  if (!leToca(x)) return verEntrega(clase, id);
  marcarVisto(x, clase, id);
  const d = dialogo(`<h2>¿Cuántos llegaron?</h2><p class="gris">${esc(deDonde(x))}</p>
    ${x.lineas.map((l, i) => `<label class="ent-cuenta"><span><b>${esc(l.nombre)}</b><small>Deben llegar ${cifra(l.cantidad)}</small>${l.codigos ? `<small class="ent-cods">Códigos: ${esc(l.codigos.join(' · '))}</small>` : ''}</span><input name="l${i}" inputmode="decimal" autocomplete="off" value="${l.cantidad}"></label>`).join('')}
    <fieldset class="ent-estado"><legend>¿Llegó todo bien?</legend>
      <label><input type="radio" name="estado" value="bien"><span>✓ Todo bien</span></label>
      <label class="mal"><input type="radio" name="estado" value="mal"><span>Algo está mal</span></label></fieldset>
    <label class="campo" id="ent-que" hidden>¿Qué está mal?<select name="tipo">${opcion('', 'Elige…')}${['Mercancía dañada', 'Llegó incompleto', 'Llegó equivocado', 'Producto vencido', 'Otro'].map(t => opcion(t, t)).join('')}</select></label>
    <label class="campo" id="ent-comentario" hidden><span id="ent-rot">Comentario</span><textarea name="detalle" rows="2" maxlength="500"></textarea></label>
    <button type="button" class="enlace" id="ent-escribir">+ Escribir una nota</button>
    <p class="rotulo">Fotos (opcional)</p>${CAMPO_FOTOS}`, 'Confirmar que llegó', async f => {
    const ids = nombresDeFotos(fotos);
    const r = await hacer('recibirConRevision', { clase, id, llegaron: Object.fromEntries(x.lineas.map((l, i) => [l.productoId, f['l' + i].value])),
      estado: f.estado.value, tipo: f.tipo.value, detalle: f.detalle.value, fotos: ids });
    if (r.error) return r.error;
    guardarFotos(ids, fotos);
    avisar(r.incidente ? `Recibido. Quedó el reporte ${r.incidente.numero} para el encargado.` : 'Recibido, todo bien');
    return null;
  });
  const fotos = conectarFotos(d);
  const comentario = $('#ent-comentario', d), escribir = $('#ent-escribir', d);
  let pidio = false;
  escribir.onclick = () => { pidio = true; comentario.hidden = false; escribir.hidden = true; $('textarea', comentario).focus(); };
  const faltan = () => x.lineas.some((l, i) => { const t = $(`[name=l${i}]`, d).value.trim(); return t !== '' && L.numero(t) !== null && L.numero(t) < l.cantidad; });
  const marcaMal = $('[name=estado][value=mal]', d), tipo = $('[name=tipo]', d);
  let sola = false;                             // ¿lo marcó la app al ver que faltaba?
  al('.ent-cuenta input', 'input', () => {
    if (faltan()) {
      if (!marcaMal.checked) { marcaMal.checked = true; marcaMal.dispatchEvent(new Event('change')); sola = true; }
      if (!tipo.value) tipo.value = 'Llegó incompleto';
    } else if (sola && marcaMal.checked) {
      sola = marcaMal.checked = false; tipo.value = '';
      $('#ent-que', d).hidden = true; comentario.hidden = !pidio; escribir.hidden = pidio; $('#ent-rot', d).textContent = 'Comentario';
    }
  }, d);
  al('[name=estado]', 'change', ev => {
    const mal = ev.target.value === 'mal';
    sola = false;
    if (mal && faltan() && !tipo.value) tipo.value = 'Llegó incompleto';
    $('#ent-que', d).hidden = !mal;
    comentario.hidden = !mal && !pidio;
    escribir.hidden = mal || pidio;
    $('#ent-rot', d).textContent = mal ? 'Describe el problema' : 'Comentario';
    $('.error', d).textContent = '';
  }, d);
}

const mias = lista => { const V = mia(); return lista.filter(x => V.bodegas.includes(x.bodega) || x.quien === quien()); };
const vistoPor = x => x.vistos.map(c => S.E.personas.find(p => p.correo === c)?.nombre.split(' ')[0]).filter(Boolean).join(', ');

export function vistaEntregas() {
  const V = mia(), bodega = S.ver.eBodega || '', hechas = S.ver.eEstado === 'recibidas';
  const camino = mias(L.porRecibir(S.E, S.E.bodegas)), ya = mias(L.recibidas(S.E, S.E.bodegas));
  const lista = (hechas ? ya : camino).filter(x => !bodega || x.bodega === bodega);
  const pie = x => hechas
    ? `<span class="est ${x.cancelada ? '' : x.incidenteId ? 'r' : x.faltas ? 'a' : ''}">${x.cancelada ? 'Cancelada' : x.incidenteId ? 'Con problema' : x.faltas ? 'Llegó distinto' : x.revisado ? 'Llegó bien' : 'Recibido'}</span><small>${x.cancelada ? 'por' : 'recibió'} ${esc(x.recibio || '—')}${x.recibidaEn ? ' · ' + esc(fecha(x.recibidaEn)) : ''}</small>`
    : `<span class="est ${x.vistos.length ? '' : 'a'}">${x.vistos.length ? 'Visto por ' + esc(vistoPor(x)) : 'La bodega no lo ha visto'}</span>
       <button type="button" class="btn-linea mini" data-entrega="${x.clase}:${esc(x.id)}">${puede('mover') && V.bodegas.includes(x.bodega) ? 'Recibir' : 'Ver'}</button>
       ${x.clase === 'entrega' && L.puedeAvisar(S.E, yo()) ? `<button type="button" class="enlace" data-cancelar-entrega="${esc(x.id)}">Cancelar</button>` : ''}`;
  return `<div class="pantalla entregas">
    <div class="saludo"><div><h1>Entregas</h1><p class="frase">Lo que va para cada bodega, quién lo mandó y quién lo recibió.</p></div><div class="filtros">
      <span class="seg"><button type="button" data-e="camino" aria-pressed="${!hechas}">En camino (${camino.length})</button><button type="button" data-e="recibidas" aria-pressed="${hechas}">Recibidas</button></span>
      <select id="e-bodega" aria-label="Bodega">${opcion('', yo().bodegas ? 'Mis bodegas' : 'Todas las bodegas', bodega)}${V.bodegas.map(b => opcion(b, b, bodega)).join('')}</select>
      ${L.puedeAvisar(S.E, yo()) ? '<button type="button" class="btn" id="avisar-entrega">Avisar una entrega</button>' : ''}</div></div>
    <ul class="ent-lista">${lista.map(x => `<li><b class="ent-para">${esc(x.bodega)}</b>
      <div><button type="button" class="ent-abrir" data-detalle="${x.clase}:${esc(x.id)}">${esc(deDonde(x))} <i aria-hidden="true">›</i></button><span>${esc(contenido(x))}</span><small>${[x.quien ? `Lo mandó ${esc(x.quien)}` : '', x.fecha ? esc(fecha(x.fecha)) : '', x.llega && !hechas ? `llega ${esc(fecha(x.llega))}` : ''].filter(Boolean).join(' · ')}</small>
        ${x.comentario ? `<q>${esc(x.comentario)}</q>` : ''}${miniaturas(x.fotos)}
        ${x.incidenteId ? `<button type="button" class="enlace" data-ir-reporte="${esc(x.incidenteId)}">Ver el reporte →</button>` : ''}</div>
      <div class="ent-pie">${pie(x)}</div></li>`).join('') || `<li class="gris">${hechas ? 'Todavía no se ha recibido nada.' : 'No hay nada en camino.'}</li>`}</ul></div>`;
}

export function conectarEntregas() {
  al('[data-e]', 'click', ev => { S.ver.eEstado = ev.currentTarget.dataset.e; S.pintar(); });
  al('#e-bodega', 'change', ev => { S.ver.eBodega = ev.target.value; S.pintar(); });
  al('#avisar-entrega', 'click', avisarEntrega);
  al('[data-ir-reporte]', 'click', ev => { Object.assign(S.ver, { iSel: ev.currentTarget.dataset.irReporte, iEstado: 'todos', iBodega: '' }); location.hash = 'incidentes'; });
  verFotos($('#vista'));
  ponerFotos($('#vista'));
  al('[data-entrega]', 'click', ev => { const [clase, id] = ev.currentTarget.dataset.entrega.split(':'); abrirEntrega(clase, id); S.pintar(); });
  al('[data-detalle]', 'click', ev => { const [clase, id] = ev.currentTarget.dataset.detalle.split(':'); verEntrega(clase, id); S.pintar(); });
  al('[data-cancelar-entrega]', 'click', ev => {
    const id = ev.currentTarget.dataset.cancelarEntrega;
    dialogo('<h2>Cancelar este aviso</h2><p>La bodega deja de verlo como pendiente.</p>', 'Cancelar el aviso', async () => (await hacer('cancelarEntrega', { id })).error);
  });
}
