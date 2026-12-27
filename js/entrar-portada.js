/* «Entrar» desde la portada: abre el inicio de sesión aquí mismo. El código se baja solo al tocarlo;
   si no carga, se sigue a la cuenta como antes. */
(function () {
  var pide = null;
  function sistemaElegido(desde) {
    var con = desde.closest('[data-sistema]');
    if (con) return con.dataset.sistema;
    return 'canales';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-entrar], summary.barra__entrar, .mn__movil a[href="/app/"], .mn__movil a[href="/cuentas/"]');
    if (!b || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var sistema = b.getAttribute('href') === '/cuentas/' ? 'cuentas' : sistemaElegido(b);
    var menu = document.querySelector('.nv__hamb[aria-expanded="true"], .mn-boton[aria-expanded="true"]');
    if (menu) menu.click();
    pide = pide || import('/app/js/entrar.js?v=12');
    pide.then(function (m) { return m.abrir(sistema); })
      .catch(function (err) { console.error('[entrar]', err); location.href = sistema === 'cuentas' ? '/cuentas/' : '/app/'; });
  });
})();
