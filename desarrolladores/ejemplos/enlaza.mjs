// Enlaza Inventario · cliente para JavaScript (Node 18 o más nuevo, sin librerías).
// Documentación: https://enlazastudio.com/desarrolladores/

export class EnlazaError extends Error {
  constructor(mensaje, estado = 0, tipo = '', detalles = []) {
    super(mensaje);
    Object.assign(this, { estado, tipo, detalles });
  }
}

export class Enlaza {
  constructor(llave, base = 'https://rwbgrlpelywslphswcfd.supabase.co/functions/v1/inventario/v1') {
    this.llave = llave;
    this.base = base;
  }

  estado() { return this.pedir(''); }
  productos(filtros) { return this.pedir('/productos', { filtros }); }
  guardarProductos(productos) { return this.pedir('/productos', { cuerpo: { productos } }); }
  ventas(filtros) { return this.pedir('/ventas', { filtros }); }
  /** extra: bodega, vendedor, fecha, hora, ignorarDesconocidos. */
  vender(referencia, lineas, extra = {}) { return this.pedir('/ventas', { cuerpo: { referencia, lineas, ...extra } }); }
  anular(referencia, motivo = '') { return this.pedir('/ventas/anular', { cuerpo: { referencia, motivo } }); }
  entrada(referencia, lineas, extra = {}) { return this.pedir('/entradas', { cuerpo: { referencia, lineas, ...extra } }); }
  salida(referencia, lineas, extra = {}) { return this.pedir('/salidas', { cuerpo: { referencia, lineas, ...extra } }); }

  // Reintenta solo lo que vale la pena: sin red, muchas peticiones o falla del servidor. Repetir no duplica.
  async pedir(ruta, { filtros, cuerpo } = {}) {
    const url = this.base + ruta + (filtros ? '?' + new URLSearchParams(filtros) : '');
    for (let intento = 1; ; intento++) {
      let estado = 0, r = {};
      try {
        const res = await fetch(url, {
          method: cuerpo ? 'POST' : 'GET',
          headers: { Authorization: `Bearer ${this.llave}`, ...(cuerpo && { 'Content-Type': 'application/json' }) },
          body: cuerpo && JSON.stringify(cuerpo),
          signal: AbortSignal.timeout(20000),
        });
        estado = res.status;
        r = await res.json();
      } catch (e) {
        r = { error: e.message };
      }
      if (estado >= 200 && estado < 300) return r;
      const pasajero = estado === 0 || estado === 429 || (estado >= 500 && estado !== 507) || r.tipo === 'ocupado';
      if (!pasajero || intento === 3) throw new EnlazaError(r.error ?? `Error ${estado}`, estado, r.tipo, r.detalles);
      await new Promise(listo => setTimeout(listo, estado === 429 ? 60000 : 2000 * intento));
    }
  }
}
