/* Enlaza Cuentas — ¿sirve este navegador? Se carga antes que la app (sin módulos, para que corra en cualquier navegador).
   La app usa módulos, DecompressionStream, structuredClone y otras cosas de navegadores de 2022 en adelante; si faltan,
   en vez de una pantalla en blanco se muestra un aviso claro. */
(function () {
  var falta = [];
  if (!('noModule' in document.createElement('script'))) falta.push('módulos');
  if (typeof DecompressionStream === 'undefined') falta.push('DecompressionStream');
  if (typeof structuredClone === 'undefined') falta.push('structuredClone');
  if (!Array.prototype.at) falta.push('Array.at');
  if (!(window.crypto && crypto.randomUUID)) falta.push('crypto.randomUUID');
  if (!falta.length) return;
  function avisar() {
    document.body.innerHTML = '<main style="max-width:36rem;margin:12vh auto;padding:0 1.25rem;font:16px/1.5 system-ui,sans-serif;color:#1d2433">'
      + '<h1 style="font-size:1.4rem">Este navegador es muy viejo para Enlaza Cuentas</h1>'
      + '<p>Para usarla, actualiza tu navegador o abre Enlaza Cuentas en una versión reciente de Chrome, Edge, Safari o Firefox (de 2022 en adelante).</p>'
      + '<p style="color:#5b6472;font-size:.9rem">Falta: ' + falta.join(', ') + '.</p></main>';
  }
  if (document.body) avisar(); else document.addEventListener('DOMContentLoaded', avisar);
})();
