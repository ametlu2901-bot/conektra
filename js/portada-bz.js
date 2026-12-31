// La portada muestra un sistema a la vez y va turnándolos hasta que alguien escoge.
(() => {
  const caja = document.querySelector('.bz');
  let actual = 'canales', reloj = 0;
  const ver = cual => {
    actual = cual;
    for (const x of caja.querySelectorAll('[data-de]')) x.classList.toggle('ver', x.dataset.de === cual);
    for (const b of caja.querySelectorAll('[data-ver]')) b.setAttribute('aria-selected', b.dataset.ver === cual);
  };
  const girar = () => { reloj = setInterval(() => ver(actual === 'canales' ? 'inventario' : 'canales'), 6000); };
  caja.addEventListener('click', ev => { const b = ev.target.closest('[data-ver]'); if (b) { clearInterval(reloj); ver(b.dataset.ver); } });
  ver(actual);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) girar();
})();
