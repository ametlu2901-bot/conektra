"""Una página propia para cada sistema: /enlaza-canales/ y /enlaza-cuentas/ (dic 2026).

Para promocionarlos por separado (anuncios, enlaces en redes, tarjetas). Se arman a partir de la portada ya terminada
(la misma cabecera, pie, estilos y animaciones), con su propio inicio, solo sus secciones, solo sus precios y sus preguntas.
build.py las escribe después de la portada; si la portada cambia de forma, aquí falla con un error claro en vez de en silencio.
"""
import os
import re

import portada_sistemas as P

WA = "50765523134"


def _seccion(html, sid):
    """La <section> completa con id=sid (desde «<section» hasta su «</section>»)."""
    k = html.index(f'id="{sid}"')
    i = html.rindex("<section", 0, k)
    return html[i:html.index("</section>", k) + len("</section>")]


def _seccion_clase(html, clase):
    k = html.index(f'<section class="{clase}"')
    return html[k:html.index("</section>", k) + len("</section>")]


def _entre(html, desde, hasta):
    i = html.index(desde)
    return html[i:html.index(hasta, i)]


def _panel_precios(html, sistema, siguiente):
    i = html.index(f'<div class="precios-panel" role="tabpanel" id="precios-{sistema}"')
    j = html.index(f'<div class="precios-panel" role="tabpanel" id="precios-{siguiente}"', i)
    return html[i:j].replace(" hidden", "", 1)


def _absolutas(html):
    """En /enlaza-…/ las direcciones relativas de la portada (img/, app/…) tienen que salir de la raíz."""
    return re.sub(r'((?:href|src)=")(?!https?:|/|#|mailto:|tel:|data:)([^"]+)"', r'\1/\2"', html)


def _anclas(html):
    """Los enlaces «#seccion» que no existen en la página van a esa sección de la portada."""
    ids = set(re.findall(r'\bid="([^"]+)"', html))
    return re.sub(r'href="#([\w-]+)"', lambda m: m.group(0) if m.group(1) in ids else f'href="/#{m.group(1)}"', html)


def _cabeza(html, titulo, desc, ruta):
    url = f"https://enlazastudio.com/{ruta}/"
    html = re.sub(r"<title>.*?</title>", f"<title>{titulo}</title>", html, count=1, flags=re.S)
    html = re.sub(r'(<meta name="description" content=")[^"]*"', rf'\g<1>{desc}"', html, count=1)
    html = re.sub(r'(<meta property="og:title" content=")[^"]*"', rf'\g<1>{titulo}"', html, count=1)
    html = re.sub(r'(<meta property="og:description" content=")[^"]*"', rf'\g<1>{desc}"', html, count=1)
    html = re.sub(r'(<link rel="canonical" href=")[^"]*"', rf'\g<1>{url}"', html, count=1)
    html = re.sub(r'(<meta property="og:url" content=")[^"]*"', rf'\g<1>{url}"', html, count=1)
    # las versiones en otros idiomas apuntan a la portada; aquí no aplican
    return re.sub(r'\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">', "", html)


def _faq(html, quedan):
    faq = _seccion(html, "dudas")
    items = re.findall(r"<details[^>]*>.*?</details>", faq, re.S)
    elegidos = [d for d in items if any(q in d for q in quedan)]
    if elegidos:
        elegidos[0] = re.sub(r"^<details[^>]*>", "<details open>", elegidos[0])
        elegidos[1:] = [re.sub(r"^<details[^>]*>", "<details>", d) for d in elegidos[1:]]
    return re.sub(r'<div class="faq">.*?</div>\s*</section>', '<div class="faq">\n      ' + "\n      ".join(elegidos) + "\n    </div>\n  </section>", faq, count=1, flags=re.S)


def _fin(html, titulo, texto, boton):
    fin = _seccion_clase(html, "w fin")
    wa = re.search(r'<a class="btn btn--o" href="https://wa\.me/[^"]*"[^>]*>.*?</a>', fin, re.S).group(0)
    return f"""<section class="w fin">
  <h2>{titulo}</h2>
  <p>{texto}</p>
  <div class="hero__btns">{wa}{boton}</div>
</section>"""


def _flecha(html):
    return re.search(r'<a class="btn [^"]*btn--real[^"]*" href="/app/#registro" data-real><span>[^<]*</span> (<svg.*?</svg>)</a>', html, re.S).group(1)


def _armar(portada, ruta, titulo, desc, hero, secciones, fin):
    i_main = portada.index("<main>") + len("<main>")
    f_main = portada.index("</main>")
    fin_viejo = _seccion_clase(portada, "w fin")
    html = portada[:i_main] + "\n  " + hero + "\n\n  " + "\n\n  ".join(secciones) + "\n" + portada[f_main:]
    html = html.replace(fin_viejo, fin, 1)
    html = _cabeza(html, titulo, desc, ruta)
    return _anclas(_absolutas(html))


def _canales(portada):
    flecha = _flecha(portada)
    visual = _entre(portada, '<div class="hero-panel" role="tabpanel" id="panel-canales"', '<div class="hero-panel" role="tabpanel" id="panel-cuentas"')
    visual = visual.replace('<div class="hero-panel" role="tabpanel" id="panel-canales" aria-labelledby="tab-canales">', '<div class="hero-panel">', 1)
    hero = f"""<section class="w hero hero--portada hero--sistema" aria-labelledby="portada-titulo">
    <div class="hero__copy">
      <p class="hero__eyebrow">Enlaza Canales</p>
      <div class="hero__chips"><span class="sello sello--wa">WhatsApp Business oficial</span><span class="sello">Hecho en Panamá</span></div>
      <h1 class="hero__title hero__title--dos" id="portada-titulo">Atiende, cotiza y cobra <br><em>sin perder ni un chat.</em></h1>
      <p class="hero__sub">Todos tus canales en una sola bandeja: WhatsApp, el chat de tu página y el correo del negocio. Un bot contesta por ti a cualquier hora, mandas cotizaciones con un botón y cobras sin revisar capturas.</p>
      <div class="hero__btns hero__btns--dos"><a class="btn btn--v btn--real" href="/app/#registro" data-real><span>Probar Enlaza Canales</span> {flecha}</a><a class="btn btn--o" href="#precios">Ver precios</a></div>
      <p class="hero__nota hero__nota--dos"><span><i>✓</i>Sigues usando tu WhatsApp en el celular</span><span><i>✓</i>Bot programable o con IA</span><span><i>✓</i>2 días gratis, sin tarjeta</span></p>
    </div>
    <div class="hero__visual">
      {visual}
    </div>
  </section>"""
    precios = _seccion(portada, "precios")
    precios = re.sub(r'<div class="hero-tabs precios-tabs".*?</div>', "", precios, count=1, flags=re.S)
    panel = _panel_precios(portada, "canales", "cuentas")
    precios = precios[:precios.index('<div class="precios-panel"')] + panel + '<p class="precios-otro">¿También quieres llevar tu contabilidad? <a href="/enlaza-cuentas/">Conoce Enlaza Cuentas</a> o <a href="/#precios">mira los paquetes con los dos sistemas</a>.</p>\n  </section>'
    secciones = [_seccion_clase(portada, "w con"), _seccion(portada, "producto"), _seccion(portada, "canales"), _seccion(portada, "ia"), _seccion(portada, "prueba"), precios,
                 _faq(portada, ["tarjeta para probar", "WhatsApp en mi celular", "inventar cosas", "saber de tecnología", "Cuánto cobra WhatsApp", "datos son míos"])]
    fin = _fin(portada, "Pruébalo 2 días con tus clientes de verdad.", "Sin tarjeta. Conectas tu WhatsApp, armas tu bot y ves el resultado al terminar la prueba. O escríbenos al +507 6552-3134 y te lo mostramos.",
               f'<a class="btn btn--v btn--real" data-real href="/app/#registro"><span>Probar Enlaza Canales</span> {flecha}</a>')
    return _armar(portada, "enlaza-canales", "Enlaza Canales | WhatsApp, bot, cotizaciones y cobros para negocios en Panamá",
                  "Atiende WhatsApp, el chat de tu página y el correo en una sola bandeja, con bot, cotizaciones y cobros. Hecho en Panamá. Prueba 2 días gratis.",
                  hero, secciones, fin)


TODO_CUENTAS = [
    ("correo", "Bandeja con IA", "Reenvías tus facturas al correo de facturas o las subes. La IA las lee y las pone donde van."),
    ("banco", "Banco que cuadra solo", "Subes el extracto y cada movimiento se cuadra con tus ventas, gastos y pagos."),
    ("itbms", "ITBMS e informe de compras", "El ITBMS del mes calculado y el informe de compras listo para la DGI."),
    ("planilla", "Planilla de Panamá", "Quincenas, Seguro Social, seguro educativo, décimo y vacaciones, con el asiento hecho."),
    ("libros", "Libros y estados financieros", "Diario, mayor, comprobación, estado de resultados, balance y flujo de efectivo."),
    ("inventario", "Inventario y costo de ventas", "Cuentas tus productos al cierre del mes y el costo de ventas sale solo."),
    ("orden", "Proveedores y clientes a crédito", "Lo que debes y lo que te deben, con vencimientos, pagos y estados de cuenta."),
    ("equipo", "Tu contador y tu equipo", "Cada uno con su rol: quien registra, quien solo mira y quien lleva la contabilidad."),
    ("chispa", "Asistente con IA", "Pregúntale cómo vas o qué te falta, y registra contigo. Su IA mejora con tu plan."),
    ("ojo", "Cierre del mes guiado", "Una lista de lo que falta revisar; al cerrar, el mes queda protegido."),
]


def _bento():
    """«Todo lo que hace» como mosaico: tarjetas de distinto tamaño, cada una con un pedacito de la app funcionando."""
    I = P.ICO
    ok = '<i class="bc__ok" aria-hidden="true">✓</i>'
    def t(clase, ico, titulo, texto, vista):
        return f'<article class="bc {clase}"><div class="bc__vista" aria-hidden="true">{vista}</div><div class="bc__txt"><span class="bc__ico">{I[ico]}</span><h3>{titulo}</h3><p>{texto}</p></div></article>'
    bandeja = ('<ul class="bc-docs">'
               '<li><span class="bc-doc bc-doc--pdf">PDF</span><b>Factura · Distribuidora La Económica</b><em class="bc-tag bc-tag--v">En Gastos</em></li>'
               '<li><span class="bc-doc bc-doc--xls">XLS</span><b>Estado de cuenta · Banco General</b><em class="bc-tag bc-tag--a">En Banco</em></li>'
               '<li><span class="bc-doc bc-doc--img">IMG</span><b>Comprobante de Yappy · $640.00</b><em class="bc-tag bc-tag--v">Cobrado</em></li>'
               '<li class="bc-docs__duda"><span class="bc-doc">?</span><b>Nota sin RUC · $20.00</b><em class="bc-tag bc-tag--n">Revísala tú</em></li></ul>')
    banco = ('<div class="bc-banco"><b>42<small>/43</small></b><span>movimientos cuadrados</span>'
             '<i class="bc-barra"><i></i></i></div>')
    itbms = ('<div class="bc-itbms"><small>ITBMS de diciembre</small><b>$176.48</b><span>vence el 15 de enero</span></div>')
    asistente = ('<div class="bc-chat"><span class="bc-chat__yo">¿Cómo voy este mes?</span>'
                 '<span class="bc-chat__ia"><i>✦</i>Vendiste <b>$4,061</b>, 135 % más que noviembre. Te queda libre <b>$2,801</b> y tienes 1 factura vencida.</span>'
                 '<span class="bc-chat__sug"><em>¿Qué me falta para cerrar?</em><em>¿Cuánto ITBMS pago?</em><em>¿Quién me debe?</em></span></div>')
    planilla = ('<div class="bc-pl"><span class="bc-av" style="--a:#e0892b">MR</span><span class="bc-av" style="--a:#2f7be8">LP</span>'
                '<span class="bc-av" style="--a:#16a35c">AG</span><em class="bc-tag bc-tag--v">Quincena aprobada</em></div>')
    cierre = ('<ul class="bc-check"><li>' + ok + 'Banco cuadrado</li><li>' + ok + 'Facturas revisadas</li><li class="pend"><i class="bc__ok" aria-hidden="true"></i>Cerrar noviembre</li></ul>')
    libros = ('<div class="bc-tabla"><span><b>1101</b> Caja</span><span>$399.67</span><span><b>1102</b> Banco</span><span>$4,063.90</span><span><b>4101</b> Ventas</span><span>$4,103.89</span></div>')
    inventario = ('<div class="bc-cajas"><i></i><i></i><i></i><span>Costo de ventas<b>$1,218.40</b></span></div>')
    credito = ('<div class="bc-deben"><small>Te deben</small><b>$1,280.00</b><span><i class="bc-pt bc-pt--r"></i>1 vencida · Clínica Sonrisa</span></div>')
    equipo = ('<div class="bc-roles"><em>Dueño</em><em>Contador</em><em>Registra</em><em>Solo mira</em></div>')
    I2 = lambda ico, txt: f'<li><span class="bc__ico">{I[ico]}</span>{txt}</li>'
    ademas = ('<div class="bc-ademas"><b>Y además</b><ul>' + I2("libros", "Libros y estados financieros") + I2("inventario", "Inventario y costo de ventas")
              + I2("orden", "Proveedores y clientes a crédito") + I2("equipo", "Tu contador y tu equipo, cada uno con su rol") + '</ul></div>')
    return ('<div class="bento-c bento-c--top">'
            + t("bc--bandeja", "correo", "Bandeja con IA", "Reenvías tus facturas o las subes. La IA las lee y las pone donde van; tú solo miras lo dudoso.", bandeja)
            + t("bc--asis", "chispa", "Asistente con IA", "Pregúntale cómo vas o qué te falta, y registra contigo. Su IA mejora con tu plan.", asistente)
            + '</div><div class="bento-c bento-c--cuatro">'
            + t("bc--banco", "banco", "Banco que cuadra solo", "Cada movimiento del extracto se cuadra con tus ventas, gastos y pagos.", banco)
            + t("bc--itbms", "itbms", "ITBMS listo", "El ITBMS del mes y el informe de compras para la DGI.", itbms)
            + t("bc--pl", "planilla", "Planilla de Panamá", "Quincenas, Seguro Social, décimo y vacaciones, con el asiento hecho.", planilla)
            + t("bc--cierre", "ojo", "Cierre del mes guiado", "Lo que falta revisar, y el mes queda protegido al cerrar.", cierre)
            + '</div>' + ademas)


def _cuentas(portada):
    flecha = _flecha(portada)
    visual = _entre(portada, '<div class="hero-panel" role="tabpanel" id="panel-cuentas"', '<p class="hero__visual-help">La IA lee')
    visual = visual.replace('<div class="hero-panel" role="tabpanel" id="panel-cuentas" aria-labelledby="tab-cuentas" hidden>', '<div class="hero-panel">', 1).replace(' loading="lazy"', ' fetchpriority="high"', 1)
    hero = f"""<section class="w hero hero--portada hero--sistema hero--cuentas" aria-labelledby="portada-titulo">
    <div class="hero__copy">
      <p class="hero__eyebrow hero__eyebrow--cuentas">Enlaza Cuentas</p>
      <div class="hero__chips"><span class="sello sello--cuentas">Contabilidad con IA</span><span class="sello">Hecho para Panamá</span></div>
      <h1 class="hero__title hero__title--dos hero__title--cuentas" id="portada-titulo">Tu contabilidad al día, <br><em>sin pelearte con el Excel.</em></h1>
      <p class="hero__sub">Ventas, gastos, banco, ITBMS y planilla en un solo lugar. La IA lee tus facturas y cuadra tu banco; tú solo revisas lo dudoso, y tu contador entra con su propio acceso.</p>
      <div class="hero__btns hero__btns--dos"><a class="btn btn--real btn--real-cuentas" href="/cuentas/#registro" data-real><span>Probar Enlaza Cuentas</span> {flecha}</a><a class="btn btn--o" href="/cuentas/#demo">Ver la demostración</a></div>
      <p class="hero__nota hero__nota--dos"><span><i>✓</i>La IA lee tus facturas</span><span><i>✓</i>Excel listo para tu contador</span><span><i>✓</i>Planes desde $19 al mes</span></p>
    </div>
    <div class="hero__visual">
      {visual}
        <p class="hero__visual-help">La IA lee lo que llega a tu correo de facturas y lo pone en su sección; tú solo miras lo dudoso.</p>
      </div>
    </div>
  </section>"""
    tarjetas = _bento()
    todo = f"""<section class="w sec todo-cuentas" id="todo" aria-labelledby="todo-titulo">
    <div class="sec__cab">
      <span class="etiqueta etiqueta--vio">Enlaza Cuentas · todo lo que hace</span>
      <h2 id="todo-titulo">Todo lo de tu contabilidad, en un solo lugar</h2>
      <p>Pensado para cómo trabaja un negocio en Panamá, y para que cualquier contador se sienta en casa.</p>
    </div>
    {tarjetas}
  </section>"""
    precios = _seccion(portada, "precios")
    precios = re.sub(r'<div class="hero-tabs precios-tabs".*?</div>', "", precios, count=1, flags=re.S)
    panel = _panel_precios(portada, "cuentas", "combo")
    precios = precios[:precios.index('<div class="precios-panel"')] + panel + '<p class="precios-otro">¿También atiendes clientes por WhatsApp? <a href="/enlaza-canales/">Conoce Enlaza Canales</a> o <a href="/#precios">mira los paquetes con los dos sistemas</a>.</p>\n  </section>'
    secciones = [todo, _seccion(portada, "cuentas"), precios,
                 _faq(portada, ["tarjeta para probar", "reemplaza a mi contador", "llegan mis facturas", "saber de tecnología", "datos son míos"])]
    fin = _fin(portada, "Pon tus cuentas al día esta semana.", "Prueba Enlaza Cuentas 7 días, sin tarjeta, o mira la demostración con una panadería de ejemplo. Si quieres, te ayudamos a cargar tus saldos.",
               f'<a class="btn btn--real btn--real-cuentas" data-real href="/cuentas/#registro"><span>Probar Enlaza Cuentas</span> {flecha}</a>')
    return _armar(portada, "enlaza-cuentas", "Enlaza Cuentas | Contabilidad con IA para negocios en Panamá",
                  "Ventas, gastos, banco que cuadra solo, ITBMS, planilla y estados financieros. La IA lee tus facturas. Hecho para Panamá. Prueba 7 días gratis.",
                  hero, secciones, fin)


def generar(raiz, portada, prefijo=""):
    """Escribe las dos páginas. Devuelve sus rutas (para el sitemap)."""
    hechas = []
    canales = _canales(portada)
    # Inventario usa la misma barra y el mismo pie; su contenido lo pone portada_sencilla (inventario.pagina)
    inv = _cabeza(canales, "Enlaza Inventario | Control de inventario y bodegas para empresas en Panamá",
                  "Existencias por bodega, código QR por producto, pedidos a proveedores y modo bodega en el teléfono. Planes desde $39 al mes. Hecho en Panamá.",
                  "enlaza-inventario")
    for ruta, html in (("enlaza-canales", canales), ("enlaza-cuentas", _cuentas(portada)), ("enlaza-inventario", inv)):
        carpeta = os.path.join(raiz, prefijo + ruta)
        os.makedirs(carpeta, exist_ok=True)
        with open(os.path.join(carpeta, "index.html"), "w", encoding="utf-8", newline="\n") as f:
            f.write(html)
        hechas.append(ruta + "/")   # con barra final, igual que las demás páginas del mapa del sitio
    return hechas
