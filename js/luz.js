/* Movimiento de la portada «de día y de noche»: todo sale de cuánto se ha bajado la página. Los estilos están en css/luz.css. */
(function () {
  'use strict';
  const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const celular = matchMedia('(max-width: 900px)');
  const entre = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const suave = t => t * t * (3 - 2 * t);
  const mezcla = (a, b, t) => a + (b - a) * t;

  // ── letras: cada una en su caja, sin partir palabras; el lector de pantalla lee la frase completa ──
  function partir(el) {
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    if (!/^H\d$/.test(el.tagName)) el.setAttribute('role', 'text');
    const letras = [];
    (function recorre(n) {
      [...n.childNodes].forEach(h => {
        if (h.nodeType !== 3) return recorre(h);
        const f = document.createDocumentFragment();
        h.textContent.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) return f.append(' ');
          const palabra = document.createElement('span');
          palabra.style.cssText = 'display:inline-block;white-space:nowrap'; palabra.setAttribute('aria-hidden', 'true');
          for (const c of p) { const l = document.createElement('span'); l.className = 'l'; l.textContent = c; letras.push(l); palabra.append(l); }
          f.append(palabra);
        });
        h.replaceWith(f);
      });
    })(el);
    return letras;
  }
  const frases = new Map($$('.letras').map(el => [el, { letras: partir(el), p: -1 }]));
  /** p: 0 = sin escribir, 1 = escrita. */
  function escribir(el, p) {
    const f = frases.get(el); if (!f || Math.abs(f.p - p) < .002) return; f.p = p;
    const n = f.letras.length, cola = 9;
    f.letras.forEach((l, i) => {
      const t = quieto ? 1 : suave(entre(p * (n + cola), i, i + cola));
      l.style.opacity = t; l.style.transform = t === 1 ? '' : `translateY(${(1 - t) * -.09}em)`;
    });
  }

  // ── piezas ──
  const cb = $('.cb'), nav = $('.cb-nav'), marco = $('.hr-marco'), hr = $('.hr'), es = $('.es'), via = $('.ri-via'), fr = $('.fr'), no = $('.no'), os = $('.os');
  const [f1, f2] = $$('.fr h2'), f3 = $('.no-frase'), manos = $('.no-manos'), verde = $('.no-verde'), textoNo = $('.no-texto'), burbujas = $$('.no-pantalla > *');
  const puerta = $('.p-puerta'), local = $('.p-local'), duda = $('.du h2'), dudas = $$('.du h2 .letras');
  let W, V, largo, desde, fin, arriba = [];

  function medir() {
    W = document.documentElement.clientWidth; V = innerHeight;
    if (celular.matches) { es.style.height = ''; }
    else {
      largo = via.scrollWidth; desde = 2.25 * V; fin = desde + W + largo;
      es.style.height = fin + 4.6 * V + 'px';
    }
    const ancho = celular.matches ? Math.max(W * 1.75, V * .8) : W * 1.15;
    manos.style.width = ancho + 'px'; manos._an = ancho;
    pintar();
  }

  // ── la noche: fondo verde, la pantalla se aleja y aparece el texto ── (s en pantallas de alto)
  let fondo = '';
  function ponerFondo(c) { if (c !== fondo) { fondo = c; document.documentElement.style.background = c; } }
  const color = (a, b, t) => `rgb(${a.map((x, i) => Math.round(mezcla(x, b[i], t))).join(',')})`;
  const PAPEL = [250, 245, 242], MENTA = [126, 205, 164];
  function noche(s, ver) {
    if (!ver) { f3.style.visibility = manos.style.visibility = textoNo.style.visibility = 'hidden'; verde.style.opacity = 0; return; }
    escribir(f3, entre(s, 0, .75));
    const pleno = entre(s, .95, 1.3), lejos = suave(entre(s, 1.5, 2.7)), lado = suave(entre(s, 2.5, 3.3));
    f3.style.visibility = s > 2 ? 'hidden' : 'visible';
    f3.style.opacity = 1 - entre(s, 1.55, 1.85); f3.style.color = pleno > .5 ? '#08210f' : '#fff';
    verde.style.opacity = pleno;
    manos.style.visibility = s > 1.4 ? 'visible' : 'hidden'; manos.style.opacity = s > 1.4 ? 1 : 0;
    no.firstElementChild.style.background = s > 1.45 ? '#000' : '';
    if (s > 1.45) verde.style.opacity = 0;
    const an = manos._an, al = an * 9 / 16, cx = an * .5, cy = al * .4635;
    const cubre = Math.max(W / (an * .455), V / (al * .505)) * 1.04, c = celular.matches;
    const esc = mezcla(Math.log(cubre), Math.log(c ? .96 : mezcla(1, .88, lado)), lejos), k = Math.exp(esc);
    const x = mezcla(W / 2, c ? W / 2 : W * .293, lado), y = mezcla(V / 2, c ? V * .36 : V * .5, c ? lado : 0);
    manos.style.transformOrigin = `${cx}px ${cy}px`;
    manos.style.transform = `translate(${x - cx}px,${y - cy}px) scale(${k})`;
    burbujas.forEach((b, i) => { const t = entre(s, 2.35 + i * .22, 2.6 + i * .22); b.style.opacity = t; b.style.transform = `translateY(${(1 - t) * 14}px)`; });
    const t = suave(entre(s, 2.9, 3.5));
    textoNo.style.visibility = t ? 'visible' : 'hidden'; textoNo.style.opacity = t;
    textoNo.style.transform = c ? `translateY(${(1 - t) * 30}px)` : `translate(${(1 - t) * 60}px,-50%)`;
  }

  function pintar() {
    const c = celular.matches, rE = es.getBoundingClientRect();
    // de día a noche
    const rH = hr.getBoundingClientRect(), n = quieto ? 0 : suave(entre(-rH.top, V * .06, V * .72));
    if (rH.bottom > 0) marco.style.setProperty('--n', n.toFixed(3));
    let tono = rH.bottom > 60 ? 'foto' : 'papel', bg = PAPEL, mezclaBg = 0;

    if (!c) {
      const s = -rE.top;                                   // píxeles recorridos dentro del tramo
      if (rE.bottom > 0 && rE.top < V) {
        escribir(f1, entre(s, -.35 * V, .45 * V)); f1.style.opacity = 1 - entre(s, .8 * V, 1.02 * V);
        escribir(f2, entre(s, 1.02 * V, 1.75 * V)); f2.style.opacity = s > desde + W ? 0 : 1;
        const x = W - (s - desde);
        via.style.transform = `translate3d(${Math.max(-largo, Math.min(W, x))}px,0,0)`;
        via.style.visibility = x < W && x > -largo ? 'visible' : 'hidden';
        // las fotos grandes se mueven un poco más lento que su marco
        [[local, .05], [puerta, .05]].forEach(([p, k]) => { const r = p.getBoundingClientRect(); if (r.right > 0 && r.left < W) p.firstElementChild.style.transform = `scale(1.1) translateX(${(-(r.left + r.width / 2 - W / 2) / W * k * 100).toFixed(2)}%)`; });
        mezclaBg = entre(s, fin - .95 * W, fin - .2 * W);
        const sN = (s - fin) / V + .15;
        noche(sN, sN > -.1);
        if (sN > 1.9) tono = 'noche';
      }
    } else {
      const rF = fr.getBoundingClientRect(), sF = -rF.top / V, rN = no.getBoundingClientRect(), sN = -rN.top / V;
      escribir(f1, entre(sF, -.3, .5)); f1.style.opacity = 1 - entre(sF, .9, 1.1);
      escribir(f2, entre(sF, 1.1, 1.8)); f2.style.opacity = 1;
      mezclaBg = entre(-rN.top, -V, 0); noche(mezcla(0, 3.6, entre(sN, -.1, 2.05)), rN.top < V && rN.bottom > 0);
      if (entre(sN, -.1, 2.05) * 3.6 > 1.9 && rN.top < 0) tono = 'noche';
    }
    ponerFondo(color(bg, MENTA, mezclaBg));
    const rO = os.getBoundingClientRect(), oscuro = rO.top < 60;
    if (oscuro) tono = 'noche';
    if (cb.dataset.tono !== tono) cb.dataset.tono = tono;
    nav.classList.toggle('abierta', scrollY < V * .9);
    cubierto = rO.top <= 0 || (rH.bottom >= V && !c);
    // el título grande se escribe al llegar y se borra cuando las respuestas lo tapan
    const rD = duda.getBoundingClientRect(), ul = duda.parentNode.nextElementSibling.getBoundingClientRect();
    const p = entre(rD.top, V * .95, V * .35), q = entre(ul.top, -V * .9, -V * .25);
    dudas.forEach((d, i) => { escribir(d, entre(p, i * .35, .65 + i * .35)); d.style.opacity = c ? entre(ul.top, V * .1, V * .45) : q; });
  }
  let pedido = 0;
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; pintar(); }); };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', medir);

  // ── sombras de persiana y hojas sobre el papel ──
  let cubierto = false;
  (function sombras() {
    const lienzo = $('.sombras'), gl = lienzo.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return;
    const vs = 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
    const fs = `precision mediump float;varying vec2 u;uniform float t,a;
      float h(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
      float r(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float m(vec2 p){return r(p)*.55+r(p*2.1+3.)*.3+r(p*4.3+7.)*.15;}
      void main(){vec2 q=vec2(u.x*a,u.y);float g=-.33;vec2 z=vec2(q.x*cos(g)-q.y*sin(g),q.x*sin(g)+q.y*cos(g));
        z.y+=.012*sin(t*.35+z.x*2.);
        float b=.5+.5*sin(z.y*42.+m(z*vec2(.8,2.))*3.2);
        float filo=mix(.55,.22,u.x);b=smoothstep(.5-filo,.5+filo,b);
        float o=smoothstep(.36,.66,m(vec2(z.x*2.2+sin(t*.22)*.12,z.y*5.)+vec2(0.,t*.03)));
        float s=mix(b*.62,max(o,b*.55),smoothstep(.45,1.,u.x));
        float k=smoothstep(.02,1.05,u.x+(u.y-.5)*.15)*.27;
        gl_FragColor=vec4(0.,0.,0.,clamp(s*k+k*.16,0.,1.));}`;
    const pr = gl.createProgram();
    for (const [tipo, txt] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error('[sombras]', gl.getShaderInfoLog(s)); return; } gl.attachShader(pr, s); }
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
    const uT = gl.getUniformLocation(pr, 't'), uA = gl.getUniformLocation(pr, 'a');
    const talla = () => { lienzo.width = 480; lienzo.height = Math.max(200, Math.round(480 * innerHeight / innerWidth)); gl.viewport(0, 0, lienzo.width, lienzo.height); gl.uniform1f(uA, innerWidth / innerHeight); };
    talla(); addEventListener('resize', () => { talla(); cuadro(0, true); });
    let antes = -1e3;
    function cuadro(t, uno) { if (uno || (t - antes > 40 && !cubierto)) { antes = t; gl.uniform1f(uT, t / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); } if (!uno && !quieto) requestAnimationFrame(cuadro); }
    cuadro(0, true); if (!quieto) requestAnimationFrame(cuadro);
  })();

  // ── menú del celular y demostración ──
  const boton = $('.cb-menu'), hoja = $('.cb-hoja');
  const menu = ver => { hoja.hidden = !ver; boton.setAttribute('aria-expanded', ver); boton.setAttribute('aria-label', ver ? 'Cerrar el menú' : 'Abrir el menú'); };
  boton.addEventListener('click', () => menu(hoja.hidden)); hoja.addEventListener('click', () => menu(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !hoja.hidden) { menu(false); boton.focus(); } });
  document.addEventListener('click', e => { if (!hoja.hidden && !e.target.closest('.cb')) menu(false); });

  const dm = $('.dm'), marcoDm = $('iframe', dm), DEMO = { canales: '/app/#demo', inventario: '/inventario/?demo' };
  const abrir = s => { $$('[data-sis]', dm).forEach(b => b.setAttribute('aria-pressed', b.dataset.sis === s)); if (marcoDm.getAttribute('src') !== DEMO[s]) marcoDm.src = DEMO[s]; if (!dm.open) dm.showModal(); };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-demo]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || celular.matches || !dm.showModal) return;
    e.preventDefault(); abrir(a.dataset.demo);
  });
  dm.addEventListener('click', e => { const b = e.target.closest('[data-sis]'); if (b) abrir(b.dataset.sis); else if (e.target === dm || e.target.closest('.dm-cerrar')) dm.close(); });
  dm.addEventListener('close', () => { marcoDm.removeAttribute('src'); });

  medir(); addEventListener('load', medir); if (document.fonts) document.fonts.ready.then(medir);
})();
