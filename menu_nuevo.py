"""La barra de arriba (dic 2026, pedido del dueño): ordenada como la de GitHub.

Logo · Productos · Soluciones · Recursos · Precios  ───  Iniciar sesión · Crear cuenta

Cada menú es un panel ancho, en columnas, debajo de la barra. Se aplica al final del armado sobre todas las
páginas que traían la barra anterior (uso desde build.py, antes de idioma.py: menu_nuevo.aplicar(RAIZ)).
Para volver a la barra anterior basta con quitar esa llamada. Estilos: css/menu.css. Guion: js/menu.js.
"""
import hashlib
import os
import re

import sitio
import sitio_textos as T
from iconos import I

FUERA = ("app", "cuentas", "inventario", "c", ".git", "__pycache__", "crm")
BARRA = re.compile(r'<header class="w barra"[^>]*>.*?</header>', re.S)
CHEV = ('<svg class="nv__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
        'stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>')
# lo que dejaba la barra anterior en las páginas y ya no hace falta
SOBRA = re.compile(r'[ \t]*(?:<link rel="stylesheet" href="/css/barra(?:-sola|-extra)?\.css[^>]*>|<script src="/js/barra-(?:sola|extra)\.js[^>]*></script>)\n?')


def _a(href, ico, nombre, desc="", extra="", fuera=False):
    nueva = ' target="_blank" rel="noopener"' if fuera else ""
    texto = f"<b>{nombre}{extra}</b>" + (f"<small>{desc}</small>" if desc else "")
    icono = sitio._ico(ico).replace('class="ico-l"', 'class="nv__ico"').replace('class="canal__ico ico-c"', 'class="canal__ico nv__canal"')
    return f'<li><a class="nv__a" href="{href}"{nueva}>{icono}<span>{texto}</span></a></li>'


def _col(titulo, filas, clase=""):
    return f'<div class="nv__col{clase}"><p class="nv__t">{titulo}</p><ul>{"".join(filas)}</ul></div>'


def _menu(n, nombre, cuerpo):
    return (f'<li class="nv__g"><button class="nv__b" type="button" aria-expanded="false" aria-controls="nv-{n}">{nombre}{CHEV}</button>'
            f'<div class="nv__p" id="nv-{n}"><div class="nv__in nv__in--{n}">{cuerpo}</div></div></li>')


def _productos():
    p = T.PRODUCTO
    productos = _col("Productos", [
        _a("/enlaza-canales/", "chat", "Enlaza Canales", "Atiende conversaciones, cotiza y gestiona cobros."),
        _a("/enlaza-inventario/", "tienda", "Enlaza Inventario", "Existencias, bodegas y pedidos a proveedores."),
        _a("/enlaza-cuentas/", "grafica", "Enlaza Cuentas", "Organiza la contabilidad de tu negocio."),
    ], " nv__col--grande")
    funciones = _col("Funciones de Canales", [_a("/" + v["ruta"], v["ico"], v["menu"]) for v in p.values()])
    canales = _col("Canales que conectas", [_a("/" + v["ruta"], v["ico"], v["menu"], extra=sitio._estado(v)) for v in T.CANALES.values()])
    tarjeta = ('<div class="nv__tarjeta">'
               '<a class="nv__foto" href="/app/#demo" tabindex="-1" aria-hidden="true"><img src="/img/portada-bandeja.webp?v=5" alt="" width="2160" height="1290" loading="lazy"></a>'
               '<ul>'
               '<li><a href="/app/#demo"><b>Ver la demostración</b><small>El sistema real, con datos de ejemplo.</small></a></li>'
               '<li><a href="/precios/"><b>Comparar planes</b></a></li>'
               '<li><a href="/#empezar"><b>Cómo empezar</b></a></li>'
               '</ul></div>')
    return _menu(1, "Productos", productos + funciones + canales + tarjeta)


def _soluciones(wa):
    servicios = _col("Servicios", [
        _a("/software-a-medida-panama/", "codigo", "Software a medida", "Un sistema hecho para tu forma de trabajar."),
        _a("/paginas-web-panama/", "plano", "Páginas web", "Para que te encuentren y te escriban."),
        _a("/integraciones/", "enlace", "Integraciones", "Conecta las herramientas que ya usas."),
        _a("/automatizacion-whatsapp/", "rayo", "Automatización de WhatsApp", "Tareas repetitivas que salen solas."),
        _a("/tienda-en-linea-panama/", "tienda", "Tienda en línea", "Catálogo y pedidos en tu página."),
    ], " nv__col--grande")
    negocios = _col("Por tipo de negocio", [_a("/" + v["ruta"], v["ico"], v["menu"]) for v in T.NEGOCIOS.values()], " nv__col--dos")
    tarjeta = ('<div class="nv__tarjeta nv__tarjeta--texto"><p><b>¿Tu negocio no está aquí?</b>Cuéntanos cómo trabajas y te decimos cómo te sirve, sin compromiso de compra.</p>'
               f'<a class="nv__enlace" href="{wa}" target="_blank" rel="noopener">Escríbenos por WhatsApp</a></div>')
    return _menu(2, "Soluciones", servicios + negocios + tarjeta)


def _recursos(wa):
    aprende = _col("Aprende", [_a(h, i, t, d) for t, d, h, i in T.RECURSOS[:3]] + [_a("/preguntas/", "lupa", "Preguntas frecuentes", "Lo que más nos preguntan.")])
    empresa = _col("Enlaza Studio", [_a(h, i, t, d) for t, d, h, i in T.RECURSOS[3:]] + [_a(wa, "chat", "Hablar con nosotros", "Por WhatsApp, con una persona.", fuera=True)])
    tarjeta = ('<div class="nv__tarjeta nv__tarjeta--texto"><p><b>Enlaza por dentro</b>Las dos demostraciones abren sin registrarte, con datos de ejemplo.</p>'
               '<a class="nv__enlace" href="/app/#demo">Demostración de Canales</a><a class="nv__enlace" href="/cuentas/#demo">Demostración de Cuentas</a></div>')
    return _menu(3, "Recursos", aprende + empresa + tarjeta)


CORREO = "hola@enlazastudio.com"
GLOBO = ('<svg class="nv__globo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
         'stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5Z"/></svg>')


def _contacto(wa):
    """«Contáctanos», junto a «Iniciar sesión»: al pulsarlo, por WhatsApp o por correo."""
    vias = (_a(wa, T.CANALES["whatsapp"]["ico"], "Por WhatsApp", "+507 6552-3134", fuera=True)
            + _a(f"mailto:{CORREO}", T.CANALES["correo"]["ico"], "Por correo", CORREO))
    return ('<div class="nv__g nv__contacto"><button class="nv__b" type="button" aria-expanded="false" aria-controls="nv-contacto" aria-label="Contáctanos">'
            f'{GLOBO}<span>Contáctanos</span></button><div class="nv__p" id="nv-contacto"><ul>{vias}</ul></div></div>')


def cabecera(wa, logo, tema="", sistema="canales", fija=False):
    base = "/cuentas/" if sistema == "cuentas" else "/app/"
    return (f'<header class="nv{" nv--fija" if fija else ""}" data-sistema="{sistema}">\n'
            '  <div class="nv__barra">\n'
            f'    <a class="nv__marca" href="/">{logo}<span>Enlaza Studio</span></a>\n'
            '    <nav class="nv__nav" id="nv-nav" aria-label="Principal"><ul>\n'
            f'      {_productos()}\n      {_soluciones(wa)}\n      {_recursos(wa)}\n'
            '      <li class="nv__g"><a class="nv__b" href="/precios/">Precios</a></li>\n'
            '      <li class="nv__g nv__enlace-contacto"><a class="nv__b" href="/contacto/">Contacto</a></li>\n'
            f'      <li class="nv__movil"><a class="nv__crear" href="{base}#registro">Crear cuenta</a><a class="nv__entrar" href="{base}" data-entrar>Iniciar sesión</a></li>\n'
            '    </ul></nav>\n'
            f'    <div class="nv__der">{tema}{_contacto(wa)}<a class="nv__entrar" href="{base}" data-entrar>Iniciar sesión</a><a class="nv__crear" href="{base}#registro">Crear cuenta</a>'
            '<button class="nv__hamb" type="button" aria-label="Abrir el menú" aria-expanded="false" aria-controls="nv-nav"><span></span><span></span></button></div>\n'
            '  </div>\n'
            '</header>')


def _version(raiz, ruta):
    with open(os.path.join(raiz, ruta), "rb") as f:
        return hashlib.sha256(f.read().replace(b"\r\n", b"\n")).hexdigest()[:8]


def aplicar(raiz):
    with open(os.path.join(raiz, "index.html"), encoding="utf-8") as f:
        portada = f.read()
    logo = re.search(r'<a class="marca" href="/">(<svg.*?</svg>)<span>', portada, re.S).group(1)
    logo = logo.replace('stroke="#f1f0e7"', 'stroke="currentColor"')
    tema = re.search(r'<button class="tema".*?</button>', portada, re.S).group(0)
    wa = re.search(r'href="(https://wa\.me/[^"]+)"', portada).group(1)
    css = f'<link rel="stylesheet" href="/css/menu.css?v={_version(raiz, "css/menu.css")}">\n'
    js = f'<script src="/js/menu.js?v={_version(raiz, "js/menu.js")}" defer></script>\n'
    entrar = f'<script src="/js/entrar-portada.js?v={_version(raiz, "js/entrar-portada.js")}" defer></script>\n'
    n = 0
    for base, carpetas, archivos in os.walk(raiz):
        rel = os.path.relpath(base, raiz).replace("\\", "/")
        if rel.split("/")[0] in FUERA:
            carpetas[:] = []
            continue
        for a in archivos:
            if not a.endswith(".html"):
                continue
            ruta = os.path.join(base, a)
            with open(ruta, encoding="utf-8") as f:
                html = f.read()
            vieja = BARRA.search(html)
            if not vieja:
                continue
            sistema = "cuentas" if rel.endswith("enlaza-cuentas") else "canales"
            # las páginas de la plantilla anterior cuentan con una barra fija encima del contenido
            fija = "data-igual" in vieja.group(0) and "/css/barra-sola.css" in html
            con_tema = tema if re.search(r'<button class="tema"', vieja.group(0)) else ""
            html = html[:vieja.start()] + cabecera(wa, logo, con_tema, sistema, fija) + html[vieja.end():]
            html = SOBRA.sub("", html)
            # los guiones de la portada buscaban la barra anterior por su clase
            html = html.replace("querySelector('.barra')", "querySelector('.nv')")
            html = re.sub(r'<script src="/js/entrar-portada\.js[^>]*></script>\n?', "", html)
            html = html.replace("</head>", css + "</head>", 1)
            html = html.replace("</body>", js + entrar + "</body>", 1)
            with open(ruta, "w", encoding="utf-8", newline="\n") as f:
                f.write(html)
            n += 1
    return n
