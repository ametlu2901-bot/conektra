/* Portada: las pestañas (producto y «conoce cada parte») y el recorrido que avanza solo. */
(function () {
  var $$ = function (s, de) { return Array.prototype.slice.call((de || document).querySelectorAll(s)); };
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pestanas(lista, alElegir) {
    var tabs = $$('[role=tab]', lista);
    function elegir(t, foco) {
      tabs.forEach(function (x) {
        var si = x === t; x.setAttribute('aria-selected', String(si)); x.tabIndex = si ? 0 : -1;
        var p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !si;
      });
      if (foco) t.focus();
      // la pestaña elegida queda a la vista cuando la fila se desliza (celular)
      var a = t.offsetLeft - lista.offsetLeft; if (a < lista.scrollLeft || a + t.offsetWidth > lista.scrollLeft + lista.clientWidth) lista.scrollLeft = a - 8;
      if (alElegir) alElegir(t);
      dispatchEvent(new Event('resize'));   // lo que dibuja líneas vuelve a medir
    }
    tabs.forEach(function (t, k) {
      t.addEventListener('click', function () { elegir(t); });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? k + 1 : e.key === 'ArrowLeft' ? k - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
        if (n === null) return;
        e.preventDefault(); elegir(tabs[(n + tabs.length) % tabs.length], true);
      });
    });
    return elegir;
  }

  // el recorrido: avanza solo hasta que la persona toca un paso
  var paso = 0, solo = !quieto, visible = true, reloj = null;
  var vistas = $$('.pi-vista');
  function actual() { return vistas.filter(function (v) { return !v.hidden; })[0]; }
  function pintar(n) {
    var v = actual(); if (!v) return;
    paso = n;
    $$('[data-paso]', v).forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === n)); b.parentNode.classList.toggle('hecho', i < n); });
    $$('[data-nota]', v).forEach(function (x, i) { x.classList.toggle('activa', i === n); });
  }
  function andar() {
    clearInterval(reloj);
    if (solo) reloj = setInterval(function () { if (visible && !document.hidden) pintar((paso + 1) % 4); }, 2800);
  }
  vistas.forEach(function (v) {
    $$('[data-paso]', v).forEach(function (b) {
      b.addEventListener('click', function () { solo = false; clearInterval(reloj); pintar(Number(b.dataset.paso)); });
    });
  });
  var cambio = document.querySelector('.pi-cambio');
  if (cambio) pestanas(cambio, function () { pintar(0); andar(); });
  var producto = document.querySelector('.pi-producto');
  if (producto && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(producto);
  andar();

  // «conoce cada parte»: un enlace a una sección guardada en otra pestaña la abre
  var lista = document.querySelector('.pi-pestanas');
  if (!lista) return;
  var elegirDetalle = pestanas(lista);
  function irA(id, suave) {
    var destino = id && document.getElementById(id), panel = destino && destino.closest('.pi-panel');
    if (!panel) return false;
    elegirDetalle(document.getElementById(panel.getAttribute('aria-labelledby')));
    destino.scrollIntoView({ block: 'start', behavior: suave && !quieto ? 'smooth' : 'auto' });
    return true;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"], a[href^="/#"]');
    if (!a) return;
    var id = a.getAttribute('href').split('#')[1];
    if (irA(id, true)) { e.preventDefault(); history.replaceState(null, '', '#' + id); }
  });
  addEventListener('hashchange', function () { irA(location.hash.slice(1), true); });
  addEventListener('load', function () { irA(location.hash.slice(1)); });
})();
