"""Ajustes editoriales y de estructura exclusivos de la portada principal."""
import json
import re


TITULO = "Enlaza Studio | Automatización de ventas y contabilidad para negocios en Panamá"
DESCRIPCION = (
    "Dos sistemas, una cuenta: Enlaza canales ordena tus chats, respuestas, cotizaciones y cobros; "
    "Enlaza Cuentas lleva tu contabilidad con IA. También creamos páginas web e integraciones en Panamá."
)


def _clases(etiqueta):
    m = re.search(r'\bclass=["\']([^"\']*)["\']', etiqueta, re.I)
    return set(m.group(1).split()) if m else set()


def _atributo(etiqueta, nombre):
    m = re.search(r'\b' + re.escape(nombre) + r'=["\']([^"\']*)["\']', etiqueta, re.I)
    return m.group(1) if m else ""


def _elemento(html, tag, clase):
    """Devuelve el HTML completo del primer elemento con esa clase, incluso si contiene el mismo tag."""
    apertura = re.compile(r"<" + re.escape(tag) + r"\b[^>]*>", re.I | re.S)
    tokens = re.compile(r"</?" + re.escape(tag) + r"\b[^>]*>", re.I | re.S)
    for m in apertura.finditer(html):
        if clase not in _clases(m.group(0)):
            continue
        profundidad = 1
        for t in tokens.finditer(html, m.end()):
            if t.group(0).startswith("</"):
                profundidad -= 1
                if profundidad == 0:
                    return html[m.start():t.end()]
            elif not t.group(0).rstrip().endswith("/>"):
                profundidad += 1
        raise ValueError(f"Elemento sin cierre: {tag}.{clase}")
    raise ValueError(f"No se encontró: {tag}.{clase}")


def _secciones(main):
    """Lista las secciones de primer nivel con sus límites y atributos."""
    tokens = re.compile(r"</?section\b[^>]*>", re.I | re.S)
    profundidad, inicio, salida = 0, None, []
    for m in tokens.finditer(main):
        if m.group(0).startswith("</"):
            profundidad -= 1
            if profundidad == 0 and inicio is not None:
                apertura = tokens.search(main, inicio)
                etiqueta = apertura.group(0)
                salida.append((inicio, m.end(), etiqueta, main[inicio:m.end()]))
                inicio = None
        else:
            if profundidad == 0:
                inicio = m.start()
            profundidad += 1
    return salida


def _icono_chat():
    return ('<svg class="home-service__art home-service__art--chat" viewBox="0 0 64 64" fill="none" '
            'aria-hidden="true"><path d="M13 12.5h31a7.5 7.5 0 0 1 7.5 7.5v15a7.5 7.5 0 0 1-7.5 7.5H28l-10.5 8v-8A7.5 7.5 0 0 1 10 35V20a7.5 7.5 0 0 1 3-7.5Z" '
            'fill="url(#crm-fill)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
            '<path d="M20 25h18M20 31h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>'
            '<circle cx="46" cy="45" r="10" fill="#0b7a4b" stroke="var(--sup)" stroke-width="3"/>'
            '<path d="m41.8 45 2.8 2.8 5.7-6.2" stroke="#e8fff1" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
            '<defs><linearGradient id="crm-fill" x1="13" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">'
            '<stop stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity=".04"/>'
            '</linearGradient></defs></svg>')


def _icono_web():
    return ('<svg class="home-service__art home-service__art--web" viewBox="0 0 64 64" fill="none" '
            'aria-hidden="true"><rect x="8.5" y="10" width="47" height="44" rx="8" fill="url(#web-fill)" '
            'stroke="currentColor" stroke-width="1.7"/><path d="M9 21h46" stroke="currentColor" stroke-width="1.7"/>'
            '<circle cx="15.5" cy="15.5" r="1.4" fill="currentColor"/><circle cx="21" cy="15.5" r="1.4" fill="currentColor" opacity=".62"/>'
            '<rect x="15" y="28" width="18" height="17" rx="4" fill="currentColor" fill-opacity=".17"/>'
            '<path d="M19 40.5 24 34l4.5 5-2.7 3H19Z" fill="currentColor" fill-opacity=".58"/>'
            '<path d="M37.5 30h11M37.5 35h9M37.5 40h6" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".75"/>'
            '<rect x="15" y="48" width="17" height="2.4" rx="1.2" fill="currentColor" opacity=".45"/>'
            '<defs><linearGradient id="web-fill" x1="12" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">'
            '<stop stop-color="currentColor" stop-opacity=".18"/><stop offset="1" stop-color="currentColor" stop-opacity=".025"/>'
            '</linearGradient></defs></svg>')


def _icono_cuentas():
    """Un libro de cuentas con una marca de «cuadra»."""
    return ('<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">'
            '<rect x="12" y="9" width="36" height="46" rx="7" fill="url(#cuentas-fill)"/>'
            '<path d="M20 21h20M20 29h20M20 37h11" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" opacity=".9"/>'
            '<circle cx="45" cy="45" r="11" fill="currentColor"/>'
            '<path d="m40 45.2 3.4 3.4 6.4-7" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'
            '<defs><linearGradient id="cuentas-fill" x1="12" y1="9" x2="48" y2="55" gradientUnits="userSpaceOnUse">'
            '<stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity=".08"/></linearGradient>'
            '</defs></svg>')


def _icono_integracion():
    return ('<svg class="home-service__art home-service__art--integracion" viewBox="0 0 64 64" fill="none" '
            'aria-hidden="true"><path d="M21 23c4.3 0 6.6 2.1 8.9 5.3l4.2 6c2 2.9 4.7 4.7 9 4.7" '
            'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>'
            '<path d="M43 23c-4.3 0-6.6 2.1-8.9 5.3l-4.2 6c-2 2.9-4.7 4.7-9 4.7" '
            'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>'
            '<rect x="6.5" y="11" width="17" height="17" rx="5" fill="url(#int-a)" stroke="currentColor" stroke-width="1.6"/>'
            '<rect x="40.5" y="11" width="17" height="17" rx="5" fill="url(#int-b)" stroke="currentColor" stroke-width="1.6"/>'
            '<rect x="23.5" y="38" width="17" height="17" rx="5" fill="url(#int-c)" stroke="currentColor" stroke-width="1.6"/>'
            '<path d="M12 19.5h6M46 19.5h6M29 46.5h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
            '<circle cx="32" cy="31.5" r="4.2" fill="var(--sup)" stroke="currentColor" stroke-width="1.5"/>'
            '<path d="M30 31.5h4m-2-2v4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'
            '<defs><linearGradient id="int-a" x1="7" y1="11" x2="24" y2="28" gradientUnits="userSpaceOnUse">'
            '<stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity=".04"/></linearGradient>'
            '<linearGradient id="int-b" x1="41" y1="11" x2="58" y2="28" gradientUnits="userSpaceOnUse">'
            '<stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity=".04"/></linearGradient>'
            '<linearGradient id="int-c" x1="24" y1="38" x2="41" y2="55" gradientUnits="userSpaceOnUse">'
            '<stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity=".04"/></linearGradient>'
            '</defs></svg>')


SERVICIOS = f"""
  <section class="w sec home-services" id="servicios" aria-labelledby="servicios-titulo">
    <div class="home-services__intro">
      <p class="home-services__eyebrow">Enlaza Studio · dos sistemas, una cuenta</p>
      <h2 id="servicios-titulo">Atiende a tus clientes y lleva tus cuentas, en un solo lugar.</h2>
      <p>Enlaza canales automatiza tus conversaciones, cotizaciones y cobros. Enlaza Cuentas lleva tu contabilidad. Entras a los dos con la misma cuenta y usas uno o los dos, según lo que necesite tu negocio.</p>
    </div>
    <div class="home-sistemas">
      <article class="home-sistema home-sistema--canales" data-revelar>
        <div class="home-sistema__cab"><span class="home-service__icon">{_icono_chat()}</span><span><p class="home-service__tag">Automatizaciones</p><h3>Enlaza canales</h3></span></div>
        <p class="home-sistema__lema">Atiende, cotiza y cobra con orden.</p>
        <ul class="home-sistema__lista">
          <li>WhatsApp, Messenger, chat web y correo en una sola bandeja</li>
          <li>Un bot con menú o con IA que responde por ti</li>
          <li>Cotizaciones, cobros y el seguimiento de cada cliente</li>
        </ul>
        <div class="home-sistema__acc"><a href="#producto" class="btn home-sistema__btn">Conocer Enlaza canales <span aria-hidden="true">→</span></a><a href="/precios/" class="home-sistema__sec">Ver planes</a></div>
      </article>
      <article class="home-sistema home-sistema--cuentas" data-revelar>
        <div class="home-sistema__cab"><span class="home-service__icon home-service__icon--cuentas">{_icono_cuentas()}</span><span><p class="home-service__tag">Contabilidad <b class="home-sistema__nuevo">Nuevo</b></p><h3>Enlaza Cuentas</h3></span></div>
        <p class="home-sistema__lema">Tu contabilidad, cuadrada y al día.</p>
        <ul class="home-sistema__lista">
          <li>La IA lee las facturas y extractos que te llegan y los pone en su sección</li>
          <li>El banco cuadra solo con tus ventas, gastos, cobros y pagos</li>
          <li>ITBMS, planilla, inventario y libros listos para tu contador</li>
        </ul>
        <div class="home-sistema__acc"><a href="/cuentas/#demo" class="btn home-sistema__btn">Ver la demostración <span aria-hidden="true">→</span></a><a href="#precios" class="home-sistema__sec" data-abrir-precios="cuentas">Ver planes</a></div>
      </article>
    </div>
    <div class="home-services__grid home-services__grid--dos">
      <article class="home-service" data-revelar>
        <span class="home-service__icon home-service__icon--web">{_icono_web()}</span>
        <p class="home-service__tag">Presencia digital</p>
        <h3>Páginas web para tu negocio</h3>
        <p>Presenta tus servicios con claridad y facilita que tus visitas te contacten desde cualquier dispositivo.</p>
        <a href="/paginas-web-panama/" class="home-service__link">Ver páginas web <span aria-hidden="true">↗</span></a>
      </article>
      <article class="home-service" data-revelar>
        <span class="home-service__icon home-service__icon--integra">{_icono_integracion()}</span>
        <p class="home-service__tag">Procesos conectados</p>
        <h3>Integraciones y software a medida</h3>
        <p>Conectamos tus herramientas y automatizamos tareas repetitivas según cómo trabaja tu empresa.</p>
        <a href="/integraciones/" class="home-service__link">Explorar integraciones <span aria-hidden="true">↗</span></a>
        <a href="/software-a-medida-panama/" class="home-service__secondary">También desarrollamos software a medida</a>
      </article>
    </div>
    <div class="home-services__fit">
      <span class="home-services__fit-mark" aria-hidden="true">+</span>
      <p><b>Para quien atiende por su cuenta y para equipos que necesitan coordinarse.</b> Te acompañamos desde la configuración hasta el uso diario.</p>
      <a href="/como-trabajamos/">Así trabajamos <span aria-hidden="true">→</span></a>
    </div>
  </section>
"""


def _hero(main):
    seccion = next((s for s in _secciones(main) if "hero" in _clases(s[2])), None)
    if not seccion:
        raise ValueError("No se encontró la sección principal.")
    _, _, _, anterior = seccion
    chips = _elemento(anterior, "div", "hero__chips")
    # el aviso de arriba presenta el sistema nuevo (Enlaza Cuentas) y lleva a la sección de los dos sistemas
    chips = re.sub(r'<a class="insignia" href="[^"]*">.*?(<svg)',
                   lambda m: '<a class="insignia" href="#servicios"><b>Nuevo</b> Enlaza Cuentas: tu contabilidad con IA ' + m.group(1),
                   chips, count=1, flags=re.S)
    demo = _elemento(anterior, "div", "demo-vivo")
    demo = demo.replace(
        '<iframe class="demo-vivo__marco"',
        '<img class="hero__screenshot" src="/img/panel-conversaciones-1440.webp" '
        'alt="Bandeja de conversaciones de Enlaza con el bot y la ficha del cliente" '
        'width="1440" height="860" fetchpriority="high">'
        '<iframe class="demo-vivo__marco"',
        1,
    )
    fondo = _elemento(anterior, "div", "demo-fondo")
    contacto = _elemento(anterior, "a", "btn--o")
    prueba = _elemento(anterior, "a", "btn--real")
    nota = _elemento(anterior, "p", "hero__real")
    puntos = _elemento(anterior, "p", "hero__nota")
    nuevo = f"""
  <section class="w hero hero--portada" aria-labelledby="portada-titulo">
    <div class="hero__copy">
      <p class="hero__eyebrow">Atención, ventas y contabilidad, mejor conectadas · Panamá</p>
      {chips}
      <h1 class="hero__title" id="portada-titulo">De un mensaje a una venta, <em>sin perder el hilo.</em></h1>
      <p class="hero__sub">Enlaza reúne tus conversaciones, respuestas automáticas, cotizaciones y cobros para que sepas qué sigue con cada cliente, desde la primera consulta hasta confirmar el pago.</p>
      <div class="hero__btns">{prueba}<a class="btn btn--o hero__servicios" href="#servicios">Ver soluciones <span aria-hidden="true">↓</span></a></div>
      {nota}
      {puntos}
    </div>
    <div class="hero__visual">
      <div class="hero__visual-label"><span class="hero__visual-dot"></span><span><b>Así se ve tu negocio en Enlaza</b><small>Un panel para atender y dar seguimiento</small></span></div>
      <div class="demo-hueco">{demo}</div>
      {fondo}
      <p class="hero__visual-help">Explora la demostración con datos de ejemplo; puedes probar sin afectar una cuenta real.</p>
    </div>
  </section>
"""
    return main[:seccion[0]] + nuevo + main[seccion[1]:]


def _limpiar_y_insertar(main):
    secciones = _secciones(main)
    quitar = []
    despues_de = None
    for inicio, fin, etiqueta, fragmento in secciones:
        clases = _clases(etiqueta)
        if "cinta" in clases or "publico" in clases or "Tus canales y tus cobros, en un solo panel" in fragmento:
            quitar.append((inicio, fin))
        if "con" in clases:
            despues_de = fin
    for inicio, fin in reversed(quitar):
        main = main[:inicio] + main[fin:]
    if despues_de is None:
        raise ValueError("No se encontró la franja de canales del hero.")
    # Las eliminaciones pueden estar antes de la inserción: recalcular la posición del punto de entrada.
    con = next((s for s in _secciones(main) if "con" in _clases(s[2])), None)
    if not con:
        raise ValueError("No se encontró la franja de canales del hero.")
    main = main[:con[1]] + "\n" + SERVICIOS + "\n" + main[con[1]:]
    return main


def _actualizar_metadata(html):
    html = re.sub(r"<title>.*?</title>", f"<title>{TITULO}</title>", html, count=1, flags=re.S)
    for atributo in ("name", "property"):
        clave = "description" if atributo == "name" else "og:description"
        patron = rf'(<meta {atributo}="{re.escape(clave)}" content=")[^"]*(")'
        html = re.sub(patron, lambda m: m.group(1) + DESCRIPCION + m.group(2), html, count=1)
    html = re.sub(r'(<meta property="og:title" content=")[^"]*(")',
                  lambda m: m.group(1) + TITULO + m.group(2), html, count=1)
    for bloque in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        try:
            datos = json.loads(bloque.group(1))
        except json.JSONDecodeError:
            continue
        for entidad in datos.get("@graph", []):
            if entidad.get("@type") == "ProfessionalService":
                entidad["description"] = DESCRIPCION
                entidad["knowsAbout"] = [
                    "WhatsApp customer service",
                    "Web design",
                    "CRM and business automation",
                    "Accounting software for small businesses",
                    "API integrations",
                    "Custom software",
                ]
        actualizado = '<script type="application/ld+json">' + json.dumps(datos, ensure_ascii=False) + "</script>"
        html = html[:bloque.start()] + actualizado + html[bloque.end():]
        break
    return html


def aplicar(html):
    """Renueva solo la portada; los estilos exclusivos van en css/portada.css."""
    match = re.search(r"<main\b[^>]*>.*?</main>", html, re.S)
    if not match:
        raise ValueError("No se encontró el contenido principal.")
    main = _hero(match.group(0))
    main = _limpiar_y_insertar(main)
    html = html[:match.start()] + main + html[match.end():]
    # En la portada, el acceso a los servicios debe estar a un clic desde el menú.
    html = html.replace(
        '<div class="mn__g"><button class="mn__b" type="button" aria-expanded="false" aria-controls="mn-5">',
        '<a class="mn__a" href="#servicios">Servicios</a><div class="mn__g"><button class="mn__b" type="button" aria-expanded="false" aria-controls="mn-5">',
        1,
    )
    html = _actualizar_metadata(html)
    link = '<link rel="stylesheet" href="/css/portada.css?v=38">\n'
    html = html.replace("</head>", link + "</head>", 1)
    script = """<script>(function(){var h=document.documentElement,m=document.querySelector('meta[name="theme-color"]');if(!m)return;function s(){m.content=h.dataset.tema==="claro"?"#f6f7f4":"#050807"}s();new MutationObserver(s).observe(h,{attributes:true,attributeFilter:["data-tema"]})})()</script>\n"""
    html = html.replace("</body>", script + "</body>", 1)
    # la última capa: los dos sistemas (Enlaza canales y Enlaza Cuentas) en toda la portada
    import portada_sistemas
    html = portada_sistemas.aplicar(html)
    return re.sub(r"[ \t]+\n", "\n", html)
