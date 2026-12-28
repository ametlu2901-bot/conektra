// Genera códigos QR (modo byte, corrección M, versiones 1 a 10: hasta 213 bytes). Sin librerías de fuera.
const VERSIONES = [[10, [16]], [16, [28]], [26, [44]], [18, [32, 32]], [24, [43, 43]], [16, [27, 27, 27, 27]], [18, [31, 31, 31, 31]],
  [22, [38, 38, 39, 39]], [22, [36, 36, 36, 37, 37]], [26, [43, 43, 43, 43, 44]]];
const ALINEA = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const MASCARAS = [(f, c) => (f + c) % 2 === 0, f => f % 2 === 0, (f, c) => c % 3 === 0, (f, c) => (f + c) % 3 === 0,
  (f, c) => (Math.floor(f / 2) + Math.floor(c / 3)) % 2 === 0, (f, c) => f * c % 2 + f * c % 3 === 0,
  (f, c) => (f * c % 2 + f * c % 3) % 2 === 0, (f, c) => ((f + c) % 2 + f * c % 3) % 2 === 0];

const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
const suma = lista => lista.reduce((a, b) => a + b, 0);

/** Reed-Solomon: las `n` palabras de corrección de un bloque. */
function correccion(datos, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const sig = new Array(gen.length + 1).fill(0);
    gen.forEach((c, j) => { sig[j] ^= c; sig[j + 1] ^= mul(c, EXP[i]); });
    gen = sig;
  }
  const resto = new Array(n).fill(0);
  for (const d of datos) {
    const f = d ^ resto.shift();
    resto.push(0);
    gen.slice(1).forEach((c, j) => { resto[j] ^= mul(c, f); });
  }
  return resto;
}

function palabras(bytes, v) {
  const [nEc, bloques] = VERSIONES[v - 1], cabe = suma(bloques), bits = [];
  const mete = (valor, n) => { for (let i = n - 1; i >= 0; i--) bits.push(valor >>> i & 1); };
  mete(4, 4); mete(bytes.length, v < 10 ? 8 : 16);
  for (const b of bytes) mete(b, 8);
  mete(0, Math.min(4, cabe * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const datos = [];
  for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; datos.length < cabe; i++) datos.push(i % 2 ? 0x11 : 0xEC);
  let k = 0;
  const d = bloques.map(n => datos.slice(k, k += n)), e = d.map(x => correccion(x, nEc)), salida = [];
  for (let i = 0; i < Math.max(...bloques); i++) for (const b of d) if (i < b.length) salida.push(b[i]);
  for (let i = 0; i < nEc; i++) for (const b of e) salida.push(b[i]);
  return salida;
}

/** Penaliza lo que le cuesta al lector: rachas, cuadros, falsos buscadores y desbalance. */
function castigo(q) {
  const n = q.length;
  let p = 0;
  for (const l of [...q, ...q[0].map((_, c) => q.map(f => f[c]))]) {
    for (let i = 1, racha = 1; i <= n; i++) {
      if (i < n && l[i] === l[i - 1]) racha++;
      else { if (racha >= 5) p += racha - 2; racha = 1; }
    }
    p += 40 * (l.join('').match(/(?=10111010000|00001011101)/g)?.length ?? 0);
  }
  for (let f = 1; f < n; f++) for (let c = 1; c < n; c++) if (q[f][c] === q[f - 1][c] && q[f][c] === q[f][c - 1] && q[f][c] === q[f - 1][c - 1]) p += 3;
  return p + 10 * Math.floor(Math.abs(suma(q.flat()) * 20 - n * n * 10) / (n * n));
}

/** El QR como filas de 0 y 1 (1 es oscuro). */
export function matrizQr(texto) {
  const bytes = [...new TextEncoder().encode(texto)];
  const v = VERSIONES.findIndex(([, b], i) => bytes.length + (i >= 9 ? 3 : 2) <= suma(b)) + 1;
  if (!v) throw new Error('El texto es muy largo para un QR.');
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => new Array(n).fill(null));
  const pon = (f, c, valor) => { m[f][c] = valor ? 1 : 0; };
  const reserva = (f, c) => { m[f][c] ??= 0; };

  for (const [f0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let f = -1; f <= 7; f++) for (let c = -1; c <= 7; c++) {
    const y = f0 + f, x = c0 + c, d = Math.max(Math.abs(f - 3), Math.abs(c - 3));
    if (y >= 0 && y < n && x >= 0 && x < n) pon(y, x, d !== 2 && d !== 4);
  }
  for (const f of ALINEA[v - 1]) for (const c of ALINEA[v - 1]) {
    if (m[f][c] !== null) continue;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) pon(f + y, c + x, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }
  for (let i = 8; i < n - 8; i++) { if (m[6][i] === null) pon(6, i, i % 2 === 0); if (m[i][6] === null) pon(i, 6, i % 2 === 0); }
  for (let i = 0; i < 9; i++) { reserva(8, i); reserva(i, 8); }
  for (let i = 0; i < 8; i++) { reserva(8, n - 1 - i); reserva(n - 1 - i, 8); }
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    for (let i = 0; i < 18; i++) {
      const bit = ((v << 12 | r) >>> i) & 1, a = n - 11 + i % 3, b = Math.floor(i / 3);
      pon(b, a, bit); pon(a, b, bit);
    }
  }

  // Los datos suben y bajan de a dos columnas, saltando la de la guía.
  const libre = m.map(f => f.map(x => x === null)), datos = palabras(bytes, v);
  let bit = 0;
  for (let der = n - 1; der >= 1; der -= 2) {
    if (der === 6) der = 5;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const c = der - j, f = ((der + 1) & 2) === 0 ? n - 1 - i : i;
      if (!libre[f][c]) continue;
      m[f][c] = bit < datos.length * 8 ? (datos[bit >>> 3] >>> (7 - (bit & 7))) & 1 : 0;
      bit++;
    }
  }

  const conMascara = k => {
    const q = m.map((fila, f) => fila.map((x, c) => libre[f][c] && MASCARAS[k](f, c) ? x ^ 1 : x ?? 0));
    let r = k;                                             // corrección M = 00
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const formato = ((k << 10) | r) ^ 0x5412, b = i => (formato >>> i) & 1;
    for (let i = 0; i <= 5; i++) q[i][8] = b(i);
    q[7][8] = b(6); q[8][8] = b(7); q[8][7] = b(8);
    for (let i = 9; i < 15; i++) q[8][14 - i] = b(i);
    for (let i = 0; i < 8; i++) q[8][n - 1 - i] = b(i);
    for (let i = 8; i < 15; i++) q[n - 15 + i][8] = b(i);
    q[n - 8][8] = 1;
    return q;
  };
  return MASCARAS.map((_, k) => conMascara(k)).map(q => [castigo(q), q]).sort((a, b) => a[0] - b[0])[0][1];
}

/** Dibujo listo para pantalla o papel, con su borde blanco. */
export function svgQr(texto) {
  const q = matrizQr(texto), lado = q.length + 8;
  const d = q.flatMap((fila, y) => fila.map((x, c) => x ? `M${c + 4} ${y + 4}h1v1h-1z` : '')).join('');
  return `<svg class="qr" viewBox="0 0 ${lado} ${lado}" role="img" aria-label="Código QR" shape-rendering="crispEdges"><rect width="${lado}" height="${lado}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
