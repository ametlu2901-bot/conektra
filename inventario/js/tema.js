// La apariencia: claro o uno de los tres oscuros. Corre antes de dibujar para que no parpadee.
(function () {
  const raiz = document.documentElement;
  // clave, nombre y color de la barra del teléfono
  const OPCIONES = [['claro', 'Claro', '#0D3A2D'], ['azul', 'Azul noche', '#0D1A2F'], ['carbon', 'Negro carbón', '#121515'], ['gris', 'Gris suave', '#202427']];
  const leer = (k, si) => { try { return localStorage.getItem(k) || si; } catch (_) { return si; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* sin almacenamiento */ } };
  const elegida = () => raiz.dataset.tema === 'oscuro' ? raiz.dataset.noche : 'claro';
  const poner = cual => {
    const [clave, , barra] = OPCIONES.find(o => o[0] === cual) ?? OPCIONES[0];
    raiz.dataset.tema = clave === 'claro' ? 'claro' : 'oscuro';
    if (clave !== 'claro') raiz.dataset.noche = clave;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', barra);
    for (const b of document.querySelectorAll('[data-apariencia]')) b.setAttribute('aria-checked', b.dataset.apariencia === elegida());
  };
  window.temasHTML = () => OPCIONES.map(([k, nombre]) => `<button type="button" role="radio" data-apariencia="${k}" aria-checked="${k === elegida()}"><i aria-hidden="true"></i>${nombre}</button>`).join('');

  raiz.dataset.noche = leer('inventario-noche', 'azul');
  poner(leer('inventario-tema', 'claro') === 'oscuro' ? raiz.dataset.noche : 'claro');

  addEventListener('DOMContentLoaded', () => {
    for (const caja of document.querySelectorAll('[data-temas]')) caja.innerHTML = window.temasHTML();
    const boton = document.getElementById('tema-barra'), lista = document.getElementById('temas-barra');
    const abrir = si => { if (!lista) return; lista.hidden = !si; boton.setAttribute('aria-expanded', si); };
    boton?.addEventListener('click', () => abrir(lista.hidden));
    // también sirve para «Mi cuenta» del teléfono, que se arma al abrirse
    document.addEventListener('click', ev => {
      const opcion = ev.target.closest('[data-apariencia]');
      if (opcion) {
        poner(opcion.dataset.apariencia);
        guardar('inventario-tema', raiz.dataset.tema);
        if (raiz.dataset.tema === 'oscuro') guardar('inventario-noche', raiz.dataset.noche);
      }
      if (!ev.target.closest('#tema-barra, #temas-barra')) abrir(false);
    });
    addEventListener('keydown', ev => { if (ev.key === 'Escape') abrir(false); });
  });
})();
