"""Menú con submenús, pie y páginas internas con el diseño de la portada (dic 2026).

Como respond.io: el menú de arriba lleva a páginas propias (producto, canales, tipos de negocio, precios), cada
una pensada para una búsqueda de Google. Todo sale del HTML final de la portada: sus estilos se copian a
css/sitio.css y de ahí toman el mismo aspecto (modo claro y oscuro incluidos).

Uso (desde build.py):
    portada = sitio.portada(portada)                 # menú nuevo, pie nuevo y mensaje multicanal
    rutas = sitio.generar(RAIZ, CONFIG, wa_link, portada)
Los textos están en sitio_textos.py.
"""
import hashlib
import html as H
import json
import os
import re

from iconos import I
import pagina_cobros
import sitio_textos as T

DOMINIO = "https://enlazastudio.com/"
FLECHA = I["flecha"]
CHEV = '<svg class="mn__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'


def _iconos_canales():
    """Los íconos de colores de los canales, tal cual salen en la portada (portada_oscura.py)."""
    fuente = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "portada_oscura.py"), encoding="utf-8").read()
    ico = re.findall(r'<span class="canal__ico" style="--g:[^"]*">.*?</svg></span>', fuente, re.S)
    assert len(ico) >= 6, len(ico)
    return dict(zip(["wa", "ig", "fb", "tg", "correo", "web"], ico[:6]))


CANAL_ICO = _iconos_canales()


def _ico(clave):
    """Ícono de una página: de color si es un canal; si no, el trazo de iconos.py en un cuadro suave."""
    if clave in CANAL_ICO:
        return CANAL_ICO[clave].replace('class="canal__ico"', 'class="canal__ico ico-c"', 1)
    return f'<span class="ico-l" aria-hidden="true">{I[clave]}</span>'


def _todas():
    """clave -> (grupo, datos). Las claves no se repiten entre grupos."""
    t = {}
    for grupo, d in (("producto", T.PRODUCTO), ("canales", T.CANALES), ("negocios", T.NEGOCIOS)):
        for k, v in d.items():
            assert k not in t, k
            t[k] = (grupo, v)
    return t


TODAS = _todas()


def _estado(p):
    e = p.get("estado")
    if e == "pronto":
        return '<span class="mn__pronto">Pronto</span>'
    if e == "acomp":
        return '<span class="mn__pronto mn__pronto--a">Acompañado</span>'
    return ""


# ---------------------------------------------------------------------------------------------------------------
# Menú y pie
# ---------------------------------------------------------------------------------------------------------------
def _item(t, d, href, ico, extra=""):
    return f'<a class="mn__i" href="{href}">{_ico(ico)}<span><b>{t}{extra}</b><small>{d}</small></span></a>'


def cabecera(wa, tema=""):
    """La barra de arriba. tema: el botón de modo claro/oscuro de la portada (se copia tal cual)."""
    prod = "".join(_item(p["menu"], p["desc"], "/" + p["ruta"], p["ico"]) for p in T.PRODUCTO.values())
    can = "".join(_item(p["menu"], p["desc"], "/" + p["ruta"], p["ico"], _estado(p)) for p in T.CANALES.values())
    neg = "".join(_item(p["menu"], p["desc"], "/" + p["ruta"], p["ico"]) for p in T.NEGOCIOS.values())
    rec = "".join(_item(t, d, h, i) for t, d, h, i in T.RECURSOS)
    pre = "".join(_item(t, d, h, i) for t, d, h, i in T.MENU_PRECIOS)
    def grupo(n, nombre, cuerpo, ancho="", pie=""):
        return (f'<div class="mn__g"><button class="mn__b" type="button" aria-expanded="false" aria-controls="mn-{n}">{nombre}{CHEV}</button>'
                f'<div class="mn__p{ancho}" id="mn-{n}"><div class="mn__cols">{cuerpo}</div>{pie}</div></div>')
    pie_neg = f'<p class="mn__nota">¿Tu negocio no está aquí? <a href="{wa}" target="_blank" rel="noopener">Escríbenos</a> y te contamos cómo te sirve.</p>'
    return f'''<header class="w barra">
  <div class="barra__in">
    <a class="marca" href="/">__LOGO__<span>Enlaza Studio</span></a>
    <nav class="mn" id="mn" aria-label="Principal">
      {grupo(1, "Producto", prod)}
      {grupo(2, "Canales", can)}
      {grupo(3, "Negocios", neg, " mn__p--2", pie_neg)}
      {grupo(4, "Recursos", rec)}
      {grupo(5, "Precios", pre)}
      <div class="mn__movil"><a class="btn btn--o" href="{wa}" target="_blank" rel="noopener">Hablar con nosotros</a><a class="btn btn--o" href="/app/">Entrar</a></div>
    </nav>
    <div class="barra__der">{tema}<a class="barra__entrar" href="/app/">Entrar</a><a class="btn btn--o" href="{wa}" target="_blank" rel="noopener">Hablar con nosotros</a><a class="btn btn--v" href="/app/#registro">Probar gratis</a><button class="mn-boton" type="button" aria-label="Abrir el menú" aria-expanded="false" aria-controls="mn"><span></span><span></span></button></div>
  </div>
</header>'''


def pie(sello=""):
    def col(t, items):
        return f'<div><h4>{t}</h4><ul>' + "".join(f'<li><a href="{h}">{x}</a></li>' for x, h in items) + '</ul></div>'
    prod = [(p["menu"], "/" + p["ruta"]) for p in T.PRODUCTO.values()] + [("Precios", "/precios/")]
    can = [(p["menu"], "/" + p["ruta"]) for p in T.CANALES.values()]
    neg = [(p["menu"], "/" + p["ruta"]) for p in T.NEGOCIOS.values()]
    rec = [(t, h) for t, _, h, _ in T.RECURSOS] + [("Páginas web", "/paginas-web-panama/"), ("Privacidad", "/privacidad/"), ("Condiciones", "/terminos/")]
    return f'''<footer class="pie">
  <div class="w">
    <div class="pie__grid pie__grid--5">
      <div class="pie__marca"><a class="marca" href="/">__LOGO__<span>Enlaza Studio</span></a><p>Todos tus chats, tu bot, tus cotizaciones y tus cobros en un solo lugar. Hecho para negocios en Panamá.</p>{sello}</div>
      {col("Producto", prod)}
      {col("Canales", can)}
      {col("Negocios", neg)}
      {col("Recursos", rec)}
    </div>
    <div class="pie__abajo"><span>Conexión oficial con WhatsApp Business de Meta</span><span>© 2026 Enlaza Studio · Hecho en Panamá</span></div>
  </div>
</footer>'''


CSS = '''
/* ---- menú con submenús (sitio.py) ---- */
.barra .mn{display:flex;align-items:center;gap:2px;margin-left:12px}
.mn__g{position:relative}
.mn__b,.barra .mn__a{display:inline-flex;align-items:center;gap:4px;padding:8px 11px;border-radius:10px;font:inherit;font-size:14.5px;color:var(--t2);background:none;border:0;cursor:pointer}
.mn__b:hover,.barra .mn__a:hover,.mn__g.abierto .mn__b{color:var(--t);background:rgba(255,255,255,.05)}
.mn__chev{width:15px;height:15px;transition:transform .2s}
.mn__g.abierto .mn__chev{transform:rotate(180deg)}
.mn__p{position:absolute;top:calc(100% + 12px);left:-12px;z-index:40;width:min(400px,90vw);padding:10px;border-radius:18px;background:var(--sup);border:1px solid var(--linea2);box-shadow:0 30px 60px -24px rgba(0,0,0,.6);opacity:0;visibility:hidden;transform:translateY(-6px);transition:opacity .18s,transform .18s,visibility 0s .18s}
.mn__p::before{content:"";position:absolute;inset:-14px 0 auto;height:14px}
.mn__p--2{width:min(620px,92vw)}
.mn__p--2 .mn__cols{grid-template-columns:repeat(2,minmax(0,1fr))}
.mn__g.abierto .mn__p{opacity:1;visibility:visible;transform:none;transition:opacity .18s,transform .18s}
.mn__cols{display:grid;gap:2px}
.barra .mn__i{display:flex;align-items:center;gap:12px;padding:9px 10px;border-radius:12px;color:var(--t);font-size:14.5px}
.barra .mn__i:hover{background:var(--sup2)}
.mn__i b{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14.5px}
.mn__i small{display:block;font-size:13px;color:var(--t2);line-height:1.35;margin-top:1px}
.ico-c{width:36px!important;height:36px!important;border-radius:10px!important;flex:none}
.ico-c svg{width:19px!important;height:19px!important}
.ico-l{width:36px;height:36px;border-radius:10px;flex:none;display:grid;place-items:center;color:var(--v);background:rgba(34,211,119,.1);border:1px solid rgba(34,211,119,.22)}
.ico-l svg{width:18px;height:18px}
html[data-tema="claro"] .ico-l{color:var(--vd);background:#e4f6ec;border-color:#c8ead7}
.mn__pronto{font-size:11px;font-weight:600;padding:2px 7px;border-radius:999px;color:var(--t2);background:var(--sup2);border:1px solid var(--linea)}
.mn__pronto--a{color:var(--v)}
html[data-tema="claro"] .mn__pronto--a{color:var(--vd)}
.mn__nota{margin:8px 4px 2px;padding:10px 10px 4px;border-top:1px solid var(--linea);font-size:13.5px;color:var(--t2)}
.mn__nota a{color:var(--t);text-decoration:underline;text-underline-offset:3px}
.mn__movil{display:none}
.mn-boton{display:none;flex:none;width:40px;height:40px;border-radius:10px;border:1px solid var(--linea2);background:none;cursor:pointer;position:relative}
.mn-boton span{position:absolute;left:11px;right:11px;height:2px;border-radius:2px;background:var(--t);transition:transform .2s,top .2s}
.mn-boton span:first-child{top:15px}.mn-boton span:last-child{top:23px}
.barra--menu .mn-boton span:first-child{top:19px;transform:rotate(45deg)}
.barra--menu .mn-boton span:last-child{top:19px;transform:rotate(-45deg)}
html[data-tema="claro"] .mn__b:hover,html[data-tema="claro"] .barra .mn__a:hover,html[data-tema="claro"] .mn__g.abierto .mn__b{background:rgba(12,26,20,.05)}
html[data-tema="claro"] .mn__p{box-shadow:0 30px 60px -28px rgba(12,26,20,.35)}
@media (max-width:1100px){
  .barra .mn{display:none}
  .mn-boton{display:block}
  .barra--menu .mn{display:flex;flex-direction:column;align-items:stretch;gap:2px;position:fixed;left:12px;right:12px;top:80px;bottom:12px;margin:0;padding:12px;overflow:auto;border-radius:18px;background:var(--sup);border:1px solid var(--linea2);box-shadow:0 30px 60px -20px rgba(0,0,0,.6);z-index:50}
  .barra--menu .mn__b,.barra--menu .mn__a{width:100%;justify-content:space-between;padding:13px 12px;font-size:16px;color:var(--t)}
  .barra--menu .mn__p{position:static;width:auto;opacity:1;visibility:visible;transform:none;display:none;box-shadow:none;border:0;padding:0 0 8px;background:none}
  .barra--menu .mn__p::before{display:none}
  .barra--menu .mn__g.abierto .mn__p{display:block}
  .barra--menu .mn__p--2 .mn__cols{grid-template-columns:minmax(0,1fr)}
  .barra--menu .mn__movil{display:grid;gap:8px;margin-top:auto;padding-top:12px}
  .barra--menu .mn__movil .btn{display:flex!important;justify-content:center}
  html.menu-abierto{overflow:hidden}
  html.menu-abierto #enlaza-chat{display:none}
}
.barra .marca span{white-space:nowrap}
@media (max-width:860px){.barra__der .btn--o,.barra__entrar{display:none!important}}
@media (max-width:420px){.barra__der .btn--v{padding:0 12px}.barra .marca span{font-size:15px}}
.pie__grid--5{grid-template-columns:1.4fr repeat(4,minmax(0,1fr))!important}
@media (max-width:980px){.pie__grid--5{grid-template-columns:repeat(2,minmax(0,1fr))!important}.pie__grid--5 .pie__marca{grid-column:1/-1}}

/* ---- páginas internas ---- */
.pg-hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:56px;align-items:center;padding:72px 0 40px}
.pg-hero .titular{text-align:left;font-size:clamp(36px,4.6vw,58px);margin:18px 0 0;max-width:none}
.pg-hero .hero__sub{text-align:left;margin:22px 0 0;max-width:36em}
.pg-hero .hero__btns{justify-content:flex-start}
.pg-hero .hero__nota{justify-content:flex-start}
.pg-miga{display:flex;flex-wrap:wrap;gap:6px;font-size:13.5px;color:var(--t3)}
.pg-miga a{color:var(--t2)}.pg-miga a:hover{color:var(--t)}
.pg-etq{display:inline-flex;align-items:center;gap:10px;margin-top:22px;font-size:14px;font-weight:600;color:var(--t2)}
.pg-etq .ico-c,.pg-etq .ico-l{width:40px!important;height:40px!important}
.pg-aviso{display:inline-flex;align-items:center;gap:8px;margin-top:18px;padding:7px 14px;border-radius:999px;font-size:14px;font-weight:600;color:var(--t);background:var(--sup2);border:1px dashed var(--linea2)}
.pg-chat{position:relative;padding:22px;border-radius:26px;background:radial-gradient(ellipse 80% 70% at 20% 10%,rgba(120,255,190,.45),transparent 70%),linear-gradient(150deg,#1a8f59,#0b4a35 55%,#0b2d3a);box-shadow:0 0 0 1px var(--linea),0 40px 100px -40px rgba(34,211,119,.45)}
.pg-chat__in{display:flex;flex-direction:column;gap:9px;padding:18px;border-radius:18px;background:#efeae2;min-height:280px;justify-content:flex-end}
.pg-chat__cab{display:flex;align-items:center;gap:10px;margin:-18px -18px 6px;padding:12px 16px;border-radius:18px 18px 0 0;background:#fff;color:#0c1a14;font-size:14px;font-weight:600}
.pg-chat__cab .canal__ico,.pg-chat__cab .ico-l{width:30px!important;height:30px!important;border-radius:9px!important}
.pg-chat__cab .canal__ico svg,.pg-chat__cab .ico-l svg{width:16px!important;height:16px!important}
.pg-chat__cab small{display:block;font-weight:400;color:#46534d;font-size:12px}
.pg-m{max-width:84%;padding:8px 12px;border-radius:12px;font-size:14.5px;line-height:1.4;color:#0c1a14;box-shadow:0 1px 1px rgba(0,0,0,.08)}
.pg-m--in{align-self:flex-start;background:#fff;border-top-left-radius:4px}
.pg-m--out{align-self:flex-end;background:#d9fdd3;border-top-right-radius:4px}
.pg-m--nota{align-self:center;font-size:12.5px;padding:5px 11px;border-radius:999px;background:rgba(12,26,20,.08);color:#46534d;box-shadow:none;text-align:center}
.pg-tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:40px}
.pg-tj{padding:26px;border-radius:20px;background:var(--sup);border:1px solid var(--linea)}
.pg-tj h3{font-size:19px;margin:0}
.pg-tj p{margin-top:10px;color:var(--t2);font-size:15.5px}
.pg-tj__n{display:inline-grid;place-items:center;width:30px;height:30px;margin-bottom:14px;border-radius:9px;font-size:14px;font-weight:700;color:var(--v);background:rgba(34,211,119,.1)}
html[data-tema="claro"] .pg-tj__n{color:var(--vd);background:#e4f6ec}
.pg-inc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:40px}
.pg-inc__i{display:flex;gap:12px;padding:20px;border-radius:18px;border:1px solid var(--linea)}
.pg-inc__i>span{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:8px;color:var(--v);background:rgba(34,211,119,.1)}
.pg-inc__i>span svg{width:16px;height:16px}
html[data-tema="claro"] .pg-inc__i>span{color:var(--vd);background:#e4f6ec}
.pg-inc__i b{display:block;font-size:16px}
.pg-inc__i p{margin-top:4px;color:var(--t2);font-size:15px}
.pg-pasos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:40px;counter-reset:p}
.pg-rel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:32px}
.pg-rel a{display:flex;align-items:center;gap:12px;padding:16px;border-radius:16px;background:var(--sup);border:1px solid var(--linea);transition:border-color .2s,transform .2s}
.pg-rel a:hover{border-color:var(--linea2);transform:translateY(-2px)}
.pg-rel b{display:block;font-size:15px}.pg-rel small{display:block;font-size:13px;color:var(--t2)}
.pg-canales{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}
.pg-canales a{display:inline-flex;align-items:center;gap:8px;padding:6px 12px 6px 6px;border-radius:999px;font-size:14px;border:1px solid var(--linea);background:var(--sup)}
.pg-canales .canal__ico{width:26px!important;height:26px!important;border-radius:8px!important}
.pg-canales .canal__ico svg{width:14px!important;height:14px!important}
.pg-canales small{color:var(--t3);font-size:12px}
@media (max-width:980px){.pg-hero{grid-template-columns:minmax(0,1fr);gap:36px;padding-top:44px}.pg-tres,.pg-inc,.pg-pasos{grid-template-columns:minmax(0,1fr)}.pg-rel{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:560px){.pg-rel{grid-template-columns:minmax(0,1fr)}.pg-chat{padding:14px}}
'''

JS = '''<script>(function(){
var barra=document.querySelector('.barra'),r=document.documentElement,gs=[].slice.call(document.querySelectorAll('.mn__g')),boton=document.querySelector('.mn-boton'),movil=matchMedia('(max-width:1100px)'),t=null;
function cerrar(g){g.classList.remove('abierto');g.querySelector('.mn__b').setAttribute('aria-expanded','false')}
function abrir(g){gs.forEach(function(x){if(x!==g)cerrar(x)});g.classList.add('abierto');g.querySelector('.mn__b').setAttribute('aria-expanded','true')}
gs.forEach(function(g){
  // en computadora el mouse ya lo abrió: el clic no lo cierra (solo en el menú del celular abre y cierra)
  g.querySelector('.mn__b').addEventListener('click',function(){if(!movil.matches){abrir(g);return}g.classList.contains('abierto')?cerrar(g):abrir(g)});
  g.addEventListener('mouseenter',function(){if(movil.matches)return;clearTimeout(t);abrir(g)});
  g.addEventListener('mouseleave',function(){if(movil.matches)return;t=setTimeout(function(){cerrar(g)},160)});
});
document.addEventListener('click',function(e){if(!e.target.closest('.mn__g'))gs.forEach(cerrar)});
addEventListener('keydown',function(e){if(e.key==='Escape'){gs.forEach(cerrar);menu(false)}});
function menu(si){barra.classList.toggle('barra--menu',si);r.classList.toggle('menu-abierto',si);boton&&boton.setAttribute('aria-expanded',String(si));if(!si)gs.forEach(cerrar)}
boton&&boton.addEventListener('click',function(){menu(!barra.classList.contains('barra--menu'))});
movil.addEventListener&&movil.addEventListener('change',function(){menu(false)});
})()</script>'''


# ---------------------------------------------------------------------------------------------------------------
# Portada: menú, pie y mensaje nuevos
# ---------------------------------------------------------------------------------------------------------------
def _cambiar(html, viejo, nuevo, veces=1):
    assert html.count(viejo) >= 1, viejo[:80]
    return html.replace(viejo, nuevo, veces)


def _bloque(html, inicio, fin):
    a = html.index(inicio)
    b = html.index(fin, a) + len(fin)
    return a, b


def _piezas(portada):
    """Lo que se reusa de la portada: el logo, el botón del tema, el sello de Panamá y el enlace de WhatsApp."""
    logo = re.search(r'<a class="marca" href="/">(<svg.*?</svg>)<span>', portada, re.S).group(1)
    tema = re.search(r'<button class="tema".*?</button>', portada, re.S).group(0)
    sello = re.search(r'<p class="sello" style="margin:14px 0 0">.*?</p>', portada, re.S).group(0)
    wa = re.search(r'<a class="btn btn--o" href="(https://wa\.me/[^"]+)"', portada).group(1)
    return logo, tema, sello, wa


def portada(html):
    logo, tema, sello, wa = _piezas(html)
    a, b = _bloque(html, '<header class="w barra">', '</header>')
    html = html[:a] + cabecera(wa, tema).replace("__LOGO__", logo) + html[b:]
    a, b = _bloque(html, '<footer class="pie">', '</footer>')
    html = html[:a] + pie(sello).replace("__LOGO__", logo) + html[b:]
    # mensaje: de «tus clientes están en WhatsApp» a todos los canales
    titulo = "CRM para WhatsApp, chat web y redes sociales en Panamá | Enlaza Studio"
    desc = ("Todos los chats de tu negocio en una sola bandeja: WhatsApp, el chat de tu página y tu correo, y pronto Instagram, "
            "Messenger y Telegram. Con bot con IA, cotizaciones y cobros. Prueba 1 día gratis.")
    html = re.sub(r"<title>.*?</title>", f"<title>{titulo}</title>", html, count=1)
    html = re.sub(r'(<meta name="description" content=")[^"]*', r"\g<1>" + desc, html, count=1)
    html = re.sub(r'(<meta property="og:title" content=")[^"]*', r"\g<1>" + titulo, html, count=1)
    html = re.sub(r'(<meta property="og:description" content=")[^"]*', r"\g<1>" + desc, html, count=1)
    html = re.sub(r'<h1 class="h1-seo">.*?</h1>', '<h1 class="h1-seo">Plataforma para atender a tus clientes por WhatsApp, chat web y redes sociales en Panamá</h1>', html, count=1)
    html = re.sub(r'<p class="titular">.*?</p>',
                  '<p class="titular">Tus clientes te escriben por todos lados.<br class="br-d"> <em>Contéstales a todos desde un solo lugar.</em></p>', html, count=1)
    html = re.sub(r'<p class="hero__sub">.*?</p>',
                  '<p class="hero__sub">WhatsApp, el chat de tu página y tu correo en una sola bandeja, y pronto Instagram, Messenger y Telegram. '
                  'Con un bot que contesta a toda hora, cotizaciones y cobros. Para empresas y emprendedores en Panamá.</p>', html, count=1)
    html = _cambiar(html, "</style>", CSS + "</style>")
    html = _cambiar(html, "</body>", JS + "\n</body>")
    return html


# ---------------------------------------------------------------------------------------------------------------
# Páginas
# ---------------------------------------------------------------------------------------------------------------
def _head(titulo, meta, ruta, css_v, ld):
    url = DOMINIO + ruta
    return f'''<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{H.escape(titulo)}</title>
  <meta name="description" content="{H.escape(meta)}">
  <link rel="canonical" href="{url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Enlaza Studio">
  <meta property="og:url" content="{url}">
  <meta property="og:title" content="{H.escape(titulo)}">
  <meta property="og:description" content="{H.escape(meta)}">
  <meta property="og:locale" content="es_PA">
  <meta property="og:image" content="{DOMINIO}img/compartir-2.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="/img/favicon-48.png" sizes="48x48" type="image/png">
  <link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
  <meta name="theme-color" content="#050807">
  <script>document.documentElement.dataset.tema=localStorage.getItem('enlaza-tema')||'claro'</script>
  <link rel="stylesheet" href="/css/sitio.css?v={css_v}">
  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body class="pg">
'''


def _btns(wa, estado=None):
    if estado == "pronto":
        return (f'<div class="hero__btns"><a class="btn btn--v" href="{wa}" target="_blank" rel="noopener">Avísenme cuando esté listo {FLECHA}</a>'
                f'<a class="btn btn--o" href="/canales/chat-web/">Ver el chat de tu página</a></div>')
    return (f'<div class="hero__btns"><a class="btn btn--v btn--real" href="/app/#registro" data-real><span>Probar 1 día gratis</span> {FLECHA}</a>'
            f'<a class="btn btn--o" href="{wa}" target="_blank" rel="noopener">{I["wa"]} Hablar con nosotros</a></div>')


def _chat(p, clave):
    nombres = {"in": "pg-m pg-m--in", "out": "pg-m pg-m--out", "nota": "pg-m pg-m--nota"}
    burbujas = "".join(f'<div class="{nombres[q]}">{H.escape(t)}</div>' for q, t in p["chat"])
    grupo, _ = TODAS[clave]
    if grupo == "canales":
        cab_t, cab_s = p["menu"], ("En línea" if p["estado"] != "pronto" else "Próximamente")
    else:
        cab_t, cab_s = "Tu negocio", "WhatsApp · chat web · correo"
    return (f'<div class="pg-chat" aria-hidden="true"><div class="pg-chat__in"><div class="pg-chat__cab">{_ico(p["ico"])}'
            f'<span>{cab_t}<small>{cab_s}</small></span></div>{burbujas}</div></div>')


def _rel(claves):
    out = []
    for k in claves:
        _, q = TODAS[k]
        out.append(f'<a href="/{q["ruta"]}">{_ico(q["ico"])}<span><b>{q["menu"]}</b><small>{q["desc"]}</small></span></a>')
    return "".join(out)


def _canales_lista():
    out = []
    for q in T.CANALES.values():
        nota = {"pronto": " <small>pronto</small>", "acomp": " <small>Acompañado</small>"}.get(q["estado"], "")
        out.append(f'<a href="/{q["ruta"]}">{CANAL_ICO[q["ico"]]}{q["menu"]}{nota}</a>')
    return '<div class="pg-canales">' + "".join(out) + '</div>'


def _faq(faq):
    return '<div class="faq">' + "".join(
        f'<details{" open" if i == 0 else ""}><summary>{H.escape(q)}</summary><p>{H.escape(a)}</p></details>' for i, (q, a) in enumerate(faq)) + '</div>'


PASOS = [("Creas tu cuenta", "Con tu correo, en un minuto y sin tarjeta."),
         ("Conectas tus canales", "WhatsApp, el chat de tu página o tu correo. Las 24 horas de prueba empiezan aquí."),
         ("Le enseñas a tu bot", "Pegas tus productos y precios, sucursales y delivery, y lo pruebas antes de soltarlo.")]


def _pagina(clave, cfg, wa_link, css_v):
    grupo, p = TODAS[clave]
    nombre_grupo = {"producto": "Producto", "canales": "Canales", "negocios": "Negocios"}[grupo]
    wa = wa_link(f"Hola Enlaza Studio, vi la página de {p['menu']} y quiero saber más.")
    url = DOMINIO + p["ruta"]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Enlaza Studio", "item": DOMINIO},
            {"@type": "ListItem", "position": 2, "name": p["menu"], "item": url}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p["faq"]]},
        {"@type": "SoftwareApplication", "name": "Enlaza Studio", "applicationCategory": "BusinessApplication", "operatingSystem": "Web",
         "url": DOMINIO, "offers": {"@type": "Offer", "price": "25", "priceCurrency": "USD"}},
    ]}
    estado = p.get("estado")
    aviso = ""
    if estado == "pronto":
        aviso = '<p class="pg-aviso">Próximamente · hoy funcionan WhatsApp, el chat de tu página y el correo</p>'
    elif estado == "acomp":
        aviso = '<p class="pg-aviso">Disponible en el plan Acompañado</p>'
    if clave == "cobros":
        cuerpo = pagina_cobros.render(
            p, wa, _btns(wa, estado), _ico, _canales_lista(),
            _faq(p["faq"]), _rel(p["rel"]), PASOS, I
        )
        return _head(p["titulo"], p["meta"], p["ruta"], css_v, ld), cuerpo
    nota = ('<p class="hero__nota"><span><i>✓</i>Sin tarjeta para probar</span><span><i>✓</i>Desde $10 al mes</span>'
            '<span><i>✓</i>Hecho en Panamá</span></p>') if estado != "pronto" else ""
    dolor = "".join(f'<div class="pg-tj"><h3>{H.escape(t)}</h3><p>{H.escape(x)}</p></div>' for t, x in p["dolor"])
    incluye = "".join(f'<div class="pg-inc__i"><span>{CHECK}</span><div><b>{H.escape(t)}</b><p>{H.escape(x)}</p></div></div>' for t, x in p["incluye"])
    pasos = "".join(f'<div class="pg-tj"><span class="pg-tj__n">{i}</span><h3>{t}</h3><p>{x}</p></div>' for i, (t, x) in enumerate(PASOS, 1))
    cuerpo = f'''<main>
  <section class="w pg-hero">
    <div>
      <nav class="pg-miga" aria-label="Ruta"><a href="/">Inicio</a><span>/</span><span>{nombre_grupo}</span><span>/</span><span>{p["menu"]}</span></nav>
      <p class="pg-etq">{_ico(p["ico"])}{H.escape(p["etq"])}</p>
      <h1 class="titular">{H.escape(p["h1"])}</h1>
      <p class="hero__sub">{H.escape(p["sub"])}</p>
      {aviso}
      {_btns(wa, estado)}
      {nota}
    </div>
    {_chat(p, clave)}
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>{H.escape(p["dolor_h2"])}</h2></div>
    <div class="pg-tres">{dolor}</div>
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>{H.escape(p["incluye_h2"])}</h2><p>En la misma bandeja, con los canales que ya usan tus clientes.</p>{_canales_lista()}</div>
    <div class="pg-inc">{incluye}</div>
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>Empiezas hoy mismo</h2><p>Sin instalar nada ni saber de tecnología. Si te trabas, te ayudamos por WhatsApp.</p></div>
    <div class="pg-pasos">{pasos}</div>
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>Preguntas frecuentes</h2></div>
    {_faq(p["faq"])}
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>También te puede servir</h2></div>
    <div class="pg-rel">{_rel(p["rel"])}</div>
  </section>
</main>

<section class="w fin">
  <h2>Pruébalo un día. Si no te sirve, no pagas.</h2>
  <p>O escríbenos al +507 6552-3134 y con gusto te lo mostramos.</p>
  {_btns(wa)}
</section>
'''
    return _head(p["titulo"], p["meta"], p["ruta"], css_v, ld), cuerpo


def _css_pestanas_precios():
    """Las reglas de css/portada.css que dibujan las pestañas y los planes de los dos sistemas, para /precios/
    (portada.css entera cambiaría el resto de la página)."""
    css = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "css", "portada.css"), encoding="utf-8").read()
    clave = re.compile(r"hero-tabs|precios-tabs|precios-panel|#precios-|plan--cuentas|plan--combo|plan__nivel|btn--yappy|btn--combo|solo-pc|planes:has")
    fuera, i = [], 0
    while i < len(css):
        a = css.find("{", i)
        if a < 0:
            break
        sel = css[i:a].strip()
        if sel.startswith("@media"):
            # el bloque de la media query: sus reglas internas
            prof, j = 1, a + 1
            while prof:
                prof += {"{": 1, "}": -1}.get(css[j], 0)
                j += 1
            dentro = re.findall(r"([^{}]+)\{([^{}]*)\}", css[a + 1:j - 1])
            reglas = "".join(f"{x.strip()}{{{y.strip()}}}" for x, y in dentro if clave.search(x))
            if reglas:
                fuera.append(f"{sel}{{{reglas}}}")
            i = j
        else:
            f = css.index("}", a)
            if clave.search(sel):
                fuera.append(f"{re.sub(r'/[*].*?[*]/', '', sel, flags=re.S).strip()}{{{css[a + 1:f].strip()}}}")
            i = f + 1
    return "<style>" + "".join(fuera) + "</style>"


def _precios(portada_html, wa_link, css_v):
    P = T.PRECIOS
    a, b = _bloque(portada_html, '<section class="w sec" id="precios">', '</section>')
    planes = portada_html[a:b]
    wa = wa_link("Hola Enlaza Studio, tengo una pregunta sobre los planes.")
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in P["faq"]]},
        {"@type": "Product", "name": "Enlaza Studio", "description": P["meta"], "brand": {"@type": "Brand", "name": "Enlaza Studio"},
         "offers": [{"@type": "Offer", "name": n, "price": v, "priceCurrency": "USD"} for n, v in (("Básico", "10"), ("Inicial", "25"), ("Negocio", "49"), ("Acompañado", "89"))]},
    ]}
    cuerpo = f'''<main>
  <section class="w hero" style="padding-bottom:0">
    <nav class="pg-miga" aria-label="Ruta" style="justify-content:center"><a href="/">Inicio</a><span>/</span><span>Precios</span></nav>
    <h1 class="titular" style="margin-top:20px">{H.escape(P["h1"])}</h1>
    <p class="hero__sub">{H.escape(P["sub"])}</p>
  </section>
  {re.sub(r'<div class="sec__cab">.*?</div>', '', planes.replace('id="precios"', 'id="planes"', 1), count=1, flags=re.S)}
  {_css_pestanas_precios()}
  <script src="/js/portada-sistemas.js?v=9" defer></script>
  <section class="w sec">
    <div class="sec__cab"><h2>Preguntas sobre los planes</h2></div>
    {_faq(P["faq"])}
  </section>
</main>

<section class="w fin">
  <h2>Pruébalo un día. Si no te sirve, no pagas.</h2>
  <p>O escríbenos al +507 6552-3134 y con gusto te lo explicamos.</p>
  {_btns(wa)}
</section>
'''
    return _head(P["titulo"], P["meta"], P["ruta"], css_v, ld), cuerpo


def _pagar(css_v):
    """/pagar/: pagar el plan desde la web. La lógica vive en el portal (app/js/comprar.js), con la misma cuenta."""
    ld = {"@context": "https://schema.org", "@type": "WebPage", "name": "Paga tu plan de Enlaza"}
    cuerpo = """<main class="w cp">
  <div class="cp-cab"><h1>Paga tu plan</h1><p>Entra con tu cuenta, elige el plan y paga con Yappy. Se activa apenas confirmas en tu app.</p></div>
  <div id="comprar"><p class="cp-nota cp-centro">Cargando…</p></div>
  <noscript><p class="cp-nota cp-centro">Para pagar aquí hace falta JavaScript. También puedes <a href="/app/">pagar desde tu cuenta</a>.</p></noscript>
</main>
<link rel="stylesheet" href="/app/css/comprar.css?v=3">
<script type="module" src="/app/js/comprar.js?v=13"></script>"""
    head = _head("Paga tu plan | Enlaza Studio", "Paga tu plan de Enlaza con Yappy: entra con tu cuenta, elige el plan y confirma en tu app.", "pagar/", css_v, ld)
    return head, cuerpo


def _scripts_portada(portada_html):
    """El JS que las páginas toman de la portada: barra flotante, botón del tema y los botones «Probar» (data-real)."""
    flota = ("<script>(function(){var b=document.querySelector('.barra');function v(){b.classList.toggle('barra--flota',scrollY>24)}"
             "addEventListener('scroll',v,{passive:true});v()})()</script>")
    tema = re.search(r"<script>\(function\(\)\{\nvar r=document\.documentElement,b=document\.querySelector\('\.tema'\).*?\}\)\(\)</script>", portada_html, re.S).group(0)
    chat = re.search(r'<script src="[^"]*w\.js\?c=[^"]*"[^>]*></script>', portada_html)
    return flota + "\n" + tema + "\n" + JS + "\n" + (chat.group(0) if chat else "")


def generar(raiz, cfg, wa_link, portada_html):
    """Escribe css/sitio.css y todas las páginas. Devuelve sus rutas (para el sitemap)."""
    estilo = re.search(r"<style>(.*?)</style>", portada_html, re.S).group(1)
    css = estilo + "\nbody.pg main{display:block}\n" + pagina_cobros.CSS
    css_v = hashlib.sha1(css.encode("utf-8")).hexdigest()[:8]
    os.makedirs(os.path.join(raiz, "css"), exist_ok=True)
    with open(os.path.join(raiz, "css", "sitio.css"), "w", encoding="utf-8", newline="\n") as f:
        f.write(css)
    logo, tema, sello, wa = _piezas(portada_html)
    cab = cabecera(wa, tema).replace("__LOGO__", logo)
    pie_html = pie(sello).replace("__LOGO__", logo)
    scripts = _scripts_portada(portada_html)
    hechas = []
    paginas = [(_pagina(k, cfg, wa_link, css_v), TODAS[k][1]["ruta"]) for k in TODAS]
    paginas.append((_precios(portada_html, wa_link, css_v), T.PRECIOS["ruta"]))
    paginas.append((_pagar(css_v), "pagar/"))
    for (head, cuerpo), ruta in paginas:
        carpeta = os.path.join(raiz, ruta)
        os.makedirs(carpeta, exist_ok=True)
        with open(os.path.join(carpeta, "index.html"), "w", encoding="utf-8", newline="\n") as f:
            f.write(head + cab + "\n\n" + cuerpo + "\n" + pie_html + "\n" + scripts + "\n</body>\n</html>\n")
        hechas.append(ruta)
    return hechas
