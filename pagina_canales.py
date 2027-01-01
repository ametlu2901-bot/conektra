"""Página de Enlaza Canales con el producto a la vista (dueño, 2026-12-27: tan presentable como la de Inventario).

Las capturas son de la demostración (datos de ejemplo). La usa paginas_sencillas.PAGINAS; sus estilos van en
css/canales.css para no mezclarse con los de las otras páginas.
"""

CSS_V = "1"

VISTAS = [
    ("hoy", "Lo de hoy", "Quién espera respuesta, qué cotización falta y qué cobro venció.", "Pantalla «Hoy toca» de Enlaza Canales"),
    ("bot", "Tu bot", "Armas las respuestas y ves cómo las recibe tu cliente.", "Editor del bot con la vista del cliente"),
    ("cobros", "Cobros", "Quién te debe, desde cuándo y el recordatorio a un toque.", "Cobros pendientes de Enlaza Canales"),
    ("reportes", "Reportes", "Cuánto cobraste, qué se vende más y quién te compra.", "Reportes del mes en Enlaza Canales"),
]


def _visual():
    return ('<figure class="sn-inv"><img class="sn-inv__grande" src="/img/canales-chats.webp?v=2" width="1440" height="900" '
            'alt="Conversaciones de Enlaza Canales en la computadora, con datos de ejemplo" fetchpriority="high" decoding="async">'
            '<img class="sn-inv__cel" src="/img/canales-celular.webp" width="585" height="1266" '
            'alt="Un chat de Enlaza Canales en el teléfono, con datos de ejemplo" decoding="async"><figcaption>Datos de ejemplo</figcaption></figure>')


def _por_dentro():
    """Se elige en la lista y cambia la captura, solo con CSS."""
    radios = "".join(f'<input type="radio" name="sc-ver" id="sc-ver{i}"{" checked" if i == 1 else ""}>' for i in range(1, len(VISTAS) + 1))
    lista = "".join(f'<label for="sc-ver{i}"><b>{n}</b><span>{d}</span></label>' for i, (_, n, d, _a) in enumerate(VISTAS, 1))
    fotos = "".join(f'<img src="/img/canales-{c}.webp?v=2" width="1440" height="900" alt="{a}, con datos de ejemplo" loading="lazy" decoding="async">'
                    for c, _n, _d, a in VISTAS)
    return ('<section class="sc-dentro" aria-labelledby="dentro-titulo"><h2 id="dentro-titulo">Míralo por dentro</h2>'
            f'<div class="sc-dentro__caja">{radios}<div class="sc-dentro__lista">{lista}</div>'
            f'<figure class="sc-dentro__fotos">{fotos}<figcaption>Datos de ejemplo</figcaption></figure></div></section>')


def _telefono():
    pasos = [("Mira lo que toca", "Tus pendientes del día, en la palma de la mano."),
             ("Contesta donde estés", "El bot atiende y tú entras cuando hace falta."),
             ("Cotiza y cobra en el chat", "Sin salir de la conversación.")]
    li = "".join(f"<li><h3>{n}</h3><p>{d}</p></li>" for n, d in pasos)
    return ('<section class="sc-tel" aria-labelledby="tel-titulo">'
            f'<div><h2 id="tel-titulo">Tu negocio en el teléfono</h2><ul>{li}</ul></div>'
            '<img src="/img/canales-celular-hoy.webp" width="585" height="1266" alt="Pendientes del día en el teléfono, con datos de ejemplo" loading="lazy" decoding="async"></section>')


def _bandeja():
    """Dibujo: los canales entran como listones a una sola bandeja."""
    icono = '<svg x="{x}" y="{y}" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{d}</svg>'
    canales = [
        (40, "WhatsApp", "#1f9d5c", '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M9 9c0 3 3 6 6 6l1-1.6-2.4-1-1 1c-1-.4-2-1.4-2.4-2.4l1-1-1-2.4z"/>'),
        (120, "Chat de tu página", "#0f6b47", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
        (200, "Correo", "#d98a1f", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>'),
        (280, "Telegram", "#2a8fc4", '<path d="m21 4-18 7 6 2.5L11 20l3.5-4 5 3.5z"/><path d="m9 13.5 8-6"/>'),
    ]
    lineas = "".join(f'<path class="sc-mapa__cinta" d="M204 {y}C300 {y} 280 160 372 160" stroke="{c}"/>' for y, _n, c, _d in canales)
    fichas = "".join(f'<g><rect x="0" y="{y - 27}" width="204" height="54" rx="14" class="sc-mapa__ficha"/><circle cx="29" cy="{y}" r="18" fill="{c}"/>'
                     + icono.format(x=16, y=y - 13, d=d) + f'<text x="56" y="{y + 5}">{n}</text></g>' for y, n, c, d in canales)
    bandeja = ('<g><rect x="372" y="96" width="148" height="128" rx="20" fill="#0b7a4b"/>'
               '<path d="M414 146h18l5 9h18l5-9h18M414 146l8-20h48l8 20v22a5 5 0 0 1-5 5h-54a5 5 0 0 1-5-5z" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>'
               '<text x="446" y="203" text-anchor="middle" class="sc-mapa__blanco">Tu bandeja</text></g>')
    svg = ('<svg class="sc-mapa__dibujo" viewBox="0 0 520 320" role="img" aria-label="WhatsApp, el chat de tu página, el correo y Telegram llegan a una sola bandeja">'
           f'{lineas}{fichas}{bandeja}</svg>')
    return ('<section class="sc-mapa" aria-labelledby="mapa-titulo">'
            f'{svg}<div><h2 id="mapa-titulo">Escriban por donde escriban, llega a un solo lugar</h2>'
            '<p>Tu equipo contesta desde la misma pantalla y cada cliente queda con su historial.</p>'
            '<p class="sc-mapa__pronto">Instagram y Messenger, próximamente.</p></div></section>')


def _ademas():
    cosas = [("Bot con IA", "Contesta con lo que le enseñas de tu negocio."),
             ("Cotizaciones", "El cliente las acepta con un botón."),
             ("Equipo", "Chats asignados y notas que el cliente no ve."),
             ("Automatizaciones", "Seguimientos y recordatorios que salen solos."),
             ("Formas de pago", "Yappy o transferencia, a tu cuenta."),
             ("Ficha del cliente", "Sus chats, cotizaciones y cobros juntos.")]
    li = "".join(f"<li><b>{n}</b><span>{d}</span></li>" for n, d in cosas)
    return f'<section class="sc-ademas" aria-labelledby="ademas-titulo"><h2 id="ademas-titulo">Y además</h2><ul>{li}</ul></section>'


def pagina(wa):
    from paginas_sencillas import _fin, _hero
    return (f'<link rel="stylesheet" href="/css/canales.css?v={CSS_V}">'
            + _hero("Atiende, cotiza y cobra <em>sin perder</em> ni un chat", "WhatsApp, el chat de tu página y el correo en una sola bandeja.",
                    "Ver demostración", "/app/#demo", ("Probar 2 días gratis", "/app/#registro"), _visual())
            + _por_dentro()
            + _telefono()
            + _bandeja()
            + _ademas()
            + _fin("Desde $10 al mes, sin contratos", "Pruébalo 2 días con tus clientes de verdad, sin tarjeta.", "Ver planes", "/precios/"))
