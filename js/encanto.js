/* Entrada de la portada: el visitante escribe el nombre de su negocio y ve el producto funcionando con él.
   Todo es de ejemplo y solo en el navegador; el nombre queda en la pestaña para llenar «Crea tu cuenta». */
(function () {
  var raiz = document.querySelector('.enc'); if (!raiz) return;
  var en = document.documentElement.lang === 'en';
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $$ = function (s, de) { return Array.prototype.slice.call((de || document).querySelectorAll(s)); };

  var T = en ? {
    ia: 'Answered by AI', tu: 'You send it with one tap', quote: 'Quote', accept: 'Accept', accepted: 'Accepted ✓',
    pay: 'Perfect. Here is our Yappy to pay.', hoy: 'Today', mensaje: 'Message', escribiendo: 'typing…', enLinea: 'online', recibo: 'Payment receipt', reciboSub: 'Yappy · today',
    hilo: [['Question', 'answered by the AI'], ['Quote', 'sent by you'], ['Accepted', 'by your customer'], ['Paid', 'confirmed by you']],
    hiloLibro: [['Arrives', 'by email'], ['Read', 'by the AI'], ['Matched', 'with your bank'], ['Ready', 'for your accountant']],
    tipos: {
      comida: ['Rosa Bakery', 'Hi! How much is a cake for 30 people?', 'Hi 😊 It is $85. When do you need it?', ['Saturday', 'Another date'], 'Cake for 30 people', '$85'],
      tienda: ['Luna Boutique', 'Do you have the blue shirt in M?', 'Yes, we have it in M. It is $18. Shall I set it aside?', ['Yes, please', 'Other colors'], 'Blue shirt, size M', '$18'],
      salud: ['Sonrisa Clinic', 'How much is a cleaning?', 'A cleaning is $35. Which day works for you?', ['Thursday', 'Another day'], 'Dental cleaning', '$35'],
      belleza: ['Amaya Salon', 'How much are gel nails?', 'Gel nails are $20. Which day would you like to come?', ['Friday', 'Another day'], 'Gel nails', '$20'],
      servicios: ['Tito Movers', 'How much to move one room?', 'From $80 depending on distance. From where to where?', ['Let me tell you', 'Talk to someone'], 'One-room move', '$80']
    },
    libro: [['📄', 'Power bill arrives by email', '$193.70'], ['✨', 'The AI reads it', 'Expense · Utilities'], ['🏦', 'Matched with your bank', 'Sep payment found'], ['✓', '42 of 43 transactions matched', 'You review 1'], ['📚', 'Books ready for your accountant', 'Sales tax report']]
  } : {
    ia: 'Respondió la IA', tu: 'La envías tú con un toque', quote: 'Cotización', accept: 'Aceptar', accepted: 'Aceptada ✓',
    pay: 'Perfecto. Te paso nuestro Yappy para el pago.', hoy: 'Hoy', mensaje: 'Mensaje', escribiendo: 'escribiendo…', enLinea: 'en línea', recibo: 'Comprobante de pago', reciboSub: 'Yappy · hoy',
    hilo: [['Pregunta', 'contestada por la IA'], ['Cotización', 'la envías tú'], ['Aceptada', 'por tu cliente'], ['Cobrada', 'la confirmas tú']],
    hiloLibro: [['Llega', 'a tu correo'], ['Leída', 'por la IA'], ['Cuadrada', 'con tu banco'], ['Lista', 'para tu contador']],
    tipos: {
      comida: ['Panadería Rosa', '¡Hola! ¿Cuánto sale un pastel para 30?', '¡Hola! 😊 Sale en $85. ¿Para cuándo lo quieres?', ['Para el sábado', 'Otra fecha'], 'Pastel para 30 personas', '$85'],
      tienda: ['Boutique Luna', '¿Tienen la camisa azul en talla M?', 'Sí, queda en M. Cuesta $18. ¿Te la aparto?', ['Apártamela', 'Ver colores'], 'Camisa azul, talla M', '$18'],
      salud: ['Clínica Sonrisa', '¿Cuánto cuesta una limpieza?', 'La limpieza cuesta $35. ¿Qué día te conviene?', ['El jueves', 'Otro día'], 'Limpieza dental', '$35'],
      belleza: ['Salón Amaya', '¿Cuánto salen las uñas en gel?', 'Las uñas en gel salen en $20. ¿Qué día quieres venir?', ['El viernes', 'Otro día'], 'Uñas en gel', '$20'],
      servicios: ['Mudanzas Tito', '¿Cuánto por mudar un cuarto?', 'Desde $80 según la distancia. ¿De dónde a dónde?', ['Te cuento', 'Hablar con alguien'], 'Mudanza de un cuarto', '$80']
    },
    libro: [['📄', 'Llega tu factura de luz al correo', '$193.70'], ['✨', 'La IA la lee', 'Gasto · Servicios'], ['🏦', 'La cuadra con tu banco', 'Pago encontrado'], ['✓', '42 de 43 movimientos cuadrados', 'Tú revisas 1'], ['📚', 'Libros listos para tu contador', 'Informe de ITBMS']]
  };

  var tipo = 'comida', sistema = 'canales', nombre = '', turno = 0, relojes = [], visible = true;
  try { nombre = sessionStorage.getItem('enlaza-negocio') || ''; } catch (_) {}
  var chat = document.getElementById('enc-chat'), hilo = $$('#enc-hilo li'), libro = document.getElementById('enc-libro');
  var tipos = Object.keys(T.tipos);

  function el(etiqueta, clase, texto) { var d = document.createElement(etiqueta); if (clase) d.className = clase; if (texto) d.textContent = texto; return d; }
  function parar() { relojes.forEach(clearTimeout); relojes = []; }
  function luego(ms, f) { if (quieto) return f(); relojes.push(setTimeout(f, ms)); }

  function titulo() {
    var n = nombre.trim() || T.tipos[tipo][0];
    $$('[data-enc-titulo]', raiz).forEach(function (x) { x.textContent = n; });
    $$('[data-enc-iniciales]', raiz).forEach(function (x) { x.textContent = n.split(/\s+/).slice(0, 2).map(function (p) { return p.charAt(0); }).join('').toUpperCase(); });
  }
  // el hilo: hasta qué nudo llegó la historia (-1 = ninguno)
  function hito(n, detalle) {
    var textos = sistema === 'canales' ? T.hilo : T.hiloLibro;
    hilo.forEach(function (li, i) {
      li.querySelector('b').textContent = textos[i][0];
      li.querySelector('small').textContent = i === n && detalle ? detalle : textos[i][1];
      li.classList.toggle('hecho', i <= n); li.classList.toggle('pasado', i < n); li.classList.toggle('ahora', i === n);
    });
  }
  function meter(nodo) { chat.appendChild(nodo); chat.scrollTop = chat.scrollHeight; return nodo; }
  var minuto = 41;
  // la hora de cada burbuja y, en las del cliente, los dos vistos azules
  function hora(d, lado) {
    var h = el('small', 'enc-m__hora');
    if (lado === 'cliente') h.appendChild(el('i', '', '✓✓'));
    h.appendChild(document.createTextNode('9:' + minuto));
    d.appendChild(h); return d;
  }
  function msg(lado, texto, etiqueta) {
    var d = el('div', 'enc-m enc-m--' + lado);
    if (etiqueta) d.appendChild(el('small', 'enc-m__de', etiqueta));
    d.appendChild(el('span', '', texto));
    return meter(hora(d, lado));
  }
  function escribiendo() { var d = el('div', 'enc-m enc-m--negocio enc-m--puntos'); for (var i = 0; i < 3; i++) d.appendChild(el('i')); return meter(d); }
  var estado = document.getElementById('enc-estado'), teclado = document.getElementById('enc-teclado'), mic = document.getElementById('enc-mic');
  teclado.dataset.vacio = T.mensaje;
  function barra(texto) { teclado.textContent = texto; mic.classList.toggle('enviar', !!texto); }

  function conversar() {
    var c = T.tipos[tipo], t = 0, yo = ++turno;
    function paso(ms, f) { t += ms; luego(t, function () { if (yo === turno) f(); }); }
    chat.textContent = ''; hito(-1); barra(''); estado.textContent = T.enLinea; minuto = 41;
    meter(el('div', 'enc-dia', T.hoy));
    var puntos;
    // el cliente teclea su pregunta y la manda
    if (!quieto) for (var k = 3; k <= c[1].length + 2; k += 3) (function (n) { paso(n === 3 ? 400 : 45, function () { barra(c[1].slice(0, n)); }); })(k);
    paso(260, function () { barra(''); msg('cliente', c[1]); });
    paso(700, function () { puntos = escribiendo(); estado.textContent = T.escribiendo; });
    paso(1100, function () {
      if (puntos) puntos.remove();
      estado.textContent = T.enLinea;
      var d = msg('negocio', c[2], T.ia), b = el('div', 'enc-m__botones');
      c[3].forEach(function (x) { b.appendChild(el('span', '', x)); });
      d.insertBefore(b, d.lastChild.nextSibling); chat.scrollTop = chat.scrollHeight; hito(0);
    });
    paso(1600, function () { minuto = 42; msg('cliente', c[3][0]); });
    paso(1200, function () {
      var d = el('div', 'enc-m enc-m--negocio enc-m--cot');
      d.appendChild(el('small', 'enc-m__de', T.tu));
      d.appendChild(el('b', '', T.quote));
      var fila = el('p'); fila.appendChild(el('span', '', c[4])); fila.appendChild(el('strong', '', c[5])); d.appendChild(fila);
      var bot = el('div', 'enc-m__botones'); bot.appendChild(el('span', '', T.accept)); d.appendChild(bot);
      meter(hora(d, 'negocio')); d.insertBefore(d.querySelector('.enc-m__hora'), bot); hito(1);
    });
    paso(1700, function () { minuto = 43; msg('cliente', T.accepted); hito(2); });
    paso(1100, function () { msg('negocio', T.pay, T.ia); });
    paso(1500, function () {
      var d = el('div', 'enc-m enc-m--cliente enc-m--foto'), r = el('div', 'enc-recibo');
      minuto = 45;
      r.appendChild(el('i', '', '✓')); r.appendChild(el('small', '', T.recibo)); r.appendChild(el('b', '', c[5])); r.appendChild(el('small', '', T.reciboSub));
      d.appendChild(r); meter(hora(d, 'cliente'));
    });
    paso(1200, function () {
      hito(3, c[5] + ' · ' + T.hilo[3][1]);
    });
    // sola, pasa al siguiente tipo de negocio; si el visitante ya eligió o escribió, se queda en el suyo
    if (!quieto && !fijo) paso(5200, function () {
      if (!visible) return conversar();
      elegirTipo(tipos[(tipos.indexOf(tipo) + 1) % tipos.length]);
    });
  }
  function contar() {
    var yo = ++turno; libro.textContent = ''; hito(-1); barra('');
    T.libro.forEach(function (p, i) {
      luego(350 + i * 900, function () {
        if (yo !== turno) return;
        var li = el('li'); li.appendChild(el('i', '', p[0]));
        var s = el('span'); s.appendChild(el('b', '', p[1])); s.appendChild(el('small', '', p[2])); li.appendChild(s); libro.appendChild(li); hito([0, 1, 2, 2, 3][i]);
      });
    });
  }
  function correr() { parar(); if (sistema === 'canales') conversar(); else contar(); }

  var fijo = false;
  function elegirTipo(v) {
    tipo = v;
    $$('[data-enc-tipo]', raiz).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.encTipo === v ? 'true' : 'false'); });
    titulo(); correr();
  }
  function elegirSistema(v) {
    sistema = v; raiz.dataset.enc = v;
    $$('[data-enc-sistema]', raiz).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.encSistema === v ? 'true' : 'false'); });
    $$('[data-enc-de]').forEach(function (x) { x.hidden = x.dataset.encDe !== v; });
    $$('a[data-enc-ir]').forEach(function (a) { a.href = (a.dataset.encIr || v) === 'cuentas' ? '/cuentas/#registro' : '/app/#registro'; });
    var pestana = document.querySelector('.enc-mira [data-sistema="' + v + '"]'); if (pestana) pestana.click();   // la demostración de abajo, del mismo sistema
    correr();
  }

  $$('[data-enc-tipo]', raiz).forEach(function (b) { b.addEventListener('click', function () { fijo = true; elegirTipo(b.dataset.encTipo); }); });
  $$('[data-enc-sistema]', raiz).forEach(function (b) { b.addEventListener('click', function () { elegirSistema(b.dataset.encSistema); }); });

  var campos = $$('[data-enc-nombre]');
  function escrito(valor, de) {
    nombre = valor.slice(0, 60); fijo = fijo || !!nombre.trim();
    campos.forEach(function (c) { if (c !== de) c.value = nombre; });
    try { sessionStorage.setItem('enlaza-negocio', nombre.trim()); } catch (_) {}
    titulo();
  }
  campos.forEach(function (c) { c.value = nombre; c.addEventListener('input', function () { escrito(c.value, c); }); });
  $$('[data-enc-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); f.querySelector('[data-enc-ir]').click(); });
    f.querySelector('input').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); f.querySelector('[data-enc-ir]').click(); } });
  });

  fijo = !!nombre.trim();
  if ('IntersectionObserver' in window) new IntersectionObserver(function (x) { visible = x[0].isIntersecting; }).observe(raiz);
  titulo();
  if (location.hash === '#cuentas') elegirSistema('cuentas'); else correr();
})();
