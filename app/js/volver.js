/* Quien entró con Google desde Inventario vuelve por aquí (Supabase solo devuelve a /app/): se le reenvía con su
   sesión. Va antes que app.js para que el portal no la tome primero. */
(function () {
  try {
    var v = JSON.parse(localStorage.getItem('enlaza-volver'));
    if (!v) return;
    localStorage.removeItem('enlaza-volver');
    if (v.a === '/inventario/' && Date.now() - v.t < 600000 && /[#&](access_token|error)=/.test(location.hash)) location.replace(v.a + location.hash);
  } catch (e) { /* sin almacenamiento: se queda en el portal */ }
})();
