/* «Entrar» desde la portada: abre el inicio de sesión aquí mismo. El código se baja solo al tocarlo;
   si no carga, se sigue a la cuenta como antes. */
(function () {
  var pide = null;
  function sistemaElegido() {
    var b = document.querySelector('[data-enc-sistema][aria-pressed="true"]');
    return b ? b.dataset.encSistema : 'canales';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-entrar], summary.barra__entrar, .mn__movil a[href="/app/"], .mn__movil a[href="/cuentas/"]');
    if (!b || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var enMenu = b.closest('.mn__movil');
    var sistema = !enMenu ? sistemaElegido() : b.getAttribute('href') === '/cuentas/' ? 'cuentas' : 'canales';
    var menu = document.querySelector('.mn-boton[aria-expanded="true"]');
    if (menu) menu.click();
    pide = pide || import('/app/js/entrar.js?v=5');
    pide.then(function (m) { return m.abrir(sistema); })
      .catch(function (err) { console.error('[entrar]', err); location.href = sistema === 'cuentas' ? '/cuentas/' : '/app/'; });
  });
})();
