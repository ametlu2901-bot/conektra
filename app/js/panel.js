// La forma de computadora: una barra lateral con todo lo de fuera de la pantalla (crear, buscar, avisos, las
// secciones, sus vistas, los canales, la cuenta) y el resto del ancho y del alto para trabajar. Sin barra de arriba.
// Su estilo está en css/panel.css. El celular no pasa por aquí.

const OSCUROS = [['claro', 'Claro'], ['azul', 'Azul noche'], ['carbon', 'Negro carbón'], ['gris', 'Gris suave']];
const CLAVE_NOCHE = 'enlaza-noche';

/** Cuál de los tres oscuros se usa (solo cambia algo en computadora y en modo oscuro). */
export function nocheGuardada() {
  try { const n = localStorage.getItem(CLAVE_NOCHE); if (OSCUROS.some(o => o[0] === n && n !== 'claro')) return n; } catch { /* sin almacenamiento */ }
  return 'azul';
}

const svg = (trazo, clase = '') => `<svg${clase ? ` class="${clase}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${trazo}</svg>`;
const FLECHA = svg('<path d="m9 6 6 6-6 6"/>', 'pn-flecha');
const REDONDO = svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>');
const LUNA = svg('<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>', 'pn-luna');
const SOL = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>', 'pn-sol');
// los dos anillos de Enlaza, como en Inventario (el de adelante pasa por encima del de atrás)
const ANILLOS = '<svg class="pn-logo" viewBox="9 9 30 30" aria-hidden="true" shape-rendering="geometricPrecision"><mask id="pn-cruce" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><rect width="48" height="48" fill="#fff"/><path d="M27.5 24A8.5 8.5 0 0 1 19 32.5" fill="none" stroke="#000" stroke-width="7.6"/></mask><g transform="rotate(-35 24 24)" fill="none" stroke-width="4.4"><circle class="pn-anillo-1" cx="19" cy="24" r="8.5"/><circle class="pn-anillo-2" cx="29" cy="24" r="8.5" mask="url(#pn-cruce)"/></g></svg>';

// qué grupo está abierto: al cambiar de sección se abre el suyo; después manda lo que toque la persona
let abierto = '', ultima = null;

function opcion(it, ruta) {
  const aqui = it.r === ruta;
  const cuenta = it.n ? `<em class="${it.tono ? `pn-n--${it.tono}` : ''}" title="${it.nTitulo ?? ''}">${it.n > 99 ? '99+' : it.n}</em>` : '<em></em>';
  if (!it.sub?.length) return `<a href="#/${it.r}" title="${it.t}"${aqui ? ' aria-current="page"' : ''}>${it.icono}<span>${it.t}</span>${cuenta}</a>`;
  const esta = abierto === it.r;
  return `<div class="pn-g${esta ? ' abierto' : ''}${aqui ? ' actual' : ''}" data-pn-g="${it.r}">
    <button type="button" class="pn-cabeza" aria-expanded="${esta}" title="${it.t}">${it.icono}<span>${it.t}</span>${cuenta}${FLECHA}</button>
    <div class="pn-hijos">${it.sub.map(([id, t, icono, href, marcada]) => `<a href="${href}" data-pn-sub="${it.r}:${id}"${aqui && marcada ? ' aria-current="page"' : ''}>${icono}<span>${t}</span></a>`).join('')}</div></div>`;
}

/** La pantalla completa en computadora. `d` trae ya armado lo que depende del negocio. */
export function marco(d) {
  if (d.ruta !== ultima) abierto = ultima = d.ruta;
  const oscuro = document.documentElement.dataset.tema === 'oscuro', elegido = oscuro ? nocheGuardada() : 'claro';
  return `<div class="portal pn" data-pn="${d.ruta}">
    <aside class="pn-lado" id="lado" aria-label="Menú">
      <div class="pn-cab"><a class="pn-marca" href="#/inicio" title="Inicio">${ANILLOS}<span><small>ENLAZA</small><b>Canales<i>.</i></b></span></a>
        <button type="button" id="plegar" title="Contraer o abrir el menú" aria-label="Contraer o abrir el menú">${REDONDO}</button></div>
      <div class="pn-accion">
        ${d.puedeCrear ? `<button type="button" class="pn-crear" id="pn-crear" title="Crear">${d.iconoMas}<span>Crear</span></button>` : ''}
        ${d.botones}
      </div>
      <nav class="pn-menu" aria-label="Secciones">${d.secciones.map(it => opcion(it, d.ruta)).join('')}</nav>
      ${d.canales}
      ${d.extra ? `<div class="pn-extra">${d.extra}</div>` : ''}
      <div class="pn-pie">
        <div class="pn-cuenta"><div class="lado__negocio">${d.persona}</div>${d.cuenta}</div>
        <button type="button" class="arriba__ico" id="pn-apariencia" title="Apariencia" aria-label="Apariencia" aria-expanded="false" aria-controls="pn-temas">${oscuro ? SOL : LUNA}</button>
        <div class="pn-temas" id="pn-temas" role="radiogroup" aria-label="Apariencia" hidden>${OSCUROS.map(([k, t]) => `<button type="button" role="radio" data-apariencia="${k}" aria-checked="${k === elegido}"><i aria-hidden="true"></i>${t}</button>`).join('')}</div>
        ${d.ayuda}
      </div>
    </aside>
    <div class="principal">
      ${d.bandas}
      <main class="vista" id="vista">${d.contenido}</main>
    </div>
  </div>`;
}

/** Los toques propios de esta forma. `elegir(seccion, vista)` deja puesta la vista y vuelve a dibujar;
 *  `apariencia(clave)` pone claro o uno de los tres oscuros. */
export function conectar({ elegir, apariencia }) {
  const raiz = document.querySelector('.portal.pn');
  if (!raiz) return;
  const todos = sel => [...raiz.querySelectorAll(sel)];

  todos('.pn-cabeza').forEach(b => b.addEventListener('click', () => {
    const g = b.parentElement, cual = g.dataset.pnG;
    // con el menú encogido no hay sitio para las vistas: se va directo a la sección
    if (document.body.classList.contains('lado-mini')) { location.hash = '#/' + cual; return; }
    abierto = abierto === cual ? '' : cual;
    todos('.pn-g').forEach(x => {
      const si = x.dataset.pnG === abierto;
      x.classList.toggle('abierto', si);
      x.querySelector('.pn-cabeza').setAttribute('aria-expanded', si);
    });
  }));

  todos('[data-pn-sub]').forEach(a => a.addEventListener('click', e => {
    const [seccion, vista] = a.dataset.pnSub.split(':');
    e.preventDefault();
    elegir(seccion, vista, a.getAttribute('href'));
  }));

  const boton = raiz.querySelector('#pn-apariencia'), caja = raiz.querySelector('#pn-temas');
  const abrir = si => { caja.hidden = !si; boton.setAttribute('aria-expanded', String(si)); };
  boton.addEventListener('click', () => abrir(caja.hidden));
  todos('[data-apariencia]').forEach(o => o.addEventListener('click', () => {
    const clave = o.dataset.apariencia;
    if (clave !== 'claro') try { localStorage.setItem(CLAVE_NOCHE, clave); } catch { /* dura hasta recargar */ }
    todos('[data-apariencia]').forEach(x => x.setAttribute('aria-checked', String(x === o)));
    boton.innerHTML = clave === 'claro' ? LUNA : SOL;
    abrir(false);
    apariencia(clave);
  }));
  // se escuchan en la propia pantalla: al redibujar se van con ella y no se acumulan
  raiz.addEventListener('click', e => { if (!caja.hidden && !e.target.closest('#pn-temas, #pn-apariencia')) abrir(false); });
  raiz.addEventListener('keydown', e => { if (e.key === 'Escape') abrir(false); });
}
