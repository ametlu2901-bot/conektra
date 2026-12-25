/* Enlaza Cuentas — gastos fijos: las facturas que llegan cada mes (alquiler, luz, internet…) y las que faltan.

   Lo que antes hacía una persona con una lista en la pared («¿ya llegó la de la luz?»), ahora sale solo del historial:
     • un proveedor es fijo si tuvo una factura en al menos 3 de los 4 meses anteriores (o en los 2 últimos si es
       alquiler, servicios, planilla…), y casi siempre una sola por mes (el súper de cada semana no cuenta);
     • se espera el mismo día del mes de siempre, por el último monto;
     • si pasan 5 días de esa fecha sin factura, falta. Si en el banco ya salió un pago parecido, falta solo el papel.
   Funciones puras (sin pantalla ni base), probadas en pruebas/fijos.test.js. */
import { normal } from './revision.js?v=21894e52';

const RECURRENTES = ['Alquiler', 'Servicios (luz, agua, internet)', 'Planilla', 'Publicidad', 'Comisiones y bancos'];
const GRACIA = 5;
const plata = n => Math.round((Number(n) || 0) * 100) / 100;
const moverMes = (m, d) => { const [a, mm] = m.split('-').map(Number); const f = new Date(Date.UTC(a, mm - 1 + d, 1)); return f.toISOString().slice(0, 7); };
const diasDelMes = m => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm, 0)).getUTCDate(); };
const masDias = (f, d) => new Date(Date.parse(f + 'T12:00Z') + d * 86400000).toISOString().slice(0, 10);
const mediana = xs => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };

/** La clave con la que se recuerda un proveedor fijo (para ocultarlo): su RUC o su nombre comparable. */
export const claveFijo = g => String(g.proveedor_ruc || '').replace(/[^0-9a-z]/gi, '').toUpperCase() || normal(g.proveedor);

/**
 * Bajo qué clave están guardados los datos de un grupo (cliente o proveedor). Se busca primero por RUC y luego por nombre:
 * que lo último se haya anotado sin RUC no puede esconder su ficha (teléfono, días de crédito, límite…).
 */
export function claveConFicha(detalles, grupo, claveDe, campoRuc) {
  const nuevos = [...grupo].reverse(), conRuc = nuevos.filter(x => x[campoRuc]);
  return [...conRuc.map(claveDe), ...nuevos.map(x => claveDe({ ...x, [campoRuc]: '' }))].find(k => detalles[k]) ?? claveDe(conRuc[0] ?? nuevos[0]);
}

/** Agrupa los gastos por proveedor (mismo RUC o mismo nombre comparable). */
export const porProveedor = gastos => agrupar(gastos.filter(x => x.fecha && (x.proveedor || x.proveedor_ruc)), g => g.proveedor_ruc, g => g.proveedor);
/**
 * Agrupa registros del mismo proveedor o cliente, como mismoProveedor (mismo RUC si los dos lo tienen; si no, el nombre
 * comparable igual o uno empieza con el otro), pero sin comparar cada registro con todos: por llaves.
 */
export function agrupar(lista, rucDe, nombreDe) {
  const grupos = [], porRuc = new Map(), porNombre = new Map(), nombres = new Map();
  const nom = x => { const t = nombreDe(x) ?? ''; if (!nombres.has(t)) nombres.set(t, normal(t)); return nombres.get(t); };
  for (const x of [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const ruc = String(rucDe(x) ?? '').replace(/[^0-9a-z]/gi, '').toUpperCase(), n = nom(x);
    let g = ruc ? porRuc.get(ruc) : null;
    if (!g && n) {
      const candidato = porNombre.get(n) ?? (n.length >= 4 ? [...porNombre].find(([k]) => k.startsWith(n + ' ') || n.startsWith(k + ' '))?.[1] : null);
      if (candidato && !(ruc && candidato.ruc && candidato.ruc !== ruc)) g = candidato;
    }
    if (!g) { g = { ruc: '', filas: [] }; grupos.push(g); }
    g.filas.push(x);
    if (ruc && !g.ruc) { g.ruc = ruc; porRuc.set(ruc, g); }
    if (n && !porNombre.has(n)) porNombre.set(n, g);
  }
  return grupos.map(g => g.filas);
}

/**
 * Las facturas fijas que se esperan en el mes m (AAAA-MM), con lo que se sabe de cada una.
 * Devuelve [{ clave, proveedor, proveedor_ruc, categoria, forma, monto, dia, espera, estado, llego, banco }] donde
 * estado es 'llego' | 'por_llegar' | 'falta'. hoy = AAAA-MM-DD. ocultos = claves que el negocio dijo que ya no paga.
 */
export function fijosDelMes(gastos, m, hoy, { banco = [], ocultos = [] } = {}) {
  const fuera = new Set(ocultos), lista = [];
  const previos = [1, 2, 3, 4].map(d => moverMes(m, -d));
  for (const grupo of porProveedor(gastos)) {
    const ultimo = grupo[grupo.length - 1], clave = claveFijo(ultimo);
    if (fuera.has(clave)) continue;
    const delMes = mm => grupo.filter(g => g.fecha.startsWith(mm));
    const meses = previos.filter(mm => delMes(mm).length);
    const fijo = meses.length >= 3 || (RECURRENTES.includes(ultimo.categoria) && meses.includes(previos[0]) && meses.includes(previos[1]));
    if (!fijo) continue;
    const enVentana = previos.flatMap(delMes);
    if (enVentana.length / meses.length > 1.5) continue;   // varias por mes: compras sueltas, no una factura fija
    const antes = grupo.filter(g => g.fecha < `${m}-01`), base = antes[antes.length - 1] ?? ultimo;
    const dia = Math.min(mediana(enVentana.slice(-3).map(g => Number(g.fecha.slice(8, 10)))), diasDelMes(m));
    const espera = `${m}-${String(dia).padStart(2, '0')}`;
    const llego = delMes(m)[0] ?? null;
    const estado = llego ? 'llego' : hoy > masDias(espera, GRACIA) ? 'falta' : 'por_llegar';
    // ¿ya salió el pago en el banco? (monto parecido, ±10 días de la fecha esperada, sin cuadrar)
    const pago = estado === 'llego' ? null : banco.find(x => !x.cuadra_tipo && x.monto < 0 && Math.abs(-x.monto - base.monto) <= Math.max(1, base.monto * 0.05)
      && Math.abs(Date.parse(x.fecha) - Date.parse(espera)) <= 10 * 86400000) ?? null;
    lista.push({ clave, proveedor: base.proveedor, proveedor_ruc: base.proveedor_ruc || '', categoria: base.categoria, forma: base.forma, concepto: base.concepto || '',
      monto: plata(base.monto), dia, espera, estado, llego, banco: pago });
  }
  const orden = { falta: 0, por_llegar: 1, llego: 2 };
  return lista.sort((a, b) => orden[a.estado] - orden[b.estado] || a.espera.localeCompare(b.espera));
}
