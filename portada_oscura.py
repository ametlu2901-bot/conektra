"""Portada de enlazastudio.com en oscuro (dic 2026): estilo de plataforma de software, como las grandes de mensajería.

Fondo casi negro con resplandores verdes, barra de navegación flotante, titular grande al centro y una captura
real del panel (img/panel-conversaciones*.webp, sacada de la demostración). Abajo: pestañas Atiende/Cotiza/Cobra,
el celular de prueba del bot (menú o IA, el mismo de portada.py), prueba de 3 días, precios, por qué Enlaza,
dudas y cierre. Sin testimonios ni cifras inventadas: todavía no hay clientes que citar.
La genera build.py; portada.py queda como referencia de la versión «conversación».
"""
import inicio
import portada
from iconos import I

# el celular de prueba y su script se reutilizan tal cual de la portada anterior
_TEL_CSS = portada.HTML.split("/* el celular */")[1].split("/* el resto de la página")[0]
_SCRIPT_BOT = portada.HTML.split("<script>")[1].split("</script>")[0]
# Aquí el celular es el del cliente (arriba dice el nombre del negocio): lo que escribe el cliente va a la
# derecha en verde y lo que contesta el negocio a la izquierda en blanco, como en WhatsApp.
_SCRIPT_BOT = (_SCRIPT_BOT.replace("'m--in'", "'@@CLIENTE@@'").replace("'m--out", "'m--in")
               .replace("'@@CLIENTE@@'", "'m--out'"))

_ICO = {
    "chat": '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="6" width="22" height="17" rx="5" fill="currentColor" fill-opacity=".18"/><path d="M9.5 12.5h11M9.5 16.5h7"/><circle cx="27" cy="25" r="6" fill="#16a35c" stroke="none"/><path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/></svg>',
    "doc": '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5h11l6 6v16a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z" fill="currentColor" fill-opacity=".16"/><path d="M19 5v6h6"/><circle cx="27" cy="25" r="6" fill="#16a35c" stroke="none"/><path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/></svg>',
    "tarjeta": '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="24" height="17" rx="4" fill="currentColor" fill-opacity=".16"/><path d="M4 14h24"/><circle cx="27" cy="25" r="6" fill="#16a35c" stroke="none"/><path d="M27 22.3v5.4M25.5 23.8c0-.7.7-1.1 1.5-1.1s1.5.4 1.5 1.1-.6.9-1.5 1.1-1.5.4-1.5 1.2.7 1.1 1.5 1.1 1.5-.4 1.5-1.1" stroke="#fff" stroke-width="1.3"/></svg>',
    "ia": '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="9" width="22" height="16" rx="5" fill="currentColor" fill-opacity=".18"/><path d="M16 5v4M12 16h.01M20 16h.01M13 20c.9.7 2 1 3 1s2.1-.3 3-1"/><circle cx="27" cy="25" r="6" fill="#7c3aed" stroke="none"/><path d="m27 22 .7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" fill="#fff" stroke="none"/></svg>',
    "oido": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 16 0v4a3 3 0 0 1-3 3h-1v-6h4M4 13h4v6H7a3 3 0 0 1-3-3z"/></svg>',
    "escudo": '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 5 6.5 9v7c0 6 4 10.6 9.5 12 5.5-1.4 9.5-6 9.5-12V9L16 5Z" fill="currentColor" fill-opacity=".18"/><circle cx="27" cy="25" r="6" fill="#16a35c" stroke="none"/><path d="m24.5 25 1.7 1.7 3.3-3.5" stroke="#fff" stroke-width="1.7"/></svg>',
    "pin": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    "llave": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
    "mano": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-1.5v-6a1.5 1.5 0 0 1 3 0V12m0-5a1.5 1.5 0 0 1 3 0v6.5c0 4-2.7 7-6.5 7-2.6 0-4.2-1.3-5.6-3.4L4 13.6a1.5 1.5 0 0 1 2.4-1.8L8 13.5"/></svg>',
    "cel": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>',
    "panel": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4M8 4v13"/></svg>',
}

HTML = r'''__HEAD__<style>
/* VOICE  occasion: una plataforma seria de software, hecha en Panamá
   COLOUR casi negro #050807, superficies #0c1210, verde Enlaza brillante #22d377 como acción, resplandores verde y violeta
   TYPE   Geist 700 para títulos, Geist 400 para texto
   LAYOUT barra flotante; titular centrado y captura real del panel; secciones en tarjetas oscuras con borde fino */
:root{color-scheme:dark;--bg:#050807;--sup:#0c1210;--sup2:#111916;--linea:rgba(255,255,255,.09);--linea2:rgba(255,255,255,.16);--t:#f2f6f4;--t2:#a3b0aa;--t3:#6f7c76;--v:#22d377;--v2:#16a85c;--vt:#04150c;--vio:#8b6cff;--chat:#efeae2;--ink:#0c1a14;--ink2:#46534d;--line:#dfe6e2;--green:#0b6b43;--green2:#0e8a56;--deep:#06462b;--mint:#e4f3ea;--coral:#ff5a36}
*{box-sizing:border-box;min-width:0;margin:0}
html{scroll-behavior:smooth;scroll-padding-top:96px}
body{background:var(--bg);color:var(--t);font:16px/1.55 Geist,system-ui,sans-serif;overflow-x:clip;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
svg{width:1em;height:1em;flex:none}
.w{width:min(1200px,100% - 32px);margin-inline:auto}
h1,h2,h3{font-weight:700;letter-spacing:-.03em;line-height:1.06}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 20px;border-radius:12px;font-weight:600;font-size:15.5px;border:1px solid transparent;transition:transform .15s,background .15s,box-shadow .15s;white-space:nowrap}
.btn:hover{transform:translateY(-1px)}
.btn:focus-visible,.tab:focus-visible,.modo button:focus-visible,.op:focus-visible,.faq summary:focus-visible{outline:3px solid var(--v);outline-offset:2px}
.btn--v{background:var(--v);color:var(--vt);box-shadow:0 8px 28px -10px rgba(34,211,119,.65)}
.btn--v:hover{background:#3ae38b}
.btn--o{background:rgba(255,255,255,.03);border-color:var(--linea2);color:var(--t)}
.btn--o:hover{background:rgba(255,255,255,.08)}
.btn svg{width:18px;height:18px}
.insignia{display:inline-flex;align-items:center;gap:8px;padding:6px 14px 6px 8px;border-radius:999px;font-size:13.5px;font-weight:500;color:var(--t);background:rgba(255,255,255,.04);border:1px solid var(--linea2)}
.insignia b{font-size:11px;font-weight:700;letter-spacing:.02em;padding:2px 8px;border-radius:999px;background:var(--v);color:var(--vt)}
.etiqueta{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:12px;font-size:14px;font-weight:600;color:#c9f5dc;background:linear-gradient(180deg,rgba(34,211,119,.16),rgba(34,211,119,.05));border:1px solid rgba(34,211,119,.35);box-shadow:0 0 24px -8px rgba(34,211,119,.5)}
.etiqueta svg{width:18px;height:18px;color:var(--v)}
.etiqueta--vio{color:#ddd3ff;background:linear-gradient(180deg,rgba(139,108,255,.2),rgba(139,108,255,.05));border-color:rgba(139,108,255,.45);box-shadow:0 0 24px -8px rgba(139,108,255,.6)}
.etiqueta--vio svg{color:#b7a5ff}

/* barra flotante */
.barra{position:sticky;top:12px;z-index:30;margin-top:12px}
.barra__in{display:flex;align-items:center;gap:20px;height:60px;padding:0 10px 0 18px;border-radius:16px;background:rgba(14,19,17,.78);border:1px solid var(--linea);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.marca{display:flex;align-items:center;gap:10px;font-weight:700;font-size:17px;letter-spacing:-.01em}
.marca svg{width:28px;height:28px}
.barra nav{display:flex;gap:4px;margin-left:12px}
.barra nav a{padding:8px 12px;border-radius:10px;font-size:15px;color:var(--t2)}
.barra nav a:hover{color:var(--t);background:rgba(255,255,255,.05)}
.barra__der{display:flex;align-items:center;gap:8px;margin-left:auto}
.barra__der .btn{min-height:40px;padding:0 16px;font-size:14.5px;border-radius:10px}
.barra__entrar{padding:8px 12px;font-size:15px;color:var(--t2)}
.barra__entrar:hover{color:var(--t)}

/* portada */
.hero{position:relative;padding:72px 0 0;text-align:center;isolation:isolate}
.hero::before{content:"";position:absolute;inset:-120px calc(50% - 50vw) auto;height:900px;z-index:-1;pointer-events:none;
  background:radial-gradient(ellipse 60% 50% at 50% 0%,rgba(34,211,119,.22),transparent 70%),radial-gradient(ellipse 40% 35% at 85% 40%,rgba(139,108,255,.16),transparent 70%),radial-gradient(ellipse 40% 35% at 12% 45%,rgba(20,140,120,.18),transparent 70%)}
.h1-seo{font-size:15px;font-weight:600;letter-spacing:0;line-height:1.4;color:#8fe6b5;margin:26px 0 14px}
.titular{font-size:clamp(40px,6.2vw,80px);font-weight:700;letter-spacing:-.04em;line-height:1.02;max-width:15ch;margin-inline:auto}
.titular em{font-style:normal;background:linear-gradient(90deg,#5ff0a2,#22d377 45%,#9be8ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.hero__sub{font-size:clamp(17px,1.6vw,20px);color:var(--t2);max-width:40em;margin:24px auto 0}
.hero__btns{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:34px}
.hero__nota{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 22px;margin-top:22px;font-size:14px;color:var(--t2)}
.hero__nota span{display:flex;align-items:center;gap:7px}
.hero__nota i{width:18px;height:18px;border-radius:50%;background:rgba(34,211,119,.18);color:var(--v);display:grid;place-items:center;font-style:normal;font-size:11px;font-weight:700}
.captura{position:relative;margin:64px auto 0;width:min(1120px,100%);padding:10px;border-radius:22px;background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,.03));box-shadow:0 0 0 1px var(--linea),0 40px 120px -30px rgba(34,211,119,.35),0 30px 80px -40px rgba(0,0,0,.9)}
.captura::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:38%;border-radius:0 0 22px 22px;background:linear-gradient(180deg,transparent,var(--bg) 92%);pointer-events:none}
.captura img{display:block;width:100%;height:auto;aspect-ratio:1440/860;border-radius:14px;object-fit:cover;object-position:left top}
.captura__chip{position:absolute;z-index:2;display:flex;gap:10px;align-items:center;padding:10px 14px;border-radius:14px;background:rgba(14,19,17,.92);border:1px solid var(--linea2);box-shadow:0 18px 40px -16px rgba(0,0,0,.8);font-size:13px;text-align:left;line-height:1.3;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.captura__chip b{display:block;font-size:14px}
.captura__chip small{color:var(--t2)}
.captura__chip span:first-child{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;color:#fff}
.captura__chip svg{width:18px;height:18px}
.chip-a{left:-28px;top:22%;animation:flota 6s ease-in-out infinite}
.chip-a span:first-child{background:linear-gradient(145deg,#2fbf75,#0b6b43)}
.chip-b{right:-28px;top:46%;animation:flota 6s ease-in-out 1.5s infinite}
.chip-b span:first-child{background:linear-gradient(145deg,#a98bff,#6a3fe0)}
@keyframes flota{50%{transform:translateY(-8px)}}

/* funciona con */
.con{padding:8px 0 0;text-align:center;position:relative;z-index:1}
.con p{font-size:15px;color:var(--t2)}
.con ul{list-style:none;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:14px 40px;margin-top:22px}
.con li{display:flex;align-items:center;gap:9px;font-size:19px;font-weight:700;letter-spacing:-.02em;color:#c3ccc8;opacity:.85}
.con li svg{width:22px;height:22px}

/* secciones */
.sec{padding:clamp(80px,10vw,136px) 0 0}
.sec__cab{text-align:center;max-width:44rem;margin-inline:auto}
.sec__cab h2{font-size:clamp(32px,4.2vw,54px);margin-top:18px}
.sec__cab p{font-size:18px;color:var(--t2);margin-top:16px}

/* pestañas: atiende / cotiza / cobra */
.pasos{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(32px,5vw,72px);align-items:center;margin-top:56px}
.pasos__izq h2{font-size:clamp(32px,4vw,50px)}
.pasos__izq>p{font-size:18px;color:var(--t2);margin-top:16px}
.tabs{list-style:none;padding:0;margin-top:36px;border-left:2px solid var(--linea)}
.tab{display:block;width:100%;text-align:left;background:none;border:0;color:var(--t3);font:inherit;cursor:pointer;padding:12px 0 12px 22px;margin-left:-2px;border-left:2px solid transparent;transition:color .2s,border-color .2s}
.tab b{display:block;font-size:20px;font-weight:600;letter-spacing:-.02em}
.tab span{display:block;font-size:16px;color:var(--t2);margin-top:6px;max-height:0;overflow:hidden;opacity:0;transition:max-height .35s,opacity .35s}
.tab[aria-selected=true]{color:var(--t);border-left-color:var(--v)}
.tab[aria-selected=true] span{max-height:120px;opacity:1}
.tab:hover b{color:var(--t)}
.vista{position:relative;min-height:400px;border-radius:24px;padding:40px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse 70% 60% at 30% 20%,rgba(120,255,190,.55),transparent 70%),linear-gradient(150deg,#1a8f59,#0b4a35 55%,#0b2d3a);box-shadow:0 0 0 1px var(--linea)}
.vista__p{display:none;width:min(380px,100%);animation:entra .35s ease-out}
.vista__p.activa{display:block}
.mini{background:#fff;color:#0c1a14;border-radius:16px;box-shadow:0 30px 60px -24px rgba(0,0,0,.6);overflow:hidden;font-size:13px;line-height:1.3}
.mini__cab{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-bottom:1px solid #e6ebe8;font-size:12px;font-weight:600;color:#46534d}
.mini__cab b{color:#0c1a14;font-size:14px}
.chip{font-size:11px;font-weight:600;border-radius:99px;padding:2px 8px;white-space:nowrap}
.chip--v{background:#dcf3e6;color:#0b6b43}.chip--a{background:#fff1d6;color:#9a6200}.chip--r{background:#ffe4dd;color:#c4361a}
.fila{display:grid;grid-template-columns:32px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 14px;border-bottom:1px solid #f0f2f1}
.fila:last-child{border-bottom:0}
.fila--nueva{background:#f3faf6}
.av2{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff}
.av2{position:relative}
.cb{position:absolute;right:-4px;bottom:-4px;width:17px;height:17px;border-radius:50%;display:grid;place-items:center;background:var(--g);border:2px solid #fff;color:#fff;font-style:normal}
.cb svg{width:9px;height:9px}
.mini__canales{display:flex;gap:4px;margin-left:auto;margin-right:8px}
.mini__canales .cb{position:static;width:18px;height:18px;border:0}
.mini__canales .cb svg{width:10px;height:10px}
.fila b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fila small{display:block;color:#5b6862;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fila__der{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:11px;color:#8a948f}
.fila__der i{font-style:normal;background:#0e8a56;color:#fff;border-radius:99px;min-width:18px;height:18px;display:grid;place-items:center;font-size:11px;font-weight:600}
.cot{padding:14px 16px 8px}
.cot__lineas{display:flex;justify-content:space-between;color:#46534d;padding:3px 0}
.cot__total{display:flex;justify-content:space-between;align-items:baseline;border-top:1px dashed #dfe6e2;margin-top:6px;padding-top:8px;font-weight:600}
.cot__total b{font-size:22px;letter-spacing:-.02em}
.cot__btns{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #e6ebe8}
.cot__btns span{text-align:center;padding:11px 6px;font-weight:600;color:#0a7cff}
.cot__btns span+span{border-left:1px solid #e6ebe8}
@keyframes entra{from{opacity:0;transform:translateY(8px)}}

/* tarjeta partida: tu número de siempre */
.partida{display:grid;grid-template-columns:minmax(0,1fr);border-radius:28px;overflow:hidden;background:var(--sup);box-shadow:0 0 0 1px var(--linea)}
.partida__vis{position:relative;display:grid;place-items:center;padding:52px 32px 44px;overflow:hidden;background:radial-gradient(ellipse 80% 70% at 30% 30%,rgba(34,211,119,.28),transparent 70%),linear-gradient(160deg,#0f2a1f,#08130f)}
@property --ang{syntax:"<angle>";inherits:false;initial-value:0deg}
.red{position:relative;width:100%;max-width:1100px;aspect-ratio:1100/480;isolation:isolate}
.red::before{content:"";position:absolute;inset:-24px;z-index:-1;background-image:radial-gradient(rgba(255,255,255,.09) 1px,transparent 1.6px);background-size:22px 22px;-webkit-mask-image:radial-gradient(ellipse 60% 60% at 50% 50%,#000 30%,transparent 75%);mask-image:radial-gradient(ellipse 60% 60% at 50% 50%,#000 30%,transparent 75%)}
.red__svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.linea{fill:none;stroke:rgba(255,255,255,.13);stroke-width:1.5;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.3s cubic-bezier(.4,0,.2,1) var(--d),stroke .25s,stroke-width .25s;vector-effect:non-scaling-stroke}
.linea--si{stroke:url(#red-gi);stroke-width:1.8}
.linea--si[data-i="6"],.linea--si[data-i="7"],.linea--si[data-i="8"]{stroke:url(#red-gd)}
.vivo .linea{stroke-dashoffset:0}
.linea.activa{stroke:#5ff0a2;stroke-width:2.6}
.red__parts{opacity:0;transition:opacity .8s 1.4s}
.vivo .red__parts{opacity:1}
.part{fill:#9dffc9}
.part--tenue{fill:rgba(255,255,255,.35)}
.red__grupo{display:contents}
.red__lbl{position:absolute;top:-4px;font-size:11.5px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--t3)}
.red__izq .red__lbl{left:2.2%}
.red__der .red__lbl{left:78.6%;top:12.5%}
.nodo{position:absolute;left:var(--x);top:var(--y);z-index:2;width:clamp(180px,21.5%,236px);display:flex;align-items:center;gap:10px;padding:7px 10px 7px 7px;border-radius:16px;background:rgba(15,22,19,.86);border:1px solid var(--linea2);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);box-shadow:0 12px 30px -16px rgba(0,0,0,.9);opacity:0;transform:translate(-50%,-50%) translateX(var(--sx,-26px));transition:opacity .6s ease var(--d),transform .7s cubic-bezier(.2,.8,.2,1) var(--d),border-color .2s,box-shadow .2s;cursor:default}
.red__der .nodo{--sx:26px}
.vivo .nodo{opacity:1;transform:translate(-50%,-50%)}
.nodo:hover,.nodo.activo{border-color:rgba(95,240,162,.6);box-shadow:0 0 0 4px rgba(34,211,119,.12),0 0 30px -6px rgba(34,211,119,.55)}
.nodo__ico{width:34px;height:34px;flex:none;border-radius:11px;display:grid;place-items:center;color:#fff;background:var(--g);box-shadow:inset 0 1px 0 rgba(255,255,255,.3)}
.nodo__ico svg{width:19px;height:19px}
.nodo__ico img{width:26px;height:auto;display:block}
.nodo__ico svg[viewBox="0 0 32 20"]{width:26px;height:auto}
.canal__ico img{width:34px;height:auto;display:block}
.con__yappy{height:34px;width:auto;opacity:1}
.nodo__t{flex:1;line-height:1.2;overflow:hidden}
.nodo__t b{display:block;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nodo__t small{display:block;font-size:11.5px;line-height:1.25;color:var(--t2)}
.nodo__vivo{flex:none;width:9px;height:9px;border-radius:50%;background:var(--v);animation:vivo 2s ease-in-out infinite}
@keyframes vivo{0%{box-shadow:0 0 0 0 rgba(34,211,119,.7)}70%,100%{box-shadow:0 0 0 7px rgba(34,211,119,0)}}
.nodo__pronto{flex:none;font-style:normal;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;color:var(--t3);border:1px solid var(--linea2)}
.nodo--pronto .nodo__ico{filter:saturate(.55) brightness(.85)}
.nodo--pronto .nodo__t b{color:#cfd8d4}
.red__hub{position:absolute;left:50%;top:50%;z-index:2;width:170px;height:170px;display:grid;place-items:center;align-content:center;gap:4px;text-align:center;border-radius:40px;background:radial-gradient(circle at 50% 25%,rgba(34,211,119,.28),rgba(9,16,13,.96) 72%);border:1px solid rgba(34,211,119,.3);box-shadow:0 0 90px -12px rgba(34,211,119,.6),inset 0 1px 0 rgba(255,255,255,.08);transform:translate(-50%,-50%) scale(.85);opacity:0;transition:opacity .6s .5s,transform .8s cubic-bezier(.2,.8,.2,1) .5s}
.vivo .red__hub{opacity:1;transform:translate(-50%,-50%) scale(1)}
.red__hub::before{content:"";position:absolute;inset:-1px;border-radius:40px;padding:2px;background:conic-gradient(from var(--ang),transparent 0 62%,rgba(95,240,162,.15) 72%,#5ff0a2 88%,transparent 92%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);animation:gira 4s linear infinite;pointer-events:none}
@keyframes gira{to{--ang:360deg}}
.red__onda{position:absolute;inset:0;border-radius:40px;border:1px solid rgba(95,240,162,.45);animation:onda 3s ease-out infinite;pointer-events:none}
@keyframes onda{from{transform:scale(1);opacity:.7}to{transform:scale(1.55);opacity:0}}
.red__logo{width:58px;height:58px;border-radius:17px;display:grid;place-items:center;margin-bottom:4px;background:linear-gradient(160deg,#16201c,#0a110e);border:1px solid rgba(95,240,162,.35);box-shadow:0 8px 26px -8px rgba(34,211,119,.8),inset 0 1px 0 rgba(255,255,255,.12)}
.red__logo svg{width:36px;height:36px}
.red__hub b{font-size:18px;letter-spacing:-.02em}
.red__hub small{font-size:11.5px;line-height:1.4;color:var(--t2)}
.partida__txt{padding:clamp(32px,4.5vw,56px);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:24px 56px;align-items:start;border-top:1px solid var(--linea);background:radial-gradient(ellipse 70% 60% at 100% 0%,rgba(34,211,119,.12),transparent 70%)}
.partida__txt h2{font-size:clamp(30px,3.4vw,44px);margin-top:20px}
.partida__txt p{margin-top:0!important}
.partida__txt p{font-size:17px;color:var(--t2);margin-top:16px}
.partida__txt p b{color:var(--t);font-weight:600}
.lista{list-style:none;padding:0;margin-top:22px;display:grid;gap:10px}
.lista li{display:flex;gap:10px;align-items:flex-start;color:var(--t2)}
.lista li::before{content:"✓";flex:none;width:20px;height:20px;margin-top:2px;border-radius:50%;background:rgba(34,211,119,.16);color:var(--v);display:grid;place-items:center;font-size:11px;font-weight:700}


/* canales: catálogo como tarjetas */
.canales{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:48px}
.canal{position:relative;display:flex;flex-direction:column;gap:10px;padding:24px;border-radius:20px;background:var(--sup);border:1px solid var(--linea);overflow:hidden}
.canal::before{content:"";position:absolute;inset:0 0 auto auto;width:180px;height:180px;background:radial-gradient(circle at 80% 20%,var(--c,rgba(34,211,119,.25)),transparent 65%);pointer-events:none}
.canal__cab{display:flex;align-items:center;justify-content:space-between;gap:12px}
.canal__ico{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;color:#fff;background:var(--g)}
.canal__ico svg{width:26px;height:26px}
.canal h3{font-size:19px}
.canal p{color:var(--t2);font-size:15px}
.estado{font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap}
.estado--si{background:rgba(34,211,119,.16);color:#7ff0b2;border:1px solid rgba(34,211,119,.4)}
.estado--pronto{background:rgba(255,255,255,.05);color:var(--t2);border:1px solid var(--linea2)}
@media (max-width:860px){.canales{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:600px){.canales{grid-template-columns:minmax(0,1fr)}}

/* IA */
.ia{position:relative;border-radius:32px;padding:clamp(48px,6vw,80px) clamp(20px,4vw,56px) clamp(40px,5vw,64px);background:#0a0d0c;box-shadow:0 0 0 1px var(--linea);isolation:isolate;overflow:hidden}
.ia::before{content:"";position:absolute;inset:-30% 10% auto;height:70%;z-index:-1;background:radial-gradient(ellipse 50% 60% at 50% 0%,rgba(139,108,255,.38),transparent 70%),radial-gradient(ellipse 40% 50% at 70% 10%,rgba(34,211,119,.22),transparent 70%);filter:blur(10px)}
.ia__grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,330px) minmax(0,1fr);gap:32px;align-items:center;margin-top:48px}
.modo-card{padding:22px;border-radius:20px;background:rgba(255,255,255,.035);border:1px solid var(--linea)}
.modo-card h3{font-size:20px;display:flex;align-items:center;gap:10px}
.modo-card h3 small{font-size:11px;font-weight:700;letter-spacing:.02em;padding:2px 8px;border-radius:999px;background:var(--vio);color:#fff}
.modo-card dl{margin-top:14px;display:grid;gap:12px}
.modo-card dt{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)}
.modo-card dd{margin:2px 0 0;color:var(--t2);font-size:15px}
.ia .tel{padding-top:74px}
.modo-card{transition:opacity .3s,border-color .3s,background .3s,box-shadow .3s}
.ia__grid:has([data-modo=menu][aria-pressed=true]) .modo-card[data-card=menu],.ia__grid:has([data-modo=ia][aria-pressed=true]) .modo-card[data-card=ia]{border-color:rgba(34,211,119,.45);background:rgba(34,211,119,.06);box-shadow:0 0 0 1px rgba(34,211,119,.18),0 20px 60px -30px rgba(34,211,119,.5)}
.ia__grid:has([data-modo=menu][aria-pressed=true]) .modo-card[data-card=ia],.ia__grid:has([data-modo=ia][aria-pressed=true]) .modo-card[data-card=menu]{opacity:.55}
.ia .tel__bisel{box-shadow:inset 0 0 0 1.5px #4a514d,inset 0 0 0 4px #1d2220,0 0 0 2px #7d8781,0 0 0 3.5px #2b302d,0 0 90px -10px rgba(139,108,255,.45)}
.ia .tel__pant{height:660px;border-radius:46px}
.ia .tel__bisel{border-radius:58px;padding:12px}
.ia .op{font-size:13px;min-height:40px;padding:0 6px}
.ia .tel__acc{gap:12px}
.ia .tel__acc svg{width:20px;height:20px}
.ia .tel__nom b{font-size:14px}
.ia .tel__cab{gap:7px}
.ia .m{font-size:14px}
@media (max-width:600px){.ia .op{font-size:12px;padding:0 4px}.ia .tel__nom b{font-size:13px}.ia .tel__acc{gap:9px}.ia .tel__acc svg{width:18px;height:18px}.ia .tel__pant{height:620px}}
.modo{background:rgba(255,255,255,.06)!important;border-color:var(--linea2)!important}
.tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px;margin-top:56px}
.tres h3{display:flex;align-items:center;gap:10px;font-size:19px;letter-spacing:-.02em}
.tres h3 svg{width:24px;height:24px;color:#b7a5ff}
.tres p{color:var(--t2);margin-top:8px;font-size:15.5px}

/* prueba de 3 días */
.dias{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-top:48px}
.dia{padding:26px 24px;border-radius:20px;background:var(--sup);border:1px solid var(--linea);display:flex;flex-direction:column;gap:8px}
.dia__n{font-size:13px;font-weight:600;color:var(--v)}
.dia b{font-size:44px;letter-spacing:-.04em;line-height:1}
.dia h3{font-size:19px}
.dia p{font-size:15px;color:var(--t2)}
.dia--fin{background:linear-gradient(160deg,#1a8f59,#0b4a35);border-color:transparent}
.dia--fin b{font-size:32px}
.dia--fin .dia__n{color:#b9f5d3}
.dia--fin p{color:#d6efe1}

/* precios */
.planes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:48px;align-items:stretch}
.plan{position:relative;display:flex;flex-direction:column;gap:18px;padding:30px 26px;border-radius:22px;background:var(--sup);border:1px solid var(--linea)}
.plan--dest{background:linear-gradient(180deg,rgba(34,211,119,.12),var(--sup) 40%);border-color:rgba(34,211,119,.5);box-shadow:0 0 60px -20px rgba(34,211,119,.45)}
.plan__tag{position:absolute;top:-12px;left:26px;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--v);color:var(--vt)}
.plan h3{font-size:20px}
.plan__precio{font-size:48px;font-weight:700;letter-spacing:-.04em;line-height:1}
.plan__precio small{font-size:16px;font-weight:500;color:var(--t2);letter-spacing:0}
.plan>p{color:var(--t2);font-size:15px;margin-top:-8px}
.plan ul{list-style:none;padding:0;display:grid;gap:10px;font-size:15px;flex:1}
.plan li{display:flex;gap:10px;color:var(--t2)}
.plan li::before{content:"✓";color:var(--v);font-weight:700}
.plan li.no{color:var(--t3)}
.plan li.no::before{content:"—";color:var(--t3)}
.plan .btn{width:100%}
.nota{font-size:14px;color:var(--t3);margin-top:20px;text-align:center}

/* por qué enlaza */
.cuatro{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-top:48px}
.razon{padding:28px 24px;border-radius:20px;background:var(--sup);border:1px solid var(--linea)}
.razon span{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:radial-gradient(circle at 30% 30%,rgba(34,211,119,.35),rgba(34,211,119,.08));border:1px solid rgba(34,211,119,.3);color:var(--v);box-shadow:0 0 30px -6px rgba(34,211,119,.45)}
.razon span svg{width:24px;height:24px}
.razon h3{font-size:19px;margin-top:22px}
.razon p{color:var(--t2);font-size:15px;margin-top:8px}

/* dudas */
.faq{max-width:780px;margin:44px auto 0}
.faq details{border-bottom:1px solid var(--linea);padding:20px 4px}
.faq details:first-child{border-top:1px solid var(--linea)}
.faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;font-weight:600;font-size:18px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";font-size:24px;line-height:1;color:var(--v)}
.faq details[open] summary::after{content:"–"}
.faq p{color:var(--t2);margin-top:10px;max-width:42em}

/* cierre */
.fin{position:relative;padding:clamp(96px,12vw,160px) 0 clamp(80px,10vw,120px);text-align:center;isolation:isolate}
.fin::before{content:"";position:absolute;left:50%;bottom:0;width:min(1000px,100%);height:70%;transform:translateX(-50%);z-index:-1;background:radial-gradient(ellipse 50% 60% at 50% 100%,rgba(34,211,119,.32),transparent 70%)}
.fin h2{font-size:clamp(36px,5vw,64px);max-width:16ch;margin-inline:auto}
.fin p{color:var(--t2);font-size:18px;margin-top:16px}

/* pie */
.pie{border-top:1px solid var(--linea);padding:56px 0 32px}
.pie__grid{display:grid;grid-template-columns:1.4fr repeat(4,minmax(0,1fr));gap:32px}
.pie__marca p{color:var(--t2);font-size:14px;margin-top:14px;max-width:22em}
.pie h4{font-size:14px;font-weight:600;margin-bottom:14px}
.pie ul{list-style:none;padding:0;display:grid;gap:10px;font-size:14px;color:var(--t2)}
.pie ul a:hover{color:var(--t)}
.pie__abajo{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:44px;padding-top:24px;border-top:1px solid var(--linea);font-size:13px;color:var(--t3)}
.pie__abajo span{display:flex;align-items:center;gap:8px}
.pie__abajo svg{width:16px;height:16px;color:#25d366}


/* ===== acabado profesional (como las plataformas grandes): letra más fina, menos brillos, botones sobrios ===== */
h1,h2,h3{font-weight:600;letter-spacing:-.025em}
.titular{font-size:clamp(36px,5vw,62px);font-weight:500;letter-spacing:-.035em;line-height:1.08;max-width:none}
@media (max-width:860px){.br-d{display:none}}
.titular em{background:none;-webkit-background-clip:initial;background-clip:initial;color:var(--t)}
.h1-seo{color:var(--t2);font-weight:500;font-size:14px}
.hero__sub{font-size:18px;line-height:1.6;max-width:36em}
.hero::before{background:radial-gradient(ellipse 70% 45% at 50% 108%,rgba(34,211,119,.16),transparent 70%),radial-gradient(ellipse 45% 40% at 88% 75%,rgba(80,90,220,.16),transparent 70%),radial-gradient(ellipse 45% 40% at 10% 78%,rgba(20,140,120,.14),transparent 70%)}
.btn{min-height:42px;padding:0 18px;border-radius:9px;font-weight:500;font-size:15px}
.btn--v{box-shadow:none}
.btn--o{background:transparent}
.btn:hover{transform:none}
.insignia{background:rgba(255,255,255,.03);border-color:var(--linea)}
.etiqueta,.etiqueta--vio{padding:6px 12px;border-radius:9px;font-size:13.5px;font-weight:500;color:var(--t);background:rgba(255,255,255,.04);border:1px solid var(--linea2);box-shadow:none}
.sec__cab h2,.pasos__izq h2{font-size:clamp(30px,3.3vw,42px);line-height:1.12}
.partida__txt h2{font-size:clamp(28px,3vw,38px);line-height:1.12}
.sec__cab p,.pasos__izq>p,.partida__txt p{font-size:17px}
.captura{background:rgba(255,255,255,.06);box-shadow:0 0 0 1px var(--linea),0 50px 120px -40px rgba(34,211,119,.25)}
.captura__tour{position:absolute;left:50%;top:58%;z-index:3;transform:translate(-50%,-50%);display:grid;justify-items:center;gap:12px;width:min(430px,86%);padding:20px 22px;border-radius:14px;background:#fff;color:#0c1a14;text-align:center;box-shadow:0 30px 70px -20px rgba(0,0,0,.75)}
.captura__tour p{font-size:14.5px;line-height:1.45;color:#3b4842}
.captura__tour p b{display:block;font-size:16px;color:#0c1a14;margin-bottom:2px}
.captura__tour a{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 18px;border-radius:9px;background:#0c1a14;color:#fff;font-weight:500;font-size:14.5px}
.captura__tour a:hover{background:#1b2c24}
.captura__tour a svg{width:16px;height:16px}
.con li{font-size:17px;font-weight:600;color:#7d8a84;opacity:1}
.con li svg{color:#7d8a84}
.con__yappy{filter:brightness(0) invert(1);opacity:.55;height:32px}
.plan--dest{box-shadow:none}
.razon span{box-shadow:none;background:rgba(34,211,119,.08);border-color:rgba(34,211,119,.22)}
.fin h2{font-weight:500;letter-spacing:-.03em}
.fin::before{opacity:.7}
/* menú: a lo ancho arriba; al bajar se vuelve una barra flotante */
.barra{top:0;margin-top:0;padding-top:10px;transition:padding .25s}
.barra__in{background:transparent;border-color:transparent;-webkit-backdrop-filter:none;backdrop-filter:none;transition:background .25s,border-color .25s,box-shadow .25s}
.barra--flota .barra__in{background:rgba(14,19,17,.82);border-color:var(--linea);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 12px 30px -18px rgba(0,0,0,.9)}
.barra__der .btn{min-height:34px;padding:0 14px;font-size:14px;border-radius:8px}
.barra nav a{font-size:14.5px}
@media (max-width:600px){.captura__tour{top:50%;padding:16px}.captura__tour p{font-size:13px}}

__TEL_CSS__
@media (prefers-reduced-motion:reduce){.chip-a,.chip-b,.nodo__vivo,.red__hub::before,.red__onda{animation:none}.linea,.nodo,.red__hub{transition:none}.vista__p{animation:none}html{scroll-behavior:auto}}
@media (max-width:1100px){
  .barra nav{display:none}
  .ia__grid{grid-template-columns:minmax(0,1fr);justify-items:center}
  .ia__grid .tel{order:-1;width:min(330px,100%)}
  .ia__grid .modo-card{width:100%;max-width:560px}
  .cuatro{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pie__grid{grid-template-columns:repeat(3,minmax(0,1fr))}
  .pie__marca{grid-column:1/-1}
  .chip-a{left:8px}.chip-b{right:8px}
}
@media (max-width:860px){
  .pasos,.partida{grid-template-columns:minmax(0,1fr)}
  .partida__vis{padding:32px 20px}
  .partida__txt{grid-template-columns:minmax(0,1fr)}
  .red{aspect-ratio:auto;display:grid;justify-items:center;max-width:560px}
  .red__svg{display:none}
  .red__grupo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;width:100%}
  .red__lbl{position:static;grid-column:1/-1;margin:0 0 2px 4px}
  .nodo{position:static;width:auto;opacity:1;transform:none!important}
  .red__hub{position:relative;left:auto;top:auto;opacity:1;transform:none!important;margin:48px 0}
  .red__hub::after{content:"";position:absolute;left:50%;top:-44px;bottom:-44px;width:2px;z-index:-1;background:linear-gradient(var(--v),rgba(34,211,119,.15) 30%,rgba(34,211,119,.15) 70%,var(--v))}
  .dias{grid-template-columns:repeat(2,minmax(0,1fr))}
  .planes{grid-template-columns:minmax(0,1fr);max-width:460px;margin-inline:auto}
  .tres{grid-template-columns:minmax(0,1fr)}
  .captura__chip{display:none}
}
@media (max-width:600px){
  .barra__entrar{display:none}
  .barra__der .btn--o{display:none}
  .hero{padding-top:44px}
  .hero__btns .btn{width:100%}
  .captura{margin-top:44px;padding:6px;border-radius:16px}
  .captura img{aspect-ratio:4/5;border-radius:11px}
  .vista{padding:20px;min-height:340px}

  .dias,.cuatro{grid-template-columns:minmax(0,1fr)}
  .nodo__t small,.nodo__pronto,.nodo__vivo{display:none}
  .nodo__t b{white-space:normal;font-size:13px}
  .nodo--pronto{opacity:.6!important}
  .pie__grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
</style>
</head>
<body>
<header class="w barra">
  <div class="barra__in">
    <a class="marca" href="/">__MARCA__<span>Enlaza Studio</span></a>
    <nav aria-label="Secciones"><a href="#producto">Producto</a><a href="#canales">Canales</a><a href="#ia">Bot con IA</a><a href="#prueba">Prueba gratis</a><a href="#precios">Precios</a><a href="#dudas">Dudas</a></nav>
    <div class="barra__der"><a class="barra__entrar" href="/app/">Entrar</a><a class="btn btn--o" href="__WA__" target="_blank" rel="noopener">Hablar con nosotros</a><a class="btn btn--v" href="/app/#registro">Probar gratis</a></div>
  </div>
</header>

<main>
  <section class="w hero">
    <a class="insignia" href="#ia"><b>Nuevo</b>Bot con IA que contesta como tú __FLECHA__</a>
    <h1 class="h1-seo">Sistema para atender, cotizar y cobrar por WhatsApp en Panamá</h1>
    <p class="titular">Tus clientes están en WhatsApp.<br class="br-d"> <em>Que ninguno se te escape.</em></p>
    <p class="hero__sub">Enlaza junta tus chats, tu bot, tus cotizaciones y tus cobros en un solo panel, con el mismo número de siempre. Hecho para negocios en Panamá.</p>
    <div class="hero__btns">
      <a class="btn btn--o" href="__WA__" target="_blank" rel="noopener">__WAICO__ Hablar con nosotros</a>
      <a class="btn btn--v" href="/app/#registro">Probar 3 días gratis __FLECHA__</a>
    </div>
    <p class="hero__nota"><span><i>✓</i>Conexión oficial con WhatsApp Business</span><span><i>✓</i>Sin tarjeta para probar</span><span><i>✓</i>Sigues usando tu celular</span></p>
    <div class="captura">
      <img src="img/panel-conversaciones-1440.webp" srcset="img/panel-conversaciones-1440.webp 1440w, img/panel-conversaciones.webp 2880w" sizes="(max-width:1140px) 100vw, 1120px" width="1440" height="860" alt="Panel de Enlaza: lista de chats de WhatsApp, conversación con el bot y ficha del cliente con su cotización" fetchpriority="high">
      <div class="captura__tour"><p><b>Pruébalo tú mismo, sin crear cuenta</b>Abre el panel con datos de ejemplo y toca todo lo que quieras.</p><a href="/app/">Abrir la demostración __FLECHA__</a></div>
      <div class="captura__chip chip-a" aria-hidden="true"><span>__TARJETA__</span><span><b>Pago recibido</b><small>Ana G. pagó $85 por Yappy</small></span></div>
      <div class="captura__chip chip-b" aria-hidden="true"><span>__IAICO__</span><span><b>La IA respondió</b><small>«Sí, abrimos hasta las 7:00 p. m.»</small></span></div>
    </div>
  </section>

  <section class="w con" aria-label="Funciona con">
    <p>Funciona con lo que tu negocio ya usa</p>
    <ul><li>__WAICO__ WhatsApp Business</li><li><img class="con__yappy" src="img/yappy.webp" alt="Yappy" width="42" height="38"></li><li>Transferencia ACH</li><li>Efectivo</li><li>Tu página web</li></ul>
  </section>

  <section class="w sec" id="producto">
    <div class="pasos">
      <div class="pasos__izq">
        <span class="etiqueta">__CHAT__ Del chat al pago</span>
        <h2 style="margin-top:18px">Todo lo que pasa con un cliente, en un solo lugar</h2>
        <p>Los chats se pierden, las cotizaciones se olvidan y los cobros se atrasan. Enlaza ordena las tres cosas.</p>
        <div class="tabs" role="tablist" aria-label="Qué hace Enlaza">
          <button class="tab" role="tab" id="tab-0" aria-controls="vp-0" aria-selected="true" data-i="0"><b>Atiende: todos tus chats en una bandeja</b><span>Cada cliente con su ficha. El bot contesta lo de siempre, también de noche, y te pasa el chat cuando hace falta.</span></button>
          <button class="tab" role="tab" id="tab-1" aria-controls="vp-1" aria-selected="false" data-i="1"><b>Cotiza: con un botón para aceptar</b><span>La cotización llega a su WhatsApp lista para aprobar. Tú ves quién no ha respondido y le escribes a tiempo.</span></button>
          <button class="tab" role="tab" id="tab-2" aria-controls="vp-2" aria-selected="false" data-i="2"><b>Cobra: sin revisar capturas</b><span>Tus formas de pago con un toque y recordatorios amables. Sabes quién pagó y quién está por vencer.</span></button>
        </div>
      </div>
      <div class="vista">
        <div class="vista__p activa" id="vp-0" role="tabpanel" aria-labelledby="tab-0"><div class="mini">
          <div class="mini__cab"><b>Chats</b><span class="mini__canales" aria-label="Canales"><i class="cb" style="--g:#25d366" title="WhatsApp"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></i><i class="cb" style="--g:radial-gradient(circle at 30% 107%,#fdf497 0%,#fd5949 45%,#d6249f 60%,#285aeb 90%)" title="Instagram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg></i><i class="cb" style="--g:linear-gradient(45deg,#0099ff,#a033ff 60%,#ff5280 90%)" title="Messenger"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M.001 11.639C.001 4.949 5.241 0 12.001 0S24 4.95 24 11.639c0 6.689-5.24 11.638-12 11.638-1.21 0-2.38-.16-3.47-.46a.96.96 0 00-.64.05l-2.39 1.05a.96.96 0 01-1.35-.85l-.07-2.14a.97.97 0 00-.32-.68A11.39 11.389 0 01.002 11.64zm8.32-2.19l-3.52 5.6c-.35.53.32 1.139.82.75l3.79-2.87c.26-.2.6-.2.87 0l2.8 2.1c.84.63 2.04.4 2.6-.48l3.52-5.6c.35-.53-.32-1.13-.82-.75l-3.79 2.87c-.25.2-.6.2-.86 0l-2.8-2.1a1.8 1.8 0 00-2.61.48z"/></svg></i><i class="cb" style="--g:#26a5e4" title="Telegram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg></i><i class="cb" style="--g:linear-gradient(145deg,#a98bff,#6a3fe0)" title="Chat web"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z"/></svg></i></span><span class="chip chip--v">3 sin leer</span></div>
          <div class="fila fila--nueva"><span class="av2" style="background:#e08a4f">MR<i class="cb" style="--g:#25d366" title="WhatsApp"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></i></span><span><b>María Rodríguez</b><small>¿Hacen pedidos para el sábado?</small></span><span class="fila__der">9:41<i>2</i></span></div><div class="fila fila--nueva"><span class="av2" style="background:#4a7bd8">LP<i class="cb" style="--g:radial-gradient(circle at 30% 107%,#fdf497 0%,#fd5949 45%,#d6249f 60%,#285aeb 90%)" title="Instagram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg></i></span><span><b>Luis Pérez</b><small>Vi su post, ¿tienen el de chocolate?</small></span><span class="fila__der">9:30<i>1</i></span></div><div class="fila"><span class="av2" style="background:#0e8a56">AG<i class="cb" style="--g:linear-gradient(45deg,#0099ff,#a033ff 60%,#ff5280 90%)" title="Messenger"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M.001 11.639C.001 4.949 5.241 0 12.001 0S24 4.95 24 11.639c0 6.689-5.24 11.638-12 11.638-1.21 0-2.38-.16-3.47-.46a.96.96 0 00-.64.05l-2.39 1.05a.96.96 0 01-1.35-.85l-.07-2.14a.97.97 0 00-.32-.68A11.39 11.389 0 01.002 11.64zm8.32-2.19l-3.52 5.6c-.35.53.32 1.139.82.75l3.79-2.87c.26-.2.6-.2.87 0l2.8 2.1c.84.63 2.04.4 2.6-.48l3.52-5.6c.35-.53-.32-1.13-.82-.75l-3.79 2.87c-.25.2-.6.2-.86 0l-2.8-2.1a1.8 1.8 0 00-2.61.48z"/></svg></i></span><span><b>Ana González</b><small>Bot: Abrimos hasta las 7:00 p. m.</small></span><span class="fila__der">9:12</span></div><div class="fila"><span class="av2" style="background:#7a3fb8">CS<i class="cb" style="--g:#26a5e4" title="Telegram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg></i></span><span><b>Carlos Sáenz</b><small>¡Gracias! Ya pagué</small></span><span class="fila__der">ayer</span></div><div class="fila"><span class="av2" style="background:#b4436c">CL<i class="cb" style="--g:linear-gradient(145deg,#a98bff,#6a3fe0)" title="Chat web"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z"/></svg></i></span><span><b>Clínica Sonrisa</b><small>Bot: Te paso con alguien del equipo</small></span><span class="fila__der">ayer</span></div>
        </div></div>
        <div class="vista__p" id="vp-1" role="tabpanel" aria-labelledby="tab-1"><div class="mini">
          <div class="mini__cab"><b>Cotización #128</b><span class="chip chip--a">Esperando</span></div>
          <div class="cot">
            <div class="cot__lineas"><span>Pastel para 30 personas</span><span>$75.00</span></div>
            <div class="cot__lineas"><span>Entrega a domicilio</span><span>$10.00</span></div>
            <div class="cot__total"><span>Total</span><b>$85.00</b></div>
          </div>
          <div class="cot__btns"><span>Aceptar</span><span>Tengo dudas</span></div>
        </div></div>
        <div class="vista__p" id="vp-2" role="tabpanel" aria-labelledby="tab-2"><div class="mini">
          <div class="mini__cab"><b>Cobros</b><span>Hoy</span></div>
          <div class="fila"><span class="av2" style="background:#4a7bd8">LP</span><span><b>Luis Pérez</b><small>$230 · Yappy</small></span><span class="chip chip--v">Pagó</span></div>
          <div class="fila"><span class="av2" style="background:#0e8a56">AG</span><span><b>Ana González</b><small>$85 · transferencia</small></span><span class="chip chip--a">Revisar</span></div>
          <div class="fila"><span class="av2" style="background:#e08a4f">MR</span><span><b>María Rodríguez</b><small>$120</small></span><span class="chip chip--r">Vence hoy</span></div>
        </div></div>
      </div>
    </div>
  </section>

  <section class="w sec">
    <div class="partida">
      <div class="partida__vis">
        <div class="red" aria-label="Tus canales llegan a Enlaza y desde ahí cobras con tus formas de pago">
          <svg class="red__svg" viewBox="0 0 1100 480" aria-hidden="true"><defs><linearGradient id="red-gi" x1="0" x2="1"><stop offset="0" stop-color="#22d377" stop-opacity=".15"/><stop offset="1" stop-color="#5ff0a2" stop-opacity=".9"/></linearGradient><linearGradient id="red-gd" x1="0" x2="1"><stop offset="0" stop-color="#5ff0a2" stop-opacity=".9"/><stop offset="1" stop-color="#22d377" stop-opacity=".15"/></linearGradient><filter id="red-brillo" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g class="red__lineas"><path id="rl0" class="linea linea--si" data-i="0" pathLength="1" style="--d:0.25s" d="M240 60 C 360 60, 360 240, 470 240"/><path id="rl1" class="linea" data-i="1" pathLength="1" style="--d:0.33s" d="M240 132 C 360 132, 360 240, 470 240"/><path id="rl2" class="linea" data-i="2" pathLength="1" style="--d:0.41s" d="M240 204 C 360 204, 360 240, 470 240"/><path id="rl3" class="linea" data-i="3" pathLength="1" style="--d:0.49s" d="M240 276 C 360 276, 360 240, 470 240"/><path id="rl4" class="linea" data-i="4" pathLength="1" style="--d:0.57s" d="M240 348 C 360 348, 360 240, 470 240"/><path id="rl5" class="linea linea--si" data-i="5" pathLength="1" style="--d:0.65s" d="M240 420 C 360 420, 360 240, 470 240"/><path id="rl6" class="linea linea--si" data-i="6" pathLength="1" style="--d:0.80s" d="M630 240 C 740 240, 740 132, 862 132"/><path id="rl7" class="linea linea--si" data-i="7" pathLength="1" style="--d:0.88s" d="M630 240 C 740 240, 740 204, 862 204"/><path id="rl8" class="linea linea--si" data-i="8" pathLength="1" style="--d:0.96s" d="M630 240 C 740 240, 740 276, 862 276"/><path id="rl9" class="linea" data-i="9" pathLength="1" style="--d:1.04s" d="M630 240 C 740 240, 740 348, 862 348"/></g><g class="red__parts" filter="url(#red-brillo)"><circle class="part" r="3.2"><animateMotion dur="2.60s" begin="-0.00s" repeatCount="indefinite"><mpath href="#rl0"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="2.60s" begin="-1.30s" repeatCount="indefinite"><mpath href="#rl0"/></animateMotion></circle><circle class="part part--tenue" r="2.2"><animateMotion dur="2.95s" begin="-0.37s" repeatCount="indefinite"><mpath href="#rl1"/></animateMotion></circle><circle class="part part--tenue" r="2.2"><animateMotion dur="3.30s" begin="-0.74s" repeatCount="indefinite"><mpath href="#rl2"/></animateMotion></circle><circle class="part part--tenue" r="2.2"><animateMotion dur="2.60s" begin="-1.11s" repeatCount="indefinite"><mpath href="#rl3"/></animateMotion></circle><circle class="part part--tenue" r="2.2"><animateMotion dur="2.95s" begin="-1.48s" repeatCount="indefinite"><mpath href="#rl4"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="3.30s" begin="-1.85s" repeatCount="indefinite"><mpath href="#rl5"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="3.30s" begin="-3.50s" repeatCount="indefinite"><mpath href="#rl5"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="3.20s" begin="-2.22s" repeatCount="indefinite"><mpath href="#rl6"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="3.20s" begin="-3.82s" repeatCount="indefinite"><mpath href="#rl6"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="3.55s" begin="-2.59s" repeatCount="indefinite"><mpath href="#rl7"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="3.55s" begin="-4.19s" repeatCount="indefinite"><mpath href="#rl7"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="3.90s" begin="-2.96s" repeatCount="indefinite"><mpath href="#rl8"/></animateMotion></circle><circle class="part" r="3.2"><animateMotion dur="3.90s" begin="-4.56s" repeatCount="indefinite"><mpath href="#rl8"/></animateMotion></circle><circle class="part part--tenue" r="2.2"><animateMotion dur="3.20s" begin="-3.33s" repeatCount="indefinite"><mpath href="#rl9"/></animateMotion></circle></g></svg>
          <div class="red__grupo red__izq"><span class="red__lbl">Canales</span><div class="nodo nodo--si" data-i="0" style="--x:11.82%;--y:12.50%;--d:0.15s"><span class="nodo__ico" style="--g:#25d366"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></span><span class="nodo__t"><b>WhatsApp</b><small>Mensajes, fotos y notas de voz</small></span><i class="nodo__vivo" title="Disponible"></i></div><div class="nodo nodo--pronto" data-i="1" style="--x:11.82%;--y:27.50%;--d:0.23s"><span class="nodo__ico" style="--g:radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285aeb 90%)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg></span><span class="nodo__t"><b>Instagram</b><small>Mensajes directos</small></span><i class="nodo__pronto">Pronto</i></div><div class="nodo nodo--pronto" data-i="2" style="--x:11.82%;--y:42.50%;--d:0.31s"><span class="nodo__ico" style="--g:linear-gradient(45deg,#0099ff,#a033ff 60%,#ff5280 90%)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M.001 11.639C.001 4.949 5.241 0 12.001 0S24 4.95 24 11.639c0 6.689-5.24 11.638-12 11.638-1.21 0-2.38-.16-3.47-.46a.96.96 0 00-.64.05l-2.39 1.05a.96.96 0 01-1.35-.85l-.07-2.14a.97.97 0 00-.32-.68A11.39 11.389 0 01.002 11.64zm8.32-2.19l-3.52 5.6c-.35.53.32 1.139.82.75l3.79-2.87c.26-.2.6-.2.87 0l2.8 2.1c.84.63 2.04.4 2.6-.48l3.52-5.6c.35-.53-.32-1.13-.82-.75l-3.79 2.87c-.25.2-.6.2-.86 0l-2.8-2.1a1.8 1.8 0 00-2.61.48z"/></svg></span><span class="nodo__t"><b>Messenger</b><small>Tu página de Facebook</small></span><i class="nodo__pronto">Pronto</i></div><div class="nodo nodo--pronto" data-i="3" style="--x:11.82%;--y:57.50%;--d:0.39s"><span class="nodo__ico" style="--g:#26a5e4"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg></span><span class="nodo__t"><b>Telegram</b><small>Tu bot de Telegram</small></span><i class="nodo__pronto">Pronto</i></div><div class="nodo nodo--pronto" data-i="4" style="--x:11.82%;--y:72.50%;--d:0.47s"><span class="nodo__ico" style="--g:linear-gradient(145deg,#ffb74d,#e8721c)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg></span><span class="nodo__t"><b>Correo</b><small>Como un chat más</small></span><i class="nodo__pronto">Pronto</i></div><div class="nodo nodo--si" data-i="5" style="--x:11.82%;--y:87.50%;--d:0.55s"><span class="nodo__ico" style="--g:linear-gradient(145deg,#a98bff,#6a3fe0)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z"/><path d="M8 9.5h.01M12 9.5h.01M16 9.5h.01"/></svg></span><span class="nodo__t"><b>Chat web</b><small>Burbuja en tu página</small></span><i class="nodo__vivo" title="Disponible"></i></div></div>
          <div class="red__hub"><span class="red__onda"></span><span class="red__onda" style="animation-delay:1.5s"></span><span class="red__logo">__MARCA__</span><b>Enlaza</b><small>Bandeja · Bot con IA<br>Cotizaciones · Cobros</small></div>
          <div class="red__grupo red__der"><span class="red__lbl">Formas de pago</span><div class="nodo nodo--si" data-i="6" style="--x:88.18%;--y:27.50%;--d:0.70s"><span class="nodo__ico" style="--g:#fff"><img src="img/yappy.webp" alt="" width="28" height="25"></span><span class="nodo__t"><b>Yappy</b><small>Al número de tu negocio</small></span><i class="nodo__vivo" title="Disponible"></i></div><div class="nodo nodo--si" data-i="7" style="--x:88.18%;--y:42.50%;--d:0.78s"><span class="nodo__ico" style="--g:linear-gradient(145deg,#2fbf75,#0b6b43)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/></svg></span><span class="nodo__t"><b>Transferencia</b><small>ACH, con su comprobante</small></span><i class="nodo__vivo" title="Disponible"></i></div><div class="nodo nodo--si" data-i="8" style="--x:88.18%;--y:57.50%;--d:0.86s"><span class="nodo__ico" style="--g:linear-gradient(145deg,#4caf7a,#1f7a4c)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/></svg></span><span class="nodo__t"><b>Efectivo</b><small>Al entregar o en el local</small></span><i class="nodo__vivo" title="Disponible"></i></div><div class="nodo nodo--pronto" data-i="9" style="--x:88.18%;--y:72.50%;--d:0.94s"><span class="nodo__ico" style="--g:#fff"><svg viewBox="0 0 32 20" aria-hidden="true"><circle cx="11.5" cy="10" r="8" fill="#eb001b"/><circle cx="20.5" cy="10" r="8" fill="#f79e1b"/><path d="M16 3.4a8 8 0 0 1 0 13.2 8 8 0 0 1 0-13.2z" fill="#ff5f00"/></svg></span><span class="nodo__t"><b>Tarjeta</b><small>Visa y Mastercard</small></span><i class="nodo__pronto">Pronto</i></div></div>
        </div>
      </div>
      <div class="partida__txt">
        <div><span class="etiqueta">__CHAT__ Todo conectado</span>
        <h2>Tus canales y tus cobros, en un solo panel</h2></div>
        <div><p>Los mensajes de tus canales llegan a la misma bandeja, y desde ahí cobras con las formas de pago que ya usas. En WhatsApp, con la <b>coexistencia oficial de Meta</b>, tu celular sigue funcionando igual.</p>
        <ul class="lista"><li>No cambias de número ni pierdes clientes.</li><li>Varias personas atienden desde el mismo panel.</li><li>Cada cobro queda registrado: sabes quién pagó y cómo.</li></ul></div>
      </div>
    </div>
  </section>

  <section class="w sec" id="canales">
    <div class="sec__cab">
      <span class="etiqueta">__CHAT__ Canales</span>
      <h2>Todos tus canales, una sola bandeja</h2>
      <p>Empezamos por WhatsApp, que es donde están tus clientes en Panamá. Los demás canales llegan a la misma bandeja, con el mismo bot.</p>
    </div>
    <div class="canales">
      <div class="canal" style="--c:rgba(37,211,102,.3)"><div class="canal__cab"><span class="canal__ico" style="--g:#25d366"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></span><span class="estado estado--si">Disponible</span></div><h3>WhatsApp Business</h3><p>Conexión oficial de Meta, con tu mismo número y sin dejar tu celular.</p></div>
      <div class="canal" style="--c:rgba(225,48,108,.28)"><div class="canal__cab"><span class="canal__ico" style="--g:radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285aeb 90%)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Instagram</h3><p>Los mensajes directos de tu cuenta de empresa, junto a tus chats de WhatsApp.</p></div>
      <div class="canal" style="--c:rgba(0,132,255,.28)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(45deg,#0099ff,#a033ff 60%,#ff5280 90%)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M.001 11.639C.001 4.949 5.241 0 12.001 0S24 4.95 24 11.639c0 6.689-5.24 11.638-12 11.638-1.21 0-2.38-.16-3.47-.46a.96.96 0 00-.64.05l-2.39 1.05a.96.96 0 01-1.35-.85l-.07-2.14a.97.97 0 00-.32-.68A11.39 11.389 0 01.002 11.64zm8.32-2.19l-3.52 5.6c-.35.53.32 1.139.82.75l3.79-2.87c.26-.2.6-.2.87 0l2.8 2.1c.84.63 2.04.4 2.6-.48l3.52-5.6c.35-.53-.32-1.13-.82-.75l-3.79 2.87c-.25.2-.6.2-.86 0l-2.8-2.1a1.8 1.8 0 00-2.61.48z"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Facebook Messenger</h3><p>Lo que te escriben a tu página de Facebook, con respuesta del bot.</p></div>
      <div class="canal" style="--c:rgba(42,171,238,.28)"><div class="canal__cab"><span class="canal__ico" style="--g:#26a5e4"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Telegram</h3><p>Tu bot de Telegram atendido desde la misma bandeja.</p></div>
      <div class="canal" style="--c:rgba(255,183,77,.22)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(145deg,#ffb74d,#e8721c)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Correo</h3><p>Los correos de tus clientes como un chat más, con su ficha y su historial.</p></div>
      <div class="canal" style="--c:rgba(139,108,255,.28)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(145deg,#a98bff,#6a3fe0)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z"/><path d="M8 9.5h.01M12 9.5h.01M16 9.5h.01"/></svg></span><span class="estado estado--si">Disponible</span></div><h3>Chat de tu página web</h3><p>Pegas una sola línea en tu página y los mensajes caen directo en tu bandeja, con respuesta del bot.</p></div>
    </div>
  </section>

  <section class="w sec" id="ia">
    <div class="ia">
      <div class="sec__cab">
        <span class="etiqueta etiqueta--vio">__IAICO__ Bot con IA</span>
        <h2>Un bot que entiende como escriben tus clientes</h2>
        <p>Contesta con la información de tu negocio, a cualquier hora, y te pasa el chat cuando el cliente quiere hablar con una persona. Pruébalo aquí mismo.</p>
      </div>
      <div class="ia__grid">
        <div class="modo-card" data-card="menu"><h3>Bot con menú</h3><dl>
          <div><dt>Cómo contesta</dt><dd>El cliente toca un botón y recibe lo que tú escribiste.</dd></div>
          <div><dt>Va mejor si</dt><dd>Te preguntan siempre lo mismo: precios, horario, ubicación.</dd></div>
          <div><dt>Plan</dt><dd>Todos los planes.</dd></div></dl></div>
        <div class="tel" aria-label="Ejemplo de conversación con el bot de una panadería">
          <span class="tel__btn tel__btn--accion"></span><span class="tel__btn tel__btn--mas"></span><span class="tel__btn tel__btn--menos"></span><span class="tel__btn tel__btn--lado"></span>
          <div class="tel__bisel"><div class="tel__pant">
            <div class="tel__estado"><b>9:41</b><span class="tel__isla"><i></i></span><span class="tel__iconos">__ESTADO__</span></div>
            <div class="tel__cab"><span class="tel__volver">__CHEVRON__<em>12</em></span><span class="tel__av">LE</span><span class="tel__nom"><b>Panadería La Espiga</b><small>Cuenta de empresa</small></span><span class="tel__acc">__VIDEO____LLAMADA__</span></div>
            <div class="hilo" id="hilo" aria-live="polite"></div>
            <div class="ops" id="ops"></div>
            <div class="escribe"><span class="escribe__mas">+</span><span class="escribe__campo" id="campo">Mensaje</span><span class="escribe__ico">__CAMARA__</span><span class="escribe__ico">__MICRO__</span></div>
          </div></div>
          <div class="modo" role="group" aria-label="Probar el bot"><span>Prueba el bot</span><button type="button" data-modo="menu" aria-pressed="true">Con menú</button><button type="button" data-modo="ia" aria-pressed="false">Con IA</button></div>
        </div>
        <div class="modo-card" data-card="ia"><h3>Bot con IA <small>Nuevo</small></h3><dl>
          <div><dt>Cómo contesta</dt><dd>Lee lo que escribe el cliente, como lo escriba, y contesta con la información de tu negocio.</dd></div>
          <div><dt>Va mejor si</dt><dd>Cada cliente pregunta distinto y quieres que suene como tú.</dd></div>
          <div><dt>Plan</dt><dd>Negocio y Acompañado.</dd></div></dl></div>
      </div>
      <div class="tres">
        <div><h3>__CHAT__ Entiende como escriben</h3><p>Con faltas, sin tildes o en pocas palabras: entiende la pregunta y contesta claro.</p></div>
        <div><h3>__ESCUDO__ Solo dice lo que le enseñas</h3><p>Usa tus precios, horarios y servicios. Si no sabe algo, lo dice en vez de inventar.</p></div>
        <div><h3>__MANO__ Te pasa el chat</h3><p>Cuando el cliente pide una persona o va a comprar, te avisa y tú sigues la conversación.</p></div>
      </div>
    </div>
  </section>

  <section class="w sec" id="prueba">
    <div class="sec__cab">
      <span class="etiqueta">__DOC__ Prueba gratis</span>
      <h2>Pruébalo 3 días con clientes de verdad</h2>
      <p>Los días empiezan a contar cuando conectas tu WhatsApp, no cuando creas la cuenta.</p>
    </div>
    <div class="dias">
      <div class="dia"><span class="dia__n">Día</span><b>1</b><h3>Arma tu bot</h3><p>Conectas tu WhatsApp, escribes tu saludo y tus respuestas.</p></div>
      <div class="dia"><span class="dia__n">Día</span><b>2</b><h3>Atiende</h3><p>Los chats llegan a tu bandeja y mandas tus primeras cotizaciones.</p></div>
      <div class="dia"><span class="dia__n">Día</span><b>3</b><h3>Mira el resultado</h3><p>Cuántos clientes atendiste, cotizaste y cobraste.</p></div>
      <div class="dia dia--fin"><span class="dia__n">Después</span><b>Tú decides</b><p>Eliges plan y sigues igual. Si no, tu cuenta se pausa y tus datos quedan guardados.</p></div>
    </div>
  </section>

  <section class="w sec" id="precios">
    <div class="sec__cab">
      <span class="etiqueta">__TARJETA__ Precios</span>
      <h2>Un precio fijo al mes, sin contratos</h2>
      <p>Precios en dólares. Aparte, Meta cobra los mensajes de WhatsApp directo a tu negocio: no es otra mensualidad.</p>
    </div>
    <div class="planes">
      <div class="plan"><h3>Inicial</h3><p>Para empezar a ordenar tus chats.</p><div class="plan__precio">$19<small>/mes</small></div>
        <ul><li>Bandeja de WhatsApp</li><li>Bot con menú</li><li>Cotizaciones y cobros</li><li class="no">Bot con IA</li><li class="no">Recordatorios de pago</li></ul>
        <a class="btn btn--o" href="/app/#registro">Probar gratis</a></div>
      <div class="plan plan--dest"><span class="plan__tag">Recomendado</span><h3>Negocio</h3><p>Para que el bot venda y cobre por ti.</p><div class="plan__precio">$35<small>/mes</small></div>
        <ul><li>Todo lo de Inicial</li><li>Bot con IA</li><li>Recordatorios de pago</li></ul>
        <a class="btn btn--v" href="/app/#registro">Probar gratis</a></div>
      <div class="plan"><h3>Acompañado</h3><p>Te lo dejamos todo armado.</p><div class="plan__precio">$59<small>/mes</small></div>
        <ul><li>Todo lo de Negocio</li><li>Te dejamos todo armado: bot, textos y cobros</li></ul>
        <a class="btn btn--o" href="/app/#registro">Probar gratis</a></div>
    </div>
    <p class="nota">WhatsApp cobra aparte algunos mensajes según la tarifa de Meta. Ese cobro lo pagas directo a Meta.</p>
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>Por qué Enlaza</h2></div>
    <div class="cuatro">
      <div class="razon"><span>__PIN__</span><h3>Hecho en Panamá</h3><p>Yappy, ACH, precios en dólares y soporte en tu horario. Pensado para negocios de aquí.</p></div>
      <div class="razon"><span>__ESCUDO__</span><h3>Conexión oficial</h3><p>Usamos la plataforma oficial de WhatsApp Business de Meta. Nada de trucos que bloquean tu número.</p></div>
      <div class="razon"><span>__OIDO__</span><h3>Te ayuda una persona</h3><p>Si te trabas, nos escribes por WhatsApp y te contesta alguien del equipo, no un robot.</p></div>
      <div class="razon"><span>__LLAVE__</span><h3>Tus datos son tuyos</h3><p>Cada negocio ve solo lo suyo. Puedes pedir tus datos o borrarlos cuando quieras.</p></div>
    </div>
  </section>

  <section class="w sec" id="dudas">
    <div class="sec__cab"><h2>Preguntas frecuentes</h2></div>
    <div class="faq">
      <details open><summary>¿Necesito tarjeta para probar?</summary><p>No. Creas tu cuenta con tu correo y empiezas.</p></details>
      <details><summary>¿Sigo usando WhatsApp en mi celular?</summary><p>Sí. Con la coexistencia de Meta sigues con tu WhatsApp Business de siempre y el sistema trabaja a la par.</p></details>
      <details><summary>¿La IA puede inventar cosas?</summary><p>Solo contesta con la información que tú le das. Si no sabe algo, lo dice y te pasa el chat.</p></details>
      <details><summary>¿Tengo que saber de tecnología?</summary><p>No. Todo se arma con textos simples y, si te trabas, te ayudamos por WhatsApp.</p></details>
      <details><summary>¿Cuánto cobra WhatsApp?</summary><p>Meta cobra aparte y directo a tu negocio: no es una mensualidad, se paga por mensaje. Responder a quien te escribió en las últimas 24 horas es gratis hasta 1.000 mensajes al mes por número; pasados esos, y en los que tú inicias, se paga la tarifa de Meta. Deja una tarjeta en tu cuenta de Meta: sin ella, después de los 1.000 las respuestas no se entregan.</p></details>
      <details><summary>¿Mis datos son míos?</summary><p>Sí. Cada negocio ve solo lo suyo y puedes pedir tus datos o borrarlos cuando quieras.</p></details>
    </div>
  </section>
</main>

<section class="w fin">
  <h2>Pruébalo 3 días. Si no te sirve, no pagas.</h2>
  <p>O escríbenos al +507 6552-3134 y te lo mostramos.</p>
  <div class="hero__btns"><a class="btn btn--o" href="__WA__" target="_blank" rel="noopener">__WAICO__ Hablar con nosotros</a><a class="btn btn--v" href="/app/#registro">Crear mi cuenta __FLECHA__</a></div>
</section>

<footer class="pie">
  <div class="w">
    <div class="pie__grid">
      <div class="pie__marca"><a class="marca" href="/">__MARCA__<span>Enlaza Studio</span></a><p>Chats, bot, cotizaciones y cobros por WhatsApp para negocios en Panamá.</p></div>
      <div><h4>Producto</h4><ul><li><a href="crm-whatsapp/">CRM para WhatsApp</a></li><li><a href="chatbot-whatsapp/">Chatbot</a></li><li><a href="cobros-por-whatsapp/">Cobros</a></li><li><a href="respuestas-automaticas-whatsapp/">Respuestas automáticas</a></li><li><a href="whatsapp-varios-usuarios/">Varios usuarios</a></li></ul></div>
      <div><h4>Para tu negocio</h4><ul><li><a href="sistema-para-restaurantes/">Restaurantes</a></li><li><a href="sistema-para-clinicas/">Clínicas</a></li><li><a href="sistema-para-talleres/">Talleres</a></li><li><a href="sistema-para-salones-de-belleza/">Salones de belleza</a></li><li><a href="sistema-para-mudanzas/">Mudanzas</a></li></ul></div>
      <div><h4>Guías</h4><ul><li><a href="guias/coexistencia-whatsapp-business-api/">Coexistencia</a></li><li><a href="guias/precio-whatsapp-business-api-panama/">Precio de la API</a></li><li><a href="guias/cotizacion-por-whatsapp/">Cotizar por WhatsApp</a></li><li><a href="guias/">Todas las guías</a></li></ul></div>
      <div><h4>Enlaza</h4><ul><li><a href="como-trabajamos/">Cómo trabajamos</a></li><li><a href="paginas-web-panama/">Páginas web</a></li><li><a href="contacto/">Contacto</a></li><li><a href="privacidad/">Privacidad</a></li><li><a href="terminos/">Condiciones</a></li></ul></div>
    </div>
    <div class="pie__abajo"><span>__WAICO__ Conexión oficial con WhatsApp Business</span><span>© 2026 Enlaza Studio · Hecho en Panamá</span></div>
  </div>
</footer>

<script>
{
  // pestañas Atiende / Cotiza / Cobra: se tocan o cambian solas cada 7 s
  const tabs = [...document.querySelectorAll('.tab')], ps = [...document.querySelectorAll('.vista__p')];
  let i = 0, auto = null;
  const ver = n => { i = n; tabs.forEach((t, k) => t.setAttribute('aria-selected', String(k === n))); ps.forEach((p, k) => p.classList.toggle('activa', k === n)); };
  const girar = () => { clearInterval(auto); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) auto = setInterval(() => ver((i + 1) % tabs.length), 7000); };
  tabs.forEach((t, k) => t.addEventListener('click', () => { ver(k); girar(); }));
  girar();
}
{
  // red de canales: se enciende al llegar a la vista; al pasar sobre un nodo se ilumina su conexión
  const red = document.querySelector('.red');
  if (red) {
    const svg = red.querySelector('svg');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { red.classList.add('vivo'); svg && svg.pauseAnimations && svg.pauseAnimations(); }
    else if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { red.classList.add('vivo'); io.disconnect(); } }, { threshold: .25 }); io.observe(red); }
    else red.classList.add('vivo');
    red.querySelectorAll('.nodo').forEach(n => {
      const l = red.querySelector('.linea[data-i="' + n.dataset.i + '"]');
      n.addEventListener('mouseenter', () => { l && l.classList.add('activa'); n.classList.add('activo'); });
      n.addEventListener('mouseleave', () => { l && l.classList.remove('activa'); n.classList.remove('activo'); });
    });
  }
}
{
  // menú: flotante al bajar
  const barra = document.querySelector('.barra');
  const ver = () => barra.classList.toggle('barra--flota', scrollY > 24);
  addEventListener('scroll', ver, { passive: true }); ver();
}
__SCRIPT_BOT__
</script>
__CHAT_WEB__</body>
</html>
'''


def _chat_web(cfg):
    """La burbuja del chat de Enlaza (la misma que usan los clientes en sus páginas). Sin clave, nada."""
    c = cfg.get("chat_web") or {}
    if not c.get("clave"):
        return ""
    return f'<script src="{cfg["dominio"]}w.js?c={c["clave"]}" data-texto="¿Dudas? Escríbenos aquí" async></script>\n'


def pagina(cfg, wa_link, noindex=False):
    T = __import__("textos3").ES.copy()
    T["descripcion"] = ("Sistema para negocios en Panamá que atienden por WhatsApp: bandeja de chats, bot con menú o con IA, "
                        "cotizaciones y cobros con botones. Pruébalo 3 días gratis.")
    d = cfg["dominio"]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "ProfessionalService", "@id": d + "#empresa", "name": "Enlaza Studio", "alternateName": ["EnlazaStudio", "Enlaza"], "url": d,
         "slogan": T["eslogan"], "description": T["descripcion"], "areaServed": {"@type": "Country", "name": "Panamá"},
         "telephone": "+" + cfg["whatsapp"], "email": "hola@enlazastudio.com", "image": d + "img/compartir-2.jpg", "logo": d + "img/icono-512.png",
         "priceRange": "$$", "address": {"@type": "PostalAddress", "addressLocality": "Ciudad de Panamá", "addressCountry": "PA"}},
        {"@type": "WebSite", "name": "Enlaza Studio", "alternateName": ["EnlazaStudio", "Enlaza", "enlazastudio.com"], "url": d, "inLanguage": ["es", "en"]}]}
    head = inicio._head(T, cfg, "", ld)
    head = "\n".join(l for l in head.split("\n") if "css/v3.css" not in l and l.strip() != "</head>")
    head = head.replace('<meta name="theme-color"', '<meta name="x-theme-old"') + '\n  <meta name="theme-color" content="#050807">'
    if noindex:
        head += '\n  <meta name="robots" content="noindex">'
    wa = wa_link("Hola Enlaza Studio, quiero saber más del sistema para mi negocio.")
    out = (HTML.replace("__HEAD__", head + "\n").replace("__TEL_CSS__", _TEL_CSS).replace("__SCRIPT_BOT__", _SCRIPT_BOT)
           .replace("__ESTADO__", inicio._ICONOS_ESTADO).replace("__CHEVRON__", inicio._CHEVRON).replace("__VIDEO__", inicio._VIDEO)
           .replace("__LLAMADA__", inicio._LLAMADA).replace("__CAMARA__", inicio._CAMARA).replace("__MICRO__", inicio._MICRO)
           .replace("__MARCA__", inicio.MARCA).replace("__FLECHA__", I["flecha"]).replace("__WAICO__", I["wa"]).replace("__WA__", wa)
           .replace("__CHAT__", _ICO["chat"]).replace("__DOC__", _ICO["doc"]).replace("__TARJETA__", _ICO["tarjeta"]).replace("__IAICO__", _ICO["ia"])
           .replace("__OIDO__", _ICO["oido"]).replace("__ESCUDO__", _ICO["escudo"]).replace("__PIN__", _ICO["pin"]).replace("__LLAVE__", _ICO["llave"])
           .replace("__MANO__", _ICO["mano"]).replace("__CEL__", _ICO["cel"]).replace("__PANEL__", _ICO["panel"])
           .replace("__CHAT_WEB__", _chat_web(cfg)))
    import re
    faltan = re.findall(r"__[A-Z_]+__", out)
    assert not faltan, faltan
    return out
