/* Lo genera barra_igual.py: no editar a mano. */
(function(){
var entrar=document.querySelector('.entrar-menu');
if(!entrar)return;
document.addEventListener('click',function(e){if(entrar.open&&!entrar.contains(e.target))entrar.open=false});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&entrar.open){entrar.open=false;entrar.querySelector('summary').focus()}});
})();
