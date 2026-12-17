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
  function porHash(e) {
    var m = /^#precios-(canales|cuentas|combo)$/.exec(location.hash);
    if (!m || !precios) return;
    elegirPrecios(m[1]);
    var b = document.querySelector('.barra'), y = precios.getBoundingClientRect().top + scrollY - (b ? b.offsetHeight : 0) - 24;
    scrollTo({ top: Math.max(0, y), behavior: e && e.type === 'hashchange' ? 'smooth' : 'instant' });
    document.documentElement.classList.remove('menu-abierto'); if (b) b.classList.remove('barra--menu');
  }
  porHash(); addEventListener('load', function () { setTimeout(porHash, 0); }); addEventListener('hashchange', porHash);
  // el menú «Entrar» se cierra al tocar fuera o con Esc
  var entrar = document.querySelector('.entrar-menu');
  if (entrar) {
    document.addEventListener('click', function (e) { if (entrar.open && !entrar.contains(e.target)) entrar.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && entrar.open) { entrar.open = false; entrar.querySelector('summary').focus(); } });
  }
  // el teléfono del bot con IA: conversaciones que pasan solas mientras se ve
  var hiloIA = document.getElementById('hilo-ia'), campoIA = document.getElementById('campo-ia');
  if (hiloIA && campoIA) {
    var CHARLA = [
      ['buenas tienen pan sin gluten?? y hasta q hora abren hoy', 'Hola 😊 Sí, los viernes y sábados hacemos pan sin gluten ($3.50). Hoy abrimos hasta las 7:00 p. m.'],
      ['necesito un pastel para 30 personas el sabado, cuanto sale', 'Un pastel para 30 personas sale en $85. ¿De qué sabor lo quieres? Te mando la cotización para que la apruebes.'],
      ['aceptan yappy?', '¡Sí! Aceptamos Yappy, transferencia y efectivo.'],
      ['quiero hablar con alguien xfa', 'Claro, ya le aviso al equipo. En un momento te escribe una persona.']
    ];
    var n = 0, reloj = null, corriendo = false, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var burbuja = function (t, cls) {
      var d = document.createElement('div'); d.className = 'm ' + cls; d.textContent = t;
      var h = document.createElement('small'); h.textContent = '9:41'; d.appendChild(h); hiloIA.appendChild(d);
      while (hiloIA.children.length > 6) hiloIA.removeChild(hiloIA.firstChild);
      return d;
    };
    var vuelta = function () {
      if (!corriendo) return;
      var par = CHARLA[n % CHARLA.length]; n++;
      var k = 0; campoIA.textContent = ''; campoIA.classList.add('activo');
      var paso = function () {
        if (!corriendo) return;
        campoIA.textContent = par[0].slice(0, ++k); campoIA.scrollLeft = campoIA.scrollWidth;   // como un campo de verdad: se ve lo último que se escribe
        if (k < par[0].length) { reloj = setTimeout(paso, 28); return; }
        reloj = setTimeout(function () {
          campoIA.textContent = 'Mensaje'; campoIA.classList.remove('activo'); burbuja(par[0], 'm--in');
          var e = burbuja('escribiendo…', 'm--out m--esc');
          reloj = setTimeout(function () { e.remove(); burbuja(par[1], 'm--out m--ia'); reloj = setTimeout(vuelta, 2600); }, 1100);
        }, 450);
      };
      paso();
    };
    burbuja(CHARLA[2][0], 'm--in'); burbuja(CHARLA[2][1], 'm--out m--ia'); campoIA.textContent = 'Mensaje';
    if (!quieto && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var ve = es[0].isIntersecting;
        if (ve && !corriendo) { corriendo = true; reloj = setTimeout(vuelta, 700); }
        if (!ve && corriendo) { corriendo = false; clearTimeout(reloj); campoIA.textContent = 'Mensaje'; campoIA.classList.remove('activo'); }
      }, { threshold: .35 }).observe(hiloIA);
    }
  }
})();
