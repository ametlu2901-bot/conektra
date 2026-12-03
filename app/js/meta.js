/* «Conectar mi WhatsApp»: el registro integrado de Meta (Embedded Signup) con coexistencia.

   Abre la ventana oficial de Meta. El dueño entra con su Facebook, elige su portafolio y su número y, si ya
   usa la app WhatsApp Business, escanea un código QR con su celular (sigue usando la app como siempre).

   La ventana se abre directamente (sin el SDK de JavaScript de Facebook) con una dirección de regreso fija:
   meta-callback.html. Con el SDK, Meta usa por dentro una dirección propia que el servidor no puede repetir al
   cambiar el code por el token («redirect_uri is identical…», subcódigo 36008).
   Al terminar llegan al portal:
     • el `code` de un solo uso (desde meta-callback.html), que el servidor cambia por el token;
     • si Meta lo avisa, `waba_id` y `phone_number_id` (mensaje «WA_EMBEDDED_SIGNUP» desde facebook.com).
       Si no lo avisa, el servidor los busca con el token.
   El token nunca pasa por el navegador.
*/
import { META } from './config.js?v=6';

export const metaListo = () => !!(META.appId && META.configId);

const deFacebook = origen => { try { return /(^|\.)facebook\.com$/.test(new URL(origen).hostname); } catch (_) { return false; } };

/** Dirección de regreso: la misma carpeta del portal + meta-callback.html (https://enlazastudio.com/app/meta-callback.html). */
export const direccionRegreso = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'meta-callback.html';

/**
 * Abre el registro integrado y espera a que termine.
 * Devuelve { code, redirect_uri, waba_id, phone_number_id, coexistencia } o lanza un Error con el motivo.
 */
export async function registroIntegrado() {
  const redirect_uri = direccionRegreso();
  const estado = (crypto.randomUUID?.() ?? String(Math.random()).slice(2));
  const extras = JSON.stringify({ setup: {}, featureType: 'whatsapp_business_app_onboarding', sessionInfoVersion: '3' });
  const url = `https://www.facebook.com/${META.version}/dialog/oauth?` + new URLSearchParams({
    client_id: META.appId, config_id: META.configId, response_type: 'code', override_default_response_type: 'true',
    redirect_uri, state: estado, display: 'popup', extras,
  });
  const ventana = window.open(url, 'enlaza-meta', 'width=720,height=820');
  if (!ventana) throw new Error('Chrome bloqueó la ventana de Meta. Permite las ventanas emergentes para enlazastudio.com e inténtalo otra vez.');

  return new Promise((ok, mal) => {
    let code = null, sesion = null, listo = false, revisar = 0, espera = 0;
    const terminar = (error, datos) => {
      if (listo) return;
      listo = true; clearInterval(revisar); clearTimeout(espera); removeEventListener('message', oir);
      error ? mal(new Error(error)) : ok(datos);
    };
    const entregar = () => terminar(null, { code, redirect_uri, ...(sesion ?? { waba_id: null, phone_number_id: null, coexistencia: true }) });

    function oir(ev) {
      // 1) el code, desde nuestra página de regreso
      if (ev.origin === location.origin && ev.data?.type === 'ENLAZA_META_CODE') {
        if (ev.data.state !== estado) return;
        if (!ev.data.code) return terminar(ev.data.error ? `Meta dice: ${ev.data.error}` : 'Cerraste la ventana de Meta antes de terminar. Puedes intentarlo otra vez cuando quieras.');
        code = ev.data.code;
        // el aviso con el número suele llegar antes; si no, se espera un momento y el servidor lo busca
        if (sesion) entregar(); else espera = setTimeout(entregar, 2500);
        return;
      }
      // 2) cuenta y número elegidos, desde la ventana de Meta
      if (!deFacebook(ev.origin)) return;
      let d; try { d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data; } catch (_) { return; }
      if (d?.type !== 'WA_EMBEDDED_SIGNUP') return;
      console.info('[Meta] registro integrado:', d.event, d.data);
      const ev2 = String(d.event || '');
      if (ev2.startsWith('FINISH') && d.data?.phone_number_id) {
        // FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING = número que ya está en la app (coexistencia); FINISH = número nuevo solo para la API.
        sesion = { waba_id: d.data.waba_id, phone_number_id: d.data.phone_number_id, coexistencia: ev2 === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' };
        if (code) entregar();
      } else if (ev2 === 'CANCEL') {
        terminar(d.data?.error_message ? `Meta dice: ${d.data.error_message}` : 'Cerraste la ventana de Meta antes de terminar. Puedes intentarlo otra vez cuando quieras.');
      } else if (ev2 === 'ERROR') {
        terminar(`Meta no pudo terminar: ${d.data?.error_message || 'error desconocido'}.`);
      }
    }
    addEventListener('message', oir);

    // Si la ventana se cierra sin devolver el code, se avisa.
    revisar = setInterval(() => {
      if (ventana.closed && !code) setTimeout(() => { if (!code) terminar('Cerraste la ventana de Meta antes de terminar. Puedes intentarlo otra vez cuando quieras.'); }, 1500);
    }, 700);
  });
}
