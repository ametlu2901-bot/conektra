/* «Entrar» y «Crear cuenta» desde la portada: abre la ventana aquí mismo (al crear, se elige el sistema). El código se baja solo al tocarlo;
   si no carga, se sigue a la cuenta como antes. */
(function () {
  var pide = null;
  function sistemaElegido(desde) {
    // en la página de Inventario todo abre Inventario (la barra de arriba viene marcada como Canales)
    if (/enlaza-inventario/.test(location.pathname)) return 'inventario';
    var con = desde.closest('[data-sistema]');
    return con ? con.dataset.sistema : 'canales';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-entrar], a.nv__crear, summary.barra__entrar, .mn__movil a[href="/app/"], .mn__movil a[href="/cuentas/"]');
    if (!b || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var crear = b.classList.contains('nv__crear');
    var sistema = b.getAttribute('href') === '/cuentas/' ? 'cuentas' : sistemaElegido(b);
    var menu = document.querySelector('.nv__hamb[aria-expanded="true"], .mn-boton[aria-expanded="true"]');
    if (menu) menu.click();
    pide = pide || import('/app/js/entrar.js?v=17');
    pide.then(function (m) { return m.abrir(sistema, crear ? 'crear' : 'entrar'); })
      .catch(function (err) { console.error('[entrar]', err); location.href = (sistema === 'cuentas' ? '/cuentas/' : sistema === 'inventario' ? '/inventario/' : '/app/') + (crear ? '#registro' : ''); });
  });
})();
