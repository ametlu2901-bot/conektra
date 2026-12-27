/* Abrir un zip en el navegador, sin librerías: por su directorio central. Lo usan los zip que sube la persona, los
   Word y OpenDocument (que son zip) y las liquidaciones de las plataformas. */
export async function inflar(bytes, formato) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(formato));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
/** Los archivos de un zip: [{ nombre, bytes }] (solo guardados o comprimidos con deflate, que es lo normal). */
export async function abrirZip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), salida = [];
  let fin = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('Ese archivo no es un zip.');
  let p = dv.getUint32(fin + 16, true);
  const total = dv.getUint16(fin + 10, true), dec = new TextDecoder();
  for (let k = 0; k < total && dv.getUint32(p, true) === 0x02014b50; k++) {
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), local = dv.getUint32(p + 42, true);
    const nombre = dec.decode(bytes.subarray(p + 46, p + 46 + ln));
    const ini = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true), datos = bytes.subarray(ini, ini + tam);
    if (!nombre.endsWith('/')) salida.push({ nombre, bytes: metodo === 0 ? datos : metodo === 8 ? await inflar(datos, 'deflate-raw') : null });
    p += 46 + ln + le + lc;
  }
  return salida.filter(a => a.bytes);
}
