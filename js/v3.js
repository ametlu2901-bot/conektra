/* Enlaza Studio 3.0 — interacciones de la portada */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fino = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Menú del celular
  const boton = $('#hamburguesa');
  const cerrar = () => { document.body.classList.remove('menu-abierto'); boton.setAttribute('aria-expanded', 'false'); };
  if (boton) boton.addEventListener('click', () => boton.setAttribute('aria-expanded', String(document.body.classList.toggle('menu-abierto'))));
  $$('#menu a').forEach(a => a.addEventListener('click', cerrar));

  // Aparición al hacer scroll
  const obs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
  }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  $$('[data-revelar]').forEach(el => obs.observe(el));

  // Cabecera con fondo al bajar, panel que se endereza y línea del proceso
  const cab = $('#cab');
  const app = $('.app');
  const pasos = $('#pasos');
  const listaPasos = pasos ? $$('.paso', pasos) : [];
  let pendiente = false;
  const alBajar = () => {
    pendiente = false;
    if (cab) cab.classList.toggle('llena', scrollY > 20);
    // ¿la cabecera está encima de una sección oscura?
    const debajo = cab && document.elementsFromPoint(innerWidth / 2, 40).find(el => !cab.contains(el));
    if (cab) cab.classList.toggle('cab--oscura', !!(debajo && debajo.closest('.sec--oscura, .final, .pie')));
    if (app && !quieto) {
      const r = app.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, 1 - (r.top - innerHeight * .25) / (innerHeight * .6)));
      app.style.setProperty('--inclina', (10 * (1 - t)).toFixed(2) + 'deg');
      app.style.setProperty('--escala', (.97 + .03 * t).toFixed(4));
    }
    if (pasos) {
      const r = pasos.getBoundingClientRect();
      const avance = quieto ? 1 : Math.min(1, Math.max(0, (innerHeight * .8 - r.top) / (r.height * .7 + innerHeight * .2)));
      pasos.style.setProperty('--avance', (avance * 100).toFixed(1) + '%');
      listaPasos.forEach((p, j) => p.classList.toggle('pasado', avance >= j / (listaPasos.length - 1) - .02));
    }
  };
  addEventListener('scroll', () => { if (!pendiente) { pendiente = true; requestAnimationFrame(alBajar); } }, { passive: true });
  addEventListener('resize', alBajar);
  alBajar();

  // Actividad en vivo del panel: la última fila sube arriba como nueva
  const actividad = $('#actividad');
  if (actividad && !quieto) {
    let visible = false;
    const horas = $$('.act time', actividad).map(t => t.textContent);  // las horas quedan fijas por posición
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(actividad);
    setInterval(() => {
      if (!visible || document.hidden) return;
      const ultima = actividad.lastElementChild;
      $$('.act', actividad).forEach(a => a.classList.remove('nuevo'));
      actividad.prepend(ultima);
      ultima.classList.add('nuevo');
      $$('.act time', actividad).forEach((t, j) => { t.textContent = horas[j]; });
    }, 3200);
  }

  // Soluciones: el texto avanza y la vista fija cambia
  const items = $$('.sol__item');
  const vistas = $$('.sol__vista');
  const indice = $$('.sol__indice a');
  const activar = n => {
    items.forEach((it, j) => it.classList.toggle('activo', j === n));
    vistas.forEach((v, j) => v.classList.toggle('activo', j === n));
    indice.forEach((a, j) => a.classList.toggle('activo', j === n));
  };
  if (items.length) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) activar(+e.target.dataset.sol); }), { rootMargin: '-45% 0px -45% 0px' });
    items.forEach(it => io.observe(it));
  }

  // Campo de partículas (portada y cierre): trazos cortos que giran alrededor de un centro y esquivan el cursor
  const campo = (canvas, opts) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const colores = opts.colores;
    let w, h, dpr, puntos = [], raton = { x: -9999, y: -9999 }, corriendo = false, t0 = performance.now();
    const crear = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(opts.max, (w * h) / opts.densidad));
      const cx = w / 2, cy = h * opts.centroY;
      puntos = Array.from({ length: n }, () => {
        const ang = Math.random() * Math.PI * 2;
        const rad = opts.radioMin + Math.pow(Math.random(), .8) * Math.max(w, h) * .62;
        return { ang, rad, cx, cy, vel: (Math.random() * .5 + .5) * opts.vel * (rad < 300 ? 1.4 : 1), largo: 2 + Math.random() * 4.5,
                 color: colores[Math.floor(Math.random() * colores.length)], alfa: opts.alfa ? opts.alfa[0] + Math.random() * (opts.alfa[1] - opts.alfa[0]) : .25 + Math.random() * .6, dx: 0, dy: 0 };
      });
    };
    const dibujar = (ahora) => {
      const dt = Math.min(50, ahora - t0); t0 = ahora;
      ctx.clearRect(0, 0, w, h);
      for (const p of puntos) {
        if (!quieto) p.ang += p.vel * dt * .00006;
        let x = p.cx + Math.cos(p.ang) * p.rad, y = p.cy + Math.sin(p.ang) * p.rad * .78;
        const ddx = x - raton.x, ddy = y - raton.y, d2 = ddx * ddx + ddy * ddy;
        const empuje = d2 < 16000 ? (1 - d2 / 16000) * 26 : 0;
        const d = Math.sqrt(d2) || 1;
        p.dx += ((ddx / d) * empuje - p.dx) * .08; p.dy += ((ddy / d) * empuje - p.dy) * .08;
        x += p.dx; y += p.dy;
        const rot = Math.atan2(y - p.cy, x - p.cx);
        ctx.strokeStyle = p.color; ctx.globalAlpha = p.alfa; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - Math.cos(rot) * p.largo, y - Math.sin(rot) * p.largo); ctx.lineTo(x + Math.cos(rot) * p.largo, y + Math.sin(rot) * p.largo); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (corriendo) requestAnimationFrame(dibujar);
    };
    crear();
    addEventListener('resize', () => { crear(); if (!corriendo) dibujar(performance.now()); });
    if (fino) {
      const zona = canvas.parentElement;
      zona.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); raton.x = e.clientX - r.left; raton.y = e.clientY - r.top; });
      zona.addEventListener('pointerleave', () => { raton.x = raton.y = -9999; });
    }
    if (quieto) { dibujar(performance.now()); return; }
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !corriendo) { corriendo = true; t0 = performance.now(); requestAnimationFrame(dibujar); }
      else if (!e.isIntersecting) corriendo = false;
    }).observe(canvas);
  };
  campo($('#campo'), { colores: ['#36c98a', '#1f9e66', '#a8e6c3'], densidad: 7000, max: 220, centroY: .36, radioMin: 340, vel: .7, alfa: [.12, .38] });
  campo($('#campo-final'), { colores: ['#36c98a', '#a8e6c3', '#1f9e66'], densidad: 3200, max: 380, centroY: .5, radioMin: 220, vel: .8 });

  // Sin botones repetidos: los del menú se esconden mientras se ven los de la portada
  const botonesHero = $('.hero__botones');
  if (botonesHero && cab) {
    cab.classList.add('sin-botones');
    new IntersectionObserver(([e]) => cab.classList.toggle('sin-botones', e.isIntersecting), { rootMargin: '-72px 0px 0px 0px' }).observe(botonesHero);
  }

  // Red de conexiones detrás del título: nodos que flotan, líneas cuando se acercan, mensajes que viajan por las
  // líneas y el cursor como un nodo más que se enlaza con los cercanos
  const red = $('#red');
  if (red) {
    const ctx = red.getContext('2d'), zona = red.parentElement;
    const tonos = ['#1f9a68', '#36c98a', '#7fd3c6', '#e9cf8f', '#0b2a20'];
    let w = 0, h = 0, nodos = [], viajes = [], raton = null, andando = false, ultimo = performance.now();
    const ENLACE = 150;
    const medir = () => {
      const dpr = Math.min(2, devicePixelRatio || 1); w = zona.clientWidth; h = zona.clientHeight;
      red.width = w * dpr; red.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(95, Math.max(26, (w * h) / 16000)));
      nodos = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22, r: 1.4 + Math.random() * 1.8,
        color: tonos[Math.floor(Math.random() * tonos.length)], fase: Math.random() * 6.28 }));
      viajes = [];
    };
    const dibujar = (ahora) => {
      const dt = Math.min(40, ahora - ultimo); ultimo = ahora;
      ctx.clearRect(0, 0, w, h);
      if (!quieto) for (const n of nodos) {
        n.x += n.vx * dt * .06; n.y += n.vy * dt * .06;
        if (n.x < -20) n.x = w + 20; else if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20; else if (n.y > h + 20) n.y = -20;
      }
      // líneas entre nodos cercanos
      const pares = [];
      for (let i = 0; i < nodos.length; i++) for (let j = i + 1; j < nodos.length; j++) {
        const a = nodos[i], b = nodos[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < ENLACE) { const f = 1 - d / ENLACE; ctx.strokeStyle = `rgba(31,154,104,${(f * .32).toFixed(3)})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); pares.push([a, b]); }
      }
      // el cursor se enlaza con lo que tiene cerca
      if (raton) for (const n of nodos) {
        const d = Math.hypot(n.x - raton.x, n.y - raton.y);
        if (d < 190) { ctx.strokeStyle = `rgba(54,201,138,${((1 - d / 190) * .55).toFixed(3)})`; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(raton.x, raton.y); ctx.lineTo(n.x, n.y); ctx.stroke(); }
      }
      // de vez en cuando sale un mensaje por una línea
      if (!quieto && pares.length && viajes.length < 6 && Math.random() < .035) {
        const [a, b] = pares[Math.floor(Math.random() * pares.length)];
        viajes.push(Math.random() < .5 ? { a, b, t: 0 } : { a: b, b: a, t: 0 });
      }
      for (const v of viajes) {
        v.t += dt / 900;
        const x = v.a.x + (v.b.x - v.a.x) * v.t, y = v.a.y + (v.b.y - v.a.y) * v.t;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
        g.addColorStop(0, 'rgba(54,201,138,.9)'); g.addColorStop(1, 'rgba(54,201,138,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 6.29); ctx.fill();
        if (v.t >= 1) v.b.latido = 1;
      }
      viajes = viajes.filter(v => v.t < 1);
      // nodos (el que recibe un mensaje late un momento)
      for (const n of nodos) {
        const lat = n.latido || 0;
        if (lat) { ctx.strokeStyle = `rgba(54,201,138,${(lat * .6).toFixed(3)})`; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(n.x, n.y, n.r + (1 - lat) * 12, 0, 6.29); ctx.stroke(); n.latido = Math.max(0, lat - dt / 600); }
        ctx.fillStyle = n.color; ctx.globalAlpha = .75 + Math.sin(ahora / 900 + n.fase) * .2;
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
      }
      if (andando) requestAnimationFrame(dibujar);
    };
    medir(); addEventListener('resize', () => { medir(); if (!andando) dibujar(performance.now()); });
    if (fino) {
      zona.addEventListener('pointermove', e => { const r = red.getBoundingClientRect(); raton = { x: e.clientX - r.left, y: e.clientY - r.top }; }, { passive: true });
      zona.addEventListener('pointerleave', () => { raton = null; });
    }
    if (quieto) dibujar(performance.now());
    else new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !andando) { andando = true; ultimo = performance.now(); requestAnimationFrame(dibujar); }
      else if (!e.isIntersecting) andando = false;
    }).observe(red);
  }

  // Lazo, el león: se queda asomado sobre la franja mientras ves la portada. Mira a los lados, parpadea, mueve las
  // orejas y sigue el cursor. Cuando bajas por la página se esconde detrás de la franja; cuando vuelves, sale a saludar.
  const mascota = $('#mascota'), leon = $('#leon');
  if (mascota && leon) {
    const cabeza = $('#leon-cabeza'), pupilas = [...leon.querySelectorAll('.leon__pupila')];
    const dormir = ms => new Promise(r => setTimeout(r, ms));
    const azar = (a, b) => a + Math.random() * (b - a);
    let raton = null, arriba = false, visita = false, turno = 0;
    const subir = (p, agarra) => { leon.style.transform = `translateY(${p}%)`; leon.classList.toggle('agarra', !!agarra); arriba = p < 100; };
    const girar = (gr, x = 0) => { cabeza.style.transform = `translateX(${x}px) rotate(${gr}deg)`; };
    const mirar = (dx, dy) => { for (const p of pupilas) p.style.transform = `translate(${dx}px, ${dy}px)`; };
    const parpadear = async () => { leon.classList.add('parpadea'); await dormir(110); leon.classList.remove('parpadea'); };
    const orejas = async () => { leon.classList.remove('orejas'); void leon.offsetWidth; leon.classList.add('orejas'); await dormir(950); leon.classList.remove('orejas'); };
    const mirarRaton = () => {
      if (!raton) return mirar(0, 0);
      const r = leon.getBoundingClientRect(), k = r.width / 220;
      const cx = r.left + 110 * k, cy = r.top + 104 * k, a = Math.atan2(raton.y - cy, raton.x - cx);
      const d = Math.min(4.5, Math.hypot(raton.x - cx, raton.y - cy) / 50);
      mirar(+(Math.cos(a) * d).toFixed(2), +(Math.sin(a) * d).toFixed(2));
      girar(Math.max(-8, Math.min(8, (raton.x - cx) / 60)));
    };
    if (quieto) { subir(0, true); }
    else {
      // ¿la portada está a la vista? (el león en la mitad de abajo de la pantalla) → afuera; si bajaste → escondido
      const enPortada = () => { const r = mascota.getBoundingClientRect(); return r.top > innerHeight * .22 && r.top < innerHeight; };
      const saludar = async () => {
        const mio = ++turno;
        subir(0, true); girar(0); mirar(0, 0); leon.classList.add('feliz');
        await dormir(650); if (mio !== turno) return;
        await orejas(); leon.classList.remove('feliz');
      };
      const esconder = () => { turno++; leon.classList.remove('feliz'); mirar(0, 3); girar(0); subir(102); };
      const revisar = () => { const ver = enPortada(); if (ver && !arriba) saludar(); else if (!ver && arriba) esconder(); };
      addEventListener('scroll', revisar, { passive: true });
      addEventListener('resize', revisar);
      setTimeout(revisar, 900);
      if (fino) addEventListener('pointermove', e => { raton = { x: e.clientX, y: e.clientY }; if (arriba && visita) mirarRaton(); }, { passive: true });
      // mientras está afuera, no se queda quieto: mira a los lados, parpadea, mueve las orejas y te busca con la mirada
      const vivir = async () => {
        for (;;) {
          await dormir(azar(1800, 3600));
          if (!arriba || visita || document.hidden) continue;
          const r = Math.random(), mio = turno;
          if (r < .3) { mirar(-4.5, 1); girar(-9, -6); await dormir(azar(900, 1300)); if (mio !== turno || visita) continue;
                        mirar(4.5, 1); girar(9, 6); await dormir(azar(900, 1300)); if (mio !== turno || visita) continue; girar(0); mirar(0, 0); }
          else if (r < .5) { await parpadear(); await dormir(250); await parpadear(); }
          else if (r < .65) { await orejas(); }
          else if (r < .85) { mirarRaton(); await dormir(azar(1200, 1800)); if (mio === turno && !visita) { girar(0); mirar(0, 0); } }
          else { girar(-12, -10); mirar(-3, -2); await dormir(900); await parpadear(); if (mio === turno && !visita) { girar(0); mirar(0, 0); } }
        }
      };
      vivir();
      // si le pasas el mouse, te mira contento; si le haces clic, salta
      leon.addEventListener('pointerenter', () => { if (!arriba) return; visita = true; leon.classList.add('feliz'); mirarRaton(); orejas(); });
      leon.addEventListener('pointerleave', () => { visita = false; leon.classList.remove('feliz'); });
      leon.addEventListener('click', async () => {
        if (!arriba) return;
        leon.classList.add('feliz'); subir(-8, true); await dormir(220); subir(0, true); await orejas(); if (!visita) leon.classList.remove('feliz');
      });
    }
  }

  // Rejilla que se enciende: cada cuadrito por donde pasa el cursor se pinta con un color de la marca y se apaga solo
  const luces = $('#luces');
  if (luces && fino && !quieto) {
    const ctx = luces.getContext('2d'), zona = luces.parentElement, LADO = 14;
    const tonos = ['54,201,138', '31,154,104', '127,211,198', '233,207,143', '168,230,195'];
    const vivas = new Map(); let w = 0, h = 0, andando = false;
    const medir = () => { const dpr = Math.min(2, devicePixelRatio || 1); w = zona.clientWidth; h = zona.clientHeight;
      luces.width = w * dpr; luces.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    medir(); addEventListener('resize', medir);
    const encender = (cx, cy, fuerza) => { const k = cx + ',' + cy, v = vivas.get(k);
      if (v) v.vida = Math.max(v.vida, fuerza); else vivas.set(k, { cx, cy, vida: fuerza, tono: tonos[Math.floor(Math.random() * tonos.length)] }); };
    const pintar = () => {
      ctx.clearRect(0, 0, w, h);
      for (const [k, c] of vivas) {
        c.vida -= .022; if (c.vida <= 0) { vivas.delete(k); continue; }
        ctx.fillStyle = `rgba(${c.tono},${(c.vida * .55).toFixed(3)})`; ctx.fillRect(c.cx * LADO + 1, c.cy * LADO + 1, LADO - 1, LADO - 1);
      }
      if (vivas.size) requestAnimationFrame(pintar); else andando = false;
    };
    // solo el cuadrito bajo el cursor; si el cursor va rápido, se encienden los del camino, uno detrás de otro (sin saltos)
    let previo = null;
    zona.addEventListener('pointermove', e => {
      const r = zona.getBoundingClientRect(), cx = Math.floor((e.clientX - r.left) / LADO), cy = Math.floor((e.clientY - r.top) / LADO);
      if (previo && (previo.cx !== cx || previo.cy !== cy)) {
        const pasos = Math.max(Math.abs(cx - previo.cx), Math.abs(cy - previo.cy));
        for (let i = 1; i < pasos; i++) encender(Math.round(previo.cx + (cx - previo.cx) * i / pasos), Math.round(previo.cy + (cy - previo.cy) * i / pasos), .85);
      }
      encender(cx, cy, 1); previo = { cx, cy };
      if (!andando) { andando = true; requestAnimationFrame(pintar); }
    }, { passive: true });
    zona.addEventListener('pointerleave', () => { previo = null; });
  }

  // Luz que sigue al cursor en tarjetas oscuras
  if (fino) $$('.princ').forEach(el => el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));

  // Avisos que cambian sobre la escena 3D
  const avisos = window.CONEKTRA_AVISOS || [];
  const aviso = $('#aviso');
  if (aviso && avisos.length > 1 && !quieto) {
    let n = 0;
    setInterval(() => {
      aviso.classList.add('cambiando');
      setTimeout(() => {
        n = (n + 1) % avisos.length;
        $('#aviso-titulo').textContent = avisos[n][0];
        $('#aviso-texto').textContent = avisos[n][1];
        aviso.classList.remove('cambiando');
      }, 400);
    }, 3200);
  }

  // Barra de WhatsApp del celular: aparece al bajar y se esconde en el cierre
  const barraWa = $('#barra-wa');
  if (barraWa) {
    let enCierre = false;
    const revisar = () => {
      const mostrar = scrollY > innerHeight * .6 && !enCierre;
      barraWa.classList.toggle('visible', mostrar);
      barraWa.setAttribute('aria-hidden', String(!mostrar));
      $('a', barraWa).tabIndex = mostrar ? 0 : -1;
    };
    const io = new IntersectionObserver(es => { enCierre = es.some(e => e.isIntersecting); revisar(); }, { threshold: .05 });
    $$('.cierre, #contacto').forEach(el => io.observe(el));
    addEventListener('scroll', revisar, { passive: true });
    revisar();
  }

  // Formulario de contacto → hoja «Enlaza Studio — CRM» (y WhatsApp como respaldo)
  const form = $('#formulario');
  const cfg = window.CONEKTRA_FORM || {};
  if (form) {
    const error = $('#form-error');
    const enviar = $('button[type="submit"]', form);
    $$('input', form).forEach(i => i.addEventListener('input', () => i.classList.remove('con-error')));
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const fd = new FormData(form);
      const dato = k => String(fd.get(k) || '').trim();
      const faltan = ['nombre', 'contacto'].filter(k => !dato(k));
      faltan.forEach(k => form.elements[k].classList.add('con-error'));
      if (faltan.length) { error.textContent = cfg.error; form.elements[faltan[0]].focus(); return; }
      error.textContent = '';
      const necesita = fd.getAll('necesita').join(', ');
      // la hoja tiene una sola columna «Contacto»: ahí van el WhatsApp y, si lo dio, el correo
      const contacto = [dato('contacto'), dato('correo')].filter(Boolean).join(' · ');
      const datos = { nombre: dato('nombre'), empresa: dato('empresa'), contacto, necesita, presupuesto: dato('presupuesto'), mensaje: dato('mensaje'), idioma: cfg.lang, web: dato('web') };
      const resumen = (cfg.lang === 'en'
        ? [`Hi Enlaza Studio, I'm ${datos.nombre}${datos.empresa ? ` from ${datos.empresa}` : ''}.`, necesita && `I need: ${necesita}.`, datos.mensaje]
        : [`Hola Enlaza Studio, soy ${datos.nombre}${datos.empresa ? ` de ${datos.empresa}` : ''}.`, necesita && `Necesito: ${necesita}.`, datos.mensaje]
      ).filter(Boolean).join('\n');
      const enlaceWa = cfg.wa ? `https://wa.me/${cfg.wa}?text=${encodeURIComponent(resumen)}` : '';
      const listo = () => { form.hidden = true; $('#gracias').hidden = false; if (enlaceWa) $('#gracias-wa').href = enlaceWa; };
      if (!cfg.crm) { if (enlaceWa) window.open(enlaceWa, '_blank', 'noopener'); listo(); return; }
      enviar.disabled = true;
      enviar.firstChild.textContent = cfg.enviando + ' ';
      fetch(cfg.crm, { method: 'POST', mode: 'no-cors', body: new URLSearchParams(datos) })
        .then(listo)
        .catch(() => { if (enlaceWa) window.open(enlaceWa, '_blank', 'noopener'); listo(); })
        .finally(() => { enviar.disabled = false; enviar.firstChild.textContent = cfg.enviar + ' '; });
    });
  }
})();

/* Qué hacemos: el chat cambia solo cada 6 s mientras se ve, o al tocar un paso */
(() => {
  const pasos = [...document.querySelectorAll('.hist__paso')], chats = [...document.querySelectorAll('.hist__chat')];
  const caja = document.querySelector('.hist');
  if (!pasos.length || !caja) return;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let n = 0, reloj = null, visible = false;
  const ir = k => {
    n = k;
    pasos.forEach((p, j) => { p.classList.toggle('activo', j === k); p.setAttribute('aria-pressed', String(j === k)); });
    // se quita y se vuelve a poner para que los mensajes entren otra vez (también al volver a verlo)
    chats.forEach(c => c.classList.remove('activo')); pasos[k].classList.remove('activo'); void caja.offsetWidth;
    chats[k].classList.add('activo'); pasos[k].classList.add('activo');
  };
  const arrancar = () => { clearInterval(reloj); if (!quieto && visible) reloj = setInterval(() => ir((n + 1) % pasos.length), 6000); };
  pasos.forEach((p, j) => p.addEventListener('click', () => { ir(j); arrancar(); }));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { ir(n); arrancar(); } else clearInterval(reloj); }, { threshold: .3 }).observe(caja);
})();
