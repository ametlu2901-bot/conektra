/* «Conectar mi WhatsApp»: el registro integrado de Meta (Embedded Signup v5) con coexistencia.

   Abre la ventana oficial de Meta con el SDK de JavaScript (Meta exige el SDK: sin él solo sale «Continuar como…»
   y no aparece el asistente de WhatsApp). El dueño entra con su Facebook, elige su portafolio y su número y, si ya
   usa la app WhatsApp Business, escanea un código QR con su celular (sigue usando la app como siempre; en v5 la
   coexistencia viene activada por defecto).
   Al terminar, Meta entrega al navegador:
     • un `code` de un solo uso (en la respuesta de FB.login), que el servidor cambia por el token;
     • en el mensaje «WA_EMBEDDED_SIGNUP» (v5): `phone_number_id`, `messaging_account_ids` (reemplaza a waba_id),
       `business_id` e `is_on_biz_app`. Si ese mensaje no llega, el servidor busca la cuenta y el número con el token.
   Aquí solo se juntan esos datos; el token nunca pasa por el navegador.
   La configuración (configId) debe ser de tipo «Embedded Signup» creada para v4/v5 (las de v2/v3 quedaron obsoletas
   el 15/10/2026).
*/
import { META } from './config.js?v=10';

export const metaListo = () => !!(META.appId && META.configId);
/** La configuración de la ventana de Meta para cada canal: Messenger pide solo la página; Instagram, también su cuenta. */
const configDe = canal => (canal === 'messenger' ? META.configIdMessenger || META.configIdMensajes : META.configIdMensajes);
/** ¿Se puede conectar Messenger / Instagram? (hace falta su configuración de Facebook Login for Business) */
export const mensajesListo = (canal = 'instagram') => !!(META.appId && configDe(canal));

let sdk = null;
function cargarSdk() {
  if (sdk) return sdk;
  sdk = new Promise((ok, mal) => {
    window.fbAsyncInit = () => {
      window.FB.init({ appId: META.appId, autoLogAppEvents: true, xfbml: false, version: META.version });
      ok(window.FB);
    };
    const s = document.createElement('script');
    s.src = 'https://connect.facebook.net/es_LA/sdk.js'; s.async = true; s.defer = true; s.crossOrigin = 'anonymous';
    const fallo = () => { sdk = null; s.remove(); mal(new Error('No se pudo abrir la ventana de Meta. Revisa tu conexión o desactiva el bloqueador de anuncios para esta página.')); };
    s.onerror = fallo;
    // si el SDK nunca termina de arrancar, no se espera para siempre
    const reloj = setTimeout(() => { if (!window.FB) fallo(); }, 30e3);
    const listo = window.fbAsyncInit;
    window.fbAsyncInit = () => { clearTimeout(reloj); listo(); };
    document.head.append(s);
  });
  return sdk;
}
// Se carga apenas se abre Ajustes, para que el clic abra la ventana sin esperar (si no, Chrome la bloquea).
export const prepararMeta = () => { if (metaListo() || mensajesListo('messenger') || mensajesListo('instagram')) cargarSdk().catch(() => {}); };

/**
 * «Conectar con Facebook» de Messenger e Instagram: la ventana oficial de Meta con la configuración de mensajes.
 * El dueño entra con su Facebook y marca su página (y su Instagram). Devuelve { access_token } (token de usuario de
 * corta duración; el servidor comprueba con Meta que es de esta app y lo alarga) o lanza un Error con el motivo.
 * (Con response_type 'code' Meta pide un redirect_uri que el SDK no expone y el servidor no puede cambiarlo.)
 */
export async function loginMensajes(canal) {
  const FB = await cargarSdk();
  return new Promise((ok, mal) => {
    let listo = false;
    const limite = setTimeout(() => terminar('La ventana de Meta tardó demasiado o se cerró. Puedes intentarlo otra vez cuando quieras.'), TIEMPO_LIMITE);
    const terminar = (error, datos) => { if (listo) return; listo = true; clearTimeout(limite); error ? mal(new Error(error)) : ok(datos); };
    // El callback de FB.login no puede ser async (el SDK lo rechaza).
    FB.login(r => {
      if (!r?.authResponse?.accessToken) return terminar('Cerraste la ventana de Meta antes de terminar. Puedes intentarlo otra vez cuando quieras.');
      terminar(null, { access_token: r.authResponse.accessToken });
    }, { config_id: configDe(canal) });
  });
}

const deFacebook = origen => { try { return /(^|\.)facebook\.com$/.test(new URL(origen).hostname); } catch (_) { return false; } };

/**
 * Abre el registro integrado y espera a que termine.
 * modo 'app' (por defecto): el número sigue en la app WhatsApp Business del celular; 'api': solo Cloud API (el número sale de la app).
 * Devuelve { code, waba_id, phone_number_id, coexistencia } o lanza un Error con el motivo para mostrarlo.
 */
// Si la ventana de Meta se queda abierta (o se cerró sin avisar), a los 3 minutos se deja de esperar.
const TIEMPO_LIMITE = 3 * 60e3;
export async function registroIntegrado(modo = 'app') {   // 'app' = coexistencia (sigue en la app del celular) · 'api' = solo Cloud API
  const FB = await cargarSdk();
  return new Promise((ok, mal) => {
    let code = null, sesion = null, listo = false, espera = 0;
    const limite = setTimeout(() => terminar('La ventana de Meta tardó demasiado o se cerró. Puedes intentarlo otra vez cuando quieras.'), TIEMPO_LIMITE);
    const terminar = (error, datos) => {
      if (listo) return;
      listo = true; clearTimeout(espera); clearTimeout(limite); removeEventListener('message', oir);
      error ? mal(new Error(error)) : ok(datos);
    };
    const entregar = () => terminar(null, { code, ...(sesion ?? { waba_id: null, phone_number_id: null, coexistencia: modo !== 'api' }) });

    function oir(ev) {
      if (!deFacebook(ev.origin)) return;
      let d; try { d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data; } catch (_) { return; }
      if (d?.type !== 'WA_EMBEDDED_SIGNUP') return;
      console.info('[Meta] registro integrado:', d.event, d.data);
      const ev2 = String(d.event || '');
      if (ev2.startsWith('FINISH')) {
        const x = d.data ?? {};
        // v5: messaging_account_ids reemplaza a waba_id; FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING = número que sigue en la app.
        sesion = {
          waba_id: x.messaging_account_ids?.[0] ?? x.waba_id ?? x.waba_ids?.[0] ?? null,
          phone_number_id: x.phone_number_id ?? null,
          coexistencia: ev2 === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' || x.is_on_biz_app === true,
        };
        if (code) entregar();
      } else if (ev2 === 'CANCEL') {
        terminar(d.data?.error_message ? `Meta dice: ${d.data.error_message}` : `Cerraste la ventana de Meta antes de terminar${d.data?.current_step ? ` (paso: ${d.data.current_step})` : ''}. Puedes intentarlo otra vez cuando quieras.`);
      } else if (ev2 === 'ERROR') {
        terminar(`Meta no pudo terminar: ${d.data?.error_message || 'error desconocido'}${d.data?.error_code ? ` (código ${d.data.error_code})` : ''}.`);
      }
    }
    addEventListener('message', oir);

    // El callback de FB.login no puede ser async (el SDK lo rechaza).
    FB.login(r => {
      if (!r?.authResponse?.code) return terminar('Cerraste la ventana de Meta antes de terminar. Puedes intentarlo otra vez cuando quieras.');
      code = r.authResponse.code;
      // El aviso con la cuenta y el número a veces llega un instante después; si no llega, el servidor los busca.
      if (sesion) entregar(); else espera = setTimeout(entregar, 4000);
    }, {
      config_id: META.configId,
      response_type: 'code',
      override_default_response_type: true,
      // v5: la coexistencia (app WhatsApp Business) viene activada por defecto; para «solo API» se apaga con features.
      extras: modo === 'api'
        ? { version: 'v5', features: [{ name: 'whatsapp_business_app_onboarding', enabled: false }] }
        : { version: 'v5' },
    });
  });
}
