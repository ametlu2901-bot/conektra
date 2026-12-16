"""Portada con los dos sistemas de Enlaza Studio (dic 2026): Enlaza canales (automatizaciones) y Enlaza Cuentas (contabilidad).

Es la última capa de la portada (la llama portada_principal.aplicar): cambia el inicio (texto y pestañas con los dos
sistemas), marca las secciones de canales como suyas, agrega la sección de Enlaza Cuentas, y pone los dos sistemas en
precios, preguntas, el cierre, el pie y el menú. No inventa precios: Enlaza Cuentas no tiene planes publicados.
"""
import re

WA = "https://wa.me/50765523134?text="
WA_CUENTAS = WA + "Hola%20Enlaza%20Studio%2C%20quiero%20saber%20m%C3%A1s%20de%20Enlaza%20Cuentas%20para%20mi%20negocio."
DEMO_CUENTAS = "/cuentas/#demo"


def _svg(cuerpo, extra=""):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true"{extra}>{cuerpo}</svg>')


ICO_LIBRO = _svg('<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/>')
ICO = {
    "banco": _svg('<path d="M3.5 9.5 12 4l8.5 5.5M5.5 10v7M10 10v7M14 10v7M18.5 10v7M3.5 20h17"/>'),
    "itbms": _svg('<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h3.5"/><path d="m14 15.5 1.5 1.5 3-3"/>'),
    "planilla": _svg('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><path d="M16 7.5h4.5M16 11h4.5M17.5 14.5h3"/>'),
    "inventario": _svg('<path d="M3.5 8 12 4l8.5 4v8L12 20l-8.5-4z"/><path d="M3.5 8 12 12l8.5-4M12 12v8"/>'),
    "libros": ICO_LIBRO,
    "equipo": _svg('<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="8" r="2.4"/><path d="M2.8 19c.5-3 2.6-4.6 5.2-4.6s4.7 1.6 5.2 4.6M14 13.6c2.6-.4 5.2.9 6.2 4.4"/>'),
    "chispa": _svg('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
    "correo": _svg('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7 7.5 6 7.5-6"/>'),
    "ojo": _svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>'),
    "orden": _svg('<rect x="3.5" y="4" width="7" height="7" rx="1.8"/><rect x="13.5" y="4" width="7" height="7" rx="1.8"/><rect x="3.5" y="13" width="7" height="7" rx="1.8"/><path d="m14 16.5 2 2 4-4"/>'),
}


def _rep(html, viejo, nuevo, cuenta=1):
    if viejo not in html:
        raise ValueError("portada_sistemas: no se encontró «%s»" % viejo[:70])
    return html.replace(viejo, nuevo, cuenta)


def _hero(html):
    i = html.index('<section class="w hero hero--portada"')
    f = html.index("</section>", i) + len("</section>")
    hero = html[i:f]
    hero = _rep(hero, '<p class="hero__eyebrow">Atención, ventas y contabilidad, mejor conectadas · Panamá</p>',
                '<p class="hero__eyebrow">Dos sistemas, una cuenta · Hecho en Panamá</p>')
    hero = re.sub(r'<h1 class="hero__title" id="portada-titulo">.*?</h1>',
                  '<h1 class="hero__title" id="portada-titulo">Tus ventas y tus cuentas, <em>sin perder el hilo.</em></h1>', hero, count=1, flags=re.S)
    hero = re.sub(r'<p class="hero__sub">.*?</p>',
                  '<p class="hero__sub"><b>Enlaza canales</b> atiende, cotiza y cobra por WhatsApp y tus otros canales. '
                  '<b>Enlaza Cuentas</b> lleva tu contabilidad con IA: lee tus facturas, cuadra tu banco y deja todo listo para tu contador. '
                  'Entras a los dos con una sola cuenta.</p>', hero, count=1, flags=re.S)
    hero = _rep(hero, '<a class="btn btn--o hero__servicios" href="#servicios">Ver soluciones <span aria-hidden="true">↓</span></a>',
                '<a class="btn btn--o hero__servicios" href="#servicios">Conocer los dos sistemas <span aria-hidden="true">↓</span></a>')
    hero = hero.replace("te lleva a la app real", "te lleva a Enlaza canales", 1)
    # las tres marcas de abajo: una de cada sistema y la de la prueba
    hero = re.sub(r'<p class="hero__nota">.*?</p>',
                  '<p class="hero__nota"><span><i>✓</i>Conexión oficial con WhatsApp Business</span>'
                  '<span><i>✓</i>La IA lee tus facturas y extractos</span><span><i>✓</i>Sin tarjeta para probar</span></p>', hero, count=1, flags=re.S)
    # a la derecha: dos pestañas, la demostración de canales (como estaba) y Enlaza Cuentas
    v0 = hero.index('<div class="hero__visual">')
    v1 = hero.rindex("</div>", v0, hero.rindex("</section>"))
    canales = hero[v0 + len('<div class="hero__visual">'):v1]
    canales = canales.replace("<b>Así se ve tu negocio en Enlaza</b><small>Un panel para atender y dar seguimiento</small>",
                              "<b>Enlaza canales</b><small>Tus chats, tu bot, cotizaciones y cobros en un panel</small>")
    cuentas = f"""
        <div class="hero__visual-label"><span class="hero__visual-dot hero__visual-dot--cuentas"></span><span><b>Enlaza Cuentas</b><small>Lo que tienes que hacer, cuánto te queda libre y cómo va el mes</small></span></div>
        <div class="hero-cuentas">
          <div class="hero-cuentas__barra"><span class="demo-vivo__pts" aria-hidden="true"><i></i><i></i><i></i></span><span class="hero-cuentas__vivo"><i></i>Demostración con datos de ejemplo</span></div>
          <img class="hero-cuentas__img" src="/img/cuentas-resumen-1440.webp" alt="Resumen de Enlaza Cuentas: tareas pendientes, dinero libre y cómo va el mes de una panadería de ejemplo" width="1440" height="791" loading="lazy">
          <div class="hero-cuentas__velo"><a class="btn hero-cuentas__btn" href="{DEMO_CUENTAS}">Probar la demostración <span aria-hidden="true">→</span></a><small>Datos de ejemplo: toca lo que quieras, nada se guarda.</small></div>
        </div>
        <p class="hero__visual-help">La IA lee lo que llega a tu correo de facturas y lo pone en su sección; tú solo miras lo dudoso.</p>"""
    visual = f"""<div class="hero__visual">
      <div class="hero-tabs" role="tablist" aria-label="Los dos sistemas">
        <button type="button" role="tab" id="tab-canales" aria-controls="panel-canales" aria-selected="true" data-sistema="canales"><i></i>Enlaza canales</button>
        <button type="button" role="tab" id="tab-cuentas" aria-controls="panel-cuentas" aria-selected="false" tabindex="-1" data-sistema="cuentas"><i></i>Enlaza Cuentas <b>Nuevo</b></button>
      </div>
      <div class="hero-panel" role="tabpanel" id="panel-canales" aria-labelledby="tab-canales">{canales}</div>
      <div class="hero-panel" role="tabpanel" id="panel-cuentas" aria-labelledby="tab-cuentas" hidden>{cuentas}
      </div>
    </div>"""
    hero = hero[:v0] + visual + hero[v1 + len("</div>"):]
    return html[:i] + hero + html[f:]


SECCION_CUENTAS = f"""
  <section class="w sec cuentas-sec" id="cuentas" aria-labelledby="cuentas-titulo">
    <div class="sec__cab">
      <span class="etiqueta etiqueta--vio">{ICO_LIBRO} Enlaza Cuentas · contabilidad</span>
      <h2 id="cuentas-titulo">Tu contabilidad, cuadrada y al día</h2>
      <p>Lo que llega a tu correo de facturas, o lo que subes, la IA lo lee y lo pone donde va. Tú solo revisas lo que necesita tu ojo, y tu contador entra con su propio acceso.</p>
    </div>
    <ol class="cuentas-pasos">
      <li><span class="cuentas-pasos__n">1</span><span class="cuentas-pasos__ico">{ICO["correo"]}</span><b>Llega</b><span>Por correo o lo subes: facturas, extractos del banco, comprobantes de pago y notas de crédito, en PDF, foto, Word o Excel.</span></li>
      <li><span class="cuentas-pasos__n">2</span><span class="cuentas-pasos__ico">{ICO["chispa"]}</span><b>La IA ve qué es</b><span>Y lo compara con lo que ya tienes: tus proveedores, los montos de siempre y el banco.</span></li>
      <li><span class="cuentas-pasos__n">3</span><span class="cuentas-pasos__ico">{ICO["orden"]}</span><b>Lo pone en su sección</b><span>Gastos, banco, ventas, cobros o proveedores, y te avisa. Lo dudoso queda en la Bandeja para que lo mires.</span></li>
    </ol>
    <div class="cuentas-grid">
      <article class="cuentas-item"><span>{ICO["banco"]}</span><h3>El banco cuadra solo</h3><p>Cada movimiento del extracto se empareja con su venta, cobro, gasto o pago. La conciliación te dice qué falta.</p></article>
      <article class="cuentas-item"><span>{ICO["itbms"]}</span><h3>El ITBMS del mes</h3><p>Lo cobrado y lo pagado por tasa, con retenciones y notas de crédito, y el informe de compras para tu contador.</p></article>
      <article class="cuentas-item"><span>{ICO["planilla"]}</span><h3>Planilla de Panamá</h3><p>Quincena o mes, décimo tercer mes, seguro social y educativo, ISR por tramos y prestaciones, con tasas que se pueden ajustar.</p></article>
      <article class="cuentas-item"><span>{ICO["inventario"]}</span><h3>Inventario y costo de ventas</h3><p>El conteo de fin de mes ajusta solo el costo de ventas y te muestra tu margen bruto.</p></article>
      <article class="cuentas-item"><span>{ICO["libros"]}</span><h3>Libros para tu contador</h3><p>Diario, mayor, comprobación, estados financieros y cierre del mes. Nada se borra: queda el historial de cada cambio.</p></article>
      <article class="cuentas-item"><span>{ICO["equipo"]}</span><h3>Tu equipo, con su rol</h3><p>Tu contador lleva todo, quien te ayuda solo registra y un socio solo mira. El contador ve a todos sus clientes en un panel.</p></article>
    </div>
    <div class="cuentas-asis">
      <span class="cuentas-asis__ico">{ICO["chispa"]}</span>
      <p><b>Y un asistente con IA que conoce tu contabilidad.</b> Pregúntale cómo vas, qué te falta para cerrar el mes o cuánto ITBMS te toca, y registra gastos y ventas contigo; siempre te pregunta antes. Viene en el plan más completo.</p>
      <div class="cuentas-asis__acc"><a class="btn cuentas-asis__btn" href="{DEMO_CUENTAS}">Ver la demostración <span aria-hidden="true">→</span></a><a class="cuentas-asis__sec" href="{WA_CUENTAS}" target="_blank" rel="noopener">Escríbenos</a></div>
    </div>
  </section>
"""

PREGUNTAS = """<details><summary>¿Tengo que usar los dos sistemas?</summary><p>No. Usas Enlaza canales, Enlaza Cuentas o los dos, con la misma cuenta. Cada uno funciona por su lado.</p></details>
      <details><summary>¿Enlaza Cuentas reemplaza a mi contador?</summary><p>No: le facilita el trabajo. Tu contador entra con su propio acceso, ve tus libros, tus estados y tus impuestos, y cierra el mes contigo.</p></details>
      <details><summary>¿Cómo llegan mis facturas a Enlaza Cuentas?</summary><p>Las reenvías a tu correo de facturas o las subes (PDF, foto, Word o Excel). La IA las lee, las compara con lo que ya tienes y registra lo que está claro; lo dudoso queda para que lo revises.</p></details>
      """

ITEM_MENU = (f'<a class="mn__i" href="/#cuentas"><span class="ico-l" aria-hidden="true">{ICO_LIBRO}</span>'
             '<span><b>Enlaza Cuentas <em class="mn__nuevo">Nuevo</em></b><small>Tu contabilidad con IA, cuadrada y al día</small></span></a>')


def aplicar(html):
    html = _hero(html)
    # las secciones de canales: que se note de qué sistema son
    for viejo, nuevo in (("</svg> Del chat al pago</span>", "</svg> Enlaza canales · del chat al pago</span>"),
                         ("</svg> Canales</span>", "</svg> Enlaza canales · canales</span>"),
                         ("</svg> Bot con IA</span>", "</svg> Enlaza canales · bot con IA</span>"),
                         ("</svg> Prueba gratis</span>", "</svg> Enlaza canales · prueba gratis</span>"),
                         ("</svg> Precios</span>", "</svg> Precios de Enlaza canales</span>")):
        html = _rep(html, viejo, nuevo)
    # la sección de Enlaza Cuentas, después de las de canales y antes de la prueba
    html = _rep(html, '<section class="w sec" id="prueba">', SECCION_CUENTAS + '  <section class="w sec" id="prueba">')
    # precios: Enlaza Cuentas no tiene planes publicados (no se inventan)
    i = html.index('id="precios"')
    f = html.index("</section>", i)
    html = html[:f] + (f'<p class="precios-cuentas">{ICO_LIBRO}<span>¿Te interesa <b>Enlaza Cuentas</b>? '
                       f'<a href="{WA_CUENTAS}" target="_blank" rel="noopener">Escríbenos</a> y te contamos cómo empezar.</span></p>\n  ') + html[f:]
    # preguntas: las de los dos sistemas, después de la primera
    i = html.index('<div class="faq">')
    f = html.index("</details>", i) + len("</details>")
    html = html[:f] + "\n      " + PREGUNTAS + html[f:]
    # el cierre
    html = re.sub(r'(<section class="w fin">\s*<h2>).*?(</h2>\s*<p>).*?(</p>)',
                  r'\1Empieza con un sistema o con los dos.\2Prueba Enlaza canales un día sin tarjeta, o escríbenos al +507 6552-3134 y te mostramos Enlaza Cuentas.\3',
                  html, count=1, flags=re.S)
    # el pie
    html = _rep(html, "<p>Todos tus chats, tu bot, tus cotizaciones y tus cobros en un solo lugar. Hecho para negocios en Panamá.</p>",
                "<p>Enlaza canales para atender, cotizar y cobrar; Enlaza Cuentas para llevar tu contabilidad. Hecho para negocios en Panamá.</p>")
    html = _rep(html, '<div><h4>Producto</h4><ul>', f'<div><h4>Producto</h4><ul><li><a href="/#cuentas">Enlaza Cuentas</a></li>')
    # el menú: Enlaza Cuentas primero en «Producto»
    i = html.index('<div class="mn__p" id="mn-1"><div class="mn__cols">')
    j = i + len('<div class="mn__p" id="mn-1"><div class="mn__cols">')
    html = html[:j] + ITEM_MENU + html[j:]
    # el script de las pestañas del inicio
    html = _rep(html, "</head>", '<script src="/js/portada-sistemas.js?v=1" defer></script>\n</head>')
    return html
