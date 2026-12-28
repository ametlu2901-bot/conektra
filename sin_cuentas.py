# Enlaza Cuentas en pausa (dueño, 2026-12-27): el sitio deja de anunciarlo. La app sigue en /cuentas/ para quien ya
# tiene el enlace. build.py lo aplica al final; para volver a mostrarlo, pon OCULTAR = False y vuelve a construir.
import io
import os
import re

OCULTAR = True
FUERA = ("app", "cuentas", "inventario", "c", ".git", "__pycache__", "crm")

# frases que nombran a Cuentas dentro de páginas que se quedan (español e inglés)
FRASES = [
    ("Dos sistemas, una cuenta: Enlaza Canales ordena tus chats, respuestas, cotizaciones y cobros; Enlaza Cuentas lleva tu contabilidad con IA.",
     "Enlaza Canales ordena tus chats, respuestas, cotizaciones y cobros en un solo lugar."),
    ("Enlaza Studio | Automatización de ventas y contabilidad para negocios en Panamá", "Enlaza Studio | Automatización de ventas para negocios en Panamá"),
    ("Atiende a tus clientes y lleva tus cuentas en un solo lugar.", "Atiende a tus clientes y controla tu inventario."),
    ("Entrar a mis sistemas", "Entrar a mi cuenta"),
    ("Go to my systems", "Go to my account"),
    ("Con Enlaza Canales y Enlaza Cuentas, sin programas sueltos.", "Todo en Enlaza Canales, sin programas sueltos."),
    ("Enlaza Canales para atender, cotizar y cobrar; Enlaza Cuentas para llevar tu contabilidad.", "Enlaza Canales para atender y cobrar; Enlaza Inventario para tu mercancía."),
    ("<h3>Facturas y gastos</h3><p>La IA lee tus facturas y anota cada gasto por ti.</p>",
     "<h3>Automatizaciones</h3><p>Avisos y seguimientos que salen solos, a la hora que digas.</p>"),
    ("Two systems, one account: Enlaza Channels organizes your chats, replies, quotes and payments; Enlaza Accounts handles your bookkeeping with AI.",
     "Enlaza Channels organizes your chats, replies, quotes and payments in one place."),
    ("Enlaza Studio | Sales automation and accounting for businesses in Panama", "Enlaza Studio | Sales automation for businesses in Panama"),
    ("Serve your customers and keep your books in one place.", "Serve your customers and keep your stock under control."),
    ("With Enlaza Canales and Enlaza Cuentas, no scattered programs.", "Everything in Enlaza Canales, no scattered programs."),
    ("Enlaza Channels to serve, quote and get paid; Enlaza Accounts to keep your accounting.", "Enlaza Channels to serve and get paid; Enlaza Inventory for your stock."),
    ("<h3>Invoices and expenses</h3><p>AI reads your bills and records every expense for you.</p>",
     "<h3>Automations</h3><p>Reminders and follow-ups that go out on their own, when you say.</p>"),
]


def fin_de(t, inicio):
    """Dónde termina el elemento que empieza en `inicio` (cuenta las etiquetas del mismo nombre que van dentro)."""
    nombre = re.match(r"<([a-zA-Z0-9]+)", t[inicio:]).group(1)
    abiertas = 0
    for m in re.finditer(r"<(/?)%s(?=[\s>/])[^>]*>" % nombre, t[inicio:]):
        abiertas += -1 if m.group(1) else 1
        if abiertas == 0:
            return inicio + m.end()
    raise ValueError("sin cierre: " + t[inicio:inicio + 80])


def quitar(t, patron_apertura, contiene=None):
    """Quita cada elemento cuya apertura cumple el patrón (y, si se pide, que contenga el texto)."""
    pos = 0
    while True:
        m = re.compile(patron_apertura).search(t, pos)
        if not m:
            return t
        fin = fin_de(t, m.start())
        if contiene and not re.search(contiene, t[m.start():fin]):
            pos = m.start() + 1
            continue
        t = t[:m.start()] + t[fin:]
        pos = m.start()


def limpiar(t):
    # menús, pie y tarjetas: el <li> más pequeño que lleva a la página de Cuentas
    t = quitar(t, r"<li[^>]*>(?=(?:(?!<li[\s>]|</li>).)*?href=\"(?:/en)?/enlaza-cuentas/)") if "enlaza-cuentas/" in t else t
    # demostraciones y botones que abren la app de Cuentas
    t = quitar(t, r"<a\s[^>]*href=\"/cuentas/[^\"]*\"[^>]*>")
    # precios: queda solo Canales, así que sobran las pestañas y los paneles de Cuentas y del paquete
    if "precios-tabs\"" in t:   # sin las pestañas, los planes suben
        t = t.replace('<section class="w sec" id="planes">', '<section class="w sec" id="planes" style="padding-top:24px">')
    t = quitar(t, r"<div class=\"hero-tabs precios-tabs\"[^>]*>")
    t = quitar(t, r"<div class=\"precios-panel\"[^>]*id=\"precios-(?:cuentas|combo)\"[^>]*>")
    for viejo, nuevo in FRASES:
        t = t.replace(viejo, nuevo)
    return t


def paginas(raiz):
    for carpeta, subcarpetas, archivos in os.walk(raiz):
        rel = os.path.relpath(carpeta, raiz).replace("\\", "/")
        if rel.split("/")[0] in FUERA:
            subcarpetas[:] = []
            continue
        for a in archivos:
            if a.endswith(".html"):
                yield os.path.join(carpeta, a)


def redirigir(destino):
    return ('<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
            f'<meta http-equiv="refresh" content="0; url={destino}"><title>Enlaza Studio</title></head>'
            f'<body><p><a href="{destino}">Ir a Enlaza Studio</a></p></body></html>\n')


def escribir(ruta, texto):
    with io.open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.write(texto)


def aplicar(raiz):
    if not OCULTAR:
        return 0
    hechas = 0
    for ruta in list(paginas(raiz)):
        rel = os.path.relpath(ruta, raiz).replace("\\", "/")
        viejo = io.open(ruta, encoding="utf-8", newline="").read()
        if rel == "enlaza-cuentas/index.html":
            nuevo = redirigir("/")
        elif rel == "en/enlaza-cuentas/index.html":
            nuevo = redirigir("/en/")
        else:
            nuevo = limpiar(viejo.replace("\r\n", "\n"))
        if nuevo != viejo.replace("\r\n", "\n"):
            escribir(ruta, nuevo)
            hechas += 1
    mapa = os.path.join(raiz, "sitemap.xml")
    if os.path.exists(mapa):
        t = io.open(mapa, encoding="utf-8").read()
        escribir(mapa, re.sub(r"[ \t]*<url>(?:(?!</url>).)*?/enlaza-cuentas/.*?</url>\n?", "", t, flags=re.S))
    return hechas


if __name__ == "__main__":
    print("páginas sin Cuentas:", aplicar(os.path.dirname(os.path.abspath(__file__))))
