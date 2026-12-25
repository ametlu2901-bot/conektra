"""Página propia de «Software a medida» (software-a-medida-panama/). Reemplaza a la de landing.py en la misma
dirección, con la barra y el pie de la portada. Estilo abierto y con movimiento, sin tarjetas (pedido del dueño).
Cada texto se escribe con e(español, inglés): la pareja queda en EN y herramientas/traducir_medida.py la pasa a
traducciones/en_auto.json. El ejemplo es inventado, no es de un cliente."""
import hashlib
import math
import os
from urllib.parse import quote

import sitio

RUTA = "software-a-medida-panama/"
EN = {}


def e(es, en=None):
    EN[es] = es if en is None else en
    return es


def _wa(numero, texto):
    return "https://wa.me/" + numero + "?text=" + quote(texto)


ICONOS = [
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 0 0 0-6M19 15c2 1 3 3 3 6",
    "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10M7.5 5l9 4",
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l4 2",
    "M12 3v18M17 7c-1-1.6-3-2.4-5-2.4-3 0-5 1.4-5 3.7 0 2.4 2.400 3.2 5 3.700s5 1.3 5 3.7c0 2.300-2 3.700-5 3.700-2 0-4-.8-5-2.400",
    "M4 4v16h16M8 16v-4M12 16V8M16 16v-6M20 16v-9",
    "M3 4h3l2.500 11h9.500l2.500-8H7M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
    "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM9 6h5a4 4 0 0 1 4 4v5M6 9v5a4 4 0 0 0 4 4h5",
    "M11 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 2v5M16.500 4.500h5",
]


def _cortos():
    return [e("Clientes", "Customers"), e("Inventario", "Inventory"), e("Personal", "Staff"), e("Finanzas", "Finance"),
            e("Reportes", "Reports"), e("En línea", "Online"), e("Conexiones", "Connections"), e("IA", "AI")]


def _detalles():
    """(dos o tres palabras bajo el nombre, lo que pasa en el sistema) en el mismo orden que _cortos()."""
    return [
        (e("historial y seguimiento", "history and follow-up"), e("Un cliente escribe por WhatsApp y su ficha se llena sola, con todo su historial.", "A customer writes on WhatsApp and their record fills itself in, with their full history.")),
        (e("existencias y mermas", "stock and waste"), e("Se vende un producto, las existencias bajan y te avisa antes de que se acabe.", "A product sells, stock goes down and you're warned before it runs out.")),
        (e("turnos y bonos", "shifts and bonuses"), e("El equipo marca su entrada y las tardanzas ya cuentan para el bono.", "The team clocks in and late arrivals already count toward the bonus.")),
        (e("caja y banco", "cash and bank"), e("Entra un pago, se une a su pedido y la caja cuadra al cerrar.", "A payment comes in, it's matched to its order and the drawer balances at closing.")),
        (e("ventas en vivo", "live sales"), e("Abres el tablero y ves cuál sucursal vende más hoy.", "You open the dashboard and see which branch is selling most today.")),
        (e("pedidos y pagos", "orders and payments"), e("Tu cliente pide, paga y consulta su pedido desde el celular.", "Your customer orders, pays and checks their order from their phone.")),
        (e("tus otros programas", "your other programs"), e("Lo que pasa en tu punto de venta llega solo, sin digitarlo dos veces.", "What happens at your point of sale arrives on its own, with no double entry.")),
        (e("bot y facturas", "bot and invoices"), e("El bot responde de noche, toma el pedido y avisa a tu equipo.", "The bot answers at night, takes the order and lets your team know.")),
    ]


# ------------------------------------------------------------------------------------------------ portada de la página
def _constelacion():
    """El sistema al centro y las ocho áreas alrededor, con la información viajando entre ellas.
    Los nombres van en HTML encima del dibujo: el traductor no entra en los svg."""
    cx, cy = 300, 270
    lineas, puntos, nodos, rotulos = "", "", "", ""
    detalle = ""
    for i, (nombre, (sub, pasa)) in enumerate(zip(_cortos(), _detalles())):
        a = math.radians(-90 + i * 45)
        x, y = cx + 205 * math.cos(a), cy + 200 * math.sin(a)
        mx, my = cx + 118 * math.cos(a + .42), cy + 115 * math.sin(a + .42)
        camino = f"M{x:.0f} {y:.0f}Q{mx:.0f} {my:.0f} {cx} {cy}"
        lineas += f'<path id="sm-c{i}" class="sm-hilo" d="{camino}"/>'
        vuelta = ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' if i % 2 else ""
        puntos += (f'<circle class="sm-dato" r="4"><animateMotion dur="{2.6 + (i % 3) * .5:.1f}s" begin="-{i * .37:.2f}s" repeatCount="indefinite"{vuelta}>'
                   f'<mpath href="#sm-c{i}"/></animateMotion></circle>')
        nodos += f'<circle class="sm-nodo__p" id="sm-n{i}" cx="{x:.0f}" cy="{y:.0f}" r="8"/>'
        ty = y - 36 if y < cy - 40 else y + 38
        detalle += f'<p data-d="{i}"{"" if not i else " hidden"}><b>{nombre}</b><span>{pasa}</span></p>'
        rotulos += f'<a class="sm-rot" href="#area-{i + 1}" data-area="{i}" style="left:{x / 6:.1f}%;top:{ty / 5.4:.1f}%"><b>{nombre}</b><small>{sub}</small></a>'
    ondas = "".join(f'<circle class="sm-onda" cx="{cx}" cy="{cy}" r="62" style="animation-delay:{i * 1.1}s"/>' for i in range(3))
    return f'''<div class="sm-diagrama"><div class="sm-cielo" role="group" aria-label="{e("Tu sistema al centro, conectado con cada área de la empresa", "Your system at the center, connected to every area of the company")}">
      <svg viewBox="0 0 600 540" aria-hidden="true"><ellipse class="sm-orbita" cx="{cx}" cy="{cy}" rx="205" ry="200"/>{ondas}{lineas}{puntos}
      <circle class="sm-nucleo" cx="{cx}" cy="{cy}" r="62"/>{nodos}</svg>
      <b class="sm-centro">{e("Tu sistema", "Your system")}</b>{rotulos}
    </div>
    <div class="sm-detalle">{detalle}<a href="#construimos" data-ir>{e("Ver todo sobre esta parte", "See everything about this part")} <span aria-hidden="true">↓</span></a></div></div>'''


def _hero(wa):
    puntos = "".join(f"<li>{p}</li>" for p in (e("Diagnóstico gratis", "Free assessment"), e("Precio cerrado por etapa", "Fixed price per stage"),
                                              e("El código y los datos a tu nombre", "Code and data in your name")))
    return f'''<section class="sm-hero">
    <div class="w">
      <nav class="pg-miga" aria-label="{e("Ruta", "Breadcrumb")}"><a href="/">{e("Inicio", "Home")}</a><span>/</span><span>{e("Software a medida", "Custom software")}</span></nav>
      <div class="sm-hero__caja">
        <div>
          <p class="sm-etq">{e("Software a medida · Panamá", "Custom software · Panama")}</p>
          <h1><span>{e("Toda tu empresa,", "Your whole company,")}</span> <em>{e("en un solo sistema", "in a single system")}</em></h1>
          <p class="sm-hero__sub">{e("CRM, ERP, inventario, personal, finanzas, portales para clientes e integraciones. Partimos de tu problema, no de un programa ya armado.", "CRM, ERP, inventory, staff, finance, customer portals and integrations. We start from your problem, not from an off-the-shelf program.")}</p>
          <div class="sm-btns"><a class="btn btn--v" href="{wa}" target="_blank" rel="noopener">{e("Cuéntanos tu caso", "Tell us your case")}</a><a class="sm-enlace" href="#ejemplo">{e("Ver un ejemplo completo", "See a full example")} <span aria-hidden="true">↓</span></a></div>
          <ul class="sm-puntos">{puntos}</ul>
        </div>
        {_constelacion()}
      </div>
    </div>
  </section>
  <nav class="sm-indice" aria-label="{e("En esta página", "On this page")}"><div class="w">
    <a href="#construimos">{e("Qué construimos", "What we build")}</a><a href="#ejemplo">{e("Un ejemplo completo", "A full example")}</a><a href="#conectar">{e("Si ya tienes un sistema", "If you already have a system")}</a><a href="#trabajo">{e("Cómo trabajamos", "How we work")}</a><a href="#preguntas">{e("Preguntas", "Questions")}</a><a href="#contacto">{e("Contáctanos", "Contact us")}</a>
  </div></nav>'''


# ------------------------------------------------------------------------------------------------ catálogo
def _areas():
    return [
        (e("Clientes y ventas", "Customers and sales"), e("Que ningún cliente se quede sin respuesta.", "No customer left without an answer."),
         [e("Ficha de cada cliente con su historial", "A record of each customer with their history"), e("Seguimiento de cotizaciones", "Quote follow-up"),
          e("Recordatorios para volver a llamar", "Reminders to call back"), e("Metas y avance por vendedor", "Goals and progress per salesperson"), e("Mensajes a quienes dieron permiso", "Messages to people who opted in")]),
        (e("Operación e inventario", "Operations and inventory"), e("Saber qué hay, qué falta y qué se pierde.", "Know what you have, what's missing and what's lost."),
         [e("Existencias por sucursal o bodega", "Stock per branch or warehouse"), e("Pedidos a proveedores", "Purchase orders to suppliers"), e("Producción y recetas", "Production and recipes"),
          e("Mermas con motivo y foto", "Waste with reason and photo"), e("Alertas antes de quedarte sin algo", "Alerts before you run out")]),
        (e("Personal", "Staff"), e("Horarios, asistencia y pagos variables sin pelear con hojas.", "Schedules, attendance and variable pay without spreadsheet fights."),
         [e("Horarios y turnos", "Schedules and shifts"), e("Asistencia y tardanzas", "Attendance and tardiness"), e("Permisos y vacaciones", "Leave and vacations"),
          e("Bonos e incentivos calculados", "Calculated bonuses and incentives"), e("Listas de apertura y cierre", "Opening and closing checklists")]),
        (e("Finanzas", "Finance"), e("Que la plata cuadre y se vea a tiempo.", "Money that balances and shows up on time."),
         [e("Cierres de caja", "Cash closings"), e("Gastos con su factura", "Expenses with their invoice"), e("Cuentas por cobrar y por pagar", "Receivables and payables"),
          e("Conciliación con el banco", "Bank reconciliation"), e("Margen por producto y sucursal", "Margin per product and branch")]),
        (e("Reportes de gerencia", "Management reporting"), e("Decidir con las cifras de hoy, no con las del mes pasado.", "Decide with today's numbers, not last month's."),
         [e("Ventas en vivo", "Live sales"), e("Comparación entre sucursales", "Branch comparison"), e("Lo que más y menos se vende", "Best and worst sellers"),
          e("Reportes que llegan solos por correo", "Reports that arrive by email on their own"), e("Descarga en Excel", "Excel export")]),
        (e("Tus clientes en línea", "Your customers online"), e("Que pidan, paguen y consulten sin escribirte.", "Let them order, pay and check without messaging you."),
         [e("Pedidos y reservas", "Orders and bookings"), e("Catálogo y tienda", "Catalog and store"), e("Portal para ver su pedido o su cuenta", "A portal to see their order or account"),
          e("Cobros con Yappy o tarjeta", "Yappy or card payments"), e("Avisos por WhatsApp", "WhatsApp notifications")]),
        (e("Conexiones", "Connections"), e("Que tus programas compartan la información.", "Your programs sharing information."),
         [e("Punto de venta", "Point of sale"), e("Movimientos del banco", "Bank transactions"), e("Plataformas de delivery", "Delivery platforms"),
          e("WhatsApp y correo", "WhatsApp and email"), e("Las hojas de cálculo que ya usas", "The spreadsheets you already use")]),
        (e("Inteligencia artificial", "Artificial intelligence"), e("Para lo repetitivo, con una persona al mando.", "For repetitive work, with a person in charge."),
         [e("Bot que atiende y toma pedidos", "A bot that answers and takes orders"), e("Lectura de facturas y documentos", "Invoice and document reading"), e("Respuestas sugeridas a tu equipo", "Suggested replies for your team"),
          e("Gastos ordenados por categoría", "Expenses sorted by category"), e("Resumen del día", "Daily summary")]),
    ]


def _catalogo(wa):
    items = ""
    for i, (titulo, frase, cosas) in enumerate(_areas()):
        lista = "".join(f'<li style="--i:{j}">{x}</li>' for j, x in enumerate(cosas))
        items += f'''<div class="sm-it{"" if i else " es"}" id="area-{i + 1}">
        <h3><button type="button" aria-expanded="{"false" if i else "true"}"><span>{i + 1:02d}</span>{titulo}<i></i></button></h3>
        <div class="sm-it__p"><svg class="sm-ico" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="{ICONOS[i]}"/></svg>
          <p>{frase}</p><ul>{lista}</ul></div></div>'''
    return f'''<section class="w sm-sec" id="construimos">
    <header class="sm-cab" data-v><p class="sm-etq">{e("Qué construimos", "What we build")}</p><h2>{e("Todo lo que podemos hacer por tu empresa", "Everything we can do for your company")}</h2>
      <p>{e("Puedes pedir una sola parte o varias conectadas entre sí. Empezamos por la que más te duele.", "Ask for a single part or several connected ones. We start with the one that hurts most.")}</p></header>
    <div class="sm-idx">{items}</div>
    <p class="sm-nota">{e("Las conexiones con otros programas dependen de que ese proveedor permita el acceso.", "Connections to other programs depend on that provider allowing access.")} <a href="{wa}" target="_blank" rel="noopener">{e("¿Lo tuyo no está en la lista? Escríbenos.", "Is yours not on the list? Write to us.")}</a></p>
  </section>'''


# ------------------------------------------------------------------------------------------------ ejemplo completo
def _fila(i, a, b, c="", tono=""):
    return f'<li style="--i:{i}"><b>{a}</b><span>{b}</span><em class="{tono}">{c}</em></li>'


def _cifra(i, nombre, valor, nota, tono=""):
    return f'<div style="--i:{i}"><small>{nombre}</small><b>{valor}</b><span class="{tono}">{nota}</span></div>'


def _telefono(titulo, cuerpo):
    return f'<div class="sm-tel"><div class="sm-tel__cab"><i></i><b>{titulo}</b></div><div class="sm-tel__c">{cuerpo}</div></div>'


def _momentos():
    """(hora, título, qué pasa, antes, pantalla)"""
    resumen = _telefono(e("Tu sistema", "Your system"), f'''<div class="in" style="--i:0"><b>{e("Resumen de ayer", "Yesterday's summary")}</b></div>
        <div class="in" style="--i:1">{e("Ventas: $2,410 en las 3 sucursales", "Sales: $2,410 across the 3 branches")}</div>
        <div class="in" style="--i:2">{e("Pedidos por entregar hoy: 7", "Orders to deliver today: 7")}</div>
        <div class="in" style="--i:3">{e("Por cobrar esta semana: $1,180", "To collect this week: $1,180")}</div>
        <div class="in ojo" style="--i:4">{e("Ojo: quedan pocos tubos PVC en Norte", "Heads up: few PVC pipes left at Norte")}</div>''')
    entrada = f'''<ul class="sm-filas">{_fila(0, "Luis P.", e("Centro · bodega", "Centro · warehouse"), e("7:52 a tiempo", "7:52 on time"), "ok")}
        {_fila(1, "Ana G.", e("Centro · caja", "Centro · cashier"), e("7:58 a tiempo", "7:58 on time"), "ok")}
        {_fila(2, e("Kevin R."), e("Oeste · ventas", "Oeste · sales"), e("8:14 tarde", "8:14 late"), "ojo")}
        {_fila(3, e("Marisol T."), e("Norte · caja", "Norte · cashier"), e("7:49 a tiempo", "7:49 on time"), "ok")}
        {_fila(4, e("Joel M."), e("Entregas", "Deliveries"), e("Día libre", "Day off"))}</ul>
      <p class="sm-aviso">{e("El sistema ya sabe quién cubre la entrega de hoy.", "The system already knows who covers today's delivery.")}</p>'''
    chat = _telefono(e("Ferretería", "Hardware store"), f'''<div class="out" style="--i:0">{e("Buenas, necesito 20 sacos de cemento y 10 varillas para hoy", "Hi, I need 20 bags of cement and 10 rebars for today")}</div>
        <div class="in" style="--i:2">{e("Claro. Son $290.00 más $10.00 de entrega. ¿A qué dirección?", "Sure. That's $290.00 plus $10.00 delivery. What address?")}</div>
        <div class="out" style="--i:4">{e("A la obra de Vista Hermosa", "To the Vista Hermosa site")}</div>''')
    pedido = f'''<div class="sm-dos">{chat}
        <div class="sm-recibo"><b>{e("Pedido 1048", "Order 1048")}</b>
          <ul><li style="--i:1"><span>{e("20 sacos de cemento", "20 bags of cement")}</span><em>$230.00</em></li><li style="--i:3"><span>{e("10 varillas", "10 rebars")}</span><em>$60.00</em></li><li style="--i:5"><span>{e("Entrega", "Delivery")}</span><em>$10.00</em></li></ul>
          <p style="--i:6"><span>Total</span><em>$300.00</em></p></div></div>'''
    bodega = f'''<ul class="sm-filas">{_fila(0, e("Cemento", "Cement"), e("20 sacos · pasillo 3", "20 bags · aisle 3"), e("Listo", "Picked"), "ok")}
        {_fila(1, e("Varillas", "Rebar"), e("10 unidades · patio", "10 units · yard"), e("Listo", "Picked"), "ok")}</ul>
      <div class="sm-cifras">{_cifra(2, e("Cemento en bodega", "Cement in stock"), "44", e("bajo el mínimo de 50", "below the minimum of 50"), "ojo")}{_cifra(3, e("Varillas en patio", "Rebar in yard"), "170", e("suficiente", "enough"), "ok")}</div>
      <p class="sm-aviso">{e("Pedido sugerido al proveedor: 100 sacos de cemento.", "Suggested purchase order: 100 bags of cement.")} <b>{e("Aprobar", "Approve")}</b></p>'''
    cobro = f'''<ul class="sm-ruta">
        <li style="--i:0"><b>{e("2:05 p. m.", "2:05 p.m.")}</b><span>{e("El repartidor sale con el pedido 1048", "The driver leaves with order 1048")}</span></li>
        <li style="--i:1"><b>{e("2:31 p. m.", "2:31 p.m.")}</b><span>{e("Entregado, con foto de la entrega", "Delivered, with a delivery photo")}</span></li>
        <li style="--i:2"><b>{e("2:33 p. m.", "2:33 p.m.")}</b><span>{e("Entra un Yappy de $300.00", "A $300.00 Yappy comes in")}</span></li>
        <li style="--i:3"><b>{e("2:33 p. m.", "2:33 p.m.")}</b><span>{e("El sistema lo une al pedido y lo marca pagado", "The system matches it to the order and marks it paid")}</span></li></ul>
      <p class="sm-aviso">{e("El cliente recibe su comprobante por WhatsApp.", "The customer gets a receipt on WhatsApp.")}</p>'''
    cierre = f'''<table class="sm-tabla"><thead><tr><th>{e("Forma de pago", "Payment method")}</th><th>{e("Sistema", "System")}</th><th>{e("Caja o banco", "Drawer or bank")}</th><th>{e("Diferencia", "Difference")}</th></tr></thead>
        <tbody><tr style="--i:0"><td>Yappy</td><td>$1,240.00</td><td>$1,240.00</td><td class="ok">$0.00</td></tr>
        <tr style="--i:1"><td>{e("Tarjeta", "Card")}</td><td>$860.00</td><td>$860.00</td><td class="ok">$0.00</td></tr>
        <tr style="--i:2"><td>{e("Efectivo", "Cash")}</td><td>$540.00</td><td>$535.00</td><td class="ojo">-$5.00</td></tr></tbody>
        <tfoot><tr style="--i:3"><td>Total</td><td>$2,640.00</td><td>$2,635.00</td><td class="ojo">-$5.00</td></tr></tfoot></table>
      <p class="sm-aviso">{e("Faltan $5.00 en el efectivo de la sucursal Oeste.", "$5.00 missing from the Oeste branch cash.")} <b>{e("Revisar", "Review")}</b></p>'''
    barras = "".join(f'<div style="--i:{i}"><em>{v}</em><i style="--h:{h}%"></i><small>{n}</small></div>' for i, (n, v, h) in enumerate(
        (("Centro", "$21,400", 100), (e("Oeste", "Oeste"), "$16,900", 79), ("Norte", "$12,300", 57))))
    mes = f'''<div class="sm-cifras">{_cifra(0, e("Ventas del mes", "Sales this month"), "$50,600", e("9 % más que el anterior", "9% more than last month"), "ok")}{_cifra(1, e("Lo que más deja", "Most profitable"), e("Pintura", "Paint"), e("38 % de margen", "38% margin"), "ok")}{_cifra(2, e("Bonos del equipo", "Team bonuses"), "$640", e("listos para aprobar", "ready to approve"))}</div>
      <div class="sm-barras">{barras}</div>
      <p class="sm-aviso">{e("Norte vende menos, pero es la que más pierde por falta de inventario.", "Norte sells less, but loses the most to stockouts.")}</p>'''
    return [
        (e("7:00 a. m.", "7:00 a.m."), e("El día llega resumido", "The day arrives summarized"),
         e("Antes de abrir, el dueño recibe en su WhatsApp lo que pasó ayer y lo que hay que atender hoy.", "Before opening, the owner gets on WhatsApp what happened yesterday and what needs attention today."),
         e("Llamar a cada sucursal para preguntar.", "Calling each branch to ask."), resumen),
        (e("8:00 a. m.", "8:00 a.m."), e("El equipo marca su entrada", "The team clocks in"),
         e("Cada persona marca desde el celular o una tablet. Las tardanzas quedan anotadas para los bonos.", "Each person clocks in from a phone or tablet. Late arrivals are recorded for bonuses."),
         e("Una libreta que se revisaba a fin de mes.", "A notebook checked at month end."), entrada),
        (e("10:15 a. m.", "10:15 a.m."), e("Un cliente pide por WhatsApp", "A customer orders on WhatsApp"),
         e("El bot cotiza con los precios cargados y el pedido entra solo al sistema. Una persona puede intervenir cuando quiera.", "The bot quotes with your prices and the order goes into the system on its own. A person can step in at any time."),
         e("El pedido anotado en un papel o perdido en un chat.", "The order on a slip of paper or lost in a chat."), pedido),
        (e("10:40 a. m.", "10:40 a.m."), e("La bodega lo prepara", "The warehouse gets it ready"),
         e("La bodega ve qué sacar y de dónde. El inventario baja solo y avisa cuando toca pedir.", "The warehouse sees what to pick and where. Stock updates itself and warns when it's time to reorder."),
         e("Enterarse de que no había cemento cuando ya estaba vendido.", "Finding out there was no cement after it was sold."), bodega),
        (e("2:30 p. m.", "2:30 p.m."), e("Se entrega y se cobra", "Delivered and paid"),
         e("La entrega queda con foto y el pago se une al pedido correcto sin que nadie lo busque.", "Delivery is logged with a photo and the payment is matched to the right order without anyone looking for it."),
         e("Comparar capturas de Yappy con los pedidos.", "Matching Yappy screenshots against orders."), cobro),
        (e("7:00 p. m.", "7:00 p.m."), e("La caja se cierra", "Cash closing"),
         e("El sistema compara lo vendido con lo que hay en caja y en el banco, y señala la diferencia.", "The system compares sales with the drawer and the bank, and points out the difference."),
         e("Una hora de sumas, y el descuadre aparecía días después.", "An hour of sums, and the gap showed up days later."), cierre),
        (e("Fin de mes", "Month end"), e("La gerencia decide con datos", "Management decides with data"),
         e("Ventas, márgenes y bonos ya calculados, por sucursal, y descargables en Excel.", "Sales, margins and bonuses already calculated, per branch, and downloadable to Excel."),
         e("Tres días armando hojas para saber cómo fue el mes.", "Three days building spreadsheets to know how the month went."), mes),
    ]


def _ejemplo():
    momentos = _momentos()
    linea = "".join(f'<button type="button" role="tab" id="sm-t{i}" aria-controls="sm-p{i}" aria-selected="{"true" if not i else "false"}"><i></i><b>{m[0]}</b><small>{m[1]}</small></button>'
                    for i, m in enumerate(momentos))
    paneles = "".join(
        f'''<div class="sm-momento" role="tabpanel" id="sm-p{i}" aria-labelledby="sm-t{i}"{"" if not i else " hidden"}>
        <div class="sm-momento__texto"><span>{hora}</span><h3>{titulo}</h3><p>{que}</p><p class="sm-antes"><small>{e("Antes", "Before")}</small><s>{antes}</s></p></div>
        <div class="sm-escena">{cuerpo}</div></div>'''
        for i, (hora, titulo, que, antes, cuerpo) in enumerate(momentos))
    return f'''<section class="sm-ej" id="ejemplo">
    <div class="w">
      <header class="sm-cab" data-v><p class="sm-etq">{e("Un ejemplo completo", "A full example")}</p><h2>{e("Un día en una ferretería con tres sucursales", "A day at a hardware store with three branches")}</h2>
        <p>{e("Es un negocio inventado, para que veas cómo todo se conecta. El tuyo tendrá sus propios pasos.", "It's a made-up business, so you can see how everything connects. Yours will have its own steps.")}</p></header>
      <div class="sm-linea" role="tablist" aria-label="{e("Momentos del día", "Moments of the day")}">{linea}</div>
      {paneles}
      <div class="sm-pasar"><button type="button" data-pasar="-1">{e("← Anterior", "← Previous")}</button><button type="button" data-pasar="1">{e("Siguiente →", "Next →")}</button></div>
    </div>
  </section>'''


# ------------------------------------------------------------------------------------------------ resto
def _conectar():
    pasos = "".join(f'<li style="--i:{i}"><i>{i + 1}</i><b>{t}</b><span>{d}</span></li>' for i, (t, d) in enumerate((
        (e("Tu programa de siempre", "Your usual program"), e("Tu equipo lo sigue usando igual.", "Your team keeps using it as before.")),
        (e("Traemos tus datos", "We pull your data"), e("Ventas, productos, clientes y sucursales.", "Sales, products, customers and branches.")),
        (e("Tu tablero", "Your dashboard"), e("Ordenado como tú quieres verlo.", "Arranged the way you want to see it.")))))
    filas = "".join(f'<li data-v><b>{si}</b><i aria-hidden="true"></i><span>{entonces}</span></li>' for si, entonces in (
        (e("Si tu sistema tiene API", "If your system has an API"), e("Nos conectamos con tus credenciales y los datos llegan solos, casi al momento.", "We connect with your credentials and data arrives on its own, almost instantly.")),
        (e("Si solo exporta Excel o CSV", "If it only exports Excel or CSV"), e("Subes el archivo y el sistema lo ordena, lo guarda y lo grafica.", "You upload the file and the system sorts, stores and charts it.")),
        (e("Si no permite ninguna de las dos", "If it allows neither"), e("Te lo decimos antes de empezar y vemos qué otra salida hay.", "We tell you before starting and look for another way."))))
    return f'''<section class="w sm-sec" id="conectar">
    <header class="sm-cab" data-v><p class="sm-etq">{e("Si ya tienes un sistema", "If you already have a system")}</p><h2>{e("No tienes que cambiar de programa", "You don't have to switch programs")}</h2>
      <p>{e("Si ya usas un punto de venta o un CRM, podemos construir encima: tus datos, presentados como te sirven.", "If you already use a point of sale or CRM, we can build on top: your data, presented the way it helps you.")}</p></header>
    <ol class="sm-flujo" data-v><svg viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true"><path d="M167 40C278 6 389 6 500 40S722 74 833 40"/></svg>{pasos}</ol>
    <ul class="sm-casos">{filas}</ul>
  </section>'''


def _trabajo():
    etapas = [
        (e("Diagnóstico", "Assessment"), e("Nos cuentas cómo trabajas y dónde se traba.", "You tell us how you work and where it gets stuck."), e("Un resumen de qué resolver primero", "A summary of what to solve first")),
        (e("Propuesta", "Proposal"), e("Definimos alcance, etapas y plazos.", "We define scope, stages and timing."), e("Precio cerrado por etapa, por escrito", "A fixed price per stage, in writing")),
        (e("Diseño", "Design"), e("Dibujamos las pantallas antes de programar.", "We sketch the screens before coding."), e("Las pantallas, para aprobarlas", "The screens, for you to approve")),
        (e("Construcción", "Build"), e("Entregamos por partes que ya se pueden usar.", "We deliver in parts you can already use."), e("Cada etapa funcionando", "Each stage working")),
        (e("Entrega y soporte", "Handover and support"), e("Capacitamos a tu equipo y seguimos pendientes.", "We train your team and stay with you."), e("Sistema, código y documentación", "System, code and documentation")),
    ]
    filas = "".join(f'<li style="--i:{i}"><i>{i + 1}</i><h3>{t}</h3><p>{d}</p><p class="sm-recibes"><small>{e("Recibes", "You get")}</small>{r}</p></li>'
                    for i, (t, d, r) in enumerate(etapas))
    tuyo = "".join(f'<li data-v><b>{t}</b><span>{d}</span></li>' for t, d in (
        (e("Tuyo", "Yours"), e("El código y los datos quedan a nombre de tu empresa.", "The code and data belong to your company.")),
        (e("Con permisos", "With permissions"), e("Cada persona ve solo lo que le toca.", "Each person sees only what they need.")),
        (e("Respaldado", "Backed up"), e("Copias de seguridad según lo que acordemos.", "Backups as agreed.")),
        (e("Documentado", "Documented"), e("Para que no dependas de una sola persona.", "So you don't depend on a single person."))))
    return f'''<section class="w sm-sec" id="trabajo">
    <header class="sm-cab" data-v><p class="sm-etq">{e("Cómo trabajamos", "How we work")}</p><h2>{e("Cinco etapas, sin sorpresas", "Five stages, no surprises")}</h2>
      <p>{e("El diagnóstico es gratis y no te compromete a nada.", "The assessment is free and commits you to nothing.")}</p></header>
    <ol class="sm-camino" data-v>{filas}</ol>
    <ul class="sm-tuyo">{tuyo}</ul>
  </section>'''


def _faqs():
    return [
        (e("¿Cuánto cuesta un software a medida?", "How much does custom software cost?"), e("Depende del alcance. Después del diagnóstico gratis lo dividimos en etapas y te damos un precio cerrado por cada una.", "It depends on the scope. After the free assessment we split it into stages and give you a fixed price for each one.")),
        (e("¿Cuánto tarda?", "How long does it take?"), e("Depende de lo que haya que construir. El plazo de cada etapa va por escrito en la propuesta, antes de empezar.", "It depends on what needs building. Each stage's timing is written in the proposal before we start.")),
        (e("¿Sirve para un negocio pequeño?", "Is it for a small business?"), e("Sí, si hay un problema que te cuesta tiempo o dinero. Se puede empezar por una sola parte y crecer después. Si algo ya hecho te sirve, te lo decimos.", "Yes, if there's a problem costing you time or money. You can start with one part and grow later. If something off the shelf works for you, we'll tell you.")),
        (e("¿Funciona en el celular?", "Does it work on phones?"), e("Sí. Se usa desde el navegador del celular, la tablet o la computadora.", "Yes. It runs in the browser on your phone, tablet or computer.")),
        (e("¿Qué pasa con la información de mi empresa?", "What happens to my company's information?"), e("Es tuya. Entra solo quien tú autorices, y el acuerdo por escrito dice cómo se cuida y qué pasa si dejamos de trabajar juntos.", "It's yours. Only people you authorize get in, and the written agreement says how it's protected and what happens if we stop working together.")),
        (e("¿Qué pasa después de entregarlo?", "What happens after delivery?"), e("Seguimos con soporte y mejoras, en un plan mensual o por proyecto, como te convenga.", "We continue with support and improvements, monthly or per project, whichever suits you.")),
    ]


def _cierre(numero):
    faqs = "".join(f"<details><summary>{q}<i></i></summary><p>{a}</p></details>" for q, a in _faqs())
    chips = "".join(f'<label><input type="checkbox" value="{i}"><span>{a[0]}</span></label>' for i, a in enumerate(_areas()))
    directo = _wa(numero, "Hola Enlaza Studio, quiero contarles mi caso para un software a medida.")
    return f'''<section class="w sm-sec sm-faq" id="preguntas">
    <header class="sm-cab" data-v><p class="sm-etq">{e("Preguntas", "Questions")}</p><h2>{e("Lo que casi todos preguntan", "What almost everyone asks")}</h2></header>
    <div class="sm-faq__lista">{faqs}</div>
  </section>
  <section class="sm-fin" id="contacto">
    <div class="w">
      <div data-v><h2>{e("Cuéntanos tu caso", "Tell us your case")}</h2>
        <p>{e("Toca lo que te interesa y escribe en tus palabras qué quieres resolver. Se abre WhatsApp con el mensaje listo; tú decides si lo mandas.", "Tap what interests you and describe in your own words what you want to solve. WhatsApp opens with the message ready; you decide whether to send it.")}</p>
        <p class="sm-correo">{e("¿Prefieres correo?", "Prefer email?")} <a href="mailto:hola@enlazastudio.com">hola@enlazastudio.com</a></p></div>
      <form id="sm-form" data-numero="{numero}">
        <span id="sm-intro" hidden>{e("Hola Enlaza Studio, quiero un software a medida.", "Hi Enlaza Studio, I want custom software.")}</span>
        <span id="sm-interes" hidden>{e("Me interesa:", "I'm interested in:")}</span>
        <div class="sm-marcar">{chips}</div>
        <label class="sm-texto"><span>{e("¿Qué te gustaría resolver?", "What would you like to solve?")}</span><textarea rows="2" maxlength="600"></textarea></label>
        <a class="btn btn--v" id="sm-enviar" href="{directo}" target="_blank" rel="noopener">{e("Enviar por WhatsApp", "Send on WhatsApp")}</a>
      </form>
    </div>
  </section>'''


CSS = """<style>
html{scroll-behavior:smooth}
.sm-hero,.sm-ej,.sm-fin{--t:#f2f7f4;--t2:#a9bdb3;--t3:#7f968b;--linea:#1d3429;--linea2:#2b4a3b;--bg:#07130e;color:var(--t);background-color:var(--bg)}
.sm-etq{font-size:12.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#1e9d5c;margin-bottom:12px}
.sm-hero .sm-etq,.sm-ej .sm-etq{color:#4be39a}
.sm-hero{padding:18px 0 44px;background-image:radial-gradient(55% 75% at 76% 45%,rgba(34,211,119,.17),transparent 70%)}
.sm-hero .pg-miga,.sm-hero .pg-miga a{color:var(--t3)}
.sm-hero__caja{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,.88fr);gap:36px;align-items:center}
.sm-hero h1{font-size:clamp(33px,3.7vw,50px);line-height:1.05;letter-spacing:-.03em;font-weight:700}
.sm-hero h1 span{display:block}
.sm-hero h1 em{font-style:normal;background:linear-gradient(90deg,#4be39a,#b4f5d2 60%,#4be39a);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:sm-brillo 7s linear infinite}
@keyframes sm-brillo{to{background-position:-200% 0}}
.sm-hero__sub{font-size:17.5px;color:var(--t2);margin-top:18px;max-width:50ch}
.sm-btns{display:flex;flex-wrap:wrap;gap:12px 26px;margin-top:26px;align-items:center}
.sm-enlace{font-weight:600;border-bottom:1px solid var(--linea2);padding-bottom:3px}
.sm-enlace:hover{border-color:#4be39a;color:#4be39a}
.sm-puntos{list-style:none;margin:28px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:8px 22px;font-size:13.5px;color:var(--t2)}
.sm-puntos li::before{content:"✓ ";color:#4be39a;font-weight:700}
.sm-cielo{position:relative;width:100%}
.sm-cielo svg{display:block;width:100%;height:auto;overflow:visible}
.sm-rot{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;line-height:1.25;color:#d7e8df;white-space:nowrap;padding:4px 6px}
.sm-rot b{font-size:clamp(13px,1.3vw,16px);font-weight:600;transition:color .25s}
.sm-rot small{font-size:11.5px;color:#7f968b;transition:color .25s}
.sm-rot:hover b,.sm-rot.on b{color:#4be39a}
.sm-rot.on small{color:#d7e8df}
.sm-detalle{text-align:center;margin-top:18px;display:flex;flex-direction:column;align-items:center;gap:8px}
.sm-detalle p{min-height:74px;max-width:42ch;animation:sm-entra .35s ease both}
.sm-detalle p[hidden]{display:none}
.sm-detalle p b{display:block;font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:#4be39a;margin-bottom:5px}
.sm-detalle p span{font-size:16.5px;line-height:1.45;color:#eaf5ef}
.sm-detalle a{font-size:13.5px;font-weight:600;color:var(--t2);border-bottom:1px solid var(--linea2);padding-bottom:2px}
.sm-detalle a:hover{color:#4be39a;border-color:#4be39a}
.sm-centro{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:17%;text-align:center;line-height:1.2;font-size:clamp(14px,1.7vw,21px);color:#fff;pointer-events:none}
.sm-orbita{fill:none;stroke:#2b4a3b;stroke-dasharray:2 9;animation:sm-gira 14s linear infinite}
@keyframes sm-gira{to{stroke-dashoffset:-220}}
.sm-hilo{fill:none;stroke:rgba(75,227,154,.28);stroke-width:1.4}
.sm-dato{fill:#8ff5c2;filter:drop-shadow(0 0 6px #4be39a)}
.sm-nucleo{fill:#1f9d60}
.sm-onda{fill:none;stroke:#4be39a;transform-origin:300px 270px;animation:sm-onda 3.3s ease-out infinite;opacity:0}
@keyframes sm-onda{0%{transform:scale(1);opacity:.55}100%{transform:scale(1.9);opacity:0}}
.sm-nodo__p{fill:#07130e;stroke:#4be39a;stroke-width:2.5;transition:fill .3s,stroke-width .3s}
.sm-nodo__p.on{fill:#4be39a;stroke:rgba(75,227,154,.3);stroke-width:12}
.sm-hilo.on{stroke:#4be39a;stroke-width:2.6}
.sm-indice{position:sticky;top:72px;z-index:20;background:var(--bg);border-bottom:1px solid var(--linea)}
.sm-indice .w{display:flex;gap:28px;overflow-x:auto;scrollbar-width:none}
.sm-indice a{flex:none;padding:14px 0;font-size:14px;font-weight:600;color:var(--t2);border-bottom:2px solid transparent}
.sm-indice a:hover{color:var(--t);border-color:var(--v)}
#construimos{margin-bottom:clamp(72px,8vw,112px)}
.sm-sec{padding-top:clamp(64px,7vw,104px);scroll-margin-top:60px}
.sm-cab{max-width:700px;margin-bottom:36px}
.sm-cab h2{font-size:clamp(28px,3.4vw,46px);line-height:1.1;letter-spacing:-.025em}
.sm-cab>p:last-child:not(.sm-etq){color:var(--t2);font-size:16.5px;margin-top:12px}
.sm-idx{position:relative;min-height:540px}
.sm-it{scroll-margin-top:140px}
.sm-it h3{width:44%;font-size:inherit;margin:0}
.sm-it button{width:100%;display:flex;align-items:center;gap:16px;background:none;border:0;border-bottom:1px solid var(--linea);padding:17px 0;font:inherit;font-size:clamp(19px,2.1vw,28px);font-weight:700;letter-spacing:-.015em;color:var(--t3);text-align:left;cursor:pointer;transition:color .25s,padding .25s}
.sm-it button span{font-size:12.5px;font-weight:700;color:var(--v2);letter-spacing:0;min-width:22px}
.sm-it button i{margin-left:auto;height:2px;width:0;background:var(--v);transition:width .45s}
.sm-it button:hover{color:var(--t)}
.sm-it.es button{color:var(--t);padding-left:8px}
.sm-it.es button i{width:64px}
.sm-it__p{position:absolute;left:52%;right:0;top:0;display:none}
.sm-it.es .sm-it__p{display:block}
.sm-ico{width:112px;height:112px;fill:none;stroke:var(--v2);stroke-width:1.1;stroke-linecap:round;stroke-linejoin:round}
.sm-ico path{stroke-dasharray:1;stroke-dashoffset:1;animation:sm-dibuja 1.3s ease forwards}
@keyframes sm-dibuja{to{stroke-dashoffset:0}}
.sm-it__p>p{font-size:clamp(22px,2.4vw,30px);font-weight:600;line-height:1.25;letter-spacing:-.015em;margin:20px 0 22px}
.sm-it__p ul{list-style:none;margin:0 0 0 6px;padding:0;border-left:1px solid var(--linea2)}
.sm-it__p li{position:relative;padding:9px 0 9px 28px;font-size:16.5px;color:var(--t2);animation:sm-entra .4s ease both;animation-delay:calc(var(--i)*.09s + .15s)}
.sm-it__p li::before{content:"";position:absolute;left:0;top:50%;width:18px;height:1px;background:var(--v)}
.sm-it__p li::after{content:"";position:absolute;left:16px;top:calc(50% - 3px);width:7px;height:7px;border-radius:50%;background:var(--v)}
@keyframes sm-entra{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.sm-nota{margin-top:26px;font-size:14px;color:var(--t3)}
.sm-nota a{color:var(--v2);font-weight:600}
.sm-ej{padding:48px 0;background-image:radial-gradient(50% 55% at 78% 70%,rgba(34,211,119,.14),transparent 70%);scroll-margin-top:60px}
.sm-linea{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));position:relative;--p:0}
.sm-linea::before,.sm-linea::after{content:"";position:absolute;left:7.14%;top:7px;height:2px;background:var(--linea2)}
.sm-linea::before{right:7.14%}
.sm-linea::after{width:calc(var(--p)*85.72%);background:#4be39a;transition:width .5s;box-shadow:0 0 12px #4be39a}
.sm-linea button{position:relative;z-index:1;background:none;border:0;font:inherit;color:var(--t3);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;padding:0 6px;text-align:center}
.sm-linea i{width:16px;height:16px;border-radius:50%;background:var(--bg);border:2px solid var(--linea2);transition:.25s}
.sm-linea b{font-size:13.5px;color:var(--t2)}.sm-linea small{font-size:11.5px;line-height:1.3}
.sm-linea button.paso i{background:#4be39a;border-color:#4be39a}
.sm-linea button[aria-selected="true"] i{background:#4be39a;border-color:#4be39a;box-shadow:0 0 0 6px rgba(75,227,154,.2);transform:scale(1.2)}
.sm-linea button[aria-selected="true"] b{color:#4be39a}
.sm-linea button[aria-selected="true"] small{color:var(--t)}
.sm-ej .sm-cab{max-width:none;margin-bottom:24px}
.sm-ej .sm-cab h2{font-size:clamp(27px,3vw,40px)}
.sm-momento{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:56px;margin-top:22px;align-items:center;min-height:380px}
.sm-momento[hidden]{display:none}
.sm-momento__texto{animation:sm-entra .45s ease both}
.sm-momento__texto span{display:block;font-size:clamp(34px,4.4vw,60px);font-weight:700;letter-spacing:-.03em;color:#4be39a;line-height:1}
.sm-momento__texto h3{font-size:clamp(22px,2.3vw,30px);margin:14px 0 12px;line-height:1.2}
.sm-momento__texto p{color:var(--t2);font-size:16px}
.sm-momento__texto .sm-antes{margin-top:22px;padding-top:14px;border-top:1px solid var(--linea);font-size:14.5px}
.sm-antes small{display:block;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#e2b25a;margin-bottom:3px}
.sm-antes s{color:var(--t3);text-decoration-color:rgba(226,178,90,.7)}
.sm-escena .ok{color:#4be39a}.sm-escena .ojo{color:#f0c060}
.sm-escena [style*="--i"]{animation:sm-entra .45s ease both;animation-delay:calc(var(--i)*.14s + .1s)}
.sm-tel{width:min(330px,100%);margin-inline:auto;border:7px solid #16291f;border-radius:36px;background:#0b1c14;overflow:hidden;box-shadow:0 40px 90px -40px rgba(0,0,0,.9),0 0 0 1px #2b4a3b}
.sm-tel__cab{display:flex;align-items:center;gap:10px;padding:13px 16px;background:#12382a}
.sm-tel__cab i{width:26px;height:26px;border-radius:50%;background:#2fbf78}
.sm-tel__cab b{font-size:13.5px}
.sm-tel__c{display:flex;flex-direction:column;gap:9px;padding:16px 12px;min-height:290px;font-size:13.5px;justify-content:flex-end}
.sm-tel__c .in,.sm-tel__c .out{padding:9px 12px;border-radius:13px;max-width:90%;line-height:1.45}
.sm-tel__c .in{background:#1b3328;align-self:flex-start;border-bottom-left-radius:3px}
.sm-tel__c .out{background:#14603f;align-self:flex-end;border-bottom-right-radius:3px}
.sm-dos{display:grid;grid-template-columns:1.15fr .85fr;gap:30px;align-items:center}
.sm-recibo b{font-size:19px}
.sm-recibo ul{list-style:none;margin:14px 0;padding:0}
.sm-recibo li,.sm-recibo p{display:flex;justify-content:space-between;gap:10px;padding:10px 0;font-size:14px}
.sm-recibo li{border-bottom:1px dashed var(--linea2);color:var(--t2)}
.sm-recibo em{font-style:normal}
.sm-recibo p{font-size:26px;font-weight:700;color:var(--t);align-items:baseline}
.sm-recibo p em{color:#4be39a}
.sm-filas{list-style:none;margin:0;padding:0;border-top:1px solid var(--linea2)}
.sm-filas li{display:grid;grid-template-columns:120px 1fr auto;gap:12px;padding:14px 2px;border-bottom:1px solid var(--linea);font-size:15.5px}
.sm-filas span{color:var(--t2)}.sm-filas em{font-style:normal;font-weight:700;font-size:13.5px}
.sm-aviso{margin-top:20px;display:flex;justify-content:space-between;gap:14px;align-items:center;font-size:14.5px;color:var(--t2)}
.sm-aviso::before{content:"";flex:none;width:28px;height:2px;background:#4be39a}
.sm-aviso{justify-content:flex-start}
.sm-aviso b{flex:none;margin-left:auto;color:#4be39a;border-bottom:1px solid #4be39a}
.sm-cifras{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;margin-top:22px}
.sm-cifras:first-child{margin-top:0}
.sm-cifras>div{padding:0 18px;border-left:1px solid var(--linea2);display:flex;flex-direction:column;min-width:0}
.sm-cifras>div:first-child{border-left:0;padding-left:0}
.sm-cifras small,.sm-cifras span{font-size:12.5px;color:var(--t3)}
.sm-cifras b{font-size:clamp(28px,3.4vw,46px);letter-spacing:-.03em;line-height:1.15}
.sm-ruta{list-style:none;margin:0;padding:0 0 0 22px;border-left:2px solid var(--linea2);display:flex;flex-direction:column;gap:26px}
.sm-ruta li{position:relative;display:grid;grid-template-columns:90px 1fr;gap:12px;font-size:16px}
.sm-ruta li::before{content:"";position:absolute;left:-29px;top:6px;width:12px;height:12px;border-radius:50%;background:#4be39a;box-shadow:0 0 0 5px rgba(75,227,154,.16)}
.sm-ruta b{font-size:13px;color:var(--t3)}
.sm-tabla{width:100%;border-collapse:collapse;font-size:16px}
.sm-tabla th{text-align:left;font-size:11.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--t3);padding:0 6px 10px}
.sm-tabla td{padding:14px 6px;border-top:1px solid var(--linea)}
.sm-tabla tfoot td{font-weight:700;border-top:2px solid var(--t)}
.sm-barras{display:grid;grid-template-columns:repeat(3,1fr);gap:40px;height:170px;margin-top:26px;border-bottom:1px solid var(--linea2);padding:0 20px}
.sm-barras>div{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;height:100%}
.sm-barras em{font-style:normal;font-size:13.5px;font-weight:700}
.sm-barras i{width:44px;height:calc(var(--h)*.66);background:linear-gradient(180deg,#4be39a,rgba(75,227,154,.08));transform-origin:bottom;animation:sm-sube .8s ease both}
@keyframes sm-sube{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.sm-barras small{font-size:12.5px;color:var(--t2);padding-bottom:7px}
.sm-pasar{display:flex;justify-content:flex-end;gap:26px;margin-top:26px}
.sm-pasar button{font:inherit;font-size:14.5px;font-weight:600;color:var(--t2);background:none;border:0;padding:8px 0;cursor:pointer}
.sm-pasar button:hover{color:#4be39a}
.sm-flujo{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);position:relative;text-align:center}
.sm-flujo>svg{position:absolute;left:0;top:-8px;width:100%;height:80px;fill:none;stroke:var(--v);stroke-width:2;stroke-dasharray:7 9;animation:sm-gira 9s linear infinite}
.sm-flujo>svg path{vector-effect:non-scaling-stroke}
.sm-flujo li{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:0 18px}
.sm-flujo i{font-style:normal;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;font-size:22px;font-weight:700;background:var(--bg);border:2px solid var(--v);color:var(--v2);margin-bottom:8px}
.sm-flujo li:last-of-type i{background:var(--v);color:var(--vt);box-shadow:0 0 0 10px rgba(34,211,119,.16)}
.sm-flujo b{font-size:20px}.sm-flujo span{color:var(--t2);font-size:14.5px;max-width:28ch}
.sm-casos{list-style:none;margin:56px 0 0;padding:0}
.sm-casos li{display:grid;grid-template-columns:minmax(0,1fr) 90px minmax(0,1fr);gap:24px;align-items:center;padding:24px 0;border-top:1px solid var(--linea)}
.sm-casos b{font-size:clamp(20px,2.3vw,30px);letter-spacing:-.02em;line-height:1.2}
.sm-casos i{height:1px;background:var(--v);position:relative;transition:transform .7s ease;transform-origin:left}
.sm-casos i::after{content:"";position:absolute;right:0;top:-4px;width:8px;height:8px;border-top:1px solid var(--v);border-right:1px solid var(--v);transform:rotate(45deg)}
.sm-casos span{color:var(--t2);font-size:16px}
.sm-camino{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));position:relative}
.sm-camino::before{content:"";position:absolute;left:0;right:0;top:27px;height:2px;background:linear-gradient(90deg,var(--v),var(--v2));transform-origin:left;transition:transform 1.6s ease}
.sm-camino li{position:relative;padding:0 18px 0 0;display:flex;flex-direction:column;gap:8px}
.sm-camino li:nth-child(even){padding-top:34px}
.sm-camino i{position:relative;font-style:normal;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:var(--bg);border:2px solid var(--v);font-size:19px;font-weight:700;color:var(--v2)}
.sm-camino li:nth-child(even) i{margin-top:-34px;margin-bottom:34px}
.sm-camino h3{font-size:18px;margin-top:6px}
.sm-camino p{font-size:14px;color:var(--t2)}
.sm-recibes{color:var(--t)!important;font-weight:600}
.sm-recibes small{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--v2);font-weight:700;margin-bottom:2px}
.sm-tuyo{list-style:none;margin:64px 0 0;padding:0}
.sm-tuyo li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px;align-items:baseline;padding:12px 0;border-bottom:1px solid var(--linea)}
.sm-tuyo li:first-child{border-top:1px solid var(--linea)}
.sm-tuyo b{font-size:clamp(28px,4.6vw,60px);letter-spacing:-.035em;line-height:1.1}
.sm-tuyo span{color:var(--t2);font-size:15.5px}
.sm-faq{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:40px;align-items:start}
.sm-faq details{border-bottom:1px solid var(--linea);padding:18px 0}
.sm-faq details:first-child{border-top:1px solid var(--linea2)}
.sm-faq summary{cursor:pointer;font-weight:600;font-size:17px;display:flex;justify-content:space-between;gap:16px;list-style:none}
.sm-faq summary::-webkit-details-marker{display:none}
.sm-faq summary i::before{content:"+";font-style:normal;font-size:22px;color:var(--v2);line-height:1}
.sm-faq details[open] summary i::before{content:"−"}
.sm-faq details p{color:var(--t2);margin-top:8px;font-size:15px}
.sm-fin{margin-top:clamp(72px,8vw,112px);padding:clamp(56px,6vw,90px) 0;background-image:radial-gradient(60% 90% at 0% 100%,rgba(34,211,119,.2),transparent 70%);scroll-margin-top:60px}
.sm-fin .w{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:56px}
.sm-fin h2{font-size:clamp(36px,5vw,66px);line-height:1.02;letter-spacing:-.035em}
.sm-fin p{color:var(--t2);margin-top:16px}
.sm-correo{font-size:14px}.sm-correo a{color:#4be39a;font-weight:600}
.sm-marcar{display:flex;flex-wrap:wrap;gap:10px 24px}
.sm-marcar label{cursor:pointer}
.sm-marcar input{position:absolute;opacity:0;pointer-events:none}
.sm-marcar span{display:block;font-size:19px;font-weight:600;color:var(--t3);padding-bottom:3px;background:linear-gradient(#4be39a,#4be39a) 0 100%/0 2px no-repeat;transition:background-size .35s,color .25s}
.sm-marcar span::before{content:"+ ";color:#4be39a}
.sm-marcar input:checked+span{color:var(--t);background-size:100% 2px}
.sm-marcar input:checked+span::before{content:"✓ "}
.sm-marcar input:focus-visible+span{outline:2px solid #4be39a;outline-offset:3px}
.sm-texto{display:flex;flex-direction:column;gap:4px;margin:28px 0 22px;font-size:13px;color:var(--t3);font-weight:600}
.sm-texto textarea{font:inherit;font-weight:400;font-size:17px;padding:8px 0;border:0;border-bottom:1px solid var(--linea2);background:transparent;color:var(--t);resize:vertical;outline:none}
.sm-texto textarea:focus{border-color:#4be39a}
.sm-js [data-v]{opacity:0;transform:translateY(22px);transition:opacity .7s ease,transform .7s ease}
.sm-js [data-v].visto{opacity:1;transform:none}
.sm-js .sm-camino[data-v],.sm-js .sm-flujo[data-v]{transform:none}
.sm-js .sm-camino[data-v]:not(.visto)::before{transform:scaleX(0)}
.sm-js .sm-casos li:not(.visto) i{transform:scaleX(0)}
@media (max-width:1000px){
  .sm-hero__caja,.sm-momento,.sm-faq,.sm-fin .w{grid-template-columns:minmax(0,1fr)}
  .sm-diagrama{width:100%;max-width:520px;margin:10px auto 0}
  .sm-idx{min-height:0}
  .sm-it h3{width:100%}
  .sm-it__p{position:static;padding:18px 0 26px}
  .sm-it button i{display:none}
  .sm-ico{width:64px;height:64px}
  .sm-linea{display:flex;overflow-x:auto;scrollbar-width:none;gap:4px;padding:6px 0}
  .sm-linea::before,.sm-linea::after{display:none}
  .sm-linea button{flex:0 0 112px}
  .sm-momento{min-height:0;gap:28px;margin-top:28px}
  .sm-pasar{justify-content:space-between}
  .sm-camino{grid-template-columns:minmax(0,1fr);gap:28px}
  .sm-camino::before{left:27px;right:auto;top:0;bottom:0;width:2px;height:auto}
  .sm-js .sm-camino[data-v]:not(.visto)::before{transform:scaleY(0)}
  .sm-camino::before{transform-origin:top}
  .sm-camino li,.sm-camino li:nth-child(even){padding:0 0 0 76px;min-height:56px}
  .sm-camino i,.sm-camino li:nth-child(even) i{position:absolute;left:0;top:0;margin:0}
}
@media (max-width:640px){
  .sm-indice{top:66px}
  .sm-hero .pg-miga{margin-bottom:20px}
  .sm-rot small{display:none}
  .sm-aviso::before{display:none}
  .sm-btns .btn{width:100%;justify-content:center}
  .sm-flujo{grid-template-columns:1fr;gap:30px}
  .sm-flujo>svg{display:none}
  .sm-casos li{grid-template-columns:1fr;gap:6px}
  .sm-casos i{display:none}
  .sm-dos{grid-template-columns:minmax(0,1fr)}
  .sm-cifras{grid-auto-flow:row;grid-template-columns:1fr 1fr;row-gap:18px}
  .sm-cifras>div{padding:0 0 0 12px}
  .sm-cifras>div:nth-child(3){grid-column:1/-1;border-left:0;padding-left:0}
  .sm-filas li{grid-template-columns:1fr auto;row-gap:2px}
  .sm-filas span{grid-row:2}
  .sm-ruta li{grid-template-columns:1fr;gap:2px}
  .sm-tabla{font-size:13px}.sm-tabla th{font-size:10px;letter-spacing:0;padding:0 3px 8px}.sm-tabla td{padding:11px 3px}
  .sm-barras{gap:16px;padding:0}
  .sm-tuyo li{grid-template-columns:minmax(0,1fr);gap:4px}
}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.sm-hero h1 em,.sm-orbita,.sm-onda,.sm-flujo>svg,.sm-escena [style*="--i"],.sm-it__p li,.sm-momento__texto,.sm-barras i{animation:none}
  .sm-ico path{animation:none;stroke-dashoffset:0}.sm-dato{display:none}.sm-js [data-v]{opacity:1;transform:none;transition:none}}
</style>
"""

JS = """<script>(function(){
var quieto=matchMedia("(prefers-reduced-motion: reduce)").matches;
function lista(q){return [].slice.call(document.querySelectorAll(q))}
// aparecer al bajar
if("IntersectionObserver" in window){document.documentElement.classList.add("sm-js");
var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add("visto");io.unobserve(x.target)}})},{threshold:.2});
lista("[data-v]").forEach(function(x){io.observe(x)})}
// el catálogo
var areas=lista(".sm-it");
function area(n){areas.forEach(function(a,i){a.classList.toggle("es",i===n);a.querySelector("button").setAttribute("aria-expanded",i===n?"true":"false")})}
areas.forEach(function(a,i){var b=a.querySelector("button");b.addEventListener("click",function(){area(i)});b.addEventListener("mouseenter",function(){if(matchMedia("(min-width:1001px)").matches)area(i)})});
var rot=lista(".sm-rot"),det=lista(".sm-detalle p"),en=0,giro=null,elegido=false;
function nodo(n){en=(n+rot.length)%rot.length;rot.forEach(function(x,i){var si=i===en;x.classList.toggle("on",si);det[i].hidden=!si;document.getElementById("sm-n"+i).classList.toggle("on",si);document.getElementById("sm-c"+i).classList.toggle("on",si)})}
function elige(n){elegido=true;clearInterval(giro);nodo(n)}
rot.forEach(function(x,i){x.addEventListener("click",function(ev){ev.preventDefault();elige(i)});x.addEventListener("mouseenter",function(){elige(i)});x.addEventListener("focus",function(){elige(i)})});
var ir=document.querySelector("[data-ir]");if(ir)ir.addEventListener("click",function(ev){ev.preventDefault();area(en);document.getElementById("construimos").scrollIntoView()});
nodo(0);
if(!quieto&&"IntersectionObserver" in window&&rot.length){new IntersectionObserver(function(es){clearInterval(giro);if(es[0].isIntersecting&&!elegido)giro=setInterval(function(){nodo(en+1)},3200)},{threshold:.4}).observe(document.querySelector(".sm-diagrama"))}
// el día de ejemplo: avanza solo mientras se ve, hasta que la persona lo toca
var t=lista('.sm-linea [role="tab"]'),linea=document.querySelector(".sm-linea"),actual=0,reloj=null,tocado=false;
function ve(n){actual=(n+t.length)%t.length;t.forEach(function(b,i){var si=i===actual;b.setAttribute("aria-selected",si?"true":"false");b.tabIndex=si?0:-1;b.classList.toggle("paso",i<actual);document.getElementById("sm-p"+i).hidden=!si});
linea.style.setProperty("--p",actual/(t.length-1));
var b=t[actual];if(linea.scrollWidth>linea.clientWidth)linea.scrollTo({left:b.offsetLeft-linea.offsetLeft-(linea.clientWidth-b.offsetWidth)/2,behavior:"smooth"})}
function para(){tocado=true;clearInterval(reloj)}
t.forEach(function(b,i){b.addEventListener("click",function(){para();ve(i)});b.addEventListener("keydown",function(ev){var d={ArrowRight:1,ArrowLeft:-1}[ev.key];if(!d)return;ev.preventDefault();para();ve(i+d);t[actual].focus()})});
lista("[data-pasar]").forEach(function(b){b.addEventListener("click",function(){para();ve(actual+Number(b.dataset.pasar))})});
lista(".sm-momento").forEach(function(m){m.addEventListener("pointerdown",para)});
if(!quieto&&"IntersectionObserver" in window){new IntersectionObserver(function(es){clearInterval(reloj);if(es[0].isIntersecting&&!tocado)reloj=setInterval(function(){ve(actual+1)},6000)},{threshold:.5}).observe(document.querySelector(".sm-linea").parentNode)}
if(quieto){var s=document.querySelector(".sm-cielo svg");if(s&&s.pauseAnimations)s.pauseAnimations()}
// el mensaje de WhatsApp
var f=document.getElementById("sm-form"),a=document.getElementById("sm-enviar");if(!f)return;
a.addEventListener("click",function(){var marcadas=lista("#sm-form input:checked+span").map(function(s){return s.textContent});
var texto=f.querySelector("textarea").value.trim(),m=document.getElementById("sm-intro").textContent;
if(marcadas.length)m+="\\n"+document.getElementById("sm-interes").textContent+" "+marcadas.join(", ");if(texto)m+="\\n"+texto;
a.href="https://wa.me/"+f.dataset.numero+"?text="+encodeURIComponent(m)});
f.addEventListener("submit",function(ev){ev.preventDefault()});
})();</script>
"""

META = ("Software a medida en Panamá: CRM, ERP, inventario, personal, finanzas, portales e integraciones con tu punto de venta. Precio cerrado por etapa.",
        "Custom software in Panama: CRM, ERP, inventory, staff, finance, portals and integrations with your point of sale. Fixed price per stage.")


def generar(raiz, cfg, wa_link, portada_html):
    """Escribe la página. Devuelve su ruta."""
    logo, tema, sello, _ = sitio._piezas(portada_html)
    numero = "".join(c for c in wa_link("x").split("?")[0] if c.isdigit())
    wa = _wa(numero, "Hola Enlaza Studio, quiero contarles mi caso para un software a medida.")
    with open(os.path.join(raiz, "css", "sitio.css"), "rb") as f:
        css_v = hashlib.sha1(f.read()).hexdigest()[:8]
    titulo = "Software a medida en Panamá: sistemas para tu empresa | Enlaza Studio"
    meta = e(*META)
    url = sitio.DOMINIO + RUTA
    cuerpo = ("<main>\n" + _hero(wa) + _catalogo(wa) + _ejemplo() + _conectar() + _trabajo() + _cierre(numero) + "\n</main>")
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Enlaza Studio", "item": sitio.DOMINIO},
            {"@type": "ListItem", "position": 2, "name": "Software a medida", "item": url}]},
        {"@type": "Service", "name": "Desarrollo de software a medida", "areaServed": "Panamá", "url": url, "provider": {"@type": "Organization", "name": "Enlaza Studio", "url": sitio.DOMINIO}},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in _faqs()]},
    ]}
    cab = sitio.cabecera(wa, tema).replace("__LOGO__", logo)
    pie = sitio.pie(sello).replace("__LOGO__", logo)
    head = sitio._head(titulo, meta, RUTA, css_v, ld).replace("</head>", CSS + "</head>", 1)
    carpeta = os.path.join(raiz, RUTA)
    os.makedirs(carpeta, exist_ok=True)
    with open(os.path.join(carpeta, "index.html"), "w", encoding="utf-8", newline="\n") as f:
        f.write(head + cab + "\n\n" + cuerpo + "\n" + pie + "\n" + sitio._scripts_portada(portada_html) + "\n" + JS + "</body>\n</html>\n")
    return RUTA
