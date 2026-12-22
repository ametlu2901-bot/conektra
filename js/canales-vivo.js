// Portada, «Todos tus canales»: un mensaje viaja por la línea de su canal y entra arriba en la bandeja.
(function () {
  var hub = document.querySelector('.hub--vivo'); if (!hub) return;
  var svg = hub.querySelector('.hub__lineas'), lista = hub.querySelector('.hub__lista'), bandeja = hub.querySelector('.hub__bandeja');
  var tarjetas = Array.prototype.slice.call(hub.querySelectorAll('.hub__c')), cuenta = hub.querySelector('[data-sin]');
  var cola = Array.prototype.slice.call(hub.querySelector('.hub__cola').content.children);
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rutas = {}, turno = 0, reloj = null, visible = false, elegido = '';
  var NS = 'http://www.w3.org/2000/svg';
  function nodo(tag, clase) { var e = document.createElementNS(NS, tag); e.setAttribute('class', clase); svg.appendChild(e); return e; }
  // las líneas salen de donde estén las tarjetas y llegan al borde de la bandeja
  function trazar() {
    var r = svg.getBoundingClientRect(), b = bandeja.getBoundingClientRect(); if (!r.width) return;
    var fy = b.top + b.height / 2 - r.top;
    tarjetas.forEach(function (t) {
      var c = t.getBoundingClientRect(), y = c.top + c.height / 2 - r.top, id = t.dataset.c;
      if (!rutas[id]) rutas[id] = nodo('path', 'hub__l');
      rutas[id].setAttribute('d', 'M0,' + y + ' C' + r.width * .55 + ',' + y + ' ' + r.width * .45 + ',' + fy + ' ' + r.width + ',' + fy);
    });
  }
  function contar() { cuenta.textContent = lista.querySelectorAll('[data-estado="nuevo"],[data-estado="tu"],[data-estado="cobro"]').length; }
  function viajar(canal, listo) {
    var ruta = rutas[canal]; if (!ruta || !ruta.getTotalLength || !svg.getBoundingClientRect().width) return listo();
    var punto = nodo('circle', 'hub__punto'), largo = ruta.getTotalLength(), inicio = null; punto.setAttribute('r', 6);
    ruta.classList.add('activa');
    requestAnimationFrame(function paso(t) {
      inicio = inicio || t; var k = Math.min(1, (t - inicio) / 850), p = ruta.getPointAtLength(largo * k * k * (3 - 2 * k));
      punto.setAttribute('cx', p.x); punto.setAttribute('cy', p.y);
      if (k < 1) return requestAnimationFrame(paso);
      punto.remove(); ruta.classList.remove('activa'); listo();
    });
  }
  function siguiente() {
    var fila = null;
    for (var i = 0; i < cola.length && !fila; i++) {
      var c = cola[turno++ % cola.length];
      if (elegido && c.dataset.c !== elegido) continue;
      var primera = lista.firstElementChild;
      if (!primera || primera.dataset.id !== c.dataset.id) fila = c;
    }
    if (!fila) return;
    var tarjeta = hub.querySelector('.hub__c[data-c="' + fila.dataset.c + '"]');
    tarjeta.classList.add('envia');
    viajar(fila.dataset.c, function () {
      tarjeta.classList.remove('envia');
      var vieja = lista.querySelector('[data-id="' + fila.dataset.id + '"]'); if (vieja) vieja.remove();
      var n = fila.cloneNode(true); n.dataset.estado = 'nuevo'; n.classList.add('entra'); lista.insertBefore(n, lista.firstChild);
      while (lista.children.length > 4) lista.lastElementChild.remove();
      contar();
      setTimeout(function () { n.dataset.estado = n.dataset.fin; contar(); }, 1300);
    });
  }
  function parar() { clearInterval(reloj); reloj = null; }
  function andar() { parar(); if (!quieto && visible && !document.hidden) reloj = setInterval(siguiente, 3200); }
  tarjetas.forEach(function (t) {
    t.addEventListener('click', function () {
      elegido = elegido === t.dataset.c ? '' : t.dataset.c;
      tarjetas.forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.c === elegido ? 'true' : 'false'); });
      if (elegido) { hub.dataset.sel = elegido; siguiente(); andar(); } else delete hub.dataset.sel;
    });
  });
  trazar(); addEventListener('resize', trazar); addEventListener('load', trazar);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(trazar);
  document.addEventListener('visibilitychange', andar);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    var antes = visible; visible = es[es.length - 1].isIntersecting; trazar();
    if (visible && !antes) { if (!quieto) setTimeout(siguiente, 500); andar(); } else if (!visible) parar();
  }, { threshold: .35 }).observe(hub);
})();
