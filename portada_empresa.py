"""Aspecto empresarial de la portada (dic 2026): sobrio, ordenado y sin adornos.

Es la última capa: css/empresa.css cambia el aspecto y aquí solo se mueve una sección. Para volver al
diseño anterior basta con no llamar a aplicar() en build.py.
"""
import portada_principal


def aplicar(html):
    # Los dos sistemas se presentan arriba, justo después de «Funciona con», y no a mitad de la página.
    servicios = portada_principal._elemento(html, "section", "home-services")
    funciona = portada_principal._elemento(html, "section", "con")
    html = html.replace(servicios, "", 1)
    html = html.replace(funciona, funciona + "\n  " + servicios, 1)
    return html.replace("</head>", '<link rel="stylesheet" href="/css/empresa.css?v=4">\n</head>', 1)
