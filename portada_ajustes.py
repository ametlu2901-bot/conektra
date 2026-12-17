"""Ajustes de la portada de enlazastudio.com sobre la versión oscura (portada_oscura.py), dic 2026.

Tono formal con toque local: sello «Hecho en Panamá», cinta de mensajes de clientes, sección para emprendedores y
empresas, modo claro por defecto con botón sol/luna, la demostración del panel funcionando dentro de la portada
(/app/?incrustada#demo, se agranda al tocar «Probar la demostración») y canales: disponibles arriba, próximos abajo.
build.py lo aplica a la salida de portada_oscura.pagina().
"""
import re
from iconos import I
from portada_oscura import _ICO

def rehacer_canales(html):
    i = html.index('<section class="w sec" id="canales">')
    a = html.index('<div class="canales">', i)
    fin = html.index('</section>', i)
    b = html.rindex('</div>', a, fin) + len('</div>')
    bloques = re.findall(r'<div class="canal".*?</p></div>', html[a:b], re.S)
    assert len(bloques) == 6, len(bloques)
    ico = [re.search(r'<span class="canal__ico".*?</span>', x, re.S).group(0) for x in bloques]
    wa, ig, fb, tg, co, web = ico
    def grande(icono, nombre, texto, puntos, mod):
        lis = "".join(f"<li>{p}</li>" for p in puntos)
        return (f'<article class="cn-grande {mod}"><div class="cn-grande__cab">{icono}<span class="cn-vivo"><i></i>Disponible</span></div>'
                f'<h3>{nombre}</h3><p>{texto}</p><ul class="lista">{lis}</ul></article>')
    def chico(icono, nombre, texto):
        return f'<li class="cn-chico">{icono}<span><b>{nombre}</b><small>{texto}</small></span></li>'
    nuevo = ('<div class="cn">'
      '<div class="cn__ya">'
      + grande(wa, "WhatsApp Business", "Conexión oficial de Meta, con tu mismo número y sin dejar tu celular.",
               ["Coexistencia: sigues usando WhatsApp Business en tu teléfono.", "Bot, cotizaciones y cobros dentro del mismo chat.", "Varias personas atienden el mismo número."], "cn-grande--wa")
      + grande(web, "Chat de tu página web", "Una burbuja de chat en tu sitio, conectada a la misma bandeja.",
               ["Pegas una sola línea en tu página.", "El bot contesta al instante, a cualquier hora.", "Los mensajes llegan junto a tus chats de WhatsApp."], "cn-grande--web")
      + '</div>'
      '<div class="cn__pronto"><div class="cn__pronto-cab"><span class="cn__pronto-tag">Más canales</span><p>En la misma bandeja y con el mismo bot.</p></div><ul>'
      + chico(ig, "Instagram", "Próximamente")
      + chico(fb, "Messenger", "Próximamente")
      + chico(tg, "Telegram", "Próximamente")
      + chico(co, "Correo del negocio", "Disponible · plan Acompañado")
      + '</ul></div></div>')
    return html[:a] + nuevo + html[b:]

CSS_CANALES = '''
.cn{margin-top:44px;display:grid;gap:16px}
.cn__ya{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.cn-grande{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:12px;padding:30px 28px;border-radius:22px;background:var(--sup);border:1px solid var(--linea)}
.cn-grande::before{content:"";position:absolute;inset:0 0 auto auto;width:260px;height:260px;pointer-events:none;background:radial-gradient(circle at 80% 15%,var(--c),transparent 65%)}
.cn-grande--wa{--c:rgba(37,211,102,.28)} .cn-grande--web{--c:rgba(139,108,255,.28)}
.cn-grande__cab{display:flex;align-items:center;justify-content:space-between}
.cn-grande .canal__ico{width:56px;height:56px;border-radius:16px}
.cn-grande .canal__ico svg{width:30px;height:30px}
.cn-grande h3{font-size:26px;margin-top:6px}
.cn-grande>p{color:var(--t2);font-size:16.5px}
.cn-grande .lista{margin-top:6px}
.cn-vivo{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;padding:5px 12px;border-radius:999px;color:#7ff0b2;background:rgba(34,211,119,.12);border:1px solid rgba(34,211,119,.35)}
.cn-vivo i{width:7px;height:7px;border-radius:50%;background:#22d377;animation:latido 2s infinite}
html[data-tema="claro"] .cn-vivo{color:var(--vd);background:#e4f6ec}
.cn__pronto{display:flex;align-items:center;gap:28px;padding:22px 26px;border-radius:22px;border:1px dashed var(--linea2)}
.cn__pronto-cab{flex:0 0 250px}
.cn__pronto-tag{font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--t3)}
.cn__pronto-cab p{margin-top:6px;font-size:15px;color:var(--t2)}
.cn__pronto ul{flex:1;list-style:none;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.cn-chico{display:flex;align-items:center;gap:10px}
.cn-chico .canal__ico{width:38px;height:38px;border-radius:11px;flex:none;filter:saturate(.75)}
.cn-chico .canal__ico svg{width:20px;height:20px}
.cn-chico b{display:block;font-size:15px;font-weight:600}
.cn-chico small{display:block;font-size:13px;color:var(--t3)}
@media (max-width:980px){.cn__pronto{flex-direction:column;align-items:flex-start;gap:16px}.cn__pronto-cab{flex:none}.cn__pronto ul{width:100%;grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:760px){.cn__ya{grid-template-columns:minmax(0,1fr)}.cn-grande{padding:24px 22px}}
'''


DEMO_JS = "<script>(function(){var d=document.getElementById('demo-vivo');if(!d)return;var r=document.documentElement,h=d.parentNode;\nfunction cambio(f){document.startViewTransition&&!matchMedia('(prefers-reduced-motion:reduce)').matches?document.startViewTransition(f):f()}\nfunction abrir(){h.style.height=h.offsetHeight+'px';cambio(function(){d.classList.add('demo-vivo--grande');r.classList.add('demo-abierta')});setTimeout(function(){var c=d.querySelector('.demo-vivo__cerrar');c&&c.focus()},500)}\nfunction cerrar(){if(!d.classList.contains('demo-vivo--grande'))return;cambio(function(){d.classList.remove('demo-vivo--grande');r.classList.remove('demo-abierta')});setTimeout(function(){h.style.height=''},500)}\ndocument.querySelectorAll('[data-demo]').forEach(function(b){b.addEventListener('click',b.dataset.demo==='abrir'?abrir:cerrar)});\naddEventListener('keydown',function(e){if(e.key==='Escape')cerrar()});})()</script>\n</body>"


def aplicar(html):
    BANDERA = ('<svg class="pa-flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/>'
               '<rect x="15" width="15" height="10" fill="#d21034"/><rect y="10" width="15" height="10" fill="#005293"/>'
               '<path d="M7.5 2.2l.95 2.9h3.05l-2.47 1.8.94 2.9-2.47-1.8-2.47 1.8.94-2.9-2.47-1.8h3.05z" fill="#005293"/>'
               '<path d="M22.5 12.2l.95 2.9h3.05l-2.47 1.8.94 2.9-2.47-1.8-2.47 1.8.94-2.9-2.47-1.8h3.05z" fill="#d21034"/></svg>')

    MENSAJES = ["Buenas tardes, ¿tienen disponibilidad para hoy?", "¿Cuánto cuesta el envío a Costa del Este?", "¿Me pasa la cotización, por favor?",
                "Ya realicé el pago por Yappy, adjunto el comprobante", "¿Aceptan transferencia ACH?", "¿A qué hora abren mañana?",
                "Quisiera agendar una cita para el jueves", "¿Hacen entregas en el interior?", "Necesito 20 unidades para el viernes",
                "¿Sigue disponible lo que publicaron?", "¿Tienen factura con RUC?", "Perfecto, quedo atento. Gracias"]
    burbujas = "".join(f'<span class="cinta__b">{m}</span>' for m in MENSAJES)
    CINTA = (f'''
      <section class="w cinta" aria-label="Así te escriben tus clientes">
        <p><b>Así te escriben tus clientes.</b> Así los atiende el bot.</p>
        <div class="cinta__vent"><div class="cinta__riel">{burbujas}{burbujas}</div></div>
      </section>
    ''')

    CSS = '''
    /* versión panameña */
    .pa-flag{width:18px;height:12px;border-radius:2px;flex:none;box-shadow:0 0 0 1px rgba(255,255,255,.18)}
    .sello{display:inline-flex;align-items:center;gap:8px;margin-left:10px;padding:6px 12px;border-radius:999px;font-size:13px;font-weight:600;color:var(--t);background:rgba(255,255,255,.04);border:1px solid var(--linea)}
    .hero__chips{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
    .titular em{font-style:normal}
    .cinta{padding:64px 0 0;text-align:center;position:relative;z-index:1}
    .cinta p{font-size:15px;color:var(--t2)} .cinta p b{color:var(--t)}
    .cinta__vent{margin-top:22px;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}
    .cinta__riel{display:flex;gap:12px;width:max-content;animation:cinta 48s linear infinite}
    .cinta__vent:hover .cinta__riel{animation-play-state:paused}
    .cinta__b{white-space:nowrap;padding:10px 16px;border-radius:18px 18px 18px 6px;font-size:15px;color:#e9f3ee;background:#16211d;border:1px solid var(--linea)}
    .cinta__b:nth-child(3n+2){background:#0f3b27;border-color:rgba(34,211,119,.28);border-radius:18px 18px 6px 18px}
    .publico__grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:44px}
    .publico__c{display:flex;flex-direction:column;gap:12px;padding:32px 28px;border-radius:22px;background:var(--sup);border:1px solid var(--linea)}
    .publico__c h3{font-size:24px}
    .publico__c>p{color:var(--t2)}
    .publico__tag{align-self:flex-start;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--v)}
    html[data-tema="claro"] .publico__tag{color:var(--vd)}
    .publico__c--emp{background:linear-gradient(160deg,#0f2a1f,#08130f);border-color:transparent;--t:#f2f6f4;--t2:#b5c2bc;--linea:rgba(255,255,255,.09);color:var(--t)}
    .publico__c--emp .publico__tag{color:#7ff0b2!important}
    .publico__c--emp .lista li::before{color:#7ff0b2!important}
    @media (max-width:760px){.publico__grid{grid-template-columns:minmax(0,1fr)}}
    .demo-vivo{position:relative;margin:56px auto 0;width:min(1180px,100%);border-radius:18px;overflow:hidden;background:var(--sup);box-shadow:0 0 0 1px var(--linea2),0 50px 120px -40px rgba(34,211,119,.35)}
    .demo-vivo__barra{display:flex;align-items:center;gap:14px;padding:10px 16px;border-bottom:1px solid var(--linea);font-size:13.5px;color:var(--t2);text-align:left}
    .demo-vivo__pts{display:flex;gap:6px}.demo-vivo__pts i{width:11px;height:11px;border-radius:50%;background:var(--linea2)}
    .demo-vivo__vivo{display:inline-flex;align-items:center;gap:7px;font-weight:600;color:var(--t)}
    .demo-vivo__vivo i{width:8px;height:8px;border-radius:50%;background:#22d377;box-shadow:0 0 0 0 rgba(34,211,119,.6);animation:latido 2s infinite}
    @keyframes latido{70%{box-shadow:0 0 0 8px rgba(34,211,119,0)}100%{box-shadow:0 0 0 0 rgba(34,211,119,0)}}
    .demo-vivo__barra a{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-weight:500;color:var(--t);white-space:nowrap}
    .demo-vivo__barra a svg{width:15px;height:15px}
    .demo-vivo__marco{display:block;width:100%;height:min(760px,82vh);border:0;background:#fff}
    @media (max-width:760px){.demo-vivo__txt,.demo-vivo__pts{display:none}.demo-vivo__marco{height:640px}}
    html[data-tema="claro"] .demo-vivo{box-shadow:0 0 0 1px var(--linea2),0 40px 100px -40px rgba(11,122,75,.35)}
    .demo-hueco{margin:56px auto 0;width:min(1180px,100%)}
    .demo-hueco .demo-vivo{margin:0;width:100%}
    .demo-vivo{view-transition-name:demo-vivo}
    .demo-vivo__accion{margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:8px;border:1px solid var(--linea2);background:transparent;font:500 13.5px Geist,system-ui,sans-serif;color:var(--t);cursor:pointer;white-space:nowrap}
    .demo-vivo__accion:hover{background:rgba(127,127,127,.12)}
    .demo-vivo__accion svg{width:14px;height:14px}
    .demo-vivo__cerrar{display:none}
    .demo-vivo__tapa{position:absolute;inset:47px 0 0;z-index:2;display:grid;place-content:center;justify-items:center;gap:12px;border:0;cursor:pointer;font:inherit;color:var(--t);background:linear-gradient(180deg,rgba(5,8,7,0) 0%,rgba(5,8,7,.18) 55%,rgba(5,8,7,.55) 100%)}
    .demo-vivo__boton{display:inline-flex;align-items:center;gap:10px;min-height:52px;padding:0 26px;border-radius:12px;background:var(--v);color:#04150c;font-weight:600;font-size:17px;box-shadow:0 18px 40px -12px rgba(4,21,12,.55);transition:transform .15s}
    .demo-vivo__boton svg{width:18px;height:18px}
    .demo-vivo__tapa:hover .demo-vivo__boton{transform:scale(1.04)}
    .demo-vivo__tapa small{font-size:13.5px;font-weight:500;color:#fff;text-shadow:0 1px 8px rgba(0,0,0,.6)}
    .demo-vivo__tapa:focus-visible{outline:3px solid var(--v);outline-offset:-3px}
    .demo-fondo{position:fixed;inset:0;z-index:79;background:rgba(3,6,5,.6);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .3s}
    html.demo-abierta{overflow:hidden}
    html.demo-abierta .hero{z-index:90}
    html.demo-abierta #enlaza-chat{display:none}
    html.demo-abierta .demo-fondo{opacity:1;pointer-events:auto}
    .demo-vivo--grande{position:fixed!important;inset:2.5vh 2.5vw;z-index:80;width:auto!important;border-radius:16px}
    .demo-vivo--grande .demo-vivo__marco{height:calc(95vh - 47px)}
    .demo-vivo--grande .demo-vivo__tapa,.demo-vivo--grande [data-demo="abrir"]{display:none}
    .demo-vivo--grande .demo-vivo__cerrar{display:inline-flex}
    ::view-transition-group(demo-vivo){animation-duration:.45s;animation-timing-function:cubic-bezier(.2,.8,.2,1)}
    @media (max-width:760px){.demo-vivo--grande{inset:0;border-radius:0}.demo-vivo--grande .demo-vivo__marco{height:calc(100dvh - 47px)}}
    @keyframes cinta{to{transform:translateX(-50%)}}
    @media (prefers-reduced-motion:reduce){.cinta__riel{animation:none;flex-wrap:wrap;justify-content:center;width:auto}}
    '''


    PUBLICO = f'''
      <section class="w sec publico" aria-label="Para quién es Enlaza">
        <div class="sec__cab">
          <span class="etiqueta">__PIN__ Para quién es</span>
          <h2>Para el que empieza y para el que ya tiene equipo</h2>
          <p>El mismo sistema crece contigo: de tu celular a un equipo completo atendiendo el mismo número.</p>
        </div>
        <div class="publico__grid">
          <div class="publico__c">
            <span class="publico__tag">Emprendedores</span>
            <h3>Tu negocio cabe en tu celular</h3>
            <p>El bot contesta lo de siempre mientras tú produces, mandas cotizaciones con un botón y cobras por Yappy sin perseguir a nadie.</p>
            <ul class="lista"><li>Empiezas en $19 al mes, sin contratos.</li><li>Lo armas en una tarde, sin saber de tecnología.</li><li>Sigues usando tu WhatsApp Business de siempre.</li></ul>
          </div>
          <div class="publico__c publico__c--emp">
            <span class="publico__tag">Empresas</span>
            <h3>Tu equipo, un solo número</h3>
            <p>Varias personas atienden desde el mismo panel, cada cliente con su ficha e historial, sobre la conexión oficial de WhatsApp Business de Meta.</p>
            <ul class="lista"><li>Nadie se queda sin respuesta, aunque cambie el turno.</li><li>Cada cotización y cada cobro quedan registrados.</li><li>Con el plan Acompañado te lo dejamos todo armado.</li></ul>
          </div>
        </div>
      </section>
    '''.replace("__PIN__", _ICO["pin"])

    CAMBIOS = [
        # cabecera / hero
        ('<b>Nuevo</b>Bot con IA que contesta como tú', '<b>Nuevo</b>Bot con IA que entiende a tus clientes'),
        ('<p class="titular">Tus clientes están en WhatsApp.<br class="br-d"> <em>Que ninguno se te escape.</em></p>',
         '<p class="titular">Tus clientes están en WhatsApp.<br class="br-d"> <em>Que ninguno se quede sin respuesta.</em></p>'),
        ('Enlaza junta tus chats, tu bot, tus cotizaciones y tus cobros en un solo panel, con el mismo número de siempre. Hecho para negocios en Panamá.',
         'Para empresas y emprendedores en Panamá: chats, bot, cotizaciones y cobros en un solo panel, con tu mismo número de WhatsApp.'),
        ('<span><i>✓</i>Sigues usando tu celular</span>', '<span><i>✓</i>Sigues usando tu celular</span>'),
        ('<small>«Sí, abrimos hasta las 7:00 p. m.»</small>', '<small>«¡Claro! Abrimos hasta las 7:00 p. m.»</small>'),
        ('<p>Funciona con lo que tu negocio ya usa</p>', '<p>Funciona con lo que tu negocio ya usa, incluido Yappy</p>'),
        # producto
        ('__CHAT__ Del chat al pago', None),  # ya reemplazado el ícono; se maneja abajo
        ('<h2 style="margin-top:18px">Todo lo que pasa con un cliente, en un solo lugar</h2>',
         '<h2 style="margin-top:18px">De la primera consulta al pago, en un solo lugar</h2>'),
        ('Los chats se pierden, las cotizaciones se olvidan y los cobros se atrasan. Enlaza ordena las tres cosas.',
         'Los chats se pierden, las cotizaciones se quedan sin respuesta y los cobros se atrasan. Enlaza ordena las tres cosas.'),
        # canales
        ('Empezamos por WhatsApp, que es donde están tus clientes en Panamá.',
         'Empezamos por WhatsApp, el canal que más usan los clientes en Panamá.'),
        # IA
        ('<h2>Un bot que entiende como escriben tus clientes</h2>', '<h2>Un bot que entiende cómo escriben tus clientes</h2>'),
        ('<p>Contesta con la información de tu negocio, a cualquier hora,',
         '<p>Entiende cómo escriben tus clientes, aunque sea abreviado o con faltas. Contesta con la información de tu negocio, a cualquier hora,'),
        ('Con faltas, sin tildes o en pocas palabras: entiende la pregunta y contesta claro.',
         'Con faltas, sin tildes o abreviado: entiende la pregunta y contesta con claridad.'),
        ('Si no sabe algo, lo dice en vez de inventar.</p></div>', 'Si no sabe algo, lo dice y no inventa.</p></div>'),
        # prueba
        ('<h2>Pruébalo 3 días con clientes de verdad</h2>', '<h2>Pruébalo 3 días con tus clientes de verdad</h2>'),
        ('Los días empiezan a contar cuando conectas tu WhatsApp, no cuando creas la cuenta.',
         'Los días cuentan desde que conectas tu WhatsApp, no desde que creas la cuenta.'),
        # precios
        ('<h2>Un precio fijo al mes, sin contratos</h2>', '<h2>Un precio fijo al mes, sin contratos</h2>'),
        ('<p>Precios en dólares, más ITBMS.</p>', '<p>Precios en dólares, más ITBMS.</p>'),
        ('<p>Para empezar a ordenar tus chats.</p>', '<p>Para ordenar la atención de tus clientes.</p>'),
        ('<p>Para que el bot venda y cobre por ti.</p>', '<p>Para que el bot venda y cobre por ti, también fuera de horario.</p>'),
        ('<h3>Acompañado</h3><p>Te lo dejamos todo armado.</p>', '<h3>Acompañado</h3><p>Te lo dejamos todo armado. Tú te enfocas en vender.</p>'),
        # por qué
        ('<h2>Por qué Enlaza</h2>', '<h2>¿Por qué Enlaza?</h2>'),
        ('Pensado para negocios de aquí.', 'Desarrollado en Panamá para negocios locales.'),
        ('te contesta alguien del equipo, no un robot.', 'te atiende una persona de nuestro equipo.'),
        # dudas
        ('<p>No. Todo se arma con textos simples', '<p>No. Todo se arma con textos simples'),
        # cierre y pie
        ('<h2>Pruébalo 3 días. Si no te sirve, no pagas.</h2>', '<h2>Pruébalo 3 días. Si no te sirve, no pagas.</h2>'),
        ('<p>O escríbenos al +507 6552-3134 y te lo mostramos.</p>', '<p>O escríbenos al +507 6552-3134 y con gusto te lo mostramos.</p>'),
        ('<p>Chats, bot, cotizaciones y cobros por WhatsApp para negocios en Panamá.</p>',
         f'<p>Chats, bot, cotizaciones y cobros por WhatsApp para negocios en Panamá.</p><p class="sello" style="margin:14px 0 0">{BANDERA} Hecho en Panamá</p>'),
    ]
    for viejo, nuevo in CAMBIOS:
        if nuevo is None:
            continue
        n = html.count(viejo)
        assert n == 1, (n, viejo)
        html = html.replace(viejo, nuevo)

    # etiqueta «Del chat al pago» -> «Del chat al Yappy» (el ícono ya está metido)
    assert html.count(" Del chat al pago</span>") == 1
    pass

    # sello junto a la insignia del hero
    ins_fin = html.index("</a>", html.index('class="insignia"')) + 4
    html = html[:ins_fin] + f'<span class="sello">{BANDERA} Hecho en Panamá</span>' + html[ins_fin:]
    html = html.replace('<a class="insignia"', '<div class="hero__chips"><a class="insignia"', 1)
    html = html[:ins_fin + len('<div class="hero__chips">')] + html[ins_fin + len('<div class="hero__chips">'):].replace("Hecho en Panamá</span>", "Hecho en Panamá</span></div>", 1)


    # ---- demostración funcional dentro de la portada (en vez de la captura) ----
    i = html.index('<div class="captura">')
    j = html.index('</section>', i)
    DEMO = """<div class="demo-hueco"><div class="demo-vivo" id="demo-vivo">
          <div class="demo-vivo__barra"><span class="demo-vivo__pts" aria-hidden="true"><i></i><i></i><i></i></span><span class="demo-vivo__vivo"><i></i>Demostración en vivo</span><span class="demo-vivo__txt">Datos de ejemplo: toca lo que quieras, nada se guarda.</span><button type="button" class="demo-vivo__accion" data-demo="abrir">Agrandar <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></button><button type="button" class="demo-vivo__accion demo-vivo__cerrar" data-demo="cerrar">Cerrar <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
          <iframe class="demo-vivo__marco" src="app/?incrustada#demo" title="Demostración del panel de Enlaza con datos de ejemplo" loading="lazy"></iframe>
          <button type="button" class="demo-vivo__tapa" data-demo="abrir"><span class="demo-vivo__boton">Probar la demostración __FLECHA__</span><small>Se abre en grande, con datos de ejemplo</small></button>
        </div></div>
        <div class="demo-fondo" data-demo="cerrar" aria-hidden="true"></div>
      """.replace("__FLECHA__", I["flecha"])
    html = html[:i] + DEMO + html[j:]

    # cinta de mensajes después de «Funciona con»
    marca = '<section class="w sec" id="producto">'
    assert html.count(marca) == 1
    html = html.replace(marca, CINTA + PUBLICO + "\n  " + marca)

    # ---- modo claro (por defecto) con botón para cambiar a oscuro ----
    CLARO = '''
    /* modo claro */
    .tema{display:grid;place-items:center;width:36px;height:36px;border-radius:9px;border:1px solid var(--linea2);background:transparent;color:var(--t2);cursor:pointer}
    .tema:hover{color:var(--t)} .tema svg{width:18px;height:18px}
    .tema .sol{display:none} html[data-tema="claro"] .tema .sol{display:block} html[data-tema="claro"] .tema .luna{display:none}
    html[data-tema="claro"]{color-scheme:light;--bg:#f6f7f4;--sup:#ffffff;--sup2:#f0f3f1;--linea:rgba(12,26,20,.09);--linea2:rgba(12,26,20,.16);--t:#0c1a14;--t2:#4a5751;--t3:#7b8781;--vd:#0b7a4b}
    html[data-tema="claro"] .btn--o,html[data-tema="claro"] .insignia,html[data-tema="claro"] .etiqueta,html[data-tema="claro"] .etiqueta--vio,html[data-tema="claro"] .sello,html[data-tema="claro"] .estado--pronto{background:#fff}
    html[data-tema="claro"] .btn--o:hover,html[data-tema="claro"] .barra nav a:hover{background:rgba(12,26,20,.05)}
    html[data-tema="claro"] .barra--flota .barra__in{background:rgba(255,255,255,.86);box-shadow:0 12px 30px -20px rgba(12,26,20,.35)}
    html[data-tema="claro"] .captura{background:rgba(12,26,20,.05);box-shadow:0 0 0 1px var(--linea),0 50px 120px -40px rgba(11,122,75,.35)}
    html[data-tema="claro"] .captura__chip{background:rgba(255,255,255,.96);color:var(--t);box-shadow:0 18px 40px -16px rgba(12,26,20,.35)}
    html[data-tema="claro"] .captura__chip small{color:var(--t2)}
    html[data-tema="claro"] .captura__tour{box-shadow:0 0 0 1px var(--linea),0 30px 70px -20px rgba(12,26,20,.35)}
    html[data-tema="claro"] .con li,html[data-tema="claro"] .con li svg{color:#5b6862}
    html[data-tema="claro"] .etiqueta svg,html[data-tema="claro"] .lista li::before,html[data-tema="claro"] .plan li::before,html[data-tema="claro"] .faq summary::after,html[data-tema="claro"] .dia__n,html[data-tema="claro"] .razon span{color:var(--vd)}
    html[data-tema="claro"] .etiqueta--vio svg{color:#6a3fe0}
    html[data-tema="claro"] .estado--si{color:var(--vd);background:#e4f6ec}
    html[data-tema="claro"] .partida__vis{--t:#f2f6f4;--t2:#a3b0aa;--t3:#8a978f;--linea:rgba(255,255,255,.09);--linea2:rgba(255,255,255,.16);color:var(--t)}
    html[data-tema="claro"] .ia{background:#fff}
    html[data-tema="claro"] .ia::before{opacity:.55}
    html[data-tema="claro"] .modo-card{background:#f6f7f4}
    html[data-tema="claro"] .modo{background:#f0f3f1!important}
    html[data-tema="claro"] .plan--dest{background:linear-gradient(180deg,#e6f7ee,#fff 40%);box-shadow:0 20px 60px -30px rgba(11,122,75,.45)}
    html[data-tema="claro"] .razon span{background:#e9f6ef}
    html[data-tema="claro"] .cinta__b{color:var(--t);background:#fff;box-shadow:0 1px 2px rgba(12,26,20,.06)}
    html[data-tema="claro"] .cinta__b:nth-child(3n+2){background:#d9fdd3;border-color:#bfe9b8}
    html[data-tema="claro"] .hero::before{opacity:.8}
    html[data-tema="claro"] .btn--v{color:#04150c}
    html[data-tema="claro"] .barra .marca svg path[stroke="#f1f0e7"],html[data-tema="claro"] .pie .marca svg path[stroke="#f1f0e7"]{stroke:#0c1a14}
    html[data-tema="claro"] .con__yappy{filter:brightness(0);opacity:.5}
    html[data-tema="claro"] .modo span{color:var(--t2)}
    html[data-tema="claro"] .modo button{color:var(--t)}
    html[data-tema="claro"] .modo button[aria-pressed=true]{background:var(--t);color:#fff}
    '''
    SOL = '<svg class="sol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>'
    LUNA = '<svg class="luna" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>'
    BOTON = f'<button class="tema" type="button" aria-label="Cambiar entre modo claro y oscuro" title="Modo claro / oscuro">{SOL}{LUNA}</button>'
    marca_der = '<div class="barra__der">'
    assert html.count(marca_der) == 1
    html = html.replace(marca_der, marca_der + BOTON)
    html = html.replace("<style>", "<script>document.documentElement.dataset.tema=localStorage.getItem('enlaza-tema')||'claro'</script>\n<style>", 1)
    # el script del botón de tema (con animación) va en vivo_extra(), al final

    # css
    html = html.replace("</style>", CSS + CLARO + "</style>", 1)

    html = rehacer_canales(html)
    html = html.replace("</style>", CSS_CANALES + "</style>", 1)
    html = html.replace("</body>", DEMO_JS, 1)
    html = vivo_extra(html)
    html = precios_y_prueba(html)
    return html


# ---- dic 2026 (2): botón de tema animado y «Probar 3 días gratis» que deja claro que abre la app real ----
CSS_VIVO = """
/* botón de tema: el sol y la luna giran y se cruzan; al cambiar, el color nuevo se abre en círculo desde el botón */
.tema{position:relative;overflow:hidden;transition:transform .2s,border-color .2s,background .2s}
.tema:hover{transform:rotate(-12deg) scale(1.06);border-color:var(--v)}
.tema:active{transform:scale(.9)}
.tema .sol,.tema .luna{display:block!important;position:absolute;transition:transform .55s cubic-bezier(.2,.9,.25,1.25),opacity .3s}
.tema .sol{color:#f2a93b}
html[data-tema="claro"] .tema .luna,html:not([data-tema="claro"]) .tema .sol{opacity:0;transform:rotate(-120deg) scale(.3)}
html[data-tema="claro"] .tema .sol,html:not([data-tema="claro"]) .tema .luna{opacity:1;transform:none}
.tema__onda{position:absolute;inset:0;border-radius:inherit;background:var(--v);opacity:.35;transform:scale(0);pointer-events:none}
.tema.gira .tema__onda{animation:temaOnda .6s ease-out}
@keyframes temaOnda{to{transform:scale(2.4);opacity:0}}
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
html.tema-circulo::view-transition-new(root){animation:temaCirculo .6s cubic-bezier(.4,0,.2,1)}
@keyframes temaCirculo{from{clip-path:circle(0 at var(--tx) var(--ty))}to{clip-path:circle(var(--tr) at var(--tx) var(--ty))}}

/* «Probar 3 días gratis»: brillo que pasa, flecha que avanza, y al tocarlo «Abriendo la app…» */
.btn--real{position:relative;overflow:hidden;isolation:isolate}
.btn--real::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.55) 50%,transparent 70%);transform:translateX(-120%);animation:brillo 3.6s ease-in-out infinite 1.2s}
@keyframes brillo{0%,55%{transform:translateX(-120%)}85%,100%{transform:translateX(120%)}}
.btn--real svg{transition:transform .25s}
.btn--real:hover svg{transform:translateX(4px)}
.btn--real:hover{box-shadow:0 10px 30px -10px rgba(34,211,119,.7)}
.btn--real.abriendo{pointer-events:none}
.btn--real.abriendo svg{display:none}
.btn--real.abriendo::before{content:"";width:15px;height:15px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:gira .7s linear infinite}
@keyframes gira{to{transform:rotate(360deg)}}
.hero__real{display:flex;align-items:center;justify-content:center;gap:8px;max-width:none;margin:16px auto 0;font-size:14px;color:var(--t2)}
.hero__real b{color:var(--t);font-weight:600}
.hero__real span{max-width:none}
.hero__real i{flex:none;width:8px;height:8px;border-radius:50%;background:#22d377;animation:latido 2s infinite}
@media (prefers-reduced-motion:reduce){.btn--real::after,.hero__real i{animation:none}.tema .sol,.tema .luna{transition:none}}
@media (max-width:640px){.hero__real{font-size:13px;align-items:flex-start;text-align:left}.hero__real i{margin-top:5px}}
"""

JS_VIVO = """<script>(function(){
var r=document.documentElement,b=document.querySelector('.tema'),poco=matchMedia('(prefers-reduced-motion:reduce)').matches;
if(b){b.insertAdjacentHTML('beforeend','<span class="tema__onda" aria-hidden="true"></span>');
b.addEventListener('click',function(){
  var t=r.dataset.tema==='claro'?'oscuro':'claro',q=b.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+q.height/2;
  b.classList.remove('gira');void b.offsetWidth;b.classList.add('gira');
  var poner=function(){r.dataset.tema=t;try{localStorage.setItem('enlaza-tema',t)}catch(e){}};
  if(!document.startViewTransition||poco){poner();return}
  r.style.setProperty('--tx',x+'px');r.style.setProperty('--ty',y+'px');
  r.style.setProperty('--tr',Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+'px');
  r.classList.add('tema-circulo');
  document.startViewTransition(poner).finished.finally(function(){r.classList.remove('tema-circulo')});
});}
document.querySelectorAll('[data-real]').forEach(function(a){a.addEventListener('click',function(e){
  if(poco||e.metaKey||e.ctrlKey)return;e.preventDefault();a.classList.add('abriendo');
  var s=a.querySelector('span');if(s){if(!s.dataset.texto)s.dataset.texto=s.textContent;s.textContent='Abriendo la app…'}
  setTimeout(function(){location.href=a.href},450);
});});
// al volver con «atrás», el navegador muestra la página como quedó: el botón vuelve a su texto
addEventListener('pageshow',function(){document.querySelectorAll('[data-real].abriendo').forEach(function(a){a.classList.remove('abriendo');var s=a.querySelector('span');if(s&&s.dataset.texto)s.textContent=s.dataset.texto})});
})()</script>
</body>"""


def vivo_extra(html):
    # el botón principal: marca y texto en <span> para cambiarlo a «Abriendo la app…»
    viejo = '<a class="btn btn--v" href="/app/#registro">Probar 3 días gratis '
    assert html.count(viejo) == 1, html.count(viejo)
    html = html.replace(viejo, '<a class="btn btn--v btn--real" href="/app/#registro" data-real><span>Probar 3 días gratis</span> ')
    # la línea que explica que abre la app real (va antes de los ✓)
    nota = '<p class="hero__nota">'
    assert html.count(nota) == 1
    html = html.replace(nota, '<p class="hero__real"><i aria-hidden="true"></i><span><b>«Probar 3 días gratis»</b> te lleva a la app real: creas tu cuenta en 1 minuto, sin tarjeta.</span></p>\n    ' + nota)
    # «Probar gratis» de la barra y «Crear mi cuenta» del final también muestran «Abriendo la app…»
    for v in ('<a class="btn btn--v" href="/app/#registro">Probar gratis</a>', '<a class="btn btn--v" href="/app/#registro">Crear mi cuenta '):
        if html.count(v) == 1:
            t = v.split('>')[1].strip().rstrip('<').split('</a')[0].strip()
            html = html.replace(v, v.replace('class="btn btn--v"', 'class="btn btn--v btn--real" data-real').replace('>' + v.split('>')[1], '><span>' + t + '</span>' + (' ' if v.endswith(' ') else '</a>'), 1))
    plan = '<li>Todo lo de Negocio</li><li>Te dejamos todo armado: bot, textos y cobros</li>'
    assert html.count(plan) == 1, html.count(plan)
    html = html.replace(plan, '<li>Todo lo de Negocio</li><li>Correo del negocio como chat</li><li>Te dejamos todo armado: bot, textos y cobros</li>')
    html = html.replace("</style>", CSS_VIVO + "</style>", 1)
    html = html.replace("</body>", JS_VIVO, 1)
    return html


# ---- dic 2026 (3): precios nuevos con ITBMS incluido (7 %) y prueba de 1 día (24 horas) ----
# Sin ITBMS: Inicial $25, Negocio $49, Acompañado $89. Con ITBMS: $26.75, $52.43, $95.23.
PRECIOS = {"Inicial": ("19", "26.75", "25"), "Negocio": ("35", "52.43", "49"), "Acompañado": ("59", "95.23", "89")}

CSS_PRECIOS = """
.plan__itbms{margin-top:-10px;font-size:13px;color:var(--t2)}
"""


def precios_y_prueba(html):
    def cambiar(viejo, nuevo, veces=None):
        nonlocal html
        n = html.count(viejo)
        assert n and (veces is None or n == veces), (viejo, n)
        html = html.replace(viejo, nuevo)

    # prueba de 1 día
    cambiar("Pruébalo 3 días gratis.", "Pruébalo gratis por un día.")
    cambiar("Probar 3 días gratis", "Probar 1 día gratis")
    cambiar("<h2>Pruébalo 3 días con tus clientes de verdad</h2>", "<h2>Pruébalo un día con tus clientes de verdad</h2>", 1)
    cambiar("<p>Los días cuentan desde que conectas tu WhatsApp, no desde que creas la cuenta.</p>",
            "<p>Las 24 horas cuentan desde que conectas tu primer canal (WhatsApp, el chat de tu página, Messenger…), no desde que creas la cuenta.</p>", 1)
    cambiar('<span class="dia__n">Día</span>', '<span class="dia__n">Paso</span>', 3)
    cambiar("<p>Cuántos clientes atendiste, cotizaste y cobraste.</p>",
            "<p>Al final del día ves cuántos clientes atendiste, cotizaste y cobraste.</p>", 1)
    cambiar("<p>Eliges plan y sigues igual. Si no, tu cuenta se pausa y tus datos quedan guardados.</p>",
            "<p>Te avisamos por correo antes de que termine. Eliges plan y sigues igual; si no, tu cuenta se pausa y tus datos quedan guardados.</p>", 1)
    cambiar("<h2>Pruébalo 3 días. Si no te sirve, no pagas.</h2>", "<h2>Pruébalo un día. Si no te sirve, no pagas.</h2>", 1)
    cambiar("/* prueba de 3 días */", "/* prueba de 1 día */", 1)

    # precios con ITBMS
    cambiar("<p>Precios en dólares, más ITBMS.</p>", "<p>Precios en dólares, con ITBMS incluido.</p>", 1)
    cambiar("Empiezas en $19 al mes, sin contratos.", "Desde $26.75 al mes con ITBMS, sin contratos.", 1)
    for plan, (viejo, total, base) in PRECIOS.items():
        cambiar(f'<div class="plan__precio">${viejo}<small>/mes</small></div>',
                f'<div class="plan__precio">${total}<small>/mes</small></div><p class="plan__itbms">${base} + ITBMS</p>', 1)
    cambiar("<li>Todo lo de Inicial</li><li>Bot con IA</li>", "<li>Todo lo de Inicial</li><li>Bot con IA: 3,000 respuestas al mes</li>", 1)
    cambiar("<li>Todo lo de Negocio</li><li>Correo del negocio como chat</li>",
            "<li>Todo lo de Negocio</li><li>Bot con IA: 10,000 respuestas al mes</li><li>Correo del negocio como chat</li>", 1)
    html = html.replace("</style>", CSS_PRECIOS + "</style>", 1)
    assert "3 días" not in html, "quedó un «3 días»"
    return html
