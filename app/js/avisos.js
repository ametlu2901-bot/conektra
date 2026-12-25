// Avisos de mensajes nuevos con el portal abierto: sonido, aviso del navegador y contador en la pestaña.
// (Con el portal cerrado no hay avisos: eso necesita notificaciones «push», que todavía no están.)
const CLAVE = 'enlaza-avisos';
let audio = null;
let visto = null;   // chat → fecha del último mensaje del cliente que ya se contó

export function avisosPuestos() {
  try { return localStorage.getItem(CLAVE) === '1'; } catch (_) { return false; }
}
export async function ponerAvisos(si) {
  try { localStorage.setItem(CLAVE, si ? '1' : '0'); } catch (_) { /* sin almacenamiento */ }
  if (!si) return 'apagados';
  sonar();
  if (!('Notification' in window)) return 'solo-sonido';
  const permiso = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  return permiso === 'granted' ? 'listos' : 'solo-sonido';
}

/** Dos notas cortas. El navegador solo deja sonar después de que la persona tocó algo en la página. */
export function sonar() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.();
    [[880, 0], [1175, .12]].forEach(([hz, t]) => {
      const o = audio.createOscillator(), g = audio.createGain(), ya = audio.currentTime + t;
      o.frequency.value = hz; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(.0001, ya); g.gain.exponentialRampToValueAtTime(.12, ya + .02); g.gain.exponentialRampToValueAtTime(.0001, ya + .18);
      o.start(ya); o.stop(ya + .2);
    });
  } catch (_) { /* sin audio */ }
}
// quien ya tenía los avisos puestos: el sonido queda listo con el primer toque
addEventListener('pointerdown', () => { if (avisosPuestos()) { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch (_) { /* sin audio */ } } }, { once: true });

/**
 * De todos los chats, los mensajes del cliente que todavía no se habían contado (la primera vez solo se anotan).
 * Devuelve [{ conv, mensaje }].
 */
export function nuevosDe(conversaciones) {
  const primera = visto === null;
  visto ??= new Map();
  const nuevos = [];
  for (const conv of conversaciones) {
    const m = conv.mensajes.findLast(x => x.dir === 'in');
    if (!m) continue;
    if (!primera && m.fecha > (visto.get(conv.id) ?? '')) nuevos.push({ conv, mensaje: m });
    if (m.fecha > (visto.get(conv.id) ?? '')) visto.set(conv.id, m.fecha);
  }
  return nuevos;
}
export const olvidarVistos = () => { visto = null; };

export function mostrar({ titulo, cuerpo, chat, alTocar }) {
  if (!avisosPuestos()) return;
  sonar();
  if (!('Notification' in window) || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
  try {
    const n = new Notification(titulo, { body: cuerpo, tag: chat, icon: 'img/favicon.svg' });
    n.onclick = () => { window.focus(); n.close(); alTocar(); };
  } catch (_) { /* en algunos celulares solo se puede desde un «service worker»: queda el sonido */ }
}
