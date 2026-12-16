/* Recorrido guiado por Enlaza Cuentas: ilumina cada parte de la pantalla con una explicación corta.
   Vive fuera de <body> (la app redibuja el body entero en cada cambio), así no se borra a mitad del recorrido.
   Uso: iniciarRecorrido(pasos, { ir }) — cada paso: { titulo, texto, sel?, ruta? }.
     sel: el elemento a iluminar (si no existe o no se ve, la explicación sale al centro).
     ruta: la pantalla donde está (se cambia sola con ir(ruta)). */
let capa = null;

export function recorridoAbierto() { return !!capa; }

export function iniciarRecorrido(pasos, { ir = () => {}, alTerminar = () => {} } = {}) {
  cerrar();
  let n = 0;
  capa = document.createElement('div');
  capa.className = 'rc';
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.setAttribute('aria-label', 'Recorrido por Enlaza Cuentas');
  capa.innerHTML = `<div class="rc__luz" aria-hidden="true"></div><div class="rc__tip" tabindex="-1">
    <div class="rc__cab"><span class="rc__paso"></span><button type="button" class="rc__x" data-rc="saltar" aria-label="Salir del recorrido">✕</button></div>
    <h3 class="rc__titulo"></h3><p class="rc__texto"></p>
    <div class="rc__pie"><span class="rc__puntos" aria-hidden="true"></span><span class="rc__btns">
      <button type="button" class="btn btn--suave btn--mini" data-rc="atras">Atrás</button><button type="button" class="btn btn--tinta btn--mini" data-rc="siguiente">Siguiente</button></span></div></div>`;
  document.documentElement.appendChild(capa);
  const luz = capa.querySelector('.rc__luz'), tip = capa.querySelector('.rc__tip');

  const objetivo = () => {
    const sel = pasos[n].sel;
    if (!sel) return null;
    const el = document.querySelector(sel);
    if (!el) return null;
    let r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === 'hidden') return null;   // escondido (p. ej. el menú en el celular)
    if (r.top < 70 || r.bottom > innerHeight - 20) { el.scrollIntoView({ block: 'center' }); r = el.getBoundingClientRect(); }
    return r.bottom > 0 && r.top < innerHeight ? el : null;
  };

  function colocar() {
    if (!capa) return;
    const el = objetivo();
    const m = 8, ancho = Math.min(340, innerWidth - 24);
    tip.style.width = ancho + 'px';
    if (!el) {
      capa.classList.add('rc--centro');
      luz.style.cssText = 'top:50%;left:50%;width:0;height:0';
      tip.style.left = Math.round((innerWidth - ancho) / 2) + 'px';
      tip.style.top = Math.round(Math.max(16, (innerHeight - tip.offsetHeight) / 2)) + 'px';
      return;
    }
    capa.classList.remove('rc--centro');
    let r = el.getBoundingClientRect();
    // si está fuera de la vista, se lleva a la vista primero
    if (r.top < 70 || r.bottom > innerHeight - 20) { el.scrollIntoView({ block: 'center' }); r = el.getBoundingClientRect(); }
    luz.style.cssText = `top:${r.top - m}px;left:${r.left - m}px;width:${r.width + m * 2}px;height:${r.height + m * 2}px`;
    const alto = tip.offsetHeight, hueco = 14;
    let top, left;
    if (r.right + hueco + ancho < innerWidth - 12 && r.width < innerWidth * 0.45) {           // a la derecha (menú, botones)
      left = r.right + hueco; top = Math.min(Math.max(12, r.top + r.height / 2 - alto / 2), innerHeight - alto - 12);
    } else if (r.bottom + hueco + alto < innerHeight - 12) {                                     // abajo
      top = r.bottom + hueco; left = Math.min(Math.max(12, r.left + r.width / 2 - ancho / 2), innerWidth - ancho - 12);
    } else if (r.top - hueco - alto > 12) {                                                      // arriba
      top = r.top - hueco - alto; left = Math.min(Math.max(12, r.left + r.width / 2 - ancho / 2), innerWidth - ancho - 12);
    } else {                                                                                      // a la izquierda
      left = Math.max(12, r.left - hueco - ancho); top = Math.min(Math.max(12, r.top), innerHeight - alto - 12);
    }
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
  }

  function mostrar() {
    const p = pasos[n];
    capa.querySelector('.rc__paso').textContent = `${n + 1} de ${pasos.length}`;
    capa.querySelector('.rc__titulo').textContent = p.titulo;
    capa.querySelector('.rc__texto').textContent = p.texto;
    capa.querySelector('.rc__puntos').innerHTML = pasos.map((_, k) => `<i class="${k === n ? 'si' : ''}"></i>`).join('');
    capa.querySelector('[data-rc="atras"]').hidden = n === 0;
    capa.querySelector('[data-rc="siguiente"]').textContent = n === 0 ? 'Empezar' : n === pasos.length - 1 ? 'Terminar' : 'Siguiente';
    if (p.ruta && location.hash !== '#/' + p.ruta) ir(p.ruta);
    // la app redibuja al cambiar de pantalla: se coloca cuando ya está dibujada
    requestAnimationFrame(() => { colocar(); setTimeout(colocar, 260); });
    capa.querySelector('[data-rc="siguiente"]').focus({ preventScroll: true });
  }

  const mover = d => { const k = n + d; if (k < 0) return; if (k >= pasos.length) return terminar(); n = k; mostrar(); };
  function terminar() { cerrar(); alTerminar(); }
  capa.addEventListener('click', e => {
    const a = e.target.closest('[data-rc]')?.dataset.rc;
    if (a === 'siguiente') mover(1); else if (a === 'atras') mover(-1); else if (a === 'saltar') terminar();
  });
  const teclas = e => {
    if (!capa) return;
    if (e.key === 'Escape') terminar();
    else if (e.key === 'ArrowRight') mover(1);
    else if (e.key === 'ArrowLeft') mover(-1);
  };
  const reubicar = () => colocar();
  addEventListener('keydown', teclas);
  addEventListener('resize', reubicar);
  addEventListener('scroll', reubicar, true);
  // si la app redibuja (llega una venta en vivo, cambia el guardado…), se vuelve a colocar
  const obs = new MutationObserver(() => requestAnimationFrame(colocar));
  obs.observe(document.body, { childList: true });
  capa._limpiar = () => { removeEventListener('keydown', teclas); removeEventListener('resize', reubicar); removeEventListener('scroll', reubicar, true); obs.disconnect(); };
  mostrar();
}

function cerrar() {
  if (!capa) return;
  capa._limpiar?.();
  capa.remove();
  capa = null;
}
