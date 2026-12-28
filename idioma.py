"""Enlaza Studio en inglés (dueño, 2026-12-18): una copia en inglés de cada página de presentación.

build.py llama a aplicar(RAIZ) al final (antes del medidor de visitas). Para cada página en español (la portada y
todas las carpetas con index.html, menos la app, Enlaza Cuentas y el chat de los negocios) genera su versión en inglés
cambiando cada texto por su traducción de traducciones/en*.json (clave: el texto en español tal cual sale en la página,
con los espacios normalizados). Lo que no tenga traducción se queda en español y build.py lo avisa.

Además, en todas las páginas (español e inglés):
  • hreflang y canonical correctos (es / en / x-default);
  • un botón fijo «EN» / «ES» para cambiar de idioma;
  • un aviso discreto, solo la primera vez, si el idioma del navegador no es el de la página. NO hay redirección
    automática: Google revisa las páginas con un navegador en inglés y una redirección sacaría el sitio en español de
    sus resultados.

Para agregar o cambiar textos: python idioma.py pendientes  → escribe traducciones/pendientes.json con lo que falta.
La app (/app/ y /cuentas/) sigue en español.
"""
import html as H
import json
import os
import re
import sys
import urllib.parse

RAIZ = os.path.dirname(os.path.abspath(__file__))
DOMINIO = "https://enlazastudio.com"
DIR_TR = os.path.join(RAIZ, "traducciones")
SALTAR = {"desarrolladores", "app", "cuentas", "inventario", "c", "crm", "en", ".git", "__pycache__", "img", "css", "js", "docs", "traducciones"}

# Páginas en español que ya tenían su versión en inglés en otra dirección (se conserva la dirección).
RUTAS_FIJAS = {
    "": "en", "contacto": "en/contact", "preguntas": "en/faq", "como-trabajamos": "en/how-we-work", "privacidad": "en/privacy",
    "integraciones": "en/services/api-integrations", "crm-whatsapp": "en/services/crm",
    "automatizacion-whatsapp": "en/services/erp-automation", "paginas-web-panama": "en/services/websites",
}
ATRIBUTOS = ("title", "alt", "aria-label", "placeholder")
META_TEXTOS = {"description", "og:title", "og:description", "twitter:title", "twitter:description"}
LETRAS = re.compile(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]")
BLOQUES = re.compile(r"<(script|style|svg)\b[\s\S]*?</\1>|<!--[\s\S]*?-->", re.I)
CLAVES_LD = {"name", "description", "text", "headline", "alternateName", "abstract", "slogan"}


def ruta_en(ruta_es):
    return RUTAS_FIJAS.get(ruta_es, ("en/" + ruta_es) if ruta_es else "en")


def url_es(ruta):
    return f"{DOMINIO}/{ruta}/" if ruta else f"{DOMINIO}/"


def url_en(ruta):
    return f"{DOMINIO}/{ruta_en(ruta)}/"


def paginas_es(raiz=RAIZ):
    """[(ruta, archivo)] de las páginas en español: ruta '' es la portada."""
    res = []
    for base, carpetas, archivos in os.walk(raiz):
        rel = os.path.relpath(base, raiz).replace("\\", "/")
        if rel != "." and rel.split("/")[0] in SALTAR:
            carpetas[:] = []
            continue
        if "index.html" in archivos:
            res.append(("" if rel == "." else rel, os.path.join(base, "index.html")))
    return sorted(res)


def cargar_traducciones():
    mapa = {}
    if os.path.isdir(DIR_TR):
        for f in sorted(os.listdir(DIR_TR)):
            if f.startswith("en") and f.endswith(".json"):
                with open(os.path.join(DIR_TR, f), encoding="utf-8") as fh:
                    mapa.update(json.load(fh))
    return mapa


JS_LIT = re.compile("'((?:[^'\\\\\\n]|\\\\.)*)'|\"((?:[^\"\\\\\\n]|\\\\.)*)\"")


def cargar_js():
    ruta = os.path.join(DIR_TR, "js_en.json")
    if os.path.isfile(ruta):
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    return {}


MAPA_JS = None


def traducir_js(src):
    """Cambia los textos entre comillas de un JavaScript que estén en traducciones/js_en.json."""
    global MAPA_JS
    if MAPA_JS is None:
        MAPA_JS = cargar_js()

    def _l(m):
        q = "'" if m.group(1) is not None else '"'
        crudo = m.group(1) if m.group(1) is not None else m.group(2)
        clave = crudo.replace("\\'", "'").replace('\\"', '"')
        nuevo = MAPA_JS.get(clave)
        if nuevo is None:
            return m.group(0)
        return q + nuevo.replace("\\", "\\\\").replace(q, "\\" + q).replace("\n", "\\n") + q
    return JS_LIT.sub(_l, src)


def _norm(t):
    return " ".join(H.unescape(t).split())


def _traducir_texto(p, tr):
    if "\x00" in p:   # junto a un icono (svg) también hay texto: se traducen los trozos entre marcadores
        return "".join(x if re.fullmatch(r"\x00\d+\x00", x) else _traducir_texto(x, tr) for x in re.split(r"(\x00\d+\x00)", p))
    m = re.match(r"^(\s*)(.*?)(\s*)$", p, re.S)
    nucleo = m.group(2)
    if not nucleo or "\x00" in nucleo or not LETRAS.search(nucleo):
        return p
    nuevo = tr(_norm(nucleo))
    return p if nuevo is None else m.group(1) + H.escape(nuevo, quote=False) + m.group(3)


def _traducir_etiqueta(tag, tr):
    nombre = re.match(r"<\s*([a-zA-Z0-9]+)", tag)
    if not nombre:
        return tag
    if nombre.group(1).lower() == "meta":
        clave = re.search(r'(?:name|property)="([^"]+)"', tag)
        if clave and clave.group(1) in META_TEXTOS:
            def _c(m):
                nuevo = tr(_norm(m.group(2)))
                return m.group(1) + (H.escape(nuevo, quote=True) if nuevo is not None else m.group(2)) + '"'
            return re.sub(r'(\scontent=")([^"]*)"', _c, tag)
        return tag

    def _a(m):
        v = m.group(3)
        if not LETRAS.search(v):
            return m.group(0)
        nuevo = tr(_norm(v))
        return m.group(1) + m.group(2) + '="' + (H.escape(nuevo, quote=True) if nuevo is not None else v) + '"'
    tag = re.sub(r'(\s)(%s)="([^"]*)"' % "|".join(ATRIBUTOS), _a, tag)

    def _w(m):  # mensaje que se escribe solo al abrir WhatsApp
        texto = urllib.parse.unquote(m.group(2))
        nuevo = tr(_norm(texto))
        return m.group(1) + (urllib.parse.quote(nuevo, safe="") if nuevo is not None else m.group(2))
    return re.sub(r"(https://wa\.me/\d+\?text=)([^\"&]*)", _w, tag)


def _traducir_ld(bloque, tr):
    m = re.match(r"(<script[^>]*>)([\s\S]*?)(</script>)", bloque, re.I)
    if not m:
        return bloque
    try:
        datos = json.loads(m.group(2))
    except ValueError:
        return bloque

    def andar(x, clave=None):
        if isinstance(x, dict):
            return {k: andar(v, k) for k, v in x.items()}
        if isinstance(x, list):
            return [andar(v, clave) for v in x]
        if isinstance(x, str) and clave in CLAVES_LD and LETRAS.search(x) and not x.startswith("http"):
            nuevo = tr(_norm(x))
            return x if nuevo is None else nuevo
        return x
    return m.group(1) + json.dumps(andar(datos), ensure_ascii=False) + m.group(3)


def recorrer(html, tr):
    """Devuelve la página con cada texto reemplazado por tr(texto) (si tr da None, se deja igual)."""
    guardados = []

    def aparte(m):
        b = m.group(0)
        if b[:7].lower() == "<script" and "application/ld+json" in b[:200]:
            b = _traducir_ld(b, tr)
        elif b[:7].lower() == "<script" and not re.match(r"<script[^>]*\ssrc=", b[:300], re.I):
            b = traducir_js(b)
        guardados.append(b)
        return f"\x00{len(guardados) - 1}\x00"
    cuerpo = BLOQUES.sub(aparte, html)
    salida = []
    for p in re.split(r"(<[^>]+>)", cuerpo):
        salida.append(_traducir_etiqueta(p, tr) if p.startswith("<") and p.endswith(">") else _traducir_texto(p, tr))
    return re.sub(r"\x00(\d+)\x00", lambda m: guardados[int(m.group(1))], "".join(salida))


def extraer(raiz=RAIZ):
    """Todos los textos distintos de las páginas en español, en orden de aparición."""
    vistos = {}

    def anotar(t):
        vistos.setdefault(t, len(vistos))
        return None
    for _, arch in paginas_es(raiz):
        with open(arch, encoding="utf-8") as f:
            recorrer(f.read(), anotar)
    return list(vistos)


# ----------------------------------------------------------------------------------------------------------------------
# enlaces, hreflang y selector de idioma
# ----------------------------------------------------------------------------------------------------------------------
def _absolutizar(html, ruta):
    """La copia en inglés vive en otra carpeta: las rutas relativas (img/x.webp, app/?…) se vuelven absolutas."""
    base = "/" + (ruta + "/" if ruta else "")
    ok = ("/", "#", "http:", "https:", "mailto:", "tel:", "data:", "javascript:", "sms:", "blob:", "?")

    def _a(m):
        v = m.group(3)
        if not v or v.startswith(ok):
            return m.group(0)
        return m.group(1) + m.group(2) + '="' + urllib.parse.urljoin(base, v) + '"'
    return re.sub(r'(\s)(href|src|data-src|poster|action)="([^"]*)"', _a, html)


def _enlaces_en(html, rutas):
    """En la página en inglés, los enlaces a páginas del sitio van a su versión en inglés."""
    def _h(m):
        destino = m.group(2)
        mm = re.match(r"^/([^\"#?]*)([?#].*)?$", destino)
        if not mm:
            return m.group(0)
        seg, resto = mm.group(1).strip("/"), mm.group(2) or ""
        if seg == "" or seg in rutas:
            return m.group(1) + "/" + ruta_en(seg) + "/" + resto + '"'
        return m.group(0)
    return re.sub(r'(<a\b[^>]*?\shref=")([^"]*)"', lambda m: _h(m), html)


def _hreflang(html, ruta, en_pagina):
    """canonical y los tres hreflang (es, en, x-default) de la página, español o inglés."""
    html = re.sub(r'\s*<link rel="(?:canonical|alternate)"[^>]*>', "", html)
    propia = url_en(ruta) if en_pagina else url_es(ruta)
    bloque = (f'\n  <link rel="canonical" href="{propia}">'
              f'\n  <link rel="alternate" hreflang="es" href="{url_es(ruta)}">'
              f'\n  <link rel="alternate" hreflang="en" href="{url_en(ruta)}">'
              f'\n  <link rel="alternate" hreflang="x-default" href="{url_es(ruta)}">')
    i = html.find("</head>")
    html = html[:i] + bloque + "\n" + html[i:] if i >= 0 else html
    html = re.sub(r'(<meta property="og:url" content=")[^"]*"', lambda m: m.group(1) + propia + '"', html)
    return html


SELECTOR_CSS = (
    ".idioma-fijo{position:fixed;left:14px;bottom:14px;z-index:60;display:inline-flex;align-items:center;gap:6px;padding:8px 13px;"
    "border-radius:999px;background:rgba(12,26,20,.88);color:#f1f0e7;font:600 13px/1 system-ui,sans-serif;text-decoration:none;"
    "border:1px solid rgba(255,255,255,.18);box-shadow:0 8px 24px -12px rgba(0,0,0,.6);backdrop-filter:blur(6px)}"
    ".idioma-fijo:hover{background:#0c1a14}html[data-tema=claro] .idioma-fijo{background:rgba(255,255,255,.92);color:#0c1a14;border-color:rgba(0,0,0,.14)}"
    ".idioma-aviso{position:fixed;left:14px;right:14px;bottom:62px;z-index:61;max-width:420px;padding:14px 16px;border-radius:14px;"
    "background:#0c1a14;color:#f1f0e7;font:500 14px/1.4 system-ui,sans-serif;box-shadow:0 18px 40px -16px rgba(0,0,0,.7);display:none}"
    ".idioma-aviso b{display:block;margin-bottom:8px;font-weight:600}.idioma-aviso a{display:inline-block;margin-right:12px;padding:8px 14px;"
    "border-radius:999px;background:#36c98a;color:#04140d;font-weight:700;text-decoration:none}.idioma-aviso button{background:none;border:0;"
    "color:#f1f0e7;opacity:.75;cursor:pointer;font:inherit;text-decoration:underline}"
    ".nv__idioma{display:block;padding:12px;text-align:center;font-weight:600;text-decoration:underline;text-underline-offset:3px;color:inherit}"
    "@media (max-width:900px){.idioma-fijo.idioma-fijo--menu{display:none}.idioma-aviso{bottom:92px}}"
)


def _selector(html, ruta, en_pagina):
    destino = url_es(ruta) if en_pagina else url_en(ruta)
    etiqueta = "🌐 EN" if en_pagina else "🌐 ES"   # el idioma que se está viendo; al tocarlo cambia al otro
    otro = "es" if en_pagina else "en"
    nombre = "Ver en español" if en_pagina else "View in English"
    aviso = ("Esta página también está en español." if en_pagina else "This page is also available in English.")
    boton = "Ver en español" if en_pagina else "View in English"
    cerrar = "No, gracias" if en_pagina else "No, thanks"
    esp = "true" if en_pagina else "false"
    # si la página tiene el menú de arriba, en celular el cambio de idioma queda ahí adentro
    nombre_largo = "Español" if en_pagina else "English"
    html, en_menu = re.subn(r'(<li class="nv__movil">.*?)(</li>)', lambda m: (
        f'{m.group(1)}<a class="nv__idioma" href="{destino}" hreflang="{otro}" lang="{otro}" data-idioma="{otro}">{nombre_largo}</a>{m.group(2)}'),
        html, count=1, flags=re.S)
    clase = "idioma-fijo idioma-fijo--menu" if en_menu else "idioma-fijo"
    bloque = (
        f'<style>{SELECTOR_CSS}</style>'
        f'<a class="{clase}" href="{destino}" hreflang="{otro}" lang="{otro}" data-idioma="{otro}" aria-label="{etiqueta[-2:]}: {nombre}" title="{nombre}">{etiqueta}</a>'
        f'<div class="idioma-aviso" id="idioma-aviso" role="status"><b>{aviso}</b>'
        f'<a href="{destino}" data-idioma="{otro}">{boton}</a><button type="button" id="idioma-no">{cerrar}</button></div>'
        "<script>(function(){try{var g=localStorage,p=g.getItem('enlaza-idioma');"
        "document.querySelectorAll('[data-idioma]').forEach(function(a){a.addEventListener('click',function(){g.setItem('enlaza-idioma',a.getAttribute('data-idioma'))})});"
        "if(location.search.indexOf('incrustada')>=0||self!==top)return;"
        f"var l=(navigator.languages&&navigator.languages[0]||navigator.language||'').slice(0,2).toLowerCase(),enPagina={esp};"
        "var distinto=enPagina?(l==='es'):(l&&l!=='es');"
        "if(p||!distinto)return;"
        "var v=document.getElementById('idioma-aviso');v.style.display='block';"
        "document.getElementById('idioma-no').addEventListener('click',function(){g.setItem('enlaza-idioma',enPagina?'en':'es');v.style.display='none'})"
        "}catch(e){}})()</script>")
    i = html.rfind("</body>")
    return html[:i] + bloque + "\n" + html[i:] if i >= 0 else html


def _escribir(ruta_archivo, contenido):
    os.makedirs(os.path.dirname(ruta_archivo), exist_ok=True)
    with open(ruta_archivo, "w", encoding="utf-8", newline="\n") as f:
        f.write(contenido)


def aplicar(raiz=RAIZ):
    """Genera las páginas en inglés y pone hreflang y selector en las dos. Devuelve (páginas, textos sin traducir)."""
    mapa = cargar_traducciones()
    faltan = {}
    paginas = paginas_es(raiz)
    rutas = {r for r, _ in paginas}

    def tr(t):
        n = mapa.get(t)
        if n is None:
            faltan[t] = faltan.get(t, 0) + 1
        return n
    hechas = 0
    for ruta, arch in paginas:
        with open(arch, encoding="utf-8") as f:
            es = f.read()
        if 'data-idioma="en"' in es:      # ya procesada en esta corrida
            continue
        en = recorrer(es, tr)
        en = _enlaces_en(_absolutizar(en, ruta), rutas)
        en = re.sub(r'<html lang="es[^"]*"', '<html lang="en"', en, count=1)
        en = re.sub(r'(<script src="/js/portada-sistemas)(\.js)', r'\1.en\2', en)
        en = re.sub(r'(<meta property="og:locale" content=")[^"]*"', r'\1en_US"', en)
        en = _selector(_hreflang(en, ruta, True), ruta, True)
        _escribir(os.path.join(raiz, ruta_en(ruta), "index.html"), en)
        _escribir(arch, _selector(_hreflang(es, ruta, False), ruta, False))
        hechas += 1
    js = os.path.join(raiz, "js", "portada-sistemas.js")
    if os.path.isfile(js):
        with open(js, encoding="utf-8") as f:
            _escribir(os.path.join(raiz, "js", "portada-sistemas.en.js"), traducir_js(f.read()))
    _sitemap(raiz, rutas)
    return hechas, faltan


def _sitemap(raiz, rutas):
    ruta = os.path.join(raiz, "sitemap.xml")
    if not os.path.isfile(ruta):
        return
    xml = open(ruta, encoding="utf-8").read()
    nuevas = []
    for r in sorted(rutas):
        u = url_en(r)
        if f"<loc>{u}</loc>" not in xml:
            nuevas.append(f"  <url><loc>{u}</loc><priority>0.7</priority></url>\n")
    if nuevas and "</urlset>" in xml:
        xml = xml.replace("</urlset>", "".join(nuevas) + "</urlset>")
        _escribir(ruta, xml)


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "pendientes":
        todo = extraer()
        hay = cargar_traducciones()
        falta = [t for t in todo if t not in hay]
        os.makedirs(DIR_TR, exist_ok=True)
        with open(os.path.join(DIR_TR, "pendientes.json"), "w", encoding="utf-8") as f:
            json.dump({t: "" for t in falta}, f, ensure_ascii=False, indent=0)
        print(len(todo), "textos,", len(falta), "sin traducir")
