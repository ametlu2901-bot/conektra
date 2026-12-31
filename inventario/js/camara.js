// Leer el QR o el código de barras con la cámara, y achicar las fotos antes de guardarlas.
// Si el navegador trae lector propio (Chrome en Android y Mac) se usa ese; si no, ZXing (vendor/zxing), que
// lee en cualquier teléfono. La imagen en vivo solo existe con https o en localhost: sin ella se toma una foto.

export const CAMARA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3.5l1.500-2.500h6L16.500 8H20a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 16.500a3.500 3.500 0 100-7 3.500 3.500 0 000 7z"/></svg>';

let zxing = null;
/** Carga ZXing la primera vez que hace falta. */
const cargarZxing = () => zxing ??= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = new URL('../vendor/zxing/index.min.js?v=0.23.0', import.meta.url).href;   // sirve también desde pos/
  s.onload = () => ok(globalThis.ZXing);
  s.onerror = () => { zxing = null; s.remove(); no(new Error('No cargó el lector.')); };
  document.head.append(s);
});

/** Devuelve una función que lee el código de una foto o de la imagen en vivo ('' si no ve ninguno). */
async function lector() {
  if ('BarcodeDetector' in globalThis) {
    const nativo = new globalThis.BarcodeDetector();
    return async fuente => (await nativo.detect(fuente))[0]?.rawValue ?? '';
  }
  const Z = await cargarZxing(), lee = new Z.MultiFormatReader();
  lee.setHints(new Map([[Z.DecodeHintType.TRY_HARDER, true]]));
  const lienzo = document.createElement('canvas'), pincel = lienzo.getContext('2d', { willReadFrequently: true });
  return async fuente => {
    const ancho = fuente.videoWidth || fuente.width, alto = fuente.videoHeight || fuente.height;
    // Una foto de teléfono es enorme y un código no se deja leer igual en todos los tamaños: se prueban varios.
    for (const lado of fuente.videoWidth ? [900] : [1600, 1000, 600]) {
      const k = Math.min(1, lado / Math.max(ancho, alto));
      lienzo.width = Math.round(ancho * k); lienzo.height = Math.round(alto * k);
      pincel.drawImage(fuente, 0, 0, lienzo.width, lienzo.height);
      try {
        return lee.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(lienzo)))).getText();
      } catch (_) { /* en este tamaño no se ve */ }
    }
    return '';
  };
}

/** Abre la cámara y llama `alLeer(texto)` con lo primero que lea. */
export function abrirCamara(alLeer) {
  const enVivo = !!navigator.mediaDevices?.getUserMedia;
  const d = document.createElement('dialog');
  d.className = 'camara';
  d.innerHTML = `<h2>Escanear producto</h2>
    ${enVivo ? '<video playsinline muted aria-label="Lo que ve la cámara"></video>' : ''}
    <p class="gris" role="status">${enVivo ? 'Apunta al QR de la etiqueta o al código de barras.' : 'Toma una foto del QR o del código de barras, de cerca y sin sombra.'}</p>
    <label class="${enVivo ? 'btn-linea' : 'btn'} cam-foto">${CAMARA}<span>Tomar foto del código</span><input type="file" accept="image/*" capture="environment" hidden></label>
    <div class="pie"><button type="button" class="btn-linea" data-cerrar>Cerrar</button></div>`;
  document.body.append(d);
  const video = d.querySelector('video'), aviso = d.querySelector('[role=status]'), foto = d.querySelector('input');
  let flujo = null, reloj = 0, listo = false;
  const apagar = () => { clearTimeout(reloj); flujo?.getTracks().forEach(t => t.stop()); d.remove(); };
  const hallado = texto => { if (listo || !texto || !d.open) return false; listo = true; d.close(); alLeer(texto); return true; };
  d.addEventListener('close', apagar);
  d.querySelector('[data-cerrar]').onclick = () => d.close();
  const preparado = lector();
  preparado.catch(() => { aviso.textContent = 'No cargó el lector. Cierra y prueba otra vez, o escribe el código.'; });
  foto.addEventListener('change', async () => {
    const archivo = foto.files[0];
    foto.value = '';
    if (!archivo) return;
    aviso.textContent = 'Leyendo la foto…';
    try {
      const leer = await preparado, img = await createImageBitmap(archivo);
      const texto = await leer(img);
      img.close();
      if (!hallado(texto)) aviso.textContent = 'No encontré un código. Acércate un poco más y toma otra foto.';
    } catch (_) { aviso.textContent = 'No pude leer esa foto. Prueba otra vez o escribe el código.'; }
  });
  d.showModal();
  if (!enVivo) {
    if (matchMedia('(pointer: coarse)').matches) foto.click();     // en el teléfono, directo a la cámara
    return;
  }
  const mirar = async leer => {
    if (!d.open) return;
    try { if (video.readyState >= 2 && hallado(await leer(video))) return; } catch (_) { /* un cuadro que no se pudo leer */ }
    reloj = setTimeout(mirar, 300, leer);
  };
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(s => {
    if (!d.open) return s.getTracks().forEach(t => t.stop());
    flujo = s; video.srcObject = s; video.play(); preparado.then(mirar, () => {});
  }).catch(() => { video.remove(); aviso.textContent = 'No tengo permiso para la cámara en vivo. Toma una foto del código.'; });
}

/** Una foto de teléfono pesa varios megas: se guarda de 1280 de lado, que se ve bien y cabe. */
export async function reducir(archivo, lado = 1280) {
  const img = await createImageBitmap(archivo), k = Math.min(1, lado / Math.max(img.width, img.height));
  const lienzo = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  img.close();
  return lienzo.toDataURL('image/jpeg', .72);
}
