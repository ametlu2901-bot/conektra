"""La entrada de la portada (dic 2026, pedido del dueño: que quien entre quede encantado y se registre fácil).

Es la última capa de la portada. Cambia:
  • arriba: una sola decisión (atender clientes / llevar cuentas), un campo con el nombre del negocio, un botón,
    y al lado el producto funcionando con ese nombre (js/encanto.js);
  • la demostración real pasa a su propia sección, a todo el ancho;
  • «Empezar toma tres pasos» (el cierre de siempre de la portada se queda);
  • «Los dos sistemas y servicios» baja, para no repetir lo que ya se ve arriba.
El nombre se guarda solo en la pestaña (sessionStorage) para que «Crea tu cuenta» llegue llenado.
"""
import re

import portada_principal as P

FLECHA = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
          'stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>')
_S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{}</svg>'
SENAL = ('<svg viewBox="0 0 52 12" fill="currentColor" aria-hidden="true"><path d="M0 8h2.6v4H0zM4 6h2.6v6H4zM8 3.5h2.6V12H8zM12 1h2.6v11H12z"/>'
         '<path d="M19 4.6a8.6 8.6 0 0 1 11 0l-1.3 1.6a6.5 6.5 0 0 0-8.4 0zm2.6 3.100a4.6 4.600 0 0 1 5.8 0L24.500 11z"/>'
         '<rect x="34" y="1.500" width="15" height="9" rx="2.500" fill="none" stroke="currentColor"/><rect x="36" y="3.500" width="10" height="5" rx="1"/><rect x="50" y="4.500" width="1.800" height="3" rx=".9"/></svg>')
LLAMADA = _S.format('<path d="M6 4h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.500v3a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-2z"/>')
MENU = _S.format('<path d="M12 5.5v.01M12 12v.01M12 18.500v.01" stroke-width="2.800"/>')
CARA = _S.format('<circle cx="12" cy="12" r="9"/><path d="M8.500 14.500c2 2 5 2 7 0M9 9.500v.01M15 9.500v.01"/>')
CLIP = _S.format('<path d="m20 11-8 8a5 5 0 0 1-7-7l8.500-8.500a3.300 3.300 0 0 1 4.700 4.700L9.700 16.700a1.700 1.700 0 0 1-2.400-2.400L15 6.700"/>')
MIC = _S.format('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>')
TIPOS = [("comida", "Comida"), ("tienda", "Tienda"), ("salud", "Salud"), ("belleza", "Belleza"), ("servicios", "Servicios")]


def _registro(idn, etiqueta):
    return f"""<form class="enc-form" data-enc-form>
        <label class="enc-form__etq" for="{idn}">{etiqueta}</label>
        <div class="enc-form__caja">
          <input id="{idn}" class="enc-form__campo" data-enc-nombre maxlength="60" autocomplete="organization" placeholder="Ej.: Panadería Rosa">
          <a class="btn btn--v btn--real enc-form__btn" href="/app/#registro" data-real data-enc-ir><span>Probar gratis</span> {FLECHA}</a>
        </div>
        <p class="enc-form__nota" data-enc-de="canales"><span>Sin tarjeta</span><span>2 días de prueba, desde que conectas WhatsApp</span></p>
        <p class="enc-form__nota" data-enc-de="cuentas" hidden><span>Sin tarjeta</span><span>7 días de prueba</span></p>
      </form>"""


def _hero():
    chips = "".join(f'<button type="button" data-enc-tipo="{v}" aria-pressed="{"true" if v == "comida" else "false"}">{t}</button>' for v, t in TIPOS)
    nudos = "".join(f'<li><i></i><span><b></b><small></small></span></li>' for _ in range(4))
    return f"""
  <section class="w hero enc" aria-labelledby="portada-titulo" data-enc="canales">
    <div class="enc__texto">
      <p class="enc__ojo">Hecho en Panamá · Dos sistemas, una cuenta</p>
      <div class="enc__cambio" role="group" aria-label="¿Qué quieres resolver?">
        <button type="button" data-enc-sistema="canales" aria-pressed="true">Atender clientes</button>
        <button type="button" data-enc-sistema="cuentas" aria-pressed="false">Llevar mis cuentas</button>
      </div>
      <h1 class="enc__titulo" id="portada-titulo">
        <span data-enc-de="canales">Tu negocio responde, <em>aunque estés ocupado.</em></span>
        <span data-enc-de="cuentas" hidden>Tus cuentas al día, <em>sin desvelarte.</em></span>
      </h1>
      <svg class="enc__hilo-titulo" viewBox="0 0 320 34" fill="none" aria-hidden="true"><path pathLength="1" d="M3 21C52 9 96 27 141 19c22-4 34-17 22-19-13-2-17 17-3 26 16 10 40-6 66-9 34-4 62 6 91-2"/></svg>
      <p class="enc__sub" data-enc-de="canales"><b>Enlaza Canales</b> contesta tu WhatsApp con tus precios y horarios, te ayuda a cotizar y a cobrar. Tú entras al chat cuando quieras.</p>
      <p class="enc__sub" data-enc-de="cuentas" hidden><b>Enlaza Cuentas</b> lee tus facturas, cuadra tu banco y deja los libros listos para tu contador. Tú solo revisas lo dudoso.</p>
      {_registro("enc-nombre", "Escribe el nombre de tu negocio y míralo funcionando")}
      <p class="enc__ya"><span>¿Ya tienes cuenta?</span><a href="/app/" data-entrar><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/></svg>Entrar a mi cuenta</a></p>
      <a class="enc__ver" href="#demo-mira">o entra a la demostración sin registrarte <span aria-hidden="true">↓</span></a>
    </div>
    <div class="enc__escena">
      <svg class="enc__anillos" viewBox="0 0 200 140" fill="none" aria-hidden="true"><circle cx="72" cy="70" r="56"/><circle cx="128" cy="70" r="56"/></svg>
      <div class="enc-tipos" data-enc-de="canales" role="group" aria-label="Tipo de negocio">{chips}</div>
      <div class="enc__obra">
        <div class="enc-tel" data-enc-de="canales">
          <div class="enc-tel__pantalla">
            <div class="enc-tel__estado" aria-hidden="true"><b>9:41</b><i class="enc-tel__isla"></i><span>{SENAL}</span></div>
            <div class="enc-tel__barra"><span class="enc-tel__atras" aria-hidden="true">‹</span><span class="enc-tel__av" data-enc-iniciales>PR</span><span class="enc-tel__quien"><b data-enc-titulo>Panadería Rosa</b><small id="enc-estado">en línea</small></span><span class="enc-tel__acc" aria-hidden="true">{LLAMADA}{MENU}</span></div>
            <div class="enc-tel__chat" id="enc-chat" aria-live="off"></div>
            <div class="enc-tel__pie" aria-hidden="true"><span class="enc-tel__campo">{CARA}<span id="enc-teclado" data-vacio="Mensaje"></span>{CLIP}</span><span class="enc-tel__mic" id="enc-mic">{MIC}</span></div>
            <i class="enc-tel__inicio" aria-hidden="true"></i>
          </div>
        </div>
        <div class="enc-libro" data-enc-de="cuentas" hidden>
          <p class="enc-libro__cab"><b data-enc-titulo>Panadería Rosa</b><small>Datos de ejemplo</small></p>
          <ol class="enc-libro__pasos" id="enc-libro"></ol>
        </div>
        <ol class="enc-hilo" id="enc-hilo">{nudos}</ol>
      </div>
      <p class="enc__pie">Conversación y cifras de ejemplo.</p>
    </div>
  </section>
"""


def _demo(visual):
    return f"""
  <section class="w sec enc-mira" id="demo-mira" aria-labelledby="mira-titulo">
    <header class="enc-cab"><p class="enc__ojo">Sin registrarte</p><h2 id="mira-titulo">Míralo <em>por dentro</em></h2><p>Es el sistema de verdad con datos de ejemplo. Toca lo que quieras.</p></header>
    <div class="hero--portada enc-mira__caja">
    <div class="hero__visual">{visual}</div>
    </div>
  </section>
"""


PASOS = f"""
  <section class="w sec enc-pasos" aria-labelledby="pasos-titulo">
    <header class="enc-cab"><p class="enc__ojo">Empezar</p><h2 id="pasos-titulo">Listo en <em>tres pasos</em></h2></header>
    <ol>
      <li data-revelar>
        <div class="enc-muestra"><a class="enc-muestra__google" href="/app/#registro" data-enc-ir="canales"><b>G</b><span>Continuar con Google</span></a></div>
        <i class="enc-nudo">1</i><h3>Crea tu cuenta</h3><p>Con Google o con tu correo. No pide tarjeta.</p></li>
      <li data-revelar>
        <div class="enc-muestra" aria-hidden="true"><span class="enc-muestra__archivo"><b>PDF</b><span>menú.pdf</span></span><span class="enc-muestra__flecha">→</span><span class="enc-muestra__etq"><span>Precios</span><span>Horario</span><span>Entregas</span></span></div>
        <i class="enc-nudo">2</i><h3>Súbele tu menú o tus precios</h3><p>PDF, Excel o una foto. La IA aprende tu negocio y tú eliges qué guardar.</p></li>
      <li data-revelar>
        <div class="enc-muestra" aria-hidden="true"><span class="enc-muestra__wa"><i></i><span><b>Tu número de siempre</b><small>Conectado</small></span></span></div>
        <i class="enc-nudo">3</i><h3>Conecta tu WhatsApp</h3><p>Puedes seguir usando la app WhatsApp Business. Ahí empiezan tus 2 días de prueba.</p></li>
    </ol>
    <a class="btn btn--v btn--real" href="/app/#registro" data-real data-enc-ir="canales"><span>Crear mi cuenta</span> {FLECHA}</a>
  </section>
"""


def aplicar(html):
    m = re.search(r"<main\b[^>]*>.*?</main>", html, re.S)
    main = m.group(0)

    viejo = None
    for ini, fin, etiqueta, fragmento in P._secciones(main):
        if "hero--portada" in P._clases(etiqueta):
            viejo = (ini, fin, fragmento)
            break
    if not viejo:
        raise ValueError("Encanto: no se encontró la entrada actual.")
    ini, fin, fragmento = viejo
    bloque = P._elemento(fragmento, "div", "hero__visual")
    visual = bloque[bloque.index(">") + 1:bloque.rindex("</div>")]
    main = main[:ini] + _hero() + main[fin:]

    def buscar(prueba):
        for s in P._secciones(main):
            if prueba(s):
                return s
        raise ValueError("Encanto: falta una sección de la portada.")

    # los dos sistemas y los servicios bajan: quedan antes de la prueba gratis
    s = buscar(lambda s: 'id="servicios"' in s[2])
    servicios = s[3]
    main = main[:s[0]] + main[s[1]:]
    s = buscar(lambda s: 'id="prueba"' in s[2])
    main = main[:s[0]] + servicios + "\n  " + main[s[0]:]
    # la demostración y los tres pasos, después de la franja de canales
    s = buscar(lambda s: "con" in P._clases(s[2]))
    main = main[:s[1]] + _demo(visual) + PASOS + main[s[1]:]

    html = html[:m.start()] + main + html[m.end():]
    fuente = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@1&display=swap">\n'
    html = html.replace("</head>", fuente + '<link rel="stylesheet" href="/css/encanto.css?v=3">\n</head>', 1)
    html = html.replace("</body>", '<script src="/js/encanto.js?v=3" defer></script>\n</body>', 1)
    return html
