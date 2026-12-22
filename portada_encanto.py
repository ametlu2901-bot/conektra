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
TIPOS = [("comida", "Comida"), ("tienda", "Tienda"), ("salud", "Salud"), ("belleza", "Belleza"), ("servicios", "Servicios")]


def _registro(idn, etiqueta):
    return f"""<form class="enc-form" data-enc-form>
        <label class="enc-form__etq" for="{idn}">{etiqueta}</label>
        <div class="enc-form__caja">
          <input id="{idn}" class="enc-form__campo" data-enc-nombre maxlength="60" autocomplete="organization" placeholder="Ej.: Panadería Rosa">
          <a class="btn btn--v btn--real enc-form__btn" href="/app/#registro" data-real data-enc-ir><span>Probar gratis</span> {FLECHA}</a>
        </div>
        <p class="enc-form__nota" data-enc-de="canales"><span>Sin tarjeta</span><span>1 día de prueba, desde que conectas WhatsApp</span></p>
        <p class="enc-form__nota" data-enc-de="cuentas" hidden><span>Sin tarjeta</span><span>7 días de prueba</span></p>
      </form>"""


def _hero():
    chips = "".join(f'<button type="button" data-enc-tipo="{v}" aria-pressed="{"true" if v == "comida" else "false"}">{t}</button>' for v, t in TIPOS)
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
      <p class="enc__sub" data-enc-de="canales"><b>Enlaza canales</b> contesta tu WhatsApp con tus precios y horarios, te ayuda a cotizar y a cobrar. Tú entras al chat cuando quieras.</p>
      <p class="enc__sub" data-enc-de="cuentas" hidden><b>Enlaza Cuentas</b> lee tus facturas, cuadra tu banco y deja los libros listos para tu contador. Tú solo revisas lo dudoso.</p>
      {_registro("enc-nombre", "Escribe el nombre de tu negocio y míralo funcionando")}
      <a class="enc__ver" href="#demo-mira">o entra a la demostración sin registrarte <span aria-hidden="true">↓</span></a>
    </div>
    <div class="enc__escena">
      <div class="enc-tel" data-enc-de="canales">
        <div class="enc-tel__marco">
          <div class="enc-tel__barra"><span class="enc-tel__av" data-enc-iniciales>PR</span><span><b data-enc-titulo>Panadería Rosa</b><small>en línea</small></span></div>
          <div class="enc-tel__chat" id="enc-chat" aria-live="off"></div>
        </div>
        <div class="enc-aviso" id="enc-aviso" hidden><i>✓</i><span><b></b><small></small></span></div>
        <div class="enc-tipos" role="group" aria-label="Tipo de negocio">{chips}</div>
      </div>
      <div class="enc-libro" data-enc-de="cuentas" hidden>
        <p class="enc-libro__cab"><b data-enc-titulo>Panadería Rosa</b><small>Datos de ejemplo</small></p>
        <ol class="enc-libro__pasos" id="enc-libro"></ol>
      </div>
      <p class="enc__pie">Conversación y cifras de ejemplo.</p>
    </div>
  </section>
"""


def _demo(visual):
    return f"""
  <section class="w sec enc-mira" id="demo-mira" aria-labelledby="mira-titulo">
    <header class="enc-cab"><p class="enc__ojo">Sin registrarte</p><h2 id="mira-titulo">Míralo por dentro</h2><p>Es el sistema de verdad con datos de ejemplo. Toca lo que quieras.</p></header>
    <div class="hero--portada enc-mira__caja">
    <div class="hero__visual">{visual}</div>
    </div>
  </section>
"""


PASOS = f"""
  <section class="w sec enc-pasos" aria-labelledby="pasos-titulo">
    <header class="enc-cab"><p class="enc__ojo">Empezar</p><h2 id="pasos-titulo">Listo en tres pasos</h2></header>
    <ol>
      <li data-revelar><b>1</b><h3>Crea tu cuenta</h3><p>Con Google o con tu correo. No pide tarjeta.</p></li>
      <li data-revelar><b>2</b><h3>Súbele tu menú o tus precios</h3><p>PDF, Excel o una foto. La IA aprende tu negocio y tú eliges qué guardar.</p></li>
      <li data-revelar><b>3</b><h3>Conecta tu WhatsApp</h3><p>Puedes seguir usando la app WhatsApp Business. Ahí empieza tu día de prueba.</p></li>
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
    html = html.replace("</head>", '<link rel="stylesheet" href="/css/encanto.css?v=1">\n</head>', 1)
    html = html.replace("</body>", '<script src="/js/encanto.js?v=1" defer></script>\n</body>', 1)
    return html
