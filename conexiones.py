"""Conexiones (dueño, 2026-12-27): además de los sistemas, ofrecemos conectarlos con los del cliente.

- /integraciones/ pasa a ser la página del servicio: nuestra API, o la conexión hecha por nosotros.
- /desarrolladores/ es la documentación de la API. Sale de la carpeta vecina enlaza-inventario (como la demostración).
- La portada, la página de Inventario y el pie llevan a esas dos.
"""
import io
import os
import re
import shutil

from iconos_sencillos import funciones

DOCS = "/desarrolladores/"

# va en portada_sencilla.SERVICIOS y en la página de Inventario
SERVICIO = ("Conectar tus sistemas", "Tu caja o tu programa, conectado con Enlaza por API.", "/integraciones/", "Ver cómo se conecta")


def _flujo():
    """Un tiquete de caja de un lado y la existencia que baja del otro."""
    return ('<figure class="sn-flujo">'
            '<div class="sn-flujo__caja sn-flujo__tique"><p class="sn-flujo__de">Tu caja · F-000123</p>'
            '<ul><li><span>3 × Clavo de 2 pulgadas</span><b>$12.75</b></li><li><span>1 × Martillo</span><b>$8.50</b></li></ul>'
            '<p class="sn-flujo__total"><span>Cobrado</span><b>$21.25</b></p></div>'
            '<div class="sn-flujo__hilo" aria-hidden="true"><i></i></div>'
            '<div class="sn-flujo__caja"><p class="sn-flujo__de">Enlaza · Casa Matriz</p>'
            '<ul><li><span>Clavo de 2 pulgadas</span><b><s>40</s> 37</b></li><li><span>Martillo</span><b><s>12</s> 11</b></li></ul>'
            '<p class="sn-flujo__ok"><i aria-hidden="true">✓</i> Descontado al momento</p></div>'
            '<figcaption>Ejemplo</figcaption></figure>')


def pagina(wa):
    from paginas_sencillas import _fin, _hero, _tres
    lenguajes = "".join(f"<li>{x}</li>" for x in ("PHP", "JavaScript", "Python", "C#", "cURL"))
    return (_hero("Tu caja y tu inventario, <em>conectados</em>",
                  "Lo que vendes se descuenta solo. Lo conectas tú con nuestra API, o lo hacemos nosotros.",
                  "Cuéntanos qué usas", wa, ("Ver la documentación", DOCS), _flujo())
            + _tres("Tres formas de hacerlo", [
                ("Lo conectas tú", "Tu programador usa nuestra API, con ejemplos y archivos listos para copiar."),
                ("Lo conectamos nosotros", "Si tu caja o tu sistema permite conectarse, hacemos la conexión. La cotizamos antes de empezar."),
                ("Sin programar", "Si tu caja solo exporta archivos, subes las ventas desde Excel y las ves en tu tablero.")])
            + funciones("Qué se puede conectar", "Con Enlaza Inventario.", [
                ("cobro", "Caja o punto de venta", "Cada venta baja la existencia de su sucursal."),
                ("web", "Tienda en línea", "Vende solo lo que de verdad hay."),
                ("caja", "Tu propio programa", "Productos, existencias, entradas, salidas y ventas."),
                ("factura", "Hojas de Excel", "Importas productos y ventas sin programar.")], 4)
            + '<section class="sn-lenguajes" aria-labelledby="len-titulo"><h2 id="len-titulo">En el lenguaje que ya usas</h2>'
              f'<ul>{lenguajes}</ul><p><a class="sn-enlace" href="{DOCS}">Abrir la documentación <span aria-hidden="true">→</span></a></p></section>'
            + _fin("¿Qué sistema usas?", "Dinos cuál es y te decimos si se puede y cuánto tardaría.", "Escríbenos", wa, True))


TITULO = "Conecta tu caja con tu inventario | Enlaza Studio"
RESUMEN = "Conecta tu caja, tienda en línea o programa con Enlaza Inventario por API, o lo hacemos nosotros. Ejemplos en PHP, JavaScript, Python y C#."


def titular(ruta):
    """El título y la descripción de /integraciones/ hablan de lo que hay ahora."""
    with io.open(ruta, encoding="utf-8") as f:
        t = f.read()
    t = re.sub(r"<title>.*?</title>", f"<title>{TITULO}</title>", t, count=1, flags=re.S)
    t = re.sub(r'(<meta (?:property|name)="(?:og:title|twitter:title)" content=")[^"]*', lambda m: m.group(1) + TITULO, t)
    t = re.sub(r'(<meta (?:property|name)="(?:description|og:description|twitter:description)" content=")[^"]*', lambda m: m.group(1) + RESUMEN, t)
    with io.open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.write(t)


def seccion_inventario(wa):
    """En la página de Inventario: el dibujo de la venta que se descuenta sola."""
    return ('<section class="sn-conecta" aria-labelledby="con-titulo"><div><h2 id="con-titulo">Conéctalo con tu caja</h2>'
            '<p>Con la API, lo que vende tu caja o tu tienda en línea se descuenta solo. La programas tú o la conectamos nosotros.</p>'
            f'<p><a class="sn-enlace" href="/integraciones/">Ver cómo se conecta <span aria-hidden="true">→</span></a></p></div>{_flujo()}</section>')


def pie(raiz):
    """«Desarrolladores» en el pie de todas las páginas de presentación."""
    viejo = '<li><a href="/precios/">Precios</a></li></ul></div>'
    nuevo = f'<li><a href="{DOCS}">Desarrolladores</a></li>' + viejo
    n = 0
    for base, carpetas, archivos in os.walk(raiz):
        if os.path.relpath(base, raiz).replace("\\", "/").split("/")[0] in ("app", "cuentas", "inventario", "desarrolladores", "c", ".git", "en", "crm", "__pycache__"):
            carpetas[:] = []
            continue
        for a in archivos:
            if not a.endswith(".html"):
                continue
            ruta = os.path.join(base, a)
            with io.open(ruta, encoding="utf-8") as f:
                t = f.read()
            if viejo in t and nuevo not in t:
                with io.open(ruta, "w", encoding="utf-8", newline="\n") as f:
                    f.write(t.replace(viejo, nuevo, 1))
                n += 1
    return n


def copiar_documentacion(raiz):
    """Publica /desarrolladores/ y lo suma al sitemap. Devuelve False si no está la carpeta de Inventario."""
    origen = os.environ.get("INVENTARIO") or os.path.join(os.path.dirname(raiz), "enlaza-inventario")
    origen = os.path.join(origen, "desarrolladores")
    if not os.path.isfile(os.path.join(origen, "index.html")):
        return False
    destino = os.path.join(raiz, "desarrolladores")
    shutil.rmtree(destino, ignore_errors=True)
    shutil.copytree(origen, destino)
    ruta = os.path.join(raiz, "sitemap.xml")
    with io.open(ruta, encoding="utf-8") as f:
        t = f.read()
    url = "https://enlazastudio.com/desarrolladores/"
    if url not in t:
        with io.open(ruta, "w", encoding="utf-8", newline="\n") as f:
            f.write(t.replace("</urlset>", f"  <url><loc>{url}</loc><priority>0.6</priority></url>\n</urlset>"))
    return True
