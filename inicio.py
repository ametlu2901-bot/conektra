"""Portada 3.0 de Enlaza Studio: estructura HTML (español e inglés).

Estética: mezcla clara (portada, soluciones, preguntas, contacto) y oscura (red, proceso, cierre, pie).
Tipografía Geist. La escena 3D (img/escena-base.webp + escena-persona.webp) se conserva intacta en la sección «Para negocios reales».
Estilos en css/v3.css, interacciones en js/v3.js.
"""
import json
import math
import integraciones
import paginas
from iconos import I, LOGO

V_CSS = "30"
V_JS = "12"
FUENTES = "https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400;500&display=swap"
TEL = "+507 6552-3134"
MARCA = LOGO.replace('aria-hidden="true"', 'aria-hidden="true" class="marca__simbolo"')


def _head(T, cfg, pre, ld):
    d = cfg["dominio"]
    url = d + T["ruta"]
    imagen = d + "img/" + ("compartir-2.jpg" if T["lang"] == "es" else "compartir-en-2.jpg")
    alt = "".join(f'\n  <link rel="alternate" hreflang="{h}" href="{u}">' for h, u in (("es", d), ("en", d + "en/"), ("x-default", d)))
    return f'''<!doctype html>
<html lang="{T["lang"]}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{T["titulo"]}</title>
  <meta name="description" content="{T["descripcion"]}">
  <link rel="canonical" href="{url}">{alt}
  <meta name="theme-color" content="#fbfbf8">
  <meta name="color-scheme" content="light">
  <meta name="facebook-domain-verification" content="4a9kk5fmzsdeguo2i55iz1cotgbd28">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Enlaza Studio">
  <meta property="og:url" content="{url}">
  <meta property="og:title" content="{T["titulo"]}">
  <meta property="og:description" content="{T["descripcion"]}">
  <meta property="og:locale" content="{"es_PA" if T["lang"] == "es" else "en_US"}">
  <meta property="og:image" content="{imagen}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{imagen}">
  <link rel="icon" href="{pre}img/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="{pre}img/favicon-48.png" sizes="48x48" type="image/png">
  <link rel="apple-touch-icon" href="{pre}img/apple-touch-icon.png">
  <link rel="manifest" href="{pre}manifest.webmanifest">
  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="{FUENTES}" rel="stylesheet">
  <link rel="stylesheet" href="{pre}css/v3.css?v={V_CSS}">
</head>
'''


def _cabecera(T, wa, otra):
    nav = "".join(f'<a href="{h}">{t}</a>' for h, t in T["nav"])
    return f'''  <header class="cab" id="cab">
    <div class="cab__barra">
      <a class="marca" href="./" aria-label="Enlaza Studio">{MARCA}<span>Enlaza Studio</span></a>
      <nav class="cab__nav" id="menu" aria-label="Principal">
        {nav}
        <a class="cab__idioma" href="{otra}" hreflang="{T["otra"].lower()}" title="{T["otra_nombre"]}">{T["otra"]}</a>
        <a href="/app/">{T["entrar"]}</a>
        <a class="btn btn--claro btn--chico" href="/app/#demo">{I["play"]} {T["sistema_corto"]}</a>
        <a class="btn btn--verde btn--chico" href="{wa}" target="_blank" rel="noopener">{I["wa"]} {T["hablemos"]}</a>
      </nav>
      <button class="cab__menu" id="hamburguesa" type="button" aria-label="{T["menu"]}" aria-expanded="false" aria-controls="menu"><span></span><span></span></button>
    </div>
  </header>
'''


def _panel(T):
    """Vista de ejemplo del portal, igual a como se ve hoy: menú flotante blanco, primera tarjeta verde,
    actividad reciente y «Cobrado por mes» en barras."""
    P = T["panel"]
    iconos_menu = ["base", "crm", "factura", "pago", "chat", "bot", "grafica", "rayo"]
    menu = "".join(f'<li{" class=\"activo\"" if j == 0 else ""}>{I[iconos_menu[j]]}<span>{m}</span>{"<b>2</b>" if j == 3 else ""}</li>' for j, m in enumerate(P["menu"]))
    kpis = "".join(f'<div class="kpi{" kpi--verde" if j == 0 else ""}"><small>{t}</small><b>{v}</b><span>{s}</span></div>' for j, (t, v, s) in enumerate(P["kpis"]))
    filas = "".join(f'<li class="act" style="--i:{j}"><span class="act__ico act__ico--{ic}">{I[ic]}</span><span class="act__txt"><b>{t}</b><small>{s}</small></span><time>{h}</time></li>'
                    for j, (ic, t, s, h) in enumerate(P["actividad"]))
    tope = max(v for _, v, _m in P["cobrado"])
    columnas = "".join(f'<li{" class=\"actual\"" if j == len(P["cobrado"]) - 1 else ""} style="--v:{v / tope:.2f};--i:{j}"><small>{t}</small><i></i><span>{m}</span></li>'
                       for j, (t, v, m) in enumerate(P["cobrado"]))
    reporte = "".join(f"<li>{r}</li>" for r in P["reporte"])
    return f'''<div class="producto" aria-hidden="true">
          <div class="producto__rejilla"></div>
          <div class="app app--v2">
            <aside class="app__lado">
              <span class="app__marca"><i>{MARCA}</i>Enlaza Studio</span>
              <ul class="app__menu">{menu}</ul>
              <div class="app__pie"><span class="app__neg"><i>AD</i><span><b>{P["negocio"]}</b><small>{P["plan"]}</small></span></span></div>
            </aside>
            <div class="app__main">
              <div class="app__top"><div><small>{P["saludo"]}</small><b>{P["negocio"]}</b></div><span class="app__chip"><i></i>{P["fecha"]}</span><span class="app__buscar">{I["lupa"]}<i></i></span><span class="app__avatar">A</span></div>
              <div class="app__kpis">{kpis}</div>
              <div class="app__cuerpo">
                <section class="app__caja app__actividad"><h4><span class="vivo"></span>{P["actividad_t"]}</h4><ul class="act__lista" id="actividad">{filas}</ul></section>
                <section class="app__caja app__cobrado"><h4>{P["cobrado_t"]}</h4><ul class="col-graf">{columnas}</ul></section>
              </div>
            </div>
          </div>
          <div class="telefono">
            <div class="telefono__cab">{MARCA}<span><b>Enlaza Studio</b><small>{P["reporte_t"]}</small></span></div>
            <div class="telefono__chat"><div class="globo"><b>{P["reporte_t"]} ☀️</b><ul>{reporte}</ul><small>{P["reporte_hora"]} ✓✓</small></div></div>
          </div>
          <span class="producto__ejemplo">{P["ejemplo"]}</span>
        </div>'''



def _mascota():
    """Lazo, el león de Enlaza Studio: vive detrás de la franja, se asoma de vez en cuando, mira a los lados, parpadea,
    mueve las orejas y sigue el cursor con los ojos. Lleva los dos anillos del logo como arete (js/v3.js)."""
    return """<div class="mascota" id="mascota" aria-hidden="true">
          <div class="leon" id="leon">
          <svg viewBox="0 0 220 176">
            <defs>
              <radialGradient id="l-melena" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#f7b955"/><stop offset=".6" stop-color="#e08a2c"/><stop offset="1" stop-color="#b8611a"/></radialGradient>
              <radialGradient id="l-melena2" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#f5c46b"/><stop offset=".6" stop-color="#e99b3a"/><stop offset="1" stop-color="#c46e20"/></radialGradient>
              <radialGradient id="l-cara" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff1c9"/><stop offset=".55" stop-color="#f7d589"/><stop offset="1" stop-color="#e3ad55"/></radialGradient>
              <radialGradient id="l-hocico" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f3dcae"/></radialGradient>
              <radialGradient id="l-ojo" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e9e2d3"/></radialGradient>
              <radialGradient id="l-pata" cx=".4" cy=".25" r=".9"><stop offset="0" stop-color="#fff0c4"/><stop offset=".65" stop-color="#f2c873"/><stop offset="1" stop-color="#d99a45"/></radialGradient>
            </defs>
            <g class="leon__cabeza" id="leon-cabeza">
              <g class="leon__melena"><circle cx="164.0" cy="100.0" r="24" fill="url(#l-melena)"/><circle cx="158.7" cy="121.7" r="27" fill="url(#l-melena2)"/><circle cx="143.7" cy="139.1" r="24" fill="url(#l-melena)"/><circle cx="122.0" cy="148.7" r="27" fill="url(#l-melena2)"/><circle cx="98.0" cy="148.7" r="24" fill="url(#l-melena)"/><circle cx="76.3" cy="139.1" r="27" fill="url(#l-melena2)"/><circle cx="61.3" cy="121.7" r="24" fill="url(#l-melena)"/><circle cx="56.0" cy="100.0" r="27" fill="url(#l-melena2)"/><circle cx="61.3" cy="78.3" r="24" fill="url(#l-melena)"/><circle cx="76.3" cy="60.9" r="27" fill="url(#l-melena2)"/><circle cx="98.0" cy="51.3" r="24" fill="url(#l-melena)"/><circle cx="122.0" cy="51.3" r="27" fill="url(#l-melena2)"/><circle cx="143.7" cy="60.9" r="24" fill="url(#l-melena)"/><circle cx="158.7" cy="78.3" r="27" fill="url(#l-melena2)"/><circle cx="110" cy="100" r="62" fill="url(#l-melena)"/></g>
              <g class="leon__oreja leon__oreja--i"><circle cx="72" cy="62" r="14" fill="url(#l-cara)"/><circle cx="72" cy="63" r="7.5" fill="#f1b394"/>
                <g class="leon__arete"><path d="M63 73 v4" stroke="#b8611a" stroke-width="1.6"/><circle cx="59" cy="83" r="5.2" fill="none" stroke="#08271e" stroke-width="2.3"/><circle cx="66" cy="83" r="5.2" fill="none" stroke="#36c98a" stroke-width="2.3"/></g></g>
              <g class="leon__oreja leon__oreja--d"><circle cx="148" cy="62" r="14" fill="url(#l-cara)"/><circle cx="148" cy="63" r="7.5" fill="#f1b394"/></g>
              <ellipse cx="110" cy="108" rx="48" ry="45" fill="url(#l-cara)"/>
              <ellipse cx="94" cy="80" rx="16" ry="8" fill="#fff" opacity=".35" transform="rotate(-18 94 80)"/>
              <path class="leon__ceja" d="M80 89 q9 -6 18 -1" stroke="#a8641f" stroke-width="2.4" fill="none" stroke-linecap="round"/>
              <path class="leon__ceja" d="M122 88 q9 -5 18 1" stroke="#a8641f" stroke-width="2.4" fill="none" stroke-linecap="round"/>
              <g class="leon__ojos">
                <ellipse cx="90" cy="103" rx="9.5" ry="11" fill="url(#l-ojo)"/><ellipse cx="130" cy="103" rx="9.5" ry="11" fill="url(#l-ojo)"/>
                <g class="leon__pupila" data-cx="90" data-cy="104"><circle cx="90" cy="104" r="6" fill="#2a1a10"/><circle cx="88" cy="101.2" r="2" fill="#fff"/></g>
                <g class="leon__pupila" data-cx="130" data-cy="104"><circle cx="130" cy="104" r="6" fill="#2a1a10"/><circle cx="128" cy="101.2" r="2" fill="#fff"/></g>
                <g class="leon__parpados"><rect x="78" y="90" width="24" height="0" rx="4" fill="#efc670"/><rect x="118" y="90" width="24" height="0" rx="4" fill="#efc670"/></g>
              </g>
              <ellipse cx="78" cy="122" rx="8" ry="4.6" fill="#f2a08c" opacity=".5"/><ellipse cx="142" cy="122" rx="8" ry="4.6" fill="#f2a08c" opacity=".5"/>
              <ellipse cx="110" cy="130" rx="23" ry="16" fill="url(#l-hocico)"/>
              <path d="M102 120 q8 -4 16 0 q-2 7 -8 9 q-6 -2 -8 -9z" fill="#6b3b22"/>
              <path class="leon__boca" d="M110 129 v4 M110 133 q-5 5 -10 1 M110 133 q5 5 10 1" stroke="#6b3b22" stroke-width="2" fill="none" stroke-linecap="round"/>
              <g fill="#b07a3a" opacity=".6"><circle cx="98" cy="134" r="1.2"/><circle cx="94" cy="130" r="1.2"/><circle cx="122" cy="134" r="1.2"/><circle cx="126" cy="130" r="1.2"/></g>
            </g>
            <g class="leon__patas">
              <ellipse cx="74" cy="166" rx="17" ry="11" fill="url(#l-pata)" stroke="#c4873a" stroke-opacity=".35"/>
              <ellipse cx="146" cy="166" rx="17" ry="11" fill="url(#l-pata)" stroke="#c4873a" stroke-opacity=".35"/>
              <path d="M66 166 v5 M74 165 v6 M82 166 v5 M138 166 v5 M146 165 v6 M154 166 v5" stroke="#b9792f" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>
            </g>
          </svg>
          </div>
        </div>"""


def _herramientas(T):
    usar = [x for x in integraciones.ITEMS if x[1] in ("op", "disp")]
    logos = "".join(f'<li title="{n}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{r}"/></svg><span>{n}</span></li>' for n, _, r, _c, _s in usar)
    return f'''<div class="herr" data-revelar><p>{T["herramientas_t"]}</p><ul>{logos}</ul></div>'''


def _vis(clave, T):
    V = T["vis"]
    if clave == "atrae":
        return f'''<div class="vis vis--atrae">
            <div class="nav-mini"><div class="nav-mini__barra"><i></i><i></i><i></i><span>{I["escudo"]}{V["web_url"]}</span></div>
              <div class="sitio"><div class="sitio__nav"><b>{MARCA}</b><i></i><i></i><i></i></div><h5>{V["web_h"]}</h5><p><i></i><i></i></p><span class="sitio__btn">{I["wa"]}{V["web_btn"]}</span><div class="sitio__fotos"><i></i><i></i><i></i></div></div></div>
            <div class="flot flot--google"><span class="flot__busca">{I["lupa"]}{V["google"]}</span><span class="res res--tu"><b>{V["google_tu"]}</b><small>★★★★★ · {I["wa"]}</small></span><span class="res"><i></i></span><span class="res"><i></i></span></div>
            <div class="flot flot--toast">{I["check"]}<span><b>{V["web_ok"]}</b><small>WhatsApp · {T["panel"]["fecha"]}</small></span></div>
          </div>'''
    if clave == "atiende":
        A = V["atiende"]
        opciones = "".join(f"<li>{o}</li>" for o in A["opciones"])
        return f'''<div class="vis vis--atiende">
            <div class="telefono telefono--chico"><div class="telefono__cab">{MARCA}<span><b>{A["negocio"]}</b><small>{A["linea"]}</small></span></div>
              <div class="telefono__chat"><div class="globo globo--cliente">{A["cliente"]}<small>{A["hora"]} ✓✓</small></div>
                <div class="globo"><b>{A["saludo"]}</b><ul>{opciones}</ul><span class="globo__btn">{I["hoja"]} {A["ver"]}</span><small>{A["bot"]}</small></div></div></div>
            <div class="flot flot--toast">{I["chat"]}<span><b>{A["aviso_t"]}</b><small>{A["aviso_p"]}</small></span></div>
          </div>'''
    if clave == "vende":
        cols = "".join(f'<div class="kan__col"><h6>{t}<b>{len(c)}</b></h6>' + "".join(f'<span class="kan__tarj"><i>{x[0]}</i>{x}</span>' for x in c) + "</div>" for t, c in V["crm_cols"])
        return f'''<div class="vis vis--vende"><div class="ventana-v"><div class="kan">{cols}</div></div>
            <div class="flot flot--rec">{I["reloj"]}<span><b>{V["crm_recordatorio"]}</b><small>{V["crm_rec_txt"]}</small></span></div></div>'''
    if clave == "cobra":
        filas = "".join(f'<li><span class="cob__nom"><i>{n[0]}</i>{n}</span><b>{m}</b><span class="pill pill--{e}">{s}</span></li>' for n, m, s, e in V["cobros"])
        return f'''<div class="vis vis--cobra"><div class="ventana-v"><div class="cob__cab"><small>{V["cobro_t"]}</small><b>{V["cobro_total"]}</b></div><ul class="cob">{filas}</ul></div>
            <div class="flot flot--wa"><span class="flot__wa">{I["wa"]}</span><p>{V["cobro_msg"]}</p></div></div>'''
    if clave == "controla":
        rep = "".join(f"<li>{r}</li>" for r in T["panel"]["reporte"])
        barras = "".join(f'<i style="--h:{h}"></i>' for h in (40, 55, 35, 70, 62, 85, 78))
        return f'''<div class="vis vis--controla"><div class="ventana-v graf"><small>{T["panel"]["embudo_t"]}</small><b>$12,480</b><div class="graf__barras">{barras}</div></div>
            <div class="telefono telefono--chico"><div class="telefono__cab">{MARCA}<span><b>Enlaza Studio</b><small>{V["rep_t"]}</small></span></div>
              <div class="telefono__chat"><div class="globo"><b>{V["rep_t"]} ☀️</b><ul>{rep}</ul><small>{T["panel"]["reporte_hora"]} ✓✓</small></div></div></div></div>'''
    nodos = "".join(f'<span class="nodo nodo--{j}">{x}</span>' for j, x in enumerate(V["conecta"]))
    return f'''<div class="vis vis--conecta">
            <svg class="vis__lineas" viewBox="0 0 400 300" preserveAspectRatio="none"><path d="M200 150 L70 60"/><path d="M200 150 L330 60"/><path d="M200 150 L60 170"/><path d="M200 150 L340 170"/><path d="M200 150 L200 260" class="dash"/></svg>
            <span class="nodo nodo--centro">{MARCA}{V["conecta_centro"]}</span>{nodos}<span class="nodo nodo--dev">{V["conecta_dev"]}</span></div>'''


def _soluciones(T, rel, wa):
    items, vistas = [], []
    for j, S in enumerate(T["soluciones"]):
        puntos = "".join(f"<li>{I['check']}{p}</li>" for p in S["puntos"])
        txt, clave = S["enlace"]
        href = rel(clave) if clave else wa
        extra = "" if clave else ' target="_blank" rel="noopener"'
        vis = _vis(S["id"], T)
        items.append(f'''<article class="sol__item{" activo" if j == 0 else ""}" data-sol="{j}" id="sol-{S["id"]}">
            <p class="sol__tag"><span>{S["n"]}</span>{S["tag"]}</p>
            <h3>{S["titulo"]}</h3>
            <p>{S["texto"]}</p>
            <ul>{puntos}</ul>
            <a class="enlace" href="{href}"{extra}>{txt} {I["flecha"]}</a>
            <div class="sol__vis-movil" aria-hidden="true">{vis}</div>
          </article>''')
        vistas.append(f'<div class="sol__vista{" activo" if j == 0 else ""}" data-vista="{j}">{vis}</div>')
    indice = "".join(f'<li><a href="#sol-{S["id"]}" data-ir="{j}"{" class=\"activo\"" if j == 0 else ""}>{S["tag"]}</a></li>' for j, S in enumerate(T["soluciones"]))
    return f'''    <section class="sec sec--clara soluciones" id="soluciones">
      <div class="cont">
        <header class="encabezado" data-revelar><p class="etq">{T["sol_etiqueta"]}</p><h2>{T["sol_h2"]}</h2><p>{T["sol_p"]}</p></header>
        <div class="sol">
          <div class="sol__lista">{"".join(items)}</div>
          <div class="sol__fijo" aria-hidden="true">
            <ul class="sol__indice">{indice}</ul>
            <div class="sol__escenario"><div class="sol__rejilla"></div>{"".join(vistas)}</div>
          </div>
        </div>
      </div>
    </section>
'''


def _red(T):
    lang = T["lang"]
    items = integraciones.ITEMS
    # 13 puestos repartidos en una elipse alrededor del centro (50 %, 50 %), empezando arriba:
    # operativas arriba, disponibles a los lados y las que requieren desarrollo abajo
    puestos = [(50 + 41 * math.cos(math.radians(-90 + k * 360 / 13)), 50 + 40 * math.sin(math.radians(-90 + k * 360 / 13))) for k in range(13)]
    orden = {"op": [12, 0, 1], "disp": [11, 2, 10, 3, 9], "dev": [8, 4, 7, 5, 6]}
    usados = {"op": 0, "disp": 0, "dev": 0}
    nodos, lineas, pulsos = [], [], []
    for n, est, ruta, color, sub in items:
        x, y = puestos[orden[est][usados[est]]]
        usados[est] += 1
        ico = (f'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="{color}" d="{ruta}"/></svg>' if ruta
               else f'<span class="sigla" style="background:{color}">{integraciones.SIGLAS.get(n, n[:2])}</span>')
        nodos.append(f'<li class="herr-nodo herr-nodo--{est}" style="left:{x:.2f}%;top:{y:.2f}%"><span class="herr-nodo__ico">{ico}</span><b>{n}</b><small>{sub[0 if lang == "es" else 1]}</small></li>')
        # el lienzo SVG mide 160 × 100 (misma proporción que el mapa) para que los pulsos queden redondos
        lineas.append(f'<line x1="80" y1="50" x2="{x * 1.6:.2f}" y2="{y:.2f}" class="l l--{est}"/>')
        if est == "op":
            pulsos.append(f'<circle r="1" class="pulso"><animateMotion dur="{2.2 + len(pulsos) * .5}s" repeatCount="indefinite" path="M80 50 L{x * 1.6:.2f} {y:.2f}"/></circle>')
    leyenda = "".join(f'<li class="ley ley--{k}"><i></i>{v}</li>' for k, v in T["estados"].items())
    principios = "".join(f'<li class="princ" data-revelar><span>{I[ic]}</span><h3>{t}</h3><p>{p}</p></li>' for ic, t, p in T["principios"])
    pulsos = "".join(pulsos)
    return f'''    <section class="sec sec--oscura red" id="integraciones">
      <div class="red__brillo" aria-hidden="true"></div>
      <div class="cont">
        <header class="encabezado encabezado--centro" data-revelar><p class="etq">{T["red_etiqueta"]}</p><h2>{T["red_h2"]}</h2><p>{T["red_p"]}</p></header>
        <ul class="principios principios--solo">{principios}</ul>
      </div>
    </section>
'''


def _proceso(T):
    pasos = "".join(f'<li class="paso" data-revelar style="--i:{j}"><span class="paso__n">0{j + 1}</span><h3>{t}</h3><p>{p}</p><p class="paso__recibe"><small>{T["proc_recibes"]}</small>{r}</p></li>'
                    for j, (t, p, r) in enumerate(T["proceso"]))
    modos = "".join(f'<article class="modo{" modo--destacado" if j == 1 else ""}" data-revelar><h3>{t}</h3><p>{p}</p><ul>' + "".join(f"<li>{I['check']}{x}</li>" for x in lst) + "</ul></article>"
                    for j, (t, p, lst) in enumerate(T["modos"]))
    return f'''    <section class="sec sec--oscura proceso" id="como-trabajamos">
      <div class="cont">
        <header class="encabezado encabezado--partido" data-revelar><div><p class="etq">{T["proc_etiqueta"]}</p><h2>{T["proc_h2"]}</h2></div><p>{T["proc_p"]}</p></header>
        <ol class="pasos" id="pasos"><span class="pasos__linea" aria-hidden="true"><i></i></span>{pasos}</ol>
        <div class="modos">{modos}</div>
      </div>
    </section>
'''


def _empezar(T):
    """Cómo empezar: tres pasos para usar el sistema por tu cuenta, y la opción de que te lo dejemos listo."""
    E = T["empezar"]
    pasos = "".join(f'<li class="paso" data-revelar style="--i:{j}"><span class="paso__n">0{j + 1}</span><h3>{t}</h3><p>{p}</p><p class="paso__recibe"><small>{E["recibe"]}</small>{r}</p></li>'
                    for j, (t, p, r) in enumerate(E["pasos"]))
    modos = "".join(f'<article class="modo{" modo--destacado" if j == 0 else ""}" data-revelar><h3>{t}</h3><p>{p}</p><ul>' + "".join(f"<li>{I['check']}{x}</li>" for x in lst) + "</ul></article>"
                    for j, (t, p, lst) in enumerate(E["modos"]))
    return f'''    <section class="sec sec--oscura proceso" id="empezar">
      <div class="cont">
        <header class="encabezado encabezado--partido" data-revelar><div><p class="etq">{E["etiqueta"]}</p><h2>{E["h2"]}</h2></div><p>{E["p"]}</p></header>
        <ol class="pasos pasos--3" id="pasos"><span class="pasos__linea" aria-hidden="true"><i></i></span>{pasos}</ol>
        <div class="modos">{modos}</div>
      </div>
    </section>
'''


def _planes(T, wa):
    """Planes mensuales: precio claro y qué incluye cada uno. Los cobros de Meta van aparte (ver notas)."""
    P = T["planes"]
    tarjetas = []
    for j, pl in enumerate(P["lista"]):
        incluye = "".join(f"<li>{I['check']}{x}</li>" for x in pl["incluye"])
        boton = (f'<a class="btn btn--verde btn--ancho" href="/app/#registro">{P["cta"]} {I["flecha"]}</a>' if pl.get("registro")
                 else f'<a class="btn btn--tinta btn--ancho" href="{wa}" target="_blank" rel="noopener">{I["wa"]} {P["cta_wa"]}</a>')
        tarjetas.append(f'''<article class="plan{" plan--destacado" if pl.get("destacado") else ""}" data-revelar style="--i:{j}">
            {f'<span class="plan__sello">{P["sello"]}</span>' if pl.get("destacado") else ""}
            <h3>{pl["nombre"]}</h3><p class="plan__para">{pl["para"]}</p>
            <p class="plan__precio"><b>{pl["precio"]}</b><span>{pl["periodo"]}</span></p>
            <ul class="plan__incluye">{incluye}</ul>
            {boton}
          </article>''')
    notas = "".join(f"<li>{n}</li>" for n in P["notas"])
    return f'''    <section class="sec sec--clara planes" id="planes">
      <div class="cont">
        <header class="encabezado encabezado--centro" data-revelar><p class="etq">{P["etiqueta"]}</p><h2>{P["h2"]}</h2><p>{P["p"]}</p></header>
        <div class="planes__grid">{"".join(tarjetas)}</div>
        <ul class="planes__notas" data-revelar>{notas}</ul>
      </div>
    </section>
'''


def _nosotros(T):
    """Quiénes somos: un párrafo honesto y tres compromisos (sin clientes ni cifras inventadas)."""
    N = T["nosotros"]
    principios = "".join(f'<li class="princ" data-revelar><span>{I[ic]}</span><h3>{t}</h3><p>{p}</p></li>' for ic, t, p in N["principios"])
    return f'''    <section class="sec sec--oscura red" id="nosotros">
      <div class="red__brillo" aria-hidden="true"></div>
      <div class="cont">
        <header class="encabezado encabezado--centro" data-revelar><p class="etq">{N["etiqueta"]}</p><h2>{N["h2"]}</h2><p>{N["p"]}</p></header>
        <ul class="principios">{principios}</ul>
      </div>
    </section>
'''


def _funciones(T):
    """Qué hacemos, en corto: cuatro tarjetas blancas con ícono, título y una frase."""
    F = T["funciones"]
    tarjetas = "".join(f'<li class="func" data-revelar style="--i:{j}"><span class="func__ico">{I[ic]}</span><h3>{t}</h3><p>{p}</p></li>'
                       for j, (ic, t, p) in enumerate(F["lista"]))
    return f'''    <section class="sec sec--clara funciones" id="soluciones">
      <div class="cont">
        <header class="encabezado encabezado--centro" data-revelar><p class="etq">{F["etiqueta"]}</p><h2>{F["h2"]}</h2></header>
        <ul class="funciones__grid">{tarjetas}</ul>
      </div>
    </section>
'''



# Detalles del iPhone de «Qué hacemos»: barra de estado, encabezado y barra de escribir de WhatsApp
_ICONOS_ESTADO = ('<svg viewBox="0 0 18 12" width="18" height="12"><rect x="0" y="8" width="3" height="4" rx=".8"/><rect x="5" y="5.5" width="3" height="6.5" rx=".8"/>'
                  '<rect x="10" y="3" width="3" height="9" rx=".8"/><rect x="15" y="0" width="3" height="12" rx=".8"/></svg>'
                  '<svg viewBox="0 0 16 12" width="16" height="12"><path d="M8 11.2 5.6 8.6a3.4 3.4 0 0 1 4.8 0zM3.4 6.4a6.5 6.5 0 0 1 9.2 0l-1.3 1.4a4.6 4.6 0 0 0-6.6 0zM1.1 4.1a9.7 9.7 0 0 1 13.8 0l-1.3 1.4a7.8 7.8 0 0 0-11.2 0z"/></svg>'
                  '<svg viewBox="0 0 27 12" width="27" height="12"><rect x=".5" y=".5" width="23" height="11" rx="3.2" fill="none" stroke="currentColor" opacity=".4"/>'
                  '<rect x="2" y="2" width="17" height="8" rx="2"/><path d="M25 4v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" opacity=".4"/></svg>')
_CHEVRON = '<svg viewBox="0 0 12 20" width="11" height="18"><path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
_VIDEO = '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2.5" y="6" width="13" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m15.5 10.5 5-3v9l-5-3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
_LLAMADA = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6.6 3.5 9 3l1.6 4-2 1.4a11 11 0 0 0 7 7l1.4-2 4 1.6-.5 2.4c-.2 1-1 1.6-2 1.6A16.5 16.5 0 0 1 5 5.5c0-1 .6-1.8 1.6-2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
_CAMARA = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 8.5c0-1 .8-1.8 1.8-1.8h2l1.4-2h5.6l1.4 2h2c1 0 1.8.8 1.8 1.8v8.7c0 1-.8 1.8-1.8 1.8H5.8c-1 0-1.8-.8-1.8-1.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12.6" r="3.4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>'
_MICRO = '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'

def _historia(T):
    """Qué hacemos: un celular de WhatsApp que cuenta la historia (atiende → cotiza → cobra → controla).
    A la izquierda los cuatro pasos; el chat cambia solo cada pocos segundos (js/v3.js) o al tocar un paso."""
    H = T["historia"]

    def chat(p):
        piezas = []
        for m in p["chat"]:
            tipo = m[0]
            if tipo == "in":      # el cliente escribe
                piezas.append(f'<div class="hm hm--cli">{m[1]}<small>{H["hora"]} ✓✓</small></div>')
            elif tipo == "bot":   # mensaje del negocio, con lista u opciones
                lista = "".join(f"<li>{x}</li>" for x in m[2]) if len(m) > 2 and m[2] else ""
                piezas.append(f'<div class="hm"><b>{m[1]}</b>{f"<ul>{lista}</ul>" if lista else ""}<small>{H["hora"]}</small>'
                              + (f'<span class="hm__ver">{I["hoja"]} {H["ver"]}</span>' if lista else "") + "</div>")
            elif tipo == "doc":   # cotización o cobro con botones
                botones = "".join(f'<span class="hm__btn{" hm__btn--toca" if j == m[4] else ""}">{b}</span>' for j, b in enumerate(m[3]))
                piezas.append(f'<div class="hm hm--doc"><b class="hm__cab">{m[1]}</b><span class="hm__cuerpo">{m[2]}</span><small>{H["hora"]}</small></div><div class="hm__btns">{botones}</div>')
            elif tipo == "resumen":
                lista = "".join(f"<li>{x}</li>" for x in m[2])
                piezas.append(f'<div class="hm hm--resumen"><b>{m[1]}</b><ul>{lista}</ul><small>7:00 a. m.</small></div>')
        return "".join(f'<div class="hm-fila" style="--k:{k}">{x}</div>' for k, x in enumerate(piezas))

    pasos = "".join(f'''<li><button type="button" class="hist__paso{" activo" if j == 0 else ""}" data-hist="{j}" aria-pressed="{str(j == 0).lower()}">
            <span class="hist__ico">{I[p["ico"]]}</span><span class="hist__txt"><b>{p["titulo"]}</b><small>{p["texto"]}</small></span><i class="hist__barra"><i></i></i></button></li>'''
                    for j, p in enumerate(H["pasos"]))
    pantallas = "".join(f'<div class="hist__chat{" activo" if j == 0 else ""}" data-chat="{j}"><p class="hist__quien">{p["quien"]}</p>{chat(p)}</div>' for j, p in enumerate(H["pasos"]))
    return f'''    <section class="sec sec--clara historia" id="soluciones">
      <div class="historia__brillo" aria-hidden="true"></div>
      <div class="cont">
        <header class="encabezado encabezado--centro" data-revelar><p class="etq">{H["etiqueta"]}</p><h2>{H["h2"]}</h2><p>{H["p"]}</p></header>
        <div class="hist" data-revelar>
          <ol class="hist__pasos" id="hist-pasos">{pasos}</ol>
          <div class="hist__tel iphone" aria-hidden="true">
            <span class="iphone__btn iphone__btn--accion"></span><span class="iphone__btn iphone__btn--mas"></span><span class="iphone__btn iphone__btn--menos"></span><span class="iphone__btn iphone__btn--lado"></span>
            <div class="iphone__bisel"><div class="iphone__pantalla">
              <div class="iphone__isla"><i></i></div>
              <div class="iphone__estado"><b>9:41</b><span>{_ICONOS_ESTADO}</span></div>
              <div class="hist__cab"><span class="iphone__volver">{_CHEVRON}</span>{MARCA}<span><b>{H["negocio"]}</b><small>{H["linea"]}</small></span><span class="iphone__acc">{_VIDEO}{_LLAMADA}</span></div>
              <div class="hist__pantalla">{pantallas}</div>
              <div class="iphone__escribir"><span class="iphone__mas">+</span><span class="iphone__campo">Mensaje</span>{_CAMARA}{_MICRO}</div>
              <div class="iphone__inicio"></div>
            </div></div>
          </div>
        </div>
      </div>
    </section>
'''


def _ruta(T):
    """Cómo empezar: una ruta con una línea que se llena y un dibujo pequeño de cada pantalla."""
    E = T["empezar"]
    mini = [
        # 1. registro: un formulario
        f'<div class="mini mini--form"><b>{E["mini"][0]}</b><i></i><i></i><span>{E["mini"][1]}</span></div>',
        # 2. ventana de Meta: casillas que se marcan
        f'<div class="mini mini--meta"><b>{I["escudo"]} {E["mini"][2]}</b><p><i>{I["check"]}</i><em></em></p><p><i>{I["check"]}</i><em></em></p><p><i>{I["check"]}</i><em></em></p></div>',
        # 3. bot armado: tarjetas conectadas
        f'<div class="mini mini--bot"><span>{E["mini"][3]}</span><i class="mini__l"></i><span>{E["mini"][4]}</span><div><span></span><span></span><span></span></div></div>',
    ]
    pasos = "".join(f'''<li class="ruta-p" style="--i:{j}">
            {mini[j]}
            <span class="ruta-p__punto">{j + 1}</span>
            <span class="ruta-p__tiempo">{E["tiempos"][j]}</span>
            <h3>{t}</h3><p>{p}</p>
          </li>''' for j, (t, p, _r) in enumerate(E["pasos"]))
    return f'''    <section class="sec sec--clara ruta-sec" id="empezar">
      <div class="cont">
        <header class="encabezado encabezado--centro" data-revelar><p class="etq">{E["etiqueta"]}</p><h2>{E["h2"]}</h2><p>{E["p"]}</p></header>
        <ol class="ruta-c" data-revelar><span class="ruta-c__linea" aria-hidden="true"><i></i></span>{pasos}</ol>
      </div>
    </section>
'''


def _empezar_claro(T):
    """Cómo empezar en tres tarjetas blancas numeradas."""
    E = T["empezar"]
    pasos = "".join(f'<li class="paso-c" data-revelar style="--i:{j}"><span class="paso-c__n">{j + 1}</span><h3>{t}</h3><p>{p}</p></li>'
                    for j, (t, p, _r) in enumerate(E["pasos"]))
    return f'''    <section class="sec sec--clara empezar-c" id="empezar">
      <div class="cont">
        <header class="encabezado encabezado--centro" data-revelar><p class="etq">{E["etiqueta"]}</p><h2>{E["h2"]}</h2><p>{E["p"]}</p></header>
        <ol class="pasos-c">{pasos}</ol>
      </div>
    </section>
'''


def _nosotros_claro(T):
    """Quiénes somos: un párrafo y tres compromisos cortos, en blanco."""
    N = T["nosotros"]
    puntos = "".join(f'<li><span>{I[ic]}</span><b>{t}</b></li>' for ic, t, _p in N["principios"])
    return f'''    <section class="sec sec--clara nos-c" id="nosotros">
      <div class="cont nos-c__caja" data-revelar>
        <div><p class="etq">{N["etiqueta"]}</p><h2>{N["h2"]}</h2></div>
        <div><p>{N["p"]}</p><ul class="nos-c__puntos">{puntos}</ul></div>
      </div>
    </section>
'''


def _contacto_corto(T, wa):
    """Contacto en la portada: WhatsApp, correo y el formulario completo en su propia página."""
    C = T["contacto_corto"]
    return f'''    <section class="sec sec--clara contacto-corto" id="contacto">
      <div class="cont contacto-corto__caja" data-revelar>
        <div><p class="etq">{C["etiqueta"]}</p><h2>{C["h2"]}</h2><p>{C["p"]}</p></div>
        <div class="contacto-corto__vias">
          <a class="via" href="{wa}" target="_blank" rel="noopener"><span class="via__ico">{I["wa"]}</span><span><b>WhatsApp</b><small>{TEL}</small></span>{I["flecha"]}</a>
          <a class="via" href="mailto:hola@enlazastudio.com"><span class="via__ico">✉</span><span><b>{C["correo"]}</b><small>hola@enlazastudio.com</small></span>{I["flecha"]}</a>
          <a class="via" href="{C["form_href"]}"><span class="via__ico">{I["hoja"]}</span><span><b>{C["form"]}</b><small>{C["form_p"]}</small></span>{I["flecha"]}</a>
        </div>
      </div>
    </section>
'''


def _real(T, pre):
    burbujas = "".join(f'<span class="escena-3d__burbuja escena-3d__burbuja--{n}" aria-hidden="true">{I["wa"]}<i></i><i></i></span>' for n in (1, 2, 3))
    rutas_sector = {"Mudanzas y transporte": "sistema-para-mudanzas/", "Talleres y servicios técnicos": "sistema-para-talleres/",
                    "Clínicas y consultorios": "sistema-para-clinicas/", "Tiendas y catálogos": "pedidos-por-whatsapp/",
                    "Construcción y mantenimiento": "sistema-para-contratistas/"} if T["lang"] == "es" else {}
    sectores = "".join(f'<li><a href="{rutas_sector[s]}">{s}</a></li>' if s in rutas_sector else f"<li>{s}</li>" for s in T["sectores"])
    return f'''    <section class="sec sec--clara real" id="negocios">
      <div class="cont real__grid">
        <div class="escena-portada" data-revelar>
          <div class="escena-3d">
            <img class="escena-3d__base" src="{pre}img/escena-base.webp" alt="{T["portada_alt"]}" width="1536" height="1024" loading="lazy">
            <span class="escena-3d__sombra" aria-hidden="true"></span>
            <img class="escena-3d__persona" src="{pre}img/escena-persona.webp" alt="" width="357" height="900" aria-hidden="true" loading="lazy">
            <span class="escena-3d__brillo" aria-hidden="true"></span>
            <span class="escena-3d__contador" aria-hidden="true">12</span>
            {burbujas}
          </div>
          <div class="escena-portada__aviso" id="aviso" aria-hidden="true"><span class="aviso__ico">{I["chat"]}</span><span><b id="aviso-titulo">{T["avisos"][0][0]}</b><small id="aviso-texto">{T["avisos"][0][1]}</small></span><i class="escena-portada__punto"></i></div>
          <p class="escena-portada__pie"><i></i>{T["escena_pie"]}</p>
        </div>
        <div class="real__texto" data-revelar>
          <p class="etq">{T["real_etiqueta"]}</p>
          <h2>{T["real_h2"]}</h2>
          <p>{T["real_p"]}</p>
          <ul class="chips">{sectores}</ul>
          <p class="real__trabajo">{T["trabajo_reciente"]} <a href="https://acarreosmakena.com/" target="_blank" rel="noopener">Acarreos Makena <span aria-hidden="true">↗</span></a></p>
        </div>
      </div>
    </section>
'''


def _preguntas(T):
    lista = "".join(f'<details class="preg"><summary>{q}<i aria-hidden="true"></i></summary><p>{a}</p></details>' for q, a in T["faqs"])
    return f'''    <section class="sec sec--clara faq" id="preguntas">
      <div class="cont faq__grid">
        <header class="encabezado" data-revelar><p class="etq">{T["faq_etiqueta"]}</p><h2>{T["faq_h2"]}</h2><p>{T["faq_p"]}</p></header>
        <div class="faq__lista" data-revelar>{lista}</div>
      </div>
    </section>
'''


def _contacto(T, wa, privacidad):
    F = T["form"]
    opciones = "".join(f'<label class="op"><input type="checkbox" name="necesita" value="{o}"><span>{o}</span></label>' for o in F["opciones"])
    rangos = "".join(f"<option>{r}</option>" for r in F["rangos"])
    puntos = "".join(f'<li>{I["check"]}{x}</li>' for x in F["puntos"])
    return f'''    <section class="sec sec--clara contacto" id="contacto">
      <div class="cont contacto__caja" data-revelar>
        <div class="contacto__texto">
          <p class="etq">{F["etiqueta"]}</p>
          <h2>{F["h2"]}</h2>
          <p>{F["p"]}</p>
          <ul class="contacto__puntos">{puntos}</ul>
          <p class="contacto__wa"><small>{F["o_wa"]}</small><a href="{wa}" target="_blank" rel="noopener">{I["wa"]} WhatsApp {TEL}</a><a href="mailto:hola@enlazastudio.com">✉ hola@enlazastudio.com</a></p>
        </div>
        <div class="contacto__form">
          <form class="form" id="formulario" novalidate>
            <div class="form__campos">
              <label class="campo"><span>{F["nombre"]} *</span><input name="nombre" autocomplete="name" maxlength="80" required></label>
              <label class="campo"><span>{F["empresa"]}</span><input name="empresa" autocomplete="organization" maxlength="100"></label>
              <label class="campo"><span>{F["whatsapp"]} *</span><input name="contacto" type="tel" inputmode="tel" autocomplete="tel" maxlength="40" placeholder="6000-0000" required></label>
              <label class="campo"><span>{F["correo"]} <em>({F["opcional"]})</em></span><input name="correo" type="email" autocomplete="email" maxlength="80"></label>
              <fieldset class="campo campo--ancho"><legend>{F["necesita"]}</legend><div class="ops">{opciones}</div></fieldset>
              <label class="campo campo--ancho"><span>{F["mensaje"]}</span><textarea name="mensaje" rows="3" maxlength="1500" placeholder="{F["ph_mensaje"]}"></textarea></label>
              <label class="campo campo--ancho"><span>{F["presupuesto"]} <em>({F["opcional"]})</em></span><select name="presupuesto">{rangos}</select></label>
              <label class="trampa" aria-hidden="true">Web <input name="web" tabindex="-1" autocomplete="off"></label>
            </div>
            <p class="form__error" id="form-error" role="alert"></p>
            <button class="btn btn--tinta btn--ancho" type="submit">{F["enviar"]} {I["flecha"]}</button>
            <p class="form__nota">{I["escudo"]} {F["privacidad"]} <a href="{privacidad}">{F["privacidad_enlace"]}</a></p>
          </form>
          <div class="gracias" id="gracias" hidden>
            <span class="gracias__ico">{I["check"]}</span>
            <h3>{F["ok_t"]}</h3>
            <p>{F["ok_p"]}</p>
            <a class="btn btn--verde" id="gracias-wa" href="{wa}" target="_blank" rel="noopener">{I["wa"]} {F["ok_wa"]}</a>
          </div>
        </div>
      </div>
    </section>
'''


def _final_y_pie(T, wa, otra, rel):
    P = T["pie"]
    cobranza = "Cobranza automática" if T["lang"] == "es" else "Automatic collections"
    sol = "".join(f'<a href="{rel(S["enlace"][1]) if S["enlace"][1] and T["lang"] == "es" else "#sol-" + S["id"]}">{S["enlace"][0] if S["enlace"][1] else cobranza}</a>' for S in T["soluciones"])
    if T["lang"] == "es":
        # En español, el pie enlaza las páginas de servicio principales (el resto las encuentra Google por el sitemap).
        sol = "".join(f'<a href="{r}">{t}</a>' for r, t in (("chatbot-whatsapp/", "Bot de WhatsApp"), ("crm-whatsapp/", "CRM para WhatsApp"),
                      ("cobros-por-whatsapp/", "Cobros por WhatsApp"), ("paginas-web-panama/", "Páginas web"), ("integraciones/", "Integraciones")))
    emp = "".join(f'<a href="{h}">{t}</a>' for h, t in T["nav"][1:])
    C = T["contacto_corto"]
    return f'''    <section class="final final--claro cierre" id="contacto">
      <canvas class="final__campo" id="campo-final" aria-hidden="true"></canvas>
      <div class="cont final__caja" data-revelar>
        <span class="final__marca">{MARCA}</span>
        <h2>{T["cierre_h2"]}</h2>
        <p>{T["cierre_p"]}</p>
        <div class="final__botones"><a class="btn btn--verde btn--grande" href="/app/#demo">{I["play"]} {T["cierre_demo"]}</a><a class="btn btn--claro btn--grande" href="{wa}" target="_blank" rel="noopener">{I["wa"]} {T["cierre_wa"]}</a></div>
        <p class="final__vias"><a href="{wa}" target="_blank" rel="noopener">{I["wa"]} {TEL}</a><a href="mailto:hola@enlazastudio.com">✉ hola@enlazastudio.com</a><a href="{C["form_href"]}">{I["hoja"]} {C["form"]}</a></p>
      </div>
    </section>
  </main>

  <footer class="pie pie--claro cierre">
    <div class="cont">
      <div class="pie__grid">
        <div class="pie__marca"><a class="marca" href="./">{MARCA}<span>Enlaza Studio</span></a><p>{T["eslogan"]}</p><p class="pie__desc">{P["desc"]}</p></div>
        <nav aria-label="{P["soluciones"]}"><h2>{P["soluciones"]}</h2>{sol}</nav>
        <nav aria-label="{P["empresa"]}"><h2>{P["empresa"]}</h2>{emp}<a href="{rel("privacidad")}">{P["privacidad"]}</a></nav>
        <div><h2>{P["contacto"]}</h2><a class="pie__wa" href="{wa}" target="_blank" rel="noopener">{I["wa"]} {TEL}</a><a href="mailto:hola@enlazastudio.com">hola@enlazastudio.com</a><a href="{T["contacto_corto"]["form_href"]}">{P["form"]}</a>{'<a href="guias/">Guías de WhatsApp</a>' if T["lang"] == "es" else ""}<a href="{otra}">{T["otra_nombre"]} {I["flecha"]}</a></div>
      </div>
      <p class="pie__gigante" aria-hidden="true">Enlaza Studio</p>
      <div class="pie__base"><span>{P["derechos"]}</span><span>{P["hecho"]}</span></div>
    </div>
  </footer>
  <div class="barra-wa" id="barra-wa" aria-hidden="true">
    <span><b>{T["barra_t"]}</b>{T["barra_p"]}</span>
    <a class="btn btn--verde btn--chico" href="{wa}" target="_blank" rel="noopener" tabindex="-1">{I["wa"]} WhatsApp</a>
  </div>
'''



# Íconos extra de las secciones nuevas (trazo, como los demás)
_ICO = {
    "lupa": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    "enlace": '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
}
def _ico(k):
    return _ICO.get(k) or I.get(k, "")


def _necesidad(T, rel):
    # ¿Qué quieres resolver primero?: el camino del cliente en cinco pasos; cada uno dice si lo resuelve el sistema o el estudio.
    N = T["necesidad"]
    destino = lambda d: d if d.startswith("#") else rel(d)
    pasos = "".join(f'''<li class="nec-p" style="--i:{j}">
            <a href="{destino(d)}"><span class="nec-p__ico">{_ico(ic)}</span><span class="nec-p__tipo nec-p__tipo--{tipo}">{N[tipo]}</span>
            <h3>{t}</h3><p>{p}</p><span class="nec-p__ver">{N["ver"]} {I["flecha"]}</span></a>
          </li>''' for j, (ic, t, p, tipo, d) in enumerate(N["pasos"]))
    return f'''    <section class="sec sec--clara nec" id="resolver">
      <div class="cont">
        <header class="encabezado encabezado--centro" data-revelar><p class="etq">{N["etiqueta"]}</p><h2>{N["h2"]}</h2><p>{N["p"]}</p></header>
        <ol class="nec__camino" data-revelar><span class="nec__linea" aria-hidden="true"><i></i></span>{pasos}</ol>
      </div>
    </section>
'''


def _problemas(T):
    # Problemas reales de todos los días, cada uno con lo que hace Enlaza.
    P = T["problemas"]
    tarjetas = "".join(f'<li class="prob" data-revelar style="--i:{j}"><p class="prob__q">{q}</p><p class="prob__a">{I["check"]}<span>{a}</span></p></li>'
                       for j, (q, a) in enumerate(P["lista"]))
    return f'''    <section class="sec sec--clara probs" id="problemas">
      <div class="cont">
        <header class="encabezado encabezado--partido" data-revelar><div><p class="etq">{P["etiqueta"]}</p><h2>{P["h2"]}</h2></div><p>{P["p"]}</p></header>
        <ul class="probs__grid">{tarjetas}</ul>
      </div>
    </section>
'''


def _estudio(T, rel, pre):
    # Además del sistema: páginas web, integraciones y sistemas a medida, con el caso real de Acarreos Makena.
    E = T["estudio"]
    C = E["caso"]
    servicios = "".join(f'''<article class="serv" data-revelar style="--i:{j}">
            <span class="serv__ico">{_ico(ic)}</span><p class="serv__tag">{tag}</p><h3>{t}</h3><p>{p}</p>
            <a class="serv__ver" href="{rel(k)}">{ver} {I["flecha"]}</a>
          </article>''' for j, (ic, tag, t, p, k, ver) in enumerate(E["servicios"]))
    puntos = "".join(f'<li>{I["check"]}{x}</li>' for x in C["puntos"])
    return f'''    <section class="sec sec--clara estudio" id="estudio">
      <div class="cont">
        <header class="encabezado encabezado--partido" data-revelar><div><p class="etq">{E["etiqueta"]}</p><h2>{E["h2"]}</h2></div><p>{E["p"]}</p></header>
        <div class="estudio__grid">{servicios}</div>
        <p class="estudio__precio" data-revelar>{E["precio"]}</p>
        <article class="caso-dest" data-revelar>
          <div class="caso-dest__texto">
            <p class="etq">{C["etiqueta"]}</p>
            <h3>{C["titulo"]}</h3><p class="caso-dest__sector">{C["sector"]}</p>
            <p>{C["texto"]}</p>
            <ul>{puntos}</ul>
            <div class="caso-dest__botones"><a class="btn btn--tinta" href="{rel("caso")}">{C["ver"]} {I["flecha"]}</a><a class="btn btn--claro" href="https://acarreosmakena.com/" target="_blank" rel="noopener">{C["vivo"]}</a></div>
          </div>
          <figure class="caso-dest__img"><img src="{pre}img/caso-acarreos-escritorio.webp" alt="{C["alt"]}" loading="lazy" decoding="async"></figure>
        </article>
      </div>
    </section>
'''

def pagina(T, cfg, wa_link):
    lang = T["lang"]
    pre = "../" if T["ruta"] else ""
    wa = wa_link(T["wa_msg"])
    rel = lambda k: paginas.RUTAS[lang][k].replace("en/", "", 1) if T["ruta"] else paginas.RUTAS[lang][k]
    otra = f'{pre}{T["otra_ruta"] or "./"}'
    d = cfg["dominio"]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "ProfessionalService", "@id": d + "#empresa", "name": "Enlaza Studio", "alternateName": ["EnlazaStudio", "Enlaza"], "url": d, "slogan": T["eslogan"], "description": T["descripcion"],
         "areaServed": {"@type": "Country", "name": "Panamá"}, "telephone": "+" + cfg["whatsapp"], "email": "hola@enlazastudio.com", "image": d + "img/compartir-2.jpg", "logo": d + "img/icono-512.png",
         "knowsAbout": ["Diseño de páginas web", "SEO local", "CRM para WhatsApp", "Cobranza automática", "Automatización de WhatsApp Business", "WhatsApp Business API", "Integraciones", "Google Sheets"],
         "priceRange": "$$", "address": {"@type": "PostalAddress", "addressLocality": "Ciudad de Panamá", "addressCountry": "PA"}},
        {"@type": "WebSite", "name": "Enlaza Studio", "alternateName": ["EnlazaStudio", "Enlaza", "enlazastudio.com"], "url": d, "inLanguage": ["es", "en"]}]}
    F = T["form"]
    form_cfg = json.dumps({"crm": cfg["crm"], "wa": cfg["whatsapp"], "lang": lang, "enviando": F["enviando"], "enviar": F["enviar"], "error": F["error"]},
                          ensure_ascii=False).replace("</", "<\\/")
    avisos = json.dumps(T["avisos"], ensure_ascii=False).replace("</", "<\\/")

    return (_head(T, cfg, pre, ld) + '<body>\n  <a class="saltar" href="#contenido">' + ("Saltar al contenido" if lang == "es" else "Skip to content") + "</a>\n"
            + _cabecera(T, wa, otra) + f'''
  <main id="contenido">
    <section class="hero hero--limpio">
      <div class="hero__marco">
      <canvas class="hero__red" id="red" aria-hidden="true"></canvas>
      <span class="esq esq--ai" aria-hidden="true"></span><span class="esq esq--ad" aria-hidden="true"></span>
      <div class="cont hero__texto">
        <a class="anuncio entra" style="--d:0s" href="{T["anuncio_href"]}"><span class="anuncio__tag">{T["anuncio_tag"]}</span>{T["anuncio"]} {I["flecha"]}</a>
        <h1 class="hero__h1 entra" style="--d:.04s">{T["h1_seo"]}</h1>
        <p class="hero__titular entra" style="--d:.08s">{T["h1_a"]} <br><span class="degradado escribe">{T["h1_b"]}</span></p>
        <p class="hero__lead entra" style="--d:.18s">{T["lead"]}</p>
        <div class="hero__botones entra" style="--d:.28s">
          <a class="btn btn--verde btn--grande" href="/app/#demo">{I["play"]} {T["cta_demo"]}</a>
          <a class="btn btn--claro btn--grande" href="{wa}" target="_blank" rel="noopener">{I["wa"]} {T["cta_hablar"]}</a>
        </div>
        <p class="hero__nota entra" style="--d:.36s"><i></i>{T["nota_hero"]}</p>
      </div>
      {_mascota()}
      </div>
      <div class="hero__franja" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="hero__escena">
        <canvas class="hero__luces" id="luces" aria-hidden="true"></canvas>
        <span class="esq esq--ei" aria-hidden="true"></span><span class="esq esq--ed" aria-hidden="true"></span>
        <div class="cont-ancho hero__producto entra" style="--d:.45s">
          {_panel(T)}
        </div>
      </div>
    </section>

{_necesidad(T, rel)}
{_problemas(T)}
{_historia(T)}
{_ruta(T)}
{_planes(T, wa)}
{_estudio(T, rel, pre)}
{_proceso(T)}
{_nosotros_claro(T)}
{_preguntas(T)}
{_final_y_pie(T, wa, otra, rel)}  <script>window.CONEKTRA_AVISOS = {avisos}; window.CONEKTRA_FORM = {form_cfg};</script>
  <script src="{pre}js/v3.js?v={V_JS}" defer></script>
  <script type="module" src="{pre}js/leon3d.js?v={V_JS}"></script>
</body>
</html>
''')
