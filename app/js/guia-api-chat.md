# Conectar tu página al chat de Enlaza Studio (guía para programadores)

Con esta API tu página puede tener su propio chat (con tu diseño) y cada mensaje llega a la bandeja de
**Conversaciones** de Enlaza Studio. Ahí el bot del negocio contesta solo (con su menú o con IA) y el equipo
responde desde el panel.

¿No quieres programar nada? Usa la burbuja lista: es pegar una línea en tu página (Ajustes → Chat de tu página).

## Los datos de tu negocio

| | |
|---|---|
| Dirección (todas las llamadas) | `https://PROYECTO.supabase.co/functions/v1/chat-web` |
| Clave del chat | `CLAVE_DE_TU_CHAT` |

La clave no es secreta: va en el código de tu página, igual que la de la burbuja. Lo que protege la bandeja son los
límites de abajo y, si quieres, los dominios permitidos (Ajustes → Chat de tu página → Más opciones).

## Cómo se llama

Siempre `POST` con un JSON en el cuerpo. Funciona desde cualquier página (CORS abierto) y no necesita otra clave ni
inicio de sesión. Todas las respuestas son JSON.

### El visitante

Cada persona que escribe tiene un **id de visitante**: lo inventas tú (al azar, de 16 a 64 letras, números, `-` o `_`)
y lo guardas en su navegador, por ejemplo en `localStorage`. Con el mismo id ve su mismo chat aunque vuelva otro día;
nadie más lo ve. Si lo borras, empieza un chat nuevo.

```js
const visitante = localStorage.getItem('visitante') || crypto.randomUUID().replaceAll('-', '');
localStorage.setItem('visitante', visitante);
```

### 1. `config` — los datos del chat

```json
{ "accion": "config", "clave": "CLAVE_DE_TU_CHAT" }
```

Responde `{ "nombre": "Acarreos Demo", "bienvenida": "¡Hola! 👋 Escríbenos…", "color": "#167a50" }`.
La bienvenida es para mostrarla arriba del chat (no se guarda como mensaje).

### 2. `enviar` — lo que escribió el visitante

```json
{ "accion": "enviar", "clave": "CLAVE_DE_TU_CHAT", "visitante": "…", "texto": "Hola, ¿cuánto cuesta?", "id": "uuid-opcional" }
```

- `texto`: hasta 2000 letras.
- `id` (opcional): un UUID que generas tú para ese mensaje. Si reintentas el envío con el mismo `id`, no se guarda dos
  veces. Vuelve en la respuesta como `ref`, para que reemplaces el mensaje que ya mostraste.
- Si el visitante **tocó un botón** (ver «botones» abajo), en vez de `texto` manda `"boton": { "id": "op-0", "title": "Horario" }`
  con el `id` y el `title` tal como llegaron.

Responde `{ "ok": true, "mensajes": [ … ] }`: el mensaje del visitante y lo que el bot contestó en ese momento.

### 3. `leer` — lo nuevo del chat

```json
{ "accion": "leer", "clave": "CLAVE_DE_TU_CHAT", "visitante": "…", "desde": "2026-12-12T15:40:02.120Z" }
```

- `desde` (opcional): la `fecha` del último mensaje que ya tienes. Sin `desde`, llegan los últimos 60.
- Llegan los mensajes con fecha **igual o posterior** a `desde`: junta por `id` para no repetir.
- Pregunta cada 4 segundos mientras el chat esté abierto (y cada 30 si está cerrado, para avisar «tienes un mensaje»).
  Así llegan las respuestas que el equipo escribe desde el panel.

Responde `{ "mensajes": [ … ] }`.

### Cada mensaje

```json
{
  "id": "6f1c…",                     // único: úsalo para no repetir
  "ref": "uuid-opcional",            // solo en los del visitante: el id que mandaste al enviarlo
  "dir": "in",                       // "in" lo escribió el visitante, "out" lo mandó el negocio
  "quien": "tu",                     // "tu" (visitante), "bot" o "negocio" (una persona del equipo)
  "texto": "Hola, ¿cuánto cuesta?",
  "fecha": "2026-12-12T15:40:02.120Z",
  "botones": [ { "id": "op-0", "title": "Horario" } ]   // solo si el mensaje trae opciones
}
```

**Botones:** el menú del bot, una cotización («Aceptar», «Rechazar», «Tengo una duda») o un cobro («Formas de pago»,
«Ya pagué»…) llegan con `botones`. Muéstralos como botones debajo de ese mensaje (normalmente solo los del último) y,
al tocarlos, mándalos con `enviar` → `boton`. Así una cotización aceptada pasa sola a «Agendado» en el panel.

## Errores

Cuando algo falla, la respuesta trae `{ "error": "explicación" }` y uno de estos códigos HTTP:

| Código | Qué pasó | Qué hacer |
|---|---|---|
| 400 | Falta la clave, el id de visitante no es válido o el mensaje está vacío | Revisa lo que mandas |
| 403 | La página no está en los dominios permitidos del negocio | Agrega tu dominio en Ajustes, o llama desde esa página |
| 404 | El chat está apagado (`"codigo": "apagado"`) o la clave no existe | Esconde el chat |
| 429 | Demasiados mensajes: más de 8 por minuto de un visitante, o más de 40 chats nuevos por hora | Muestra el `error` y espera un momento |
| 500 | Falla nuestra | Reintenta con el mismo `id` |

Con dominios permitidos, la llamada tiene que salir del navegador desde esa página (se revisa la cabecera `Origin`):
no funciona desde un servidor.

## Ejemplo completo

```html
<div id="chat"></div>
<form id="escribir"><input name="texto" placeholder="Escribe tu mensaje…" autocomplete="off"><button>Enviar</button></form>
<script>
  const API = 'https://PROYECTO.supabase.co/functions/v1/chat-web';
  const clave = 'CLAVE_DE_TU_CHAT';
  const visitante = localStorage.getItem('visitante') || crypto.randomUUID().replaceAll('-', '');
  localStorage.setItem('visitante', visitante);
  const vistos = new Map();   // id → mensaje
  let ultima = '';

  const llamar = async (cuerpo) => {
    const r = await fetch(API, { method: 'POST', body: JSON.stringify({ clave, visitante, ...cuerpo }) });
    const datos = await r.json();
    if (!r.ok) throw new Error(datos.error);
    return datos;
  };

  function mostrar(mensajes) {
    for (const m of mensajes) { vistos.set(m.id, m); if (m.fecha > ultima) ultima = m.fecha; }
    const lista = [...vistos.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
    const chat = document.getElementById('chat');
    chat.innerHTML = '';
    lista.forEach((m, i) => {
      const p = document.createElement('p');
      p.textContent = (m.dir === 'in' ? 'Tú: ' : '') + m.texto;   // textContent: nunca innerHTML con el texto
      chat.append(p);
      if (i === lista.length - 1 && m.botones) for (const b of m.botones) {
        const boton = document.createElement('button');
        boton.textContent = b.title;
        boton.onclick = () => llamar({ accion: 'enviar', boton: b }).then(d => mostrar(d.mensajes));
        chat.append(boton);
      }
    });
  }

  document.getElementById('escribir').onsubmit = async (e) => {
    e.preventDefault();
    const texto = e.target.texto.value.trim(); if (!texto) return;
    e.target.texto.value = '';
    const d = await llamar({ accion: 'enviar', texto, id: crypto.randomUUID() });
    mostrar(d.mensajes);
  };

  llamar({ accion: 'leer' }).then(d => mostrar(d.mensajes));
  setInterval(() => llamar({ accion: 'leer', ...(ultima ? { desde: ultima } : {}) }).then(d => mostrar(d.mensajes)), 4000);
</script>
```

¿Dudas? Escríbenos a Enlaza Studio.
