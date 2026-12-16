/* Portada: las pestañas de los dos sistemas (inicio y precios). Con flechas del teclado también. */
(function () {
  function grupo(lista) {
    var tabs = Array.prototype.slice.call(lista.querySelectorAll('[role=tab]'));
    function elegir(t, foco) {
      tabs.forEach(function (x) {
        var si = x === t; x.setAttribute('aria-selected', si ? 'true' : 'false'); x.tabIndex = si ? 0 : -1;
        var p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !si;
      });
      if (foco) t.focus();
    }
    tabs.forEach(function (t, k) {
      t.addEventListener('click', function () { elegir(t); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); elegir(tabs[(k + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true); }
      });
    });
    return function (sistema) { var t = tabs.filter(function (x) { return x.getAttribute('data-sistema') === sistema; })[0]; if (t) elegir(t); };
  }
  var inicio = document.querySelector('.hero__visual .hero-tabs'), precios = document.querySelector('.precios-tabs');
  var elegirInicio = inicio ? grupo(inicio) : function () {}, elegirPrecios = precios ? grupo(precios) : function () {};
  // «Ver planes» de Enlaza Cuentas abre su pestaña de precios; los enlaces a #cuentas muestran su pestaña en el inicio
  Array.prototype.forEach.call(document.querySelectorAll('[data-abrir-precios]'), function (a) {
    a.addEventListener('click', function () { elegirPrecios(a.getAttribute('data-abrir-precios')); });
  });
  if (location.hash === '#cuentas') elegirInicio('cuentas');
  // el menú «Entrar» se cierra al tocar fuera o con Esc
  var entrar = document.querySelector('.entrar-menu');
  if (entrar) {
    document.addEventListener('click', function (e) { if (entrar.open && !entrar.contains(e.target)) entrar.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && entrar.open) { entrar.open = false; entrar.querySelector('summary').focus(); } });
  }
})();
