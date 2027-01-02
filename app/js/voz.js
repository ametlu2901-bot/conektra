// Notas de voz: se graba en el navegador y se deja el audio en el formato que recibe cada canal.
// WhatsApp y Telegram: OGG con Opus y un solo canal (así llega como nota de voz).
// Messenger, Instagram y el chat de la página: WAV, que lo reciben y lo reproducen.

export const MAX_SEGUNDOS = 180;   // 3 minutos: la nota de voz queda por debajo de 512 KB, el tope de WhatsApp para oírla de un toque

export const puedeGrabar = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext);

/** Pide el micrófono y empieza a grabar. */
export async function empezar() {
  const flujo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const soltar = () => flujo.getTracks().forEach(t => t.stop());
  let grabadora;
  const trozos = [];
  try {
    grabadora = new MediaRecorder(flujo);
    grabadora.ondataavailable = e => { if (e.data.size) trozos.push(e.data); };
    grabadora.start();
  } catch (e) { soltar(); throw e; }
  const junto = () => new Blob(trozos, { type: grabadora.mimeType });
  return {
    pausar() { if (grabadora.state === 'recording') grabadora.pause(); },
    /** Para el micrófono y devuelve lo grabado. */
    terminar: () => new Promise(listo => {
      if (grabadora.state === 'inactive') return listo(junto());
      grabadora.onstop = () => { soltar(); listo(junto()); };
      grabadora.stop();
    }),
    cancelar() { if (grabadora.state !== 'inactive') grabadora.stop(); soltar(); },
  };
}

/** Lo grabado, convertido para el canal: un File listo para db.enviarArchivo. */
export async function paraCanal(blob, canal) {
  const notaDeVoz = canal === 'whatsapp' || canal === 'telegram';
  const archivo = (partes, ext, type) => new File(partes, `nota-de-voz.${ext}`, { type });
  if (notaDeVoz && /ogg/.test(blob.type)) return archivo([blob], 'ogg', 'audio/ogg');   // Firefox ya graba así
  const ctx = new AudioContext();
  let sonido;
  try { sonido = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { ctx.close(); }
  if (notaDeVoz) {
    const ogg = await aOgg(sonido).catch(e => { console.warn('[portal] nota de voz', e); return null; });
    if (ogg) return archivo([ogg], 'ogg', 'audio/ogg');
    if (/mp4/.test(blob.type)) return archivo([blob], 'm4a', 'audio/mp4');              // navegador sin Opus: va como audio normal
  }
  return archivo([aWav(await mono(sonido, 16000), 16000)], 'wav', 'audio/wav');
}

/** Un solo canal a la frecuencia pedida. */
async function mono(sonido, hz) {
  const fuera = new OfflineAudioContext(1, Math.max(1, Math.ceil(sonido.duration * hz)), hz);
  const fuente = fuera.createBufferSource();
  fuente.buffer = sonido; fuente.connect(fuera.destination); fuente.start();
  return (await fuera.startRendering()).getChannelData(0);
}

const texto = (vista, donde, t) => { for (let i = 0; i < t.length; i++) vista.setUint8(donde + i, t.charCodeAt(i)); };

/** WAV de 16 bits y un canal. */
function aWav(muestras, hz) {
  const v = new DataView(new ArrayBuffer(44 + muestras.length * 2));
  texto(v, 0, 'RIFF'); v.setUint32(4, 36 + muestras.length * 2, true); texto(v, 8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  texto(v, 36, 'data'); v.setUint32(40, muestras.length * 2, true);
  muestras.forEach((m, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, m)) * 32767, true));
  return v.buffer;
}

/** Comprime a Opus con el codificador del navegador; null si no lo tiene. */
async function aOgg(sonido) {
  if (!window.AudioEncoder) return null;
  const ajustes = { codec: 'opus', sampleRate: 48000, numberOfChannels: 1, bitrate: 20000 };
  if (!(await AudioEncoder.isConfigSupported(ajustes)).supported) return null;
  const pcm = await mono(sonido, 48000);
  const paquetes = [];
  let mal = null;
  const codificador = new AudioEncoder({
    output: trozo => {
      const datos = new Uint8Array(trozo.byteLength);
      trozo.copyTo(datos);
      paquetes.push({ datos, muestras: Math.round((trozo.duration || 20000) * 0.048) });
    },
    error: e => { mal = e; },
  });
  codificador.configure(ajustes);
  for (let i = 0; i < pcm.length; i += 4800) {
    const parte = pcm.slice(i, i + 4800);
    const dato = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfChannels: 1, numberOfFrames: parte.length, timestamp: Math.round(i / 48000 * 1e6), data: parte });
    codificador.encode(dato); dato.close();
  }
  await codificador.flush();
  codificador.close();
  return mal || !paquetes.length ? null : ogg(paquetes, pcm.length);
}

// ---------- la caja OGG (RFC 3533 y 7845) ----------
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n << 24;
  for (let k = 0; k < 8; k++) c = c & 0x80000000 ? (c << 1) ^ 0x04c11db7 : c << 1;
  return c >>> 0;
});

function pagina(paquetes, tipo, posicion, numero) {
  const tabla = [];
  for (const p of paquetes) { let n = p.length; while (n >= 255) { tabla.push(255); n -= 255; } tabla.push(n); }
  const largo = 27 + tabla.length + paquetes.reduce((s, p) => s + p.length, 0);
  const bytes = new Uint8Array(largo), v = new DataView(bytes.buffer);
  texto(v, 0, 'OggS');
  v.setUint8(5, tipo);
  v.setUint32(6, posicion >>> 0, true); v.setUint32(10, Math.floor(posicion / 2 ** 32), true);
  v.setUint32(14, 0x456e6c61, true);   // número de la pista
  v.setUint32(18, numero, true);
  v.setUint8(26, tabla.length); bytes.set(tabla, 27);
  let i = 27 + tabla.length;
  for (const p of paquetes) { bytes.set(p, i); i += p.length; }
  let crc = 0;
  for (const b of bytes) crc = ((crc << 8) ^ CRC[((crc >>> 24) ^ b) & 255]) >>> 0;
  v.setUint32(22, crc, true);
  return bytes;
}

function ogg(paquetes, muestras) {
  const SALTO = 312;   // muestras de arranque del codificador, que el reproductor descarta
  const cabeza = new Uint8Array(19), v = new DataView(cabeza.buffer);
  texto(v, 0, 'OpusHead'); v.setUint8(8, 1); v.setUint8(9, 1); v.setUint16(10, SALTO, true); v.setUint32(12, 48000, true);
  const marcas = new Uint8Array(22), m = new DataView(marcas.buffer);
  texto(m, 0, 'OpusTags'); m.setUint32(8, 6, true); texto(m, 12, 'Enlaza');
  const paginas = [pagina([cabeza], 2, 0, 0), pagina([marcas], 0, 0, 1)];
  let van = 0;
  for (let i = 0; i < paquetes.length; i += 50) {   // una página por segundo
    const grupo = paquetes.slice(i, i + 50), ultima = i + 50 >= paquetes.length;
    van += grupo.reduce((s, p) => s + p.muestras, 0);
    paginas.push(pagina(grupo.map(p => p.datos), ultima ? 4 : 0, ultima ? Math.min(van, muestras + SALTO) : van, paginas.length));
  }
  return new Blob(paginas, { type: 'audio/ogg' });
}
