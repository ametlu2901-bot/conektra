"""Aspecto empresarial de la portada (dic 2026): sobrio, ordenado y sin adornos.

Es la última capa: css/empresa.css cambia el aspecto y aquí solo se mueve una sección. Para volver al
diseño anterior basta con no llamar a aplicar() en build.py.
"""
import re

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
      <picture data-enc-de="canales"><source media="(max-width: 700px)" srcset="/img/portada-bandeja-cel.webp?v=3" width="780" height="1090"><img src="/img/portada-bandeja.webp?v=5" width="2160" height="1290" alt="Bandeja de Enlaza Canales: los chats, la conversación con el bot y la ficha del cliente" fetchpriority="high"></picture>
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



# «Del chat al pago»: una sola conversación que avanza con cada paso, en vez de tres tarjetas sueltas.
def _msg(paso, lado, espera, texto, hora, quien=""):
    firma = f"<em>{quien}</em>" if quien else ""
    return f'<div class="hist__m hist__m--{lado}" data-p="{paso}" style="--d:{espera}s">{firma}<span>{texto}</span><time>{hora}</time></div>'


HISTORIA = """<div class="vista hist" id="hist">
        <div class="hist__chat">
          <div class="hist__cab"><span class="hist__av" aria-hidden="true">MR</span><span class="hist__quien"><b>María Rodríguez</b><small>WhatsApp</small></span>
            <span class="hist__estados"><i data-e="1">Nueva consulta</i><i data-e="2">Esperando</i><i data-e="3">Aceptada</i><i data-e="4">Cobrada</i></span></div>
          <div class="hist__msgs">
""" + _msg(1, "c", .1, "¿Hacen pastel para 30 personas? Es para el sábado.", "9:41") \
    + _msg(1, "n", 1.0, "¡Hola, María! Sí hacemos. ¿Lo quieres con entrega a domicilio?", "9:41", "Respondió el bot") \
    + _msg(1, "c", 2.0, "Sí, por favor.", "9:42") + """
            <div class="hist__m hist__m--n hist__cot" data-p="2" style="--d:.2s"><strong>Cotización #128</strong>
              <span><i>Pastel para 30 personas</i><i>$75.00</i></span><span><i>Entrega a domicilio</i><i>$10.00</i></span>
              <span class="hist__total"><i>Total</i><b>$85.00</b></span><span class="hist__btns"><i class="hist__ok">Aceptar</i><i>Tengo dudas</i></span></div>
""" + _msg(2, "c", 2.2, "Acepto, gracias.", "10:15") \
    + _msg(3, "n", .3, "¡Gracias! Puedes pagar por Yappy o transferencia.", "10:15") \
    + _msg(3, "c", 1.5, "Listo, ya pagué por Yappy.", "10:32") + """
            <div class="hist__aviso" data-p="3" style="--d:2.6s"><span>✓ Cobro marcado como pagado · $85.00</span></div>
          </div>
        </div>
        <p class="hist__pie">Conversación de ejemplo.</p>
      </div>"""


def _del_chat_al_pago(html):
    html = html.replace(portada_principal._elemento(html, "div", "vista"), HISTORIA, 1)
    for i in range(3):
        html = html.replace(f'aria-controls="vp-{i}"', 'aria-controls="hist"', 1)
    return html


# «Todos tus canales»: los mensajes viajan por la línea y entran en la bandeja (js/canales-vivo.js).
ETIQUETAS = '<span class="hub__tags"><em class="t-nuevo">Nuevo</em><em class="t-bot">Bot respondió</em><em class="t-tu">Te toca</em><em class="t-cobro">Cobro por confirmar</em></span>'


def _fila(quien, iconos, canal, color, ini, nombre, texto, estado):
    ico = iconos[canal].replace('class="canal__ico"', 'class="canal__ico hub__mini"', 1)
    return (f'<div class="hub__chat" data-id="{quien}" data-c="{canal}" data-fin="{estado}" data-estado="{estado}"><span class="hub__av" style="--a:{color}">{ini}{ico}</span>'
            f'<span class="hub__tx"><b>{nombre}</b><small>{texto}</small></span>{ETIQUETAS}</div>')


def _canales(html):
    hub = portada_principal._elemento(html, "div", "hub")
    iconos_todos = re.findall(r'<span class="canal__ico" style="[^"]*"><svg[\s\S]*?</svg></span>', portada_principal._elemento(hub, "ul", "hub__canales"))
    assert len(iconos_todos) == 6, len(iconos_todos)
    iconos = dict(zip(("wa", "web", "correo"), iconos_todos[:3]))
    canales = [("wa", "WhatsApp Business", "Disponible"), ("web", "Chat de tu página web", "Disponible"), ("correo", "Correo del negocio", "Plan Acompañado")]
    tarjetas = "".join(f'<button type="button" class="hub__c" data-c="{c}" aria-pressed="false">{iconos[c]}<span><b>{n}</b><small>{e}</small></span></button>' for c, n, e in canales)
    pronto = "".join(f'<span class="hub__ico-pronto" role="img" aria-label="{n}" title="{n}">{i}</span>' for n, i in zip(("Instagram", "Messenger", "Telegram"), iconos_todos[3:]))
    filas = {
        "maria": ("wa", "#e0892b", "MR", "María Rodríguez", "¿Hacen pedidos para el sábado?", "bot"),
        "visita": ("web", "#6a3fe0", "VW", "Visitante de tu página", "¿Tienen envío a Costa del Este?", "bot"),
        "hotel": ("correo", "#e8721c", "HP", "Hotel Las Palmas", "Cotización de pan para desayunos", "tu"),
        "luis": ("wa", "#2f7be8", "LP", "Luis Pérez", "Ya pagué por Yappy", "cobro"),
        "carmen": ("wa", "#0e8a56", "CG", "Carmen Gil", "¿Cuánto cuesta la docena?", "bot"),
        "clinica": ("correo", "#b4436c", "CS", "Clínica Sonrisa", "Pedido para la reunión del lunes", "tu"),
        "visita2": ("web", "#4a7bd8", "VW", "Visitante de tu página", "¿A qué hora abren mañana?", "bot"),
    }
    fila = lambda k: _fila(k, iconos, *filas[k])
    nuevo = f"""<div class="hub hub--vivo">
        <div class="hub__izq">
          <div class="hub__tres">{tarjetas}</div>
          <p class="hub__pronto"><span>Próximamente</span>{pronto}</p>
        </div>
        <svg class="hub__lineas" aria-hidden="true"></svg>
        <div class="hub__bandeja" aria-label="Ejemplo de la bandeja de Enlaza Canales">
          <div class="hub__cab"><b>Bandeja</b><span class="hub__sin"><b data-sin>2</b> sin leer</span></div>
          <div class="hub__lista">{"".join(fila(k) for k in ("maria", "visita", "hotel", "luis"))}</div>
          <p class="hub__pie">El mismo bot contesta en todos los canales</p>
        </div>
        <template class="hub__cola">{"".join(fila(k) for k in ("carmen", "clinica", "visita2", "maria", "hotel", "visita", "luis"))}</template>
      </div>"""
    html = html.replace(hub, nuevo, 1)
    datos = [("M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3-2 2a16 16 0 0 0 6 6l2-2 3 .5a2 2 0 0 1 1.7 2z", "Tu mismo número", "Conexión oficial de Meta; sigues usando tu teléfono."),
             ("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8", "Todo el equipo", "Varias personas atienden el mismo número."),
             ("m16 18 6-6-6-6M8 6l-6 6 6 6", "Chat web en un minuto", "Pegas una sola línea en tu página.")]
    franja = "".join(f'<div>{_ico(t)}<p><b>{b}</b><span>{s}</span></p></div>' for t, b, s in datos)
    html = html.replace(portada_principal._elemento(html, "div", "hub__datos"), f'<div class="hub__franja">{franja}</div>', 1)
    return html.replace("</body>", '<script src="/js/canales-vivo.js?v=1" defer></script>\n<script src="/js/entrar-portada.js?v=12" defer></script>\n</body>', 1)


def aplicar(html):
    html = _canales(html)
    html = _del_chat_al_pago(html)
    html = _primera_pantalla(html)
    # Los dos sistemas se presentan arriba, justo después de «Funciona con», y no a mitad de la página.
    servicios = portada_principal._elemento(html, "section", "home-services")
    funciona = portada_principal._elemento(html, "section", "con")
    html = html.replace(servicios, "", 1)
    html = html.replace(funciona, funciona + "\n  " + servicios, 1)
    return html.replace("</head>", '<link rel="stylesheet" href="/css/empresa.css?v=12">\n</head>', 1)
