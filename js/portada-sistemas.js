/* Portada: las dos pestañas del inicio (Enlaza canales y Enlaza Cuentas). Con flechas del teclado también. */
(function () {
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.hero-tabs [role=tab]'));
  if (!tabs.length) return;
  function elegir(t, foco) {
    tabs.forEach(function (x) {
      var si = x === t; x.setAttribute('aria-selected', si ? 'true' : 'false'); x.tabIndex = si ? 0 : -1;
      var p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !si;
    });
    document.querySelector('.hero__visual').setAttribute('data-sistema', t.getAttribute('data-sistema'));
    if (foco) t.focus();
  }
  tabs.forEach(function (t, k) {
    t.addEventListener('click', function () { elegir(t); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); elegir(tabs[(k + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true); }
    });
  });
  // los enlaces a #cuentas (menú, pie) muestran también la pestaña de Enlaza Cuentas
  if (location.hash === '#cuentas') elegir(tabs[1]);
})();
