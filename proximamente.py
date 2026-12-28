"""Enlaza Canales todavía no abre (decisión del dueño, 2026-12-18).

Mientras ABRE_PRONTO sea True, build.py pasa por aquí al final: en todas las páginas generadas (menos la app de canales en
app/, Enlaza Cuentas en cuentas/ y el chat de los negocios en c/) los botones para probar o crear cuenta en Enlaza Canales
dicen «Próximamente» y los textos de «un día gratis» dicen que abre pronto. Los botones siguen llevando a /app/#registro,
donde el portal muestra «Enlaza Canales abre pronto» con la demostración y «Avísame cuando abra».

Para abrir Enlaza Canales: ABRE_PRONTO = False aquí y CANALES_ABIERTO = true en conektra-portal/js/app.js.
"""
import os
import re

ABRE_PRONTO = False   # reabierto (dueño, 2026-12-18): Meta ya aprobó la revisión

# los botones que llevan a crear cuenta en el portal de canales
_BOTON = re.compile(r'(<a[^>]*href="/app/#registro"[^>]*>(?:<span>)?)(Probar Enlaza Canales|Probar 2 días gratis|Probar gratis|Crear mi cuenta|Crear cuenta|Sign up|Create my account)')
_TEXTO_BOTON = {"Probar Enlaza Canales": "Enlaza Canales: próximamente", "Sign up": "Coming soon", "Create my account": "Coming soon"}

# frases de la prueba de un día (las más largas primero)
FRASES = [
    ("Tienes 2 días gratis. Las 48 horas empiezan a contar cuando conectas tu primer canal, y te avisamos por correo antes de que termine.",
     "Enlaza Canales abre pronto. Mientras tanto puedes recorrer la demostración con datos de ejemplo."),
    ("Sin tarjeta. Conectas tu WhatsApp, armas tu bot y ves el resultado al terminar la prueba.",
     "Lo estamos terminando de probar con negocios reales. Mientras tanto, mira la demostración."),
    ("Pruébalo 2 días gratis, sin tarjeta, y elige tu plan cuando estés listo.", "Abre pronto: mientras tanto, mira la demostración."),
    ("Prueba Enlaza Cuentas 7 días o Enlaza Canales 2 días, sin tarjeta,", "Prueba Enlaza Cuentas 7 días, sin tarjeta (Enlaza Canales abre pronto),"),
    ("Prueba gratis sin tarjeta: canales 2 días, Cuentas 7", "Enlaza Cuentas: 7 días gratis, sin tarjeta"),
    ("Pruébalo 2 días. Si no te sirve, no pagas.", "Abre pronto. Mientras tanto, mira la demostración."),
    ("Puedes probarlo 2 días gratis, sin tarjeta.", "Abre pronto."),
    ("Prueba de 2 días gratis, sin tarjeta.", "Abre pronto."),
    ("Pruébalo 2 días con tus clientes de verdad.", "Enlaza Canales abre pronto."),
    ("Pruébalo 2 días con tus clientes de verdad", "Enlaza Canales abre pronto"),
    ("Prueba 2 días gratis.", "Abre pronto."),
    ("Enlaza Canales · prueba gratis", "Enlaza Canales · abre pronto"),
    ("2 días gratis, sin tarjeta", "Enlaza Canales abre pronto"),
]
# la pestaña de Enlaza Canales en la portada lleva su etiqueta, como la de «Nuevo» de Enlaza Cuentas
_PESTANA = ('data-sistema="canales"><i></i>Enlaza Canales</button>',
            'data-sistema="canales"><i></i>Enlaza Canales <b style="background:#f6b73c;color:#3b2500">Pronto</b></button>')


def cambiar(html):
    html = _BOTON.sub(lambda m: m.group(1) + _TEXTO_BOTON.get(m.group(2), "Próximamente"), html)
    for viejo, nuevo in FRASES:
        html = html.replace(viejo, nuevo)
    return html.replace(*_PESTANA)


def aplicar(raiz):
    """Cambia las páginas generadas; devuelve cuántas cambió."""
    if not ABRE_PRONTO:
        return 0
    hechas = 0
    for base, carpetas, archivos in os.walk(raiz):
        rel = os.path.relpath(base, raiz).replace("\\", "/")
        if rel.split("/")[0] in ("app", "cuentas", "inventario", "c", ".git", "__pycache__", "crm"):
            carpetas[:] = []
            continue
        for a in archivos:
            if not a.endswith(".html"):
                continue
            ruta = os.path.join(base, a)
            html = open(ruta, encoding="utf-8").read()
            nuevo = cambiar(html)
            if nuevo != html:
                with open(ruta, "w", encoding="utf-8", newline="\n") as f:
                    f.write(nuevo)
                hechas += 1
    return hechas
