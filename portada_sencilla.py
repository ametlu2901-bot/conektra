"""Portada sencilla (dueño, 2026-12-26): poco texto, mucho aire y un solo botón por parte, como referencia tiempoexacto.com.

build.py llama a aplicar(RAIZ, CONFIG, wa_link) después de armar la barra y antes de idioma.py. Conserva la barra,
el pie, la ventana de «Iniciar sesión» y el chat; cambia solo el contenido de la portada. Los precios, las preguntas y
los detalles de cada producto viven en sus propias páginas.
"""
import os
import re

from iconos_sencillos import funciones

CSS_V = "15"

SERVICIOS = [
    ("Atender clientes", "WhatsApp, chat web y correo en una sola bandeja.", "/enlaza-canales/", "Ver Enlaza Canales"),
    ("Controlar inventario", "Existencias, bodegas y pedidos, en la computadora o el teléfono.", "/enlaza-inventario/", "Ver Enlaza Inventario"),
    ("Llevar cuentas", "Gastos, banco e ITBMS al día para tu contador.", "/enlaza-cuentas/", "Ver Enlaza Cuentas"),
    ("Conectar tus sistemas", "Tu caja o tu programa, conectado con Enlaza por API.", "/integraciones/", "Ver cómo se conecta"),
    ("A tu medida", "El sistema que tu empresa necesita, como tú trabajas.", "/software-a-medida-panama/", "Ver software a medida"),
]
FUNCIONES = [
    ("bandeja", "Bandeja de equipo", "Todos contestan desde un solo lugar y se ve quién atiende cada chat."),
    ("bot", "Bot que contesta", "Responde a tus clientes a cualquier hora, con tus respuestas o con IA."),
    ("cotiza", "Cotizaciones", "Las mandas desde el chat y el cliente las acepta con un botón."),
    ("cobro", "Cobros", "Mira quién te debe y mándale un recordatorio."),
    ("reporte", "Reportes", "Cuánto cobraste, cuánto falta y por dónde te escriben."),
    ("factura", "Facturas y gastos", "La IA lee tus facturas y anota cada gasto por ti."),
]


def foto(nombre, alt, clase, tamanos, primera=False):
    carga = 'fetchpriority="high"' if primera else 'loading="lazy"'
    return (f'<img class="{clase}" src="/img/{nombre}-1920.webp" srcset="/img/{nombre}-960.webp 960w, /img/{nombre}-1920.webp 1920w" '
            f'sizes="{tamanos}" width="1920" height="1080" alt="{alt}" {carga} decoding="async">')


_SVG = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" '
        'stroke-linejoin="round" aria-hidden="true">{}</svg>')
ICONO_CHAT = _SVG.format('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 10.5h7M8.5 14h4.5"/>')
ICONO_CAJA = _SVG.format('<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>')
ICONO_NUMEROS = _SVG.format('<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12.5 16V8M17 16v-6"/>')


def cuerpo(wa):
    servicios = "".join(f'<li><h3>{t}</h3><p>{d}</p><a href="{u}">{a} <span aria-hidden="true">→</span></a></li>'
                        for t, d, u, a in SERVICIOS)
    return f"""<main>
<section class="bz" aria-labelledby="portada-titulo">
  <div class="bz-izq">
    <h1 id="portada-titulo">Sistemas que le hacen <em>más fácil</em> el trabajo a tu empresa</h1>
    <div class="bz-elegir" role="tablist" aria-label="Sistemas">
      <button type="button" role="tab" aria-selected="true" data-ver="canales">Enlaza Canales</button>
      <button type="button" role="tab" aria-selected="false" data-ver="inventario">Enlaza Inventario</button>
    </div>
    <div class="bz-texto ver" data-de="canales"><p>WhatsApp y el chat de tu web en una sola bandeja, con un bot que responde.</p>
      <a class="bz-boton" href="/app/#demo">Ver demostración</a><a class="bz-mas" href="/enlaza-canales/">Conocer Canales →</a></div>
    <div class="bz-texto" data-de="inventario"><p>Existencias por bodega y ventas del día, en la computadora y en la tablet de la bodega.</p>
      <a class="bz-boton" href="/inventario/?demo">Ver demostración</a><a class="bz-mas" href="/enlaza-inventario/">Conocer Inventario →</a></div>
  </div>
  <div class="bz-der">
    <div class="bz-escena bz-canales ver" data-de="canales">
      <span class="bz-pc"><img src="/img/canales-chats.webp?v=2" alt="La bandeja de Enlaza Canales con los chats de los clientes" fetchpriority="high"></span>
      <span class="bz-chica"><img src="/img/canales-celular.webp" alt=""></span>
      <p class="bz-aviso"><i></i><span>Nuevo mensaje de un cliente<small>WhatsApp · respondido por el bot</small></span></p>
    </div>
    <div class="bz-escena bz-inventario" data-de="inventario">
      <span class="bz-pc"><img src="/img/inventario-tablero.webp?v=4" alt="El tablero de Enlaza Inventario con las ventas por bodega"></span>
      <span class="bz-chica"><img src="/img/inventario-pos.webp?v=4" alt="La pantalla de la tablet de bodega"></span>
      <p class="bz-aviso"><i></i><span>Traslado por recibir<small>Este · 10 baterías</small></span></p>
    </div>
  </div>
</section>
<script src="/js/portada-bz.js?v=1" defer></script>

<section class="sn-ayuda" id="servicios" aria-labelledby="servicios-titulo">
  <h2 id="servicios-titulo">¿Cómo ayudamos a tu empresa?</h2>
  <ul>{servicios}</ul>
</section>

{funciones("Lo que puedes hacer", "Con Enlaza Canales y Enlaza Cuentas, sin programas sueltos.", FUNCIONES)}

<section class="sn-fin" id="medida" aria-labelledby="fin-titulo">
  <h2 id="fin-titulo">¿Tu empresa necesita algo a su medida?</h2>
  <p>Cuéntanos cómo trabajan y te mostramos cómo quedaría.</p>
  <a class="sn-boton" href="{wa}" target="_blank" rel="noopener">Escríbenos</a>
</section>
</main>"""


# guiones que solo movían las partes que se quitaron
_SOBRAN = re.compile(r'<script src="/js/(?:portada-sistemas|encanto|canales-vivo|inicio)\.js[^"]*"[^>]*></script>\s*')


def _sin_guiones_huerfanos(html):
    def queda(m):
        s = m.group(1)
        muerto = ("pestañas Atiende" in s) or ("getElementById('demo-vivo')" in s) or ('getElementById("medida")' in s) or (".sm-linea" in s)
        return "" if muerto else m.group(0)
    return re.sub(r'<script>(.*?)</script>\s*', queda, html, flags=re.S)


def _cambiar(ruta, contenido):
    """Pone el contenido nuevo en <main> y quita lo que solo servía al anterior."""
    with open(ruta, encoding="utf-8") as f:
        html = f.read()
    html, n = re.subn(r"<main\b[^>]*>.*?</main>", lambda m: contenido, html, count=1, flags=re.S)
    assert n == 1, ruta
    html = re.sub(r'<section class="w fin">.*?</section>\s*', "", html, count=1, flags=re.S)
    html = _sin_guiones_huerfanos(_SOBRAN.sub("", html))
    # las preguntas que se quitaron no deben seguir declaradas para Google
    html = re.sub(r'<script type="application/ld\+json">(?:(?!</script>).)*?"FAQPage"(?:(?!</script>).)*</script>\s*',
                  lambda m: "" if '"ProfessionalService"' not in m.group(0) else m.group(0), html, flags=re.S)
    html = html.replace("</head>", f'<link rel="stylesheet" href="/css/sencilla.css?v={CSS_V}">\n</head>', 1)
    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)


REDES = """<span class="pie__redes"><style>.pie__redes{display:inline-flex;gap:10px}.pie__redes a{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;border:1px solid currentColor;color:inherit;opacity:.75}.pie__redes a:hover{opacity:1}.pie__redes svg{width:20px;height:20px}</style><a href="https://www.facebook.com/profile.php?id=61597005269786" target="_blank" rel="noopener" aria-label="Enlaza Studio en Facebook"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.6h2.6l.4-3h-3V8.500c0-.87.24-1.46 1.490-1.46h1.600V4.360c-.28-.04-1.23-.12-2.34-.12-2.310 0-3.9 1.41-3.9 4v2.16H7.700v3h2.650V21z"/></svg></a><a href="https://www.instagram.com/enlazastudio29/" target="_blank" rel="noopener" aria-label="Enlaza Studio en Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="1.2" fill="currentColor" stroke="none"/></svg></a></span>"""


def aplicar(raiz, config, wa_link):
    import paginas_sencillas
    import conexiones
    import inventario
    wa = wa_link("Hola Enlaza Studio, quiero saber más del sistema para mi empresa.")
    _cambiar(os.path.join(raiz, "index.html"), cuerpo(wa))
    for carpeta, pagina in paginas_sencillas.PAGINAS.items():
        _cambiar(os.path.join(raiz, carpeta, "index.html"), f"<main>\n{pagina(wa)}\n</main>")
    _cambiar(os.path.join(raiz, "enlaza-inventario", "index.html"), f"<main>\n{inventario.pagina(wa, wa_link)}\n</main>")
    _cambiar(os.path.join(raiz, "integraciones", "index.html"), f"<main>\n{conexiones.pagina(wa)}\n</main>")
    conexiones.titular(os.path.join(raiz, "integraciones", "index.html"))
    # enlaces del menú y del pie que apuntaban a partes de la portada: ahora van a su página
    cambios = {'href="/#empezar"': 'href="/como-trabajamos/"', 'href="/#precios"': 'href="/precios/"'}
    n = 0
    for base, carpetas, archivos in os.walk(raiz):
        if os.path.relpath(base, raiz).replace("\\", "/").split("/")[0] in ("app", "cuentas", "inventario", "c", ".git", "en"):
            carpetas[:] = []
            continue
        for nombre in archivos:
            if not nombre.endswith(".html"):
                continue
            p = os.path.join(base, nombre)
            with open(p, encoding="utf-8") as f:
                t = f.read()
            nuevo = t
            for de, a_ in cambios.items():
                nuevo = nuevo.replace(de, a_)
            if "pie__redes" not in nuevo:
                nuevo = nuevo.replace('<div class="pie__abajo">', '<div class="pie__abajo">' + REDES, 1)
            if nuevo != t:
                with open(p, "w", encoding="utf-8", newline="\n") as f:
                    f.write(nuevo)
                n += 1
    return n
