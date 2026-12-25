"""Sección «Software a medida» de la portada: el visitante elige su problema y se ve la pantalla del sistema que
lo resolvería. Va después de los precios. Todo el texto está en el HTML (así se traduce solo); el script solo
cambia de pestaña. Los datos de las pantallas son de ejemplo, no de ningún cliente."""
from urllib.parse import quote

WHATSAPP = "50765523134"
_WA = "https://wa.me/" + WHATSAPP + "?text=" + quote("Hola Enlaza Studio, quiero contarles mi caso para un software a medida.")

# (etiqueta, problema dicho como lo diría el dueño, nombre de la pantalla)
CASOS = [
    ("Inventario y mermas", "Se me pierde inventario", "Inventario"),
    ("Personal y bonos", "La asistencia y los bonos me toman días", "Equipo"),
    ("Gerencia", "No sé cuánto gano en cada sucursal", "Sucursales"),
    ("Clientes (CRM)", "Los clientes se me escapan", "Clientes"),
    ("Con tu sistema actual", "Ya tengo un sistema, pero no veo mis datos como quiero", "Tu tablero"),
]


def _kpi(nombre, valor, nota, tono="ok"):
    return f'<div class="md-kpi"><small>{nombre}</small><b>{valor}</b><em class="md-{tono}">{nota}</em></div>'


def _fila_insumo(nombre, hay, pct, estado, tono):
    return (f'<li class="md-ins"><b>{nombre}</b><span>{hay}</span><i class="md-barra"><i class="md-{tono}" style="--a:{pct}%"></i></i>'
            f'<em class="md-{tono}">{estado}</em></li>')


def _inventario():
    return f'''<div class="md-kpis">{_kpi("Merma del mes", "$184", "12 % menos que el mes pasado")}{_kpi("Por pedir hoy", "2", "antes de que se acaben", "ojo")}</div>
        <ul class="md-lista">{_fila_insumo("Harina", "12 kg", 22, "Pedir hoy", "ojo")}{_fila_insumo("Queso", "38 kg", 68, "Bien", "ok")}{_fila_insumo("Aceite", "3 L", 14, "Pedir hoy", "ojo")}{_fila_insumo("Cajas", "420 und.", 84, "Bien", "ok")}</ul>
        <p class="md-aviso">Sucursal Centro registró 2 kg de merma sin motivo. <b>Revisar</b></p>'''


def _equipo():
    dias = "".join(f"<span>{d}</span>" for d in ("Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"))
    filas = ""
    for nombre, semana, bono, tono in (("Carla R.", "aaaaaa", "$40", "ok"), ("Josué M.", "aatala", "$20", "ojo"),
                                       ("Yessenia P.", "aaaala", "$40", "ok"), ("Manuel D.", "ttaalt", "$0", "mal")):
        celdas = "".join(f'<i class="md-d md-d--{c}"></i>' for c in semana)
        filas += f'<div class="md-turno"><b>{nombre}</b>{celdas}<em class="md-{tono}">{bono}</em></div>'
    return f'''<div class="md-turno md-turno--cab"><b>Semana</b>{dias}<em>Bono</em></div>{filas}
        <p class="md-leyenda"><span><i class="md-d md-d--a"></i>A tiempo</span><span><i class="md-d md-d--t"></i>Tarde</span><span><i class="md-d md-d--l"></i>Libre</span></p>
        <p class="md-aviso">Los bonos de la quincena ya están calculados. <b>Aprobar</b></p>'''


def _gerencia():
    barras = "".join(f'<div class="md-col"><em>{v}</em><i style="--h:{h}%"></i><small>{n}</small></div>'
                     for n, v, h in (("Centro", "$860", 92), ("Costa", "$610", 66), ("Norte", "$420", 46), ("Plaza", "$250", 28)))
    return f'''<div class="md-kpis">{_kpi("Ventas de hoy", "$2,140", "8 % más que el martes pasado")}{_kpi("Gastos de hoy", "$760", "dentro de lo normal")}{_kpi("Margen", "64 %", "meta: 60 %")}</div>
        <div class="md-graf">{barras}</div>
        <p class="md-aviso">Plaza va 30 % por debajo de su meta del día. <b>Ver detalle</b></p>'''


def _crm():
    pasos = "".join(f'<li><small>{cuando}</small><b>{que}</b></li>' for cuando, que in (
        ("Lunes", "Pidió cotización por WhatsApp"), ("Martes", "Aceptó la cotización de $480"),
        ("Jueves", "Pagó con Yappy"), ("Viernes", "Llamarla para la entrega")))
    return f'''<div class="md-ficha"><span class="md-av">MG</span><div><b>Marta Gómez</b><small>Cliente desde 2023 · prefiere WhatsApp</small></div></div>
        <div class="md-kpis">{_kpi("Te ha comprado", "$3,260", "en 9 pedidos")}{_kpi("Sin volver hace", "4 días", "al día")}</div>
        <ol class="md-hist">{pasos}</ol>'''


def _tablero():
    tipos = "".join(f'<li class="md-tipo"><span>{n}</span><i class="md-barra"><i class="md-ok" style="--a:{p}%"></i></i><b>{p} %</b></li>'
                    for n, p in (("Para llevar", 48), ("Delivery", 33), ("En el local", 19)))
    return f'''<p class="md-fuente"><i aria-hidden="true"></i>Conectado a tu punto de venta por API · en vivo</p>
        <div class="md-kpis">{_kpi("Ventas de hoy", "$2,140", "última venta hace 1 min")}{_kpi("Sucursal que más vende", "Centro", "$860 hoy")}{_kpi("Lo más pedido", "Combo familiar", "38 hoy")}</div>
        <ul class="md-lista">{tipos}</ul>
        <p class="md-aviso">Todo queda guardado y ordenado. <b>Descargar en Excel</b></p>'''


def _seccion():
    pantallas = (_inventario(), _equipo(), _gerencia(), _crm(), _tablero())
    botones = "".join(
        f'<button type="button" role="tab" id="md-t{n}" aria-controls="md-p{n}" aria-selected="{"true" if not n else "false"}">'
        f'<small>{etq}</small><b>{frase}</b></button>' for n, (etq, frase, _) in enumerate(CASOS))
    paneles = "".join(
        f'<div class="md-panel" role="tabpanel" id="md-p{n}" aria-labelledby="md-t{n}"{"" if not n else " hidden"}>'
        f'<p class="md-titulo">{CASOS[n][2]}</p>{cuerpo}</div>' for n, cuerpo in enumerate(pantallas))
    hechos = "".join(f'<li><b>{t}</b><span>{d}</span></li>' for t, d in (
        ("Diagnóstico gratis", "Primero entendemos cómo trabajas."),
        ("Precio cerrado", "Por etapa, antes de construirla."),
        ("Entregas por etapas", "Lo vas usando mientras crece."),
        ("Queda a tu nombre", "El código y los datos son de tu empresa.")))
    return f'''  <section class="md" id="medida">
    <div class="w">
      <div class="md__cab">
        <div><p class="md__etq">Software a medida</p><h2>Tu empresa trabaja a su manera. <em>Tu sistema también puede.</em></h2></div>
        <div><p>Además de Enlaza, construimos el sistema que tu empresa necesita: CRM, ERP, inventario, reportes o apps para tu equipo.</p>
          <div class="md__btns"><a class="btn btn--v" href="{_WA}" target="_blank" rel="noopener">Cuéntanos tu caso</a><a class="btn btn--o" href="software-a-medida-panama/">Ver todo lo que hacemos</a></div></div>
      </div>
      <div class="md__dos">
        <div><b>Desde cero</b><p>Cuando nada de lo que existe hace lo que necesitas, lo construimos para tu forma de trabajar.</p></div>
        <div><b>Sobre lo que ya usas</b><p>¿Ya tienes punto de venta o CRM? Si permite acceso por API, nos conectamos con tus credenciales, traemos tus datos y te armamos tu tablero.</p></div>
      </div>
      <div class="md__mesa">
        <div class="md__casos" role="tablist" aria-label="Elige tu caso">{botones}</div>
        <div class="md__ventana">
          <div class="md__barra" aria-hidden="true"><i></i><i></i><i></i><span>tuempresa.app</span><em>Ejemplo</em></div>
          {paneles}
        </div>
      </div>
      <div class="md__otro">
        <p><b>Son solo ejemplos.</b> Si tu caso no está aquí, nos adaptamos a él: cuéntanos cómo trabajas y vemos cómo resolverlo.</p>
        <a class="btn btn--v" href="{_WA}" target="_blank" rel="noopener">Contáctanos</a>
      </div>
      <ul class="md__hechos">{hechos}</ul>
    </div>
  </section>
'''


CSS = """<style>
.mn__a{white-space:nowrap}
.md{margin-top:clamp(64px,6vw,88px);padding:clamp(48px,4.5vw,64px) 0;position:relative;border-block:1px solid var(--linea);
  background:linear-gradient(var(--linea) 1px,transparent 1px) 0 0/100% 44px,linear-gradient(90deg,var(--linea) 1px,transparent 1px) 50% 0/44px 100%,var(--sup)}
.md::before{content:"";position:absolute;inset:0;background:radial-gradient(60% 55% at 78% 62%,rgba(34,211,119,.14),transparent 70%),radial-gradient(90% 70% at 50% 40%,transparent 40%,var(--sup));pointer-events:none}
.md>.w{position:relative}
.md__cab{display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:end}
.md__etq{font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--v2);margin-bottom:14px}
.md__cab h2{font-size:clamp(28px,3vw,40px);line-height:1.08;letter-spacing:-.02em}
.md__cab h2 em{font-style:normal;color:var(--v2);display:block}
.md__cab p{color:var(--t2);font-size:17px}
.md__btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.md__mesa{display:grid;grid-template-columns:minmax(0,330px) minmax(0,1fr);gap:18px;margin-top:18px;align-items:stretch}
.md__casos{display:flex;flex-direction:column;gap:8px}
.md__casos button{flex:1;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:12px 16px;border-radius:14px;border:1px solid var(--linea);background:var(--bg);color:var(--t);font:inherit;cursor:pointer;transition:border-color .2s,transform .2s,background .2s}
.md__casos button:hover{border-color:var(--linea2);transform:translateX(3px)}
.md__casos button small{font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--t3)}
.md__casos button b{font-size:16px;font-weight:600;line-height:1.3}
.md__casos button[aria-selected="true"]{border-color:var(--v);background:linear-gradient(90deg,rgba(34,211,119,.16),rgba(34,211,119,.03)),var(--bg);box-shadow:inset 3px 0 0 var(--v)}
.md__casos button[aria-selected="true"] small{color:var(--v2)}
.md__ventana{border:1px solid var(--linea2);border-radius:18px;background:var(--bg);overflow:hidden;box-shadow:0 40px 80px -48px rgba(0,0,0,.55);display:flex;flex-direction:column;min-height:390px}
.md__barra{display:flex;align-items:center;gap:6px;padding:11px 16px;border-bottom:1px solid var(--linea);background:var(--sup2)}
.md__barra i{width:9px;height:9px;border-radius:50%;background:var(--linea2)}
.md__barra span{margin-left:10px;font-size:12.5px;color:var(--t2);padding:2px 12px;border:1px solid var(--linea);border-radius:99px}
.md__barra em{margin-left:auto;font-style:normal;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--t3)}
.md-panel{padding:20px 22px;display:flex;flex-direction:column;gap:14px;flex:1;animation:md-entra .35s ease both}
.md-panel[hidden]{display:none}
@keyframes md-entra{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.md-titulo{font-size:20px;font-weight:700;letter-spacing:-.01em}
.md-kpis{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:10px}
.md-kpi{padding:12px 14px;border-radius:12px;background:var(--sup);border:1px solid var(--linea);display:flex;flex-direction:column;gap:2px;min-width:0}
.md-kpi small{font-size:12px;color:var(--t2)}
.md-kpi b{font-size:clamp(20px,2.4vw,28px);letter-spacing:-.02em;line-height:1.15}
.md-kpi em{font-style:normal;font-size:12px;font-weight:600}
.md .md-ok{color:var(--v2)}.md .md-ojo{color:#c98a12}.md .md-mal{color:#e0593f}
.md-lista{list-style:none;padding:0;margin:0;display:flex;flex-direction:column}
.md-ins{display:grid;grid-template-columns:90px 74px 1fr 84px;gap:12px;align-items:center;padding:9px 2px;border-bottom:1px solid var(--linea);font-size:14px}
.md-ins span{color:var(--t2)}
.md-ins em{font-style:normal;font-size:12.5px;font-weight:700;text-align:right}
.md-barra{height:8px;border-radius:9px;background:var(--sup2);overflow:hidden}
.md-barra i{display:block;height:100%;width:var(--a);border-radius:9px;background:currentColor}
.md-aviso{margin-top:auto;display:flex;justify-content:space-between;gap:12px;align-items:center;padding:11px 14px;border-radius:12px;border:1px solid var(--linea2);font-size:13.5px}
.md-aviso b{flex:none;color:var(--v2);font-size:13px}
.md-turno{display:grid;grid-template-columns:110px repeat(6,1fr) 52px;gap:8px;align-items:center;font-size:14px}
.md-turno em{font-style:normal;font-weight:700;text-align:right}
.md-turno--cab{font-size:11.5px;color:var(--t3);text-transform:uppercase;letter-spacing:.06em;text-align:center}
.md-turno--cab b{text-align:left}
.md-d{display:block;height:28px;border-radius:8px;background:rgba(34,211,119,.55)}
.md-d--t{background:#e2a430}
.md-d--l{background:transparent;border:1px dashed var(--linea2)}
.md-leyenda{display:flex;gap:16px;flex-wrap:wrap;font-size:12.5px;color:var(--t2)}
.md-leyenda span{display:inline-flex;align-items:center;gap:6px}
.md-leyenda .md-d{width:12px;height:12px;border-radius:4px}
.md-graf{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;height:170px;padding:0 6px;border-bottom:1px solid var(--linea2)}
.md-col{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;height:100%;min-height:0}
.md-col em{font-style:normal;font-size:13px;font-weight:700}
.md-col i{width:100%;max-width:74px;height:calc(var(--h) * .62);min-height:12px;border-radius:8px 8px 0 0;background:linear-gradient(180deg,var(--v),var(--v2))}
.md-col:last-child i{background:linear-gradient(180deg,#f0b64a,#c98a12)}
.md-col small{font-size:12.5px;color:var(--t2);padding-bottom:6px}
.md-ficha{display:flex;gap:12px;align-items:center}
.md-ficha div{display:flex;flex-direction:column}
.md-ficha small{color:var(--t2);font-size:13px}
.md-av{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--v2);color:#fff;font-weight:700}
.md-hist{list-style:none;margin:0;padding:0 0 0 18px;border-left:2px solid var(--linea2);display:flex;flex-direction:column;gap:10px}
.md-hist li{position:relative;display:grid;grid-template-columns:76px 1fr;gap:10px;font-size:14px}
.md-hist li::before{content:"";position:absolute;left:-24px;top:6px;width:10px;height:10px;border-radius:50%;background:var(--v)}
.md-hist li:last-child::before{background:var(--bg);border:2px solid var(--v)}
.md-hist small{color:var(--t3);font-size:12.5px}
.md__dos{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:26px}
.md__dos>div{padding:13px 18px;border-radius:14px;border:1px solid var(--linea2);background:var(--bg)}
.md__dos>div:last-child{border-color:var(--v)}
.md__dos b{font-size:16px}
.md__dos p{color:var(--t2);font-size:15px;margin-top:4px}
.md-fuente{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--v2)}
.md-fuente i{width:9px;height:9px;border-radius:50%;background:var(--v);box-shadow:0 0 0 0 rgba(34,211,119,.6);animation:md-late 1.6s infinite}
@keyframes md-late{70%{box-shadow:0 0 0 8px rgba(34,211,119,0)}100%{box-shadow:0 0 0 0 rgba(34,211,119,0)}}
.md-tipo{display:grid;grid-template-columns:96px 1fr 46px;gap:12px;align-items:center;padding:8px 2px;border-bottom:1px solid var(--linea);font-size:14px}
.md-tipo b{text-align:right;font-size:13px}
.md__otro{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-top:18px;padding:18px 22px;border-radius:14px;border:1px dashed var(--v);background:var(--bg)}
.md__otro p{font-size:16px;color:var(--t2)}
.md__otro b{color:var(--t)}
.md__otro .btn{flex:none}
.md__hechos{list-style:none;margin:22px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--linea2)}
.md__hechos li{padding:18px 20px 0 0;display:flex;flex-direction:column;gap:2px}
.md__hechos b{font-size:16px}
.md__hechos span{color:var(--t2);font-size:14px}
@media (max-width:900px){
  .md__cab{grid-template-columns:1fr;gap:18px}
  .md__mesa{grid-template-columns:minmax(0,1fr)}
  .md__dos{grid-template-columns:1fr;gap:10px;margin-top:28px}
  .md__casos{flex-direction:row;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px}
  .md__casos button{flex:0 0 210px;scroll-snap-align:start}
  .md__casos button:hover{transform:none}
  .md__casos button[aria-selected="true"]{box-shadow:inset 0 -3px 0 var(--v)}
  .md__hechos{grid-template-columns:1fr 1fr}
}
@media (max-width:560px){
  .md__btns .btn{width:100%}
  .md__otro{flex-direction:column;align-items:stretch;text-align:center}
  .md-panel{padding:16px 14px}
  .md-kpis{grid-auto-flow:row;grid-template-columns:1fr 1fr}
  .md-kpi:nth-child(3){grid-column:1/-1}
  .md-ins{grid-template-columns:1fr auto 78px;row-gap:4px}
  .md-ins .md-barra{grid-column:1/-1;order:4}
  .md-turno{grid-template-columns:74px repeat(6,1fr) 36px;gap:4px;font-size:12.5px}
  .md-d{height:22px;border-radius:6px}
  .md-graf{gap:10px}
}
@media (prefers-reduced-motion:reduce){.md-panel,.md-fuente i{animation:none}}
/* sin cajas (dueño, 2026-12-24): líneas y aire en vez de tarjetas */
.md__dos>div{border:0;border-left:2px solid var(--linea2);border-radius:0;background:none;padding:4px 0 4px 18px}
.md__dos>div:last-child{border-color:var(--v)}
.md__casos{gap:0}
.md__casos button{border:0;border-bottom:1px solid var(--linea);border-radius:0;background:none;box-shadow:none}
.md__casos button[aria-selected="true"]{border-color:var(--v);background:linear-gradient(90deg,rgba(34,211,119,.16),transparent);box-shadow:inset 3px 0 0 var(--v)}
.md__ventana{border:0;border-top:2px solid var(--v);border-radius:0;box-shadow:none;background:none}
.md__barra{background:none;border:0;padding:10px 22px 0}
.md__barra i,.md__barra span{display:none}
.md-kpi{border:0;border-left:1px solid var(--linea2);border-radius:0;background:none;padding:2px 16px}
.md-kpi:first-child{border-left:0;padding-left:0}
.md-aviso{border:0;border-top:1px solid var(--linea2);border-radius:0;padding:14px 0 0}
.md__otro{border:0;border-block:1px solid var(--linea2);border-radius:0;background:none;padding:18px 0}
</style>
"""

JS = """<script>(function(){var s=document.getElementById("medida");if(!s)return;var t=[].slice.call(s.querySelectorAll('[role="tab"]'));
function ve(n){t.forEach(function(b,i){b.setAttribute("aria-selected",i===n?"true":"false");b.tabIndex=i===n?0:-1;document.getElementById("md-p"+i).hidden=i!==n})}
t.forEach(function(b,i){b.addEventListener("click",function(){ve(i)});b.addEventListener("keydown",function(e){var d={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(!d)return;e.preventDefault();var n=(i+d+t.length)%t.length;ve(n);t[n].focus()})});ve(0)})();</script>
"""


def _fin_de_seccion(html, inicio):
    """Posición justo después del </section> que cierra la sección que empieza en `inicio`."""
    abiertas, k = 0, inicio
    while True:
        a, c = html.find("<section", k), html.find("</section>", k)
        assert c != -1, "sección sin cerrar"
        if a != -1 and a < c:
            abiertas, k = abiertas + 1, a + 8
        else:
            abiertas, k = abiertas - 1, c + 10
            if not abiertas:
                return k


def aplicar(html):
    k = _fin_de_seccion(html, html.index('<section class="w sec" id="precios">'))
    html = html[:k] + "\n" + _seccion() + html[k:]
    # en el menú, junto a «Servicios»
    menu = '<a class="mn__a" href="#servicios">Servicios</a>'
    assert menu in html, "no encontré el menú para poner «A medida»"
    html = html.replace(menu, menu + '<a class="mn__a" href="/software-a-medida-panama/" style="white-space:nowrap">A medida</a>', 1)
    html = html.replace("</head>", CSS + "</head>", 1)
    return html.replace("</body>", JS + "</body>", 1)
