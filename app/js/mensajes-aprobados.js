// «Mensajes aprobados»: los que escribe el negocio y WhatsApp revisa, para escribirle a quien lleva más de 24 h
// sin contestar. Desde un chat se envían; desde Automatizaciones solo se administran (sin conv).

const ESTADO = { aprobada: ['Aprobado', 'pagado'], pendiente: ['En revisión', 'por'] };

/** Hasta 3 aprobados para este cliente: primero los que van con lo que tiene pendiente (un cobro, una cotización). */
export function sugeridos(mensajes, { cotizacion = false, cobro = false } = {}) {
  const peso = m => {
    const t = `${m.titulo} ${m.cuerpo}`.toLowerCase();
    return (cobro && /pag|cobro|factur|saldo/.test(t) ? 2 : 0) + (cotizacion && /cotiz|precio|presupuesto/.test(t) ? 1 : 0);
  };
  return mensajes.filter(m => m.estado === 'aprobada').sort((a, b) => peso(b) - peso(a)).slice(0, 3);
}

export function abrirMensajes({ db, I, esc, aviso, conv = null, alEnviar }) {
  const d = document.createElement('dialog'); d.className = 'dialogo dialogo--mensajes';
  d.setAttribute('aria-labelledby', 'msj-titulo');
  const dueno = db.soyDueno();
  d.innerHTML = `<div class="dialogo__cuerpo"><header><h3 id="msj-titulo">Mensajes aprobados</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <p class="tenue msj__intro">Para escribirle a quien lleva más de 24 h sin contestar. WhatsApp revisa cada mensaje antes de dejar usarlo.</p>
    <div class="msj__ver"><ul class="msj__lista" aria-live="polite"><li class="tenue">Cargando tus mensajes…</li></ul>
      <p class="dialogo__error" role="alert"></p>
      <footer>${dueno ? '<button type="button" class="btn btn--tinta" data-nuevo>Escribir uno nuevo</button>' : ''}</footer></div>
    <form class="msj__nuevo" hidden novalidate>
      <label class="campo"><span>Nombre para reconocerlo</span><input name="titulo" maxlength="60" placeholder="Ya tenemos tu respuesta" autocomplete="off"></label>
      <label class="campo"><span>Mensaje</span><textarea name="texto" rows="4" maxlength="1024" placeholder="Hola {nombre}, te escribe {negocio}. Ya tenemos la respuesta a tu consulta: contéstanos y te la pasamos."></textarea></label>
      <div class="msj__poner"><button type="button" class="chip-f" data-poner="{nombre}">+ Nombre del cliente</button><button type="button" class="chip-f" data-poner="{negocio}">+ Tu negocio</button></div>
      <p class="msj__asi" hidden><small>Así le llega</small><span></span></p>
      <label class="msj__promo"><input type="checkbox" name="promocion"> Es una promoción u oferta</label>
      <p class="dialogo__error" role="alert"></p>
      <footer><button type="button" class="btn btn--suave" data-volver>Volver</button><button class="btn btn--tinta">Mandar a revisión</button></footer>
    </form></div>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  d.querySelector('[data-cerrar]').addEventListener('click', () => d.close());

  const lista = d.querySelector('.msj__lista'), ver = d.querySelector('.msj__ver'), form = d.querySelector('form');
  const errorLista = ver.querySelector('.dialogo__error'), errorForm = form.querySelector('.dialogo__error');
  let mensajes = [];

  const fila = m => {
    const [estado, cls] = ESTADO[m.estado] ?? ['No aprobado', 'vencido'];
    return `<li class="msj" data-msj="${esc(m.nombre)}"><div class="msj__txt"><b>${esc(m.titulo)}</b> <span class="pill pill--${cls}">${estado}</span>
      <p>${esc(db.rellenarMensaje(m.cuerpo, conv?.contacto_id))}</p></div>
      <div class="msj__acc">${conv && m.estado === 'aprobada' ? '<button type="button" class="btn btn--verde btn--mini" data-enviar>Enviar</button>' : ''}
        ${dueno ? `<button type="button" class="icono-btn" data-borrar aria-label="Borrar ${esc(m.titulo)}" title="Borrar">${I.cerrar}</button>` : ''}</div></li>`;
  };
  const pintar = () => {
    lista.innerHTML = mensajes.length ? mensajes.map(fila).join('')
      : `<li class="tenue">Todavía no has escrito ninguno.${dueno ? '' : ' El dueño del negocio puede crearlos.'}</li>`;
  };
  const cargar = async () => {
    const r = await db.mensajesPropios({ fresco: true });
    if (!d.isConnected) return;
    if (r.error) { lista.innerHTML = ''; errorLista.textContent = r.error; return; }
    mensajes = r.mensajes; pintar();
  };

  lista.addEventListener('click', async e => {
    const boton = e.target.closest('button'); if (!boton) return;
    const m = mensajes.find(x => x.nombre === boton.closest('[data-msj]').dataset.msj); if (!m) return;
    errorLista.textContent = '';
    if (boton.hasAttribute('data-borrar')) {
      // dos toques: el primero pregunta
      if (!boton.classList.contains('msj__seguro')) { boton.classList.add('msj__seguro'); boton.textContent = '¿Borrar?'; return; }
      boton.disabled = true;
      const r = await db.borrarMensajePropio(m.nombre);
      if (r.error) { boton.disabled = false; errorLista.textContent = r.error; return; }
      mensajes = mensajes.filter(x => x.nombre !== m.nombre); pintar();
      return;
    }
    boton.disabled = true; boton.textContent = 'Enviando…';
    const r = await db.enviarMensajePropio(conv.id, m);
    if (r.error) { boton.disabled = false; boton.textContent = 'Enviar'; errorLista.textContent = r.error; return; }
    d.close();
    aviso('Mensaje enviado. Cuando te responda, podrás escribirle libremente por 24 h.');
    alEnviar?.();
  });

  const mostrarForm = si => { form.hidden = !si; ver.hidden = si; errorForm.textContent = ''; if (si) form.titulo.focus(); };
  d.querySelector('[data-nuevo]')?.addEventListener('click', () => mostrarForm(true));
  form.querySelector('[data-volver]').addEventListener('click', () => mostrarForm(false));
  const asi = form.querySelector('.msj__asi');
  const vistaPrevia = () => {
    const t = form.texto.value.trim();
    asi.hidden = !t; asi.querySelector('span').textContent = db.rellenarMensaje(t, conv?.contacto_id);
  };
  form.texto.addEventListener('input', vistaPrevia);
  form.querySelectorAll('[data-poner]').forEach(b => b.addEventListener('click', () => {
    const t = form.texto;
    t.setRangeText(b.dataset.poner, t.selectionStart, t.selectionEnd, 'end');
    t.focus(); vistaPrevia();
  }));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const boton = form.querySelector('footer .btn--tinta');
    boton.disabled = true; errorForm.textContent = '';
    const r = await db.crearMensajePropio({ titulo: form.titulo.value, texto: form.texto.value, promocion: form.promocion.checked });
    boton.disabled = false;
    if (r.error) { errorForm.textContent = r.error; return; }
    mensajes = [...mensajes.filter(x => x.nombre !== r.mensaje.nombre), r.mensaje]; pintar();
    form.reset(); vistaPrevia(); mostrarForm(false);
    aviso(r.mensaje.estado === 'aprobada' ? 'Mensaje listo para usar.' : 'Enviado a revisión de WhatsApp. Suele tardar de minutos a unas horas.');
  });
  cargar();
}
