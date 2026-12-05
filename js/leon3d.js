/* Lazo en 3D: el mismo león de la portada, modelado con Three.js (estilo juguete de plastilina).
   El «cerebro» sigue en js/v3.js: decide cuándo se asoma, hacia dónde mira, cuándo parpadea. Ese script mueve el
   dibujo plano (#leon); aquí leemos esas mismas órdenes y movemos el modelo 3D. Si el navegador no tiene WebGL o
   Three.js no carga, se queda el dibujo plano y no pasa nada. */
const caja = document.getElementById('mascota');
const leon = document.getElementById('leon');

if (caja && leon && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const arrancar = async () => {
    let THREE;
    try { THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'); }
    catch { return; }
    const lienzo = document.createElement('canvas');
    let render;
    try { render = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: 'low-power' }); }
    catch { return; }
    if (!render.getContext()) return;
    render.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    render.outputColorSpace = THREE.SRGBColorSpace;
    render.toneMapping = THREE.ACESFilmicToneMapping;
    render.toneMappingExposure = 1.05;
    lienzo.className = 'mascota__3d';
    caja.appendChild(lienzo);

    const escena = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera(26, 2, .1, 50);
    camara.position.set(0, 0, 12);

    // luces: cielo cálido + rebote verde de la mesa, luz principal, contraluz dorado y relleno frío
    escena.add(new THREE.HemisphereLight(0xfff4e2, 0xbfe6d2, 1.25));
    const clave = new THREE.DirectionalLight(0xffffff, 2.3); clave.position.set(3, 4, 6); escena.add(clave);
    const contra = new THREE.DirectionalLight(0xffd59a, 1.8); contra.position.set(-4, 3, -4); escena.add(contra);
    const relleno = new THREE.DirectionalLight(0xc9f1ff, .55); relleno.position.set(5, -2, 3); escena.add(relleno);

    const mat = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .55, clearcoat: .25, clearcoatRoughness: .45, sheen: .4, sheenColor: 0xfff1d0, ...extra });
    const bola = (r, color, extra, seg = 40) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * .75)), typeof color === 'object' ? color : mat(color, extra));
    const poner = (m, x, y, z, sx = 1, sy = 1, sz = 1) => { m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };

    const raiz = new THREE.Group(); escena.add(raiz);
    const cabeza = new THREE.Group(); raiz.add(cabeza);

    // melena: tres capas de mechones con tonos distintos, que se mecen
    const melena = new THREE.Group(); cabeza.add(melena);
    melena.add(poner(bola(1.5, 0xb85f18), 0, .05, -.6, 1, 1, .55));
    const tonosMelena = [0xd2721c, 0xe48a2f, 0xc4661a, 0xeb9c3c, 0xdb7f25];
    const mechon = (a, dist, largo, ancho, z, color, inclina = 0) => {
      const m = bola(1, color, { roughness: .62, sheen: .8, sheenColor: 0xffd89a }, 28);
      m.position.set(Math.cos(a) * dist, Math.sin(a) * dist * .95 + .05, z);
      m.scale.set(largo, ancho, ancho * .85); m.rotation.z = a + inclina; return m;
    };
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; melena.add(mechon(a, 1.55, .62, .36, -.42, tonosMelena[i % 5], .25)); }
    for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * Math.PI * 2; melena.add(mechon(a, 1.32, .5, .32, -.2, tonosMelena[(i + 2) % 5], -.2)); }
    for (let i = 0; i < 16; i++) { const a = (i + .25) / 16 * Math.PI * 2; melena.add(mechon(a, 1.08, .4, .27, .02, tonosMelena[(i + 3) % 5], .15)); }
    // flequillo
    for (const [x, y, r, rz] of [[-.36, .98, .24, .5], [-.12, 1.08, .27, .2], [.12, 1.08, .27, -.2], [.36, .98, .24, -.5]]) {
      const f = poner(bola(r, 0xe48a2f, { sheen: .8, sheenColor: 0xffd89a }), x, y, .45, .8, 1.25, .8); f.rotation.z = rz; cabeza.add(f);
    }

    // orejas
    const orejas = [];
    for (const lado of [-1, 1]) {
      const o = new THREE.Group(); o.position.set(lado * .9, .9, .28); cabeza.add(o);
      o.add(poner(bola(.34, 0xeeb85e), 0, 0, 0, 1, 1, .55));
      o.add(poner(bola(.2, 0xe9967e), 0, -.02, .13, 1, 1, .4));
      orejas.push(o);
    }

    // cara
    cabeza.add(poner(bola(1.12, 0xf0bf62, {}, 56), 0, 0, 0, 1.05, .98, .92));
    cabeza.add(poner(bola(.7, 0xf8d79a), 0, -.3, .5, 1.05, .8, .75));
    for (const lado of [-1, 1]) cabeza.add(poner(bola(.34, 0xfff4dc), lado * .24, -.44, .84, 1, .9, .9));
    cabeza.add(poner(bola(.26, 0xfbe9c6), 0, -.7, .76, 1, .8, .9));
    cabeza.add(poner(bola(.2, mat(0x55301f, { roughness: .25, clearcoat: 1, sheen: 0 })), 0, -.22, 1.07, 1.35, .82, .8));
    // boca: dos medias lunas (la «w» del gato)
    const boca = new THREE.Group(); boca.position.set(0, -.5, 1.1); cabeza.add(boca);
    const matBoca = mat(0x55301f, { roughness: .4, sheen: 0 });
    for (const lado of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(.1, .022, 10, 28, Math.PI), matBoca);
      m.rotation.z = Math.PI; m.position.x = lado * .1; boca.add(m);
    }
    // cachetes y pecas de bigote
    for (const lado of [-1, 1]) {
      cabeza.add(poner(bola(.17, mat(0xf29a87, { transparent: true, opacity: .55, sheen: 0 })), lado * .7, -.24, .76, 1, .6, .3));
      for (const [x, y] of [[.17, -.48], [.28, -.4], [.24, -.56]]) cabeza.add(poner(bola(.025, 0xb07a3a, {}, 10), lado * x, y, 1.08));
    }
    // ojos con brillo
    const ojos = [], pupilas = [];
    for (const lado of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(lado * .44, .12, .92); cabeza.add(g);
      g.add(poner(bola(.25, mat(0xffffff, { roughness: .1, clearcoat: 1, sheen: 0 })), 0, 0, 0, 1, 1.12, .55));
      const p = new THREE.Group(); g.add(p);
      p.add(poner(bola(.17, mat(0x5a3415, { roughness: .2, clearcoat: 1, sheen: 0 })), 0, -.015, .085, 1, 1.1, .55));
      p.add(poner(bola(.11, mat(0x160b05, { roughness: .15, clearcoat: 1, sheen: 0 })), 0, -.015, .13, 1, 1.1, .5));
      p.add(poner(bola(.055, new THREE.MeshBasicMaterial({ color: 0xffffff })), -.06, .07, .19));
      p.add(poner(bola(.025, new THREE.MeshBasicMaterial({ color: 0xffffff })), .05, -.06, .18));
      ojos.push(g); pupilas.push(p);
    }
    // cejas
    const cejas = [];
    for (const lado of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CapsuleGeometry(.035, .2, 6, 12), mat(0xb0631d));
      c.position.set(lado * .44, .47, .92); c.rotation.z = Math.PI / 2 + lado * .06; cabeza.add(c); cejas.push(c);
    }
    // arete: los dos anillos del logo, entrelazados de verdad
    const arete = new THREE.Group(); arete.position.set(-1.12, .66, .5); cabeza.add(arete);
    const colgante = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .16, 8), mat(0xc4a060, { metalness: .6, roughness: .3 }));
    colgante.position.y = -.06; arete.add(colgante);
    const anillo = (color, x, ry) => { const m = new THREE.Mesh(new THREE.TorusGeometry(.12, .033, 18, 48), mat(color, { roughness: .25, clearcoat: 1, metalness: .15, sheen: 0 })); m.position.set(x, -.27, 0); m.rotation.y = ry; return m; };
    arete.add(anillo(0x0b2a20, -.065, 0), anillo(0x36c98a, .065, Math.PI / 2));

    // patitas (no van con la cabeza: se apoyan en el borde)
    const patas = new THREE.Group(); escena.add(patas);
    for (const lado of [-1, 1]) {
      const p = new THREE.Group(); p.position.x = lado * .95; patas.add(p);
      p.add(poner(bola(.4, 0xf2c672), 0, 0, 0, 1.25, .72, .95));
      for (const d of [-.17, 0, .17]) {
        const dedo = new THREE.Mesh(new THREE.CapsuleGeometry(.022, .12, 4, 8), mat(0xb7782f));
        dedo.position.set(d, .1, .32); dedo.rotation.x = -.5; patas.children[patas.children.length - 1].add(dedo);
      }
    }

    // ---------- tamaño y posiciones ----------
    let alto = 5, bordeY = -2.5;
    const medir = () => {
      const w = caja.clientWidth, h = caja.clientHeight;
      if (!w || !h) return;
      render.setSize(w, h, false);
      camara.aspect = w / h; camara.updateProjectionMatrix();
      alto = 2 * camara.position.z * Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
      bordeY = -alto / 2;
      const s = alto / 3.6; raiz.scale.setScalar(s); patas.scale.setScalar(s);
    };
    medir(); addEventListener('resize', medir);

    // ---------- leer las órdenes del cerebro (js/v3.js) ----------
    const cabezaSvg = document.getElementById('leon-cabeza');
    const pupilasSvg = [...leon.querySelectorAll('.leon__pupila')];
    const num = (txt, re, d = 0) => { const m = re.exec(txt || ''); return m ? parseFloat(m[1]) : d; };
    const leer = () => ({
      p: num(leon.style.transform, /translateY\(([-\d.]+)%\)/, 102),
      gr: num(cabezaSvg?.style.transform, /rotate\(([-\d.]+)deg\)/),
      gx: num(cabezaSvg?.style.transform, /translateX\(([-\d.]+)px\)/),
      dx: num(pupilasSvg[0]?.style.transform, /translate\(([-\d.]+)px/),
      dy: num(pupilasSvg[0]?.style.transform, /translate\([-\d.]+px,\s*([-\d.]+)px/),
      parpadea: leon.classList.contains('parpadea'), feliz: leon.classList.contains('feliz'),
      orejas: leon.classList.contains('orejas'), agarra: leon.classList.contains('agarra'),
    });

    // valores que se acercan suavemente a su objetivo (muelles simples)
    const v = { y: 0, roll: 0, yaw: 0, pitch: 0, x: 0, ojoY: 1, sonrisa: 1, patas: 0, px: 0, py: 0 };
    const hacia = (k, meta, f) => { v[k] += (meta - v[k]) * f; };
    let orejaDesde = 0, eraOrejas = false, visible = true, t0 = performance.now();
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(caja);

    caja.classList.add('en3d');
    const cuadro = (ahora) => {
      requestAnimationFrame(cuadro);
      if (!visible || document.hidden) return;
      const t = (ahora - t0) / 1000;
      const o = leer();
      // altura: 0% = asomado entero, 102% = escondido detrás de la franja
      const arribaY = bordeY + 1.38 * raiz.scale.y, abajoY = bordeY - 2.45 * raiz.scale.y;
      hacia('y', arribaY + (abajoY - arribaY) * Math.min(1.05, Math.max(-.1, o.p / 100)), .14);
      hacia('roll', THREE.MathUtils.degToRad(-o.gr) * 1.1, .12);
      hacia('x', o.gx * .022, .12);
      hacia('yaw', o.dx * .085 + o.gx * .012, .12);
      hacia('pitch', o.dy * .07, .12);
      hacia('px', o.dx * .012, .3); hacia('py', -o.dy * .012, .3);
      hacia('ojoY', o.parpadea ? .08 : o.feliz ? .55 : 1, o.parpadea ? .6 : .25);
      hacia('sonrisa', o.feliz ? 1.6 : 1, .2);
      hacia('patas', o.agarra && o.p < 60 ? 1 : 0, .16);

      raiz.position.set(v.x, v.y + Math.sin(t * 2.1) * .015, 0);
      cabeza.rotation.set(v.pitch, v.yaw, v.roll);
      cabeza.scale.setScalar(1 + Math.sin(t * 2.1) * .008);
      melena.rotation.z = Math.sin(t * 1.4) * .035;
      for (const p of pupilas) p.position.set(v.px, v.py, 0);
      for (const g of ojos) { g.scale.y = v.ojoY; g.position.y = .12 + (1 - v.ojoY) * (o.feliz ? .04 : 0); }
      for (const c of cejas) c.position.y = .47 + (o.feliz ? .06 : 0) + (1 - v.ojoY) * .02;
      boca.scale.set(v.sonrisa, v.sonrisa, 1);
      arete.rotation.z = Math.sin(t * 2.3) * .22 + v.roll * -.6;
      if (o.orejas && !eraOrejas) orejaDesde = t;
      eraOrejas = o.orejas;
      const tw = t - orejaDesde < .9 ? Math.sin((t - orejaDesde) * 14) * .35 * (1 - (t - orejaDesde) / .9) : 0;
      orejas[0].rotation.z = tw; orejas[1].rotation.z = -tw * .8;
      patas.position.set(v.x * .5, bordeY + .6 * patas.scale.y - (1 - v.patas) * 1.05 * .9 * patas.scale.y, 1.1);
      render.render(escena, camara);
    };
    requestAnimationFrame(cuadro);
  };
  // Three.js pesa: se carga cuando la página ya está lista, y mientras tanto se ve el dibujo plano
  const luego = () => ('requestIdleCallback' in window ? requestIdleCallback(arrancar, { timeout: 2500 }) : setTimeout(arrancar, 800));
  if (document.readyState === 'complete') luego(); else addEventListener('load', luego, { once: true });
}
