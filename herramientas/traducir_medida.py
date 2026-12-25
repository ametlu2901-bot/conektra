"""Pasa a traducciones/en_auto.json las parejas e(español, inglés) de pagina_medida.py que todavía no estén.
Se corre desde la carpeta del sitio, después de armar (python build.py) para saber qué falta."""
import io
import json
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)
import pagina_medida as m   # noqa: E402

# recorrer los textos para llenar m.EN
m._hero("x")
m._catalogo("x")
m._ejemplo()
m._conectar()
m._cinta()
m.e(*m.META)
m._trabajo()
m._cierre("0")

f = os.path.join(RAIZ, "traducciones", "en_auto.json")
t = io.open(f, encoding="utf-8", newline="").read()
ya = json.loads(t)
nuevas = {k: v for k, v in m.EN.items() if k not in ya}
if nuevas:
    salto = "\r\n" if "\r\n" in t else "\n"
    cuerpo = t.rstrip()[:-1].rstrip() + "," + salto + ("," + salto).join(
        json.dumps(k, ensure_ascii=False) + ": " + json.dumps(v, ensure_ascii=False) for k, v in nuevas.items()) + salto + "}" + salto
    json.loads(cuerpo)
    io.open(f, "w", encoding="utf-8", newline="").write(cuerpo)
print(len(nuevas), "traducciones nuevas")
