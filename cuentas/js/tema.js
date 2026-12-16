/* Enlaza Cuentas — el tema (claro u oscuro) se pone antes de dibujar la página, para que no parpadee.
   «sistema» sigue al teléfono o la computadora. Se guarda en este navegador (localStorage «cuadre-tema»). */
(function () {
  var preferido; try { preferido = localStorage.getItem('cuadre-tema') || 'claro'; } catch (e) { preferido = 'claro'; }
  var oscuroSistema = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function aplicar(p) {
    var oscuro = p === 'oscuro' || (p === 'sistema' && oscuroSistema && oscuroSistema.matches);
    var raiz = document.documentElement;
    raiz.classList.add('cu-cambiando-tema');
    raiz.setAttribute('data-tema', oscuro ? 'oscuro' : 'claro');
    var meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', oscuro ? '#111714' : '#f7f8fb');
    setTimeout(function () { raiz.classList.remove('cu-cambiando-tema'); }, 50);
  }
  aplicar(preferido);
  if (oscuroSistema && oscuroSistema.addEventListener) oscuroSistema.addEventListener('change', function () { var p; try { p = localStorage.getItem('cuadre-tema'); } catch (e) {} if (p === 'sistema') aplicar(p); });
  window.cuadreTema = { actual: function () { try { return localStorage.getItem('cuadre-tema') || 'claro'; } catch (e) { return 'claro'; } },
    poner: function (p) { try { localStorage.setItem('cuadre-tema', p); } catch (e) {} aplicar(p); } };
})();
