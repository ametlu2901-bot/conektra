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
