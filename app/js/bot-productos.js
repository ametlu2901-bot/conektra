// La lista de productos y precios del modo con IA: agregar en una línea (o pegando una lista), verlos de un vistazo y
// resolver lo que falta. Sin pantalla ni red (devuelve texto), para probarlo solo; bot-linea.js la pone en pantalla.
import { norm } from './bot-importar.js?v=2';

const limpio = v => String(v ?? '').trim();
const VINETA = /^\s*(?:[-–—•·▪➤►✅☑✔]+|\*(?=\s)|\d{1,2}[.)](?=\s))\s*/u;
// con estas palabras ya es una frase («ahora el café cuesta $3»): eso lo entiende la IA
const FRASE = /(?<![\p{L}])(cuesta|cuestan|vale|valen|ahora|sumamos|agrega|agregar|añade|quita|quitar|cambia|cambió|subió|bajó|vendemos|vendo|ofrecemos|tenemos|hacemos|también|ya no)(?![\p{L}])/iu;
const MONTOS = /(?:B\/\.?|\$)\s*\d{1,5}(?:[.,]\d{1,2})?|\d{1,5}[.,]\d{2}(?!\d)/gi;
// el precio al final: con $ o B/., con centavos, o un número suelto después de «:», «=», «|» o un guion
const AL_FINAL = /(?:^|[\s:=|–—\-.…])\s*((?:B\/\.?|\$)\s*\d{1,5}(?:[.,]\d{1,2})?|\d{1,5}[.,]\d{2})\s*(?:c\/u|\$|usd|dólares)?\s*$/i;
const SUELTO = /(?:\s[-–—]|[:=|])\s*(\d{1,5})\s*$/;

const comoPrecio = t => {
  const m = limpio(t).match(/^(?:B\/\.?|\$)?\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:\$|usd|dólares|c\/u)?$/i);
  return m ? '$' + m[1].replace(',', '.') : '';
};
function armar(nombre, precio, detalle = '') {
  let n = limpio(nombre).replace(/^[\s:=|–—\-.,…]+|[\s:=|–—\-.,…]+$/g, ''), d = limpio(detalle);
  const p = n.match(/^(.+?)\s*\(([^()]*)\)$/);
  if (p && !d) { n = p[1]; d = p[2]; }
  return /\p{L}/u.test(n) ? { nombre: n.slice(0, 80), precio: precio.slice(0, 20), detalle: d.slice(0, 160) } : null;
}

/** «Café $1.50», una lista pegada de WhatsApp o dos columnas de Excel → productos. null: es una frase, que la lea la IA. */
export function separar(texto) {
  const crudas = String(texto ?? '').split(/\r?\n/).map(l => l.trim()).filter(Boolean), varias = crudas.length > 1;
  // en una lista de WhatsApp, un renglón entero en negrita y sin precio es un título («*Bebidas*»)
  const lineas = crudas.filter(l => !(varias && /^\*[^*\d$]+\*:?$/.test(l))).map(l => l.replace(VINETA, '').replace(/[*_~]/g, '').trim()).filter(Boolean);
  const lista = [];
  for (const l of lineas) {
    if (l.includes('\t')) {
      const [nombre, ...resto] = l.split('\t').map(limpio).filter(Boolean);
      const k = resto.findIndex(c => comoPrecio(c));
      const x = armar(nombre, k >= 0 ? comoPrecio(resto[k]) : '', resto.filter((_, i) => i !== k).join(' '));
      if (x && (k >= 0 || !/^(producto|servicio|nombre|art[ií]culo)/i.test(x.nombre))) lista.push(x);
      continue;
    }
    if (l.length > 100 || /[?¿]/.test(l) || FRASE.test(l) || (l.match(MONTOS) ?? []).length > 1) return null;
    const m = l.match(AL_FINAL) ?? l.match(SUELTO);
    if (m) {
      const x = armar(l.slice(0, m.index), comoPrecio(m[1]));
      if (!x) return null;
      lista.push(x); continue;
    }
    if (l.includes('$') || /B\/\./i.test(l)) return null;              // el precio en medio: mejor que lo lea la IA
    // un título de la lista («Bebidas:», «POSTRES») no es un producto
    if (varias && (/:$/.test(l) || (l === l.toUpperCase() && !/\d/.test(l)))) continue;
    if (l.split(/\s+/).length > (varias ? 7 : 5)) return null;
    const x = armar(l, '');
    if (!x) return null;
    lista.push(x);
  }
  return lista.length ? lista : null;
}

const clave = p => `${norm(p.nombre)}|${norm(p.detalle)}`;
const numero = v => { const p = comoPrecio(v); return p ? String(Number(p.slice(1))) : norm(v); };

/** Agrega a la lista (la cambia en su sitio). Lo repetido no se duplica; un precio distinto queda para elegir. */
export function agregar(lista, nuevos, max) {
  const r = { agregados: 0, completados: 0, repetidos: 0, sinLugar: 0 };
  for (let i = lista.length - 1; i >= 0; i--) if (!limpio(lista[i].nombre) && !limpio(lista[i].precio)) lista.splice(i, 1);
  for (const nuevo of nuevos) {
    const mismos = lista.filter(p => clave(p) === clave(nuevo));
    if (mismos.length && (!limpio(nuevo.precio) || mismos.some(p => numero(p.precio) === numero(nuevo.precio)))) { r.repetidos++; continue; }
    const vacio = mismos.find(p => !limpio(p.precio));
    if (vacio) { vacio.precio = nuevo.precio; r.completados++; continue; }
    if (lista.length >= max) { r.sinLugar++; continue; }
    lista.push({ ...nuevo }); r.agregados++;
  }
  return r;
}

/** Las filas que se ven: primero lo que tiene dos precios, luego lo que no tiene, y al final lo completo. */
export function filas(lista) {
  const grupos = new Map();
  lista.forEach((p, n) => {
    if (!limpio(p.nombre) && !limpio(p.precio)) return;
    const k = limpio(p.nombre) ? clave(p) : `#${n}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(n);
  });
  const dobles = [], faltan = [], listas = [];
  for (const ns of grupos.values()) {
    const precios = new Set(ns.map(n => numero(lista[n].precio)).filter(Boolean));
    if (precios.size > 1) {
      const vistos = new Set();
      dobles.push({ tipo: 'doble', n: ns[0], ns: ns.filter(n => { const v = numero(lista[n].precio); return v && !vistos.has(v) && vistos.add(v); }) });
    } else for (const n of ns) (limpio(lista[n].precio) ? listas : faltan).push({ tipo: limpio(lista[n].precio) ? 'bien' : 'falta', n });
  }
  return [...dobles, ...faltan, ...listas];
}

/** De un producto con dos precios, se queda con el de la fila n. */
export function elegir(lista, n) {
  const bueno = lista[n];
  if (!bueno) return;
  for (let i = lista.length - 1; i >= 0; i--) if (i !== n && clave(lista[i]) === clave(bueno)) lista.splice(i, 1);
}

export function cuenta(lista) {
  const F = filas(lista), malas = F.filter(f => f.tipo !== 'bien').length;
  return `${F.length} ${F.length === 1 ? 'producto' : 'productos'}${malas ? ` · ${malas} por revisar` : ''}`;
}

const DESDE_CUANTOS_BUSCA = 9;

/** La lista. editando: la fila abierta para cambiarla. */
export function listaHtml(lista, { esc, I, editando = null, buscado = '' }) {
  const F = filas(lista);
  if (!F.length) return '';
  const campo = (n, f, ph, max) => `<input class="ed__input" data-k="productos" data-n="${n}" data-f="${f}" value="${esc(lista[n][f])}" maxlength="${max}" placeholder="${ph}" aria-label="${ph}">`;
  const nombre = (p, aviso) => `<span class="pr__nombre"><b>${esc(limpio(p.nombre) || 'Sin nombre')}</b>${aviso || limpio(p.detalle) ? `<small>${esc([aviso, limpio(p.detalle)].filter(Boolean).join(' · '))}</small>` : ''}</span>`;
  const lapiz = n => `<button type="button" class="icono-btn pr__lapiz" data-ln-editar="${n}" aria-label="Cambiar ${esc(lista[n].nombre)}">${I.lapiz ?? '✎'}</button>`;
  const fila = f => {
    const p = lista[f.n], busca = esc(norm(`${p.nombre} ${p.detalle}`));
    if (editando === f.n) {
      return `<li class="pr__fila pr__edit" data-pr="${busca}">${campo(f.n, 'nombre', 'Producto o servicio', 80)}${campo(f.n, 'precio', 'Precio', 20)}${campo(f.n, 'detalle', 'Detalle (opcional)', 160)}
        <div class="pr__edit-acc"><button type="button" class="enlace-btn" data-ln-borrar="${f.n}">Quitar</button><button type="button" class="btn btn--mini btn--tinta" data-ln-cerrar>Listo</button></div></li>`;
    }
    if (f.tipo === 'doble') {
      return `<li class="pr__fila pr__fila--ojo" data-pr="${busca}">${nombre(p, 'Hay dos precios: elige uno')}<span class="pr__dos">${f.ns.map(n => `<button type="button" data-ln-precio="${n}">${esc(comoPrecio(lista[n].precio) || lista[n].precio)}</button>`).join('')}</span></li>`;
    }
    if (f.tipo === 'falta') {
      return `<li class="pr__fila pr__fila--ojo" data-pr="${busca}">${nombre(p, 'Falta el precio')}<input class="ed__input pr__falta" data-k="productos" data-n="${f.n}" data-f="precio" value="" maxlength="20" placeholder="$" aria-label="Precio de ${esc(p.nombre)}">${lapiz(f.n)}</li>`;
    }
    return `<li class="pr__fila" data-pr="${busca}">${nombre(p)}<span class="pr__precio">${esc(comoPrecio(p.precio) || p.precio)}</span>${lapiz(f.n)}</li>`;
  };
  const buscar = F.length >= DESDE_CUANTOS_BUSCA
    ? `<input type="search" class="ed__input pr__buscar" data-pr-buscar value="${esc(buscado)}" placeholder="Buscar en tu lista" aria-label="Buscar en tu lista">` : '';
  return `<div class="pr__lista"><p class="pr__cuenta" data-pr-cuenta>${cuenta(lista)}</p>${buscar}<ul>${F.map(fila).join('')}</ul></div>`;
}
