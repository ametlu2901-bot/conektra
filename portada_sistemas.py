"""Portada con los dos sistemas de Enlaza Studio (dic 2026): Enlaza Canales (automatizaciones) y Enlaza Cuentas (contabilidad).

Es la última capa de la portada (la llama portada_principal.aplicar): cambia el inicio (texto y pestañas con los dos
sistemas), marca las secciones de canales como suyas, agrega la sección de Enlaza Cuentas, y pone los dos sistemas en
precios, preguntas, el cierre, el pie y el menú. No inventa precios: Enlaza Cuentas no tiene planes publicados.
"""
import re

WA = "https://wa.me/50765523134?text="
WA_CUENTAS = WA + "Hola%20Enlaza%20Studio%2C%20quiero%20saber%20m%C3%A1s%20de%20Enlaza%20Cuentas%20para%20mi%20negocio."
DEMO_CUENTAS = "/cuentas/#demo"


def _svg(cuerpo, extra=""):
    return ('<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true"{extra}>{cuerpo}</svg>')


def _badge(cx, cy, color, inner):
    return f'<circle cx="{cx}" cy="{cy}" r="6" fill="{color}" stroke="none"/>{inner}'


ICO_LIBRO = _svg('<rect x="6" y="5" width="19" height="24" rx="4" fill="currentColor" fill-opacity=".16"/>'
                 '<path d="M10.5 12h10M10.5 16.5h10M10.5 21h6"/>'
                 + _badge(26, 25, "#7c3aed", '<path d="m26 21.8.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" fill="#fff" stroke="none"/>'))
ICO = {
    "banco": _svg('<path d="M5 13.5 16 6.5l11 7H5Z" fill="currentColor" fill-opacity=".2"/>'
                  '<path d="M8.5 14v9M13.5 14v9M18.5 14v9M23.5 14v9M5.5 25h19"/>'
                  + _badge(27, 25, "#16a35c", '<path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/>')),
    "itbms": _svg('<rect x="5.5" y="5" width="21" height="24" rx="4" fill="currentColor" fill-opacity=".16"/>'
                  '<path d="M10.5 12h11M10.5 17h11M10.5 22h5"/>'
                  + _badge(27, 25, "#7c3aed", '<path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/>')),
    "planilla": _svg('<circle cx="13" cy="12" r="4.5" fill="currentColor" fill-opacity=".18"/>'
                     '<path d="M5.5 26.5c.9-4.5 3.8-6.8 7.5-6.8s6.6 2.3 7.5 6.8"/>'
                     + _badge(27, 25, "#16a35c", '<path d="M24.5 25h5M27 22.5v5" stroke="#fff" stroke-width="1.6"/>')),
    "inventario": _svg('<path d="M5 11.5 16.5 6 28 11.5v12L16.5 29 5 23.5Z" fill="currentColor" fill-opacity=".16"/>'
                       '<path d="M5 11.5 16.5 17 28 11.5M16.5 17v12"/>'
                       + _badge(27, 25, "#d97706", '<path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/>')),
    "libros": ICO_LIBRO,
    "equipo": _svg('<circle cx="12" cy="13" r="4" fill="currentColor" fill-opacity=".18"/>'
                   '<circle cx="23" cy="11.5" r="3" fill="currentColor" fill-opacity=".12"/>'
                   '<path d="M5 26c.7-4 3.4-6.2 7-6.2s6.3 2.2 7 6.2M20 19c3-.5 6 1.2 7 5"/>'
                   + _badge(27, 25, "#7c3aed", '<path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/>')),
    "chispa": _svg('<path d="M16 5l2.4 6.2L24.6 13.6l-6.2 2.4L16 22.2l-2.4-6.2-6.2-2.4 6.2-2.4Z" fill="currentColor" fill-opacity=".2"/>'
                   + _badge(27, 25, "#7c3aed", '<path d="m27 22 .7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" fill="#fff" stroke="none"/>')),
    "correo": _svg('<rect x="5" y="8" width="23" height="17" rx="4" fill="currentColor" fill-opacity=".16"/>'
                   '<path d="m6.5 10.5 10 7.5 10-7.5"/>'
                   + _badge(27, 25, "#16a35c", '<path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/>')),
    "ojo": _svg('<path d="M4.5 17.5S9 9.5 17 9.5s12.5 8 12.5 8-4.5 8-12.5 8-12.5-8-12.5-8Z" fill="currentColor" fill-opacity=".14"/>'
                '<circle cx="17" cy="17.5" r="3.6" fill="currentColor" fill-opacity=".3"/>'
                + _badge(27, 25, "#7c3aed", '<path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/>')),
    "orden": _svg('<rect x="5" y="6" width="10" height="10" rx="2.5" fill="currentColor" fill-opacity=".18"/>'
                  '<rect x="19" y="6" width="10" height="10" rx="2.5" fill="currentColor" fill-opacity=".18"/>'
                  '<rect x="5" y="20" width="10" height="10" rx="2.5" fill="currentColor" fill-opacity=".18"/>'
                  + _badge(26, 25, "#16a35c", '<path d="m23.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/>')),
}


def _rep(html, viejo, nuevo, cuenta=1):
    if viejo not in html:
        raise ValueError("portada_sistemas: no se encontró «%s»" % viejo[:70])
    return html.replace(viejo, nuevo, cuenta)


def _hero(html):
    i = html.index('<section class="w hero hero--portada"')
    f = html.index("</section>", i) + len("</section>")
    hero = html[i:f]
    hero = _rep(hero, '<p class="hero__eyebrow">Atención, ventas y contabilidad, mejor conectadas · Panamá</p>',
                '<p class="hero__eyebrow">Dos sistemas, una cuenta</p>')
    hero = re.sub(r'<h1 class="hero__title" id="portada-titulo">.*?</h1>',
                  '<h1 class="hero__title hero__title--dos" id="portada-titulo">Tus ventas y <br>tus cuentas, <em>sin perder el hilo.</em></h1>', hero, count=1, flags=re.S)
    hero = re.sub(r'<p class="hero__sub">.*?</p>',
                  '<p class="hero__sub"><b>Enlaza Canales</b> atiende, cotiza y cobra por WhatsApp. '
                  '<b>Enlaza Cuentas</b> lleva tu contabilidad con IA y cuadra tu banco. Usas uno o los dos, con una sola cuenta.</p>', hero, count=1, flags=re.S)
    hero = _rep(hero, '<a class="btn btn--o hero__servicios" href="#servicios">Ver soluciones <span aria-hidden="true">↓</span></a>',
                '<a class="btn btn--o hero__servicios" href="#servicios">Conocer los dos sistemas <span aria-hidden="true">↓</span></a>')
    hero = re.sub(r'<div class="hero__chips">.*?</div>',
                  lambda m: '<div class="hero__chips">' + re.search(r'<span class="sello">.*?</span>', m.group(0), re.S).group(0) + '</div>',
                  hero, count=1, flags=re.S)
    hero = re.sub(r'<p class="hero__real">.*?</p>', '', hero, count=1, flags=re.S)
    # CTA principal primero (Enlaza Cuentas, abierto hoy) y secundario outline (Enlaza Canales)
    flecha = re.search(r'(<a class="btn btn--v btn--real" href="/app/#registro" data-real><span>)Probar 1 día gratis(</span> (<svg.*?</svg>)</a>)', hero, re.S)
    hero = re.sub(r'<div class="hero__btns">.*?</div>',
                  '<div class="hero__btns hero__btns--dos">'
                  f'<a class="btn btn--real btn--real-cuentas" href="/cuentas/#registro" data-real><span>Probar Enlaza Cuentas</span> {flecha.group(3)}</a>'
                  f'<a class="btn btn--o btn--real" href="/app/#registro" data-real><span>Probar Enlaza Canales</span> {flecha.group(3)}</a></div>'
                  '<a class="hero__conocer" href="#servicios">o conoce los dos sistemas <span aria-hidden="true">↓</span></a>', hero, count=1, flags=re.S)
    # las tres marcas de abajo en una sola línea limpia
    hero = re.sub(r'<p class="hero__nota">.*?</p>',
                  '<p class="hero__nota hero__nota--dos"><span><i>✓</i>WhatsApp oficial</span>'
                  '<span><i>✓</i>Facturas con IA</span><span><i>✓</i>7 días gratis sin tarjeta</span></p>', hero, count=1, flags=re.S)
    # a la derecha: dos pestañas sin etiqueta intermedia redundante y barra compacta
    v0 = hero.index('<div class="hero__visual">')
    v1 = hero.rindex("</div>", v0, hero.rindex("</section>"))
    canales = hero[v0 + len('<div class="hero__visual">'):v1]
    canales = re.sub(r'<div class="hero__visual-label">.*?</div>\s*', '', canales, count=1, flags=re.S)
    canales = canales.replace('<span class="demo-vivo__vivo"><i></i>Demostración en vivo</span><span class="demo-vivo__txt">Datos de ejemplo: toca lo que quieras, nada se guarda.</span>',
                              '<span class="demo-vivo__vivo"><i></i>Demo en vivo</span><span class="demo-vivo__txt">Datos de ejemplo</span>', 1)
    cuentas = f"""
        <div class="hero-cuentas">
          <div class="hero-cuentas__barra"><span class="demo-vivo__pts" aria-hidden="true"><i></i><i></i><i></i></span><span class="hero-cuentas__vivo"><i></i>Demo en vivo</span><span class="demo-vivo__txt">Datos de ejemplo</span></div>
          <img class="hero-cuentas__img" src="/img/cuentas-resumen-1440.webp" alt="Resumen de Enlaza Cuentas: tareas pendientes, dinero libre y cómo va el mes de una panadería de ejemplo" width="1440" height="883" loading="lazy">
          <div class="hero-cuentas__velo"><a class="btn hero-cuentas__btn" href="{DEMO_CUENTAS}">Probar demostración <span aria-hidden="true">→</span></a></div>
        </div>
        <p class="hero__visual-help">La IA lee lo que llega a tu correo de facturas y lo pone en su sección; tú solo miras lo dudoso.</p>"""
    visual = f"""<div class="hero__visual">
      <div class="hero-tabs" role="tablist" aria-label="Los dos sistemas">
        <button type="button" role="tab" id="tab-canales" aria-controls="panel-canales" aria-selected="true" data-sistema="canales"><i></i>Enlaza Canales</button>
        <button type="button" role="tab" id="tab-cuentas" aria-controls="panel-cuentas" aria-selected="false" tabindex="-1" data-sistema="cuentas"><i></i>Enlaza Cuentas <b>Nuevo</b></button>
      </div>
      <div class="hero-panel" role="tabpanel" id="panel-canales" aria-labelledby="tab-canales">{canales}</div>
      <div class="hero-panel" role="tabpanel" id="panel-cuentas" aria-labelledby="tab-cuentas" hidden>{cuentas}
      </div>
    </div>"""
    hero = hero[:v0] + visual + hero[v1 + len("</div>"):]
    return html[:i] + hero + html[f:]


SECCION_CUENTAS = f"""
  <section class="w sec cuentas-sec" id="cuentas" aria-labelledby="cuentas-titulo">
    <div class="sec__cab">
      <span class="etiqueta etiqueta--vio">{ICO_LIBRO} Enlaza Cuentas · contabilidad</span>
      <h2 id="cuentas-titulo">Tu contabilidad, cuadrada y al día</h2>
      <p>La IA lee lo que te llega y lo pone donde va. Tú solo miras lo dudoso.</p>
    </div>
    <ol class="cuentas-flujo">
      <li><span class="cuentas-flujo__ico">{ICO["correo"]}<b>1</b></span><span><strong>Llega</strong><small>Facturas, extractos y comprobantes, por correo o subidos</small></span></li>
      <li><span class="cuentas-flujo__ico">{ICO["chispa"]}<b>2</b></span><span><strong>La IA ve qué es</strong><small>Y lo compara con tus proveedores y tu banco</small></span></li>
      <li><span class="cuentas-flujo__ico">{ICO["orden"]}<b>3</b></span><span><strong>Lo pone en su sección</strong><small>Y te avisa; lo dudoso queda para que lo mires</small></span></li>
    </ol>
    <div class="cuentas-dos">
      <div class="cuentas-avisos" aria-hidden="true">
        <div class="cuentas-avisos__cab"><b>Lo que llegó hoy</b><span>4 nuevos</span></div>
        <div class="cuentas-aviso"><i class="cuentas-aviso__ic">{ICO["itbms"]}</i><span><b>Factura de la luz · $107.00</b><small><em class="ok">En Gastos</em> Servicios · cuadró con el banco</small></span></div>
        <div class="cuentas-aviso"><i class="cuentas-aviso__ic">{ICO["banco"]}</i><span><b>Extracto del banco</b><small><em class="ok">Cargado en Banco</em> 24 movimientos nuevos</small></span></div>
        <div class="cuentas-aviso"><i class="cuentas-aviso__ic">{ICO["correo"]}</i><span><b>Pago de un cliente · $640.00</b><small><em class="ok">Cobrado</em> Aplicado a su factura</small></span></div>
        <div class="cuentas-aviso cuentas-aviso--revisar"><i class="cuentas-aviso__ic">{ICO["ojo"]}</i><span><b>Nota de crédito · $20.00</b><small><em class="rev">Para revisar</em> ¿A qué factura se aplica?</small></span></div>
      </div>
      <ul class="cuentas-lista">
        <li><span>{ICO["banco"]}</span><b>El banco cuadra solo</b><small>Cada movimiento con su venta, cobro, gasto o pago.</small></li>
        <li><span>{ICO["itbms"]}</span><b>El ITBMS del mes</b><small>Por tasa, con retenciones y el informe de compras.</small></li>
        <li><span>{ICO["planilla"]}</span><b>Planilla de Panamá</b><small>Quincenas, décimo, seguro social, ISR y prestaciones.</small></li>
        <li><span>{ICO["inventario"]}</span><b>Inventario</b><small>El conteo del mes ajusta tu costo de ventas.</small></li>
        <li><span>{ICO["libros"]}</span><b>Libros para tu contador</b><small>Diario, mayor, estados financieros y cierre del mes.</small></li>
        <li><span>{ICO["equipo"]}</span><b>Tu equipo, con su rol</b><small>Tu contador, quien registra y quien solo mira.</small></li>
      </ul>
    </div>
    <div class="cuentas-asis">
      <span class="cuentas-asis__ico">{ICO["chispa"]}</span>
      <p><b>Y un asistente con IA que conoce tu contabilidad.</b> Pregúntale cómo vas o qué te falta, y registra contigo; siempre te pregunta antes. Viene en todos los planes: básica en Esencial, intermedia en Negocio y la más avanzada en Completo.</p>
      <div class="cuentas-asis__acc"><a class="btn cuentas-asis__btn" href="{DEMO_CUENTAS}">Ver la demostración <span aria-hidden="true">→</span></a><a class="cuentas-asis__sec" href="{WA_CUENTAS}" target="_blank" rel="noopener">Escríbenos</a></div>
    </div>
  </section>
"""

def _wa_plan(plan):
    return WA + ("Hola%20Enlaza%20Studio%2C%20quiero%20Enlaza%20Cuentas%2C%20plan%20" + plan + ".")


PLANES_CUENTAS = f"""
    <div class="planes">
      <div class="plan"><h3>Esencial</h3><p>Para llevar tus ventas, gastos y banco en orden.</p><div class="plan__precio">$19<small>/mes</small></div><p class="plan__itbms">200 documentos leídos al mes</p>
        <ul><li>Ventas y gastos</li><li>Bandeja: la IA lee tus facturas (200 documentos al mes)</li><li>Banco que cuadra solo</li><li>ITBMS del mes</li><li>Asistente con IA básica (150 preguntas al mes)</li><li class="no">Planilla</li></ul>
        <a class="btn btn--o" href="{_wa_plan('Esencial')}" target="_blank" rel="noopener">Quiero este plan</a></div>
      <div class="plan plan--dest plan--cuentas"><span class="plan__tag">Recomendado</span><h3>Negocio</h3><p>Para llevar toda la contabilidad junto con tu contador.</p><div class="plan__precio">$49<small>/mes</small></div><p class="plan__itbms">300 documentos leídos al mes</p>
        <ul><li>Todo lo de Esencial</li><li>La IA lee 300 documentos al mes</li><li>Planilla de Panamá</li><li>Inventario, proveedores y clientes a crédito</li><li>Acceso para tu contador y roles</li><li>Asistente con IA intermedia (250 preguntas al mes)</li></ul>
        <a class="btn btn--cuentas" href="{_wa_plan('Negocio')}" target="_blank" rel="noopener">Quiero este plan</a></div>
      <div class="plan"><h3>Completo</h3><p>Con la IA más avanzada y todo armado desde el inicio.</p><div class="plan__precio">$99<small>/mes</small></div><p class="plan__itbms">400 documentos leídos al mes</p>
        <ul><li>Todo lo de Negocio</li><li>La IA lee 400 documentos al mes</li><li>Asistente con la IA más avanzada (280 preguntas al mes)</li><li>Te lo dejamos todo armado: saldos iniciales, banco y correo</li></ul>
        <a class="btn btn--o" href="{_wa_plan('Completo')}" target="_blank" rel="noopener">Quiero este plan</a></div>
    </div>
    <p class="nota">Usas Enlaza Cuentas solo o junto con Enlaza Canales, con la misma cuenta. <a href="{DEMO_CUENTAS}">Ver la demostración</a></p>"""


def _wa_paquete(plan):
    return WA + ("Hola%20Enlaza%20Studio%2C%20quiero%20el%20paquete%20" + plan + "%20con%20los%20dos%20sistemas.")


# paquetes con los dos sistemas: $35 / $75 / $145 + ITBMS (~20 % menos que por separado). Negocio y Acompañado subieron el
# 2026-12-22 junto con los precios de Enlaza Cuentas ($49 y $99)
PLANES_COMBO = f"""
    <div class="planes">
      <div class="plan plan--combo"><h3>Inicial</h3><p>Enlaza Canales Inicial + Enlaza Cuentas Esencial.</p><div class="plan__precio">$35<small>/mes</small></div><p class="plan__itbms"><b class="plan__ahorro">Ahorras $9 al mes</b></p>
        <ul><li>Bandeja de WhatsApp, bot con menú, cotizaciones y cobros</li><li>Ventas, gastos, banco que cuadra solo e ITBMS</li><li>La IA lee tus facturas (200 documentos al mes)</li><li>Asistente con IA básica en tu contabilidad</li></ul>
        <a class="btn btn--o" href="{_wa_paquete('Inicial')}" target="_blank" rel="noopener">Quiero este paquete</a></div>
      <div class="plan plan--dest plan--combo plan--combo-dest"><span class="plan__tag">Recomendado</span><h3>Negocio</h3><p>Enlaza Canales Negocio + Enlaza Cuentas Negocio.</p><div class="plan__precio">$75<small>/mes</small></div><p class="plan__itbms"><b class="plan__ahorro">Ahorras $23 al mes</b></p>
        <ul><li>Todo lo de Inicial</li><li>Bot con IA: 3,000 respuestas al mes y recordatorios de pago</li><li>Planilla, inventario y acceso para tu contador</li><li>La IA lee 300 documentos al mes</li><li>Asistente con IA intermedia</li></ul>
        <a class="btn btn--combo" href="{_wa_paquete('Negocio')}" target="_blank" rel="noopener">Quiero este paquete</a></div>
      <div class="plan plan--combo"><h3>Acompañado</h3><p>Enlaza Canales Acompañado + Enlaza Cuentas Completo.</p><div class="plan__precio">$145<small>/mes</small></div><p class="plan__itbms"><b class="plan__ahorro">Ahorras $43 al mes</b></p>
        <ul><li>Todo lo de Negocio</li><li>Bot con IA: 10,000 respuestas al mes (2,000 con IA avanzada) y correo del negocio como chat</li><li>La IA lee 400 documentos al mes</li><li>Asistente con la IA más avanzada en tu contabilidad</li><li>Te dejamos los dos sistemas armados</li></ul>
        <a class="btn btn--o" href="{_wa_paquete('Acompañado')}" target="_blank" rel="noopener">Quiero este paquete</a></div>
    </div>
    <p class="nota">El ahorro es contra pagar los dos sistemas por separado. Los mensajes que WhatsApp cobra aparte se pagan directo a Meta.</p>"""


RAZONES = f"""<section class="w sec razones3" aria-labelledby="razones-titulo">
    <div class="sec__cab"><h2 id="razones-titulo">Hecho para cómo trabaja tu negocio</h2><p>No es un sistema de afuera adaptado a la fuerza: lo hicimos aquí, para negocios como el tuyo.</p></div>
    <div class="razones3__grid">
      <article class="r3 r3--panama">
        <span class="r3__sello"><svg class="r3__bandera" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/><rect x="15" width="15" height="10" fill="#d21034"/><rect y="10" width="15" height="10" fill="#005293"/><path d="M7.5 2.2l.95 2.9h3.05l-2.47 1.8.94 2.9-2.47-1.8-2.47 1.8.94-2.9-2.47-1.8h3.05z" fill="#005293"/><path d="M22.5 12.2l.95 2.9h3.05l-2.47 1.8.94 2.9-2.47-1.8-2.47 1.8.94-2.9-2.47-1.8h3.05z" fill="#d21034"/></svg>Hecho en Panamá</span>
        <div class="r3__flotan" aria-hidden="true">
          <div class="r3__flota r3__flota--1"><i class="r3__flota-ic">{ICO["banco"]}</i><span><b>Yappy recibido</b><small>Hace 2 min</small></span><em>+$45.00</em></div>
          <div class="r3__flota r3__flota--2"><i class="r3__flota-ic r3__flota-ic--vio">{ICO["itbms"]}</i><span><b>ITBMS de diciembre</b><small>Listo para declarar</small></span><em class="r3__ok">✓</em></div>
          <div class="r3__flota r3__flota--3"><i class="r3__flota-ic">{ICO["planilla"]}</i><span><b>Planilla 1.ª quincena</b><small>CSS y ISR calculados</small></span><em class="r3__ok">✓</em></div>
        </div>
        <h3>Habla el idioma de tu negocio</h3>
        <p>Yappy, ACH, el ITBMS, la planilla de la CSS y los precios en dólares ya vienen incluidos. No tienes que adaptar nada.</p>
        <i class="r3__brillo" aria-hidden="true"></i>
      </article>
      <article class="r3 r3--dos">
        <div><span class="r3__ico r3__ico--mixto">{_svg('<rect x="5" y="7" width="10" height="20" rx="3" fill="currentColor" fill-opacity=".22"/><rect x="19" y="7" width="10" height="20" rx="3" fill="currentColor" fill-opacity=".22"/><path d="M15 17h4"/>')}</span>
        <h3>Crece a tu ritmo</h3>
        <p>Empieza atendiendo mejor a tus clientes o poniendo tus cuentas en orden. Cuando quieras, sumas el otro sistema sin empezar de cero: es la misma cuenta.</p></div>
        <div class="r3__union" aria-hidden="true"><span class="r3__pildora r3__pildora--canales"><i></i>Enlaza Canales</span><b>+</b><span class="r3__pildora r3__pildora--cuentas"><i></i>Enlaza Cuentas</span></div>
      </article>
      <article class="r3 r3--seguro">
        <span class="r3__ico r3__ico--vio">{_svg('<path d="M16 5 6.5 9v7c0 6 4 10.6 9.5 12 5.5-1.4 9.5-6 9.5-12V9L16 5Z" fill="currentColor" fill-opacity=".2"/>' + _badge(27, 25, "#16a35c", '<path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/>'))}</span>
        <h3>Tu información, en buenas manos</h3>
        <ul class="r3__sellos"><li>✓ Conexión oficial de WhatsApp, de Meta</li><li>✓ Solo tú y tu equipo ven tus datos</li><li>✓ Cada cambio queda registrado</li><li>✓ Tus datos son tuyos: los descargas cuando quieras</li></ul>
      </article>
      <article class="r3 r3--persona">
        <span class="r3__ico">{_svg('<path d="M6.5 20v-3a9.5 9.5 0 0 1 19 0v3" fill="currentColor" fill-opacity=".14"/><rect x="5" y="19" width="5.5" height="8.5" rx="2" fill="currentColor" fill-opacity=".24"/><rect x="21.5" y="19" width="5.5" height="8.5" rx="2" fill="currentColor" fill-opacity=".24"/>' + _badge(27, 25, "#0284c7", '<path d="M24.8 25h4.4" stroke="#fff" stroke-width="1.7"/>'))}</span>
        <h3>Personas reales detrás</h3>
        <p>¿Una duda? Nos escribes por WhatsApp y te responde alguien de nuestro equipo, no un robot.</p>
        <div class="r3__chat" aria-hidden="true"><span class="r3__burbuja r3__burbuja--yo">¿Cómo conecto mi correo de facturas?</span><span class="r3__burbuja">¡Claro! Te guío paso a paso 👋</span></div>
      </article>
    </div>
  </section>"""


PREGUNTAS = """<details><summary>¿Tengo que usar los dos sistemas?</summary><p>No. Usas Enlaza Canales, Enlaza Cuentas o los dos, con la misma cuenta. Si los tomas juntos, en un paquete pagas menos que por separado.</p></details>
      <details><summary>¿Enlaza Cuentas reemplaza a mi contador?</summary><p>No: le facilita el trabajo. Tu contador entra con su propio acceso, ve tus libros, tus estados y tus impuestos, y cierra el mes contigo.</p></details>
      <details><summary>¿Cómo llegan mis facturas a Enlaza Cuentas?</summary><p>Las reenvías a tu correo de facturas o las subes (PDF, foto, Word o Excel). La IA las lee, las compara con lo que ya tienes y registra lo que está claro; lo dudoso queda para que lo revises.</p></details>
      """

ITEM_MENU = (f'<a class="mn__i" href="/#cuentas"><span class="ico-l" aria-hidden="true">{ICO_LIBRO}</span>'
             '<span><b>Enlaza Cuentas <em class="mn__nuevo">Nuevo</em></b><small>Tu contabilidad con IA, cuadrada y al día</small></span></a>')


PLAN_BASICO = ('<div class="plan"><h3>Básico</h3><p>Un menú que contesta solo las preguntas de siempre.</p><div class="plan__precio">$10<small>/mes</small></div>\n'
               '        <p class="plan__nivel plan__nivel--1"><span aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>Bot con menú</b></p>'
               '<ul><li>Bandeja de WhatsApp</li><li>Bot programable: respuestas sin límite al mes</li><li class="no">Bot con IA</li><li class="no">Cotizaciones y cobros</li><li class="no">Recordatorios de pago</li></ul>\n'
               '        <a class="btn btn--o" href="/app/#registro">Probar gratis</a><a class="btn btn--yappy" href="/pagar/?plan=basico">Pagar ahora</a></div>\n      ')


def aplicar(html):
    html = _hero(html)
    # las secciones de canales: que se note de qué sistema son
    for viejo, nuevo in (("</svg> Del chat al pago</span>", "</svg> Enlaza Canales · del chat al pago</span>"),
                         ("</svg> Canales</span>", "</svg> Enlaza Canales · canales</span>"),
                         ("</svg> Bot con IA</span>", "</svg> Enlaza Canales · bot con IA</span>"),
                         ("</svg> Prueba gratis</span>", "</svg> Enlaza Canales · prueba gratis</span>"),
                         ("</svg> Precios</span>", "</svg> Precios</span>")):
        html = _rep(html, viejo, nuevo)
    # canales: los estados como etiquetas de color
    html = html.replace("<small>Próximamente</small>", '<small><em class="cn-estado cn-estado--pronto">Próximamente</em></small>')
    html = html.replace("<small>Disponible · plan Acompañado</small>", '<small><em class="cn-estado cn-estado--ok">Disponible</em> plan Acompañado</small>')
    # «del chat al pago»: pasos numerados y avisos flotando en el recuadro
    for n, txt in ((1, "<b>Atiende:"), (2, "<b>Cotiza:"), (3, "<b>Cobra:")):
        html = _rep(html, txt, f'<i class="tab__n">{n}</i>' + txt)
    # cada pantalla con sus propios avisos (cambian con la pestaña)
    avisos = {
        0: ('<i>✓</i>El bot respondió en 1 min', '<i class="vista__chip-pt"></i>Ficha de María: 3 pedidos'),
        1: ('<i class="vista__chip-wa"></i>Enviada por WhatsApp · 10:12', '<i class="vista__chip-pt"></i>Te avisa cuando la acepten'),
        2: ('<i class="vista__chip-pt"></i>Recordatorio enviado a María', '<i>✓</i>Luis pagó $230 por Yappy'),
    }
    for n, (uno, dos) in avisos.items():
        marca = f'id="vp-{n}" role="tabpanel" aria-labelledby="tab-{n}">'
        k = html.index(marca) + len(marca)
        html = html[:k] + (f'<span class="vista__chip vista__chip--1" aria-hidden="true">{uno}</span>'
                           f'<span class="vista__chip vista__chip--2" aria-hidden="true">{dos}</span>') + html[k:]
    # la sección de Enlaza Cuentas, después de las de canales y antes de la prueba
    html = _rep(html, '<section class="w sec" id="prueba">', SECCION_CUENTAS + '  <section class="w sec" id="prueba">')
    # «Prueba gratis»: línea de tiempo 0 h -> 24 h + relato tipográfico + recibo vivo del día (sin 4 cajitas)
    p0 = html.index('<section class="w sec" id="prueba">')
    p1 = html.index('</section>', p0) + len('</section>')
    etq_prueba = re.search(r'<span class="etiqueta">.*?Prueba gratis</span>', html[p0:p1], re.S)
    ico_prueba = re.search(r'<svg.*?</svg>', etq_prueba.group(0), re.S).group(0) if etq_prueba else ICO_LIBRO
    flecha_p = re.search(r'<a class="btn btn--v btn--real" href="/app/#registro" data-real><span>[^<]*</span> (<svg.*?</svg>)</a>', html, re.S)
    flecha_svg = flecha_p.group(1) if flecha_p else '→'
    prueba_nueva = f"""<section class="w sec" id="prueba">
    <div class="sec__cab">
      <span class="etiqueta">{ico_prueba} Enlaza Canales · prueba gratis</span>
      <h2 class="pr2__h2">Pruébalo un día<br>con tus clientes de verdad</h2>
      <p>Las 24 horas cuentan desde que conectas WhatsApp o el chat de tu página, no desde que creas la cuenta.</p>
    </div>

    <div class="pr2" data-pr2>
      <div class="pr2-rail" role="tablist" aria-label="Recorrido de tu prueba de 24 horas">
        <div class="pr2-rail__track" aria-hidden="true"><i class="pr2-rail__fill"></i></div>
        <button type="button" class="pr2-node activa" role="tab" aria-selected="true" data-pr2-step="0">
          <span class="pr2-node__dot"></span>
          <span class="pr2-node__meta"><em>00:00 h</em><b>Arma tu bot</b></span>
          <small class="pr2-node__toast">Bot activado</small>
        </button>
        <button type="button" class="pr2-node" role="tab" aria-selected="false" tabindex="-1" data-pr2-step="1">
          <span class="pr2-node__dot"></span>
          <span class="pr2-node__meta"><em>09:30 h</em><b>Atiende y cotiza</b></span>
          <small class="pr2-node__toast">3 cotizaciones enviadas</small>
        </button>
        <button type="button" class="pr2-node" role="tab" aria-selected="false" tabindex="-1" data-pr2-step="2">
          <span class="pr2-node__dot"></span>
          <span class="pr2-node__meta"><em>18:00 h</em><b>Cobra sin perseguir</b></span>
          <small class="pr2-node__toast">$85 por Yappy</small>
        </button>
        <button type="button" class="pr2-node" role="tab" aria-selected="false" tabindex="-1" data-pr2-step="3">
          <span class="pr2-node__dot"></span>
          <span class="pr2-node__meta"><em>24:00 h</em><b>Tú decides</b></span>
          <small class="pr2-node__toast">Sin cargo automático</small>
        </button>
      </div>

      <div class="pr2-stage">
        <div class="pr2-story">
          <div class="pr2-compare" role="group" aria-label="Comparar antes y después de Enlaza">
            <button type="button" class="pr2-cmp activa" aria-pressed="true" data-pr2-mode="despues">Con Enlaza (24 h)</button>
            <button type="button" class="pr2-cmp" aria-pressed="false" data-pr2-mode="antes">Antes, sin sistema</button>
          </div>

          <div class="pr2-copy" data-pr2-copy>
            <p class="pr2-kicker" data-pr2-hora>00:00 h · En 10 minutos</p>
            <h3 data-pr2-titulo>Conectas tu canal y activas tu bot</h3>
            <p class="pr2-desc" data-pr2-desc>Conectas tu WhatsApp Business o el chat de tu página, cargas tus precios y respuestas frecuentes, y el bot empieza a responder al instante.</p>
            <div class="pr2-live" data-pr2-chip><i></i><span>Bot activado en WhatsApp</span></div>
          </div>

          <div class="pr2-actions">
            <a class="btn btn--v btn--real" href="/app/#registro" data-real><span>Probar 1 día gratis</span> {flecha_svg}</a>
            <small class="pr2-actions__note">Sin tarjeta · Si no sigues, tu cuenta se pausa y tus datos quedan guardados</small>
          </div>
        </div>

        <div class="pr2-recibo" data-pr2-recibo>
          <div class="pr2-recibo__cab">
            <span class="pr2-recibo__tit"><i class="pr2-recibo__led" aria-hidden="true"></i><b data-pr2-rcab>Resumen de tu primer día</b></span>
            <span class="pr2-recibo__reloj" data-pr2-reloj>00:00 h</span>
          </div>

          <div class="pr2-recibo__rows" data-pr2-rows>
            <button type="button" class="pr2-row activa" data-pr2-step="0">
              <span class="pr2-row__h">00:00</span>
              <span class="pr2-row__tx"><b>WhatsApp y saludo listos</b><small>Bot programable o con IA activo</small></span>
              <em class="pr2-tag pr2-tag--ok">Activo</em>
            </button>
            <button type="button" class="pr2-row" data-pr2-step="1">
              <span class="pr2-row__h">09:30</span>
              <span class="pr2-row__tx"><b>3 cotizaciones enviadas</b><small>Con botón de aceptar en el chat</small></span>
              <em class="pr2-tag pr2-tag--a">En curso</em>
            </button>
            <button type="button" class="pr2-row" data-pr2-step="2">
              <span class="pr2-row__h">18:00</span>
              <span class="pr2-row__tx"><b>Cotización #128 cobrada</b><small>Pago por Yappy confirmado</small></span>
              <em class="pr2-tag pr2-tag--v">+$85.00</em>
            </button>
            <button type="button" class="pr2-row" data-pr2-step="3">
              <span class="pr2-row__h">24:00</span>
              <span class="pr2-row__tx"><b>Fin de prueba · Tú decides</b><small>Te avisamos antes por correo</small></span>
              <em class="pr2-tag pr2-tag--n">$0 cobrado</em>
            </button>
          </div>

          <div class="pr2-recibo__antes" hidden data-pr2-antes>
            <div class="pr2-row pr2-row--bad">
              <span class="pr2-row__h">09:15</span>
              <span class="pr2-row__tx"><b>4 chats enterrados abajo</b><small>Nadie recuerda quién contestó</small></span>
              <em class="pr2-tag pr2-tag--r">Sin respuesta</em>
            </div>
            <div class="pr2-row pr2-row--bad">
              <span class="pr2-row__h">14:20</span>
              <span class="pr2-row__tx"><b>Precios escritos a mano</b><small>Cotización perdida entre mensajes</small></span>
              <em class="pr2-tag pr2-tag--r">Sin seguimiento</em>
            </div>
            <div class="pr2-row pr2-row--bad">
              <span class="pr2-row__h">18:40</span>
              <span class="pr2-row__tx"><b>¿Ya cayó ese Yappy?</b><small>Buscando capturas en el banco</small></span>
              <em class="pr2-tag pr2-tag--r">Sin registro</em>
            </div>
          </div>

          <div class="pr2-recibo__pie">
            <span data-pr2-pie-lbl>Estado de la prueba</span>
            <strong data-pr2-pie-val>Sin tarjeta · 24 h reales</strong>
          </div>
        </div>
      </div>
    </div>
  </section>"""
    html = html[:p0] + prueba_nueva + html[p1:]
    # precios: pestañas con los planes de cada sistema
    i = html.index('id="precios"')
    a = html.index('<div class="planes">', i)
    f = html.index("</section>", i)
    canales = html[a:f].rstrip()
    pestanas = ('<div class="hero-tabs precios-tabs" role="tablist" aria-label="Precios de cada sistema">'
                '<button type="button" role="tab" id="tab-precios-canales" aria-controls="precios-canales" aria-selected="true" data-sistema="canales"><i></i><span class="solo-pc">Enlaza </span>canales</button>'
                '<button type="button" role="tab" id="tab-precios-cuentas" aria-controls="precios-cuentas" aria-selected="false" tabindex="-1" data-sistema="cuentas"><i></i><span class="solo-pc">Enlaza </span>Cuentas</button>'
                '<button type="button" role="tab" id="tab-precios-combo" aria-controls="precios-combo" aria-selected="false" tabindex="-1" data-sistema="combo"><i></i>Los dos<span class="solo-pc"> sistemas</span> <b>Ahorra</b></button></div>')
    html = (html[:a] + pestanas
            + f'<div class="precios-panel" role="tabpanel" id="precios-canales" aria-labelledby="tab-precios-canales">{canales}</div>'
            + f'<div class="precios-panel" role="tabpanel" id="precios-cuentas" aria-labelledby="tab-precios-cuentas" hidden>{PLANES_CUENTAS}</div>'
            + f'<div class="precios-panel" role="tabpanel" id="precios-combo" aria-labelledby="tab-precios-combo" hidden>{PLANES_COMBO}</div>\n  ' + html[f:])
    # «¿Por qué Enlaza?»: razones de los dos sistemas, con el estilo nuevo
    i = html.index("<h2>¿Por qué Enlaza?</h2>")
    a0 = html.rindex("<section", 0, i)
    f0 = html.index("</section>", i) + len("</section>")
    html = html[:a0] + RAZONES + html[f0:]
    # preguntas: las de los dos sistemas, después de la primera
    i = html.index('<div class="faq">')
    f = html.index("</details>", i) + len("</details>")
    html = html[:f] + "\n      " + PREGUNTAS + html[f:]
    # el cierre
    html = re.sub(r'(<section class="w fin">\s*<h2>).*?(</h2>\s*<p>).*?(</p>)',
                  r'\1Empieza con un sistema o con los dos.\2Prueba Enlaza Cuentas 7 días o Enlaza Canales un día, sin tarjeta, o escríbenos al +507 6552-3134 y te lo mostramos.\3',
                  html, count=1, flags=re.S)
    # el cierre: un botón de prueba por sistema
    m = re.search(r'<a class="btn btn--v btn--real" data-real href="/app/#registro"><span>Crear mi cuenta</span> (<svg.*?</svg>)</a>', html, re.S)
    if m:
        html = html.replace(m.group(0), f'<a class="btn btn--v btn--real" data-real href="/app/#registro"><span>Probar Enlaza Canales</span> {m.group(1)}</a>'
                                         f'<a class="btn btn--real btn--real-cuentas" data-real href="/cuentas/#registro"><span>Probar Enlaza Cuentas</span> {m.group(1)}</a>', 1)
    # el pie
    html = _rep(html, "<p>Todos tus chats, tu bot, tus cotizaciones y tus cobros en un solo lugar. Hecho para negocios en Panamá.</p>",
                "<p>Enlaza Canales para atender, cotizar y cobrar; Enlaza Cuentas para llevar tu contabilidad. Hecho para negocios en Panamá.</p>")
    html = _rep(html, '<div><h4>Producto</h4><ul>', f'<div><h4>Producto</h4><ul><li><a href="/#cuentas">Enlaza Cuentas</a></li>')
    # el menú: Enlaza Cuentas primero en «Producto»
    i = html.index('<div class="mn__p" id="mn-1"><div class="mn__cols">')
    j = i + len('<div class="mn__p" id="mn-1"><div class="mn__cols">')
    html = html[:j] + ITEM_MENU + html[j:]
    # canales: un diagrama — cada canal llega por su línea a la misma bandeja
    i = html.index('id="canales"')
    c0 = html.index('<div class="cn">', i)
    c1 = html.index('</section>', c0)
    icos = re.findall(r'<span class="canal__ico"[^>]*>.*?</svg></span>', html[c0:c1], re.S)
    assert len(icos) == 6, len(icos)
    wa, web, ig, msg, tg, correo = icos
    filas = [(wa, 'WhatsApp Business', 'Disponible', True), (web, 'Chat de tu página web', 'Disponible', True), (correo, 'Correo del negocio', 'Plan Acompañado', True),
             (ig, 'Instagram', 'Próximamente', False), (msg, 'Messenger', 'Próximamente', False), (tg, 'Telegram', 'Próximamente', False)]
    lista = ''.join(f'<li class="hub__c{"" if ok else " hub__c--pronto"}">{ico}<span><b>{n}</b><small>{e}</small></span></li>' for ico, n, e, ok in filas)
    lineas = ''
    for k, (_, _, _, ok) in enumerate(filas):
        y = 40 + 80 * k
        d = f'M0,{y} C120,{y} 100,240 220,240'
        lineas += f'<path d="{d}" class="hub__l{"" if ok else " hub__l--pronto"}"/>'
        if ok:
            for j in range(2):
                lineas += f'<circle r="4" class="hub__punto"><animateMotion dur="2.6s" begin="-{k * .7 + j * 1.3:.1f}s" repeatCount="indefinite" path="{d}"/></circle>'
    mini = lambda ico: ico.replace('class="canal__ico"', 'class="canal__ico hub__mini"')
    bandeja = f"""<div class="hub__bandeja" aria-label="Ejemplo de la bandeja de Enlaza Canales">
          <div class="hub__cab"><b>Bandeja</b><span>4 sin leer</span></div>
          <div class="hub__chat"><span class="hub__av" style="--a:#e0892b">MR{mini(wa)}</span><span class="hub__tx"><b>María Rodríguez</b><small>¿Hacen pedidos para el sábado?</small></span><em class="hub__bot">Bot respondió</em></div>
          <div class="hub__chat"><span class="hub__av" style="--a:#6a3fe0">VW{mini(web)}</span><span class="hub__tx"><b>Visitante de tu página</b><small>¿Tienen envío a Costa del Este?</small></span><em class="hub__bot">Bot respondió</em></div>
          <div class="hub__chat"><span class="hub__av" style="--a:#e8721c">HP{mini(correo)}</span><span class="hub__tx"><b>Hotel Las Palmas</b><small>Cotización de pan para desayunos</small></span><em class="hub__nuevo">Nuevo</em></div>
          <div class="hub__chat"><span class="hub__av" style="--a:#2f7be8">LP{mini(wa)}</span><span class="hub__tx"><b>Luis Pérez</b><small>Ya pagué por Yappy</small></span><em class="hub__cobro">Cobro por confirmar</em></div>
          <p class="hub__pie">El mismo bot contesta en todos los canales</p>
        </div>"""
    nueva = f"""<div class="hub">
        <ul class="hub__canales">{lista}</ul>
        <svg class="hub__lineas" viewBox="0 0 220 480" width="220" height="480" aria-hidden="true">{lineas}</svg>
        {bandeja}
      </div>
      <div class="hub__datos">
        <div><b>Tu mismo número</b><p>Conexión oficial de Meta. Sigues usando WhatsApp Business en tu teléfono.</p></div>
        <div><b>Todo el equipo</b><p>Varias personas atienden el mismo número, cada chat con su ficha.</p></div>
        <div><b>Chat web en un minuto</b><p>Pegas una sola línea en tu página y los mensajes llegan aquí.</p></div>
      </div>
    """
    html = html[:c0] + nueva + html[c1:]

    # el bot: dos cosas separadas — el programable (menú que armas tú) y el de IA (entiende y conversa)
    i = html.index('<section class="w sec" id="ia">')
    f = html.index('</section>', i)
    sec = html[i:f]
    t0 = sec.index('<div class="tel"')
    tel = sec[t0:sec.index('<div class="modo"', t0)] + '</div>'
    tel_ia = (tel.replace('id="hilo"', 'id="hilo-ia"').replace('id="ops"', 'id="ops-ia"').replace('id="campo"', 'id="campo-ia"')
                 .replace('aria-label="Ejemplo de conversación con el bot de una panadería"', 'aria-label="Ejemplo: el bot con IA contestando a clientes de una panadería"'))
    ok = '<i aria-hidden="true">✓</i>'
    sec_nueva = f"""<section class="w sec" id="ia">
    <div class="ia bots2">
      <div class="sec__cab">
        <span class="etiqueta etiqueta--vio">Enlaza Canales · dos bots</span>
        <h2>Dos bots distintos. Usa el que va con tu negocio</h2>
        <p>Uno sigue el menú que tú armas; el otro entiende lo que escribe el cliente y conversa. Puedes empezar con el programable y sumar el de IA cuando lo necesites.</p>
      </div>
      <article class="bot2 bot2--prog">
        <div class="bot2__txt">
          <span class="bot2__tag"><b>Bot programable</b><small>Todos los planes</small></span>
          <h3>Tú decides cada respuesta</h3>
          <p>Armas un menú con opciones y escribes lo que contesta cada una. El cliente toca un botón y recibe exactamente lo que tú escribiste.</p>
          <ul>
            <li>{ok}Menú con botones: precios, horario, pedidos…</li>
            <li>{ok}Opciones dentro de opciones, para ordenar lo que ofreces</li>
            <li>{ok}Manda tus formas de pago con un toque</li>
            <li>{ok}«Hablar con alguien» te pasa el chat</li>
          </ul>
          <p class="bot2__va"><b>Va mejor si</b> te preguntan siempre lo mismo y quieres que conteste igual cada vez.</p>
        </div>
        <div class="bot2__tel">{tel}<p class="bot2__nota">Tócalo: es el menú de una panadería de ejemplo.</p></div>
      </article>
      <article class="bot2 bot2--ia">
        <div class="bot2__tel">{tel_ia}<p class="bot2__nota">Así contesta mensajes escritos como los escribe la gente.</p></div>
        <div class="bot2__txt">
          <span class="bot2__tag"><b>Bot con IA</b><small>Desde el plan Inicial</small></span>
          <h3>Entiende y conversa como tú</h3>
          <p>Lee lo que escribe el cliente, como lo escriba —abreviado, con faltas o sin tildes— y contesta con la información de tu negocio, a cualquier hora.</p>
          <ul>
            <li>{ok}Solo dice lo que le enseñas: si no sabe algo, no inventa</li>
            <li>{ok}Aprende de tus documentos: menú, catálogo o lista de precios</li>
            <li>{ok}Te pasa el chat cuando el cliente pide una persona o va a comprar</li>
            <li>{ok}1,500 respuestas al mes en Inicial, 3,000 en Negocio y 10,000 en Acompañado, con IA avanzada en las primeras 2,000</li>
          </ul>
          <p class="bot2__va"><b>Va mejor si</b> cada cliente pregunta distinto y quieres que suene como tú.</p>
        </div>
      </article>
    </div>
  """
    html = html[:i] + sec_nueva + html[f:]
    # el texto de Enlaza Canales y el paquete Inicial nombran el bot programable
    html = html.replace('<li>Un bot con menú o con IA que responde por ti</li>', '<li>Un bot programable o con IA que responde por ti</li>', 1)
    html = html.replace('Bandeja de WhatsApp, bot con menú, cotizaciones y cobros', 'Bandeja de WhatsApp, cotizaciones y cobros</li><li>Bot programable: respuestas sin límite al mes</li><li>Bot con IA: 1,500 respuestas al mes', 1)

    # cada sistema tiene su propia página (paginas_sistemas.py): la portada y el menú llevan a ellas
    html = re.sub(r'href="#producto"([^>]*>Conocer Enlaza Canales)', r'href="/enlaza-canales/"\1', html, count=1)
    html = re.sub(r'href="#precios"([^>]*>)Ver planes', r'href="/enlaza-cuentas/"\1Conocer Enlaza Cuentas', html, count=1)
    html = html.replace('<li>Bot con menú</li>', '<li>Bot programable: respuestas sin límite al mes</li><li>Bot con IA: 1,500 respuestas al mes</li>', 1)
    # el nivel del bot en cada plan de canales: tres barritas que suben de plan en plan
    for lista, n, nombre in (('<ul><li>Bandeja de WhatsApp</li>', 2, 'Bot con IA'),
                             ('<ul><li>Todo lo de Inicial</li><li>Bot con IA: 3,000 respuestas al mes</li>', 3, 'Bot inteligente'),
                             ('<ul><li>Todo lo de Negocio</li><li>Bot con IA: 10,000 respuestas al mes (2,000 con IA avanzada)</li>', 4, 'Bot a tu medida')):
        html = _rep(html, lista, f'<p class="plan__nivel plan__nivel--{n}"><span aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>{nombre}</b></p>' + lista)
    # pagar desde la web: /pagar/ pide la cuenta y cobra ahí mismo (app/js/comprar.js)
    for n, plan in ((2, 'inicial'), (3, 'negocio'), (4, 'acompanado')):
        boton = f'<a class="btn btn--yappy" href="/pagar/?plan={plan}">Pagar ahora</a>'
        html, hechos = re.subn(rf'(<p class="plan__nivel plan__nivel--{n}">.*?<a class="btn [^"]*" href="/app/#registro">Probar gratis</a>)',
                               lambda m: m.group(1) + boton, html, count=1, flags=re.S)
        if not hechos:
            raise ValueError("portada_sistemas: no se encontró el botón del plan %s" % plan)
    # el plan Básico ($10): solo el bot con menú y la bandeja, antes del Inicial
    j = html.rfind('<div class="plan">', 0, html.index('<p class="plan__nivel plan__nivel--2">'))
    html = html[:j] + PLAN_BASICO + html[j:]
    html = html.replace('href="/#cuentas"', 'href="/enlaza-cuentas/"')
    m = re.search(r'<a class="mn__i" href="/enlaza-cuentas/">', html)
    if m:
        html = html[:m.start()] + ('<a class="mn__i" href="/enlaza-canales/"><span class="ico-l" aria-hidden="true">' + ICO["correo"] + '</span>'
                                   '<span><b>Enlaza Canales</b><small>WhatsApp, bot, cotizaciones y cobros</small></span></a>') + html[m.start():]
    # «Entrar»: cada sistema con su propia pantalla de entrada
    menu_entrar = ('<details class="entrar-menu"><summary class="barra__entrar">Entrar <span aria-hidden="true">▾</span></summary>'
                   '<div class="entrar-menu__p">'
                   '<a href="/app/"><i class="entrar-menu__pt"></i><span><b>Enlaza Canales</b><small>Chats, bot, cotizaciones y cobros</small></span></a>'
                   '<a href="/cuentas/"><i class="entrar-menu__pt entrar-menu__pt--cuentas"></i><span><b>Enlaza Cuentas</b><small>Tu contabilidad</small></span></a>'
                   '</div></details>')
    html = _rep(html, '<a class="barra__entrar" href="/app/">Entrar</a>', menu_entrar)
    html = html.replace('<a class="btn btn--o" href="/app/">Entrar</a>',
                        '<a class="btn btn--o" href="/app/">Entrar a Enlaza Canales</a><a class="btn btn--o" href="/cuentas/">Entrar a Enlaza Cuentas</a>', 1)
    # la demostración de canales: captura más de cerca (se lee el texto)
    html = html.replace('<img class="hero__screenshot" src="/img/panel-conversaciones-1440.webp" ',
                        '<img class="hero__screenshot" src="/img/hero-canales-chats.webp?v=4" ', 1)
    # el script de las pestañas del inicio
    html = _rep(html, "</head>", '<script src="/js/portada-sistemas.js?v=9" defer></script>\n</head>')
    return html
