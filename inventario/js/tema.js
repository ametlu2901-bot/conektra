// Claro u oscuro, como en Enlaza Cuentas. Corre antes de dibujar para que no parpadee.
(function () {
  const raiz = document.documentElement;
  const poner = tema => {
    raiz.dataset.tema = tema;
    const b = document.getElementById('tema');
    if (b) b.textContent = tema === 'oscuro' ? '☀ Claro' : '☾ Oscuro';
  };
  let guardado = 'claro';
  try { guardado = localStorage.getItem('inventario-tema') || 'claro'; } catch (_) { /* sin almacenamiento */ }
  poner(guardado);
  addEventListener('DOMContentLoaded', () => {
    poner(raiz.dataset.tema);
    const cambiar = () => {
      const tema = raiz.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
      poner(tema);
      try { localStorage.setItem('inventario-tema', tema); } catch (_) { /* sin almacenamiento */ }
    };
    document.getElementById('tema').addEventListener('click', cambiar);
    document.getElementById('tema-barra')?.addEventListener('click', cambiar);
  });
})();
