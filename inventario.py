"""Enlaza Inventario en la web (dueño, 2026-12-27): su página, sus planes y su demostración.

- La página /enlaza-inventario/ la crea paginas_sistemas.py y su contenido lo pone portada_sencilla.py con pagina().
- aplicar() suma los planes a /precios/ y el enlace en el pie (antes de idioma.py, para que se traduzcan).
- copiar_demo() publica en /inventario/ la app en modo demostración (archivos sueltos, sin servidor; los datos se
  quedan en el navegador del visitante). Sale de la carpeta vecina enlaza-inventario (o de la variable INVENTARIO).
Todavía no hay cuentas en línea: aquí no se ofrece «crear cuenta» ni pagar, solo escribir.
"""
import io
import os
import shutil

from iconos_sencillos import funciones

PLANES = [
    ("Inicial", "Para ordenar una sola bodega.", 39, ["1 bodega", "Hasta 5 personas"], False),
    ("Negocio", "Para varias sucursales que se pasan mercancía.", 79, ["Hasta 3 bodegas", "Hasta 15 personas"], True),
    ("Empresa", "Para una operación grande.", 149, ["Hasta 10 bodegas", "Hasta 50 personas"], False),
]
INCLUYE = ["Inventario completo", "Código QR por producto", "Modo bodega para el teléfono"]
DEMO = "/inventario/?demo"
CSS_PLANES = ('<style>.planes--inv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}'
              '@media (max-width:900px){.planes--inv{grid-template-columns:minmax(0,1fr);max-width:420px;margin-inline:auto}}</style>')


def planes(wa_link):
    tarjetas = ""
    for nombre, para, precio, limites, destacado in PLANES:
        li = "".join(f"<li>{x}</li>" for x in limites + INCLUYE)
        url = wa_link(f"Hola Enlaza Studio, me interesa Enlaza Inventario, plan {nombre} (${precio} al mes).")
        marca = '<span class="plan__tag">Recomendado</span>' if destacado else ""
        clase = " plan--dest" if destacado else ""
        boton = "btn--v" if destacado else "btn--o"
        tarjetas += (f'<div class="plan{clase}">{marca}<h3>{nombre}</h3><p>{para}</p><div class="plan__precio">${precio}<small>/mes</small></div>'
                     f'<ul>{li}</ul><a class="btn {boton}" href="{url}" target="_blank" rel="noopener">Lo quiero</a></div>')
    medida = wa_link("Hola Enlaza Studio, quiero cotizar Enlaza Inventario a la medida de mi empresa.")
    return (f'{CSS_PLANES}<div class="planes planes--inv">{tarjetas}</div>'
            f'<p class="nota">¿Más bodegas o algo especial? Lo cotizamos a tu medida. <a href="{medida}" target="_blank" rel="noopener">Escríbenos</a></p>')


def pagina(wa, wa_link):
    from paginas_sencillas import _fin, _hero, _tres
    visual = ('<figure class="sn-inv"><img class="sn-inv__grande" src="/img/inventario-resumen.webp" width="1440" height="900" '
              'alt="Resumen de Enlaza Inventario en la computadora, con datos de ejemplo" fetchpriority="high" decoding="async">'
              '<img class="sn-inv__cel" src="/img/inventario-celular.webp" width="390" height="844" '
              'alt="Enlaza Inventario en el teléfono, con datos de ejemplo" decoding="async"><figcaption>Datos de ejemplo</figcaption></figure>')
    return (_hero("Tu inventario claro, <em>bodega por bodega</em>", "Sabe qué hay, dónde está y qué falta, desde la computadora o el teléfono.",
                  "Ver demostración", DEMO, ("Ver planes", "#planes"), visual)
            + _tres("Así de simple", [("Cargas tus productos", "Desde tu Excel o uno por uno, y cada uno queda con su código QR."),
                                      ("Tu equipo anota", "Escanea y marca lo que llegó, salió o se vendió."),
                                      ("Tú ves todo", "Existencias, ventas y lo que falta atender, en una pantalla.")])
            + funciones("Todo en un solo lugar", "Lo que incluye Enlaza Inventario.", [
                ("caja", "Bodegas y sucursales", "Existencias de cada una y traslados entre ellas."),
                ("telefono", "En el teléfono", "Quien está en bodega recibe, cuenta y avisa lo que llegó mal, con fotos."),
                ("factura", "Pedidos a proveedores", "Con aprobación y tope según el rango de cada persona."),
                ("cierre", "Vence primero, sale primero", "Lotes con su fecha; lo vencido no se vende."),
                ("reporte", "Tablero y metas", "Las ventas del día y del mes contra tu meta."),
                ("personas", "Tu equipo", "Cada quien ve y hace solo lo suyo.")])
            + f'<section class="w sec" id="planes" aria-labelledby="planes-titulo"><h2 id="planes-titulo" class="sn-planes-titulo">Planes de Enlaza Inventario</h2>{planes(wa_link)}</section>'
            + _fin("¿Lo vemos con tus productos?", "Estamos abriendo las primeras cuentas: escríbenos y la armamos contigo.", "Escríbenos", wa, True))


def _leer(ruta):
    with io.open(ruta, encoding="utf-8") as f:
        return f.read()


def _escribir(ruta, texto):
    with io.open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.write(texto)


def aplicar(raiz, config, wa_link):
    """Planes en /precios/ y enlace «Inventario» en el pie de todas las páginas."""
    ruta = os.path.join(raiz, "precios", "index.html")
    t = _leer(ruta)
    if 'id="inventario"' not in t:
        antes = "Sin contratos ni costos de instalación. Pruébalo un día gratis, sin tarjeta, y elige tu plan cuando estés listo."
        assert antes in t, "cambió el texto de /precios/"
        t = t.replace(antes, "Sin contratos. Elige el plan de cada sistema y empieza cuando quieras.")
        marca = '<section class="w sec" id="planes"'
        i = t.index(marca)
        fin = t.index("</section>", t.index('<p class="nota">WhatsApp cobra', i)) + len("</section>")
        canales = t[i:fin]
        k = canales.index(">") + 1
        canales = (canales[:k] + '<h2 class="sn-planes-titulo">Enlaza Canales</h2><p class="sn-planes-frase">Pruébalo un día gratis, sin tarjeta.</p>'
                   + canales[k:])
        inventario = ('<section class="w sec" id="inventario" aria-labelledby="inv-titulo"><h2 id="inv-titulo" class="sn-planes-titulo">Enlaza Inventario</h2>'
                      f'<p class="sn-planes-frase"><a href="/enlaza-inventario/">Ver qué incluye</a></p>{planes(wa_link)}</section>')
        estilo = ('<style>.sn-planes-titulo{text-align:center;font-size:clamp(24px,2.6vw,32px);margin:0 0 6px}'
                  '.sn-planes-frase{text-align:center;color:var(--t2);margin:0 0 22px}</style>')
        _escribir(ruta, t[:i] + estilo + canales + "\n  " + inventario + t[fin:])
    # las preguntas y el cierre de /precios/ hablan solo de Canales: que lo digan, ahora que hay dos sistemas
    t = _leer(ruta)
    _escribir(ruta, t.replace("<h2>Preguntas sobre los planes</h2>", "<h2>Preguntas sobre Enlaza Canales</h2>")
              .replace("<h2>Pruébalo un día. Si no te sirve, no pagas.</h2>", "<h2>Prueba Enlaza Canales un día. Si no te sirve, no pagas.</h2>"))
    n = 0
    viejo = '<li><a href="/precios/">Precios</a></li></ul></div>'
    nuevo = '<li><a href="/enlaza-inventario/">Inventario</a></li>' + viejo
    for base, carpetas, archivos in os.walk(raiz):
        if os.path.relpath(base, raiz).replace("\\", "/").split("/")[0] in ("app", "cuentas", "inventario", "c", ".git", "en", "crm", "__pycache__"):
            carpetas[:] = []
            continue
        for a in archivos:
            if not a.endswith(".html"):
                continue
            p = os.path.join(base, a)
            h = _leer(p)
            if viejo in h and nuevo not in h:
                _escribir(p, h.replace(viejo, nuevo, 1))
                n += 1
    return n


def copiar_demo(raiz):
    """La app en modo demostración, en /inventario/."""
    origen = os.environ.get("INVENTARIO") or os.path.join(os.path.dirname(raiz), "enlaza-inventario")
    if not os.path.isfile(os.path.join(origen, "index.html")):
        return False
    destino = os.path.join(raiz, "inventario")
    shutil.rmtree(destino, ignore_errors=True)
    os.makedirs(destino)
    for carpeta in ("css", "js", "img", "vendor"):
        shutil.copytree(os.path.join(origen, carpeta), os.path.join(destino, carpeta))
    html = _leer(os.path.join(origen, "index.html"))
    marca = '<button type="button" id="salir">'
    assert marca in html, "cambió el menú de la cuenta de la app"
    html = html.replace(marca, '<a href="/enlaza-inventario/">← Volver a enlazastudio.com</a>\n        ' + marca, 1)
    _escribir(os.path.join(destino, "index.html"), html)
    # en la web no hay cuentas todavía: nadie debe cargar sus datos en una demostración que solo vive en su navegador
    pagina_demo = os.path.join(destino, "index.html")
    t = _leer(pagina_demo)
    assert "</head>" in t
    _escribir(pagina_demo, t.replace("</head>", '<style>#empezar,[data-cuenta-de="empezar"]{display:none}.volver{display:block;padding:8px 10px;color:inherit;text-decoration:none}.btn-linea.volver{text-align:center;padding:11px}</style>\n</head>', 1)
              .replace('<a href="/enlaza-inventario/">← Volver', '<a class="volver" href="/enlaza-inventario/">← Volver'))
    # en el teléfono el menú de la cuenta se arma aparte: que también se pueda volver a la web
    menu = os.path.join(destino, "js", "menu.js")
    t = _leer(menu)
    viejo = "boton('empezar') + boton('reiniciar')}"
    assert viejo in t, "no encontré el menú de la cuenta del teléfono"
    _escribir(menu, t.replace(viejo, "boton('empezar') + boton('reiniciar') + '<a class=\"btn-linea volver\" href=\"/enlaza-inventario/\">Volver a enlazastudio.com</a>'}"))
    ficha = os.path.join(destino, "img", "app.webmanifest")
    _escribir(ficha, _leer(ficha).replace('"start_url": "/"', '"start_url": "/inventario/?demo"').replace('"scope": "/"', '"scope": "/inventario/"'))
    return True
