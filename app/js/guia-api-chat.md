# Conectar tu página al chat de Enlaza Studio (guía para programadores)

Cada mensaje llega a la bandeja de **Conversaciones** de Enlaza Studio. Ahí el bot del negocio contesta solo (con su
menú o con IA) y el equipo responde desde el panel. Hay dos formas:

1. **La burbuja lista** (lo normal): una línea, y si quieres, opciones en JSON y una API de JavaScript.
2. **Tu propio chat** con la API HTTP (más abajo), si tu página tiene su propio diseño de chat.

## 1. La burbuja: una línea

Pégala justo antes de `</body>`, en todas las páginas (o en la plantilla que comparten):

```html
<script src="https://enlazastudio.com/w.js?c=CLAVE_DE_TU_CHAT" async></script>
```

También vale `data-clave="CLAVE_DE_TU_CHAT"` en lugar de `?c=`. Sirve igual en Google Tag Manager (etiqueta de
HTML personalizado, activación en todas las páginas). No usa cookies ni librerías y todo va dentro de un Shadow DOM:
no choca con tus estilos.

### Opciones (JSON)

Antes de la línea de la burbuja (todas son opcionales):

```html
<script>
  window.EnlazaConfig = {
    color: '#167a50',            // si no, el que eligió el negocio en el panel
    posicion: 'izquierda',       // 'derecha' (por defecto) o 'izquierda'
    saludo: '¡Hola! ¿En qué te ayudamos?',   // el mensaje de bienvenida (si no, el del panel)
    texto: '¿Dudas? Escríbenos', // un globito junto al botón, hasta que el visitante escriba
    idioma: 'en',                // textos de la burbuja en inglés ('es' por defecto)
    alListo: (Enlaza) => {},     // se llama cuando la burbuja está lista
  };
</script>
```

Las mismas opciones sirven como atributos del script: `data-color`, `data-posicion`, `data-saludo`, `data-texto`,
`data-idioma`.

### API de JavaScript

Cuando la burbuja está lista existe `window.Enlaza` (o úsala dentro de `alListo`):

| | |
|---|---|
| `Enlaza.abrir()` / `Enlaza.cerrar()` / `Enlaza.alternar()` | Abre o cierra el chat, por ejemplo desde un botón tuyo |
| `Enlaza.cliente({ nombre, telefono, correo })` | Datos del visitante (si ya inició sesión en tu página). El negocio los ve en su ficha. Viajan con su primer mensaje, o al momento si ya escribió. No reemplazan un nombre que el negocio ya le puso. |
| `Enlaza.on(evento, fn)` / `Enlaza.off(evento, fn)` | Eventos: `'mensaje'` (llegó una respuesta del negocio o del bot: `{ texto, quien, fecha, botones }`), `'enviado'` (el visitante mandó algo: `{ texto }`), `'abierto'`, `'cerrado'` |

```html
<button onclick="Enlaza.abrir()">Escríbenos</button>
<script>
  window.EnlazaConfig = {
    alListo: (Enlaza) => {
      Enlaza.cliente({ nombre: 'Ana Pérez', telefono: '+507 6000-0000' });
      Enlaza.on('mensaje', (m) => console.log('Respondieron:', m.texto));
    },
  };
</script>
<script src="https://enlazastudio.com/w.js?c=CLAVE_DE_TU_CHAT" async></script>
```

### Enlace directo

Sin tocar la página: `https://enlazastudio.com/c/?CLAVE_DE_TU_CHAT` abre el chat a pantalla completa (para la bio de
Instagram, Google, un QR).

## 2. Tu propio chat (API HTTP)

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

### 4. `cliente` — datos del visitante (opcional)

```json
{ "accion": "cliente", "clave": "CLAVE_DE_TU_CHAT", "visitante": "…", "cliente": { "nombre": "Ana Pérez", "telefono": "+507 6000-0000", "correo": "ana@correo.com" } }
```

Solo sirve si el visitante ya escribió (antes, manda `cliente` junto con su primer `enviar`). El nombre reemplaza al
«Visitante XXXX» del panel, pero no a uno que el negocio ya le puso; el teléfono se guarda si no tenía; el correo va a
la nota de su ficha. Responde `{ "ok": true }`.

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

## 3. Con credenciales (desde tu servidor)

En Ajustes → Chat de tu página → **Con credenciales**, toca **Generar token**. El token se muestra una sola vez; puedes
tener hasta 5 y borrar cualquiera. Guárdalo como una contraseña, en el servidor (variable de entorno), **nunca en el
código de la página**: los navegadores no pueden usarlo.

Las llamadas van a la misma dirección, con `Authorization: Bearer TU_TOKEN` y sin `clave`:

```js
const r = await fetch('https://PROYECTO.supabase.co/functions/v1/chat-web', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + process.env.ENLAZA_TOKEN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ accion: 'enviar', visitante: 'id-unico-de-cada-visitante', texto: 'Hola', cliente: { nombre: 'Ana' } }),
});
```

- `visitante`: de 16 a 64 letras, números, `-` o `_`. Uno distinto por cada persona, y siempre el mismo para ella.
- `accion: 'leer'` con `visitante` (y `desde`, una fecha) trae las respuestas nuevas.
- Con token no aplican los dominios permitidos. El límite por visitante es el mismo; el de chats nuevos por hora es mayor.
- Un token borrado o mal escrito responde `401` con `codigo: "llave"`.
