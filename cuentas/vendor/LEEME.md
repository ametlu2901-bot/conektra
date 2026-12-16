# Librerías guardadas en Cuadre

Se sirven desde aquí (no desde otros sitios) para que Cuadre no dependa de que un CDN esté arriba ni de que alguien cambie
el archivo allá. La política de seguridad de `index.html` solo deja correr código de este mismo sitio.

| Archivo | Librería | Versión | De dónde se bajó (2026-12-16) | SHA-256 |
|---|---|---|---|---|
| `sheetjs/xlsx.mjs` | SheetJS (leer y crear Excel) | 0.20.3 | https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs | 1a0fb062ee9781b13f6687371b202aaefc53b6ce55b530c027e01f9c087b77db |
| `supabase/supabase.js` | supabase-js (UMD) | 2.45.4 | https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js | 8596965fe918e656600a1b568d3a168f5c0d3d22a600886bb6f44a6555db01e7 |

Para actualizar una: bajar la versión nueva, revisar el cambio, poner su huella aquí y cambiar el `?v=` donde se carga
(`js/archivo.js` para SheetJS, `js/datos.js` para supabase-js).
