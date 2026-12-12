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

_ICO = {
    "chat": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>',
    "doc": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h7l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z"/><path d="M14 3.5V8h4.5"/><path d="m9 14 2 2 4-4"/></svg>',
    "tarjeta": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="13" rx="3"/><path d="M2.5 10.5h19M6.5 15h3"/></svg>',
    "ia": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>',
    "oido": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 16 0v4a3 3 0 0 1-3 3h-1v-6h4M4 13h4v6H7a3 3 0 0 1-3-3z"/></svg>',
    "escudo": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/></svg>',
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
.hero::before{content:"";position:absolute;inset:-120px 0 auto;height:900px;z-index:-1;pointer-events:none;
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
.partida{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);border-radius:28px;overflow:hidden;background:var(--sup);box-shadow:0 0 0 1px var(--linea)}
.partida__vis{position:relative;min-height:440px;display:grid;place-items:center;padding:40px;background:radial-gradient(ellipse 80% 70% at 30% 30%,rgba(34,211,119,.28),transparent 70%),linear-gradient(160deg,#0f2a1f,#08130f)}
.sync{display:grid;grid-template-columns:auto auto auto;align-items:center;gap:18px}
.sync__caja{display:grid;justify-items:center;gap:10px;width:150px;padding:22px 14px;border-radius:20px;background:rgba(255,255,255,.06);border:1px solid var(--linea2);text-align:center;font-size:14px;font-weight:600}
.sync__caja small{font-weight:400;color:var(--t2);font-size:12.5px}
.sync__caja span{width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(145deg,#2fbf75,#0b6b43);color:#fff}
.sync__caja span svg{width:26px;height:26px}
.sync__caja--p span{background:linear-gradient(145deg,#5aa2ff,#1a5fd6)}
.sync__ida{display:grid;gap:8px;color:var(--v)}
.sync__ida i{display:block;width:56px;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--v),transparent);background-size:200% 100%;animation:pasa 1.8s linear infinite}
.sync__ida i+i{animation-direction:reverse}
@keyframes pasa{to{background-position:-200% 0}}
.partida__txt{padding:clamp(32px,4.5vw,60px);display:flex;flex-direction:column;justify-content:center;background:radial-gradient(ellipse 70% 60% at 100% 0%,rgba(34,211,119,.12),transparent 70%)}
.partida__txt h2{font-size:clamp(30px,3.4vw,44px);margin-top:20px}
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
.ia__grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,400px) minmax(0,1fr);gap:32px;align-items:center;margin-top:48px}
.modo-card{padding:22px;border-radius:20px;background:rgba(255,255,255,.035);border:1px solid var(--linea)}
.modo-card h3{font-size:20px;display:flex;align-items:center;gap:10px}
.modo-card h3 small{font-size:11px;font-weight:700;letter-spacing:.02em;padding:2px 8px;border-radius:999px;background:var(--vio);color:#fff}
.modo-card dl{margin-top:14px;display:grid;gap:12px}
.modo-card dt{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)}
.modo-card dd{margin:2px 0 0;color:var(--t2);font-size:15px}
.ia .tel{padding-top:58px}
.ia .tel__bisel{box-shadow:inset 0 0 0 1.5px #4a514d,inset 0 0 0 4px #1d2220,0 0 0 2px #7d8781,0 0 0 3.5px #2b302d,0 0 90px -10px rgba(139,108,255,.45)}
.ia .tel__pant{height:560px;border-radius:50px}
.ia .tel__bisel{border-radius:62px;padding:13px}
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

__TEL_CSS__
@media (prefers-reduced-motion:reduce){.chip-a,.chip-b,.sync__ida i{animation:none}.vista__p{animation:none}html{scroll-behavior:auto}}
@media (max-width:1100px){
  .barra nav{display:none}
  .ia__grid{grid-template-columns:minmax(0,1fr);justify-items:center}
  .ia__grid .tel{order:-1;width:min(400px,100%)}
  .ia__grid .modo-card{width:100%;max-width:560px}
  .cuatro{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pie__grid{grid-template-columns:repeat(3,minmax(0,1fr))}
  .pie__marca{grid-column:1/-1}
  .chip-a{left:8px}.chip-b{right:8px}
}
@media (max-width:860px){
  .pasos,.partida{grid-template-columns:minmax(0,1fr)}
  .partida__vis{min-height:300px}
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
  .sync{grid-template-columns:minmax(0,1fr);justify-items:center}
  .sync__ida{transform:rotate(90deg)}
  .dias,.cuatro{grid-template-columns:minmax(0,1fr)}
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
    <p class="titular">Tus clientes están en WhatsApp. <em>Que ninguno se te escape.</em></p>
    <p class="hero__sub">Enlaza junta tus chats, tu bot, tus cotizaciones y tus cobros en un solo panel, con el mismo número de siempre. Hecho para negocios en Panamá.</p>
    <div class="hero__btns">
      <a class="btn btn--o" href="__WA__" target="_blank" rel="noopener">__WAICO__ Hablar con nosotros</a>
      <a class="btn btn--v" href="/app/#registro">Probar 3 días gratis __FLECHA__</a>
    </div>
    <p class="hero__nota"><span><i>✓</i>Conexión oficial con WhatsApp Business</span><span><i>✓</i>Sin tarjeta para probar</span><span><i>✓</i>Sigues usando tu celular</span></p>
    <div class="captura">
      <img src="img/panel-conversaciones-1440.webp" srcset="img/panel-conversaciones-1440.webp 1440w, img/panel-conversaciones.webp 2880w" sizes="(max-width:1140px) 100vw, 1120px" width="1440" height="860" alt="Panel de Enlaza: lista de chats de WhatsApp, conversación con el bot y ficha del cliente con su cotización" fetchpriority="high">
      <div class="captura__chip chip-a" aria-hidden="true"><span>__TARJETA__</span><span><b>Pago recibido</b><small>Ana G. pagó $85 por Yappy</small></span></div>
      <div class="captura__chip chip-b" aria-hidden="true"><span>__IAICO__</span><span><b>La IA respondió</b><small>«Sí, abrimos hasta las 7:00 p. m.»</small></span></div>
    </div>
  </section>

  <section class="w con" aria-label="Funciona con">
    <p>Funciona con lo que tu negocio ya usa</p>
    <ul><li>__WAICO__ WhatsApp Business</li><li>Yappy</li><li>Transferencia ACH</li><li>Efectivo</li><li>Tu página web</li></ul>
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
          <div class="mini__cab"><b>Chats</b><span class="chip chip--v">3 sin leer</span></div>
          <div class="fila fila--nueva"><span class="av2" style="background:#e08a4f">MR</span><span><b>María Rodríguez</b><small>¿Hacen pedidos para el sábado?</small></span><span class="fila__der">9:41<i>2</i></span></div>
          <div class="fila"><span class="av2" style="background:#4a7bd8">LP</span><span><b>Luis Pérez</b><small>Bot: Abrimos hasta las 7:00 p. m.</small></span><span class="fila__der">9:12</span></div>
          <div class="fila"><span class="av2" style="background:#0e8a56">AG</span><span><b>Ana González</b><small>¡Gracias! Ya pagué</small></span><span class="fila__der">ayer</span></div>
          <div class="fila"><span class="av2" style="background:#7a3fb8">CS</span><span><b>Clínica Sonrisa</b><small>Bot: Te paso con alguien del equipo</small></span><span class="fila__der">ayer</span></div>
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
      <div class="partida__vis" aria-hidden="true">
        <div class="sync">
          <div class="sync__caja"><span>__CEL__</span>WhatsApp Business<small>en tu celular</small></div>
          <div class="sync__ida"><i></i><i></i></div>
          <div class="sync__caja sync__caja--p"><span>__PANEL__</span>Panel de Enlaza<small>para todo el equipo</small></div>
        </div>
      </div>
      <div class="partida__txt">
        <span class="etiqueta">__WAICO__ Tu mismo número</span>
        <h2>Sigues usando WhatsApp en tu celular</h2>
        <p>Con la <b>coexistencia oficial de Meta</b>, conectas el número que ya tienes. Tus contactos y tus chats se quedan, y lo que contestas en el celular también se ve en el panel.</p>
        <ul class="lista"><li>No cambias de número ni pierdes clientes.</li><li>Varias personas atienden el mismo WhatsApp.</li><li>Se conecta en minutos, escaneando un código QR.</li></ul>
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
      <div class="canal" style="--c:rgba(37,211,102,.3)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(145deg,#3be07f,#128c4b)">__WAICO__</span><span class="estado estado--si">Disponible</span></div><h3>WhatsApp Business</h3><p>Conexión oficial de Meta, con tu mismo número y sin dejar tu celular.</p></div>
      <div class="canal" style="--c:rgba(225,48,108,.28)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(145deg,#feda75,#d62976 45%,#4f5bd5)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Instagram</h3><p>Los mensajes directos de tu cuenta de empresa, junto a tus chats de WhatsApp.</p></div>
      <div class="canal" style="--c:rgba(0,132,255,.28)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(145deg,#00b2ff,#7a3cff)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5c-5.4 0-9.5 3.9-9.5 9 0 2.8 1.3 5.2 3.4 6.9V22l3.2-1.8c.9.2 1.9.4 2.9.4 5.4 0 9.5-3.9 9.5-9s-4.1-9.1-9.5-9.1Zm1 12.1-2.4-2.6-4.7 2.6 5.2-5.5 2.5 2.6 4.6-2.6z"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Facebook Messenger</h3><p>Lo que te escriben a tu página de Facebook, con respuesta del bot.</p></div>
      <div class="canal" style="--c:rgba(42,171,238,.28)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(145deg,#37bbfe,#1a8ad5)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.4 4.2 2.9 11.3c-1.1.4-1.1 1.4-.2 1.7l4.7 1.5 1.8 5.6c.2.6 1 .8 1.5.3l2.6-2.4 4.8 3.5c.7.5 1.6.1 1.8-.8l3.1-14.7c.2-1-.5-1.6-1.6-1.8ZM9.6 14.5l-.4 4-1.4-4.6 9.9-6.3z"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Telegram</h3><p>Tu bot de Telegram atendido desde la misma bandeja.</p></div>
      <div class="canal" style="--c:rgba(255,183,77,.22)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(145deg,#ffb74d,#e8721c)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Correo</h3><p>Los correos de tus clientes como un chat más, con su ficha y su historial.</p></div>
      <div class="canal" style="--c:rgba(139,108,255,.28)"><div class="canal__cab"><span class="canal__ico" style="--g:linear-gradient(145deg,#a98bff,#6a3fe0)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9S14.5 18.4 12 21c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/></svg></span><span class="estado estado--pronto">Próximamente</span></div><h3>Chat de tu página web</h3><p>Una burbuja de chat en tu página que cae directo en tu bandeja.</p></div>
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
        <div class="modo-card"><h3>Bot con menú</h3><dl>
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
        <div class="modo-card"><h3>Bot con IA <small>Nuevo</small></h3><dl>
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
      <p>Precios en dólares, más ITBMS.</p>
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
      <details><summary>¿Cuánto cobra WhatsApp?</summary><p>Contestar a un cliente que te escribió es gratis durante 24 horas. Algunos mensajes que tú inicias tienen costo según la tarifa de Meta, y se pagan directo a Meta.</p></details>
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
      <div><h4>Enlaza</h4><ul><li><a href="como-trabajamos/">Cómo trabajamos</a></li><li><a href="paginas-web-panama/">Páginas web</a></li><li><a href="contacto/">Contacto</a></li><li><a href="privacidad/">Privacidad</a></li></ul></div>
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
__SCRIPT_BOT__
</script>
</body>
</html>
'''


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
           .replace("__MANO__", _ICO["mano"]).replace("__CEL__", _ICO["cel"]).replace("__PANEL__", _ICO["panel"]))
    import re
    faltan = re.findall(r"__[A-Z_]+__", out)
    assert not faltan, faltan
    return out
