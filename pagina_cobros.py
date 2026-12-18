"""Diseño enriquecido para /producto/cotizaciones-y-cobros/ (dic 2026).

Se integra desde sitio.py: conserva los textos, metadatos, esquema JSON-LD, FAQs y enlaces de sitio_textos.py,
y reemplaza las tarjetas genéricas por una demostración interactiva en el hero, una franja de formas de pago,
viñetas visuales del problema, flujo paso a paso y un mosaico bento con las funciones de cobro.
"""
import html as H


CSS = '''
/* ---- página dedicada: Cotizaciones y cobros (pagina_cobros.py) ---- */
.cob-hero{grid-template-columns:minmax(0,1fr) minmax(0,1.02fr);gap:clamp(32px,5vw,60px);padding:64px 0 36px}
.cob-hero .titular em{display:inline;background:linear-gradient(95deg,#37df8a,#9be8c0 55%,#9eddf1);-webkit-background-clip:text;background-clip:text;color:transparent;font-style:normal}
html[data-tema="claro"] .cob-hero .titular em{background:linear-gradient(95deg,#087a49,#138b59 54%,#247b9a);-webkit-background-clip:text;background-clip:text;color:transparent}

/* escenario interactivo del hero */
.cob-stage{position:relative;padding:22px;border-radius:28px;background:radial-gradient(ellipse 80% 70% at 20% 10%,rgba(120,255,190,.42),transparent 70%),radial-gradient(ellipse 60% 60% at 90% 90%,rgba(139,108,255,.22),transparent 70%),linear-gradient(155deg,#177d4e,#0b4430 58%,#0b2835);box-shadow:0 0 0 1px rgba(255,255,255,.12),0 38px 90px -36px rgba(11,107,67,.5)}
html:not([data-tema="claro"]) .cob-stage{box-shadow:0 0 0 1px var(--linea2),0 42px 100px -38px rgba(34,211,119,.4)}
.cob-chip{position:absolute;z-index:3;display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border-radius:999px;background:rgba(255,255,255,.95);color:#0c1a14;font-size:12.5px;font-weight:650;box-shadow:0 18px 36px -16px rgba(0,0,0,.48);white-space:nowrap}
.cob-chip i{display:grid;place-items:center;width:19px;height:19px;border-radius:50%;background:#16a35c;color:#fff;font-style:normal;font-size:11px;font-weight:800}
.cob-chip--1{top:-14px;left:22px}
.cob-chip--2{right:22px;bottom:-14px}
.cob-chip--2 i{width:9px;height:9px;background:#22d377;box-shadow:0 0 0 4px rgba(34,211,119,.25)}
@media (prefers-reduced-motion:no-preference){.cob-chip--1{animation:cob-flota 5s ease-in-out infinite}.cob-chip--2{animation:cob-flota 5s ease-in-out -2.5s infinite}}
@keyframes cob-flota{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}

.cob-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:5px;border-radius:14px;background:rgba(4,21,12,.38);border:1px solid rgba(255,255,255,.14);margin-bottom:14px}
.cob-tab{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px 10px;border:0;border-radius:10px;background:transparent;color:rgba(255,255,255,.78);font:600 13px/1.2 Geist,system-ui,sans-serif;cursor:pointer;transition:background .2s,color .2s,box-shadow .2s}
.cob-tab b{display:grid;place-items:center;width:18px;height:18px;border-radius:50%;font-size:11px;background:rgba(255,255,255,.15);color:#fff}
.cob-tab:hover{color:#fff}
.cob-tab[aria-selected="true"]{background:#fff;color:#0c1a14;box-shadow:0 8px 20px -10px rgba(0,0,0,.4)}
.cob-tab[aria-selected="true"] b{background:#16a35c;color:#fff}
.cob-tab:focus-visible,.cob-cot__btn:focus-visible,.cob-pay:focus-visible{outline:3px solid #7ff0b2;outline-offset:2px}

.cob-panels{position:relative}
.cob-panel{display:none;animation:cob-entra .28s ease-out}
.cob-panel.activa{display:block}
@keyframes cob-entra{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}

.cob-card{background:#fff;color:#0c1a14;border-radius:18px;overflow:hidden;box-shadow:0 26px 50px -24px rgba(0,0,0,.55)}
.cob-card__cab{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid #e7ece9;background:#fafcfb}
.cob-card__cab-izq{display:flex;align-items:center;gap:10px}
.cob-card__av{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;color:#fff;background:linear-gradient(145deg,#25d366,#0b7a4b);font-size:12px;font-weight:700}
.cob-card__cab b{display:block;font-size:13.5px;line-height:1.2}
.cob-card__cab small{display:block;font-size:11.5px;color:#5a6861}

.cob-chat-wrap{padding:14px 16px 16px;background:#efeae2;display:grid;gap:10px}
.cob-msg-in{justify-self:start;max-width:86%;padding:8px 12px;border-radius:12px 12px 12px 4px;background:#fff;color:#0c1a14;font-size:13px;box-shadow:0 1px 1px rgba(0,0,0,.07)}
.cob-cot{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 4px 16px -6px rgba(12,26,20,.16);border:1px solid rgba(12,26,20,.08)}
.cob-cot__head{display:flex;justify-content:space-between;align-items:center;padding:11px 14px;border-bottom:1px solid #ecf0ee;font-size:13px}
.cob-cot__head b{font-weight:700;font-size:14px}
.cob-cot__body{padding:12px 14px;font-size:13px;display:grid;gap:6px}
.cob-cot__row{display:flex;justify-content:space-between;color:#46534d}
.cob-cot__tot{display:flex;justify-content:space-between;align-items:baseline;margin-top:4px;padding-top:8px;border-top:1px dashed #d8e1dc;font-weight:700}
.cob-cot__tot strong{font-size:21px;letter-spacing:-.02em;color:#0c1a14;font-variant-numeric:tabular-nums}
.cob-cot__btns{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #e6ebe8}
.cob-cot__btn{padding:11px 8px;border:0;background:#fff;font:600 13.5px Geist,system-ui,sans-serif;cursor:pointer;transition:background .15s}
.cob-cot__btn--ok{color:#0b7a4b}
.cob-cot__btn--ok:hover{background:#eefaf3}
.cob-cot__btn--sec{color:#4a5751;border-left:1px solid #e6ebe8}
.cob-cot__btn--sec:hover{background:#f5f7f6}
.cob-cot__nota{margin:0;padding:8px 12px;border-radius:10px;background:rgba(11,122,75,.1);color:#095d39;font-size:12.5px;font-weight:600;text-align:center;display:none}
.cob-cot__nota.visible{display:block}

/* paso 2: formas de pago */
.cob-pay-body{padding:14px 16px 16px;display:grid;gap:8px;background:#fff}
.cob-pay-lbl{font-size:12px;font-weight:600;color:#5a6861;margin-bottom:2px}
.cob-pay{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border-radius:12px;border:1.5px solid #e3e9e5;background:#fff;color:#0c1a14;text-align:left;cursor:pointer;font:inherit;transition:border-color .15s,background .15s,transform .15s}
.cob-pay:hover{border-color:#9bdab8;background:#f7fcf9}
.cob-pay.sel{border-color:#16a35c;background:#effaf3}
.cob-pay__ico{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;flex:none;background:#f0f4f2;color:#0b7a4b;font-weight:700}
.cob-pay__ico img{width:24px;height:auto;display:block}
.cob-pay__ico svg{width:18px;height:18px}
.cob-pay__txt{flex:1;min-width:0}
.cob-pay__txt b{display:block;font-size:13.5px}
.cob-pay__txt small{display:block;font-size:12px;color:#5a6861}
.cob-pay__tag{font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:#dcf3e6;color:#0b6b43;white-space:nowrap}
.cob-pay-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:4px;padding:10px 12px;border-radius:12px;background:#f4f7f5;font-size:12.5px;color:#3d4a44}
.cob-pay-next{border:0;border-radius:9px;padding:7px 11px;background:#0c1a14;color:#fff;font:600 12px Geist,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
.cob-pay-next:hover{background:#183327}

/* paso 3: tablero de cobros */
.cob-ledger{background:#fff}
.cob-ledger .fila{padding:11px 16px}
.cob-ledger__foot{padding:10px 16px;background:#f7faf8;border-top:1px solid #e7ece9;font-size:12px;color:#4a5751;display:flex;align-items:center;justify-content:space-between;gap:8px}
.cob-ledger__foot b{color:#0b7a4b}
.cob-stage__hint{margin:12px 0 0;text-align:center;font-size:12.5px;color:rgba(255,255,255,.82)}

/* franja de métodos de pago */
.cob-strip{padding:20px 0 8px;text-align:center}
.cob-strip__in{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px 20px;padding:16px 22px;border-radius:18px;border:1px solid var(--linea);background:var(--sup)}
.cob-strip__lbl{font-size:13.5px;font-weight:600;color:var(--t2)}
.cob-strip__items{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px}
.cob-pill{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;font-size:13.5px;font-weight:600;color:var(--t);background:var(--sup2);border:1px solid var(--linea)}
.cob-pill img{height:18px;width:auto;display:block}
.cob-pill svg{width:16px;height:16px;color:var(--vd,var(--v))}
html:not([data-tema="claro"]) .cob-pill img{filter:brightness(1.05)}

/* dolores con viñetas visuales */
.cob-dolores{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:42px}
.cob-dolor{display:flex;flex-direction:column;border-radius:22px;border:1px solid var(--linea);background:var(--sup);overflow:hidden;transition:transform .22s ease,box-shadow .22s ease}
.cob-dolor:hover{transform:translateY(-3px);box-shadow:0 24px 44px -32px rgba(0,0,0,.45)}
.cob-dolor__vis{min-height:138px;padding:18px;display:grid;place-items:center;background:radial-gradient(90% 100% at 100% 0%,rgba(255,90,54,.08),transparent 60%),var(--sup2);border-bottom:1px solid var(--linea)}
.cob-dolor__txt{padding:22px 24px 24px}
.cob-dolor__num{display:inline-block;margin-bottom:8px;font:600 12px/1 "Geist Mono",monospace;letter-spacing:.06em;color:var(--t3)}
.cob-dolor h3{font-size:19px;margin:0}
.cob-dolor p{margin-top:8px;color:var(--t2);font-size:15px;line-height:1.55}

.cob-v-chat{width:100%;display:grid;gap:6px}
.cob-v-chat span{justify-self:start;padding:6px 10px;border-radius:11px;font-size:12px;background:var(--sup);border:1px solid var(--linea);color:var(--t2)}
.cob-v-chat span:nth-child(2){justify-self:end;background:rgba(255,90,54,.1);border-color:rgba(255,90,54,.28);color:var(--t)}
.cob-v-cap{width:100%;display:flex;align-items:center;gap:12px;padding:11px 13px;border-radius:14px;background:var(--sup);border:1px dashed var(--linea2)}
.cob-v-cap__img{display:grid;place-items:center;width:38px;height:44px;border-radius:8px;background:rgba(245,166,35,.15);color:#b4690e;font-size:11px;font-weight:700;flex:none}
html:not([data-tema="claro"]) .cob-v-cap__img{color:#fcd34d}
.cob-v-cap b{display:block;font-size:13px}
.cob-v-cap small{display:block;font-size:11.5px;color:var(--t3)}
.cob-v-debe{width:100%;display:grid;gap:6px}
.cob-v-debe div{display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-radius:10px;background:var(--sup);border:1px solid var(--linea);font-size:12.5px}
.cob-v-debe em{font-style:normal;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px}
.cob-v-debe .d1{background:rgba(255,90,54,.14);color:#c4361a}
.cob-v-debe .d2{background:rgba(245,166,35,.16);color:#9a6200}
html:not([data-tema="claro"]) .cob-v-debe .d1{color:#ff8f75}
html:not([data-tema="claro"]) .cob-v-debe .d2{color:#fcd34d}

/* flujo de 3 pasos visuales */
.cob-flow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:42px;position:relative}
.cob-flow__item{position:relative;padding:26px 24px;border-radius:22px;border:1px solid var(--linea);background:var(--sup)}
.cob-flow__top{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}
.cob-flow__n{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;font-weight:800;font-size:15px;color:#fff;background:linear-gradient(135deg,#22d377,#0b7a4b);box-shadow:0 10px 22px -12px rgba(18,140,74,.8)}
.cob-flow__tag{font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(34,211,119,.13);color:var(--vd,var(--v))}
.cob-flow__item h3{font-size:19px;margin:0}
.cob-flow__item p{margin-top:8px;color:var(--t2);font-size:15px;line-height:1.55}

/* mosaico bento: qué incluye */
.cob-bento-top{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:34px}
.cob-bento-sub{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;margin-top:18px}
.cob-bc{display:flex;flex-direction:column;border-radius:24px;border:1px solid var(--linea);background:var(--sup);overflow:hidden;transition:transform .24s ease,box-shadow .24s ease}
.cob-bc:hover{transform:translateY(-3px);box-shadow:0 26px 48px -32px rgba(11,122,75,.45)}
.cob-bc__vis{min-height:190px;padding:24px;display:grid;place-items:center;background:radial-gradient(90% 110% at 100% 0%,rgba(34,211,119,.13),transparent 62%),radial-gradient(70% 90% at 0% 100%,rgba(139,108,255,.08),transparent 62%),var(--sup2);border-bottom:1px solid var(--linea)}
.cob-bento-sub .cob-bc__vis{min-height:142px;padding:18px}
.cob-bc__txt{padding:20px 22px 22px}
.cob-bc__head{display:flex;align-items:center;gap:10px}
.cob-bc__ico{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;color:#fff;background:linear-gradient(135deg,#22d377,#0b7a4b);flex:none}
.cob-bc__ico svg{width:16px;height:16px}
.cob-bc__txt h3{font-size:17.5px;margin:0}
.cob-bc__txt p{margin-top:8px;color:var(--t2);font-size:14.5px;line-height:1.52}

/* visuales dentro del bento */
.cb-mini-cot{width:100%;max-width:340px;padding:13px 14px;border-radius:14px;background:var(--sup);border:1px solid var(--linea);box-shadow:0 14px 30px -22px rgba(0,0,0,.4)}
.cb-mini-cot__top{display:flex;justify-content:space-between;align-items:center;font-size:12.5px}
.cb-mini-cot__top strong{font-size:16px;font-variant-numeric:tabular-nums}
.cb-mini-cot__btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.cb-mini-cot__btns span{text-align:center;padding:7px 8px;border-radius:9px;font-size:12.5px;font-weight:700}
.cb-mini-cot__btns span:first-child{background:#16a35c;color:#fff}
.cb-mini-cot__btns span:last-child{background:var(--sup2);color:var(--t2);border:1px solid var(--linea)}
.cb-mini-toast{margin-top:8px;font-size:11.5px;font-weight:600;color:var(--vd,var(--v));text-align:center}

.cb-comp{width:100%;max-width:340px;display:grid;gap:10px}
.cb-comp__card{display:flex;align-items:center;gap:12px;padding:11px 13px;border-radius:14px;background:var(--sup);border:1px solid var(--linea)}
.cb-comp__thumb{display:grid;place-items:center;width:44px;height:44px;border-radius:10px;background:linear-gradient(135deg,#22d377,#128c4a);color:#fff;font-size:11px;font-weight:800;flex:none}
.cb-comp__card b{display:block;font-size:13.5px}
.cb-comp__card small{display:block;font-size:12px;color:var(--t2)}
.cb-comp__acc{display:flex;gap:8px}
.cb-comp__acc span{flex:1;text-align:center;padding:7px 8px;border-radius:9px;font-size:12px;font-weight:700}
.cb-comp__acc span:first-child{background:#0c1a14;color:#fff}
html:not([data-tema="claro"]) .cb-comp__acc span:first-child{background:var(--v);color:#04150c}
.cb-comp__acc span:last-child{background:var(--sup);border:1px solid var(--linea);color:var(--t2)}

.cb-metodos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%}
.cb-metodos span{display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 9px;border-radius:10px;background:var(--sup);border:1px solid var(--linea);font-size:12.5px;font-weight:650}
.cb-metodos img{height:15px;width:auto}

.cb-fecha{text-align:center}
.cb-fecha b{display:block;font-size:32px;letter-spacing:-.03em;line-height:1.05;font-variant-numeric:tabular-nums}
.cb-fecha small{display:block;margin-top:4px;font-size:12px;color:var(--t2)}
.cb-fecha em{display:inline-block;margin-top:8px;font-style:normal;font-size:11.5px;font-weight:700;padding:3px 10px;border-radius:999px;background:rgba(245,166,35,.18);color:#9a6200}
html:not([data-tema="claro"]) .cb-fecha em{color:#fcd34d}

.cb-rec{width:100%;display:grid;gap:7px}
.cb-rec span{display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;background:var(--sup);border:1px solid var(--linea);font-size:12px}
.cb-rec b{color:var(--vd,var(--v));font-size:11px}

.cb-seg{width:100%;display:grid;gap:7px}
.cb-seg div{display:flex;justify-content:space-between;align-items:center;padding:7px 11px;border-radius:10px;background:var(--sup);border:1px solid var(--linea);font-size:12.5px}
.cb-seg b{font-variant-numeric:tabular-nums}

/* garantía 0% comisión */
.cob-confianza{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:24px;align-items:center;padding:28px 32px;border-radius:24px;border:1px solid var(--linea);background:linear-gradient(125deg,rgba(34,211,119,.09),rgba(139,108,255,.07)),var(--sup)}
.cob-confianza h3{font-size:24px;margin:0}
.cob-confianza p{margin-top:8px;color:var(--t2);font-size:15.5px}
.cob-confianza__datos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.cob-confianza__datos div{padding:16px;border-radius:16px;background:var(--sup2);border:1px solid var(--linea)}
.cob-confianza__datos b{display:block;font-size:24px;letter-spacing:-.03em;color:var(--vd,var(--v))}
.cob-confianza__datos span{display:block;margin-top:3px;font-size:13px;color:var(--t2)}

@media (max-width:1020px){
  .cob-hero{grid-template-columns:minmax(0,1fr);gap:36px;padding-top:44px}
  .cob-bento-sub{grid-template-columns:repeat(2,minmax(0,1fr))}
  .cob-confianza{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:860px){
  .cob-dolores,.cob-flow,.cob-bento-top{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:560px){
  .cob-stage{padding:14px;border-radius:22px}
  .cob-chip{display:none}
  .cob-tabs{gap:4px}
  .cob-tab{padding:7px 4px;font-size:11.5px;white-space:nowrap}
  .cob-tab b{display:none}
  .cob-bento-sub,.cob-confianza__datos{grid-template-columns:minmax(0,1fr)}
  .cob-confianza{padding:22px 18px}
}
'''

JS = '''<script>(function(){
var root=document.querySelector('[data-cob-demo]');
if(!root)return;
var tabs=[].slice.call(root.querySelectorAll('[data-cob-tab]'));
var panels=[].slice.call(root.querySelectorAll('[data-cob-panel]'));
function ir(n){
  var idx=String(n);
  tabs.forEach(function(t){
    var act=t.getAttribute('data-cob-tab')===idx;
    t.setAttribute('aria-selected',String(act));
  });
  panels.forEach(function(p){
    p.classList.toggle('activa',p.getAttribute('data-cob-panel')===idx);
  });
}
tabs.forEach(function(t){t.addEventListener('click',function(){ir(t.getAttribute('data-cob-tab'))})});
root.querySelectorAll('[data-cob-ir]').forEach(function(b){
  b.addEventListener('click',function(){ir(b.getAttribute('data-cob-ir'))});
});
var dudaBtn=root.querySelector('[data-cob-duda]'),dudaMsg=root.querySelector('[data-cob-duda-msg]');
if(dudaBtn&&dudaMsg){
  dudaBtn.addEventListener('click',function(){dudaMsg.classList.toggle('visible')});
}
var pays=[].slice.call(root.querySelectorAll('[data-cob-pay]'));
var payTxt=root.querySelector('[data-cob-pay-txt]');
pays.forEach(function(p){
  p.addEventListener('click',function(){
    pays.forEach(function(x){x.classList.remove('sel')});
    p.classList.add('sel');
    if(payTxt)payTxt.textContent=p.getAttribute('data-cob-pay');
  });
});
})()</script>'''


def render(p, wa, btns_html, ico_fn, canales_html, faq_html, rel_html, pasos, icon_map):
    """Genera el contenido <main> y el cierre para /producto/cotizaciones-y-cobros/."""
    nota = ('<p class="hero__nota"><span><i>✓</i>Sin tarjeta para probar</span>'
            '<span><i>✓</i>Desde $26.75 al mes con ITBMS</span>'
            '<span><i>✓</i>Hecho en Panamá</span></p>')

    h1 = 'Cotiza con un botón y <em>cobra sin perseguir a nadie.</em>'

    hero_visual = f'''<div class="cob-stage" data-cob-demo>
      <span class="cob-chip cob-chip--1" aria-hidden="true"><i>✓</i>0 % comisión por cobro</span>
      <span class="cob-chip cob-chip--2" aria-hidden="true"><i></i>Directo a tu Yappy o banco</span>

      <div class="cob-tabs" role="tablist" aria-label="Flujo de cotización y cobro">
        <button type="button" class="cob-tab" role="tab" aria-selected="true" data-cob-tab="0"><b>1</b>Cotización</button>
        <button type="button" class="cob-tab" role="tab" aria-selected="false" data-cob-tab="1"><b>2</b>Pago</button>
        <button type="button" class="cob-tab" role="tab" aria-selected="false" data-cob-tab="2"><b>3</b>Control</button>
      </div>

      <div class="cob-panels">
        <div class="cob-panel activa" data-cob-panel="0" role="tabpanel">
          <div class="cob-card">
            <div class="cob-card__cab">
              <div class="cob-card__cab-izq">
                <span class="cob-card__av">LE</span>
                <span><b>Panadería La Espiga</b><small>WhatsApp · Cotización al cliente</small></span>
              </div>
              <span class="chip chip--a">Esperando</span>
            </div>
            <div class="cob-chat-wrap">
              <div class="cob-msg-in">Buenas, ¿cuánto sale un pastel para 30 personas con entrega?</div>
              <div class="cob-cot">
                <div class="cob-cot__head"><b>Cotización #128</b><span>Válida 5 días</span></div>
                <div class="cob-cot__body">
                  <div class="cob-cot__row"><span>Pastel para 30 personas</span><span>$75.00</span></div>
                  <div class="cob-cot__row"><span>Entrega a domicilio</span><span>$10.00</span></div>
                  <div class="cob-cot__tot"><span>Total</span><strong>$85.00</strong></div>
                </div>
                <div class="cob-cot__btns">
                  <button type="button" class="cob-cot__btn cob-cot__btn--ok" data-cob-ir="1">✓ Aceptar</button>
                  <button type="button" class="cob-cot__btn cob-cot__btn--sec" data-cob-duda>Tengo dudas</button>
                </div>
              </div>
              <p class="cob-cot__nota" data-cob-duda-msg>Si el cliente toca «Tengo dudas», el chat pasa directo a tu equipo.</p>
            </div>
          </div>
        </div>

        <div class="cob-panel" data-cob-panel="1" role="tabpanel">
          <div class="cob-card">
            <div class="cob-card__cab">
              <div class="cob-card__cab-izq">
                <span class="cob-card__av">$</span>
                <span><b>Cobro #128 · $85.00</b><small>El cliente elige cómo pagar</small></span>
              </div>
              <span class="chip chip--v">Aceptada</span>
            </div>
            <div class="cob-pay-body">
              <span class="cob-pay-lbl">Toca una forma de pago para probar:</span>
              <button type="button" class="cob-pay sel" data-cob-pay="Yappy al +507 6552-3134 · listo">
                <span class="cob-pay__ico" style="background:#fff;border:1px solid #e6ebe8"><img src="/img/yappy.webp" alt="Yappy" width="24" height="22"></span>
                <span class="cob-pay__txt"><b>Yappy</b><small>Al número de tu negocio · directo a tu cuenta</small></span>
                <span class="cob-pay__tag">Con un toque</span>
              </button>
              <button type="button" class="cob-pay" data-cob-pay="Cuenta ACH copiada · listo para transferir">
                <span class="cob-pay__ico">{icon_map["pago"]}</span>
                <span class="cob-pay__txt"><b>Transferencia ACH</b><small>Datos de tu cuenta bancaria listos</small></span>
              </button>
              <button type="button" class="cob-pay" data-cob-pay="Pago en efectivo al recibir registrado">
                <span class="cob-pay__ico">{icon_map["check"]}</span>
                <span class="cob-pay__txt"><b>Efectivo</b><small>Al entregar o en el local</small></span>
              </button>
              <div class="cob-pay-foot">
                <span data-cob-pay-txt>Yappy al +507 6552-3134 · listo</span>
                <button type="button" class="cob-pay-next" data-cob-ir="2">Ver en tu panel →</button>
              </div>
            </div>
          </div>
        </div>

        <div class="cob-panel" data-cob-panel="2" role="tabpanel">
          <div class="cob-card cob-ledger">
            <div class="cob-card__cab">
              <div class="cob-card__cab-izq">
                <span class="cob-card__av">✓</span>
                <span><b>Cobros del negocio</b><small>Cada monto con fecha y estado</small></span>
              </div>
              <span class="chip chip--v">Al día</span>
            </div>
            <div class="fila"><span class="av2" style="background:#4a7bd8">LP</span><span><b>Luis Pérez</b><small>$230.00 · Yappy</small></span><span class="chip chip--v">Confirmado</span></div>
            <div class="fila fila--nueva"><span class="av2" style="background:#0e8a56">AG</span><span><b>Ana González</b><small>$85.00 · comprobante adjunto</small></span><span class="chip chip--a">Por confirmar</span></div>
            <div class="fila"><span class="av2" style="background:#e08a4f">MR</span><span><b>María Rodríguez</b><small>$120.00 · vence hoy</small></span><span class="chip chip--r">Recordatorio</span></div>
            <div class="cob-ledger__foot"><span>Tú confirmas cuando ves el dinero</span><b>$0 comisión</b></div>
          </div>
        </div>
      </div>

      <p class="cob-stage__hint">Haz clic en «Aceptar» o en las pestañas para recorrer el flujo.</p>
    </div>'''

    dolor_visuales = [
        '<div class="cob-v-chat" aria-hidden="true"><span>Pastel $75 + $10 envío</span><span>¿Cuál cotización me mandaste?</span><span>Creo que eran $80…</span></div>',
        '<div class="cob-v-cap" aria-hidden="true"><span class="cob-v-cap__img">IMG</span><span><b>Captura_pago_1042.jpg</b><small>¿Ya cayó en el banco o es vieja?</small></span></div>',
        '<div class="cob-v-debe" aria-hidden="true"><div><span>Carlos · $65.00</span><em class="d1">Sin registro</em></div><div><span>Sofía · $140.00</span><em class="d2">Vence ¿hoy?</em></div></div>',
    ]
    dolor_cards = "".join(
        f'<article class="cob-dolor"><div class="cob-dolor__vis">{dolor_visuales[i]}</div>'
        f'<div class="cob-dolor__txt"><span class="cob-dolor__num">0{i + 1}</span><h3>{H.escape(t)}</h3><p>{H.escape(x)}</p></div></article>'
        for i, (t, x) in enumerate(p["dolor"])
    )

    inc = {t: x for t, x in p["incluye"]}

    bento = f'''<div class="cob-bento-top">
      <article class="cob-bc">
        <div class="cob-bc__vis" aria-hidden="true">
          <div class="cb-mini-cot">
            <div class="cb-mini-cot__top"><span>Cotización #128</span><strong>$85.00</strong></div>
            <div class="cb-mini-cot__btns"><span>✓ Aceptar</span><span>Tengo dudas</span></div>
            <div class="cb-mini-toast">Cotización aceptada · cobro creado</div>
          </div>
        </div>
        <div class="cob-bc__txt">
          <div class="cob-bc__head"><span class="cob-bc__ico">{icon_map["check"]}</span><h3>Cotización con botón</h3></div>
          <p>{H.escape(inc["Cotización con botón"])}</p>
        </div>
      </article>
      <article class="cob-bc">
        <div class="cob-bc__vis" aria-hidden="true">
          <div class="cb-comp">
            <div class="cb-comp__card">
              <span class="cb-comp__thumb">JPG</span>
              <span><b>Comprobante · $85.00</b><small>Ana González · Yappy</small></span>
            </div>
            <div class="cb-comp__acc"><span>Confirmar pago</span><span>Pedir otra foto</span></div>
          </div>
        </div>
        <div class="cob-bc__txt">
          <div class="cob-bc__head"><span class="cob-bc__ico">{icon_map["escudo"]}</span><h3>Comprobantes</h3></div>
          <p>{H.escape(inc["Comprobantes"])}</p>
        </div>
      </article>
    </div>

    <div class="cob-bento-sub">
      <article class="cob-bc">
        <div class="cob-bc__vis" aria-hidden="true">
          <div class="cb-metodos">
            <span><img src="/img/yappy.webp" alt="" width="20" height="18">Yappy</span>
            <span>ACH</span>
            <span>Efectivo</span>
            <span>Enlace</span>
          </div>
        </div>
        <div class="cob-bc__txt">
          <div class="cob-bc__head"><span class="cob-bc__ico">{icon_map["pago"]}</span><h3>Tus formas de pago</h3></div>
          <p>{H.escape(inc["Tus formas de pago"])}</p>
        </div>
      </article>
      <article class="cob-bc">
        <div class="cob-bc__vis" aria-hidden="true">
          <div class="cb-fecha">
            <b>$85.00</b>
            <small>Vence el 20 dic</small>
            <em>Por cobrar</em>
          </div>
        </div>
        <div class="cob-bc__txt">
          <div class="cob-bc__head"><span class="cob-bc__ico">{icon_map["reloj"]}</span><h3>Cobros con fecha</h3></div>
          <p>{H.escape(inc["Cobros con fecha"])}</p>
        </div>
      </article>
      <article class="cob-bc">
        <div class="cob-bc__vis" aria-hidden="true">
          <div class="cb-rec">
            <span>1 día antes<b>Auto</b></span>
            <span>3 días vencido<b>1 vez</b></span>
          </div>
        </div>
        <div class="cob-bc__txt">
          <div class="cob-bc__head"><span class="cob-bc__ico">{icon_map["rayo"]}</span><h3>Recordatorios</h3></div>
          <p>{H.escape(inc["Recordatorios"])}</p>
        </div>
      </article>
      <article class="cob-bc">
        <div class="cob-bc__vis" aria-hidden="true">
          <div class="cb-seg">
            <div><span>Esperando</span><b>4</b></div>
            <div><span>Aceptadas</span><b>11</b></div>
            <div><span>Perdidas</span><b>1</b></div>
          </div>
        </div>
        <div class="cob-bc__txt">
          <div class="cob-bc__head"><span class="cob-bc__ico">{icon_map["grafica"]}</span><h3>Seguimiento</h3></div>
          <p>{H.escape(inc["Seguimiento"])}</p>
        </div>
      </article>
    </div>'''

    pasos_html = "".join(
        f'<div class="pg-tj"><span class="pg-tj__n">{i}</span><h3>{t}</h3><p>{x}</p></div>'
        for i, (t, x) in enumerate(pasos, 1)
    )

    cuerpo = f'''<main>
  <section class="w pg-hero cob-hero">
    <div>
      <nav class="pg-miga" aria-label="Ruta"><a href="/">Inicio</a><span>/</span><span>Producto</span><span>/</span><span>{H.escape(p["menu"])}</span></nav>
      <p class="pg-etq">{ico_fn(p["ico"])}{H.escape(p["etq"])}</p>
      <h1 class="titular">{h1}</h1>
      <p class="hero__sub">{H.escape(p["sub"])}</p>
      {btns_html}
      {nota}
    </div>
    {hero_visual}
  </section>

  <section class="w cob-strip" aria-label="Formas de pago compatibles">
    <div class="cob-strip__in">
      <span class="cob-strip__lbl">Cobra directo con lo que tus clientes ya usan:</span>
      <div class="cob-strip__items">
        <span class="cob-pill"><img src="/img/yappy.webp" alt="Yappy" width="24" height="22">Yappy</span>
        <span class="cob-pill">{icon_map["pago"]}Transferencia ACH</span>
        <span class="cob-pill">{icon_map["check"]}Efectivo</span>
        <span class="cob-pill">{icon_map["enlace"]}Tu enlace de pago</span>
      </div>
    </div>
  </section>

  <section class="w sec">
    <div class="sec__cab">
      <span class="etiqueta">El problema</span>
      <h2>{H.escape(p["dolor_h2"])}</h2>
      <p>Cotizar por mensaje suelto y revisar fotos sin orden hace que se pierdan ventas y cobros.</p>
    </div>
    <div class="cob-dolores">{dolor_cards}</div>
  </section>

  <section class="w sec">
    <div class="sec__cab">
      <span class="etiqueta">Cómo funciona</span>
      <h2>De la cotización al pago confirmado, en orden</h2>
      <p>El cliente responde en el mismo chat y tú mantienes el control de cada dólar que entra.</p>
    </div>
    <div class="cob-flow">
      <article class="cob-flow__item">
        <div class="cob-flow__top"><span class="cob-flow__n">1</span><span class="cob-flow__tag">En el chat</span></div>
        <h3>Mandas la cotización lista</h3>
        <p>El cliente ve el detalle, el total y dos botones claros: aceptar o preguntar sus dudas.</p>
      </article>
      <article class="cob-flow__item">
        <div class="cob-flow__top"><span class="cob-flow__n">2</span><span class="cob-flow__tag">Al toque</span></div>
        <h3>Salen tus formas de pago</h3>
        <p>Al aceptar, se crea el cobro con fecha de vencimiento y el cliente ve tu Yappy, ACH o efectivo.</p>
      </article>
      <article class="cob-flow__item">
        <div class="cob-flow__top"><span class="cob-flow__n">3</span><span class="cob-flow__tag">Sin engaños</span></div>
        <h3>Tú confirmas el ingreso</h3>
        <p>El comprobante queda guardado en el cobro y lo apruebas solo cuando ves el dinero en tu cuenta.</p>
      </article>
    </div>
  </section>

  <section class="w sec">
    <div class="sec__cab">
      <span class="etiqueta">{H.escape(p["incluye_h2"])}</span>
      <h2>Todo para cotizar y cobrar sin desorden</h2>
      <p>En la misma bandeja, con los canales que ya usan tus clientes.</p>
      {canales_html}
    </div>
    {bento}
  </section>

  <section class="w sec">
    <div class="cob-confianza">
      <div>
        <h3>El dinero va directo de tu cliente a ti</h3>
        <p>Enlaza no intermedia ni retiene tus pagos. Configuras tu número de Yappy, tu cuenta bancaria o tu enlace y tú confirmas cada comprobante viendo tu banco real.</p>
      </div>
      <div class="cob-confianza__datos">
        <div><b>0 %</b><span>Comisión de Enlaza por cada cobro</span></div>
        <div><b>100 %</b><span>Control al confirmar comprobantes</span></div>
      </div>
    </div>
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>Empiezas hoy mismo</h2><p>Sin instalar nada ni saber de tecnología. Si te trabas, te ayudamos por WhatsApp.</p></div>
    <div class="pg-pasos">{pasos_html}</div>
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>Preguntas frecuentes</h2></div>
    {faq_html}
  </section>

  <section class="w sec">
    <div class="sec__cab"><h2>También te puede servir</h2></div>
    <div class="pg-rel">{rel_html}</div>
  </section>
</main>

<section class="w fin">
  <h2>Pruébalo un día. Si no te sirve, no pagas.</h2>
  <p>O escríbenos al +507 6552-3134 y con gusto te lo mostramos.</p>
  {btns_html}
</section>
{JS}
'''
    return cuerpo
