/* La barra de arriba: los menús se abren al pulsar (y al pasar el cursor, con una pausa para que no se abran
   sin querer); se cierran al pulsar fuera, con Escape o al salir con el teclado. En celular es una lista. */
(function () {
  var barra = document.querySelector('.nv'); if (!barra) return;
  var raiz = document.documentElement, hamb = barra.querySelector('.nv__hamb');
  var chico = matchMedia('(max-width:1000px)'), conCursor = matchMedia('(hover:hover) and (pointer:fine)');
  var grupos = Array.prototype.slice.call(barra.querySelectorAll('.nv__g')).filter(function (g) { return g.querySelector('button.nv__b'); });
  var reloj = null, abiertoPorCursor = 0;

  function cerrar(g) { g.classList.remove('abierto'); g.querySelector('.nv__b').setAttribute('aria-expanded', 'false'); }
  function abrir(g) {
    grupos.forEach(function (x) { if (x !== g) cerrar(x); });
    g.classList.add('abierto'); g.querySelector('.nv__b').setAttribute('aria-expanded', 'true');
  }
  function cerrarTodo() { clearTimeout(reloj); grupos.forEach(cerrar); }
  function menu(si) {
    barra.classList.toggle('nv--menu', si); raiz.classList.toggle('nv-abierto', si);
    hamb.setAttribute('aria-expanded', String(si)); hamb.setAttribute('aria-label', si ? 'Cerrar el menú' : 'Abrir el menú');
    if (!si) cerrarTodo();
  }

  grupos.forEach(function (g) {
    var boton = g.querySelector('.nv__b');
    boton.addEventListener('click', function () {
      clearTimeout(reloj);
      // si lo acaba de abrir el cursor, el clic no debe cerrarlo
      if (g.classList.contains('abierto') && Date.now() - abiertoPorCursor > 500) cerrar(g); else abrir(g);
    });
    g.addEventListener('mouseenter', function () {
      if (chico.matches || !conCursor.matches) return;
      clearTimeout(reloj);
      var yaHayOtro = grupos.some(function (x) { return x.classList.contains('abierto'); });
      reloj = setTimeout(function () { if (!g.classList.contains('abierto')) { abiertoPorCursor = Date.now(); abrir(g); } }, yaHayOtro ? 60 : 130);
    });
    g.addEventListener('mouseleave', function () {
      if (chico.matches || !conCursor.matches) return;
      clearTimeout(reloj);
      reloj = setTimeout(function () { if (!g.contains(document.activeElement) || document.activeElement === boton) cerrar(g); }, 220);
    });
    g.addEventListener('focusout', function (e) { if (!chico.matches && e.relatedTarget && !g.contains(e.relatedTarget)) cerrar(g); });
  });

  document.addEventListener('click', function (e) {
    if (!barra.contains(e.target)) { cerrarTodo(); if (chico.matches) menu(false); return; }
    if (e.target.closest('.nv__p a, .nv__movil a')) { cerrarTodo(); menu(false); }   // enlaces a la misma página
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var abierto = grupos.filter(function (g) { return g.classList.contains('abierto'); })[0];
    if (abierto) { var b = abierto.querySelector('.nv__b'); cerrar(abierto); b.focus(); return; }
    if (barra.classList.contains('nv--menu')) { menu(false); hamb.focus(); }
  });
  hamb.addEventListener('click', function () { menu(!barra.classList.contains('nv--menu')); });
  chico.addEventListener && chico.addEventListener('change', function () { menu(false); });
})();
