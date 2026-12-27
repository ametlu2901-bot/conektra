// Enlaza Cuentas — en Panamá el decimal es el punto, pero mucha gente teclea coma: «12,50» se guardaba como 1,250.
// La coma se escribe como punto; si era de miles («1,250» o «1,250.50»), al seguir escribiendo o al salir se quita.

export function comaDecimal(doc = document) {
  const sinPunto = c => { if (c.value.includes('.')) c.value = c.value.replace('.', ''); };
  const punto = () => doc.execCommand('insertText', false, '.');
  doc.addEventListener('beforeinput', e => {
    const c = e.target;
    if (c.type !== 'number' || (e.data !== ',' && !(e.data === '.' && c.dataset.coma))) return;
    e.preventDefault();
    if (c.dataset.coma) { delete c.dataset.coma; sinPunto(c); }   // la coma de antes era de miles
    const eraComa = e.data === ',';
    punto();
    if (eraComa) c.dataset.coma = '1';
  }, true);
  doc.addEventListener('paste', e => {
    const c = e.target, t = e.clipboardData?.getData('text')?.trim() ?? '';
    if (c.type !== 'number' || !/^-?\d+,\d{1,2}$/.test(t)) return;
    e.preventDefault(); c.value = t.replace(',', '.'); c.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  doc.addEventListener('change', e => {
    const c = e.target;
    if (c.type !== 'number' || !c.dataset.coma) return;
    delete c.dataset.coma;
    if (/^-?\d+\.\d{3}$/.test(c.value)) { sinPunto(c); c.dispatchEvent(new Event('input', { bubbles: true })); }   // «1,250»
  }, true);
}

/** Un monto escrito a mano o copiado de Excel: «1,234.50», «1.234,50», «12,5» o «$ 1,200». null si no se entiende. */
export function aNumero(texto) {
  let t = String(texto ?? '').replace(/[^\d.,-]/g, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');   // coma de miles
  else if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(t) || /^-?\d+,\d+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');   // coma decimal
  const n = Number(t);
  return t && Number.isFinite(n) ? n : null;
}
