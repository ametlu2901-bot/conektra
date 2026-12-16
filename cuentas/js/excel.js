/* Excel con la plantilla de Enlaza Cuentas.
   La versión libre de SheetJS no escribe estilos, así que el .xlsx se arma aquí:
   · una portada con lo que trae el archivo (registros y totales de cada hoja) y desgloses por forma de pago,
     categoría o sucursal, con fórmulas que siguen funcionando si se cambian los datos;
   · cada hoja con la franja azul de Enlaza, títulos de columna en azul, filas alternas, dinero en $, fechas reales,
     filtros, totales que respetan los filtros y pestañas de colores;
   · lista para imprimir: horizontal, a lo ancho de la hoja, títulos repetidos en cada página, encabezado y pie. */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const xml = s => String(s).replace(/[&<>"]/g, c => ESC[c]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const letra = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const DINERO = /monto|total|itbms|debe|haber|saldo|entr[oó]|sali[oó]|queda|precio|valor|importe|pagad|cobrad|deuda|neto|utilidad|salario|sueldo|seguro|descuento/i;
const AGRUPA = ['Forma de pago', 'Categoría', 'Sucursal', 'Grupo'];
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const serial = s => { const [y, m, d] = s.split('-').map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000; };
const r2 = v => Math.round(v * 100) / 100;
const FILA_TITULOS = 5;   // filas 1-3: la franja con la marca, 4: línea verde, 5: los títulos de columna
const COLORES = ['FF0D2547', 'FF16A35C', 'FF2F7BE8', 'FF8B5CF6', 'FFE0892B', 'FF0E9AA7', 'FFD9467A', 'FF64748B'];

// índices de cellXfs (ver ESTILOS)
const S = { cab: 4, totTxt: 13, totDin: 14, totVacio: 15, bMarca: 16, bTitulo: 17, bSub: 18, linea: 19, seccion: 20, pct: 21, pctZ: 22, kpiTxt: 23, kpiDin: 24, kpiNum: 25, nota: 26, totPct: 27, totNum: 28 };
const estilo = (tipo, par) => ({ txt: 5, din: 6, fec: 7, num: 8, pct: 21 }[tipo] + (tipo === 'pct' ? (par ? 0 : 1) : (par ? 0 : 4)));

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00;[Red]\\-&quot;$&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="0.0%"/></numFmts>
<fonts count="11">
<font><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="9"/><color rgb="FF12805A"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="18"/><color rgb="FF0D2547"/><name val="Calibri"/><family val="2"/></font>
<font><sz val="10"/><color rgb="FF6B7280"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF0D2547"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="9"/><color rgb="FF5EE6A8"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="18"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><sz val="10"/><color rgb="FFBCD3F7"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="13"/><color rgb="FF0D2547"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="14"/><color rgb="FF0D2547"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="7">
<fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0D2547"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF3F6FB"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE3EBF8"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF22C97A"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFEEF7F1"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="4">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top/><bottom style="thin"><color rgb="FFE5E7EB"/></bottom><diagonal/></border>
<border><left/><right/><top style="medium"><color rgb="FF0D2547"/></top><bottom/><diagonal/></border>
<border><left/><right/><top/><bottom style="medium"><color rgb="FF22C97A"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="29">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="4" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="165" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="5" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="4" borderId="2" xfId="0" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="6" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="bottom" indent="1"/></xf>
<xf numFmtId="0" fontId="7" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf>
<xf numFmtId="0" fontId="8" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" indent="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="5" borderId="0" xfId="0" applyFill="1"/>
<xf numFmtId="0" fontId="9" fillId="0" borderId="3" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="bottom"/></xf>
<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="166" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="10" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="10" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="166" fontId="5" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const celdaTxt = (ref, s, v) => `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
const celdaNum = (ref, s, v) => `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
const celdaF = (ref, s, f, v) => `<c r="${ref}" s="${s}"><f>${xml(f)}</f><v>${v}</v></c>`;
const vacia = (ref, s) => `<c r="${ref}" s="${s}"/>`;
const fila = (r, alto, celdas) => `<row r="${r}" ht="${alto}" customHeight="1">${celdas}</row>`;
const citar = n => `'${n.replace(/'/g, "''")}'`;

/** La franja azul de arriba (filas 1-4), unida a lo ancho de `ancho` columnas. */
function franja(ancho, marca, titulo, sub) {
  const u = letra(Math.max(ancho, 4) - 1), relleno = (r, s) => Array.from({ length: Math.max(ancho, 4) - 1 }, (_, i) => vacia(letra(i + 1) + r, s)).join('');
  return {
    filas: [
      fila(1, 20, celdaTxt('A1', S.bMarca, marca) + relleno(1, S.bMarca)),
      fila(2, 32, celdaTxt('A2', S.bTitulo, titulo) + relleno(2, S.bTitulo)),
      fila(3, 22, celdaTxt('A3', S.bSub, sub) + relleno(3, S.bSub)),
      fila(4, 5, Array.from({ length: Math.max(ancho, 4) }, (_, i) => vacia(letra(i) + 4, S.linea)).join('')),
    ],
    unir: [`A1:${u}1`, `A2:${u}2`, `A3:${u}3`],
  };
}

/** Lo que se sabe de una hoja antes de escribirla: columnas, tipos, filas y dónde quedan los totales. */
function analizar(h) {
  const filas = h.filas.length ? h.filas : [{ '': 'Sin movimientos en este período' }];
  const cols = [...new Set(filas.flatMap(f => Object.keys(f)))];
  const tipo = cols.map(c => {
    const vals = filas.map(f => f[c]).filter(v => v !== null && v !== undefined && v !== '');
    if (vals.length && vals.every(v => typeof v === 'number')) return DINERO.test(c) || vals.some(v => !Number.isInteger(v)) ? 'din' : 'num';
    if (vals.length && vals.every(v => typeof v === 'string' && FECHA.test(v))) return 'fec';
    return 'txt';
  });
  const fin = FILA_TITULOS + filas.length;
  const conTotal = h.total && h.filas.length > 1 && tipo.includes('din');
  const principal = (() => {   // la columna de dinero que resume la hoja: Total, Monto o la última de dinero
    const i = cols.findIndex((c, k) => tipo[k] === 'din' && /^total$/i.test(c));
    if (i >= 0) return i;
    const j = cols.findIndex((c, k) => tipo[k] === 'din' && /^monto$/i.test(c));
    return j >= 0 ? j : tipo.lastIndexOf('din');
  })();
  return { filas, cols, tipo, fin, conTotal, principal, filaTotal: conTotal ? fin + 1 : 0 };
}

function hojaXml(h, a, info) {
  const { filas, cols, tipo, fin, conTotal } = a;
  const ancho = cols.map((c, i) => Math.min(60, Math.max(10, c.length + 4, ...filas.map(f => {
    const v = f[c]; if (v === null || v === undefined) return 0;
    return tipo[i] === 'din' ? Math.abs(v).toFixed(2).length + 6 : tipo[i] === 'fec' ? 12 : String(v).length + 2;
  }))));
  ancho[0] = Math.max(ancho[0], 16);
  const ult = letra(cols.length - 1);
  const banda = franja(cols.length, 'ENLAZA CUENTAS', h.titulo, `${h.sub} · ${h.filas.length} ${h.filas.length === 1 ? 'registro' : 'registros'} · Generado el ${info.fecha}`);
  const out = [...banda.filas];
  out.push(fila(FILA_TITULOS, 26, cols.map((c, i) => celdaTxt(letra(i) + FILA_TITULOS, S.cab, c)).join('')));
  filas.forEach((f, n) => {
    const r = FILA_TITULOS + 1 + n, par = n % 2 === 0;
    out.push(fila(r, 20, cols.map((c, i) => {
      const ref = letra(i) + r, v = f[c], s = estilo(tipo[i], par);
      if (v === null || v === undefined || v === '') return vacia(ref, s);
      if (typeof v === 'number' && Number.isFinite(v)) return celdaNum(ref, s, r2(v));
      if (typeof v === 'boolean') return celdaTxt(ref, estilo('txt', par), v ? 'Sí' : 'No');
      if (tipo[i] === 'fec') return celdaNum(ref, s, serial(v));
      return celdaTxt(ref, estilo('txt', par), typeof v === 'object' ? JSON.stringify(v) : v);
    }).join('')));
  });
  if (conTotal) {
    const r = fin + 1;
    out.push(fila(r, 24, cols.map((c, i) => {
      const ref = letra(i) + r, rango = `${letra(i)}${FILA_TITULOS + 1}:${letra(i)}${fin}`;
      if (tipo[i] === 'din') return celdaF(ref, S.totDin, `SUBTOTAL(109,${rango})`, r2(h.filas.reduce((s, f) => s + (typeof f[c] === 'number' ? f[c] : 0), 0)));
      if (i === 0) return celdaTxt(ref, S.totTxt, 'Total');
      return vacia(ref, S.totVacio);
    }).join('')));
  }
  const filtro = h.filas.length ? `A${FILA_TITULOS}:${ult}${fin}` : '';
  return {
    filtro,
    xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><tabColor rgb="${h.color}"/><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"${h.activa ? ' tabSelected="1"' : ''}><pane ySplit="${FILA_TITULOS}" topLeftCell="A${FILA_TITULOS + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="18"/>
<cols>${ancho.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${out.join('')}</sheetData>${filtro ? `<autoFilter ref="${filtro}"/>` : ''}
<mergeCells count="${banda.unir.length}">${banda.unir.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>
${pie(info)}
</worksheet>`,
  };
}

const pie = info => `<pageMargins left="0.4" right="0.4" top="0.7" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup orientation="landscape" paperSize="1" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddHeader>${xml('&L&"Calibri,Bold"&9Enlaza Cuentas&R&9' + (info.negocio || '').replace(/&/g, '&&'))}</oddHeader><oddFooter>${xml('&L&8' + [info.periodo, 'Generado el ' + info.fecha].filter(Boolean).join(' · ').replace(/&/g, '&&') + '&R&8Página &P de &N')}</oddFooter></headerFooter>`;

/** La portada: qué trae el archivo y desgloses con fórmulas que apuntan a las hojas. */
function portadaXml(hojas, an, info) {
  const out = [], unir = [];
  const banda = franja(4, 'ENLAZA CUENTAS', info.negocio || 'Enlaza Cuentas', [info.periodo, 'Generado el ' + info.fecha].filter(Boolean).join(' · '));
  out.push(...banda.filas); unir.push(...banda.unir);
  let r = 6;
  const seccion = t => { out.push(fila(r, 26, celdaTxt('A' + r, S.seccion, t) + ['B', 'C', 'D'].map(c => vacia(c + r, S.seccion)).join(''))); r++; };
  const cabecera = t => { out.push(fila(r, 24, t.map((x, i) => celdaTxt(letra(i) + r, S.cab, x)).join(''))); r++; };

  // las cifras grandes: el total de cada hoja que tiene totales
  const conCifra = hojas.map((h, i) => ({ h, a: an[i] })).filter(x => x.a.conTotal && x.a.principal >= 0);
  if (conCifra.length) {
    seccion('Las cifras del período');
    for (const { h, a } of conCifra) {
      const col = letra(a.principal), suma = r2(h.filas.reduce((s, f) => s + (typeof f[a.cols[a.principal]] === 'number' ? f[a.cols[a.principal]] : 0), 0));
      const neto = h.filas.some(f => typeof f[a.cols[a.principal]] === 'number' && f[a.cols[a.principal]] < 0);
      out.push(fila(r, 30, celdaTxt('A' + r, S.kpiTxt, neto ? `${h.nombre} · neto` : h.nombre) + vacia('B' + r, S.kpiTxt) + vacia('C' + r, S.kpiTxt) + celdaF('D' + r, S.kpiDin, `${citar(h.nombre)}!${col}${a.filaTotal}`, suma)));
      unir.push(`A${r}:C${r}`); r++;
    }
    r++;
  }

  // qué hay en cada hoja
  seccion('Lo que trae este archivo');
  cabecera(['Hoja', 'Registros', 'Columnas', 'Total']);
  hojas.forEach((h, i) => {
    const a = an[i], par = i % 2 === 0, col = a.principal >= 0 ? letra(a.principal) : '';
    const total = a.conTotal && col ? celdaF('D' + r, estilo('din', par), `${citar(h.nombre)}!${col}${a.filaTotal}`, r2(h.filas.reduce((s, f) => s + (typeof f[a.cols[a.principal]] === 'number' ? f[a.cols[a.principal]] : 0), 0))) : vacia('D' + r, estilo('din', par));
    out.push(fila(r, 20, celdaTxt('A' + r, estilo('txt', par), h.nombre) + celdaNum('B' + r, estilo('num', par), h.filas.length) + celdaNum('C' + r, estilo('num', par), h.filas.length ? a.cols.length : 0) + total));
    r++;
  });
  r++;

  // desgloses: por forma de pago, categoría, sucursal… con SUMIFS sobre la hoja
  hojas.forEach((h, i) => {
    const a = an[i];
    if (!h.filas.length || a.principal < 0 || !h.total) return;
    const din = a.cols[a.principal], colD = letra(a.principal), desde = FILA_TITULOS + 1, hasta = a.fin;
    for (const g of AGRUPA) {
      const k = a.cols.indexOf(g);
      if (k < 0) continue;
      const grupos = new Map();
      for (const f of h.filas) { const v = f[g] === null || f[g] === undefined || f[g] === '' ? '(sin dato)' : String(f[g]); grupos.set(v, (grupos.get(v) || 0) + (typeof f[din] === 'number' ? f[din] : 0)); }
      if (grupos.size < 2 && !grupos.has('(sin dato)')) continue;
      const total = [...grupos.values()].reduce((s, v) => s + v, 0);
      seccion(`${h.nombre} por ${g.toLowerCase()}`);
      cabecera([g, 'Registros', din, 'Parte']);
      const ini = r, colG = letra(k);
      [...grupos.entries()].sort((x, y) => y[1] - x[1]).forEach(([nombre, suma], n) => {
        const par = n % 2 === 0, cuenta = h.filas.filter(f => (f[g] === null || f[g] === undefined || f[g] === '' ? '(sin dato)' : String(f[g])) === nombre).length;
        const crit = nombre === '(sin dato)' ? '""' : `A${r}`;
        out.push(fila(r, 20,
          celdaTxt('A' + r, estilo('txt', par), nombre) +
          celdaF('B' + r, estilo('num', par), `COUNTIFS(${citar(h.nombre)}!$${colG}$${desde}:$${colG}$${hasta},${crit})`, cuenta) +
          celdaF('C' + r, estilo('din', par), `SUMIFS(${citar(h.nombre)}!$${colD}$${desde}:$${colD}$${hasta},${citar(h.nombre)}!$${colG}$${desde}:$${colG}$${hasta},${crit})`, r2(suma)) +
          celdaF('D' + r, estilo('pct', par), `IF(SUM($C$${ini}:$C$${ini + grupos.size - 1})=0,0,C${r}/SUM($C$${ini}:$C$${ini + grupos.size - 1}))`, total ? r2(suma / total * 1000) / 1000 : 0)));
        r++;
      });
      out.push(fila(r, 24, celdaTxt('A' + r, S.totTxt, 'Total') + celdaF('B' + r, S.totNum, `SUM(B${ini}:B${r - 1})`, h.filas.length) + celdaF('C' + r, S.totDin, `SUM(C${ini}:C${r - 1})`, r2(total)) + celdaF('D' + r, S.totPct, `SUM(D${ini}:D${r - 1})`, total ? 1 : 0)));
      r += 2;
    }
  });
  out.push(fila(r, 30, celdaTxt('A' + r, S.nota, 'Hecho con Enlaza Cuentas · enlazastudio.com') + vacia('B' + r, S.nota) + vacia('C' + r, S.nota) + vacia('D' + r, S.nota)));
  unir.push(`A${r}:D${r}`);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><tabColor rgb="FF22C97A"/><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0" tabSelected="1"/></sheetViews>
<sheetFormatPr defaultRowHeight="18"/>
<cols><col min="1" max="1" width="38" customWidth="1"/><col min="2" max="2" width="14" customWidth="1"/><col min="3" max="3" width="18" customWidth="1"/><col min="4" max="4" width="18" customWidth="1"/></cols>
<sheetData>${out.join('')}</sheetData>
<mergeCells count="${unir.length}">${unir.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>
${pie(info).replace('orientation="landscape"', 'orientation="portrait"')}
</worksheet>`;
}

// --- zip sin comprimir (suficiente para un .xlsx) ---
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(archivos) {
  const enc = new TextEncoder(), partes = [], central = [];
  const d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let pos = 0;
  for (const [nombre, texto] of archivos) {
    const n = enc.encode(nombre), datos = enc.encode(texto), crc = crc32(datos);
    const loc = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, hora, 2], [12, dia, 2], [14, crc, 4], [18, datos.length, 4], [22, datos.length, 4], [26, n.length, 2], [28, 0, 2]]
      .forEach(([o, v, l]) => l === 4 ? loc.setUint32(o, v, true) : loc.setUint16(o, v, true));
    const cen = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, hora, 2], [14, dia, 2], [16, crc, 4], [20, datos.length, 4], [24, datos.length, 4], [28, n.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, pos, 4]]
      .forEach(([o, v, l]) => l === 4 ? cen.setUint32(o, v, true) : cen.setUint16(o, v, true));
    partes.push(new Uint8Array(loc.buffer), n, datos); central.push(new Uint8Array(cen.buffer), n);
    pos += 30 + n.length + datos.length;
  }
  const tam = central.reduce((a, b) => a + b.length, 0), fin = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, archivos.length, 2], [10, archivos.length, 2], [12, tam, 4], [16, pos, 4], [20, 0, 2]]
    .forEach(([o, v, l]) => l === 4 ? fin.setUint32(o, v, true) : fin.setUint16(o, v, true));
  return new Blob([...partes, ...central, new Uint8Array(fin.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const nombreHoja = (n, usados) => {
  let base = String(n).replace(/[\[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Hoja', s = base, k = 2;
  while (usados.has(s.toLowerCase())) s = base.slice(0, 28) + ' ' + k++;
  usados.add(s.toLowerCase()); return s;
};

/** Libro con la plantilla de Enlaza. hoja(nombre, filas, { total, titulo }) y luego blob() o descargar(archivo).
 *  Con más de una hoja lleva portada (se puede apagar con { portada: false }). */
export function libroEnlaza({ negocio = '', periodo = '', portada } = {}) {
  const hojas = [], usados = new Set(['portada']);
  const libro = {
    hoja(nombre, filas, { total = true, titulo } = {}) {
      const n = nombreHoja(nombre, usados);
      hojas.push({ nombre: n, filas: filas || [], total, titulo: titulo || [nombre, periodo].filter(Boolean).join(' · '), sub: negocio || 'Enlaza Cuentas', color: COLORES[hojas.length % COLORES.length] });
      return libro;
    },
    blob() {
      const hoy = new Date(), fecha = `${String(hoy.getDate()).padStart(2, '0')}/${String(hoy.getMonth() + 1).padStart(2, '0')}/${hoy.getFullYear()}`;
      if (!hojas.length) libro.hoja('Resumen', []);
      const info = { negocio, periodo, fecha };
      const conPortada = portada ?? hojas.length > 1;
      hojas.forEach((h, i) => { h.activa = !conPortada && i === 0; });
      const an = hojas.map(analizar);
      const hechas = hojas.map((h, i) => hojaXml(h, an[i], info));
      const todas = conPortada ? [{ nombre: 'Portada', xml: portadaXml(hojas, an, info), filtro: '' }, ...hojas.map((h, i) => ({ nombre: h.nombre, ...hechas[i] }))]
                               : hojas.map((h, i) => ({ nombre: h.nombre, ...hechas[i] }));
      const abs = ref => ref.replace(/([A-Z]+)(\d+)/g, (_, c, f) => '$' + c + '$' + f);
      const nombres = [];
      todas.forEach((x, i) => {
        if (x.filtro) nombres.push(`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${xml(citar(x.nombre))}!${abs(x.filtro)}</definedName>`);
        if (x.nombre !== 'Portada' || !conPortada) nombres.push(`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${xml(citar(x.nombre))}!$${FILA_TITULOS}:$${FILA_TITULOS}</definedName>`);
      });
      const archivos = [
        ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${todas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
        ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
        ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml([negocio, periodo].filter(Boolean).join(' · ') || 'Enlaza Cuentas')}</dc:title><dc:creator>Enlaza Cuentas</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${hoy.toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`],
        ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews>
<sheets>${todas.map((x, i) => `<sheet name="${xml(x.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
${nombres.length ? `<definedNames>${nombres.join('')}</definedNames>` : ''}
<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
        ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${todas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${todas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
        ['xl/styles.xml', ESTILOS],
        ...todas.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, x.xml]),
      ];
      return zip(archivos);
    },
    descargar(archivo) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(libro.blob()); a.download = archivo;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
  };
  return libro;
}
