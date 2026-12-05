"""Guías de Enlaza Studio: artículos que responden lo que la gente busca en Google sobre WhatsApp para negocios.

Se eligieron por lo que aparece en el autocompletado de Google en Panamá (diciembre de 2026): recordatorios de pago,
coexistencia, cotizaciones por WhatsApp, precio de la API y menús automáticos.

Reglas: no inventar cifras ni resultados. Lo que cambia seguido (precios de Meta) se explica y se enlaza a la fuente oficial.
"""
import json
import os

import inicio
import landing
import textos3
from iconos import I

FECHA = "2026-12-05"
FECHA_TXTO = "5 de diciembre de 2026"
META_PRECIOS = "https://developers.facebook.com/docs/whatsapp/pricing"

# Cada bloque: (h2, [párrafos o ("lista", [...]) o ("ejemplos", [(título, texto)])])
GUIAS = {
    "recordatorio": dict(
        ruta="guias/recordatorio-de-pago-whatsapp/",
        menu="Recordatorio de pago por WhatsApp",
        titulo="Recordatorio de pago por WhatsApp: 12 ejemplos | Enlaza Studio",
        meta="12 ejemplos de mensaje de recordatorio de pago por WhatsApp para copiar: antes de vencer, el día del pago y cuando ya venció. Cortos, amables y sin incomodar.",
        h1="Mensaje de recordatorio de pago por WhatsApp: 12 ejemplos para copiar",
        lead="Cobrar da pena, pero un recordatorio a tiempo es parte de un buen servicio. Aquí tienes mensajes cortos y amables para cada momento: antes de la fecha, el mismo día y cuando ya venció.",
        servicio="cobros",
        bloques=[
            ("Antes de que venza (1 a 3 días antes)", [
                "Es el más importante: la mayoría de los atrasos son olvidos, no mala fe. Un aviso amable antes de la fecha evita tener que cobrar después.",
                ("ejemplos", [
                    ("Corto", "Hola, María. Te recuerdo que el viernes 12 vence tu pago de $320 por la mudanza. Puedes pagar por Yappy o transferencia. ¡Gracias!"),
                    ("Con detalle", "Hola, Carlos. Te escribe Acarreos del Este. El pago de la factura #0408 por $500 vence mañana. Si ya pagaste, ignora este mensaje y gracias."),
                    ("Con las formas de pago", "Buenos días, Ana. Tu cuota de diciembre ($150) vence el día 15. Puedes pagar por Yappy al directorio «Mi Negocio» o por transferencia a la cuenta que te enviamos. Cualquier duda, aquí estoy."),
                    ("Para clientes frecuentes", "¡Hola, Luis! Como siempre, gracias por confiar en nosotros. Solo para que lo tengas en cuenta: el pago del mantenimiento ($90) vence el jueves."),
                ]),
            ]),
            ("El día del vencimiento", [
                "Directo y sin reclamo. Incluye el monto y cómo pagar, para que el cliente lo resuelva en un minuto.",
                ("ejemplos", [
                    ("Corto", "Hola, María. Hoy vence tu pago de $320. Te dejo el enlace para pagar: [enlace]. ¡Gracias!"),
                    ("Con botón", "Hola, Carlos. Hoy vence la factura #0408 por $500. Toca «Formas de pago» para ver cómo pagar o «Ya pagué» si ya lo hiciste."),
                    ("Para servicios mensuales", "Buenas tardes, Ana. Hoy es la fecha de pago de tu plan de diciembre ($150). Si necesitas otra fecha, avísame y lo coordinamos."),
                ]),
            ]),
            ("Cuando ya venció", [
                "Firme pero respetuoso. Da una salida: a veces el cliente necesita unos días o pagar en partes, y es mejor saberlo.",
                ("ejemplos", [
                    ("A los 3 días", "Hola, Luis. Te escribo porque el pago de $90 venció el jueves y no lo veo registrado. Si ya pagaste, ¿me envías el comprobante? Si necesitas unos días, cuéntame."),
                    ("A la semana", "Hola, Carlos. La factura #0408 por $500 tiene una semana vencida. ¿Podemos coordinar el pago esta semana? Te puedo ofrecer pagarla en dos partes."),
                    ("Último aviso", "Hola, María. El saldo de $320 sigue pendiente desde el día 12. Necesitamos resolverlo antes del viernes para seguir con los próximos servicios. Quedo atento."),
                ]),
            ]),
            ("Cuando pagan: dar las gracias", [
                ("ejemplos", [
                    ("Confirmación", "¡Recibido, María! Tu pago de $320 quedó registrado. Gracias por tu puntualidad."),
                    ("Con recibo", "Gracias, Carlos. Confirmamos el pago de la factura #0408. Te enviamos el recibo por este medio."),
                ]),
            ]),
            ("Consejos para que el recordatorio funcione", [
                ("lista", [
                    "Usa el nombre del cliente y el monto exacto: un mensaje genérico se ignora.",
                    "Pon siempre cómo pagar (Yappy, transferencia o enlace). Cada paso de más retrasa el pago.",
                    "Escribe en horario de trabajo, nunca de noche.",
                    "No mandes el mismo mensaje todos los días: antes, el día y a los 3 días es suficiente.",
                    "Si ya pagó, agradécelo enseguida y sácalo de la lista de pendientes.",
                ]),
            ]),
            ("¿Se puede enviar automáticamente?", [
                "Sí, con la API oficial de WhatsApp Business. Para escribirle a un cliente que no te ha escrito en las últimas 24 horas, Meta exige una plantilla aprobada de categoría «utilidad», y cada una se cobra según la tarifa de Meta para tu país.",
                "Lo que no conviene es usar programas que automatizan WhatsApp Web o el celular: no son oficiales y Meta puede bloquear el número.",
                "En Enlaza Studio el recordatorio sale solo antes y después del vencimiento, con botones «Formas de pago», «Ya pagué» y «Tengo una duda», y ves en una lista quién te debe y cuánto.",
            ]),
        ],
        faq=[("¿Cuántos recordatorios de pago debo enviar?", "Tres suelen bastar: uno antes de la fecha, otro el día del vencimiento y otro unos días después. Más que eso empieza a molestar."),
             ("¿Es legal cobrar por WhatsApp?", "Sí, siempre que el cliente te haya dado su número y el mensaje sea respetuoso. Evita exponer la deuda a otras personas o escribir en horarios inadecuados."),
             ("¿Puedo mandar recordatorios automáticos sin que bloqueen mi número?", "Sí, si usas la API oficial de WhatsApp Business con plantillas aprobadas por Meta. Los bots no oficiales sí ponen en riesgo tu número."),
             ("¿Cuesta enviar recordatorios por la API?", "Meta cobra cada plantilla entregada según su categoría y el país del cliente. Los recordatorios de pago son de categoría «utilidad», de las más baratas.")],
    ),
    "coexistencia": dict(
        ruta="guias/coexistencia-whatsapp-business-api/",
        menu="Coexistencia de WhatsApp",
        titulo="Coexistencia WhatsApp: app y API en un número | Enlaza Studio",
        meta="Qué es la coexistencia de WhatsApp Business: conecta tu número a la API oficial y sigue usando la app en tu celular. Requisitos, pasos y qué cambia.",
        h1="Coexistencia de WhatsApp: usa la API sin dejar WhatsApp Business en tu celular",
        lead="Hasta hace poco, conectar un número a la API de WhatsApp obligaba a dejar de usarlo en el celular. Con la coexistencia que ofrece Meta, el mismo número funciona en la app de WhatsApp Business y en un sistema conectado a la API a la vez.",
        servicio="wabapi",
        bloques=[
            ("Qué es la coexistencia", [
                "Es una forma oficial de Meta de conectar a la API un número que ya usas en la app de WhatsApp Business. Tú sigues contestando desde el teléfono como siempre, y el sistema puede enviar mensajes automáticos, recordatorios y respuestas del bot desde el mismo número.",
                "Los mensajes que envías desde el celular también llegan al sistema, así que todo el historial queda en un solo lugar.",
            ]),
            ("Requisitos", [
                ("lista", [
                    "Un número que ya use la app de WhatsApp Business (no el WhatsApp normal) y que esté actualizada.",
                    "Una cuenta de Facebook para entrar en la ventana oficial de Meta y un portafolio comercial (se puede crear en el mismo paso).",
                    "El teléfono a mano: durante la conexión escaneas un código QR desde la app.",
                    "Seguir abriendo la app del celular con regularidad: Meta pide usarla de forma periódica para mantener la coexistencia activa.",
                ]),
            ]),
            ("Cómo se conecta, paso a paso", [
                ("lista", [
                    "En el sistema tocas «Conectar mi WhatsApp» y se abre la ventana oficial de Meta.",
                    "Entras con tu Facebook y eliges o creas el portafolio comercial de tu negocio.",
                    "Escribes tu número y eliges conectar la app de WhatsApp Business que ya usas.",
                    "Escaneas el código QR desde la app en tu celular y aceptas los permisos.",
                    "Listo: los chats nuevos llegan al sistema y sigues contestando desde el celular si quieres.",
                ]),
            ]),
            ("Qué cambia y qué no", [
                "No cambia tu número, tu foto ni tu nombre, y tus clientes no notan nada. Sigues usando la app como siempre.",
                "Algunas funciones de la app pueden cambiar o dejar de estar disponibles mientras el número está conectado a la API, y Meta las ajusta con el tiempo. Antes de conectar, revisamos contigo cuáles usas.",
                "Los mensajes automáticos que salen por la API siguen las reglas y la tarifa de Meta: para escribirle primero a un cliente se usan plantillas aprobadas.",
            ]),
            ("¿Para quién es?", [
                "Para negocios que atienden por WhatsApp desde el celular y quieren automatizar sin perder esa costumbre: talleres, clínicas, mudanzas, tiendas y servicios técnicos. Si atiendes con varias personas, puedes sumar la bandeja compartida del sistema sin quitarle el WhatsApp al dueño.",
            ]),
        ],
        faq=[("¿Pierdo mis chats si conecto mi número a la API?", "Con la coexistencia no: sigues teniendo tus chats en la app del celular. El sistema registra las conversaciones desde que se conecta."),
             ("¿Funciona con el WhatsApp normal?", "No. La coexistencia es solo para números que usan la app de WhatsApp Business. Pasar de WhatsApp normal a Business es gratis y conserva los chats."),
             ("¿Funciona en Panamá?", "Es una función de la plataforma de Meta y no depende de un proveedor local. Durante la conexión, la ventana oficial de Meta te indica si tu número puede usarla."),
             ("¿Tengo que pagar para usar la coexistencia?", "Conectarla no tiene costo de Meta. Lo que Meta cobra son ciertos mensajes enviados por la API, según su tarifa por país.")],
    ),
    "cotizacion": dict(
        ruta="guias/cotizacion-por-whatsapp/",
        menu="Cotización por WhatsApp",
        titulo="Cómo enviar una cotización por WhatsApp | Enlaza Studio",
        meta="Cómo enviar una cotización por WhatsApp que el cliente acepta con un botón: qué incluir, ejemplo de mensaje y cómo darle seguimiento sin perseguir a nadie.",
        h1="Cómo enviar una cotización por WhatsApp (y que el cliente la acepte con un botón)",
        lead="La mayoría de las cotizaciones no se pierden por el precio, sino por falta de respuesta: el cliente la lee, la deja para después y se enfría. Así puedes enviarla para que sea fácil decir que sí.",
        servicio="crm",
        bloques=[
            ("Qué debe llevar una cotización por WhatsApp", [
                ("lista", [
                    "El nombre del cliente y un número de cotización, para que ambos sepan de cuál hablan.",
                    "Qué incluye el servicio, en una o dos líneas, sin letra chica.",
                    "El precio total, y si lleva ITBMS o no.",
                    "Hasta cuándo vale el precio.",
                    "El siguiente paso: aceptar, agendar o hacer una pregunta.",
                ]),
            ]),
            ("Ejemplo de mensaje", [
                ("ejemplos", [
                    ("Cotización corta", "Hola, María. Te comparto la cotización #120: mudanza local de 2 recámaras, con 3 ayudantes y camión de 18 pies, por $380 (ITBMS incluido). El precio vale hasta el viernes. ¿Te la agendamos?"),
                    ("Seguimiento a los 2 días", "Hola, María. ¿Pudiste revisar la cotización #120 de la mudanza? Si tienes alguna duda o quieres ajustar algo, cuéntame."),
                ]),
            ]),
            ("PDF o mensaje: qué conviene", [
                "Un PDF se ve formal, pero en el celular hay que abrirlo, hacer zoom y volver al chat para responder. Para servicios sencillos funciona mejor un mensaje claro con el total. Si el cliente necesita el detalle para su empresa, envía las dos cosas.",
            ]),
            ("Cotizaciones con botones: Aceptar, Rechazar, Tengo una duda", [
                "Con la API oficial de WhatsApp Business, la cotización puede llegar con botones. El cliente toca «Aceptar» y tú lo ves al momento, sin tener que preguntar «¿entonces?».",
                "Si toca «Tengo una duda», el chat queda marcado para que le respondas tú. Si toca «Rechazar», sabes que puedes cerrar ese caso y dejar de insistir.",
                "Así es como funciona en Enlaza Studio: cada cotización pasa sola de etapa (cotizado, agendado, ganado) según lo que hace el cliente.",
            ]),
            ("Seguimiento sin perseguir", [
                ("lista", [
                    "Un recordatorio a los 2 o 3 días es normal y suele bastar.",
                    "Si no contesta en una semana, un último mensaje con una pregunta abierta: «¿Lo dejamos para más adelante?».",
                    "Anota por qué se pierden las cotizaciones (precio, fecha, competencia): eso te dice qué mejorar.",
                ]),
            ]),
        ],
        faq=[("¿Es profesional enviar una cotización por WhatsApp?", "Sí. Es el canal que más usan los clientes en Panamá. Lo importante es que sea clara: número, qué incluye, total y vigencia."),
             ("¿Cómo hago para que el cliente responda?", "Termina siempre con una pregunta concreta y dale seguimiento a los 2 o 3 días. Con botones de Aceptar y Tengo una duda, responder le toma un toque."),
             ("¿Se pueden enviar botones desde WhatsApp Business normal?", "No. Las cotizaciones con botones que el cliente toca y que actualizan tu sistema solo se pueden enviar con la API oficial de WhatsApp Business.")],
    ),
    "precio": dict(
        ruta="guias/precio-whatsapp-business-api-panama/",
        menu="Precio de la API de WhatsApp",
        titulo="Precio de WhatsApp Business API en Panamá 2026 | Enlaza Studio",
        meta="Cuánto cuesta la API de WhatsApp Business en Panamá: cómo cobra Meta por mensaje desde 2025, qué cambió en octubre de 2026 y cómo calcular tu gasto.",
        h1="¿Cuánto cuesta la API de WhatsApp Business en Panamá?",
        lead="La API de WhatsApp no tiene mensualidad de Meta: se paga por mensaje, según el tipo de mensaje y el país del cliente. Así funciona hoy y qué cambió en 2026.",
        servicio="wabapi",
        bloques=[
            ("Activarla no cuesta, los mensajes sí", [
                "Crear la cuenta de WhatsApp Business Platform y conectar tu número no tiene costo de Meta. Lo que se paga son ciertos mensajes, con una tarjeta a nombre de tu negocio en la cuenta de Meta.",
                "Aparte está lo que cobre la plataforma o el proveedor que uses para la bandeja, el bot y las automatizaciones.",
            ]),
            ("Cómo cobra Meta: por mensaje y por categoría", [
                "Desde el 1 de julio de 2025 Meta cobra por cada plantilla entregada. El precio depende de la categoría:",
                ("lista", [
                    "Marketing: promociones, ofertas, novedades. Es la más cara.",
                    "Utilidad: avisos sobre algo que el cliente ya pidió o compró, como un recordatorio de pago, una confirmación o un aviso de que su carro está listo.",
                    "Autenticación: códigos para verificar una cuenta.",
                    "Servicio: las respuestas normales cuando el cliente te escribió en las últimas 24 horas.",
                ]),
                "Panamá (+507) está en la región de precios «Resto de Latinoamérica» de Meta.",
            ]),
            ("Qué cambió el 1 de octubre de 2026", [
                ("lista", [
                    "Los mensajes de servicio dejaron de ser gratis sin límite: cada número de negocio tiene 1.000 gratis al mes y, a partir de ahí, Meta los cobra por mensaje.",
                    "Las plantillas de utilidad que respondes dentro de la ventana de 24 horas también se cobran ahora (desde julio de 2025 habían sido gratis).",
                    "Si la cuenta no tiene un método de pago, Meta deja de entregar esos mensajes.",
                ]),
                f'Meta publica las tarifas vigentes por país en su <a href="{META_PRECIOS}" target="_blank" rel="noopener">página de precios para desarrolladores</a> y las actualiza cada cierto tiempo. Revísalas antes de calcular.',
            ]),
            ("Cómo estimar tu gasto", [
                ("lista", [
                    "Cuenta cuántos recordatorios y avisos (utilidad) enviarías al mes.",
                    "Cuenta cuántas promociones (marketing) y a cuántos clientes.",
                    "Estima las respuestas a clientes (servicio): las primeras 1.000 del mes por número no se cobran.",
                    "Multiplica cada grupo por su tarifa de «Resto de Latinoamérica».",
                ]),
                "Para un negocio pequeño que envía recordatorios de pago y seguimientos, el costo de Meta suele ser bajo, porque son mensajes de utilidad y la mayoría de las conversaciones las empieza el cliente. En el diagnóstico gratis te hacemos la cuenta con tus números.",
            ]),
            ("Cómo gastar menos", [
                ("lista", [
                    "Responde rápido: dentro de las 24 horas puedes escribir libremente sin plantilla.",
                    "Usa plantillas de utilidad para avisos reales y deja el marketing para cuando valga la pena.",
                    "No envíes masivos a contactos que no te dieron permiso: además de costar, Meta baja la calidad de tu número.",
                ]),
            ]),
        ],
        faq=[("¿La API de WhatsApp Business es gratis?", "Activarla sí. Los mensajes tienen costo según la tarifa de Meta: desde octubre de 2026 incluso los de servicio, después de los primeros 1.000 del mes por número."),
             ("¿Cuánto cuesta un mensaje de WhatsApp en Panamá?", "Depende de la categoría (marketing, utilidad, autenticación o servicio). Panamá usa la tarifa «Resto de Latinoamérica» que Meta publica en su página de precios."),
             ("¿Quién paga los mensajes?", "Tu negocio, con su propia tarjeta en la cuenta de Meta. La cuenta y el número siempre quedan a tu nombre."),
             ("¿Los mensajes que me envían los clientes se cobran?", "No. Meta cobra los mensajes que envía el negocio, no los que recibe.")],
    ),
    "menu": dict(
        ruta="guias/menu-y-respuestas-automaticas-whatsapp/",
        menu="Menú y respuestas automáticas",
        titulo="Menú y respuestas automáticas en WhatsApp | Enlaza Studio",
        meta="Cómo poner un menú de opciones y respuestas automáticas en WhatsApp Business: mensaje de bienvenida, fuera de horario y un bot con botones. Ejemplos.",
        h1="Menú de opciones y respuestas automáticas en WhatsApp Business",
        lead="Si te preguntan lo mismo diez veces al día (precios, horario, ubicación), un menú automático responde al momento y te deja libre para lo que de verdad necesita una persona.",
        servicio="chatbot",
        bloques=[
            ("Lo que trae la app de WhatsApp Business", [
                "La app gratuita tiene tres herramientas básicas en Herramientas para la empresa:",
                ("lista", [
                    "Mensaje de bienvenida: se envía la primera vez que alguien te escribe, o tras 14 días sin escribirte.",
                    "Mensaje de ausencia: responde fuera del horario que elijas.",
                    "Respuestas rápidas: atajos que tú mismo envías escribiendo «/» y una palabra.",
                ]),
                "Sirven para empezar, pero no permiten un menú en el que el cliente elija una opción y reciba la respuesta correcta.",
            ]),
            ("Ejemplos de mensajes automáticos", [
                ("ejemplos", [
                    ("Bienvenida", "¡Hola! Gracias por escribir a Taller Díaz. Cuéntanos qué necesita tu carro y te respondemos en unos minutos."),
                    ("Fuera de horario", "Gracias por escribirnos. Atendemos de lunes a sábado, de 8:00 a. m. a 5:00 p. m. Déjanos tu mensaje y te respondemos a primera hora."),
                    ("Menú de opciones", "¡Hola! Elige una opción: 1) Precios 2) Horario y ubicación 3) Hacer un pedido 4) Hablar con una persona."),
                ]),
            ]),
            ("Un menú de verdad: botones y listas", [
                "Con la API oficial de WhatsApp Business el menú llega como una lista o botones que el cliente toca, sin escribir números. Cada opción tiene su respuesta, y puede abrir otro submenú (por ejemplo, Precios → Mudanza local / Mudanza al interior).",
                "Lo más importante es la salida: una opción «Hablar con una persona» que pausa el bot y te avisa. Nadie debería quedarse atrapado en un menú.",
            ]),
            ("Cómo armar un buen menú", [
                ("lista", [
                    "Máximo 5 a 8 opciones, con palabras que use tu cliente.",
                    "Respuestas cortas con el dato que piden: precio desde, horario, ubicación con enlace de Google Maps.",
                    "Siempre un botón para volver al menú principal.",
                    "Siempre la opción de hablar con una persona.",
                    "Revisa cada mes qué opción se usa más y mejórala.",
                ]),
            ]),
            ("¿Y la inteligencia artificial?", [
                "Meta permite bots de empresa para ventas, soporte o cobros, y no permite asistentes de IA de uso general dentro de la API. Para la mayoría de los negocios, un menú bien pensado resuelve casi todas las preguntas, y la IA se puede sumar después para casos puntuales.",
            ]),
        ],
        faq=[("¿Cómo pongo un menú de opciones en WhatsApp Business?", "La app solo trae bienvenida, ausencia y respuestas rápidas. Para un menú con botones que responda solo necesitas la API oficial de WhatsApp Business y un sistema que la use, como Enlaza Studio."),
             ("¿Puedo poner respuestas automáticas fuera de horario?", "Sí. La app tiene el mensaje de ausencia, y con un bot puedes además mostrar el menú y tomar los datos del cliente para responderle al día siguiente."),
             ("¿El bot puede pasar el chat a una persona?", "Sí, y debería. En Enlaza Studio la opción «Hablar con alguien» pausa el bot en ese chat y te avisa."),
             ("¿Me pueden bloquear el número por usar un bot?", "No si usas la API oficial de Meta. Los programas que automatizan WhatsApp Web o el celular sí ponen el número en riesgo.")],
    ),
}
ORDEN = ["recordatorio", "cotizacion", "menu", "coexistencia", "precio"]
HUB = dict(ruta="guias/", titulo="Guías de WhatsApp para negocios en Panamá | Enlaza Studio",
           meta="Guías prácticas para negocios que atienden por WhatsApp: recordatorios de pago, cotizaciones, menús automáticos, coexistencia y precio de la API.")


def _bloque(contenido):
    partes = []
    for x in contenido:
        if isinstance(x, str):
            partes.append(f"<p>{x}</p>")
        elif x[0] == "lista":
            partes.append("<ul class=\"guia__lista\">" + "".join(f"<li>{I['check']}<span>{li}</span></li>" for li in x[1]) + "</ul>")
        elif x[0] == "ejemplos":
            partes.append("<div class=\"guia__ejemplos\">" + "".join(
                f'<figure class="guia__ej"><figcaption>{t}</figcaption><blockquote>{txt}</blockquote></figure>' for t, txt in x[1]) + "</div>")
    return "".join(partes)


def _texto_plano(contenido):
    import re
    out = []
    for x in contenido:
        if isinstance(x, str):
            out.append(re.sub(r"<[^>]+>", "", x))
        elif x[0] == "lista":
            out.extend(x[1])
        else:
            out.extend(t for _, t in x[1])
    return " ".join(out)


def _guia(clave, cfg, wa_link):
    G = GUIAS[clave]
    d = cfg["dominio"]
    url = d + G["ruta"]
    pre = "../../"
    T = textos3.ES
    wa = wa_link(f"Hola Enlaza Studio, leí la guía «{G['menu']}» y quiero información.")
    S = landing.PAGINAS[G["servicio"]]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "Article", "headline": G["h1"], "description": G["meta"], "url": url, "inLanguage": "es-PA",
         "datePublished": FECHA, "dateModified": FECHA, "image": d + "img/compartir-2.jpg",
         "author": {"@type": "Organization", "name": "Enlaza Studio", "url": d},
         "publisher": {"@type": "Organization", "@id": d + "#empresa", "name": "Enlaza Studio", "url": d,
                       "logo": {"@type": "ImageObject", "url": d + "img/icono-512.png"}},
         "mainEntityOfPage": url},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Inicio", "item": d},
            {"@type": "ListItem", "position": 2, "name": "Guías", "item": d + HUB["ruta"]},
            {"@type": "ListItem", "position": 3, "name": G["menu"], "item": url}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in G["faq"]]}]}
    indice = "".join(f'<li><a href="#s{j + 1}">{h}</a></li>' for j, (h, _c) in enumerate(G["bloques"]))
    bloques = "".join(f'<section class="doc__bloque guia__bloque" id="s{j + 1}"><h2>{h}</h2>{_bloque(c)}</section>' for j, (h, c) in enumerate(G["bloques"]))
    faq = "".join(f'<details class="preg"><summary>{q}<i aria-hidden="true"></i></summary><p>{a}</p></details>' for q, a in G["faq"])
    otras = "".join(f'<a class="lp__otro" href="{pre}{GUIAS[k]["ruta"]}"><b>Guía</b><span>{GUIAS[k]["h1"]}</span>{I["flecha"]}</a>' for k in ORDEN if k != clave)
    head = landing._head_doc("es", pre, url, G["titulo"], G["meta"], ld=ld)
    head = head.replace("</head>", f'''  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Enlaza Studio">
  <meta property="og:url" content="{url}">
  <meta property="og:title" content="{G["titulo"]}">
  <meta property="og:description" content="{G["meta"]}">
  <meta property="og:locale" content="es_PA">
  <meta property="og:image" content="{d}img/compartir-2.jpg">
  <meta name="twitter:card" content="summary_large_image">
</head>''', 1)
    return (head + '<body>\n  <a class="saltar" href="#contenido">Saltar al contenido</a>\n' + landing._cab_doc(T, pre, wa) + f'''
  <main id="contenido" class="doc guia">
    <article class="cont doc__cont">
      <nav class="migas" aria-label="Ruta"><a href="{pre}">Inicio</a><span aria-hidden="true">/</span><a href="{pre}{HUB["ruta"]}">Guías</a><span aria-hidden="true">/</span><span aria-current="page">{G["menu"]}</span></nav>
      <p class="etq">Guía · Actualizada el {FECHA_TXTO}</p>
      <h1>{G["h1"]}</h1>
      <p class="guia__lead">{G["lead"]}</p>
      <nav class="guia__indice" aria-label="En esta guía"><b>En esta guía</b><ol>{indice}</ol></nav>
      {bloques}
      <aside class="guia__cta">
        <div><b>{S["menu"]} con Enlaza Studio</b><p>{S["lead"]}</p></div>
        <div class="guia__cta-botones"><a class="btn btn--verde" href="/app/#demo">{I["play"]} Ver la demo</a><a class="btn btn--claro" href="{pre}{S["ruta"]}">Conocer el servicio {I["flecha"]}</a></div>
      </aside>
      <section class="doc__bloque guia__faq"><h2>Preguntas frecuentes</h2><div class="faq__lista">{faq}</div></section>
    </article>
    <section class="sec lp-otros guia__otras">
      <div class="cont"><header class="encabezado"><p class="etq">Más guías</p><h2>Sigue leyendo</h2></header><div class="lp__otros">{otras}</div></div>
    </section>
  </main>

''' + landing._pie_doc(T, pre, pre, wa) + f'''  <script src="{pre}js/v3.js?v={inicio.V_JS}" defer></script>
</body>
</html>
''')


def _hub(cfg, wa_link):
    d = cfg["dominio"]
    pre = "../"
    T = textos3.ES
    wa = wa_link(T["wa_msg"])
    url = d + HUB["ruta"]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "name": "Guías de WhatsApp para negocios", "url": url, "description": HUB["meta"], "inLanguage": "es-PA",
         "hasPart": [{"@type": "Article", "headline": GUIAS[k]["h1"], "url": d + GUIAS[k]["ruta"]} for k in ORDEN]},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Inicio", "item": d},
            {"@type": "ListItem", "position": 2, "name": "Guías", "item": url}]}]}
    tarjetas = "".join(f'<a class="lp__otro" href="{pre}{GUIAS[k]["ruta"]}"><b>{GUIAS[k]["menu"]}</b><span>{GUIAS[k]["meta"]}</span>{I["flecha"]}</a>' for k in ORDEN)
    return (landing._head_doc("es", pre, url, HUB["titulo"], HUB["meta"], ld=ld) + '<body>\n  <a class="saltar" href="#contenido">Saltar al contenido</a>\n'
            + landing._cab_doc(T, pre, wa) + f'''
  <main id="contenido" class="doc guia">
    <div class="cont doc__cont">
      <nav class="migas" aria-label="Ruta"><a href="{pre}">Inicio</a><span aria-hidden="true">/</span><span aria-current="page">Guías</span></nav>
      <p class="etq">Guías</p>
      <h1>Guías de WhatsApp para negocios en Panamá</h1>
      <p class="guia__lead">Respuestas prácticas a lo que más nos preguntan: cómo cobrar, cotizar y atender por WhatsApp sin perder clientes ni tiempo.</p>
    </div>
    <section class="sec lp-otros guia__otras"><div class="cont"><div class="lp__otros">{tarjetas}</div></div></section>
  </main>

''' + landing._pie_doc(T, pre, pre, wa) + f'''  <script src="{pre}js/v3.js?v={inicio.V_JS}" defer></script>
</body>
</html>
''')


def generar(raiz, cfg, wa_link):
    hechas = []
    for ruta, html in [(HUB["ruta"], _hub(cfg, wa_link))] + [(GUIAS[k]["ruta"], _guia(k, cfg, wa_link)) for k in ORDEN]:
        carpeta = os.path.join(raiz, ruta)
        os.makedirs(carpeta, exist_ok=True)
        with open(os.path.join(carpeta, "index.html"), "w", encoding="utf-8", newline="\n") as f:
            f.write(html)
        hechas.append(ruta)
    return hechas
