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
    var b = document.querySelector('.nv, .barra'), y = precios.getBoundingClientRect().top + scrollY - (b ? b.offsetHeight : 0) - 24;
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
      ['hi do u have gluten free bread?? and until what time are you open today', 'Hi 😊 Yes, on Fridays and Saturdays we make gluten-free bread ($3.50). Today we\'re open until 7:00 p.m.'],
      ['i need a cake for 30 people on saturday, how much is it', 'A cake for 30 people is $85. What flavor would you like? I\'ll send you the quote for you to approve.'],
      ['aceptan yappy?', 'Yes! We accept Yappy, transfer and cash.'],
      ['i want to talk to someone pls', 'Sure, I\'ll let the team know. A person will write to you in a moment.']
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
  // Prueba gratis: línea de tiempo 0 h -> 24 h + comparador Antes / Después + recibo vivo
  var pr2 = document.querySelector('[data-pr2]');
  if (pr2) {
    var PASOS_PR2 = [
      {
        hora: '12:00 a.m. · In 10 minutes',
        reloj: '00:00 h',
        titulo: 'You connect your channel and turn on your bot',
        desc: 'You connect your WhatsApp Business or your website chat, load your prices and frequent answers, and the bot starts replying instantly.',
        chip: 'Bot activated on WhatsApp',
        pie: 'No card · 24 real hours',
        pct: '8%'
      },
      {
        hora: '9:30 a.m. · During the morning',
        reloj: '09:30 h',
        titulo: 'You serve in order and quote with a button',
        desc: 'Every conversation arrives with its record. The bot answers the usual questions and you send quotes ready for the customer to accept in the chat.',
        chip: '3 cotizaciones enviadas',
        pie: '3 quotes being followed up',
        pct: '40%'
      },
      {
        hora: '6:00 p.m. · As the afternoon ends',
        reloj: '18:00 h',
        titulo: 'You get paid directly by Yappy without chasing anyone',
        desc: 'When they accept, your payment methods go out. The receipt stays on the payment and you confirm it when you see the money in your bank.',
        chip: '$85.00 collected by Yappy',
        pie: 'Collected today: $85.00 · $0 commission',
        pct: '72%'
      },
      {
        hora: '12:00 a.m. · At the end of the day',
        reloj: '24:00 h',
        titulo: 'You look at the result and decide without risk',
        desc: 'We email you before it ends. If it works for you, you choose a plan and carry on; if not, your account is paused and your data is kept.',
        chip: 'Day completed · No automatic charge',
        pie: 'Total cobrado al finalizar: $0.00',
        pct: '100%'
      }
    ];
    var ANTES_PR2 = {
      hora: 'Any day without Enlaza',
      reloj: 'No order',
      titulo: 'Lost chats and uncontrolled payments',
      desc: 'New messages bury the ones still waiting for a reply, you build prices by hand in the chat and waste time looking for payment screenshots in the bank.',
      chip: 'No record or follow-up',
      pie: 'Hours lost every day'
    };
    var nodes = Array.prototype.slice.call(pr2.querySelectorAll('.pr2-node'));
    var rows = Array.prototype.slice.call(pr2.querySelectorAll('.pr2-row[data-pr2-step]'));
    var rail = pr2.querySelector('.pr2-rail');
    var recibo = pr2.querySelector('[data-pr2-recibo]');
    var rowsBox = pr2.querySelector('[data-pr2-rows]');
    var antesBox = pr2.querySelector('[data-pr2-antes]');
    var cmps = Array.prototype.slice.call(pr2.querySelectorAll('[data-pr2-mode]'));
    var elHora = pr2.querySelector('[data-pr2-hora]');
    var elTit = pr2.querySelector('[data-pr2-titulo]');
    var elDesc = pr2.querySelector('[data-pr2-desc]');
    var elChip = pr2.querySelector('[data-pr2-chip]');
    var elRcab = pr2.querySelector('[data-pr2-rcab]');
    var elReloj = pr2.querySelector('[data-pr2-reloj]');
    var elPieLbl = pr2.querySelector('[data-pr2-pie-lbl]');
    var elPieVal = pr2.querySelector('[data-pr2-pie-val]');
    var pasoActual = 0, modoAntes = false, timerPr2 = null, tocado = false;

    function pintar() {
      var d = modoAntes ? ANTES_PR2 : PASOS_PR2[pasoActual];
      if (elHora) { elHora.textContent = d.hora; elHora.classList.toggle('antes', modoAntes); }
      if (elTit) elTit.textContent = d.titulo;
      if (elDesc) elDesc.textContent = d.desc;
      if (elChip) {
        elChip.classList.toggle('antes', modoAntes);
        var sp = elChip.querySelector('span'); if (sp) sp.textContent = d.chip;
      }
      if (elReloj) elReloj.textContent = d.reloj;
      if (elRcab) elRcab.textContent = modoAntes ? 'A day without Enlaza' : 'Summary of your first day';
      if (elPieLbl) elPieLbl.textContent = modoAntes ? 'Result of the day' : 'Trial status';
      if (elPieVal) elPieVal.textContent = d.pie;
      if (recibo) recibo.classList.toggle('is-antes', modoAntes);
      if (rowsBox) rowsBox.hidden = modoAntes;
      if (antesBox) antesBox.hidden = !modoAntes;
      if (rail) rail.style.setProperty('--pr2-p', PASOS_PR2[pasoActual].pct);
      nodes.forEach(function (n, k) {
        n.classList.toggle('activa', !modoAntes && k === pasoActual);
        n.classList.toggle('pasado', !modoAntes && k < pasoActual);
        n.setAttribute('aria-selected', String(!modoAntes && k === pasoActual));
        n.tabIndex = k === pasoActual ? 0 : -1;
      });
      rows.forEach(function (r, k) {
        r.classList.toggle('activa', k === pasoActual);
        r.classList.toggle('futuro', k > pasoActual);
      });
      cmps.forEach(function (c) {
        var es = c.getAttribute('data-pr2-mode') === (modoAntes ? 'antes' : 'despues');
        c.classList.toggle('activa', es);
        c.setAttribute('aria-pressed', String(es));
      });
    }

    function elegirPaso(n, foco) {
      pasoActual = n;
      modoAntes = false;
      pintar();
      if (foco && nodes[n]) nodes[n].focus();
    }

    nodes.forEach(function (n, k) {
      n.addEventListener('click', function () { tocado = true; clearInterval(timerPr2); elegirPaso(k); });
      n.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault(); tocado = true; clearInterval(timerPr2);
          elegirPaso((k + (e.key === 'ArrowRight' ? 1 : nodes.length - 1)) % nodes.length, true);
        }
      });
    });
    rows.forEach(function (r, k) {
      r.addEventListener('click', function () { tocado = true; clearInterval(timerPr2); elegirPaso(k); });
    });
    cmps.forEach(function (c) {
      c.addEventListener('click', function () {
        tocado = true; clearInterval(timerPr2);
        modoAntes = c.getAttribute('data-pr2-mode') === 'antes';
        pintar();
      });
    });

    pintar();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var ve = es[0].isIntersecting;
        if (ve && !tocado && !timerPr2) {
          timerPr2 = setInterval(function () { if (!modoAntes) { pasoActual = (pasoActual + 1) % PASOS_PR2.length; pintar(); } }, 4500);
        } else if (!ve && timerPr2) {
          clearInterval(timerPr2); timerPr2 = null;
        }
      }, { threshold: .35 }).observe(pr2);
    }
  }
})();
