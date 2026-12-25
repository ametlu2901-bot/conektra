"""Portada de enlazastudio.com (español): la página entera es una conversación.

Cada sección empieza con la pregunta que haría un cliente, como burbuja de chat, y el negocio contesta.
Arriba, un iPhone que el visitante puede tocar: bot con menú o bot con IA, y al lado lo que pasa en el panel.
Estilos y script van en la misma página (no usa css/v3.css). La cabecera SEO es la misma de antes (inicio._head).
La genera build.py; la versión en inglés sigue con inicio.py.
"""
import json
import os

import inicio
import textos3
from iconos import I

HTML = r'''__HEAD__<style>
/* VOICE  occasion: la portada de un producto panameño, segura y cercana
   IDEA   la página es un chat de WhatsApp: cada sección es la pregunta del cliente y la respuesta del negocio
   PICTURE un celular grande con el bot funcionando; el visitante lo toca (menú) o lo ve escribir (IA)
   COLOUR blanco, tinta #0c1a14, verde Enlaza #0b6b43 en campos completos, menta #e4f3ea, acento coral #ff5a36
   TYPE   Geist 700 para títulos, Geist 400 para texto
   LAYOUT laptop: banda verde con título a la izquierda y celular a la derecha; teléfono: título, celular, botones */
:root{color-scheme:light;--bg:#fff;--ink:#0c1a14;--ink2:#46534d;--line:#dfe6e2;--green:#0b6b43;--green2:#0e8a56;--deep:#06462b;--mint:#e4f3ea;--coral:#ff5a36;--chat:#efeae2}
*{box-sizing:border-box;min-width:0;margin:0}
body{background:var(--bg);color:var(--ink);font:16px/1.55 Geist,system-ui,sans-serif;overflow-x:clip;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
svg{width:1em;height:1em;flex:none}
.w{width:min(1200px,100% - 32px);margin-inline:auto}
h1,h2,h3{font-weight:700;letter-spacing:-.025em;line-height:1.05}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 22px;border-radius:999px;font-weight:600;font-size:16px;border:1.5px solid transparent;transition:transform .15s,background .15s}
.btn:hover{transform:translateY(-1px)}
.btn:focus-visible,.op:focus-visible,.modo button:focus-visible{outline:3px solid var(--coral);outline-offset:2px}
.btn--blanco{background:#fff;color:var(--deep)}
.btn--borde{border-color:rgba(255,255,255,.45);color:#fff}
.btn--borde:hover{background:rgba(255,255,255,.08)}
.btn--verde{background:var(--green);color:#fff}
.btn--verde:hover{background:var(--deep)}

/* cabecera sobre la banda verde */
.top{position:relative;overflow:hidden;color:#fff;background-color:var(--green);background-image:radial-gradient(ellipse 520px 420px at 76% 78%,rgba(126,231,170,.32),transparent 70%),radial-gradient(ellipse 700px 500px at 8% 0%,rgba(4,52,31,.55),transparent 70%),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='%23ffffff' stroke-opacity='.07' stroke-width='1.6'%3E%3Cpath d='M14 18h30a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8H26l-8 7v-7h-4a8 8 0 0 1-8-8V26a8 8 0 0 1 8-8z'/%3E%3Cpath d='M76 72h26a7 7 0 0 1 7 7v10a7 7 0 0 1-7 7h-2v6l-7-6H76a7 7 0 0 1-7-7V79a7 7 0 0 1 7-7z'/%3E%3Ccircle cx='92' cy='26' r='5'/%3E%3Cpath d='M22 86l6 6 12-12'/%3E%3C/g%3E%3C/svg%3E");background-size:auto,auto,120px 120px}
.top>*{position:relative}
.nav{display:flex;align-items:center;justify-content:space-between;height:68px;gap:16px}
.marca{display:flex;align-items:center;gap:10px;font-weight:700;font-size:17px}
.marca svg{width:28px;height:28px}
.nav nav{display:flex;gap:26px;font-size:15px;opacity:.85}
.nav nav a:hover{opacity:1;text-decoration:underline;text-underline-offset:4px}
.nav__der{display:flex;gap:16px;align-items:center;font-size:15px}
.nav__der .btn{min-height:40px;padding:0 18px;font-size:15px}

/* portada */
.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,400px) minmax(0,220px);gap:40px;align-items:end;padding:48px 0 0}
@media (max-width:1200px){.hero{grid-template-columns:minmax(0,1fr) minmax(0,420px);gap:48px}}
.hero__txt{padding-bottom:88px}
.hero .titular{font-size:clamp(44px,5.4vw,78px);font-weight:700;letter-spacing:-.025em;line-height:1.05;margin:0;color:#fff}
.h1-seo{font-size:15px;font-weight:600;letter-spacing:0;line-height:1.4;color:#b9f0cf;margin:0 0 12px}
.hero p{font-size:19px;max-width:30em;margin-top:22px;color:#d6ebdf}
.hero__btns{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px}
.hero__nota{font-size:14px;color:#b9dcc7;margin-top:16px}
.hero__nota b{color:#fff;font-weight:600}
.hechos{display:flex;flex-wrap:wrap;gap:10px 22px;margin-top:40px;padding-top:24px;border-top:1px solid rgba(255,255,255,.18);list-style:none;padding-left:0;font-size:14px;color:#d6ebdf}
.hechos li{display:flex;align-items:center;gap:8px}
.hechos b{font-size:22px;font-weight:700;color:#fff;letter-spacing:-.02em}
.meta-sello{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:500;color:#fff;background:rgba(0,0,0,.18);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:6px 14px 6px 8px;margin-bottom:22px}
.meta-sello i{width:20px;height:20px;border-radius:50%;background:#25d366;display:grid;place-items:center;font-style:normal;font-size:12px;color:#fff}
/* lo que pasa en tu panel mientras el bot atiende: una columna al lado del celular */
.feed{list-style:none;padding:0 0 96px;margin:0;display:flex;flex-direction:column;gap:12px;position:relative}
.feed__t{font-size:13px;font-weight:600;color:#b9f0cf;display:flex;align-items:center;gap:8px;margin-bottom:4px}
.feed__t i{width:8px;height:8px;border-radius:50%;background:#7ee7aa;box-shadow:0 0 0 4px rgba(126,231,170,.25);animation:latido 2s ease-in-out infinite}
.aviso{display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.96);color:var(--ink);box-shadow:0 14px 30px -14px rgba(0,30,15,.5);font-size:13px;line-height:1.3}
.aviso b{display:block;font-size:14px}
.aviso small{color:var(--ink2)}
.aviso em{display:block;font-style:normal;font-size:11px;color:#8a948f;margin-top:2px}
.aviso__ico{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex:none;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 4px 10px -4px rgba(0,0,0,.35)}
.aviso__ico svg{width:20px;height:20px}
.aviso__ico--v{background:linear-gradient(145deg,#2fbf75,#0b6b43)}
.aviso__ico--c{background:linear-gradient(145deg,#ff8a5c,#e8401c)}
.aviso__ico--a{background:linear-gradient(145deg,#5aa2ff,#1a5fd6)}
.aviso__ico--m{background:linear-gradient(145deg,#a98bff,#6a3fe0)}
@keyframes latido{50%{box-shadow:0 0 0 7px rgba(126,231,170,0)}}
@media (prefers-reduced-motion:reduce){.feed__t i{animation:none}}
@media (max-width:1200px){.feed{display:none}}
@media (max-width:600px){.hechos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.hechos li{flex-direction:column;align-items:flex-start;gap:2px;font-size:13px}}


/* el celular */
.tel{position:relative;color:var(--ink);padding-top:58px}
.tel__bisel{position:relative;background:#0a0c0b;border-radius:62px 62px 0 0;padding:13px 13px 0;box-shadow:inset 0 0 0 1.5px #4a514d,inset 0 0 0 4px #1d2220,0 0 0 2px #7d8781,0 0 0 3.5px #2b302d,0 -24px 80px rgba(0,0,0,.35)}
.tel__btn{position:absolute;width:4px;border-radius:2px;background:linear-gradient(90deg,#5d6661,#a9b2ad 45%,#4b524e)}
.tel__btn--accion{left:-6px;top:158px;height:30px}
.tel__btn--mas{left:-6px;top:212px;height:56px}
.tel__btn--menos{left:-6px;top:282px;height:56px}
.tel__btn--lado{right:-6px;top:236px;height:88px}
.tel__pant{background-color:var(--chat);background-image:radial-gradient(circle at 20% 30%,rgba(120,110,90,.07) 0 3px,transparent 4px),radial-gradient(circle at 70% 70%,rgba(120,110,90,.06) 0 5px,transparent 6px),radial-gradient(circle at 45% 85%,rgba(120,110,90,.05) 0 2px,transparent 3px);background-size:46px 46px,58px 58px,34px 34px;border-radius:50px 50px 0 0;overflow:hidden;display:flex;flex-direction:column;height:580px}
.tel__estado{position:relative;display:flex;align-items:center;justify-content:space-between;height:50px;padding:0 30px 0 36px;background:#f6f6f4;font-size:16px}
.tel__estado b{font-weight:600;letter-spacing:-.01em}
.tel__isla{position:absolute;left:50%;top:11px;transform:translateX(-50%);width:118px;height:34px;border-radius:20px;background:#000;display:flex;align-items:center;justify-content:flex-end;padding-right:12px}
.tel__isla i{width:11px;height:11px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#2c3a52,#0b0f17 60%);box-shadow:0 0 0 1.5px #141414}
.tel__iconos svg{width:auto;height:12px;fill:currentColor}
.tel__iconos{display:flex;gap:5px;align-items:center}
.tel__cab{background:#f6f6f4;display:flex;align-items:center;gap:9px;padding:4px 14px 10px 8px;border-bottom:1px solid #e2ddd5}
.tel__volver{display:flex;align-items:center;gap:2px;color:#0a7cff}
.tel__volver svg{width:11px;height:18px}
.tel__volver em{font-style:normal;font-size:15px;background:#0a7cff;color:#fff;border-radius:99px;padding:0 6px;font-size:12px;font-weight:600}
.tel__av{width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#f6c28b,#e08a4f);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px;flex:none}
.tel__nom{flex:1;min-width:0}
.tel__nom b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tel__nom small{font-size:12px;color:#667}
.tel__acc{display:flex;gap:16px;color:#0a7cff}
.tel__acc svg{width:22px;height:22px}
.modo{position:absolute;top:0;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:4px;white-space:nowrap}
.modo span{color:#d6ebdf;font-size:13px;font-weight:500;padding:0 8px 0 10px}
.modo button{border:0;background:none;font:600 14px Geist,sans-serif;padding:7px 14px;border-radius:999px;color:#fff;cursor:pointer;min-height:36px}
.modo button[aria-pressed=true]{background:#fff;color:var(--deep)}
.hilo{flex:1;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:8px;padding:16px 14px}
.m{max-width:84%;padding:9px 12px 7px;border-radius:12px;font-size:15px;line-height:1.4;box-shadow:0 1px .5px rgba(0,0,0,.13);animation:entra .25s ease-out}
.m small{display:block;text-align:right;font-size:11px;color:#8a8f8c;margin-top:2px}
.m--in{align-self:flex-start;background:#fff;border-top-left-radius:3px}
.m--out{align-self:flex-end;background:#d9fdd3;border-top-right-radius:3px}
.m--ia::before{content:"Respondió la IA";display:block;font-size:11px;font-weight:600;color:var(--green);margin-bottom:2px}
.m--esc{color:#8a8f8c;font-style:italic}
.ops{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:0 14px 14px}
.op{background:#fff;border:0;border-radius:10px;min-height:44px;font:600 14px Geist,sans-serif;color:#0a7cff;cursor:pointer;box-shadow:0 1px .5px rgba(0,0,0,.13)}
.op:hover{background:#f6f9ff}
.escribe{display:flex;gap:12px;align-items:center;background:#f6f6f4;padding:8px 14px 18px;border-top:1px solid #e2ddd5;color:#0a7cff}
.escribe__mas{font-size:28px;line-height:1;font-weight:300}
.escribe__campo{flex:1;background:#fff;border:1px solid #e2ddd5;border-radius:999px;padding:7px 14px;font-size:14px;color:#8a8f8c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.escribe__campo.activo{color:var(--ink)}
.escribe__ico svg{width:22px;height:22px;display:block}
.m--out small::after{content:" ✓✓";color:#53bdeb;letter-spacing:-.18em}
@keyframes entra{from{opacity:0;transform:translateY(6px)}}
@media (prefers-reduced-motion:reduce){.m{animation:none}.btn{transition:none}}

/* el resto de la página: pregunta del cliente a la izquierda, respuesta a la derecha */
.sec{padding:clamp(64px,9vw,120px) 0;border-bottom:1px solid var(--line)}
.sec--mint{background:var(--mint);border-bottom:0}
.par{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:clamp(32px,6vw,96px);align-items:start}
.preg{position:sticky;top:28px}
.preg .burb{display:inline-block;background:#fff;border:1px solid var(--line);border-radius:22px 22px 22px 6px;padding:18px 22px;font-size:clamp(26px,3vw,36px);font-weight:700;letter-spacing:-.02em;line-height:1.12;box-shadow:0 2px 0 var(--line)}
.sec--mint .preg .burb{border-color:#c9e4d3;box-shadow:0 2px 0 #c9e4d3}
.preg small{display:block;color:var(--ink2);font-size:14px;margin:12px 0 0 8px}
.resp h2{font-size:clamp(30px,3.4vw,44px);max-width:16em}
.resp>p{font-size:18px;color:var(--ink2);margin-top:14px;max-width:34em}

/* qué hace: tres piezas reales del sistema */
.piezas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;margin-top:56px}
.pieza{display:flex;flex-direction:column;gap:14px}
.pieza h3{font-size:22px}
.pieza p{color:var(--ink2)}
.cosa{min-height:250px;border-radius:22px;background:var(--mint);padding:24px;display:flex;flex-direction:column;justify-content:center}
.mini{background:#fff;border-radius:14px;box-shadow:0 10px 24px -16px rgba(6,70,43,.45);overflow:hidden;font-size:13px;line-height:1.3}
.mini__cab{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid var(--line);font-size:12px;font-weight:600;color:var(--ink2)}
.mini__cab b{color:var(--ink);font-size:13px}
.chip{font-size:11px;font-weight:600;border-radius:99px;padding:2px 8px;white-space:nowrap}
.chip--v{background:#dcf3e6;color:var(--green)}
.chip--a{background:#fff1d6;color:#9a6200}
.chip--r{background:#ffe4dd;color:#c4361a}
.fila{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 12px;border-bottom:1px solid #f0f2f1}
.fila:last-child{border-bottom:0}
.fila--nueva{background:#f3faf6}
.av2{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff}
.fila b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fila small{display:block;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fila__der{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:11px;color:#8a948f}
.fila__der i{font-style:normal;background:var(--green2);color:#fff;border-radius:99px;min-width:18px;height:18px;display:grid;place-items:center;font-size:11px;font-weight:600}
.cot{padding:12px 14px 6px}
.cot__lineas{display:flex;justify-content:space-between;color:var(--ink2);padding:3px 0}
.cot__total{display:flex;justify-content:space-between;align-items:baseline;border-top:1px dashed var(--line);margin-top:6px;padding-top:8px;font-weight:600}
.cot__total b{font-size:22px;letter-spacing:-.02em}
.cot__btns{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--line)}
.cot__btns span{text-align:center;padding:10px 6px;font-weight:600;color:#0a7cff}
.cot__btns span+span{border-left:1px solid var(--line)}
.cob__pie{display:flex;justify-content:space-between;padding:10px 12px;background:#f3faf6;font-weight:600}

/* comparación de bots */
.tabla{margin-top:40px;border-top:2px solid var(--ink);width:100%;border-collapse:collapse;font-size:16px}
.tabla th,.tabla td{text-align:left;padding:16px 12px;border-bottom:1px solid #c9e4d3;vertical-align:top}
.tabla thead th{font-size:20px;letter-spacing:-.02em;padding-top:20px}
.tabla thead th span{display:inline-block;font-size:12px;font-weight:600;background:var(--coral);color:#fff;border-radius:99px;padding:2px 9px;margin-left:8px;vertical-align:3px;letter-spacing:0}
.tabla tbody th{font-weight:500;color:var(--ink2);width:26%}

/* prueba: una tira de días */
.dias{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:44px;border:1.5px solid var(--ink);border-radius:20px;overflow:hidden}
.dia{padding:22px 20px 24px;border-left:1.5px solid var(--ink);display:flex;flex-direction:column;gap:8px}
.dia:first-child{border-left:0}
.dia b{font-size:40px;letter-spacing:-.04em;line-height:1}
.dia h3{font-size:18px;letter-spacing:-.01em}
.dia p{font-size:15px;color:var(--ink2)}
.dia--fin{background:var(--green);color:#fff}
.dia--fin b{font-size:30px;line-height:1.05}
.dia--fin p{color:#d6ebdf}
.dia__lbl{font-size:13px;font-weight:600;color:var(--green)}
.dia--fin .dia__lbl{color:#b9f0cf}

/* planes: tabla de precios */
.planes{width:100%;border-collapse:collapse;margin-top:40px;font-size:16px}
.planes th,.planes td{padding:14px 12px;border-bottom:1px solid var(--line);text-align:center}
.planes th:first-child,.planes td:first-child{text-align:left;color:var(--ink2)}
.planes thead th{vertical-align:bottom;border-bottom:2px solid var(--ink)}
.planes thead b{display:block;font-size:18px;color:var(--ink)}
.planes thead strong{display:block;font-size:40px;letter-spacing:-.04em;margin-top:4px;white-space:nowrap}
.planes thead strong small{font-size:15px;font-weight:500;color:var(--ink2);letter-spacing:0}
.planes .dest{background:var(--mint)}
.planes .si{color:var(--green);font-weight:700}
.planes .no{color:#b4bcb8}
.planes tfoot td{border:0;padding-top:20px}
.planes tfoot .btn{width:100%;min-height:44px;font-size:15px}
.nota{font-size:14px;color:var(--ink2);margin-top:18px}
.scroll{overflow-x:auto}

/* dudas */
.faq details{border-bottom:1px solid var(--line);padding:20px 0}
.faq details:first-child{border-top:2px solid var(--ink)}
.faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;font-weight:600;font-size:18px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";font-size:24px;line-height:1;color:var(--green)}
.faq details[open] summary::after{content:"–"}
.faq p{color:var(--ink2);margin-top:10px;max-width:40em}

/* cierre */
.fin{background:var(--deep);color:#fff;padding:clamp(64px,9vw,112px) 0}
.fin__grid{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:32px;align-items:end}
.fin h2{font-size:clamp(36px,5vw,64px)}
.fin p{color:#b9dcc7;font-size:18px;margin-top:14px}
.pie{display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;padding:28px 0;font-size:14px;color:var(--ink2)}
.pie nav{display:flex;flex-wrap:wrap;gap:20px}
.pie a:hover{color:var(--ink)}

@media (max-width:980px){
  .nav nav{display:none}
  .hero{grid-template-columns:1fr;gap:36px;padding-top:28px}
  .hero__txt{padding-bottom:0}
  .tel{max-width:420px;width:100%;margin-inline:auto}
  .par{grid-template-columns:1fr;gap:28px}
  .preg{position:static}
  .piezas{grid-template-columns:1fr}
  .dias{grid-template-columns:1fr 1fr}
  .dia:nth-child(3){border-left:0}
  .dia:nth-child(n+3){border-top:1.5px solid var(--ink)}
  .fin__grid{grid-template-columns:1fr}
}
@media (max-width:600px){
  .nav__der a:first-child{display:none}
  .hero__btns .btn{width:100%}
  .tel__pant{height:540px}
  .dias{grid-template-columns:1fr}
  .dia{border-left:0;border-top:1.5px solid var(--ink)}
  .dia:first-child{border-top:0}
  .tabla thead{display:none}
  .tabla tr{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid #c9e4d3;padding:12px 0}
  .tabla tbody th{grid-column:1/-1;width:auto;padding:0 0 6px;border:0}
  .tabla td{border:0;padding:0 8px 0 0;font-size:15px}
  .tabla td::before{content:attr(data-l);display:block;font-weight:700;font-size:13px;color:var(--ink)}
  .planes{font-size:14px}
  .planes th,.planes td{padding:10px 6px}
  .planes{table-layout:fixed;font-size:13px}
  .planes th:first-child,.planes td:first-child{width:34%}
  .planes thead b{font-size:12px}
  .planes th,.planes td{padding:10px 3px}
  .planes thead strong{font-size:24px}
  .planes thead strong small{display:block;font-size:12px}
  .planes tfoot .btn{padding:0 6px;min-height:40px;font-size:13px}
}
</style>
</head>
<body>
<header class="top">
  <div class="w nav">
    <a class="marca" href="#">__MARCA__<span>Enlaza Studio</span></a>
    <nav><a href="#hace">Qué hace</a><a href="#bot">El bot</a><a href="#prueba">Prueba gratis</a><a href="#precios">Precios</a><a href="#dudas">Dudas</a></nav>
    <div class="nav__der"><a href="/app/">Entrar</a><a class="btn btn--blanco" href="/app/#registro">Probar gratis</a></div>
  </div>
  <div class="w hero">
    <div class="hero__txt">
      <p class="meta-sello"><i>✓</i>Conexión oficial con WhatsApp Business</p>
      <h1 class="h1-seo">Sistema para atender, cotizar y cobrar por WhatsApp en Panamá</h1>
      <p class="titular">Tu negocio, mejor conectado.</p>
      <p>Tus clientes te escriben por WhatsApp. Enlaza contesta, manda la cotización y te avisa cuando pagan, todo desde tu propio número.</p>
      <div class="hero__btns">
        <a class="btn btn--blanco" href="/app/#registro">Probar 3 días gratis __FLECHA__</a>
        <a class="btn btn--borde" href="#hace">Ver cómo funciona</a>
      </div>
      <p class="hero__nota"><b>Sin tarjeta.</b> Los 3 días empiezan cuando conectas tu WhatsApp.</p>
      <ul class="hechos"><li><b>24/7</b>el bot contesta</li><li><b>1 toque</b>para aceptar y pagar</li><li><b>$0</b>para probar</li></ul>
    </div>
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
    <ol class="feed" aria-label="Lo que ves en tu panel">
      <li class="feed__t"><i></i>En tu panel, ahora</li>
      <li class="aviso"><span class="aviso__ico aviso__ico--v"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="13" rx="3"/><path d="M2.5 10.5h19"/><path d="M6.5 15h3"/><path d="m15 15 1.5 1.5L19.5 13"/></svg></span><span><b>Pago recibido</b><small>Ana G. pagó $85 por Yappy</small><em>hace 1 min</em></span></li>
      <li class="aviso"><span class="aviso__ico aviso__ico--c"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h7l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z"/><path d="M14 3.5V8h4.5"/><path d="m9 14 2 2 4-4"/></svg></span><span><b>Cotización aceptada</b><small>#128 · Pastel para 30</small><em>hace 6 min</em></span></li>
      <li class="aviso"><span class="aviso__ico aviso__ico--a"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 19.5a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/></svg></span><span><b>Cliente nuevo</b><small>Llegó por tu página web</small><em>hace 15 min</em></span></li>
      <li class="aviso"><span class="aviso__ico aviso__ico--m"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg></span><span><b>Recordatorio enviado</b><small>Luis P. · vence mañana</small><em>hace 32 min</em></span></li>
    </ol>
  </div>
</header>

<main>
  <section class="sec" id="hace">
    <div class="w par">
      <div class="preg"><span class="burb">¿Y esto qué hace?</span><small>Te escribe un cliente, 9:41 a. m.</small></div>
      <div class="resp">
        <h2>Ordena lo que hoy se te pierde entre chats.</h2>
        <p>Es un panel que se usa desde el navegador, en la computadora o el celular. No hay nada que instalar.</p>
        </div>
        </div>
      </div>
    </div>
    <div class="w piezas">
      <div class="pieza">
        <div class="cosa"><div class="mini">
          <div class="mini__cab"><b>Chats</b><span class="chip chip--v">3 sin leer</span></div>
          <div class="fila fila--nueva"><span class="av2" style="background:#e08a4f">MR</span><span><b>María Rodríguez</b><small>¿Hacen pedidos para el sábado?</small></span><span class="fila__der">9:41<i>2</i></span></div>
          <div class="fila"><span class="av2" style="background:#4a7bd8">LP</span><span><b>Luis Pérez</b><small>Bot: Abrimos hasta las 7:00 p. m.</small></span><span class="fila__der">9:12</span></div>
          <div class="fila"><span class="av2" style="background:#0e8a56">AG</span><span><b>Ana González</b><small>¡Gracias! Ya pagué</small></span><span class="fila__der">ayer</span></div>
        </div></div>
        <h3>Atiende</h3><p>Todos tus chats en una bandeja, con la ficha de cada cliente. El bot contesta lo de siempre, también de noche.</p>
      </div>
      <div class="pieza">
        <div class="cosa"><div class="mini">
          <div class="mini__cab"><b>Cotización #128</b><span class="chip chip--a">Esperando</span></div>
          <div class="cot">
            <div class="cot__lineas"><span>Pastel para 30 personas</span><span>$75.00</span></div>
            <div class="cot__lineas"><span>Entrega a domicilio</span><span>$10.00</span></div>
            <div class="cot__total"><span>Total</span><b>$85.00</b></div>
          </div>
          <div class="cot__btns"><span>Aceptar</span><span>Tengo dudas</span></div>
        </div></div>
        <h3>Cotiza</h3><p>La cotización llega a su WhatsApp con un botón para aceptarla. Tú ves quién no ha respondido.</p>
      </div>
      <div class="pieza">
        <div class="cosa"><div class="mini">
          <div class="mini__cab"><b>Cobros</b><span>Hoy</span></div>
          <div class="fila"><span class="av2" style="background:#4a7bd8">LP</span><span><b>Luis Pérez</b><small>$230 · Yappy</small></span><span class="chip chip--v">Pagó</span></div>
          <div class="fila"><span class="av2" style="background:#0e8a56">AG</span><span><b>Ana González</b><small>$85 · transferencia</small></span><span class="chip chip--a">Revisar</span></div>
          <div class="fila"><span class="av2" style="background:#e08a4f">MR</span><span><b>María Rodríguez</b><small>$120</small></span><span class="chip chip--r">Vence hoy</span></div>
        </div></div>
        <h3>Cobra</h3><p>Tus formas de pago con un toque y recordatorios amables. Sabes quién pagó sin revisar capturas.</p>
      </div>
  </section>

  <section class="sec sec--mint" id="bot">
    <div class="w par">
      <div class="preg"><span class="burb">¿Y el bot cómo contesta?</span><small>Arriba puedes probar los dos.</small></div>
      <div class="resp">
        <h2>Tú eliges: respuestas fijas o una IA que entiende.</h2>
        <p>Puedes empezar con uno y cambiar cuando quieras. En los dos, el chat pasa a ti cuando el cliente pide hablar con alguien.</p>
        <div class="scroll"><table class="tabla">
          <thead><tr><th></th><th>Bot con menú</th><th>Bot con IA<span>Nuevo</span></th></tr></thead>
          <tbody>
            <tr><th>Cómo contesta</th><td data-l="Menú">El cliente toca un botón y recibe lo que tú escribiste.</td><td data-l="IA">Lee lo que escribe el cliente, como lo escriba, y contesta con la información de tu negocio.</td></tr>
            <tr><th>Va mejor si</th><td data-l="Menú">Te preguntan siempre lo mismo: precios, horario, ubicación.</td><td data-l="IA">Cada cliente pregunta distinto y quieres que suene como tú.</td></tr>
            <tr><th>Lo armas</th><td data-l="Menú">En minutos, fila por fila.</td><td data-l="IA">Le cuentas de tu negocio: precios, horarios, servicios.</td></tr>
            <tr><th>Si no sabe algo</th><td data-l="Menú">Ofrece «Hablar con alguien».</td><td data-l="IA">Lo dice y te pasa el chat.</td></tr>
            <tr><th>Plan</th><td data-l="Menú">Todos</td><td data-l="IA">Negocio y Acompañado</td></tr>
          </tbody>
        </table></div>
      </div>
    </div>
  </section>

  <section class="sec" id="prueba">
    <div class="w par">
      <div class="preg"><span class="burb">¿Lo puedo probar antes de pagar?</span><small>La pregunta que todos hacen.</small></div>
      <div class="resp">
        <h2>Sí. Tienes 3 días con todo incluido.</h2>
        <p>Empiezan a contar cuando conectas tu WhatsApp, no cuando creas la cuenta. Así los usas con clientes de verdad.</p>
        <div class="dias">
          <div class="dia"><span class="dia__lbl">Día</span><b>1</b><h3>Arma tu bot</h3><p>Conectas tu WhatsApp, escribes tu saludo y tus respuestas.</p></div>
          <div class="dia"><span class="dia__lbl">Día</span><b>2</b><h3>Atiende</h3><p>Los chats llegan a tu bandeja y mandas tus primeras cotizaciones.</p></div>
          <div class="dia"><span class="dia__lbl">Día</span><b>3</b><h3>Mira el resultado</h3><p>Cuántos clientes atendiste, cotizaste y cobraste.</p></div>
          <div class="dia dia--fin"><span class="dia__lbl">Después</span><b>Tú decides</b><p>Eliges plan y sigues igual. Si no, tu cuenta se pausa y tus datos quedan guardados.</p></div>
        </div>
      </div>
    </div>
  </section>

  <section class="sec" id="precios">
    <div class="w par">
      <div class="preg"><span class="burb">¿Y cuánto cuesta?</span><small>Precios en dólares.</small></div>
      <div class="resp">
        <h2>Un precio fijo al mes, sin contratos.</h2>
        <div class="scroll"><table class="planes">
          <thead><tr><th></th><th><b>Inicial</b><strong>$19<small>/mes</small></strong></th><th class="dest"><b>Negocio</b><strong>$35<small>/mes</small></strong></th><th><b>Acompañado</b><strong>$59<small>/mes</small></strong></th></tr></thead>
          <tbody>
            <tr><td>Bandeja de WhatsApp</td><td class="si">✓</td><td class="dest si">✓</td><td class="si">✓</td></tr>
            <tr><td>Bot con menú</td><td class="si">✓</td><td class="dest si">✓</td><td class="si">✓</td></tr>
            <tr><td>Cotizaciones y cobros</td><td class="si">✓</td><td class="dest si">✓</td><td class="si">✓</td></tr>
            <tr><td>Bot con IA</td><td class="no">—</td><td class="dest si">✓</td><td class="si">✓</td></tr>
            <tr><td>Recordatorios de pago</td><td class="no">—</td><td class="dest si">✓</td><td class="si">✓</td></tr>
            <tr><td>Te dejamos todo armado</td><td class="no">—</td><td class="dest no">—</td><td class="si">✓</td></tr>
          </tbody>
          <tfoot><tr><td></td><td><a class="btn btn--verde" href="/app/#registro">Probar</a></td><td class="dest"><a class="btn btn--verde" href="/app/#registro">Probar</a></td><td><a class="btn btn--verde" href="/app/#registro">Probar</a></td></tr></tfoot>
        </table></div>
        <p class="nota">WhatsApp cobra aparte algunos mensajes según la tarifa de Meta. Ese cobro lo pagas directo a Meta.</p>
      </div>
    </div>
  </section>

  <section class="sec" id="dudas">
    <div class="w par">
      <div class="preg"><span class="burb">Tengo otra duda…</span><small>Escríbenos y te contesta una persona.</small></div>
      <div class="resp faq">
        <details open><summary>¿Necesito tarjeta para probar?</summary><p>No. Creas tu cuenta con tu correo y empiezas.</p></details>
        <details><summary>¿Sigo usando WhatsApp en mi celular?</summary><p>Sí. Con la coexistencia de Meta sigues con tu WhatsApp Business de siempre y el sistema trabaja a la par.</p></details>
        <details><summary>¿La IA puede inventar cosas?</summary><p>Solo contesta con la información que tú le das. Si no sabe algo, lo dice y te pasa el chat.</p></details>
        <details><summary>¿Tengo que saber de tecnología?</summary><p>No. Todo se arma con textos simples y, si te trabas, te ayudamos por WhatsApp.</p></details>
        <details><summary>¿Mis datos son míos?</summary><p>Sí. Cada negocio ve solo lo suyo y puedes pedir tus datos o borrarlos cuando quieras.</p></details>
      </div>
    </div>
  </section>
</main>

<section class="fin">
  <div class="w fin__grid">
    <div><h2>Pruébalo 3 días.<br>Si no te sirve, no pagas.</h2><p>O escríbenos al +507 6552-3134 y te lo mostramos.</p></div>
    <div class="hero__btns"><a class="btn btn--blanco" href="/app/#registro">Crear mi cuenta __FLECHA__</a><a class="btn btn--borde" href="__WA__" target="_blank" rel="noopener">WhatsApp</a></div>
  </div>
</section>
<footer class="w pie">
  <span>© 2026 Enlaza Studio · Hecho en Panamá</span>
  <nav><a href="crm-whatsapp/">CRM</a><a href="chatbot-whatsapp/">Chatbot</a><a href="cobros-por-whatsapp/">Cobros</a><a href="paginas-web-panama/">Páginas web</a><a href="contacto/">Contacto</a><a href="privacidad/">Privacidad</a></nav>
</footer>

<script>
{
  const hilo = document.getElementById('hilo'), ops = document.getElementById('ops'), campo = document.getElementById('campo');
  const hora = () => '9:41';
  const MENU = {
    saludo: '¡Hola! Bienvenido a Panadería La Espiga 🥖 ¿En qué te ayudamos?',
    botones: [
      ['Precios', 'Pan de la casa $0.25 · Baguette $1.50 · Pastel para 10 personas desde $28.'],
      ['Horario', 'Abrimos de lunes a sábado de 6:00 a. m. a 7:00 p. m. y domingos hasta el mediodía.'],
      ['Pedidos', 'Claro. Dime qué necesitas y para cuándo, y te mandamos la cotización.'],
      ['Hablar con alguien', 'Listo, ya le avisamos al equipo. En un momento te escribe una persona.']
    ]
  };
  const IA = [
    ['buenas tienen pan sin gluten?? y hasta q hora abren hoy', 'Hola 😊 Sí, los viernes y sábados hacemos pan sin gluten ($3.50). Hoy abrimos hasta las 7:00 p. m.'],
    ['necesito un pastel para 30 personas el sabado, cuanto sale', 'Un pastel para 30 personas sale en $85. ¿De qué sabor lo quieres? Te mando la cotización para que la apruebes.'],
    ['aceptan yappy?', '¡Sí! Aceptamos Yappy, transferencia y efectivo.']
  ];
  let modo = 'menu', turno = 0, timer = null;
  const msg = (t, cls) => { const d = document.createElement('div'); d.className = 'm ' + cls; d.textContent = t; const s = document.createElement('small'); s.textContent = hora(); d.append(s); hilo.append(d); while (hilo.children.length > 6) hilo.firstChild.remove(); return d; };
  const limpiar = () => { hilo.innerHTML = ''; ops.innerHTML = ''; clearTimeout(timer); };
  const pintarBotones = () => {
    ops.innerHTML = MENU.botones.map((b, i) => '<button class="op" type="button" data-i="' + i + '">' + b[0] + '</button>').join('');
  };
  const iniciarMenu = () => {
    limpiar(); campo.textContent = 'Toca una opción';
    msg('Hola', 'm--in'); msg(MENU.saludo, 'm--out'); pintarBotones();
  };
  const escribir = (texto, fin) => {
    let k = 0; campo.textContent = ''; campo.classList.add('activo');
    const paso = () => { campo.textContent = texto.slice(0, ++k); if (k < texto.length) timer = setTimeout(paso, 28); else timer = setTimeout(fin, 450); };
    paso();
  };
  const cicloIA = () => {
    const [q, r] = IA[turno % IA.length]; turno++;
    escribir(q, () => {
      campo.textContent = 'Mensaje'; campo.classList.remove('activo'); msg(q, 'm--in');
      const e = msg('escribiendo…', 'm--out m--esc');
      timer = setTimeout(() => { e.remove(); msg(r, 'm--out m--ia'); timer = setTimeout(cicloIA, 2600); }, 1100);
    });
  };
  const iniciarIA = () => {
    limpiar(); msg(IA[2][0], 'm--in'); msg(IA[2][1], 'm--out m--ia');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { campo.textContent = 'Mensaje'; return; }
    timer = setTimeout(cicloIA, 900);
  };
  ops && ops.addEventListener('click', e => {
    const b = e.target.closest('.op'); if (!b) return;
    const [t, r] = MENU.botones[+b.dataset.i];
    msg(t, 'm--in'); ops.innerHTML = '';
    timer = setTimeout(() => { msg(r, 'm--out'); pintarBotones(); }, 500);
  });
  document.querySelectorAll('.modo button').forEach(b => b.addEventListener('click', () => {
    modo = b.dataset.modo;
    document.querySelectorAll('.modo button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    modo === 'ia' ? iniciarIA() : iniciarMenu();
  }));
  if (ops) iniciarMenu();   // las páginas de cada sistema no llevan los teléfonos
}
</script>
</body>
</html>
'''



def pagina(cfg, wa_link):
    T = dict(textos3.ES)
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
    wa = wa_link("Hola Enlaza Studio, quiero saber más del sistema para mi negocio.")
    return (HTML.replace("__HEAD__", head + "\n")
            .replace("__ESTADO__", inicio._ICONOS_ESTADO).replace("__CHEVRON__", inicio._CHEVRON).replace("__VIDEO__", inicio._VIDEO)
            .replace("__LLAMADA__", inicio._LLAMADA).replace("__CAMARA__", inicio._CAMARA).replace("__MICRO__", inicio._MICRO)
            .replace("__MARCA__", inicio.MARCA).replace("__FLECHA__", I["flecha"]).replace("__WA__", wa))
