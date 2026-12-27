// Página pública de pago de un cobro (pagar.html#<id>). No hay sesión: habla solo con la función «pagar».
// Todo lo que viene del servidor se escribe con textContent.
import { SUPABASE } from './config.js?v=10';

const $ = s => document.querySelector(s);
const id = location.hash.slice(1);
const demo = id === 'demo' || !SUPABASE.url;
const dinero = n => `$${Number(n).toFixed(2)}`;

async function llamar(cuerpo) {
  try {
    const r = await fetch(`${SUPABASE.url}/functions/v1/pagar`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE.anonKey }, body: JSON.stringify(cuerpo) });
    return await r.json();
  } catch (_) {
    return { error: 'No se pudo conectar. Revisa tu internet e inténtalo otra vez.' };
  }
}

function aviso(texto, clase = '') {
  const a = $('#aviso');
  a.textContent = texto; a.className = `pago__aviso ${clase}`; a.hidden = !texto;
}

const AL_ABRIR = {
  pagado: ['Este cobro ya está pagado. ¡Gracias!', 'bien'],
  por_confirmar: ['Ya recibimos tu comprobante. El negocio lo está revisando.', ''],
  anulado: ['Este cobro ya no está vigente. Escríbele al negocio si tienes dudas.', 'mal'],
};

function cerrarFormas() { $('#yappy').hidden = true; $('#tarjeta').hidden = true; $('#o').hidden = true; }

let esperando = null;
async function esperar(orden, { ya = false } = {}) {
  esperando = orden;
  const limite = Date.now() + 6 * 60e3;
  while (Date.now() < limite && esperando === orden) {
    if (!ya) await new Promise(ok => setTimeout(ok, 4000));
    ya = false;
    const r = await llamar({ accion: 'estado', orden });
    if (r.estado === 'confirmado') { cerrarFormas(); return aviso('¡Pago recibido! Ya le avisamos al negocio.', 'bien'); }
    if (r.estado === 'fallido') return aviso('El pago no se completó. No se te cobró; puedes intentarlo otra vez.', 'mal');
  }
  if (esperando === orden) aviso('Todavía no llega la confirmación. Si ya pagaste, no lo repitas: se registra solo en unos minutos.');
}

function montar(script) {
  const s = document.createElement('script'); s.type = 'module'; s.src = script;
  s.onerror = () => aviso('No se pudo cargar el botón de Yappy. Vuelve a abrir el enlace.', 'mal');
  document.head.append(s);
  const boton = document.createElement('btn-yappy');
  boton.setAttribute('theme', 'blue'); boton.setAttribute('rounded', 'true');
  $('#boton').append(boton);
  boton.addEventListener('eventClick', async () => {
    const celular = $('#celular').value.replace(/\D/g, '').replace(/^507(?=\d{8}$)/, '');
    if (!/^6\d{7}$/.test(celular)) { aviso('Escribe tu número de Yappy: 8 dígitos y empieza con 6.', 'mal'); return $('#celular').focus(); }
    aviso('');
    boton.isButtonLoading = true;
    const r = await llamar({ accion: 'crear', cobro: id, celular });
    boton.isButtonLoading = false;
    if (r.error || !r.pago) return aviso(r.error || 'No se pudo empezar el pago con Yappy.', 'mal');
    boton.eventPayment(r.pago);
    aviso('Abre Yappy en tu celular y confirma el pago.');
    esperar(r.orden);
  });
  boton.addEventListener('eventError', () => aviso('Yappy no completó el pago. No se te cobró; puedes intentarlo otra vez.', 'mal'));
}

function mostrar(c) {
  $('#estado').hidden = true; $('#cobro').hidden = false;
  $('#negocio').textContent = c.negocio;
  $('#monto').textContent = dinero(c.monto);
  $('#concepto').textContent = `${c.concepto} · cobro ${c.factura}`;
  if (AL_ABRIR[c.estado]) return aviso(...AL_ABRIR[c.estado]);
  if (!demo && !c.boton && !c.tarjeta) return aviso('Este negocio no tiene el pago en línea activo. Escríbele para ver cómo pagarle.');
  const yappy = demo || !!c.boton, tarjeta = demo || !!c.tarjeta;
  $('#yappy').hidden = !yappy; $('#tarjeta').hidden = !tarjeta; $('#o').hidden = !(yappy && tarjeta);
  if (!demo) return c.boton ? montar(c.boton) : undefined;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'demo'; b.textContent = 'Pagar con Yappy';
  b.addEventListener('click', () => aviso('Demostración: aquí llegaría la solicitud a tu Yappy. No se cobra nada.'));
  $('#boton').append(b);
}

$('#yappy').addEventListener('submit', e => e.preventDefault());
$('#tarjeta').addEventListener('submit', async e => {
  e.preventDefault();
  const correo = $('#correo').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) { aviso('Escribe tu correo para mandarte el comprobante.', 'mal'); return $('#correo').focus(); }
  if (demo) return aviso('Demostración: aquí se abriría la página segura de TiloPay. No se cobra nada.');
  const boton = e.currentTarget.querySelector('button');
  boton.disabled = true; aviso('Abriendo la página segura…');
  const r = await llamar({ accion: 'tarjeta', cobro: id, correo });
  if (r.url) return location.assign(r.url);
  boton.disabled = false;
  aviso(r.error || 'No se pudo abrir la página de pago.', 'mal');
});
window.addEventListener('hashchange', () => location.reload());
if (demo) mostrar({ negocio: 'Acarreos Demo', monto: 270, concepto: 'Anticipo traslado de mobiliario', factura: '#0007', estado: 'pendiente' });
else {
  const r = id ? await llamar({ accion: 'ver', cobro: id }) : { error: 'Este enlace de pago no es válido.' };
  if (r.ok) mostrar(r); else $('#estado').textContent = r.error || 'No se pudo cargar el cobro.';
  // volvió de la página de TiloPay (?o=<orden>): se confirma
  const orden = new URLSearchParams(location.search).get('o');
  if (r.ok && orden && r.estado === 'pendiente') { aviso('Confirmando tu pago…'); esperar(orden, { ya: true }); }
}
