// Para que lo mismo no salga dos veces al cliente.
// La pantalla se redibuja sola mientras un envío va en camino (entra algo en vivo), y el botón vuelve a
// verse como si nada: por eso el candado vive aquí y no en el botón.

/** Devuelve una función (clave, hacer): mientras `clave` va en camino, pedirla otra vez no la repite; las dos
 *  llamadas reciben el mismo resultado. `.en(clave)` dice si todavía va. */
export function unaALaVez() {
  const enVuelo = new Map();
  const correr = (clave, hacer) => {
    if (enVuelo.has(clave)) return enVuelo.get(clave);
    const promesa = (async () => hacer())().finally(() => enVuelo.delete(clave));
    enVuelo.set(clave, promesa);
    return promesa;
  };
  correr.en = clave => enVuelo.has(clave);
  return correr;
}

/** ¿El mensaje que se acaba de mandar ya está en el chat? (la recarga en vivo lo puede traer de la base antes
 *  de que responda el servidor). `antes`: las fechas de lo que ya había salido cuando se pidió el envío. */
export const yaLlego = (mensajes, antes, texto) =>
  mensajes.some(m => m.dir === 'out' && !m.local && m.texto === texto && !antes.has(m.fecha));
