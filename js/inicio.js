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

  // la demostración corta: avanza sola hasta que la persona toca un paso
  var paso = 0, solo = !quieto, visible = true, reloj = null, DURA = [3000, 3600, 4000, 5000];
  var vistas = $$('.pi-vista');
  var verDemo = document.querySelector('.pi-demo');
  function actual() { return vistas.filter(function (v) { return !v.hidden; })[0]; }
  function pintar(n) {
    var v = actual(); if (!v) return;
    paso = n;
    v.classList.add('vivo');
    v.classList.remove('andando'); void v.offsetWidth; v.classList.toggle('andando', solo && visible);
    v.style.setProperty('--dura', DURA[n] + 'ms');
    $$('[data-paso]', v).forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === n)); b.parentNode.classList.toggle('hecho', i < n); });
    $$('[data-m]', v).forEach(function (x) { x.classList.toggle('esta', Number(x.dataset.m) <= n); });
    $$('[data-solo]', v).forEach(function (x) { x.classList.toggle('esta', Number(x.dataset.solo) === n); });
  }
  function andar() {
    clearTimeout(reloj);
    if (!solo || !visible) return;
    reloj = setTimeout(function () { if (!document.hidden) pintar((paso + 1) % 4); andar(); }, DURA[paso]);
  }
  vistas.forEach(function (v) {
    $$('[data-paso]', v).forEach(function (b) {
      b.addEventListener('click', function () { solo = false; clearTimeout(reloj); pintar(Number(b.dataset.paso)); });
    });
  });
  var cambio = document.querySelector('.pi-cambio');
  if (cambio) pestanas(cambio, function () {
    if (verDemo && actual()) verDemo.setAttribute('href', actual().dataset.demo);
    solo = !quieto;
    pintar(quieto ? 3 : 0); andar();
  });
  var producto = document.querySelector('.pi-producto');
  if (producto && 'IntersectionObserver' in window) new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting; if (visible) pintar(paso); andar();
  }).observe(producto);
  pintar(quieto ? 3 : 0); andar();

  // razones: cambia sola mientras se ve, hasta que la persona elige una (en celular no se mueve sola)
  var rz = document.querySelector('.rz');
  if (rz) {
    var razones = $$('.rz-item', rz), cual = 0, rzSolo = !quieto && !matchMedia('(max-width: 900px)').matches, rzVisible = false, rzEncima = false, rzReloj = null;
    var abrirRazon = function (i) {
      cual = i;
      razones.forEach(function (b, k) { b.setAttribute('aria-expanded', String(k === i)); document.getElementById(b.getAttribute('aria-controls')).hidden = k !== i; });
    };
    var rzAndar = function () {
      clearTimeout(rzReloj); rz.classList.remove('andando');
      if (!rzSolo || !rzVisible || rzEncima) return;
      void rz.offsetWidth; rz.classList.add('andando');
      rzReloj = setTimeout(function () { abrirRazon((cual + 1) % razones.length); rzAndar(); }, 6000);
    };
    razones.forEach(function (b, i) { b.addEventListener('click', function () { rzSolo = false; abrirRazon(i); rzAndar(); }); });
    var grid = rz.querySelector('.rz-grid');
    grid.addEventListener('pointerenter', function () { rzEncima = true; rzAndar(); });
    grid.addEventListener('pointerleave', function () { rzEncima = false; rzAndar(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { rzVisible = es[0].isIntersecting; rzAndar(); }, { threshold: .4 }).observe(grid);
  }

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

/* repaso en celular (dic 2026): pestañas de los dos sistemas, puntos para deslizar y pie plegado. css/inicio.css */
(function () {
  if (!window.matchMedia || !matchMedia('(max-width: 700px)').matches) return;
  // tocar la demostración la abre a pantalla completa
  document.addEventListener('click', function (e) {
    var canales = e.target.closest('#demo-mira .demo-vivo'), cuentas = e.target.closest('#demo-mira .hero-cuentas');
    if (!canales && !cuentas) return;
    e.preventDefault(); e.stopPropagation(); location.href = canales ? '/app/#demo' : '/cuentas/#demo';
  }, true);
  var dos = document.querySelector('.home-sistemas');
  if (dos) {
    var cajas = [].slice.call(dos.querySelectorAll('.home-sistema'));
    var barra = document.createElement('div'); barra.className = 'mv-tabs'; barra.setAttribute('role', 'tablist');
    var elegir = function (i) {
      cajas.forEach(function (c, k) { if (k === i) { c.removeAttribute('data-mv-oculto'); c.classList.add('visto'); c.style.opacity = 1; c.style.transform = 'none'; } else c.setAttribute('data-mv-oculto', ''); });
      [].forEach.call(barra.children, function (b, k) { b.setAttribute('aria-selected', String(k === i)); });
    };
    cajas.forEach(function (c, i) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
      b.textContent = c.querySelector('h3').textContent; b.setAttribute('data-mv', /--cuentas/.test(c.className) ? 'cuentas' : 'canales');
      b.addEventListener('click', function () { elegir(i); }); barra.appendChild(b);
    });
    dos.parentNode.insertBefore(barra, dos); elegir(0);
  }
  [].forEach.call(document.querySelectorAll('.planes'), function (fila) {
    var hijos = [].slice.call(fila.children), puntos = document.createElement('div');
    puntos.className = 'mv-puntos'; puntos.setAttribute('aria-hidden', 'true');
    hijos.forEach(function () { puntos.appendChild(document.createElement('i')); });
    fila.parentNode.insertBefore(puntos, fila.nextSibling);
    var marcar = function () {
      var medio = fila.scrollLeft + fila.clientWidth / 2, mejor = 0, d = 1e9;
      hijos.forEach(function (h, k) { var x = Math.abs(h.offsetLeft - fila.offsetLeft + h.offsetWidth / 2 - medio); if (x < d) { d = x; mejor = k; } });
      [].forEach.call(puntos.children, function (p, k) { p.className = k === mejor ? 'activo' : ''; });
    };
    fila.addEventListener('scroll', marcar, { passive: true }); marcar();
    // en los planes se empieza por el recomendado (cuando la fila ya se ve y mide algo)
    var rec = fila.querySelector('.plan--dest');
    if (rec && window.IntersectionObserver) {
      var ojo = new IntersectionObserver(function (v) {
        if (!v[0].isIntersecting) return;
        ojo.disconnect(); fila.scrollLeft = rec.offsetLeft - fila.offsetLeft - (fila.clientWidth - rec.offsetWidth) / 2; marcar();
      }, { rootMargin: '200px 0px' });
      ojo.observe(fila);
    }
  });
  [].forEach.call(document.querySelectorAll('.pie__grid > div:not(.pie__marca)'), function (col) {
    var t = col.firstElementChild; if (!t) return;
    col.classList.add('mv-pliega'); t.setAttribute('role', 'button'); t.tabIndex = 0; t.setAttribute('aria-expanded', 'false');
    var abrir = function () { var si = col.classList.toggle('abierto'); t.setAttribute('aria-expanded', String(si)); };
    t.addEventListener('click', abrir);
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  });
})();
