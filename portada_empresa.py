"""Aspecto empresarial de la portada (dic 2026): sobrio, ordenado y sin adornos.

Es la última capa: css/empresa.css cambia el aspecto y aquí solo se mueve una sección. Para volver al
diseño anterior basta con no llamar a aplicar() en build.py.
"""
import portada_principal

# La primera pantalla: título centrado y debajo el sistema de verdad (en vez del teléfono dentro de la caja verde).
VISTA = """  <figure class="emp-vista">
      <div class="emp-vista__barra" aria-hidden="true"><i></i><i></i><i></i></div>
      <picture data-enc-de="canales"><source media="(max-width: 700px)" srcset="/img/portada-bandeja-cel.webp?v=2" width="780" height="1090"><img src="/img/portada-bandeja.webp" width="2160" height="1290" alt="Bandeja de Enlaza canales: los chats, la conversación con el bot y la ficha del cliente" fetchpriority="high"></picture>
      <picture data-enc-de="cuentas" hidden><img src="/img/cuentas-resumen-1440.webp" width="1440" height="883" alt="Resumen de Enlaza Cuentas: dinero libre, ventas y gastos del mes" loading="lazy"></picture>
      <figcaption>El sistema real, con datos de ejemplo.</figcaption>
    </figure>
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
    return html.replace("</head>", '<link rel="stylesheet" href="/css/empresa.css?v=6">\n</head>', 1)
