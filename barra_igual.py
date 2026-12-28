"""La misma barra de la portada en todas las páginas.

1. Las de producto, canales, negocios y precios (sitio.py) ya tenían su aspecto pero les faltaban «Servicios», el menú
   «Entrar» y los dos sistemas: se les pone el <header> de la portada (con su botón de modo claro/oscuro).
2. Las de la plantilla anterior (guías y páginas de búsqueda, 404).

Las de la plantilla anterior se arman con css/v3.css y traían otro menú (con enlaces a secciones que la portada ya no tiene). Aquí se
les cambia el <header> por el mismo de la portada. Para no mezclar las dos hojas de estilo se saca de sitio.css y
portada.css solo lo de la barra, encerrado en .barra (con :where, para que cada regla pese lo mismo que en la original),
y queda en css/barra-sola.css. El botón de modo claro/oscuro no va: estas páginas son solo claras.

Uso (desde build.py, después de generar las páginas y antes de barra_nueva()): barra_igual.aplicar(RAIZ)
"""
import hashlib
import os
import re

import sitio

FUERA = ("app", "cuentas", "inventario", "c", ".git", "__pycache__", "crm")
# lo que pertenece a la barra; lo demás de esas hojas se queda fuera
ES_BARRA = re.compile(r"\.(barra(?![-\w])|barra__(in|der|entrar)|barra--(flota|menu)|mn(?![-\w])|mn__|mn-boton|entrar-menu|"
                      r"marca(?![-\w])|ico-l|ico-c|canal__ico)")
BOTON = re.compile(r"^\.btn(--v|--o)?(:hover|:focus-visible)?( svg)?$")
AJENO = re.compile(r"\.(pie|pg-|cn-|plan|hero|ia__|modo)")
VIEJA = re.compile(r'<header class="(?:cab" id="cab|w barra" data-igual)">.*?</header>', re.S)


def _reglas(css):
    i = 0
    while True:
        j = css.find("{", i)
        if j < 0:
            return
        hondo, k = 1, j + 1
        while hondo:
            hondo += {"{": 1, "}": -1}.get(css[k], 0)
            k += 1
        yield css[i:j].strip(), css[j + 1:k - 1]
        i = k


def _partes(selector):
    """Separa «a, b:is(c, d)» por las comas de fuera de los paréntesis."""
    partes, hondo, actual = [], 0, ""
    for ch in selector:
        hondo += {"(": 1, ")": -1}.get(ch, 0)
        if ch == "," and not hondo:
            partes.append(actual.strip())
            actual = ""
        else:
            actual += ch
    return partes + [actual.strip()]


def _encerrar(parte):
    """El selector, limitado a la barra; None si la regla no es suya."""
    tema = ""
    m = re.match(r'(html\[data-tema="claro"\]|html\.menu-abierto)\s*(.*)', parte)
    if parte == ":root":
        return ".barra"
    if m:
        tema, parte = m.group(1) + " ", m.group(2)
        if not parte:
            return tema.strip() + " .barra" if "data-tema" in tema else tema.strip()
        if tema.startswith("html.menu-abierto"):
            return tema + parte
    if parte == "*":
        return tema + ":where(.barra) *"
    if AJENO.search(parte) or not (ES_BARRA.search(parte) or BOTON.match(parte) or parte in ("a", "svg", ".w")):
        return None
    if parte.startswith(".barra"):
        return tema + parte
    if parte == ".w":
        return tema + ".w:where(.barra)"
    return tema + ":where(.barra) " + parte


def _filtrar(css):
    salida = []
    for selector, cuerpo in _reglas(css):
        if selector.startswith("@media"):
            dentro = _filtrar(cuerpo)
            if dentro:
                salida.append(selector + "{\n" + dentro + "\n}")
        elif not selector.startswith("@"):
            partes = [p for p in map(_encerrar, _partes(selector)) if p]
            if partes:
                salida.append(",".join(partes) + "{" + cuerpo.strip() + "}")
    return "\n".join(salida)


def _hoja(raiz):
    css = ""
    for nombre in ("sitio.css", "portada.css"):
        with open(os.path.join(raiz, "css", nombre), encoding="utf-8") as f:
            texto = re.sub(r"/\*.*?\*/", "", f.read(), flags=re.S)
        if nombre == "portada.css":   # de esta solo faltan el menú «Entrar» y la etiqueta «Nuevo»
            texto = "\n".join(s + "{" + c + "}" for s, c in _reglas(texto) if "entrar-menu" in s or "mn__nuevo" in s)
        css += _filtrar(texto) + "\n"
    propio = """/* La barra de la portada en las páginas de la plantilla anterior. Lo genera barra_igual.py: no editar a mano. */
"""
    fija = """.barra{font:16px/1.55 Geist,system-ui,sans-serif;color:var(--t);text-align:left}
html body .barra.barra{position:fixed;top:0;left:0;right:0;z-index:50;margin-block:0}
"""
    return propio + css + fija


CERRAR_ENTRAR = """(function(){
var entrar=document.querySelector('.entrar-menu');
if(!entrar)return;
document.addEventListener('click',function(e){if(entrar.open&&!entrar.contains(e.target))entrar.open=false});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&entrar.open){entrar.open=false;entrar.querySelector('summary').focus()}});
})();
"""


def _extra(raiz):
    """Lo que le falta a sitio.css para la barra de la portada: el menú «Entrar» y la etiqueta «Nuevo»."""
    with open(os.path.join(raiz, "css", "portada.css"), encoding="utf-8") as f:
        texto = re.sub(r"/\*.*?\*/", "", f.read(), flags=re.S)
    reglas = "\n".join(s + "{" + c.strip() + "}" for s, c in _reglas(texto) if "entrar-menu" in s or "mn__nuevo" in s)
    return "/* Lo genera barra_igual.py: no editar a mano. */\n" + reglas + "\n"


def _guion():
    """El mismo guion del menú de las otras páginas, más la cápsula al bajar y el menú «Entrar»."""
    menu = sitio.JS[sitio.JS.index(">") + 1:sitio.JS.rindex("</script>")]
    return "/* Lo genera barra_igual.py: no editar a mano. */\n" + menu + """;
(function(){
var barra=document.querySelector('.barra');
function ver(){barra.classList.toggle('barra--flota',scrollY>24)}
addEventListener('scroll',ver,{passive:true});ver();
})();
""" + CERRAR_ENTRAR


def _escribir(ruta, texto):
    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.write(texto)
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()[:8]


def _enlazar(html, nombre, v_css, v_js):
    html = re.sub(rf'<link rel="stylesheet" href="/css/barra-{nombre}\.css[^>]*>\n|<script src="/js/barra-{nombre}\.js[^>]*></script>\n', "", html)
    return html.replace("</head>", f'<link rel="stylesheet" href="/css/barra-{nombre}.css?v={v_css}">\n'
                                   f'<script src="/js/barra-{nombre}.js?v={v_js}" defer></script>\n</head>', 1)


def aplicar(raiz):
    with open(os.path.join(raiz, "index.html"), encoding="utf-8") as f:
        portada = f.read()
    barra = re.search(r'<header class="w barra">.*?</header>', portada, re.S).group(0)
    barra = barra.replace('href="#servicios"', 'href="/#servicios"')   # fuera de la portada esa sección está en la portada
    barra = barra.replace('<header class="w barra">', '<header class="w barra" data-igual>', 1)
    clara = re.sub(r'<button class="tema".*?</button>', "", barra, flags=re.S)
    v_css = _escribir(os.path.join(raiz, "css", "barra-sola.css"), _hoja(raiz))
    v_js = _escribir(os.path.join(raiz, "js", "barra-sola.js"), _guion())
    x_css = _escribir(os.path.join(raiz, "css", "barra-extra.css"), _extra(raiz))
    x_js = _escribir(os.path.join(raiz, "js", "barra-extra.js"), "/* Lo genera barra_igual.py: no editar a mano. */\n" + CERRAR_ENTRAR)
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
                original = html = f.read()
            if VIEJA.search(html):                                     # plantilla anterior (v3.css): solo clara
                html = _enlazar(VIEJA.sub(lambda _: clara, html, count=1), "sola", v_css, v_js)
                html = re.sub(r"<html(?![^>]*data-tema)", '<html data-tema="claro"', html, count=1)
            else:
                m = re.search(r'<header class="w barra">.*?</header>', html, re.S)
                if m and "entrar-menu" not in m.group(0):              # páginas de sitio.py
                    html = _enlazar(html[:m.start()] + barra + html[m.end():], "extra", x_css, x_js)
                elif m and 'id="servicios"' not in html:               # páginas de cada sistema
                    html = html.replace(m.group(0), m.group(0).replace('href="#servicios"', 'href="/#servicios"'), 1)
            if html != original:
                _escribir(ruta, html)
                n += 1
    return n
