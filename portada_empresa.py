"""Aspecto empresarial de la portada (dic 2026): sobrio, ordenado y sin adornos.

Es la última capa: css/empresa.css cambia el aspecto y aquí solo se mueve una sección. Para volver al
diseño anterior basta con no llamar a aplicar() en build.py.
"""
import portada_principal

def _ico(trazo):
    return f'<i><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{trazo}"/></svg></i>'


CHAT = "M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"
HOJA = "M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4"
LISTO = "M20 6 9 17l-5-5"


def _notas(sistema, datos):
    oculto = "" if sistema == "canales" else " hidden"
    filas = "".join(f'<li class="emp-nota emp-nota--{i}">{_ico(t)}<span><b>{b}</b><small>{s}</small></span></li>' for i, (t, b, s) in enumerate(datos, 1))
    return f'<ul class="emp-notas" data-enc-de="{sistema}" aria-hidden="true"{oculto}>{filas}</ul>'


NOTAS = _notas("canales", [(CHAT, "Respondió el bot", "Precios y horario"), (HOJA, "Cotización enviada", "Mudanza local · $290"), (LISTO, "Cobro por Yappy", "$290 recibido")]) \
    + _notas("cuentas", [(HOJA, "Factura leída", "Proveedor · $42.80"), (LISTO, "Banco cuadrado", "Movimientos al día"), (CHAT, "Te queda libre", "$2,801.29")])


# La primera pantalla: título centrado y debajo el sistema de verdad (en vez del teléfono dentro de la caja verde).
VISTA = """  <div class="emp-escena">
    <figure class="emp-vista">
      <div class="emp-vista__barra" aria-hidden="true"><i></i><i></i><i></i></div>
      <picture data-enc-de="canales"><source media="(max-width: 700px)" srcset="/img/portada-bandeja-cel.webp?v=2" width="780" height="1090"><img src="/img/portada-bandeja.webp" width="2160" height="1290" alt="Bandeja de Enlaza canales: los chats, la conversación con el bot y la ficha del cliente" fetchpriority="high"></picture>
      <picture data-enc-de="cuentas" hidden><img src="/img/cuentas-resumen-1440.webp" width="1440" height="883" alt="Resumen de Enlaza Cuentas: dinero libre, ventas y gastos del mes" loading="lazy"></picture>
      <figcaption>El sistema real, con datos de ejemplo.</figcaption>
    </figure>
    """ + NOTAS + """
  </div>
  </section>"""


def _primera_pantalla(html):
    hero = portada_principal._elemento(html, "section", "hero")
    nuevo = hero[: hero.rindex("</section>")] + VISTA
    nuevo = nuevo.replace("Escribe el nombre de tu negocio y míralo funcionando", "Nombre de tu negocio")
    nuevo = nuevo.replace('placeholder="Ej.: Panadería Rosa"', 'placeholder="Nombre de tu negocio"')
    return html.replace(hero, nuevo, 1)



def aplicar(html):
    html = _primera_pantalla(html)
    # Los dos sistemas se presentan arriba, justo después de «Funciona con», y no a mitad de la página.
    servicios = portada_principal._elemento(html, "section", "home-services")
    funciona = portada_principal._elemento(html, "section", "con")
    html = html.replace(servicios, "", 1)
    html = html.replace(funciona, funciona + "\n  " + servicios, 1)
    return html.replace("</head>", '<link rel="stylesheet" href="/css/empresa.css?v=8">\n</head>', 1)
