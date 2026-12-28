"""La portada ordenada (dic 2026, pedido del dueño): entender en segundos qué es Enlaza y entrar sin vueltas.

Última capa de la portada (después de portada_empresa.py). Hace tres cosas:
  • primera pantalla en dos columnas: el mensaje y, al lado, una demostración corta que avanza sola;
  • orden: los dos productos, cómo empezar, el detalle en pestañas, servicios, precios y preguntas;
  • ajustes de texto en las tarjetas de los dos productos;
  • la sección de razones: lista grande a la izquierda y el ejemplo de cada una al lado.
Para volver a la portada anterior basta con no llamar a aplicar() en build.py. Estilos: css/inicio.css; guion: js/inicio.js.
"""
import hashlib
import os
import re

import portada_principal as P

RAIZ = os.path.dirname(os.path.abspath(__file__))
FLECHA = ('<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
          'stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>')

PALOMA = ('<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" '
          'stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>')
LEIDO = ('<svg viewBox="0 0 20 12" width="15" height="9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
         'stroke-linejoin="round" aria-hidden="true"><path d="M1 6.5l3.5 3.5L12 2M9 10l8-8"/></svg>')

# los cuatro momentos de cada recorrido; lo de la derecha aparece según se llega a cada uno (js/inicio.js).
# (nombre del paso, estado que se ve arriba, explicación de abajo)
PASOS_CANALES = [
    ("Te escriben", "Mensaje nuevo", "Todos tus mensajes llegan a una sola bandeja."),
    ("El bot responde", "Atiende el bot", "El bot contesta con tus precios y horarios."),
    ("Cotizas", "Cotizado", "Envías la cotización desde el mismo chat."),
    ("Cobras", "Pagado", "El cobro queda anotado en tus reportes."),
]
PASOS_CUENTAS = [
    ("Llega la factura", "Recibida", "La subes o la mandas por correo."),
    ("La IA la lee", "Leída", "La IA llena los datos y tú los revisas."),
    ("Cuadra el banco", "Conciliada", "Se compara con tu estado de cuenta."),
    ("Tu contador", "Lista", "Tu contador recibe todo ordenado."),
]
# (etiqueta, valor, momento en que queda anotado)
FICHA_CANALES = [("Cliente", "María R.", 0), ("Canal", "WhatsApp", 0), ("Pedido", "Mudanza, sábado", 1),
                 ("Cotización", "#120", 2), ("Cobro", "$290 · Yappy", 3)]
FICHA_CUENTAS = [("Proveedor", "Ferretería Demo", 0), ("Documento", "Factura 583", 0), ("Gasto", "$40.00", 1),
                 ("ITBMS", "$2.80", 1), ("Banco", "Conciliado", 2), ("Contador", "Puede verlo", 3)]
PUNTOS = ["WhatsApp, chat web y correo en una bandeja", "Bot con IA que contesta con tus precios",
          "Gastos, banco e ITBMS listos para tu contador"]


def _m(paso, clase, contenido, turno=0):
    """Una pieza de la escena: aparece al llegar a su momento; «turno» la hace entrar después de la anterior."""
    return f'<div class="pv-m {clase}" data-m="{paso}" style="--t:{turno}">{contenido}</div>'


def _globo(paso, quien, texto, hora, turno=0):
    autor = "<small>Bot</small>" if quien == "bot" else ""
    visto = LEIDO if quien == "bot" else ""
    return _m(paso, f"pv-globo pv-globo--{quien}", f'{autor}<p>{texto}</p><span class="pv-hora">{hora}{visto}</span>', turno)


def _datos(filas):
    return "".join(f'<p><span>{a}</span><b>{b}</b></p>' for a, b in filas)


ESCENA_CANALES = "".join([
    _globo(0, "cliente", "¿Hacen mudanzas el sábado?", "10:02"),
    '<div class="pv-escribe" data-solo="0" aria-hidden="true"><i></i><i></i><i></i></div>',
    _globo(1, "bot", "¡Sí! ¿De dónde a dónde sería?", "10:02"),
    _globo(1, "cliente", "De Betania a Costa del Este", "10:03", 1),
    _m(2, "pv-recibo", '<small>Cotización #120 enviada</small>'
       + _datos([("Camión y 2 ayudantes", "$260"), ("Embalaje", "$30")])
       + '<p class="pv-total"><span>Total</span><b>$290</b></p>'),
    _globo(2, "cliente", "Perfecto, va", "10:06", 1),
    _m(3, "pv-hecho", f"{PALOMA}<p><b>Cobro registrado</b><span>$290 por Yappy, lo confirmas tú</span></p>"),
])

ESCENA_CUENTAS = "".join([
    _m(0, "pv-hoja", f'<small>Factura recibida por correo</small>{_datos([("Ferretería Demo", "$42.80")])}<i></i><i></i>'),
    '<div class="pv-escribe pv-escribe--ia" data-solo="0" aria-hidden="true"><i></i><i></i><i></i></div>',
    _m(1, "pv-recibo", '<small>Leída por la IA</small>' + _datos([("Subtotal", "$40.00"), ("ITBMS 7%", "$2.80")])
       + '<p class="pv-total"><span>Total</span><b>$42.80</b></p>'),
    _m(2, "pv-hecho", f"{PALOMA}<p><b>Coincide con el banco</b><span>Salida de $42.80 encontrada</span></p>"),
    _m(3, "pv-hecho", f"{PALOMA}<p><b>Listo para tu contador</b><span>Libro de compras e ITBMS al día</span></p>"),
])


def _vista(sistema, quien, donde, sigla, pasos, escena, titulo_ficha, ficha, demo):
    oculto = "" if sistema == "canales" else " hidden"
    estados = "".join(f'<em data-solo="{i}">{e}</em>' for i, (_, e, _x) in enumerate(pasos))
    ruta = "".join(f'<li><button type="button" data-paso="{i}" aria-pressed="{str(i == 0).lower()}">{t}</button></li>'
                   for i, (t, _, _x) in enumerate(pasos))
    notas = "".join(f'<p data-solo="{i}">{n}</p>' for i, (_, _x, n) in enumerate(pasos))
    datos = "".join(f'<div><dt>{a}</dt><dd><b data-m="{m}">{b}</b></dd></div>' for a, b, m in ficha)
    return f"""
      <div class="pi-vista pv pv--{sistema}" id="pi-{sistema}" role="tabpanel" aria-labelledby="pi-t-{sistema}" data-demo="{demo}"{oculto}>
        <div class="pv-chat">
          <div class="pv-quien"><i aria-hidden="true">{sigla}</i><p><b>{quien}</b><span>{donde}</span></p><span class="pv-estado">{estados}</span></div>
          <div class="pv-escena">{escena}</div>
          <ol class="pv-ruta" aria-label="El recorrido, paso a paso">{ruta}</ol>
          <div class="pv-nota">{notas}</div>
        </div>
        <div class="pv-ficha"><p>{titulo_ficha}</p><dl>{datos}</dl></div>
      </div>"""


def _hero():
    puntos = "".join(f"<li>{PALOMA}<span>{t}</span></li>" for t in PUNTOS)
    return f"""<section class="w hero pi" aria-labelledby="portada-titulo">
    <div class="pi-texto">
      <p class="pi-ojo">Hecho en Panamá</p>
      <h1 id="portada-titulo">Tu negocio, <em>conectado.</em></h1>
      <p class="pi-sub">Responde a tus clientes y lleva tus cuentas en un solo lugar.</p>
      <div class="pi-acciones">
        <a class="btn btn--v btn--real pi-crear" href="/app/#registro" data-real><span>Crear cuenta gratis</span> {FLECHA}</a>
        <a class="pi-demo" href="/app/#demo">Ver demostración</a>
      </div>
      <p class="pi-nota-prueba">Sin tarjeta para empezar</p>
      <ul class="pi-puntos">{puntos}</ul>
    </div>
    <div class="pi-producto">
      <div class="pi-cambio" role="tablist" aria-label="Producto que se muestra">
        <button type="button" role="tab" id="pi-t-canales" aria-controls="pi-canales" aria-selected="true">Atender clientes</button>
        <button type="button" role="tab" id="pi-t-cuentas" aria-controls="pi-cuentas" aria-selected="false" tabindex="-1">Llevar cuentas</button>
      </div>{_vista("canales", "María Rodríguez", "WhatsApp · datos de ejemplo", "MR", PASOS_CANALES, ESCENA_CANALES, "En su ficha", FICHA_CANALES, "/app/#demo")}{_vista("cuentas", "Acarreos Demo", "Enlaza Cuentas · datos de ejemplo", "AD", PASOS_CUENTAS, ESCENA_CUENTAS, "En tus libros", FICHA_CUENTAS, "/cuentas/#demo")}
    </div>
  </section>"""


# «Hecho para cómo trabaja tu negocio»: una lista grande y, al lado, el ejemplo de la razón elegida (js/inicio.js)
BANDERA = ('<svg viewBox="0 0 30 20" width="21" height="14" aria-hidden="true"><rect width="30" height="20" fill="#fff"/><rect x="15" width="15" height="10" fill="#d21034"/>'
           '<rect y="10" width="15" height="10" fill="#005293"/><path d="M7.5 2.2l.95 2.9h3.05l-2.47 1.8.94 2.9-2.47-1.8-2.47 1.8.94-2.9-2.47-1.8h3.05z" fill="#005293"/>'
           '<path d="M22.5 12.2l.95 2.9h3.05l-2.47 1.8.94 2.9-2.47-1.8-2.47 1.8.94-2.9-2.47-1.8h3.05z" fill="#d21034"/></svg>')


def _fila(turno, titulo, detalle, valor):
    return (f'<li style="--t:{turno}"><i>{PALOMA}</i><p><b>{titulo}</b><span>{detalle}</span></p>'
            + (f"<em>{valor}</em>" if valor else "") + "</li>")


def _ej_panama():
    filas = (_fila(0, "Yappy recibido", "Hace 2 min", "+$45.00") + _fila(1, "ITBMS de diciembre", "Listo para declarar", "")
             + _fila(2, "Planilla 1.ª quincena", "CSS y ISR calculados", ""))
    return f'<p class="rz-sello">{BANDERA}<span>Hecho en Panamá</span></p><ul class="rz-filas">{filas}</ul>'


def _ej_ritmo():
    def lado(clase, nombre, cosas, turno):
        return f'<div class="rz-lado rz-lado--{clase}" style="--t:{turno}"><b>{nombre}</b>' + "".join(f"<span>{c}</span>" for c in cosas) + "</div>"
    return ('<div class="rz-union">' + lado("canales", "Enlaza Canales", ["Chats", "Cotizaciones", "Cobros"], 0)
            + lado("cuentas", "Enlaza Cuentas", ["Gastos", "Banco", "ITBMS"], 1)
            + '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M25 0v12c0 10 25 6 25 28"/><path d="M75 0v12c0 10-25 6-25 28"/></svg>'
            + '<p class="rz-una">Una sola cuenta</p></div>')


def _ej_seguro():
    textos = ["Conexión oficial de WhatsApp, de Meta", "Solo tú y tu equipo ven tus datos", "Cada cambio queda registrado",
              "Tus datos son tuyos: los descargas cuando quieras"]
    return '<ul class="rz-checks">' + "".join(f'<li style="--t:{i}">{PALOMA}<span>{t}</span></li>' for i, t in enumerate(textos)) + "</ul>"


def _ej_persona():
    return ('<div class="rz-chat"><p class="rz-globo rz-globo--yo" style="--t:0">¿Cómo conecto mi correo de facturas?</p>'
            '<p class="rz-globo" style="--t:2">¡Claro! Te guío paso a paso 👋</p>'
            '<p class="rz-firma" style="--t:3">Alguien de nuestro equipo, por WhatsApp</p></div>')


def _razones():
    razones = [
        ("Habla el idioma de tu negocio", "Yappy, ACH, el ITBMS, la planilla de la CSS y los precios en dólares ya vienen incluidos. No tienes que adaptar nada.", _ej_panama()),
        ("Crece a tu ritmo", "Empieza atendiendo mejor a tus clientes o poniendo tus cuentas en orden. Cuando quieras, sumas el otro sistema sin empezar de cero: es la misma cuenta.", _ej_ritmo()),
        ("Tu información, en buenas manos", "Protegida y a tu alcance: tú decides quién entra.", _ej_seguro()),
        ("Personas reales detrás", "¿Una duda? Nos escribes por WhatsApp y te responde alguien de nuestro equipo, no un robot.", _ej_persona()),
    ]
    piezas = "".join(
        f'<button type="button" class="rz-item" style="--f:{i + 1}" aria-expanded="{str(i == 0).lower()}" aria-controls="rz-p{i}">'
        f'<b>{t}</b><span>{d}</span></button>\n      <div class="rz-ejemplo" id="rz-p{i}"{"" if i == 0 else " hidden"}>{e}</div>\n      '
        for i, (t, d, e) in enumerate(razones))
    return f"""<section class="rz" id="razones" aria-labelledby="razones-titulo">
    <div class="w">
      <div class="rz-cab"><h2 id="razones-titulo">Hecho para cómo trabaja tu negocio</h2><p>No es un sistema de afuera adaptado a la fuerza: lo hicimos aquí, para negocios como el tuyo.</p></div>
      <div class="rz-grid">
      {piezas}</div>
    </div>
  </section>"""


# (id de la sección, nombre de su pestaña)
DETALLES = [("demo-mira", "Míralo por dentro"), ("producto", "Del chat al pago"), ("canales", "Canales"),
            ("ia", "Los bots"), ("cuentas", "Contabilidad"), ("prueba", "2 días de prueba")]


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
    a, b, _ = _seccion(main, lambda e: "razones3" in e, "razones")
    main = main[:a] + _razones() + main[b:]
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
