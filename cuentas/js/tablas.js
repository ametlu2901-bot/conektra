// Enlaza Cuentas — en el celular las tablas anchas escondían el dinero a un lado. Aquí cada celda aprende cómo se llama
// su columna y qué papel tiene en la tarjeta (css: .cu-apilada). En pantallas grandes la tabla se ve igual que siempre.

// lo que da nombre a la fila, en este orden
const TITULOS = ['qué', 'proveedor', 'empleado', 'cliente', 'activo', 'venta', 'nombre', 'planilla', 'producto', 'forma de pago', 'si el movimiento', 'detalle', 'cuenta', 'mes'];
// la cifra que se busca primero; si ninguna, la última columna de dinero
const MONTOS = [/^total/, /^monto/, /neto a pagar/, /te debe|le debes/, /valor en libros/, /^saldo$|saldo final/, /diferencia/, /salario/];

export function apilarTablas(raiz = document) {
  for (const t of raiz.querySelectorAll('#vista table')) {
    if (t.matches('.cu-diario, .cu-banco, .cu-cierres') || t.closest('.cu-comp:not(:has(.cu-pl))')) continue;
    const cab = [...(t.tHead?.rows[0]?.cells ?? [])].map(th => th.textContent.trim());
    if (cab.length < 4 && !t.matches('.cu-hist')) continue;
    const nombres = cab.map(c => c.toLowerCase());
    const filas = [...t.tBodies].flatMap(b => [...b.rows]);
    const esNum = i => filas.some(f => f.cells[i]?.classList.contains('num'));
    const titulo = TITULOS.map(k => nombres.findIndex((n, i) => n.startsWith(k) && !esNum(i))).find(i => i >= 0) ?? 0;
    let monto = MONTOS.map(re => nombres.findIndex((n, i) => re.test(n) && esNum(i))).find(i => i >= 0);
    if (monto === undefined) monto = nombres.map((_, i) => i).filter(esNum).pop();
    if (nombres.filter(n => /saldo deudor|saldo acreedor/.test(n)).length) monto = undefined;   // son dos: se leen con su nombre
    t.classList.add('cu-apilada');
    for (const fila of [...filas, ...(t.tFoot?.rows ?? [])]) {
      let col = 0;
      for (const celda of fila.cells) {
        const i = col; col += celda.colSpan;
        if (celda.colSpan >= cab.length) continue;
        const vacia = !celda.querySelector('input, select, button, svg') && ['', '—'].includes(celda.textContent.trim());
        const soloBotones = !cab[i] && celda.querySelector('button, a') && !celda.querySelector('input[type=checkbox]');
        if (vacia) celda.classList.add('t-vacia');
        else if (soloBotones) celda.classList.add('t-acciones');
        else if (i === titulo || (celda.colSpan > 1 && i === 0)) celda.classList.add('t-titulo');
        else if (i === monto) celda.classList.add('t-monto');
        if (cab[i]) celda.dataset.etq = cab[i];
      }
    }
  }
}

/** La comparación mes por mes sigue siendo tabla: en el celular empieza por los últimos meses y el total. */
export function alFinal(raiz = document) {
  if (!matchMedia('(max-width: 760px)').matches) return;
  for (const caja of raiz.querySelectorAll('#vista .cu-comp:not(:has(.cu-pl))')) caja.scrollLeft = caja.scrollWidth;
}

/** La pestaña elegida queda a la vista aunque la barra no quepa. */
export function mostrarPestanaElegida(raiz = document) {
  for (const barra of raiz.querySelectorAll('[role=tablist]')) {
    const b = barra.querySelector('[aria-selected="true"]');
    if (!b) continue;
    // la que se desliza puede ser la barra o la caja que la envuelve
    for (const caja of [barra, barra.parentElement]) {
      if (caja.scrollWidth <= caja.clientWidth + 1) continue;
      const c = caja.getBoundingClientRect(), r = b.getBoundingClientRect();
      if (r.left < c.left || r.right > c.right) caja.scrollLeft += r.left - c.left - (c.width - r.width) / 2;
    }
  }
}
