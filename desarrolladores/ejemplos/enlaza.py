"""Enlaza Inventario · cliente para Python 3.8 o más nuevo (usa requests: pip install requests).
Documentación: https://enlazastudio.com/desarrolladores/
"""
import time

import requests


class EnlazaError(Exception):
    def __init__(self, mensaje, estado=0, tipo="", detalles=None):
        super().__init__(mensaje)
        self.estado, self.tipo, self.detalles = estado, tipo, detalles or []


class Enlaza:
    def __init__(self, llave, base="https://rwbgrlpelywslphswcfd.supabase.co/functions/v1/inventario/v1"):
        self.base = base
        self.sesion = requests.Session()
        self.sesion.headers["Authorization"] = f"Bearer {llave}"

    def estado(self):
        return self._pedir("")

    def productos(self, **filtros):
        return self._pedir("/productos", filtros=filtros)

    def guardar_productos(self, productos):
        return self._pedir("/productos", cuerpo={"productos": productos})

    def ventas(self, **filtros):
        return self._pedir("/ventas", filtros=filtros)

    def vender(self, referencia, lineas, **extra):
        """extra: bodega, vendedor, fecha, hora, ignorarDesconocidos."""
        return self._pedir("/ventas", cuerpo={"referencia": referencia, "lineas": lineas, **extra})

    def anular(self, referencia, motivo=""):
        return self._pedir("/ventas/anular", cuerpo={"referencia": referencia, "motivo": motivo})

    def entrada(self, referencia, lineas, **extra):
        return self._pedir("/entradas", cuerpo={"referencia": referencia, "lineas": lineas, **extra})

    def salida(self, referencia, lineas, **extra):
        return self._pedir("/salidas", cuerpo={"referencia": referencia, "lineas": lineas, **extra})

    def _pedir(self, ruta, filtros=None, cuerpo=None):
        """Reintenta solo lo que vale la pena: sin red, muchas peticiones o falla del servidor. Repetir no duplica."""
        for intento in (1, 2, 3):
            estado, r = 0, {}
            try:
                res = self.sesion.request("POST" if cuerpo else "GET", self.base + ruta, params=filtros, json=cuerpo, timeout=20)
                estado, r = res.status_code, res.json()
            except (requests.RequestException, ValueError) as e:
                r = {"error": str(e)}
            if 200 <= estado < 300:
                return r
            pasajero = estado in (0, 429) or (estado >= 500 and estado != 507) or r.get("tipo") == "ocupado"
            if not pasajero or intento == 3:
                raise EnlazaError(r.get("error", f"Error {estado}"), estado, r.get("tipo", ""), r.get("detalles"))
            time.sleep(60 if estado == 429 else 2 * intento)
