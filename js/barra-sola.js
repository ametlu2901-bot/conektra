/* Lo genera barra_igual.py: no editar a mano. */
(function(){
var barra=document.querySelector('.barra'),r=document.documentElement,gs=[].slice.call(document.querySelectorAll('.mn__g')),boton=document.querySelector('.mn-boton'),movil=matchMedia('(max-width:1100px)'),t=null;
function cerrar(g){g.classList.remove('abierto');g.querySelector('.mn__b').setAttribute('aria-expanded','false')}
function abrir(g){gs.forEach(function(x){if(x!==g)cerrar(x)});g.classList.add('abierto');g.querySelector('.mn__b').setAttribute('aria-expanded','true')}
gs.forEach(function(g){
  // en computadora el mouse ya lo abrió: el clic no lo cierra (solo en el menú del celular abre y cierra)
  g.querySelector('.mn__b').addEventListener('click',function(){if(!movil.matches){abrir(g);return}g.classList.contains('abierto')?cerrar(g):abrir(g)});
  g.addEventListener('mouseenter',function(){if(movil.matches)return;clearTimeout(t);abrir(g)});
  g.addEventListener('mouseleave',function(){if(movil.matches)return;t=setTimeout(function(){cerrar(g)},160)});
});
document.addEventListener('click',function(e){if(!e.target.closest('.mn__g'))gs.forEach(cerrar)});
addEventListener('keydown',function(e){if(e.key==='Escape'){gs.forEach(cerrar);menu(false)}});
function menu(si){barra.classList.toggle('barra--menu',si);r.classList.toggle('menu-abierto',si);boton&&boton.setAttribute('aria-expanded',String(si));if(!si)gs.forEach(cerrar)}
boton&&boton.addEventListener('click',function(){menu(!barra.classList.contains('barra--menu'))});
movil.addEventListener&&movil.addEventListener('change',function(){menu(false)});
})();
(function(){
var barra=document.querySelector('.barra');
function ver(){barra.classList.toggle('barra--flota',scrollY>24)}
addEventListener('scroll',ver,{passive:true});ver();
})();
(function(){
var entrar=document.querySelector('.entrar-menu');
if(!entrar)return;
document.addEventListener('click',function(e){if(entrar.open&&!entrar.contains(e.target))entrar.open=false});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&entrar.open){entrar.open=false;entrar.querySelector('summary').focus()}});
})();
