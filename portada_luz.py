"""Portada «de día y de noche» (dueño, 2027-01-02), con la composición de daylightcomputer.com como referencia.

Se copió cómo está organizada y cómo se mueve; las fotos, los dibujos, los textos y el código son de Enlaza.
aplicar(RAIZ, WA) toma la portada ya armada, conserva los datos de la cabecera (título, buscadores, redes) y cambia todo lo demás.
Estilos en css/luz.css y movimiento en js/luz.js. Para probar sola: python portada_luz.py
"""
import math
import os
import re

V = "7"
WA = "https://wa.me/50765523134?text=Hola%20Enlaza%20Studio%2C%20quiero%20saber%20m%C3%A1s%20del%20sistema%20para%20mi%20empresa."

LOGO = ('<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><g transform="rotate(-30 16 16)" fill="none" stroke-width="3.5">'
        '<path d="M5.5 16a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" stroke="currentColor"/>'
        '<path d="M18.53 9.07A7 7 0 1 1 14.10 11.55" stroke="var(--verde)"/></g></svg>')

# dibujos a mano alzada: el trazo irregular lo pone el filtro #tiza
_D = {
    "chat": '<path d="M5 9h20a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H14l-6 5v-5H5a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3zM8 15h14M8 20h9M33 17h5v14h-3v4l-5-4H19"/>',
    "cobro": '<path d="M4 12h32v19H4zM4 17h32"/><circle cx="29" cy="28" r="7.500" class="tapa"/><path d="M29 23.500v9M31.500 25.500c-1-1.300-5-1.300-5 .8s5 1.200 5 3.400-4 2-5.200.6"/>',
    "caja": '<path d="M20 4l16 8v17l-16 8-16-8V12zM4 12l16 8 16-8M20 20v17M12 8l16 8v6"/>',
    "sale": '<path d="M20 25V4M12 12l8-8 8 8M5 22v13h30V22"/>',
    "traslado": '<path d="M4 13h28M25 6l7 7-7 7M36 27H8M15 20l-7 7 7 7"/>',
    "contar": '<path d="M17 9h19M17 20h19M17 31h19M4 9l3 3 6-7M4 20l3 3 6-7M4 31l3 3 6-7"/>',
    "qr": '<path d="M5 5h11v11H5zM24 5h11v11H24zM5 24h11v11H5zM9 9h3v3H9zM28 9h3v3h-3zM9 28h3v3H9zM24 24h5v5h-5zM33 24v5M29 34h6M24 34v1M35 34v1"/>',
    "pin": '<circle cx="20" cy="12" r="7"/><path d="M6 36c0-9 6-14 14-14s14 5 14 14zM15 30h.5M20 30h.5M25 30h.5"/>',
    "nube": '<path d="M12 29h17a7 7 0 0 0 1-14 10 10 0 0 0-19-1 8 8 0 0 0 1 15zM20 36V20M15 25l5-5 5 5"/>',
    "bot": '<path d="M7 14h26v19H7zM20 14V8M3 21v6M37 21v6M15 22v3M25 22v3M15 29h10"/><circle cx="20" cy="6" r="2.500"/>',
    "precio": '<path d="M5 21L21 5h13v13L18 34zM12 20l9 9M16 16l9 9"/><circle cx="28.500" cy="11.500" r="2"/>',
    "medida": '<path d="M5 29L29 5l7 7-24 24zM11 23l4 4M16 18l3 3M21 13l4 4M26 8l3 3"/>',
    "computadora": '<path d="M5 7h30v20H5zM20 27v6M12 34h16"/>',
    "celular": '<path d="M12 4h16v32H12zM17 8h6M19 32h2"/>',
    "tableta": '<path d="M7 5h26v30H7zM11 9h18v20H11zM19 32h2"/>',
    "whatsapp": '<path d="M5 35l2-8a15 15 0 1 1 6 6zM14 13c-2 2-1 6 4 11s9 6 11 4c1-2 0-3-2-4s-3 1-4 1c-2-1-5-4-5-6 0-1 2-2 1-4s-3-3-5-2z"/>',
    "web": '<circle cx="20" cy="20" r="15"/><path d="M5 20h30M20 5c8 9 8 21 0 30M20 5c-8 9-8 21 0 30"/>',
    "correo": '<path d="M4 9h32v23H4zM4 10l16 13 16-13"/>',
    "instagram": '<path d="M12 5h16a7 7 0 0 1 7 7v16a7 7 0 0 1-7 7H12a7 7 0 0 1-7-7V12a7 7 0 0 1 7-7zM29 11v.5"/><circle cx="20" cy="20" r="7"/>',
    "messenger": '<path d="M20 4c9 0 16 6 16 15s-7 15-16 15c-2 0-4 0-5-1l-6 3v-6c-3-3-5-7-5-11C4 10 11 4 20 4zM11 23l6-7 6 5 6-6"/>',
    "telegram": '<path d="M4 19L36 6l-5 28-11-8-5 7-1-11zM14 22L36 6M20 26l-6-4"/>',
}


def dibujo(k):
    return f'<svg class="tiza" viewBox="0 0 40 40" aria-hidden="true">{_D[k]}</svg>'


def _anillo(cx, cy, r0, filas, n, salto):
    """Rayitas alrededor de un centro: cada fila más larga y más separada que la anterior."""
    s = []
    for f in range(filas):
        r, largo, cuantas = r0 + f * salto, 6 + f * 1.3, n + f * 4
        fuera = []
        for i in range(cuantas):
            a = 2 * math.pi * i / cuantas + f * .21
            c, d = math.cos(a), math.sin(a)
            fuera.append(f"M{cx + c * r:.1f} {cy + d * r:.1f}L{cx + c * (r + largo):.1f} {cy + d * (r + largo):.1f}")
        s.append(f'<g class="gira g{f % 2}" style="transform-origin:{cx}px {cy}px"><path d="{"".join(fuera)}"/></g>')
    return "".join(s)


def lazo():
    """El lazo de Enlaza (dos aros enganchados) hecho de rayitas."""
    return ('<svg class="lazo" viewBox="0 0 420 300" aria-hidden="true"><g class="a1">' + _anillo(150, 172, 42, 5, 16, 20) + '</g><g class="a2">'
            + _anillo(270, 118, 42, 5, 16, 20) + '</g></svg>')


def sol():
    """Rayos dibujados alrededor del logo."""
    r = []
    for i in range(44):
        a = 2 * math.pi * i / 44
        ini, fin = 74, (150 if i % 2 else 118)
        c, d = math.cos(a), math.sin(a)
        r.append(f"M{160 + c * ini:.1f} {160 + d * ini:.1f}L{160 + c * fin:.1f} {160 + d * fin:.1f}")
    return ('<svg class="sol" viewBox="0 0 320 320" aria-hidden="true"><path class="rayos" d="' + "".join(r) + '"/>'
            '<g transform="translate(160 160) scale(4.300) translate(-16 -16) rotate(-30 16 16)" fill="none" stroke-width="3">'
            '<path d="M5.5 16a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M18.53 9.07A7 7 0 1 1 14.10 11.55"/></g></svg>')


def foto(n, alt, primera=False, tam="100vw"):
    carga = 'fetchpriority="high"' if primera else 'loading="lazy"'
    return (f'<img src="/img/luz-{n}.webp" srcset="/img/luz-{n}-960.webp 960w, /img/luz-{n}.webp 1920w" sizes="{tam}" '
            f'width="1920" height="1080" alt="{alt}" {carga} decoding="async">')


def tableta_viva():
    """La del inicio: pantallas dibujadas para leerse de lejos. De día, Inventario; de noche, Canales."""
    filas = "".join(f'<li><b>{n}</b><span>{d}</span><i style="--v:{v}%"></i></li>' for n, d, v in [
        ("Caja mediana", "alcanza 3 días", 14), ("Cinta de empaque", "alcanza 5 días", 26), ("Aceite 20W-50", "alcanza 22 días", 82)])
    return f"""<div class="tb viva" role="img" aria-label="Enlaza en una tableta: de día, el inventario; de noche, el bot contestando un chat"><div class="tb-pantalla" aria-hidden="true">
      <div class="pv dia"><header>{LOGO}<span>Inventario</span><time>9:41 a. m.</time></header>
        <h4>Buenos días.<br>Dos productos<br><em>se están acabando</em></h4><ul>{filas}</ul>
        <footer><div><small>Venta de hoy</small><strong>$891</strong></div><svg viewBox="0 0 200 70"><path class="ar" d="M2 64C30 62 44 58 62 52S98 46 116 30S160 20 190 9V70H2z"/><path d="M2 64C30 62 44 58 62 52S98 46 116 30S160 20 190 9"/><circle cx="190" cy="9" r="5"/></svg></footer></div>
      <div class="pv nit"><header>{LOGO}<span>Canales</span><time>10:42 p. m.</time></header>
        <h4>Buenas noches.<br><em>El bot sigue aquí</em></h4>
        <div class="ch"><p>¿Cuánto cobran por una mudanza?</p><p class="bo">¡Hola! ¿Desde dónde sales y para qué día?</p><p>De Betania, el viernes</p><p class="bo">Perfecto, te preparo la cotización.</p></div></div>
    </div><i class="tb-sombra"></i></div>"""



def pantalla(k):
    """Pantallas de las tarjetas: una sola idea, en grande. Datos de ejemplo."""
    def cab(s):
        return f"<header>{LOGO}<span>{s}</span></header>"
    if k == "chats":
        filas = "".join(f'<li class="{c}"><i>{n[0]}</i><b>{n}</b><time>{h}</time><span>{m}</span></li>' for n, h, m, c in [
            ("Daniela", "1:07", "Un apartamento, de Betania", "nuevo"), ("Andrés", "1:01", "¿Me mandan la cotización?", "nuevo"),
            ("Rosa", "12:40", "Ya te envié el comprobante", ""), ("Jorge", "10:44", "El domingo en la mañana", "")])
        return f'{cab("Canales")}<h4>Dos clientes <em>esperan</em></h4><ul class="li-chats">{filas}</ul>'
    if k == "cobros":
        filas = "".join(f'<li><b>{n}</b><strong>{v}</strong><span class="{c}">{e}</span></li>' for n, v, e, c in [
            ("Carlos", "$500", "Venció hace 8 días", "rojo"), ("Rosa", "$320", "Pago por confirmar", "ambar"), ("Taller Díaz", "$450", "Vence mañana", "")])
        return f'{cab("Canales")}<small>Por cobrar</small><h4 class="cifra">$1,270</h4><ul class="li-cobros">{filas}</ul>'
    barras = "".join(f'<li><strong>{v}</strong><i style="--v:{h}%" class="{c}"></i><span>{n}</span></li>' for n, v, h, c in [("Central", 420, 100, ""), ("Este", 180, 45, ""), ("Oeste", 15, 7, "ambar")])
    return f'{cab("Inventario")}<h4>Caja mediana</h4><p class="aviso">A Oeste le quedan 3 días</p><ul class="li-bodegas">{barras}</ul>'


def tableta_dibujada(k, alt):
    return f'<div class="tb viva" role="img" aria-label="{alt}"><div class="tb-pantalla" aria-hidden="true"><div class="pv t-{k}">{pantalla(k)}</div></div></div>'


def tableta_bodega():
    botones = "".join(f"<li>{dibujo(k)}<b>{t}</b></li>" for k, t in [("caja", "Recibir"), ("sale", "Despachar"), ("traslado", "Trasladar"), ("contar", "Contar")])
    return f"""<div class="tb viva ancha" role="img" aria-label="Enlaza Bodega en una tableta: recibir un traslado y los botones de todos los días"><div class="tb-pantalla" aria-hidden="true"><div class="pv t-bodega">
      <header>{LOGO}<span>Bodega Este</span><time>Rosa · Bodega</time></header>
      <div class="bd"><div><h4>Llegó un traslado<br><em>de Central</em></h4>
        <ul class="li-llego"><li><b>Batería 12 V</b><span><i>−</i>10<i>+</i></span></li><li><b>Filtro de aceite</b><span><i>−</i>24<i>+</i></span></li></ul><p class="boton">Todo llegó bien</p></div>
        <ul class="li-botones">{botones}</ul></div></div></div></div>"""


def rasgos(lista):
    return '<ul class="rasgos">' + "".join(f"<li>{dibujo(k)}<h3>{t}</h3><p>{d}</p></li>" for k, t, d in lista) + "</ul>"


APPS = [("whatsapp", "WhatsApp", ""), ("web", "Chat de tu web", ""), ("correo", "Correo", ""),
        ("computadora", "Computadora", ""), ("celular", "Celular", ""), ("tableta", "Tableta", ""),
        ("instagram", "Instagram", "pronto"), ("messenger", "Messenger", "pronto"), ("telegram", "Telegram", "pronto")]
MAS = [("chat", "Canales", "/enlaza-canales/"), ("caja", "Inventario", "/enlaza-inventario/"),
       ("precio", "Precios", "/precios/"), ("medida", "A tu medida", "/software-a-medida-panama/")]
DUDAS = [
    ("¿Puedo probarlo antes?", "Sí. Abre la demostración con datos de ejemplo, sin crear cuenta. Cuando quieras, pruebas Canales 2 días gratis, sin tarjeta.", "Ver demostración", "/app/#demo"),
    ("¿Hay contrato?", "No. Pagas mes a mes y cancelas cuando quieras. Canales empieza en $10 al mes e Inventario en $39.", "Ver precios", "/precios/"),
    ("¿Sigo usando WhatsApp en mi celular?", "Sí. Tus chats llegan al panel y siguen en la app WhatsApp Business de tu celular, con tus contactos.", "Cómo funciona", "/guias/coexistencia-whatsapp-business-api/"),
    ("¿Tengo que saber de tecnología?", "No. Se usa desde el navegador, como cualquier página. Si prefieres, te lo dejamos listo y le explicamos a tu equipo.", "Cómo trabajamos", "/como-trabajamos/"),
]
VISTAZO = [("chat", "Bandeja de equipo"), ("bot", "Bot con IA"), ("cobro", "Cotizaciones y cobros"), ("caja", "Inventario por bodega"), ("tableta", "Tableta de bodega")]

FLECHA = '<svg class="fl" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6h15M11 1l5 5-5 5"/></svg>'


def cabecera(wa):
    return f"""<header class="cb" data-tono="foto">
  <a class="cb-logo" href="/" aria-label="Enlaza Studio, inicio">{LOGO}</a>
  <nav class="cb-nav abierta" aria-label="Principal">
    <div class="cb-fila">
      <a href="/enlaza-canales/">Canales</a><a href="/enlaza-inventario/">Inventario</a><a href="/precios/">Precios</a>
      <a class="cb-entrar" href="/app/" data-entrar>Entrar</a>
      <a class="nv__crear cb-crear" href="/app/#registro">Crear cuenta</a>
      <button class="cb-menu" type="button" aria-expanded="false" aria-controls="menu" aria-label="Abrir el menú"><i></i><i></i></button>
    </div>
    <a class="cb-mas" href="{wa}" target="_blank" rel="noopener">
      <b>¿Hablamos?</b><span>Por WhatsApp, con una persona</span><span class="cb-tel">+507 6552-3134 {FLECHA}</span>
    </a>
    <svg class="sello" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="59"/><defs><path id="aro" d="M60 60m-45 0a45 45 0 1 1 90 0a45 45 0 1 1 -90 0"/></defs>
      <text><textPath href="#aro" textLength="276">HECHO EN PANAMÁ · ENLAZA STUDIO · </textPath></text>
      <g transform="translate(60 60) scale(1.900) translate(-16 -16) rotate(-30 16 16)" fill="none" stroke-width="3.5"><path d="M5.5 16a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M18.53 9.07A7 7 0 1 1 14.10 11.55"/></g></svg>
  </nav>
  <div class="cb-hoja" id="menu" hidden>
    <a href="/enlaza-canales/">Canales</a><a href="/enlaza-inventario/">Inventario</a><a href="/precios/">Precios</a><a href="/software-a-medida-panama/">A tu medida</a><a href="/contacto/">Contacto</a>
    <a href="/app/" data-entrar>Iniciar sesión</a><a class="nv__crear" href="/app/#registro">Crear cuenta</a>
  </div>
</header>"""


def cuerpo(wa):
    tarjetas = "".join(
        f'<li><a href="{u}"><div class="tj-foto {c}">{tableta_dibujada(i, a)}</div><div class="tj-pie"><h3>{t}</h3><p>{d}</p></div></a></li>'
        for c, i, a, t, d, u in [
            ("tj1", "chats", "Lista de chats en Enlaza Canales", "Chats", "Todo tu equipo contesta desde la misma bandeja", "/producto/bandeja-de-chats/"),
            ("tj2", "cobros", "Cobros pendientes en Enlaza Canales", "Cobros", "Quién te debe, desde cuándo y cuánto falta", "/producto/cotizaciones-y-cobros/"),
            ("tj3", "bodegas", "Existencias por bodega en Enlaza Inventario", "Inventario", "Cuánto hay en cada bodega y para cuántos días", "/enlaza-inventario/"),
        ])
    apps = "".join(f'<li class="{"pronto" if p else ""}"><span>{dibujo(k)}</span><small>{n}{" · pronto" if p else ""}</small></li>' for k, n, p in APPS)
    mas = "".join(f'<li><a href="{u}"><span>{dibujo(k)}</span><b>{t} {FLECHA}</b></a></li>' for k, t, u in MAS)
    dudas = "".join(
        f'<li class="dd dd{i}"><h3><i>{LOGO}</i>{p}</h3><p>{r}</p><a href="{u}"{" data-demo=canales" if "demo" in u else ""}>{a}</a></li>'
        for i, (p, r, a, u) in enumerate(DUDAS))
    vistazo = "".join(f"<li>{dibujo(k)}{t}</li>" for k, t in VISTAZO)
    return f"""<main id="contenido">
<section class="hr" aria-labelledby="titulo">
  <div class="hr-marco">
    <div class="hr-foto">{foto("mesa", "", True)}</div>
    <i class="hr-ocaso"></i>
    <div class="hr-tb">{tableta_viva()}</div>
    <i class="hr-hojas"></i>
    <div class="hr-texto">
      <h1 id="titulo">Tu empresa, desenredada</h1>
      <p>Conoce Enlaza: sistemas claros para atender, cobrar y llevar tu inventario.</p>
    </div>
    <div class="hr-demo"><h2>Pruébalo tú mismo</h2><p>Con datos de ejemplo, sin crear cuenta</p><a href="/app/#demo" data-demo="canales"><b>Canales</b><span>chats y cobros</span>{FLECHA}</a><a href="/inventario/?demo" data-demo="inventario"><b>Inventario</b><span>bodegas</span>{FLECHA}</a></div>
    <div class="hr-accion"><p>✓ Canales: 2 días gratis<span> · sin tarjeta</span></p><a class="bt nv__crear" href="/app/#registro">Crear cuenta</a></div>
  </div>
</section>

<section class="es" aria-label="Qué hace Enlaza">
 <div class="es-pin">
  <div class="fr"><div class="fr-in">
    <h2 class="letras">Tu empresa no debería depender<br> de chats perdidos y hojas de cálculo</h2>
    <h2 class="letras">Para eso existe <em>Enlaza:</em><br> sistemas que tu equipo sí usa</h2>
  </div></div>

  <div class="ri"><div class="ri-via">
    <article class="p-local">{foto("local", "Dueño de un negocio revisando una tableta en su local, de noche")}
      <div class="p-local-t"><h2>Todo lo del día, <em>a&nbsp;la&nbsp;vista</em> de tu equipo</h2>
      {rasgos([("chat", "Contesta rápido", "WhatsApp, el chat de tu web y el correo, en una sola bandeja"), ("cobro", "Cobra a tiempo", "Mira quién te debe y mándale el recordatorio"), ("caja", "Nada se pierde", "Existencias por bodega, con quién movió qué")])}</div>
    </article>

    <article class="p-tarjetas">
      <ul>{tarjetas}</ul>
      <div class="p-tarjetas-t"><h2>Vende y cobra sin perder el&nbsp;hilo</h2>
      <div><h3>Dos sistemas, a tu ritmo</h3><p>Enlaza Canales atiende a tus clientes. Enlaza Inventario cuida tu mercancía. Empieza con el que necesites hoy: cada uno funciona por su cuenta.</p></div></div>
    </article>

    <article class="p-apps"><h2>Con lo que <em>ya&nbsp;usas</em></h2><p>Tus clientes escriben por donde siempre. Tú contestas desde el equipo que tengas a mano.</p><ul>{apps}</ul></article>

    <div class="p-alta"><img src="/img/luz-entrega.webp" width="1000" height="1080" alt="Un vendedor le entrega un paquete a su cliente" loading="lazy" decoding="async"></div>

    <article class="p-lazo">{lazo()}<p>Enlaza se hace en Panamá para que cada empresa trabaje con orden, sin contratos ni enredos de tecnología.</p></article>

    <article class="p-puerta">{foto("puerta", "Encargada de bodega con una tableta en la mano")}
      <div class="p-puerta-a"><span>en la bodega {dibujo("tableta")}</span><h2>un sistema que puedes llevar <em>contigo</em></h2></div>
      <div class="p-puerta-b"><p>Recibe, cuenta y traslada desde la tableta, con botones grandes y pensados para el pasillo.</p><p>Si se va el internet, sigues trabajando: todo queda guardado y sube solo cuando vuelve la señal.</p></div>
    </article>

    <article class="p-pos"><div class="p-pos-foto"><img class="fondo" src="/img/luz-mesa.webp" width="1920" height="1080" alt="" loading="lazy">
      {tableta_bodega()}</div>
      {rasgos([("qr", "Código QR", "Uno por producto, listo para imprimir"), ("pin", "PIN por persona", "Cada quien hace solo lo que le toca"), ("nube", "Sin internet sigue", "Sube solo cuando vuelve la señal")])}
    </article>
  </div></div>

  <div class="no"><div class="no-in">
    <i class="no-verde"></i>
    <h2 class="letras no-frase">Cuando cierras el negocio,<br> Enlaza sigue abierto.</h2>
    <div class="no-manos"><img src="/img/luz-noche.webp" srcset="/img/luz-noche-960.webp 960w, /img/luz-noche.webp 1920w" sizes="115vw" width="1920" height="1080" alt="" loading="lazy">
      <div class="no-pantalla"><small>10:42 p. m.</small><p class="de">Hola, ¿a qué hora abren mañana?</p><p class="bo">¡Hola! Mañana abrimos a las 8:00 a. m. ¿Te dejo una cotización lista?</p><p class="de">Sí, por favor 🙌</p></div></div>
    <div class="no-texto"><h2>Descansa,<br> el bot contesta</h2><p>Responde a tus clientes a cualquier hora con lo que le enseñas de tu negocio. Tú entras cuando hace falta.</p></div>
  </div></div>
 </div>
</section>

<div class="os">
<section class="ms" aria-labelledby="ms-t"><div><i class="fases"></i><h2 id="ms-t">Conoce más de&nbsp;Enlaza</h2><p>Entra a cada parte y encuentra lo que tu empresa necesita.</p></div><ul>{mas}</ul></section>

<section class="du" aria-labelledby="du-t"><div class="du-fijo"><h2 id="du-t"><span class="letras">Lo que nos</span> <span class="letras">preguntan</span></h2></div><ul>{dudas}</ul>
  <p class="du-pie"><small>conexión oficial con:</small><b>WhatsApp Business de Meta</b><a href="/preguntas/">Ver todas las preguntas {FLECHA}</a></p></section>

<section class="ca">{sol()}<div><h2>Enlaza se hace<br> en Panamá</h2>
  <p>Aquí el cliente escribe por WhatsApp, paga por Yappy y pregunta si queda en la otra sucursal. Todo el mismo día, y casi siempre a la misma persona.</p>
  <p>Por eso empezamos por lo sencillo: ver quién espera respuesta, quién debe y qué falta en la bodega.</p>
  <p>Y si tu empresa trabaja distinto, hacemos el sistema a tu medida, con precio cerrado antes de empezar.</p>
  <p>Del otro lado hay una persona. Escríbenos y te contesta.</p>
  <p class="firma">El equipo de Enlaza Studio<br><a href="{wa}" target="_blank" rel="noopener">+507 6552-3134</a></p></div></section>

<section class="vi"><h2><b>ENLAZA</b> EN UN VISTAZO</h2><ul>{vistazo}</ul><a class="bt nv__crear" href="/app/#registro">Crear cuenta</a><p>Canales: 2 días gratis, sin tarjeta</p></section>
</div>
</main>"""


def pie(wa):
    def col(t, enlaces):
        return f"<div><h3>{t}</h3>" + "".join(f'<a href="{u}">{n}</a>' for n, u in enlaces) + "</div>"
    return f"""<footer class="pi">
  <div class="pi-cols">
    {col("Productos", [("Enlaza Canales", "/enlaza-canales/"), ("Enlaza Inventario", "/enlaza-inventario/"), ("Integraciones", "/integraciones/"), ("Software a medida", "/software-a-medida-panama/"), ("Páginas web", "/paginas-web-panama/"), ("Precios", "/precios/")])}
    {col("Tu negocio", [("Restaurantes", "/sistema-para-restaurantes/"), ("Tiendas y pedidos", "/pedidos-por-whatsapp/"), ("Clínicas", "/sistema-para-clinicas/"), ("Salones y barberías", "/sistema-para-salones-de-belleza/"), ("Talleres", "/sistema-para-talleres/"), ("Inmobiliarias", "/sistema-para-inmobiliarias/"), ("Mudanzas", "/sistema-para-mudanzas/"), ("Contratistas", "/sistema-para-contratistas/")])}
    {col("Aprende", [("Guías", "/guias/"), ("Preguntas", "/preguntas/"), ("Cómo trabajamos", "/como-trabajamos/"), ("Desarrolladores", "/desarrolladores/"), ("Contacto", "/contacto/")])}
    <div class="pi-quien"><h3>Quiénes somos</h3><p>Sistemas hechos para empresas de Panamá</p><a href="mailto:hola@enlazastudio.com">hola@enlazastudio.com</a><a href="{wa}" target="_blank" rel="noopener">+507 6552-3134</a>
      <span class="pi-redes"><a href="https://www.instagram.com/enlazastudio29/" target="_blank" rel="noopener">Instagram</a><a href="https://www.facebook.com/profile.php?id=61597005269786" target="_blank" rel="noopener">Facebook</a></span></div>
  </div>
  <p class="pi-fin"><span>© 2027 · Enlaza Studio · Hecho en Panamá</span><a href="/privacidad/">Privacidad</a><a href="https://enlazastudio.com/en/" hreflang="en" lang="en" data-idioma="en">English</a></p>
</footer>
<dialog class="dm" aria-label="Demostración"><div class="dm-barra"><div role="group" aria-label="Sistema"><button type="button" data-sis="canales" aria-pressed="true">Canales</button><button type="button" data-sis="inventario" aria-pressed="false">Inventario</button></div><small>Datos de ejemplo</small><button type="button" class="dm-cerrar" aria-label="Cerrar">✕</button></div><iframe title="Demostración de Enlaza"></iframe></dialog>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="tiza" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.400" xChannelSelector="R" yChannelSelector="G"/></filter></svg>"""


def pagina(html, wa=WA):
    """La portada armada → la portada nueva. Conserva <title>, descripciones, datos para buscadores e íconos."""
    cabeza = re.search(r"<head>(.*?)</head>", html, re.S).group(1)
    queda = []
    for m in re.finditer(r"<title>.*?</title>|<meta\b[^>]*>|<link\b[^>]*>|<script type=\"application/ld\+json\">.*?</script>", cabeza, re.S):
        t = m.group(0)
        if "stylesheet" in t or "theme-color" in t or "x-theme-old" in t or "color-scheme" in t or "preload" in t:
            continue
        queda.append("  " + t)
    medidor = re.search(r"<!-- Cloudflare Web Analytics -->.*?<!-- End Cloudflare Web Analytics -->", html, re.S)
    entrar = re.search(r'<script src="/js/entrar-portada\.js[^>]*></script>', html)
    return f"""<!doctype html>
<html lang="es">
<head>
{chr(10).join(queda)}
  <meta name="theme-color" content="#faf5f2">
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..600&family=Ysabeau:ital,wght@0,300..500;1,300..400&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/luz.css?v={V}">
  <script>document.documentElement.classList.add('js')</script>
</head>
<body>
<a class="salto" href="#contenido">Ir al contenido</a>
<canvas class="sombras" aria-hidden="true"></canvas>
{cabecera(wa)}
{cuerpo(wa)}
{pie(wa)}
<script src="/js/luz.js?v={V}" defer></script>
{entrar.group(0) if entrar else ""}
{medidor.group(0) if medidor else ""}
</body>
</html>
"""


def aplicar(raiz, wa=WA):
    ruta = os.path.join(raiz, "index.html")
    with open(ruta, encoding="utf-8") as f:
        html = f.read()
    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        f.write(pagina(html, wa))


if __name__ == "__main__":
    import subprocess
    aqui = os.path.dirname(os.path.abspath(__file__))
    # siempre parte de la portada publicada, para poder repetirlo
    antes = subprocess.run(["git", "show", "origin/main:index.html"], cwd=aqui, capture_output=True, check=True).stdout.decode("utf-8")
    with open(os.path.join(aqui, "index.html"), "w", encoding="utf-8", newline="\n") as f:
        f.write(pagina(antes))
    print("ok portada de día y de noche")
