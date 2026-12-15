"""Textos de la portada 3.0 de Enlaza Studio (español e inglés).

Reglas: no inventar resultados ni clientes. Los datos de las pantallas son de ejemplo y así se rotulan.
Las integraciones se describen según su estado real (ver integraciones.py).
"""

ES = dict(
    lang="es", ruta="", otra_ruta="en/", otra="EN", otra_nombre="English",
    titulo="CRM de WhatsApp en Panamá: atiende, cotiza y cobra | Enlaza Studio",
    descripcion="Sistema para negocios en Panamá que atienden por WhatsApp: bandeja de chats, chatbot con menú, cotizaciones y cobros con botones. Prueba la demo gratis.",
    eslogan="Tu negocio, mejor conectado.",
    wa_msg="Hola Enlaza Studio, quiero saber más del sistema para mi negocio.",

    nav=[("#soluciones", "Qué hacemos"), ("#empezar", "Cómo empezar"), ("#planes", "Planes"), ("#nosotros", "Nosotros"), ("#contacto", "Contacto")],
    cta="Crear cuenta", menu="Menú",

    # portada
    anuncio_tag="Nuevo", anuncio="Cotizaciones y cobros con botones en WhatsApp", anuncio_href="#soluciones",
    h1_seo="Sistema para atender, cotizar y cobrar por WhatsApp en Panamá",
    h1_a="Tu negocio,", h1_b="mejor conectado.",
    lead="Chats, bot, cotizaciones y cobros de WhatsApp en un solo panel. Hecho para negocios en Panamá.",
    cta1="Crear mi cuenta", cta2="Ver qué hace", sistema="Ver la demo", sistema_corto="Ver demo", entrar="Entrar", correo_t="¿Tienes dudas? Escríbenos:", correo_btn="Escríbenos un correo",
    nota_hero="Conexión con WhatsApp en revisión de Meta",

    # panel de ejemplo de la portada
    panel=dict(
        ejemplo="Vista de ejemplo",
        menu=["Inicio", "Clientes", "Cotizaciones", "Cobros", "Conversaciones", "Bot", "Reportes", "Automatizaciones"],
        saludo="Buenos días, Amet", fecha="Hoy", negocio="Acarreos Demo", plan="Plan Negocio",
        kpis=[("Clientes nuevos (mes)", "8", "+3 hoy"), ("Cotizaciones abiertas", "14", "5 sin respuesta hace 2+ días"),
              ("Por cobrar", "$2,380", "3 vencen esta semana"), ("Cobrado (mes)", "$4,120", "Pagos registrados este mes")],
        actividad_t="Actividad reciente",
        actividad=[("wa", "Nuevo cliente desde WhatsApp", "María R. · Mudanza local", "ahora"),
                   ("check", "Cotización aceptada", "#128 · aceptó desde WhatsApp", "2 min"),
                   ("pago", "Recordatorio de pago", "Taller Díaz · vence mañana", "8 min"),
                   ("check", "Pago registrado", "Clínica Sonrisa · factura #0412", "15 min"),
                   ("crm", "Seguimiento enviado", "Cotización #131 · sin respuesta", "21 min")],
        cobrado_t="Cobrado por mes", cobrado=[("$3.7k", 3700, "Jul"), ("$4.5k", 4500, "Ago"), ("$5.1k", 5100, "Sept"), ("$4.8k", 4800, "Oct"), ("$5.6k", 5600, "Nov"), ("$4.1k", 4120, "Dic")],
        embudo_t="Ventas del mes", embudo=[("Nuevos", 32), ("Cotizados", 21), ("Ganados", 12)],
        reporte_t="Resumen del día",
        reporte=["3 clientes nuevos", "5 cotizaciones enviadas", "$480 cobrados", "2 pagos vencen mañana"],
        reporte_hora="7:00 a. m.",
    ),

    herramientas_t="Se conecta con las herramientas que ya usas",

    # soluciones
    sol_etiqueta="Qué hacemos", sol_h2="Todo lo que pasa en tu WhatsApp,<br>ordenado y a tiempo.",
    sol_p="Un solo sistema para atender, vender y cobrar. Lo usas desde la computadora o el celular, y tu equipo ve lo mismo que tú.",
    soluciones=[
        dict(id="atiende", n="01", tag="Atiende", titulo="Ningún chat sin respuesta.",
             texto="Todos tus chats de WhatsApp llegan a una sola bandeja con la ficha de cada cliente. Un bot saluda, muestra tus opciones y responde las preguntas de siempre, de día y de noche.",
             puntos=["Bandeja de chats con la ficha del cliente", "Bot con menú, submenús y respuestas que armas tú", "Si el cliente pide una persona, te avisa y se calla"],
             enlace=("Bot de WhatsApp", "erp")),
        dict(id="vende", n="02", tag="Cotiza", titulo="Cotizaciones que el cliente aprueba con un toque.",
             texto="Creas la cotización desde el chat y le llega con botones «Aceptar», «Rechazar» y «Tengo una duda». Lo que elija, cambia solo en tu tablero.",
             puntos=["Tablero de cotizaciones por etapa", "Botones de aceptar o rechazar en WhatsApp", "Seguimiento si no responde en 2 días"],
             enlace=("Seguimiento de clientes", "crm")),
        dict(id="cobra", n="03", tag="Cobra", titulo="Cobra a tiempo sin perseguir a nadie.",
             texto="Mandas el cobro al chat con tus formas de pago y el cliente te avisa con «Ya pagué». Antes y después del vencimiento, el sistema le recuerda solo.",
             puntos=["Cobros con botones en WhatsApp", "Recordatorios de pago automáticos", "Quién te debe, cuánto y desde cuándo"],
             enlace=("Cobros por WhatsApp", "cobros")),
        dict(id="controla", n="04", tag="Controla", titulo="Tu negocio en un mensaje cada mañana.",
             texto="Cada mañana te llega un resumen con lo que importa: clientes nuevos, cotizaciones, cobros y pendientes. Y un tablero con tus números cuando quieras ver más.",
             puntos=["Resumen diario automático", "Tablero con tus números clave", "Reportes por mes"],
             enlace=("Automatización de WhatsApp", "erp")),
        dict(id="atrae", n="05", tag="Atrae", titulo="¿No tienes página web? Te la hacemos.",
             texto="Si quieres que te encuentren en Google, te hacemos una página rápida y clara que manda cada visita a tu WhatsApp. Es un servicio aparte del sistema.",
             puntos=["Página propia, pensada para celular", "Lista para Google y Google Maps", "Las solicitudes llegan al sistema"],
             enlace=("Páginas web", "web")),
    ],
    vis=dict(
        web_url="tunegocio.com", web_h="Mudanzas rápidas y seguras en Panamá", web_btn="Cotiza por WhatsApp", web_ok="Nueva solicitud recibida",
        google="mudanzas cerca de mí", google_tu="Tu negocio",
        crm_cols=[("Nuevo", ["Ana G.", "Luis P."]), ("Cotizado", ["Taller Díaz", "Rosa M."]), ("Ganado", ["Clínica Sonrisa"])],
        crm_recordatorio="Recordatorio programado", crm_rec_txt="Luis P. · en 2 días",
        cobros=[("Taller Díaz", "$650", "Vence mañana", "pronto"), ("Rosa M.", "$320", "Vencido hace 3 días", "vencido"), ("Clínica Sonrisa", "$1,180", "Pagado", "pagado"), ("Ferretería El Sol", "$230", "Vence en 6 días", "ok")],
        cobro_msg="Hola Rosa, te recordamos que tu pago de $320 venció el lunes. Puedes pagar por transferencia o Yappy. ¡Gracias!",
        cobro_t="Por cobrar", cobro_total="$2,380",
        rep_t="Resumen del día",
        conecta=["WhatsApp", "Página web", "Google Sheets", "Gmail", "Calendar"],
        conecta_centro="Enlaza Studio", conecta_dev="Factura DGI · según proyecto",
        atiende=dict(negocio="Tu negocio", linea="en línea", cliente="Hola, ¿cuánto cuesta una mudanza?", hora="9:41 p. m.",
                     saludo="¡Hola! Gracias por escribir 👋", opciones=["Cotizar una mudanza", "Zonas que cubrimos", "Hablar con alguien"],
                     ver="Ver opciones", bot="Bot · 9:41 p. m.", aviso_t="Respondido por el bot", aviso_p="Aunque ya cerraste"),
    ),

    # qué hacemos, en corto (portada simple)
    funciones=dict(etiqueta="Qué hacemos", h2="Atiende, cotiza y cobra<br>desde un solo lugar.",
                   lista=[("chat", "Atiende", "Tus chats de WhatsApp en una bandeja, con un bot que responde por ti."),
                          ("hoja", "Cotiza", "Mandas la cotización al chat y el cliente la acepta con un toque."),
                          ("pago", "Cobra", "Cobros con botones y recordatorios automáticos de pago."),
                          ("grafica", "Controla", "Un resumen cada mañana con lo que importa.")]),

    # qué hacemos, contado en un chat de WhatsApp (portada)
    historia=dict(
        etiqueta="Qué hacemos", h2="Atiende, cotiza y cobra<br>desde un solo lugar.",
        p="Así se ve en el WhatsApp de tu cliente. Tú lo ves todo desde tu panel.",
        negocio="Tu negocio", linea="en línea", hora="9:41", ver="Ver opciones",
        pasos=[
            dict(ico="chat", titulo="Atiende", texto="Un bot responde al momento, de día y de noche.", quien="Te escribe un cliente",
                 chat=[("in", "Hola, ¿cuánto cuesta una mudanza?"), ("bot", "¡Hola! 👋 Gracias por escribir.", ["Cotizar una mudanza", "Zonas que cubrimos", "Hablar con alguien"])]),
            dict(ico="hoja", titulo="Cotiza", texto="La cotización llega al chat y la acepta con un toque.", quien="Le mandas la cotización",
                 chat=[("doc", "Cotización #124", "Mudanza local<br><b>Total: $380.00</b>", ["Aceptar", "Rechazar", "Tengo una duda"], 0),
                       ("in", "Aceptar"), ("bot", "¡Listo, aprobada! Te escribimos para coordinar.")]),
            dict(ico="pago", titulo="Cobra", texto="Cobros con botones y recordatorios automáticos.", quien="Le mandas el cobro",
                 chat=[("doc", "Cobro #0012", "Mudanza local<br><b>Total: $380.00</b><br>Vence el 12 de diciembre", ["Formas de pago", "Ya pagué", "Tengo una duda"], 1),
                       ("in", "Ya pagué"), ("bot", "¡Gracias! Confirmamos tu pago y te avisamos.")]),
            dict(ico="grafica", titulo="Controla", texto="Cada mañana, un resumen con lo que importa.", quien="Y a ti te llega cada mañana",
                 chat=[("resumen", "Resumen de hoy ☀️", ["3 clientes nuevos", "2 cotizaciones aceptadas", "$760 cobrados", "1 pago vence mañana"])]),
        ],
    ),

    # cómo empezar (por tu cuenta, o te lo dejamos listo)
    empezar=dict(
        etiqueta="Cómo empezar", h2="Empiezas hoy, sin instalar nada.",
        p="Lo usas desde el navegador de tu computadora o tu celular. No hace falta saber de tecnología.",
        tiempos=["2 minutos", "5 minutos", "Listo"],
        mini=["Crea tu cuenta", "Crear cuenta", "Ventana de Meta", "Saludo", "Menú"],
        recibe="Listo",
        pasos=[("Crea tu cuenta", "Con tu correo y una contraseña. Pones el nombre de tu negocio y entras a tu panel.", "Tu panel en 2 minutos"),
               ("Conecta tu WhatsApp", "Tocas «Conectar mi WhatsApp» y sigues los pasos en la ventana oficial de Meta. Se habilita cuando Meta apruebe la conexión, que está en revisión.", "Tus chats llegan al panel"),
               ("Arma tu bot y trabaja", "Eliges lo que responde el bot, agregas tus formas de pago y mandas tu primera cotización.", "Atiendes, cotizas y cobras")],
        modos=[("Lo haces tú", "Creas tu cuenta y lo configuras a tu ritmo. Si te trabas, te ayudamos por WhatsApp.", ["Sin contratos largos", "Cancelas cuando quieras", "Ayuda por WhatsApp"]),
               ("Te lo dejamos listo", "Nos reunimos contigo, conectamos tu WhatsApp, armamos tu bot y cargamos tus clientes.", ["Configuración completa", "Capacitación para tu equipo", "Página web si la necesitas"])],
    ),

    # planes (los precios salen del análisis de costos; los cobros de Meta van aparte)
    planes=dict(
        etiqueta="Planes", h2="Un precio claro, cada mes.",
        p="Sin costo de instalación y sin contratos largos. Puedes cambiar de plan cuando quieras.",
        sello="Recomendado", cta="Crear mi cuenta", cta_wa="Hablemos",
        lista=[
            dict(nombre="Inicial", para="Para empezar a ordenar tus chats y tus ventas.", precio="$26.75", periodo="/ mes", registro=True,
                 incluye=["Bandeja de WhatsApp con ficha de cada cliente", "Bot con menú, submenús y respuestas", "Cotizaciones y cobros con botones", "Clientes y tablero de ventas"]),
            dict(nombre="Negocio", para="Para que el sistema trabaje solo mientras tú atiendes.", precio="$52.43", periodo="/ mes", registro=True, destacado=True,
                 incluye=["Todo lo del plan Inicial", "Recordatorios de pago automáticos", "Seguimiento de cotizaciones sin respuesta", "Resumen diario y reportes del mes"]),
            dict(nombre="Acompañado", para="Para que nosotros lo dejemos listo y lo mantengamos.", precio="$95.23", periodo="/ mes",
                 incluye=["Todo lo del plan Negocio", "Te conectamos WhatsApp y armamos tu bot", "Cargamos tus clientes", "Ajustes cada mes y soporte prioritario"]),
        ],
        notas=["Precios en dólares, con ITBMS incluido. Sin costo de instalación; cancelas cuando quieras.",
               "WhatsApp cobra aparte algunos mensajes según la tarifa de Meta. Ese cobro lo pagas directo a Meta con tu tarjeta, no a nosotros."],
    ),

    # quiénes somos
    nosotros=dict(
        etiqueta="Nosotros", h2="Un estudio de Panamá que conecta negocios con sus clientes.",
        p="Somos Enlaza Studio, un equipo en Ciudad de Panamá. Creamos esta plataforma para que cualquier negocio que vende por WhatsApp tenga su sistema sin pagar un desarrollo a medida.",
        principios=[("escudo", "Empresa verificada por Meta", "Conectamos tu WhatsApp con la API oficial de WhatsApp Business, desde la ventana oficial de Meta."),
                    ("hoja", "Tus datos son tuyos", "Cada negocio ve solo lo suyo. Puedes pedirnos tus datos o borrarlos cuando quieras."),
                    ("soporte", "Alguien que te responde", "Somos de aquí y te atendemos por WhatsApp, en español y sin robots de por medio.")],
    ),

    # contacto en la portada
    contacto_corto=dict(etiqueta="Contacto", h2="¿Hablamos?", p="Escríbenos para resolver dudas, pedir que te lo dejemos listo o cotizar una página web o un proyecto a medida.",
                        correo="Correo", form="Formulario", form_p="Cuéntanos tu caso y te respondemos", form_href="contacto/"),

    # red (sección oscura)
    red_etiqueta="Integraciones", red_h2="WhatsApp, Google y tus cobros en una sola red.",
    red_p="Conectamos WhatsApp a tu sistema con la API oficial de WhatsApp Business y unimos tu página, Google Sheets, tu correo y tus cobros para que no copies nada a mano.",
    estados={"op": "Operativa y probada", "disp": "Disponible según proyecto", "dev": "Requiere desarrollo"},
    principios=[("escudo", "Tus datos son tuyos", "Todo queda en tus propias cuentas, con accesos mínimos y documentados."),
                ("hoja", "Sin licencias caras", "Usamos herramientas que ya conoces antes de proponerte pagar otra."),
                ("soporte", "Alguien que se queda", "Después de entregar seguimos contigo con soporte y mejoras.")],

    # cómo trabajamos
    proc_etiqueta="Cómo trabajamos", proc_h2="Claro desde el primer día.",
    proc_p="Sin sorpresas: en cada etapa sabes qué hacemos y qué recibes.",
    proceso=[("Diagnóstico gratis", "Revisamos cómo te llegan los clientes, dónde se pierden ventas y qué herramientas usas.", "Un mapa claro de tu negocio"),
             ("Propuesta", "Te decimos por dónde empezar, qué conectar y en qué orden, con precio y tiempos.", "Alcance, precio y tiempos por escrito"),
             ("Construcción", "Trabajamos por etapas y te mostramos avances que pruebas en tu celular.", "Avances que puedes probar"),
             ("Acompañamiento", "Seguimos contigo: cambios, mejoras y nuevas conexiones cuando las necesites.", "Soporte y mejoras continuas")],
    proc_recibes="Recibes",
    modos=[("Proyecto", "Construimos una solución concreta, con precio cerrado antes de empezar.", ["Alcance definido", "Entrega por etapas", "Capacitación incluida"]),
           ("Plan mensual", "Tu sistema crece contigo: mantenimiento, mejoras y nuevas automatizaciones cada mes.", ["Soporte prioritario", "Mejoras continuas", "Sin contratos largos"])],

    # negocios reales (escena 3D)
    real_etiqueta="Para negocios reales", real_h2="Hecho para negocios en Panamá que atienden por WhatsApp.",
    real_p="Mudanzas, talleres, clínicas, tiendas, servicios técnicos: negocios donde cada mensaje puede ser una venta y ninguno debería perderse.",
    sectores=["Mudanzas y transporte", "Talleres y servicios técnicos", "Clínicas y consultorios", "Tiendas y catálogos", "Construcción y mantenimiento", "Servicios profesionales"],
    trabajo_reciente="Trabajo reciente:",
    portada_alt="Ilustración 3D: un trabajador de mudanzas con su celular junto a un camión verde y cajas",
    avisos=[["Cliente desde Google", "Pidió precio por la página"], ["Nueva cotización", "Guardada en tu hoja de clientes"],
            ["Seguimiento enviado", "Cotización sin respuesta"], ["Recordatorio de pago", "Vence mañana"]],
    escena_pie="Menos chats perdidos. Más trabajos cerrados.",

    # preguntas
    faq_etiqueta="Preguntas frecuentes", faq_h2="Lo que más nos preguntan.",
    faq_p="Si tu duda no está aquí, escríbenos por WhatsApp o a hola@enlazastudio.com.",
    faqs=[
        ("¿Necesito WhatsApp Business?", "Sí. Conectas el número de WhatsApp Business de tu negocio desde la ventana oficial de Meta. Si todavía usas WhatsApp normal, cambiarte a WhatsApp Business es gratis y te ayudamos."),
        ("¿Sigo usando WhatsApp en mi celular?", "Esa es la idea: tus chats llegan al panel y también los ves en tu celular. Si tu número no se puede conectar así, te lo decimos antes y vemos juntos la mejor opción."),
        ("¿Cuánto cuesta?", "Un plan mensual fijo desde $26.75 con ITBMS incluido, sin costo de instalación. Aparte, WhatsApp cobra algunos mensajes según la tarifa de Meta; ese cobro lo pagas directo a Meta con tu tarjeta."),
        ("¿Tengo que saber de tecnología?", "No. Se usa desde el navegador como cualquier página. Si prefieres, te lo dejamos listo y le explicamos a tu equipo."),
        ("¿Puedo probarlo antes?", "Sí. «Ver la demo» abre el sistema con datos de ejemplo, sin crear cuenta."),
    ],

    # contacto
    form=dict(etiqueta="Contacto", h2="Pide tu diagnóstico gratis.",
              p="Cuéntanos cómo trabajas hoy y qué te gustaría resolver. Revisamos tu caso y te proponemos por dónde empezar.",
              puntos=["Diagnóstico sin compromiso", "Propuesta con precio claro", "Te escribimos por WhatsApp"],
              nombre="Tu nombre", empresa="Nombre del negocio", whatsapp="WhatsApp", correo="Correo", opcional="opcional",
              necesita="¿Qué quieres resolver?", opciones=["Que me encuentren", "Seguimiento de clientes", "Cobranza", "Reportes", "Conectar herramientas", "No estoy seguro"],
              mensaje="Cuéntanos brevemente", ph_mensaje="¿Cómo te llegan hoy los clientes y qué te gustaría mejorar?",
              presupuesto="Presupuesto aproximado", rangos=["Prefiero no decirlo", "Menos de $1,000", "$1,000 – $3,000", "$3,000 – $10,000", "Más de $10,000"],
              enviar="Enviar", enviando="Enviando…", error="Escribe tu nombre y tu WhatsApp para poder responderte.",
              ok_t="¡Recibimos tu mensaje!", ok_p="Te escribimos muy pronto. Si es urgente, sigue la conversación por WhatsApp.", ok_wa="Seguir por WhatsApp",
              privacidad="Usamos tus datos solo para responderte.", privacidad_enlace="Política de privacidad", o_wa="¿Prefieres escribir directo?"),

    # cierre y pie
    cierre_h2="Empieza hoy.", cierre_p="Crea tu cuenta en dos minutos o escríbenos y te lo dejamos listo.",
    cierre_cta="Crear mi cuenta", cierre_wa="Escríbenos",
    pie=dict(soluciones="Soluciones", empresa="Enlaza Studio", contacto="Contacto", privacidad="Política de privacidad", form="Escríbenos por el formulario",
             derechos="© 2026 Enlaza Studio", hecho="Hecho en Panamá",
             desc="Estudio tecnológico que conecta las ventas, los cobros y los clientes de pequeñas empresas."),
    barra_t="¿Tienes dudas?", barra_p="Te respondemos por WhatsApp",
)

EN = dict(
    lang="en", ruta="en/", otra_ruta="", otra="ES", otra_nombre="Español",
    titulo="Answer, quote and get paid on WhatsApp in Panama | Enlaza Studio",
    descripcion="Enlaza Studio is the system for businesses in Panama that serve customers on WhatsApp: a shared inbox, a bot, quotes and payment requests with buttons, and a daily summary. Try the demo.",
    eslogan="Your business, better connected.",
    wa_msg="Hi Enlaza Studio, I'd like to know more about the system for my business.",

    nav=[("#soluciones", "What we do"), ("#empezar", "Get started"), ("#planes", "Pricing"), ("#nosotros", "About"), ("#contacto", "Contact")],
    cta="Sign up", menu="Menu",

    anuncio_tag="New", anuncio="Quotes and payment requests with WhatsApp buttons", anuncio_href="#soluciones",
    h1_seo="System to answer, quote and get paid on WhatsApp in Panama",
    h1_a="Your business,", h1_b="better connected.",
    lead="Chats, bot, quotes and payments from WhatsApp in one dashboard. Built for businesses in Panama.",
    cta1="Create my account", cta2="See what it does", sistema="View the demo", sistema_corto="View demo", entrar="Log in", correo_t="Questions? Write to us:", correo_btn="Send us an email",
    nota_hero="WhatsApp connection under review by Meta",

    panel=dict(
        ejemplo="Sample view",
        menu=["Home", "Customers", "Quotes", "Payments", "Conversations", "Bot", "Reports", "Automations"],
        saludo="Good morning, Amet", fecha="Today", negocio="Acarreos Demo", plan="Business plan",
        kpis=[("New customers (month)", "8", "+3 today"), ("Open quotes", "14", "5 with no reply in 2+ days"),
              ("Receivable", "$2,380", "3 due this week"), ("Collected (month)", "$4,120", "Payments this month")],
        actividad_t="Recent activity",
        actividad=[("wa", "New customer from WhatsApp", "María R. · Local move", "now"),
                   ("check", "Quote accepted", "#128 · accepted on WhatsApp", "2 min"),
                   ("pago", "Payment reminder", "Díaz Garage · due tomorrow", "8 min"),
                   ("check", "Payment recorded", "Sonrisa Clinic · invoice #0412", "15 min"),
                   ("crm", "Follow-up sent", "Quote #131 · no reply", "21 min")],
        cobrado_t="Collected by month", cobrado=[("$3.7k", 3700, "Jul"), ("$4.5k", 4500, "Aug"), ("$5.1k", 5100, "Sep"), ("$4.8k", 4800, "Oct"), ("$5.6k", 5600, "Nov"), ("$4.1k", 4120, "Dec")],
        embudo_t="Sales this month", embudo=[("New", 32), ("Quoted", 21), ("Won", 12)],
        reporte_t="Daily summary",
        reporte=["3 new customers", "5 quotes sent", "$480 collected", "2 payments due tomorrow"],
        reporte_hora="7:00 a.m.",
    ),

    herramientas_t="Connects with the tools you already use",

    sol_etiqueta="What we do", sol_h2="Everything happening on your WhatsApp,<br>organized and on time.",
    sol_p="One system to answer, sell and get paid. Use it from your computer or phone, and your team sees the same as you.",
    soluciones=[
        dict(id="atiende", n="01", tag="Answer", titulo="No chat left unanswered.",
             texto="All your WhatsApp chats land in one inbox with each customer's card. A bot greets, shows your options and answers the usual questions, day and night.",
             puntos=["Chat inbox with the customer's card", "Bot with menus, submenus and answers you write", "If the customer asks for a person, it alerts you and steps back"],
             enlace=("Reports and automation", "erp")),
        dict(id="vende", n="02", tag="Quote", titulo="Quotes customers approve with one tap.",
             texto="Create the quote from the chat and it arrives with «Accept», «Decline» and «I have a question» buttons. Whatever they pick updates your board.",
             puntos=["Quote board by stage", "Accept or decline buttons on WhatsApp", "Follow-up if they don't reply in 2 days"],
             enlace=("Customer follow-up", "crm")),
        dict(id="cobra", n="03", tag="Collect", titulo="Get paid on time without chasing anyone.",
             texto="Send the payment request to the chat with your payment methods and the customer lets you know with «I paid». Before and after the due date, the system reminds them.",
             puntos=["Payment requests with WhatsApp buttons", "Automatic payment reminders", "Who owes you, how much and since when"],
             enlace=("Let's talk collections", None)),
        dict(id="controla", n="04", tag="Control", titulo="Your business in one message every morning.",
             texto="Every morning you get a summary with what matters: new customers, quotes, payments and pending tasks. Plus a dashboard with your numbers when you want more.",
             puntos=["Automatic daily summary", "Dashboard with your key numbers", "Monthly reports"],
             enlace=("Reports and automation", "erp")),
        dict(id="atrae", n="05", tag="Attract", titulo="No website? We'll build it.",
             texto="If you want to be found on Google, we build a fast, clear website that sends every visitor to your WhatsApp. It's a separate service.",
             puntos=["Your own mobile-first website", "Ready for Google and Google Maps", "Requests arrive in the system"],
             enlace=("Websites", "web")),
    ],
    vis=dict(
        web_url="yourbusiness.com", web_h="Fast, safe moves across Panama", web_btn="Get a quote on WhatsApp", web_ok="New request received",
        google="movers near me", google_tu="Your business",
        crm_cols=[("New", ["Ana G.", "Luis P."]), ("Quoted", ["Díaz Garage", "Rosa M."]), ("Won", ["Sonrisa Clinic"])],
        crm_recordatorio="Reminder scheduled", crm_rec_txt="Luis P. · in 2 days",
        cobros=[("Díaz Garage", "$650", "Due tomorrow", "pronto"), ("Rosa M.", "$320", "3 days overdue", "vencido"), ("Sonrisa Clinic", "$1,180", "Paid", "pagado"), ("El Sol Hardware", "$230", "Due in 6 days", "ok")],
        cobro_msg="Hi Rosa, a friendly reminder that your $320 payment was due on Monday. You can pay by transfer or Yappy. Thank you!",
        cobro_t="Receivable", cobro_total="$2,380",
        rep_t="Daily summary",
        conecta=["WhatsApp", "Website", "Google Sheets", "Gmail", "Calendar"],
        conecta_centro="Enlaza Studio", conecta_dev="DGI e-invoice · per project",
        atiende=dict(negocio="Your business", linea="online", cliente="Hi, how much is a move?", hora="9:41 p.m.",
                     saludo="Hi! Thanks for writing 👋", opciones=["Get a moving quote", "Areas we cover", "Talk to someone"],
                     ver="See options", bot="Bot · 9:41 p.m.", aviso_t="Answered by the bot", aviso_p="Even after closing time"),
    ),

    funciones=dict(etiqueta="What we do", h2="Answer, quote and get paid<br>from one place.",
                   lista=[("chat", "Answer", "Your WhatsApp chats in one inbox, with a bot that replies for you."),
                          ("hoja", "Quote", "Send the quote to the chat and the customer accepts it with one tap."),
                          ("pago", "Collect", "Payment requests with buttons and automatic reminders."),
                          ("grafica", "Control", "A summary every morning with what matters.")]),

    historia=dict(
        etiqueta="What we do", h2="Answer, quote and get paid<br>from one place.",
        p="This is what your customer sees on WhatsApp. You see it all in your dashboard.",
        negocio="Your business", linea="online", hora="9:41", ver="See options",
        pasos=[
            dict(ico="chat", titulo="Answer", texto="A bot replies right away, day and night.", quien="A customer writes to you",
                 chat=[("in", "Hi, how much is a move?"), ("bot", "Hi! 👋 Thanks for writing.", ["Get a moving quote", "Areas we cover", "Talk to someone"])]),
            dict(ico="hoja", titulo="Quote", texto="The quote arrives in the chat and they accept it with one tap.", quien="You send the quote",
                 chat=[("doc", "Quote #124", "Local move<br><b>Total: $380.00</b>", ["Accept", "Decline", "I have a question"], 0),
                       ("in", "Accept"), ("bot", "Done, approved! We'll write to coordinate.")]),
            dict(ico="pago", titulo="Collect", texto="Payment requests with buttons and automatic reminders.", quien="You send the payment request",
                 chat=[("doc", "Payment #0012", "Local move<br><b>Total: $380.00</b><br>Due December 12", ["Payment methods", "I paid", "I have a question"], 1),
                       ("in", "I paid"), ("bot", "Thanks! We'll confirm your payment and let you know.")]),
            dict(ico="grafica", titulo="Control", texto="Every morning, a summary with what matters.", quien="And every morning you get",
                 chat=[("resumen", "Today's summary ☀️", ["3 new customers", "2 quotes accepted", "$760 collected", "1 payment due tomorrow"])]),
        ],
    ),

    empezar=dict(
        etiqueta="Get started", h2="Start today, nothing to install.",
        p="Use it from your computer's or phone's browser. No tech skills needed.",
        tiempos=["2 minutes", "5 minutes", "Done"],
        mini=["Create your account", "Sign up", "Meta window", "Greeting", "Menu"],
        recibe="Done",
        pasos=[("Create your account", "With your email and a password. Add your business name and you're in.", "Your dashboard in 2 minutes"),
               ("Connect your WhatsApp", "Tap «Connect my WhatsApp» and follow the steps in Meta's official window. It turns on once Meta approves the connection, which is under review.", "Your chats arrive in the dashboard"),
               ("Set up your bot and work", "Choose what the bot answers, add your payment methods and send your first quote.", "Answer, quote and get paid")],
        modos=[("Do it yourself", "Create your account and set it up at your pace. If you get stuck, we help on WhatsApp.", ["No long contracts", "Cancel anytime", "Help on WhatsApp"]),
               ("We set it up for you", "We meet with you, connect your WhatsApp, build your bot and load your customers.", ["Full setup", "Training for your team", "Website if you need one"])],
    ),

    planes=dict(
        etiqueta="Pricing", h2="One clear price, every month.",
        p="No setup fee and no long contracts. Change plans anytime.",
        sello="Recommended", cta="Create my account", cta_wa="Let's talk",
        lista=[
            dict(nombre="Starter", para="To start organizing your chats and sales.", precio="$25", periodo="/ month", registro=True,
                 incluye=["WhatsApp inbox with each customer's card", "Bot with menus, submenus and answers", "Quotes and payment requests with buttons", "Customers and sales board"]),
            dict(nombre="Business", para="So the system works on its own while you serve customers.", precio="$49", periodo="/ month", registro=True, destacado=True,
                 incluye=["Everything in Starter", "Automatic payment reminders", "Follow-up on unanswered quotes", "Daily summary and monthly reports"]),
            dict(nombre="Assisted", para="So we set it up for you and keep it running.", precio="$89", periodo="/ month",
                 incluye=["Everything in Business", "We connect WhatsApp and build your bot", "We load your customers", "Monthly tweaks and priority support"]),
        ],
        notas=["Prices in US dollars, plus ITBMS (Panama sales tax). No setup fee; cancel anytime.",
               "WhatsApp charges some messages separately at Meta's rates. You pay that directly to Meta with your card, not to us."],
    ),

    nosotros=dict(
        etiqueta="About us", h2="A Panama studio that connects businesses with their customers.",
        p="We're Enlaza Studio, a team in Panama City. We built this platform so any business that sells on WhatsApp can have its own system without paying for custom development.",
        principios=[("escudo", "Business verified by Meta", "We connect your WhatsApp through the official WhatsApp Business API, from Meta's official window."),
                    ("hoja", "Your data is yours", "Each business only sees its own data. Ask us for a copy or to delete it anytime."),
                    ("soporte", "Someone who answers", "We're local and help you on WhatsApp, in Spanish or English, with real people.")],
    ),

    contacto_corto=dict(etiqueta="Contact", h2="Let's talk.", p="Write to us with questions, to have us set it up for you, or to quote a website or a custom project.",
                        correo="Email", form="Form", form_p="Tell us about your case and we'll reply", form_href="contact/"),

    red_etiqueta="Integrations", red_h2="One network for<br>your whole business.",
    red_p="We connect WhatsApp to your system with the official WhatsApp Business API and link your website, Google Sheets, email and payments so you never copy data by hand.",
    estados={"op": "Live and tested", "disp": "Available per project", "dev": "Needs development"},
    principios=[("escudo", "Your data is yours", "Everything stays in your own accounts, with minimal, documented access."),
                ("hoja", "No pricey licenses", "We use tools you already know before asking you to pay for another one."),
                ("soporte", "Someone who stays", "After delivery we stay with you for support and improvements.")],

    proc_etiqueta="How we work", proc_h2="Clear from day one.",
    proc_p="No surprises: at every stage you know what we're doing and what you get.",
    proceso=[("Free diagnosis", "We review how customers reach you, where sales get lost and which tools you use.", "A clear map of your business"),
             ("Proposal", "We tell you where to start, what to connect and in what order, with price and timeline.", "Scope, price and timeline in writing"),
             ("Build", "We work in stages and show you progress you can test on your phone.", "Progress you can try"),
             ("Ongoing support", "We stay with you: changes, improvements and new connections when you need them.", "Support and continuous improvements")],
    proc_recibes="You get",
    modos=[("Project", "We build a specific solution, with a fixed price agreed before we start.", ["Defined scope", "Delivered in stages", "Training included"]),
           ("Monthly plan", "Your system grows with you: maintenance, improvements and new automations every month.", ["Priority support", "Continuous improvements", "No long contracts"])],

    real_etiqueta="For real businesses", real_h2="Built for businesses that run on WhatsApp.",
    real_p="Movers, workshops, clinics, shops, technical services: businesses where every message could be a sale and none should get lost.",
    sectores=["Moving and transport", "Workshops and technical services", "Clinics and practices", "Shops and catalogs", "Construction and maintenance", "Professional services"],
    trabajo_reciente="Recent work:",
    portada_alt="3D illustration: a moving worker with his phone next to a green truck and boxes",
    avisos=[["Customer from Google", "Asked for a price on the website"], ["New quote", "Saved to your customer sheet"],
            ["Follow-up sent", "Quote with no reply"], ["Payment reminder", "Due tomorrow"]],
    escena_pie="Fewer lost chats. More closed jobs.",

    faq_etiqueta="FAQ", faq_h2="What people ask us most.",
    faq_p="If your question isn't here, message us on WhatsApp or email hola@enlazastudio.com.",
    faqs=[
        ("Do I need WhatsApp Business?", "Yes. You connect your business's WhatsApp Business number from Meta's official window. If you still use regular WhatsApp, switching to WhatsApp Business is free and we help you."),
        ("Do I keep using WhatsApp on my phone?", "That's the idea: your chats arrive in the dashboard and you still see them on your phone. If your number can't be connected that way, we tell you first and find the best option together."),
        ("How much does it cost?", "A fixed monthly plan from $25, with no setup fee (plus ITBMS). Separately, WhatsApp charges some messages at Meta's rates; you pay that directly to Meta with your card."),
        ("Do I need tech skills?", "No. It works in your browser like any website. If you prefer, we set it up and train your team."),
        ("Can I try it first?", "Yes. «View the demo» opens the system with sample data, no account needed."),
    ],

    form=dict(etiqueta="Contact", h2="Let's start with a diagnosis.",
              p="Tell us how you work today and what you'd like to fix. We review your case and suggest where to start.",
              puntos=["No-obligation diagnosis", "Proposal with a clear price", "We reply on WhatsApp"],
              nombre="Your name", empresa="Business name", whatsapp="WhatsApp", correo="Email", opcional="optional",
              necesita="What do you want to fix?", opciones=["Get found", "Customer follow-up", "Collections", "Reports", "Connect tools", "Not sure"],
              mensaje="Tell us briefly", ph_mensaje="How do customers reach you today and what would you like to improve?",
              presupuesto="Approximate budget", rangos=["Prefer not to say", "Under $1,000", "$1,000 – $3,000", "$3,000 – $10,000", "Over $10,000"],
              enviar="Send", enviando="Sending…", error="Please enter your name and WhatsApp so we can reply.",
              ok_t="We got your message!", ok_p="We'll write to you very soon. If it's urgent, continue on WhatsApp.", ok_wa="Continue on WhatsApp",
              privacidad="We only use your data to reply to you.", privacidad_enlace="Privacy policy", o_wa="Prefer to message directly?"),

    cierre_h2="Start today.", cierre_p="Create your account in two minutes, or write to us and we'll set it up for you.",
    cierre_cta="Create my account", cierre_wa="Write to us",
    pie=dict(soluciones="Solutions", empresa="Enlaza Studio", contacto="Contact", privacidad="Privacy policy", form="Write to us through the form",
             derechos="© 2026 Enlaza Studio", hecho="Made in Panama",
             desc="Tech studio that connects the sales, payments and customers of small businesses."),
    barra_t="Questions?", barra_p="We reply on WhatsApp",
)



# ---------------------------------------------------------------------------------------------------
# Portada, diciembre 2026: producto + estudio. El sistema de WhatsApp sigue al frente; páginas web,
# integraciones y sistemas a medida aparecen como parte del mismo camino: del primer mensaje al pago.
# Solo hechos comprobables: el caso real es Acarreos Makena; no hay testimonios ni cifras inventadas.
# ---------------------------------------------------------------------------------------------------
ES.update(
    nav=[("#soluciones", "Sistema"), ("#estudio", "Servicios"), ("#planes", "Planes"), ("#como-trabajamos", "Proceso"), ("#preguntas", "Preguntas")],
    hablemos="Hablemos",
    anuncio_tag="Nuevo", anuncio="El cliente manda su comprobante y el cobro queda por confirmar", anuncio_href="#soluciones",
    h1_a="Tu negocio,", h1_b="mejor conectado.",
    lead="Somos un estudio tecnológico en Panamá. Hacemos un sistema para atender, cotizar y cobrar por WhatsApp, y páginas web e integraciones para que tu negocio no dependa de copiar y pegar.",
    cta_demo="Ver el sistema en acción", cta_hablar="Cuéntanos qué necesitas",

    necesidad=dict(
        etiqueta="Por dónde empezar", h2="¿Qué quieres resolver primero?",
        p="Cada negocio se traba en un punto distinto del camino de su cliente. Elige el tuyo y te mostramos cómo lo resolvemos.",
        sistema="Sistema", estudio="Estudio",
        pasos=[("lupa", "Que te encuentren", "Una página rápida que aparece en Google y manda cada visita a tu WhatsApp.", "estudio", "web"),
               ("chat", "Responder a tiempo", "Tus chats en una bandeja y un bot que contesta de día y de noche.", "sistema", "#soluciones"),
               ("hoja", "Que acepten tu cotización", "La cotización llega al chat con botones y se le da seguimiento sola.", "sistema", "#soluciones"),
               ("pago", "Cobrar sin perseguir", "Cobros con recordatorios y el comprobante que llega directo al cobro.", "sistema", "cobros"),
               ("enlace", "Tener todo en un lugar", "Conectamos tu WhatsApp, formularios, hojas y correo para no copiar a mano.", "estudio", "api")],
        ver="Ver cómo",
    ),

    problemas=dict(
        etiqueta="Problemas que conocemos", h2="Lo que se pierde entre un chat y otro.",
        p="No hace falta un sistema complicado. Hace falta que lo de todos los días no dependa de tu memoria.",
        lista=[("Te escribieron el domingo y respondiste el martes.", "El bot contesta al momento y te avisa cuando el cliente pide hablar con alguien."),
               ("Mandaste la cotización y nunca supiste si la vio.", "Llega con botones para aceptar, rechazar o preguntar. Si no responde, el sistema le escribe de nuevo."),
               ("Sabes que te deben, pero no cuánto ni desde cuándo.", "Cada cobro tiene su fecha y su estado, y los recordatorios salen solos."),
               ("El cliente dice «ya pagué» y hay que buscar la captura.", "El comprobante llega pegado a su cobro y lo confirmas con un toque."),
               ("Tus clientes están en un cuaderno, un Excel y cien chats.", "Una ficha por cliente con sus mensajes, cotizaciones y pagos."),
               ("Te buscan en Google y aparece la competencia.", "Una página con tus servicios y tus zonas, pensada para que te escriban.")],
    ),

    estudio=dict(
        etiqueta="Además del sistema", h2="Cuando tu negocio necesita más que una bandeja de chats.",
        p="El sistema resuelve el día a día. Si hace falta que te encuentren, conectar tus herramientas o algo hecho a tu medida, lo construimos contigo.",
        servicios=[("lupa", "Páginas web", "Tu página, pensada para que te escriban.", "Diseño propio, rápida en el celular, con una página por servicio y por zona para Google, y un botón directo a tu WhatsApp.", "web", "Ver páginas web"),
                   ("enlace", "Integraciones", "Que tus herramientas hablen entre sí.", "Unimos WhatsApp, formularios, Google Sheets, correo y cobros. Antes de empezar te decimos qué está probado y qué requiere desarrollo.", "api", "Ver integraciones"),
                   ("grafica", "Sistemas a medida", "Cuando lo estándar no alcanza.", "Paneles, reportes y automatizaciones hechos para tu forma de trabajar, por etapas y con precio cerrado antes de empezar.", "erp", "Ver sistemas a medida")],
        precio="Cada proyecto se cotiza aparte: después de conversar te mandamos alcance, precio y tiempos por escrito.",
        caso=dict(etiqueta="Trabajo real", titulo="Acarreos Makena", sector="Mudanzas, acarreos y fletes · Panamá",
                  texto="Los clientes llegaban solo por WhatsApp y las cotizaciones quedaban repartidas entre chats. Hoy tienen su página, aparecen en Google por servicio y por zona, y cada solicitud queda guardada en su hoja con su estado.",
                  puntos=["Página publicada en acarreosmakena.com", "10 páginas pensadas para búsquedas en Google", "Formulario conectado a Google Sheets y a WhatsApp", "Reseñas con estrellas y aprobación del dueño"],
                  ver="Leer el caso", vivo="Ver la página en vivo", alt="Página web de Acarreos Makena en una computadora"),
    ),

    proc_etiqueta="Cómo trabajamos", proc_h2="Qué pasa después de escribirnos.",
    proc_p="Sin compromiso: primero entendemos tu caso y después te decimos por escrito qué haríamos, en qué orden y cuánto cuesta.",
    proceso=[("Conversamos", "Por WhatsApp o en una llamada, nos cuentas cómo te llegan los clientes y dónde se traba el trabajo.", "Te decimos si podemos ayudarte"),
             ("Propuesta por escrito", "Qué conviene hacer primero, qué se conecta con qué y qué queda para después.", "Alcance, precio y tiempos claros"),
             ("Construcción por etapas", "Te mostramos avances que pruebas en tu celular antes de seguir con lo siguiente.", "Avances que puedes probar"),
             ("Acompañamiento", "Después de entregar seguimos contigo: cambios, mejoras y nuevas conexiones.", "Alguien que te responde")],
    modos=[("Usas el sistema", "Plan mensual desde $26.75 con ITBMS. Lo configuras tú o te lo dejamos listo.", ["Sin costo de instalación", "Sin contratos largos", "Ayuda por WhatsApp"]),
           ("Un proyecto con nosotros", "Página web, integración o sistema a medida, con precio cerrado antes de empezar.", ["Propuesta por escrito", "Entrega por etapas", "Capacitación incluida"])],

    faqs=[
        ("¿Qué es Enlaza Studio: una app o una agencia?", "Las dos cosas, con un mismo objetivo. Tenemos un sistema propio para atender, cotizar y cobrar por WhatsApp, que pagas por mes. Y como estudio hacemos páginas web, integraciones y sistemas a medida cuando un negocio necesita más."),
        ("¿Ya puedo conectar mi WhatsApp?", "La conexión con WhatsApp está en revisión de Meta. Mientras tanto puedes probar la demo con datos de ejemplo y escribirnos: te avisamos apenas se habilite."),
        ("¿Sigo usando WhatsApp en mi celular?", "Sí. Con la coexistencia de Meta tus chats llegan al panel y siguen en la app WhatsApp Business de tu celular, con tus contactos. Hace falta tener la app actualizada y abrirla al menos cada 14 días, y algunas funciones de la app cambian. Si tu número está en la cuenta de otra empresa o agencia, primero hay que pedirle acceso."),
        ("¿Necesito WhatsApp Business?", "Sí. Si todavía usas WhatsApp normal, cambiarte a WhatsApp Business es gratis y te ayudamos."),
        ("¿Cuánto cuesta?", "El sistema tiene un plan mensual fijo desde $26.75 con ITBMS incluido, sin costo de instalación. Aparte, WhatsApp cobra algunos mensajes según la tarifa de Meta; ese cobro lo pagas directo a Meta. Las páginas web, integraciones y sistemas a medida se cotizan por proyecto, con precio cerrado antes de empezar."),
        ("¿Tengo que saber de tecnología?", "No. Se usa desde el navegador como cualquier página. Si prefieres, te lo dejamos listo y le explicamos a tu equipo."),
        ("¿Qué pasa con mis datos?", "Cada negocio ve solo lo suyo. Puedes pedirnos una copia de tus datos o que los borremos; los detalles están en la política de privacidad."),
        ("¿Puedo probarlo antes?", "Sí. «Ver el sistema en acción» abre la demo con datos de ejemplo, sin crear cuenta."),
    ],

    cierre_h2="¿Por dónde empezamos?", cierre_p="Mira el sistema funcionando o cuéntanos qué necesitas resolver. Te respondemos por WhatsApp.",
    cierre_demo="Ver el sistema en acción", cierre_wa="Escríbenos por WhatsApp",
)
ES["nosotros"] = dict(ES["nosotros"],
    h2="Un estudio de Panamá que conecta la atención, las ventas y los cobros.",
    p="Somos Enlaza Studio, un equipo en Ciudad de Panamá. Hacemos nuestro propio sistema para WhatsApp y, cuando un negocio necesita más, construimos su página, sus integraciones o un sistema a su medida.",
    principios=[("escudo", "Empresa verificada por Meta", "Conectamos tu WhatsApp con la API oficial de WhatsApp Business, desde la ventana oficial de Meta."),
                ("hoja", "Tus datos son tuyos", "Cada negocio ve solo lo suyo. Puedes pedirnos tus datos o borrarlos."),
                ("soporte", "Alguien que te responde", "Te atiende una persona del equipo, por WhatsApp y en español.")])

EN.update(
    nav=[("#soluciones", "System"), ("#estudio", "Services"), ("#planes", "Pricing"), ("#como-trabajamos", "Process"), ("#preguntas", "FAQ")],
    hablemos="Let's talk",
    anuncio_tag="New", anuncio="Customers send their receipt and the payment waits for your confirmation", anuncio_href="#soluciones",
    h1_a="Your business,", h1_b="better connected.",
    lead="We're a tech studio in Panama. We build a system to answer, quote and get paid on WhatsApp, plus websites and integrations so your business doesn't run on copy and paste.",
    cta_demo="See the system in action", cta_hablar="Tell us what you need",

    necesidad=dict(
        etiqueta="Where to start", h2="What do you want to fix first?",
        p="Every business gets stuck at a different point of its customer's journey. Pick yours and we'll show you how we solve it.",
        sistema="System", estudio="Studio",
        pasos=[("lupa", "Get found", "A fast website that shows up on Google and sends every visit to your WhatsApp.", "estudio", "web"),
               ("chat", "Reply on time", "Your chats in one inbox, with a bot that answers day and night.", "sistema", "#soluciones"),
               ("hoja", "Get quotes accepted", "The quote arrives in the chat with buttons and gets followed up on its own.", "sistema", "#soluciones"),
               ("pago", "Get paid without chasing", "Payment requests with reminders, and the receipt lands right on the payment.", "sistema", "#soluciones"),
               ("enlace", "Keep it all in one place", "We connect your WhatsApp, forms, sheets and email so nobody copies data by hand.", "estudio", "api")],
        ver="See how",
    ),

    problemas=dict(
        etiqueta="Problems we know", h2="What gets lost between one chat and the next.",
        p="You don't need a complicated system. You need the everyday stuff to stop depending on your memory.",
        lista=[("They wrote on Sunday and you replied on Tuesday.", "The bot answers right away and lets you know when the customer asks for a person."),
               ("You sent the quote and never knew if they saw it.", "It arrives with buttons to accept, decline or ask. If there's no reply, the system follows up."),
               ("You know you're owed money, but not how much or since when.", "Every payment request has its date and status, and reminders go out on their own."),
               ("The customer says “I paid” and you have to dig for the screenshot.", "The receipt arrives attached to its payment and you confirm it with one tap."),
               ("Your customers live in a notebook, a spreadsheet and a hundred chats.", "One profile per customer with their messages, quotes and payments."),
               ("People search on Google and find your competitors.", "A website with your services and areas, built so people message you.")],
    ),

    estudio=dict(
        etiqueta="Beyond the system", h2="When your business needs more than a chat inbox.",
        p="The system handles the day to day. If you need to be found, to connect your tools or something built for you, we build it with you.",
        servicios=[("lupa", "Websites", "A website built so people message you.", "Custom design, fast on mobile, with a page per service and area for Google, and a direct button to your WhatsApp.", "web", "See websites"),
                   ("enlace", "Integrations", "Make your tools talk to each other.", "We connect WhatsApp, forms, Google Sheets, email and payments. Before we start, we tell you what's proven and what needs development.", "api", "See integrations"),
                   ("grafica", "Custom systems", "When off-the-shelf isn't enough.", "Dashboards, reports and automations built around the way you work, in stages and with a fixed price before we start.", "erp", "See custom systems")],
        precio="Each project is quoted separately: after we talk, we send you scope, price and timeline in writing.",
        caso=dict(etiqueta="Real work", titulo="Acarreos Makena", sector="Moving, hauling and freight · Panama",
                  texto="Customers only came in through WhatsApp and quotes were scattered across chats. Today they have their own website, show up on Google by service and area, and every request is saved to their sheet with its status.",
                  puntos=["Website live at acarreosmakena.com", "10 pages built for Google searches", "Quote form connected to Google Sheets and WhatsApp", "Star reviews with owner approval"],
                  ver="Read the case", vivo="See the live website", alt="Acarreos Makena website on a laptop"),
    ),

    proc_etiqueta="How we work", proc_h2="What happens after you write to us.",
    proc_p="No strings attached: first we understand your case, then we tell you in writing what we'd do, in what order and what it costs.",
    proceso=[("We talk", "On WhatsApp or a call, you tell us how customers reach you and where work gets stuck.", "We tell you if we can help"),
             ("Written proposal", "What to do first, what connects to what and what can wait.", "Clear scope, price and timeline"),
             ("Build in stages", "We show you progress you can test on your phone before moving on.", "Progress you can test"),
             ("Ongoing support", "After launch we stay with you: changes, improvements and new connections.", "Someone who answers")],
    modos=[("Use the system", "Monthly plan from $25 plus ITBMS. Set it up yourself or we'll do it for you.", ["No setup fee", "No long contracts", "Help on WhatsApp"]),
           ("A project with us", "Website, integration or custom system, with a fixed price before we start.", ["Written proposal", "Delivered in stages", "Training included"])],

    faqs=[
        ("What is Enlaza Studio: an app or an agency?", "Both, with one goal. We have our own system to answer, quote and get paid on WhatsApp, paid monthly. And as a studio we build websites, integrations and custom systems when a business needs more."),
        ("Can I connect my WhatsApp now?", "The WhatsApp connection is under review by Meta. Meanwhile you can try the demo with sample data and write to us: we'll let you know as soon as it's enabled."),
        ("Do I keep using WhatsApp on my phone?", "Yes. With Meta's coexistence your chats reach the dashboard and stay in the WhatsApp Business app on your phone, with your contacts. The app must be up to date and opened at least every 14 days, and some app features change. If your number is in another company's or agency's account, you first need their access."),
        ("Do I need WhatsApp Business?", "Yes. If you still use regular WhatsApp, switching to WhatsApp Business is free and we'll help you."),
        ("How much does it cost?", "The system has a fixed monthly plan from $25, with no setup fee (plus ITBMS). WhatsApp charges some messages separately at Meta's rates; you pay that directly to Meta. Websites, integrations and custom systems are quoted per project, with a fixed price before we start."),
        ("Do I need to know about technology?", "No. It works in the browser like any website. If you prefer, we set it up and walk your team through it."),
        ("What about my data?", "Each business only sees its own data. You can ask us for a copy or to delete it; details are in the privacy policy."),
        ("Can I try it first?", "Yes. “See the system in action” opens the demo with sample data, no account needed."),
    ],

    cierre_h2="Where do we start?", cierre_p="See the system working or tell us what you need to fix. We reply on WhatsApp.",
    cierre_demo="See the system in action", cierre_wa="Message us on WhatsApp",
)
EN["nosotros"] = dict(EN["nosotros"],
    h2="A studio in Panama that connects customer service, sales and payments.",
    p="We're Enlaza Studio, a team in Panama City. We build our own WhatsApp system and, when a business needs more, we build its website, its integrations or a system made for it.",
    principios=[("escudo", "Business verified by Meta", "We connect your WhatsApp through the official WhatsApp Business API, from Meta's official window."),
                ("hoja", "Your data is yours", "Each business only sees its own. You can ask us for your data or to delete it."),
                ("soporte", "Someone who answers", "A person from our team helps you, on WhatsApp.")])
