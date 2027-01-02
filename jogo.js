// Cada jogo abre dentro da página principal (jogos.html), para a videochamada não cair ao mudar de jogo.
(()=>{
  const nome=(location.pathname.split('/').pop()||'index.html').replace('.html','')||'index', casa=()=>{try{return parent!==window&&parent.Casa||null}catch{return null}};
  if(parent===window&&!/[?&]solo/.test(location.search)){const s=(location.hash.match(/^#(sala[1-6])$/)||[])[1];location.replace('jogos.html#'+nome+(s?'/'+s:''))}
  window.Video={link(p,id,n,dv){Perfil.bar(dv,n);casa()?.jogo(p,id,n)},end(){Perfil.bar(null);casa()?.jogoFim()}};
  window.Sair=()=>{document.getElementById('b-home')?.click()};
  addEventListener('click',e=>{const a=e.target.closest?.('a[href="jogos.html"]');if(a&&casa()){e.preventDefault();casa().menu()}},true);
})();
