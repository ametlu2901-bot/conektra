"""Iconos propios de las funciones (dueño, 2026-12-26): dibujados con relleno y contorno, amables a la vista.

Clases: r = relleno verde, p = papel (blanco), l = solo línea. Los colores están en css/sencilla.css.
"""

_D = {
    "bandeja": '<path class="p" d="M18 9h28a3 3 0 013 3v28H15V12a3 3 0 013-3z"/><path class="l" d="M23 19h18M23 27h12"/>'
               '<path class="r" d="M8 34h14c1 6 5 9 10 9s9-3 10-9h14v17a5 5 0 01-5 5H13a5 5 0 01-5-5z"/>',
    "bot": '<path class="l" d="M32 17v-6M6 31v9M58 31v9"/><circle class="r" cx="32" cy="9" r="4"/><rect class="r" x="11" y="17" width="42" height="38" rx="12"/>'
           '<rect class="p" x="18" y="25" width="28" height="18" rx="8"/><path class="l" d="M26 32v4M38 32v4"/>',
    "cotiza": '<path class="p" d="M12 8h26l10 10v36H12z"/><path class="l" d="M38 8v10h10M20 24h14M20 32h18M20 40h9"/>'
              '<circle class="r" cx="45" cy="45" r="13"/><path class="l" d="M39 45l4.500 4.500 8-9"/>',
    "cobro": '<rect class="r" x="5" y="14" width="46" height="30" rx="6"/><circle class="p" cx="28" cy="29" r="8"/><path class="l" d="M13 29h1M42 29h1"/>'
             '<circle class="p" cx="45" cy="44" r="13"/><path class="l" d="M45 36.5v15M49 40c-1.500-2-8-2-8 1.200s8 2 8 5.400-6.500 3.200-8 1.200"/>',
    "reporte": '<rect class="p" x="8" y="8" width="48" height="48" rx="8"/><rect class="r" x="16" y="33" width="8" height="15" rx="2"/>'
               '<rect class="r" x="28" y="24" width="8" height="24" rx="2"/><rect class="r" x="40" y="16" width="8" height="32" rx="2"/>',
    "factura": '<path class="p" d="M14 7h36v50l-6-4-6 4-6-4-6 4-6-4-6 4z"/><path class="r" d="M14 7h36v12H14z"/><path class="l" d="M22 29h20M22 37h20M22 45h11"/>',
    "auto": '<circle class="p" cx="32" cy="32" r="25"/><path class="r" d="M35 11L18 36h12l-2 17 18-26H33z"/>',
    "banco": '<path class="r" d="M32 7L7 21v6h50v-6z"/><path class="p" d="M12 27h8v22h-8zM28 27h8v22h-8zM44 27h8v22h-8z"/><rect class="r" x="7" y="49" width="50" height="8" rx="2"/>',
    "personas": '<circle class="p" cx="43" cy="22" r="9"/><path class="p" d="M32 53c0-10 5-17 11-17s15 6 15 17z"/>'
                '<circle class="r" cx="24" cy="20" r="11"/><path class="r" d="M5 55c0-12 8-20 19-20s19 8 19 20z"/>',
    "cierre": '<rect class="p" x="8" y="12" width="48" height="45" rx="7"/><path class="r" d="M8 19a7 7 0 017-7h34a7 7 0 017 7v8H8z"/>'
              '<path class="l" d="M21 7v11M43 7v11M22 41l7 7 13-13"/>',
    "caja": '<path class="r" d="M32 7l24 12-24 12L8 19z"/><path class="p" d="M8 19l24 12v27L8 46z"/><path class="p" d="M56 19L32 31v27l24-12z"/><path class="l" d="M20 13l24 12"/>',
    "telefono": '<rect class="p" x="17" y="5" width="30" height="54" rx="7"/><path class="l" d="M28 12h8"/><rect class="r" x="22" y="19" width="20" height="29" rx="3"/><path class="l" d="M29 53h6"/>',
    "web": '<circle class="p" cx="32" cy="32" r="25"/><path class="r" d="M32 7c13 12 13 38 0 50-13-12-13-38 0-50z"/><path class="l" d="M7 32h50"/>',
}


def icono(k):
    return f'<svg class="sn-ico" viewBox="0 0 64 64" aria-hidden="true">{_D[k]}</svg>'


def funciones(titulo, frase, cosas, columnas=3):
    """La sección de funciones: título grande a la izquierda y cada una con su dibujo, nombre y una línea."""
    li = "".join(f"<li>{icono(k)}<h3>{t}</h3><p>{d}</p></li>" for k, t, d in cosas)
    return (f'<section class="sn-funciones sn-funciones--{columnas}" aria-labelledby="funciones-titulo"><h2 id="funciones-titulo">{titulo}</h2>'
            f'<p class="sn-funciones__frase">{frase}</p><ul>{li}</ul></section>')
