"""Enlaza Canales, Enlaza Cuentas y software a medida en el estilo de la portada sencilla (dueño, 2026-12-26).

Cada página queda en: titular con un botón, tres pasos, lo que incluye, precio o forma de trabajo y un cierre.
La usa portada_sencilla.aplicar(), que cambia el <main> y deja la barra, el pie y el chat como están.
"""
from iconos_sencillos import funciones


def _hero(titulo, frase, boton, url, extra, visual):
    enlace = f'<a class="sn-enlace" href="{extra[1]}">{extra[0]} <span aria-hidden="true">→</span></a>' if extra else ""
    clase = " sn-hero--tarima" if "sn-tarima" in visual else ""
    return (f'<section class="sn-hero{clase}" aria-labelledby="pagina-titulo"><div class="sn-hero__texto"><h1 id="pagina-titulo">{titulo}</h1>'
            f'<p>{frase}</p><div class="sn-acciones"><a class="sn-boton" href="{url}">{boton}</a>{enlace}</div></div>{visual}</section>')


def _tres(titulo, cosas):
    li = "".join(f"<li><h3>{t}</h3><p>{d}</p></li>" for t, d in cosas)
    return f'<section class="sn-ayuda" aria-labelledby="tres-titulo"><h2 id="tres-titulo">{titulo}</h2><ul>{li}</ul></section>'


def _fin(titulo, frase, boton, url, externo=False):
    attr = ' target="_blank" rel="noopener"' if externo else ""
    return (f'<section class="sn-fin" id="contacto" aria-labelledby="fin-titulo"><h2 id="fin-titulo">{titulo}</h2><p>{frase}</p>'
            f'<a class="sn-boton" href="{url}"{attr}>{boton}</a></section>')


def _tarima(cual, nombre, ancho, alto, alt, piezas):
    """Los personajes recortados, parados sobre el borde de la franja verde, con datos de ejemplo flotando."""
    return (f'<div class="sn-tarima sn-tarima--{cual}"><img class="sn-tarima__gente" src="/img/{nombre}-{ancho}.webp" '
            f'srcset="/img/{nombre}-{ancho // 2}.webp {ancho // 2}w, /img/{nombre}-{ancho}.webp {ancho}w" sizes="(max-width: 900px) 100vw, 740px" '
            f'width="{ancho}" height="{alto}" alt="{alt}" fetchpriority="high" decoding="async">{piezas}</div>')


def _dato(cual, rotulo, grande, nota=""):
    nota = f"<small>{nota}</small>" if nota else ""
    return f'<p class="sn-chip sn-chip--{cual}"><span>{rotulo}</span><b>{grande}</b>{nota}</p>'


def _listo(cual, texto):
    return f'<p class="sn-chip sn-chip--corto sn-chip--{cual}"><i aria-hidden="true">✓</i> {texto}</p>'


def _tarjeta(rotulo, grande, filas, pie):
    li = "".join(f"<li><span>{a}</span><b>{b}</b></li>" for a, b in filas)
    return (f'<figure class="sn-tarjeta" aria-label="Ejemplo"><p class="sn-tarjeta__rotulo">{rotulo}</p><p class="sn-tarjeta__grande">{grande}</p>'
            f"<ul>{li}</ul>{pie}<figcaption>Ejemplo</figcaption></figure>")


def canales(wa):
    visual = _tarima("canales", "recorte-atencion", 1830, 981, "Equipo atendiendo y entregando un pedido en el mostrador",
                     '<p class="sn-chip sn-chip--chat sn-chip--a">¿Me cotizas una entrega?</p>'
                     + _dato("b", "Cotización para Ana", "$85.00", "✓ Pagada por Yappy · ejemplo"))
    return (_hero("Atiende, cotiza y cobra <em>sin perder</em> ni un chat", "WhatsApp, el chat de tu página y el correo en una sola bandeja.",
                  "Ver demostración", "/app/#demo", ("Probar 2 días gratis", "/app/#registro"), visual)
            + _tres("Así de simple", [("Conectas tu canal", "Sigues usando tu WhatsApp en el celular."),
                                      ("El bot contesta", "A cualquier hora, con tus respuestas o con IA."),
                                      ("Cotizas y cobras", "Mandas la cotización con un botón.")])
            + funciones("Todo en un solo lugar", "Lo que incluye Enlaza Canales.", [
                ("bandeja", "Bandeja de equipo", "WhatsApp, chat web y correo en la misma pantalla."),
                ("bot", "Bot que contesta", "A cualquier hora, con tus respuestas o con IA."),
                ("cotiza", "Cotizaciones", "Las mandas desde el chat y el cliente las acepta con un botón."),
                ("cobro", "Cobros", "Mira quién te debe y mándale un recordatorio."),
                ("reporte", "Reportes", "Cuánto cobraste, cuánto falta y por dónde te escriben."),
                ("auto", "Automatizaciones", "Seguimientos y recordatorios que salen solos.")])
            + _fin("Desde $10 al mes, sin contratos", "Pruébalo 2 días con tus clientes de verdad, sin tarjeta.", "Ver planes", "/precios/"))


def cuentas(wa):
    visual = _tarima("cuentas", "recorte-cuentas", 1389, 1015, "Gerente y contadora revisando las cuentas en una laptop",
                     _dato("a", "Te queda libre", "$2,801", "Ejemplo") + _listo("b", "Banco cuadrado") + _listo("c", "ITBMS listo"))
    return (_hero("Tu contabilidad al día, <em>sin pelearte</em> con el Excel", "Ventas, gastos, banco, ITBMS y planilla en un solo lugar.",
                  "Ver demostración", "/cuentas/#demo", ("Probar 7 días gratis", "/cuentas/#registro"), visual)
            + _tres("Así de simple", [("Subes tus facturas", "La IA las lee y las anota."), ("El banco cuadra", "Tú solo revisas lo dudoso."),
                                      ("Tu contador entra", "Con su propio acceso y el Excel listo.")])
            + funciones("Todo en un solo lugar", "Lo que incluye Enlaza Cuentas.", [
                ("bandeja", "Bandeja con IA", "Subes la foto o el PDF de la factura y la IA lo lee."),
                ("bot", "Asistente con IA", "Pregúntale cómo vas este mes."),
                ("banco", "Banco que cuadra", "Une los movimientos con tus ventas y tus gastos."),
                ("factura", "ITBMS listo", "Cuánto toca pagar y cuándo vence."),
                ("personas", "Planilla de Panamá", "Calcula los pagos de tu equipo."),
                ("cierre", "Cierre del mes", "Te guía paso a paso para dejar el mes cerrado.")])
            + _fin("Desde $19 al mes, sin contratos", "Pruébalo 7 días, sin tarjeta.", "Ver planes", "/precios/"))


def medida(wa):
    visual = _tarjeta("Resumen de ayer", "$2,410", [("Sucursales", "3"), ("Pedidos por entregar", "7"), ("Por cobrar esta semana", "$1,180")], "")
    return (_hero("Toda tu empresa, en <em>un solo sistema</em>", "Partimos de tu problema, no de un programa ya armado.",
                  "Cuéntanos tu caso", wa, None, visual)
            + funciones("Lo que podemos hacer por tu empresa", "Empezamos por la parte que más tiempo te quita.", [
                ("cobro", "Clientes y ventas", "Historial, cotizaciones y seguimiento."),
                ("caja", "Operación e inventario", "Existencias, bodega y entregas."),
                ("personas", "Personal", "Marcaciones, turnos y permisos."),
                ("banco", "Finanzas", "Caja, cuentas por cobrar y por pagar."),
                ("reporte", "Reportes de gerencia", "Los números de cada sucursal en una pantalla."),
                ("web", "Tus clientes en línea", "Un portal para pedir, consultar y pagar."),
                ("auto", "Conexiones", "Con los programas que ya usas."),
                ("bot", "Inteligencia artificial", "Que lea documentos y conteste preguntas.")], 4)
            + _tres("Sin sorpresas", [("Diagnóstico gratis", "Vemos cómo trabajan y qué les quita tiempo."),
                                      ("Precio cerrado por etapa", "Sabes cuánto cuesta antes de empezar."),
                                      ("Todo a tu nombre", "El código y los datos son tuyos.")])
            + _fin("¿Qué te gustaría resolver?", "Cuéntanos y te mostramos cómo quedaría.", "Escríbenos", wa, True))


PAGINAS = {"enlaza-canales": canales, "enlaza-cuentas": cuentas, "software-a-medida-panama": medida}
