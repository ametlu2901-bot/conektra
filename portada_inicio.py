"""La portada ordenada (dic 2026, pedido del dueño): entender en segundos qué es Enlaza y entrar sin vueltas.

Última capa de la portada (después de portada_empresa.py). Hace tres cosas:
  • primera pantalla: título corto, dos acciones y el producto real con el recorrido en cuatro pasos;
  • orden: los dos productos, cómo empezar, el detalle en pestañas, servicios, precios y preguntas;
  • ajustes de texto en las tarjetas de los dos productos.
Para volver a la portada anterior basta con no llamar a aplicar() en build.py. Estilos: css/inicio.css; guion: js/inicio.js.
"""
import hashlib
import os
import re

import portada_principal as P

RAIZ = os.path.dirname(os.path.abspath(__file__))
FLECHA = ('<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
          'stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>')

# (paso, título de la nota, detalle de la nota)
PASOS_CANALES = [
    ("El cliente escribe por WhatsApp", "María Rodríguez", "¿Hacen mudanzas el sábado?"),
    ("El bot responde", "Respondió el bot", "Precios y horario, al momento"),
    ("Envías la cotización", "Cotización enviada", "Mudanza local · $290"),
    ("Registras el cobro", "Cobro por Yappy", "$290 · lo confirmas tú"),
]
PASOS_CUENTAS = [
    ("Llega tu factura", "Factura recibida", "Por correo o subida por ti"),
    ("La IA la lee", "Factura leída", "Proveedor · $42.80"),
    ("Se compara con el banco", "Banco cuadrado", "Movimiento encontrado"),
    ("Libros para tu contador", "Listo para revisar", "Tú miras lo dudoso"),
]


def _vista(sistema, pasos, imagen, pie, demo):
    oculto = "" if sistema == "canales" else " hidden"
    ruta = "".join(f'<li><button type="button" data-paso="{i}" aria-pressed="{str(i == 0).lower()}"><i>{i + 1}</i><span>{t}</span></button></li>'
                   for i, (t, _, _) in enumerate(pasos))
    notas = "".join(f'<p class="pi-nota pi-nota--{i}{" activa" if i == 0 else ""}" data-nota="{i}"><b>{t}</b><small>{d}</small></p>'
                    for i, (_, t, d) in enumerate(pasos))
    return f"""
      <div class="pi-vista pi-vista--{sistema}" id="pi-{sistema}" role="tabpanel" aria-labelledby="pi-t-{sistema}"{oculto}>
        <ol class="pi-ruta" aria-label="El recorrido, paso a paso">{ruta}</ol>
        <div class="pi-marco">
          <figure>{imagen}<figcaption><span>{pie}</span><a href="{demo}">Abrir la demostración {FLECHA}</a></figcaption></figure>
          <div class="pi-notas" aria-hidden="true">{notas}</div>
        </div>
      </div>"""


def _hero():
    bandeja = ('<picture><source media="(max-width: 700px)" srcset="/img/portada-bandeja-cel.webp?v=3" width="780" height="1090">'
               '<img src="/img/portada-bandeja.webp?v=3" width="2160" height="1290" alt="Bandeja de Enlaza canales: los chats, la conversación con el bot y la ficha del cliente" fetchpriority="high"></picture>')
    cuentas = '<img src="/img/cuentas-resumen-1440.webp" width="1440" height="883" alt="Resumen de Enlaza Cuentas: dinero libre, ventas y gastos del mes" loading="lazy">'
    return f"""<section class="w hero pi" aria-labelledby="portada-titulo">
    <div class="pi-texto">
      <p class="pi-ojo">Hecho en Panamá</p>
      <h1 id="portada-titulo">Tu negocio, <em>conectado.</em></h1>
      <p class="pi-sub">Atiende clientes, automatiza conversaciones y organiza tus cuentas desde Enlaza Studio.</p>
      <div class="pi-acciones">
        <a class="btn btn--v btn--real pi-crear" href="/app/#registro" data-real><span>Crear cuenta gratis</span> {FLECHA}</a>
        <a class="pi-demo" href="/app/#demo">Ver demostración</a>
      </div>
      <p class="pi-nota-prueba">Sin tarjeta · Prueba de 1 día en Enlaza canales y de 7 días en Enlaza Cuentas</p>
    </div>
    <div class="pi-producto">
      <div class="pi-cambio" role="tablist" aria-label="Producto que se muestra">
        <button type="button" role="tab" id="pi-t-canales" aria-controls="pi-canales" aria-selected="true">Enlaza canales</button>
        <button type="button" role="tab" id="pi-t-cuentas" aria-controls="pi-cuentas" aria-selected="false" tabindex="-1">Enlaza Cuentas</button>
      </div>{_vista("canales", PASOS_CANALES, bandeja, "El sistema real, con datos de ejemplo.", "/app/#demo")}{_vista("cuentas", PASOS_CUENTAS, cuentas, "Enlaza Cuentas, con datos de ejemplo.", "/cuentas/#demo")}
    </div>
  </section>"""


# (id de la sección, nombre de su pestaña)
DETALLES = [("demo-mira", "Míralo por dentro"), ("producto", "Del chat al pago"), ("canales", "Canales"),
            ("ia", "Los bots"), ("cuentas", "Contabilidad"), ("prueba", "Día de prueba")]


def _cambiar(html, viejo, nuevo):
    assert viejo in html, f"portada_inicio: no encontré «{viejo[:60]}»"
    return html.replace(viejo, nuevo, 1)


def _seccion(main, prueba, nombre):
    for ini, fin, etiqueta, fragmento in P._secciones(main):
        if prueba(etiqueta):
            return ini, fin, fragmento
    raise ValueError(f"portada_inicio: falta la sección {nombre}")


def _sacar(main, sec):
    ini, fin, fragmento = _seccion(main, lambda e: f'id="{sec}"' in e, sec)
    return main[:ini] + main[fin:], fragmento


def _productos(main):
    main = _cambiar(main, "Atiende, cotiza y cobra con orden.", "Atiendes, cotizas y cobras desde una sola bandeja.")
    main = _cambiar(main, "WhatsApp, Messenger, chat web y correo en una sola bandeja", "Conversaciones de WhatsApp, chat web y correo")
    main = _cambiar(main, "Tu contabilidad, cuadrada y al día.", "Organiza la contabilidad de tu negocio con ayuda de IA.")
    return _cambiar(main, '<a href="/precios/" class="home-sistema__sec">Ver planes</a>',
                    '<a href="/app/#demo" class="home-sistema__sec">Ver demostración</a><a href="/precios/" class="home-sistema__sec">Ver planes</a>')


def _empezar(main):
    main = _cambiar(main, '<section class="w sec enc-pasos" aria-labelledby="pasos-titulo">',
                    '<section class="w sec enc-pasos" id="empezar" aria-labelledby="pasos-titulo">')
    ini, fin, fragmento = _seccion(main, lambda e: 'id="empezar"' in e, "empezar")
    extra = ('<p class="pi-tambien">¿Vas a usar Enlaza Cuentas? Entras con la misma cuenta, pones los datos de tu empresa y subes tu primera factura.</p>\n'
             '    <p class="pi-tambien">¿Prefieres mirar primero? <a href="/app/#demo">Demostración de Canales</a> · <a href="/cuentas/#demo">Demostración de Cuentas</a></p>\n  ')
    k = fragmento.rindex("</section>")
    return main[:ini] + fragmento[:k] + extra + fragmento[k:] + main[fin:]


def _detalles(main):
    paneles, botones = [], []
    for i, (sec, nombre) in enumerate(DETALLES):
        main, fragmento = _sacar(main, sec)
        primero = i == 0
        botones.append(f'<button type="button" role="tab" id="pi-d-{sec}" aria-controls="pi-p-{sec}" aria-selected="{str(primero).lower()}"'
                       f'{"" if primero else " tabindex=" + chr(34) + "-1" + chr(34)}>{nombre}</button>')
        paneles.append(f'<div class="pi-panel" id="pi-p-{sec}" role="tabpanel" aria-labelledby="pi-d-{sec}"{"" if primero else " hidden"}>\n  {fragmento}\n  </div>')
    bloque = ('<div class="pi-detalles" id="detalles">\n'
              '  <div class="pi-detalles__cab w"><p>Conoce cada parte</p>'
              f'<div class="pi-pestanas" role="tablist" aria-label="Conoce cada parte">{"".join(botones)}</div></div>\n'
              '  ' + "\n  ".join(paneles) + '\n  </div>')
    ini, fin, _ = _seccion(main, lambda e: 'id="empezar"' in e, "empezar")
    return main[:fin] + "\n  " + bloque + main[fin:]


def _version(ruta):
    with open(os.path.join(RAIZ, ruta), "rb") as f:
        return hashlib.sha256(f.read().replace(b"\r\n", b"\n")).hexdigest()[:8]


def aplicar(html):
    ini = html.index("<main")
    fin = html.index("</main>") + len("</main>")
    main = html[ini:fin]
    a, b, _ = _seccion(main, lambda e: "hero" in P._clases(e), "hero")
    main = main[:a] + _hero() + main[b:]
    main = _productos(main)
    main = _empezar(main)
    main = _detalles(main)
    # servicios antes que precios, y las preguntas al final
    main, precios = _sacar(main, "precios")
    a, _, _ = _seccion(main, lambda e: 'id="dudas"' in e, "dudas")
    main = main[:a] + precios + "\n  " + main[a:]
    # en celular la demostración se enseña con la pantalla de celular, no con la de computadora en miniatura
    for clase, movil in (("hero__screenshot", "canales"), ("hero-cuentas__img", "cuentas")):
        main = re.sub(rf'<img class="{clase}"[^>]*>', lambda m, movil=movil: (
            f'<picture class="mv-foto"><source media="(max-width: 700px)" srcset="/img/hero-{movil}-movil.webp">{m.group(0)}</picture>'), main, count=1)
    html = html[:ini] + main + html[fin:]
    html = html.replace("</head>", f'<link rel="stylesheet" href="/css/inicio.css?v={_version("css/inicio.css")}">\n</head>', 1)
    return html.replace("</body>", f'<script src="/js/inicio.js?v={_version("js/inicio.js")}" defer></script>\n</body>', 1)
