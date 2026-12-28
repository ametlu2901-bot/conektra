import { BASE, LENGUAJES, PERMISO, ENDPOINTS, GRUPOS, codigo, respuestaDe } from './referencia.js?v=1';

const $ = (s, en = document) => en.querySelector(s);
const $$ = (s, en = document) => [...en.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const porId = id => ENDPOINTS.find(e => e.id === id);

let lenguaje = 'curl';
try { lenguaje = localStorage.getItem('enlaza-lenguaje') || 'curl'; } catch (_) { /* sin almacenamiento */ }
if (!LENGUAJES.some(([id]) => id === lenguaje)) lenguaje = 'curl';

/** Color a comentarios, textos, números y palabras. Una sola pasada: nunca colorea dentro de un texto. */
const PARTES = /((?:^|(?<=\s))(?:\/\/|#)[^\n]*)|(@"(?:[^"]|"")*"|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`]*`)|\b(\d+(?:\.\d+)?)\b|\b(curl|const|await|import|using|class|static|void|var|new|true|false|null|True|False|None|echo|print)\b/g;
const pintar = t => {
  let salida = '', desde = 0;
  for (const m of t.matchAll(PARTES)) {
    const clase = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : 'p';
    salida += `${esc(t.slice(desde, m.index))}<span class="${clase}">${esc(m[0])}</span>`;
    desde = m.index + m[0].length;
  }
  return salida + esc(t.slice(desde));
};

const panel = ep => `<div class="codigo">
    <div class="tira"><div class="lenguajes" role="group" aria-label="Lenguaje">${LENGUAJES.map(([id, nombre]) => `<button type="button" data-lenguaje="${id}" aria-pressed="${id === lenguaje}">${nombre}</button>`).join('')}</div>
      <button type="button" class="copiar" data-copiar-codigo="${ep.id}">Copiar</button></div>
    <pre data-codigo="${ep.id}">${pintar(codigo(lenguaje, ep))}</pre></div>`;

const campos = ep => !ep.campos ? '' : `<h3>${ep.metodo === 'GET' ? 'Filtros (en la dirección)' : 'Lo que mandas'}</h3>
  <dl class="campos">${ep.campos.map(([n, tipo, req, texto]) => `<div><dt><code>${n}</code><small>${tipo}</small>${req === 'sí' ? '<em>obligatorio</em>' : req === 'no' ? '' : `<small>${req}</small>`}</dt><dd>${texto}</dd></div>`).join('')}</dl>`;

const bloque = ep => `<section class="punto" id="${ep.id}">
  <div class="explica">
    <h2>${ep.titulo}</h2>
    <p class="ruta"><b class="${ep.metodo.toLowerCase()}">${ep.metodo}</b><code>/v1${ep.ruta}</code></p>
    <p>${ep.texto}</p>
    <p class="permiso">Permiso: <b>${PERMISO[ep.permiso]}</b></p>
    ${campos(ep)}
    ${ep.errores ? `<h3>Puede fallar</h3><ul class="fallos">${ep.errores.map(([c, t]) => `<li><code>${c}</code> ${t}</li>`).join('')}</ul>` : ''}
  </div>
  <div class="muestra">${panel(ep)}
    <div class="codigo"><div class="tira"><span>Responde <b>${ep.estado}</b></span></div><pre>${pintar(respuestaDe(ep))}</pre></div>
  </div>
</section>`;

$('#base').textContent = BASE;
$('#referencia').innerHTML = GRUPOS.map(([, ids]) => ids.map(id => bloque(porId(id))).join('')).join('');

const enlace = ([id, texto]) => `<a href="#${id}">${texto}</a>`;
$('#indice').innerHTML = `<div><h4>Empezar</h4>${[['inicio', 'Qué es'], ['llaves', 'Tu llave'], ['ideas', 'Lo que conviene saber']].map(enlace).join('')}</div>
  ${GRUPOS.map(([g, ids]) => `<div><h4>${g}</h4>${ids.map(id => { const e = porId(id); return `<a href="#${id}"><b class="${e.metodo.toLowerCase()}">${e.metodo}</b>${e.titulo}</a>`; }).join('')}</div>`).join('')}
  <div><h4>Guías</h4>${[['caja', 'Conectar una caja'], ['archivos', 'Archivos listos'], ['errores', 'Errores'], ['limites', 'Límites'], ['ayuda', 'Que lo hagamos nosotros']].map(enlace).join('')}</div>`;

$('[data-suelto]').innerHTML = `<pre class="bloque">${pintar(`<?php
require 'enlaza.php';

$enlaza = new Enlaza(getenv('ENLAZA_LLAVE'));
$venta = $enlaza->vender('F-000123', [
    ['codigo' => 'CL-25', 'cantidad' => 3],
], ['bodega' => 'Casa Matriz']);

echo $venta['total'];`)}</pre>`;

async function copiar(texto, boton) {
  try { await navigator.clipboard.writeText(texto); boton.textContent = 'Copiado'; }
  catch (_) { boton.textContent = 'Selecciónalo'; }
  setTimeout(() => { boton.textContent = 'Copiar'; }, 1600);
}
document.addEventListener('click', ev => {
  const l = ev.target.closest('[data-lenguaje]');
  if (l) {
    const antes = l.getBoundingClientRect().top;      // al cambiar de lenguaje los bloques cambian de alto
    lenguaje = l.dataset.lenguaje;
    try { localStorage.setItem('enlaza-lenguaje', lenguaje); } catch (_) { /* sin almacenamiento */ }
    for (const b of $$('[data-lenguaje]')) b.setAttribute('aria-pressed', b.dataset.lenguaje === lenguaje);
    for (const p of $$('[data-codigo]')) p.innerHTML = pintar(codigo(lenguaje, porId(p.dataset.codigo)));
    scrollBy(0, l.getBoundingClientRect().top - antes);
    return;
  }
  const c = ev.target.closest('[data-copiar-codigo]');
  if (c) return copiar(codigo(lenguaje, porId(c.dataset.copiarCodigo)), c);
  const d = ev.target.closest('[data-copiar-de]');
  if (d) return copiar($('#' + d.dataset.copiarDe).textContent, d);
  if (ev.target.closest('#ver-menu')) $('#ver-menu').setAttribute('aria-expanded', document.body.classList.toggle('con-menu'));
  else if (ev.target.closest('.indice a') || !ev.target.closest('.indice')) { document.body.classList.remove('con-menu'); $('#ver-menu').setAttribute('aria-expanded', 'false'); }
});

// marca en el índice la parte que se está leyendo
const enlaces = new Map($$('.indice a').map(a => [a.hash.slice(1), a]));
const ojo = new IntersectionObserver(vistas => {
  for (const v of vistas) if (v.isIntersecting) {
    for (const a of enlaces.values()) a.removeAttribute('aria-current');
    enlaces.get(v.target.id)?.setAttribute('aria-current', 'true');
  }
}, { rootMargin: '-15% 0px -75% 0px' });
for (const id of enlaces.keys()) { const s = document.getElementById(id); if (s) ojo.observe(s); }
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
