"""Enlaza Inventario en la web (dueño, 2026-12-27): su página, sus planes y su demostración.

- La página /enlaza-inventario/ la crea paginas_sistemas.py y su contenido lo pone portada_sencilla.py con pagina().
- aplicar() suma los planes a /precios/ y el enlace en el pie (antes de idioma.py, para que se traduzcan).
- copiar_demo() publica en /inventario/ la app en modo demostración (archivos sueltos, sin servidor; los datos se
  quedan en el navegador del visitante). Sale de la carpeta vecina enlaza-inventario (o de la variable INVENTARIO).
Todavía no hay cuentas en línea: aquí no se ofrece «crear cuenta» ni pagar, solo escribir.
"""
import io
import os
import re
import shutil

PLANES = [
    ("Inicial", "Para ordenar una sola bodega.", 39, ["1 bodega", "Hasta 5 personas"], False),
    ("Negocio", "Para varias sucursales que se pasan mercancía.", 79, ["Hasta 3 bodegas", "Hasta 15 personas"], True),
    ("Empresa", "Para una operación grande.", 149, ["Hasta 10 bodegas", "Hasta 50 personas"], False),
]
INCLUYE = ["Inventario completo", "Código QR por producto", "Modo bodega para el teléfono", "API para conectar tu caja"]
DEMO = "/inventario/?demo"
CUENTA = "/inventario/#registro"
CSS_PLANES = ('<style>.planes--inv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}'
              '@media (max-width:900px){.planes--inv{grid-template-columns:minmax(0,1fr);max-width:420px;margin-inline:auto}}</style>')


def planes(wa_link):
    tarjetas = ""
    for nombre, para, precio, limites, destacado in PLANES:
        li = "".join(f"<li>{x}</li>" for x in limites + INCLUYE)
        marca = '<span class="plan__tag">Recomendado</span>' if destacado else ""
        clase = " plan--dest" if destacado else ""
        boton = "btn--v" if destacado else "btn--o"
        tarjetas += (f'<div class="plan{clase}">{marca}<h3>{nombre}</h3><p>{para}</p><div class="plan__precio">${precio}<small>/mes</small></div>'
                     f'<ul>{li}</ul><a class="btn {boton}" href="{CUENTA}">Probar gratis</a></div>')
    medida = wa_link("Hola Enlaza Studio, quiero cotizar Enlaza Inventario a la medida de mi empresa.")
    return (f'{CSS_PLANES}<div class="planes planes--inv">{tarjetas}</div>'
            f'<p class="nota">¿Más bodegas o algo especial? Lo cotizamos a tu medida. <a href="{medida}" target="_blank" rel="noopener">Escríbenos</a></p>')


VISTAS = [
    ("productos", "Existencias", "Cuánto hay en cada bodega y para cuántos días alcanza.",
     "Lista de productos con la existencia de cada bodega"),
    ("tablero", "Ventas del día", "Cómo va cada sucursal contra su meta.", "Tablero con las ventas del día y la meta"),
    ("pedidos", "Pedidos a proveedores", "Pides por correo y lees la respuesta en el mismo lugar.", "Pedido a un proveedor y su conversación por correo"),
]


def _por_dentro():
    """Se elige en la lista y cambia la captura, solo con CSS."""
    radios = "".join(f'<input type="radio" name="sn-ver" id="sn-ver{i}"{" checked" if i == 1 else ""}>' for i in range(1, len(VISTAS) + 1))
    lista = "".join(f'<label for="sn-ver{i}"><b>{n}</b><span>{d}</span></label>' for i, (_, n, d, _a) in enumerate(VISTAS, 1))
    fotos = "".join(f'<img src="/img/inventario-{c}.webp?v=2" width="1440" height="900" alt="{a}, con datos de ejemplo" loading="lazy" decoding="async">'
                    for c, _n, _d, a in VISTAS)
    return ('<section class="sn-dentro" aria-labelledby="dentro-titulo"><h2 id="dentro-titulo">Míralo por dentro</h2>'
            f'<div class="sn-dentro__caja">{radios}<div class="sn-dentro__lista">{lista}</div>'
            f'<figure class="sn-dentro__fotos">{fotos}<figcaption>Datos de ejemplo</figcaption></figure></div></section>')


def _en_bodega():
    pasos = [("Escanea y anota", "La cámara lee el código QR del producto."),
             ("Recibe y confirma", "Dice cuántos llegaron y la existencia sube sola."),
             ("Avisa lo que llegó mal", "Con fotos, para reclamar al proveedor.")]
    li = "".join(f"<li><h3>{n}</h3><p>{d}</p></li>" for n, d in pasos)
    return ('<section class="sn-bodega" aria-labelledby="bodega-titulo">'
            '<img src="/img/inventario-celular.webp?v=2" width="390" height="844" alt="Modo bodega en el teléfono, con datos de ejemplo" loading="lazy" decoding="async">'
            f'<div><h2 id="bodega-titulo">En la bodega, con el teléfono</h2><ul>{li}</ul></div></section>')


def _ademas():
    cosas = [("Varias bodegas", "Traslados entre sucursales, con quién envió y quién recibió."),
             ("Vence primero, sale primero", "Lotes con su fecha; lo vencido no se vende."),
             ("Permisos por rango", "Cada quien ve y hace solo lo suyo."),
             ("Desde tu Excel", "Cargas tus productos de una vez."),
             ("Clientes", "Lo que te deben, a la vista."),
             ("Historial", "Quién hizo qué y cuándo.")]
    li = "".join(f"<li><b>{n}</b><span>{d}</span></li>" for n, d in cosas)
    return f'<section class="sn-ademas" aria-labelledby="ademas-titulo"><h2 id="ademas-titulo">Y además</h2><ul>{li}</ul></section>'


def pagina(wa, wa_link):
    from conexiones import seccion_inventario
    from paginas_sencillas import _fin, _hero
    visual = ('<figure class="sn-inv"><img class="sn-inv__grande" src="/img/inventario-resumen.webp?v=2" width="1440" height="900" '
              'alt="Resumen de Enlaza Inventario en la computadora, con datos de ejemplo" fetchpriority="high" decoding="async">'
              '<img class="sn-inv__cel" src="/img/inventario-celular.webp?v=2" width="390" height="844" '
              'alt="Enlaza Inventario en el teléfono, con datos de ejemplo" decoding="async"><figcaption>Datos de ejemplo</figcaption></figure>')
    return (_hero("Tu inventario claro, <em>bodega por bodega</em>", "Sabe qué hay, dónde está y qué falta, desde la computadora o el teléfono.",
                  "Probar gratis", CUENTA, ("Ver demostración", DEMO), visual)
            + _por_dentro()
            + _en_bodega()
            + seccion_inventario(wa)
            + _ademas()
            + f'<section class="w sec" id="planes" aria-labelledby="planes-titulo"><h2 id="planes-titulo" class="sn-planes-titulo">Planes de Enlaza Inventario</h2>{planes(wa_link)}</section>'
            + _fin("¿Lo pruebas con tus productos?", "Crea tu cuenta y empieza. Si prefieres, la armamos contigo: escríbenos.", "Crear mi cuenta", CUENTA))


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
        antes = "Sin contratos ni costos de instalación. Pruébalo 2 días gratis, sin tarjeta, y elige tu plan cuando estés listo."
        assert antes in t, "cambió el texto de /precios/"
        t = t.replace(antes, "Sin contratos. Elige el plan de cada sistema y empieza cuando quieras.")
        marca = '<section class="w sec" id="planes"'
        i = t.index(marca)
        fin = t.index("</section>", t.index('<p class="nota">WhatsApp cobra', i)) + len("</section>")
        canales = t[i:fin]
        k = canales.index(">") + 1
        canales = (canales[:k] + '<h2 class="sn-planes-titulo">Enlaza Canales</h2><p class="sn-planes-frase">Pruébalo 2 días gratis, sin tarjeta.</p>'
                   + canales[k:])
        inventario = ('<section class="w sec" id="inventario" aria-labelledby="inv-titulo"><h2 id="inv-titulo" class="sn-planes-titulo">Enlaza Inventario</h2>'
                      f'<p class="sn-planes-frase"><a href="/enlaza-inventario/">Ver qué incluye</a></p>{planes(wa_link)}</section>')
        estilo = ('<style>.sn-planes-titulo{text-align:center;font-size:clamp(24px,2.6vw,32px);margin:0 0 6px}'
                  '.sn-planes-frase{text-align:center;color:var(--t2);margin:0 0 22px}</style>')
        _escribir(ruta, t[:i] + estilo + canales + "\n  " + inventario + t[fin:])
    # las preguntas y el cierre de /precios/ hablan solo de Canales: que lo digan, ahora que hay dos sistemas
    t = _leer(ruta)
    _escribir(ruta, t.replace("<h2>Preguntas sobre los planes</h2>", "<h2>Preguntas sobre Enlaza Canales</h2>")
              .replace("<h2>Pruébalo 2 días. Si no te sirve, no pagas.</h2>", "<h2>Prueba Enlaza Canales 2 días. Si no te sirve, no pagas.</h2>"))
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
    """La app en /inventario/: con la cuenta de Enlaza (la de Canales) y, con ?demo, la demostración."""
    origen = os.environ.get("INVENTARIO") or os.path.join(os.path.dirname(raiz), "enlaza-inventario")
    if not os.path.isfile(os.path.join(origen, "index.html")):
        return False
    destino = os.path.join(raiz, "inventario")
    shutil.rmtree(destino, ignore_errors=True)
    os.makedirs(destino)
    for carpeta in ("css", "js", "img", "vendor"):
        shutil.copytree(os.path.join(origen, carpeta), os.path.join(destino, carpeta))
    portal = _leer(os.path.join(os.path.dirname(raiz), "conektra-portal", "js", "config.js"))
    bloque = portal[portal.index("export const SUPABASE"):]
    url = re.search(r"url: '(https://[a-z]+\.supabase\.co)'", bloque).group(1)
    anon = re.search(r"anonKey: '([\w.-]+)'", bloque).group(1)
    config = os.path.join(destino, "js", "config.js")
    t = _leer(config)
    assert "export const NUBE = null;" in t
    _escribir(config, t.replace("export const NUBE = null;", f"export const NUBE = {{ url: '{url}', anonKey: '{anon}' }};"))
    html = _leer(os.path.join(origen, "index.html"))
    assert "script-src 'self';" in html, "cambió la política de la app"
    _escribir(os.path.join(destino, "index.html"),
              html.replace("script-src 'self';", f"script-src 'self' https://cdn.jsdelivr.net; connect-src 'self' {url};"))
    ficha = os.path.join(destino, "img", "app.webmanifest")
    _escribir(ficha, _leer(ficha).replace('"start_url": "/"', '"start_url": "/inventario/"').replace('"scope": "/"', '"scope": "/inventario/"'))
    return True
