// La referencia de la API: de aquí salen la página y el código de cada lenguaje.
// pruebas/documentacion.test.js ejecuta estos mismos ejemplos, en este orden, contra un servidor de verdad.
export const BASE = 'https://rwbgrlpelywslphswcfd.supabase.co/functions/v1/inventario/v1';
export const LENGUAJES = [['curl', 'cURL'], ['php', 'PHP'], ['js', 'JavaScript'], ['python', 'Python'], ['cs', 'C#']];
export const PERMISO = { leer: 'Ver (toda llave)', vender: 'Registrar y anular ventas', mover: 'Anotar entradas y salidas', productos: 'Crear y actualizar productos' };

const REFERENCIA = ['referencia', 'texto', 'sí', 'El número de tu documento (factura, tiquete, orden). Si vuelves a mandar la misma, no se anota dos veces. Hasta 60 caracteres; si vuelve con otro contenido, se rechaza.'];
const BODEGA = ['bodega', 'texto', 'a veces', 'Nombre de la bodega. No hace falta si la llave ya está amarrada a una, o si la empresa tiene una sola.'];
const CUANDO = ['fecha, hora', 'texto', 'no', 'Para lo que pasó antes (la caja estaba sin internet): <code>2026-12-27</code> y <code>14:05</code>. Si no van, es ahora, hora de Panamá.'];

export const ENDPOINTS = [
  { id: 'probar', grupo: 'Para empezar', titulo: 'Probar la conexión', metodo: 'GET', ruta: '', permiso: 'leer', estado: 200,
    texto: 'Dice de qué empresa es la llave, qué puede hacer y con qué bodegas trabaja. Úsalo al instalar, para saber que todo quedó bien.',
    respuesta: { empresa: 'Ferretería Ejemplo', conexion: 'Caja principal', permisos: ['leer', 'vender', 'mover', 'productos'], bodegas: ['Casa Matriz', 'Chorrera'], fecha: '2026-12-27', hora: '14:05' } },

  { id: 'guardar-productos', grupo: 'Productos', titulo: 'Crear y actualizar productos', metodo: 'POST', ruta: '/productos', permiso: 'productos', estado: 200,
    texto: 'Manda tu catálogo desde tu sistema. El <code>codigo</code> decide: si ya existe, se actualiza <b>solo lo que mandes</b>; si no existe, se crea. Si una línea está mal, no se guarda ninguna. Cada cambio de precio o costo queda en el historial. Las llaves amarradas a una bodega no pueden usarlo.',
    campos: [['productos', 'lista', 'sí', 'De 1 a 100 productos.'], ['productos[].codigo', 'texto', 'sí', 'El mismo código que usa tu caja (o el de barras).'],
      ['productos[].nombre', 'texto', 'al crear', 'Nombre del producto.'], ['productos[].unidad', 'texto', 'no', '<code>unidad</code>, <code>caja</code>, <code>lb</code>… Solo lo que se pesa o mide acepta decimales.'],
      ['productos[].precio', 'número', 'no', 'Precio de venta.'], ['productos[].costo', 'número', 'no', 'Lo que te cuesta. Se puede mandar; la API nunca lo devuelve.'],
      ['productos[].minimo', 'número', 'no', 'Con cuánto avisar que se está acabando.']],
    cuerpo: { productos: [{ codigo: 'CL-25', nombre: 'Clavo de 2 pulgadas', unidad: 'caja', precio: 4.25, costo: 2.6, minimo: 10 }, { codigo: 'MA-01', nombre: 'Martillo de 16 oz', precio: 8.5 }] },
    respuesta: { ok: true, creados: 2, actualizados: 0, productos: [{ id: 'p1', codigo: 'CL-25', nombre: 'Clavo de 2 pulgadas', nuevo: true }, { id: 'p2', codigo: 'MA-01', nombre: 'Martillo de 16 oz', nuevo: true }] } },

  { id: 'entradas', grupo: 'Existencias', titulo: 'Anotar lo que llegó', metodo: 'POST', ruta: '/entradas', permiso: 'mover', estado: 201,
    texto: 'Suma existencia: una compra, una devolución de un cliente, lo que produjiste.',
    campos: [REFERENCIA, BODEGA, ['lineas', 'lista', 'sí', 'De 1 a 200.'], ['lineas[].codigo', 'texto', 'sí', 'Código del producto (o <code>id</code>).'],
      ['lineas[].cantidad', 'número', 'sí', 'Mayor que cero.'], ['lineas[].lote, vence', 'texto', 'no', 'Para lo que vence: <code>L-18</code> y <code>2027-03-01</code>.'], CUANDO],
    cuerpo: { referencia: 'OC-1045', bodega: 'Casa Matriz', lineas: [{ codigo: 'CL-25', cantidad: 40 }, { codigo: 'MA-01', cantidad: 12 }] },
    respuesta: { ok: true, referencia: 'OC-1045', bodega: 'Casa Matriz', lineas: [{ codigo: 'CL-25', nombre: 'Clavo de 2 pulgadas', cantidad: 40, queda: 40 }, { codigo: 'MA-01', nombre: 'Martillo de 16 oz', cantidad: 12, queda: 12 }] } },

  { id: 'ver-productos', grupo: 'Productos', titulo: 'Consultar productos y existencias', metodo: 'GET', ruta: '/productos', permiso: 'leer', estado: 200,
    texto: 'Cuánto hay de cada cosa y en qué bodega. <code>disponible</code> es la existencia menos lo apartado para clientes.',
    campos: [['codigo', 'texto', 'no', 'Uno solo, por su código.'], ['buscar', 'texto', 'no', 'Parte del nombre o del código.'], ['pagina', 'número', 'no', '100 productos por página.']],
    consulta: { codigo: 'CL-25' },
    respuesta: { pagina: 1, paginas: 1, total: 1, productos: [{ id: 'p1', codigo: 'CL-25', nombre: 'Clavo de 2 pulgadas', unidad: 'caja', precio: 4.25, minimo: 10, existencia: 40, disponible: 40,
      bodegas: [{ bodega: 'Casa Matriz', existencia: 40, apartado: 0, disponible: 40 }, { bodega: 'Chorrera', existencia: 0, apartado: 0, disponible: 0 }] }] } },

  { id: 'vender', grupo: 'Ventas', titulo: 'Registrar una venta', metodo: 'POST', ruta: '/ventas', permiso: 'vender', estado: 201,
    texto: 'Lo que tu caja cobró. Descuenta de la bodega y aparece en el tablero y las metas. <b>Mándala después de cobrar</b>: la venta ya pasó, así que si aquí había menos de lo vendido no se rechaza; se anota y te avisa en <code>avisos</code>.',
    campos: [REFERENCIA, BODEGA, ['lineas', 'lista', 'sí', 'De 1 a 200.'], ['lineas[].codigo', 'texto', 'sí', 'Código del producto (o <code>id</code>).'],
      ['lineas[].cantidad', 'número', 'sí', 'Mayor que cero.'], ['lineas[].precio', 'número', 'no', 'Precio por unidad, mayor que cero. Si no va, el que tiene en Enlaza.'],
      ['vendedor', 'texto', 'no', 'Quién vendió. Si no va, el nombre de la conexión.'],
      ['ignorarDesconocidos', 'sí/no', 'no', 'Con <code>true</code>, los códigos que no existan en Enlaza (bolsas, servicios) se saltan y salen en <code>ignoradas</code>.'], CUANDO],
    cuerpo: { referencia: 'F-000123', bodega: 'Casa Matriz', vendedor: 'Yariela', lineas: [{ codigo: 'CL-25', cantidad: 3, precio: 4.25 }, { codigo: 'MA-01', cantidad: 1 }] },
    respuesta: { ok: true, referencia: 'F-000123', total: 21.25, ventas: [
      { id: 's1', referencia: 'F-000123', fecha: '2026-12-27', hora: '14:05', bodega: 'Casa Matriz', codigo: 'CL-25', nombre: 'Clavo de 2 pulgadas', cantidad: 3, precio: 4.25, total: 12.75, vendedor: 'Yariela', anulada: false },
      { id: 's2', referencia: 'F-000123', fecha: '2026-12-27', hora: '14:05', bodega: 'Casa Matriz', codigo: 'MA-01', nombre: 'Martillo de 16 oz', cantidad: 1, precio: 8.5, total: 8.5, vendedor: 'Yariela', anulada: false }], avisos: [], ignoradas: [] },
    errores: [['409 referencia_repetida', 'Esa referencia ya se usó con otros productos o cantidades.'], ['422 datos', 'Un código no existe, una cantidad no sirve o un producto no tiene precio. No se anotó nada.']] },

  { id: 'ver-ventas', grupo: 'Ventas', titulo: 'Consultar ventas', metodo: 'GET', ruta: '/ventas', permiso: 'leer', estado: 200,
    texto: 'Las ventas anotadas, de la más nueva a la más vieja. Sirve para cuadrar tu caja contra Enlaza o para llevarlas a tu contabilidad.',
    campos: [['desde, hasta', 'fecha', 'no', '<code>2026-12-01</code>.'], ['referencia', 'texto', 'no', 'Las líneas de un documento.'], ['pagina', 'número', 'no', '100 líneas por página.']],
    consulta: { desde: '2026-12-01' },
    respuesta: { pagina: 1, paginas: 1, total: 2, ventas: [{ id: 's2', referencia: 'F-000123', fecha: '2026-12-27', hora: '14:05', bodega: 'Casa Matriz', codigo: 'MA-01', nombre: 'Martillo de 16 oz', cantidad: 1, precio: 8.5, total: 8.5, vendedor: 'Yariela', anulada: false }] } },

  { id: 'anular', grupo: 'Ventas', titulo: 'Anular una venta', metodo: 'POST', ruta: '/ventas/anular', permiso: 'vender', estado: 200,
    texto: 'Cuando en la caja anulas un tiquete. La mercancía vuelve a la bodega y la venta queda marcada, no se borra. Anularla dos veces no devuelve dos veces. Solo anula las que mandó la misma llave.',
    campos: [['referencia', 'texto', 'sí', 'La que usaste al vender.'], ['motivo', 'texto', 'no', 'Queda en el historial.']],
    cuerpo: { referencia: 'F-000123', motivo: 'Cliente devolvió la compra' },
    respuesta: { ok: true, referencia: 'F-000123', total: 21.25, ventas: [{ id: 's1', referencia: 'F-000123', fecha: '2026-12-27', hora: '14:05', bodega: 'Casa Matriz', codigo: 'CL-25', nombre: 'Clavo de 2 pulgadas', cantidad: 3, precio: 4.25, total: 12.75, vendedor: 'Yariela', anulada: true }] },
    errores: [['404 no_existe', 'Esa llave no ha mandado ninguna venta con esa referencia.']] },

  { id: 'salidas', grupo: 'Existencias', titulo: 'Anotar lo que salió sin venderse', metodo: 'POST', ruta: '/salidas', permiso: 'mover', estado: 201,
    texto: 'Lo que se dañó, se usó en la tienda o se regaló. No es una venta. Si no hay suficiente, no se anota nada.',
    campos: [REFERENCIA, BODEGA, ['lineas', 'lista', 'sí', 'De 1 a 200, con <code>codigo</code>, <code>cantidad</code> y <code>nota</code> si quieres.'], CUANDO],
    cuerpo: { referencia: 'AJ-007', bodega: 'Casa Matriz', lineas: [{ codigo: 'MA-01', cantidad: 1, nota: 'Llegó con el mango partido' }] },
    respuesta: { ok: true, referencia: 'AJ-007', bodega: 'Casa Matriz', lineas: [{ codigo: 'MA-01', nombre: 'Martillo de 16 oz', cantidad: 1, queda: 11 }] } },
];
// En la página van agrupados; en las pruebas, en el orden de arriba (no se puede vender lo que no ha llegado).
export const GRUPOS = [['Para empezar', ['probar']], ['Ventas', ['vender', 'anular', 'ver-ventas']], ['Productos', ['ver-productos', 'guardar-productos']], ['Existencias', ['entradas', 'salidas']]];

export const direccion = (ep, base = BASE) => base + ep.ruta + (ep.consulta ? '?' + new URLSearchParams(ep.consulta) : '');

const json = v => JSON.stringify(v, null, 2);
/** El JSON en una línea por elemento de lista: se lee como se escribe a mano. */
export function compacto(v, sangria = '') {
  const corto = JSON.stringify(v).replace(/([{,])"/g, '$1 "').replace(/":/g, '": ').replace(/}/g, ' }').replace(/,\{/g, ', {');
  if (v === null || typeof v !== 'object' || corto.length + sangria.length <= 76) return corto;
  const dentro = sangria + '  ', filas = Array.isArray(v) ? v.map(x => compacto(x, dentro)) : Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${compacto(x, dentro)}`);
  const [a, b] = Array.isArray(v) ? '[]' : '{}';
  return `${a}\n${filas.map(f => dentro + f).join(',\n')}\n${sangria}${b}`;
}
const comilla = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
function php(v, sangria = '') {
  if (typeof v === 'string') return comilla(v);
  if (v === null || typeof v !== 'object') return String(v);
  const dentro = sangria + '    ';
  const filas = Array.isArray(v) ? v.map(x => php(x, dentro)) : Object.entries(v).map(([k, x]) => `${comilla(k)} => ${php(x, dentro)}`);
  const corto = `[${filas.join(', ')}]`;
  return corto.length + sangria.length <= 72 && !corto.includes('\n') ? corto : `[\n${filas.map(f => dentro + f).join(',\n')},\n${sangria}]`;
}
const literal = v => compacto(v).replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None');

const GENERAR = {
  curl: (ep, url) => [`curl "${url}"`, '-H "Authorization: Bearer $ENLAZA_LLAVE"',
    ...(ep.cuerpo ? ['-H "Content-Type: application/json"', `-d '${compacto(ep.cuerpo).replace(/'/g, "'\\''")}'`] : [])].join(' \\\n  '),

  php: (ep, url) => `<?php
$llave = getenv('ENLAZA_LLAVE');

$ch = curl_init('${url}');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        'Authorization: Bearer ' . $llave,${ep.cuerpo ? "\n        'Content-Type: application/json'," : ''}
    ],${ep.cuerpo ? `\n    CURLOPT_POSTFIELDS => json_encode(${php(ep.cuerpo, '    ')}),` : ''}
]);

$respuesta = curl_exec($ch);
$estado = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
echo $estado, ' ', $respuesta, PHP_EOL;`,

  js: (ep, url) => `// Node 18 o más nuevo. Guárdalo como ejemplo.mjs
const llave = process.env.ENLAZA_LLAVE;

const r = await fetch('${url}', {${ep.cuerpo ? "\n  method: 'POST'," : ''}
  headers: {
    Authorization: \`Bearer \${llave}\`,${ep.cuerpo ? "\n    'Content-Type': 'application/json'," : ''}
  },${ep.cuerpo ? `\n  body: JSON.stringify(${compacto(ep.cuerpo, '  ').replace(/"(\w+)":/g, '$1:')}),` : ''}
});

console.log(r.status, await r.json());`,

  python: (ep, url) => `# pip install requests
import os
import requests

llave = os.environ["ENLAZA_LLAVE"]

r = requests.${ep.cuerpo ? 'post' : 'get'}(
    "${url}",
    headers={"Authorization": f"Bearer {llave}"},${ep.cuerpo ? `\n    json=${literal(ep.cuerpo).replace(/\n/g, '\n    ')},` : ''}
    timeout=20,
)

print(r.status_code, r.json())`,

  cs: (ep, url) => `using System;
using System.Net.Http;${ep.cuerpo ? '\nusing System.Text;' : ''}

class Ejemplo
{
    static void Main()
    {
        var llave = Environment.GetEnvironmentVariable("ENLAZA_LLAVE");
        using (var http = new HttpClient())
        {
            http.DefaultRequestHeaders.Add("Authorization", "Bearer " + llave);
${ep.cuerpo ? `
            var json = @"${compacto(ep.cuerpo, '            ').replace(/"/g, '""')}";
            var cuerpo = new StringContent(json, Encoding.UTF8, "application/json");
` : ''}
            var r = http.${ep.cuerpo ? 'PostAsync' : 'GetAsync'}("${url}"${ep.cuerpo ? ', cuerpo' : ''}).Result;
            Console.WriteLine((int)r.StatusCode + " " + r.Content.ReadAsStringAsync().Result);
        }
    }
}`,
};

export const codigo = (lenguaje, ep, base = BASE) => GENERAR[lenguaje](ep, direccion(ep, base));
export const respuestaDe = ep => json(ep.respuesta);
