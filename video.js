// Videochamada entre os dois jogadores (PeerJS). Os telemóveis combinam-na pela ligação do jogo. Nada é gravado.
// A câmara só liga quando a própria pessoa toca em "Ligar vídeo" ou "Atender".
window.Video=(()=>{
  let rede=null,viz='',meu='',bate=0,peer=null,other='',lib=null,name='',mine=null,ring=null,calls=new Set(),caller=false,asking=false,msg='',box=null,remote=null,tok=0;
  const css=`#vc{position:sticky;top:6px;z-index:5;margin:0 0 8px;font:700 15px/1.3 Nunito,system-ui,sans-serif}
#vc .b{display:flex;gap:8px;align-items:stretch;background:#1b1c3a;border-radius:16px;padding:7px}
#vc video{display:block;width:0;height:108px;object-fit:cover;border-radius:10px;background:#3a3c63}
#vc .r{flex:1.5 1 0}#vc .m{flex:1 1 0;transform:scaleX(-1)}#vc .m.off{opacity:.25}
#vc .k{display:grid;grid-template-columns:1fr;gap:5px;flex:none;width:86px}
#vc button{min-height:44px;width:100%;padding:4px 8px;font:inherit;border:0;border-radius:12px;box-shadow:none;background:#fffdf6;color:#1b1c3a;cursor:pointer}
#vc .k button{min-height:32px;font-size:14px}#vc .no{background:#d3222f;color:#fff}#vc .yes{background:#1b7f45;color:#fff}
#vc .q{background:#fffdf6;color:#1b1c3a;border:3px solid #1b1c3a;border-radius:16px;padding:9px 12px}#vc .q div{display:flex;gap:8px;margin-top:7px}#vc p{margin:4px 0}`;
  function el(){
    if(box?.isConnected)return box;
    if(!box){const s=document.createElement('style');s.textContent=css;document.head.append(s);box=document.createElement('div');box.id='vc';
      box.addEventListener('click',e=>{const a=e.target.closest('[data-v]')?.dataset.v;if(a){e.stopPropagation();act[a]()}})}
    document.querySelector('main header').after(box);return box;
  }
  const B=(a,t,c='')=>`<button type="button" data-v="${a}" class="${c}">${t}</button>`;
  const on=k=>mine?.getTracks().some(t=>t.kind===k&&t.enabled);
  function draw(){
    const b=el();
    if(!rede){b.innerHTML='';return}
    if(mine){
      if(!b.querySelector('.b'))b.innerHTML=`<div class="b"><video class="r" playsinline autoplay aria-label="Vídeo do outro jogador"></video><video class="m" playsinline autoplay muted aria-label="O seu vídeo"></video><div class="k"></div></div><p role="status"></p>`;
      const m=b.querySelector('.m'),r=b.querySelector('.r');
      if(m.srcObject!==mine){m.srcObject=mine;m.muted=true;m.play?.().catch(()=>{})}
      if(r.srcObject!==remote){r.srcObject=remote;r.play?.().catch(()=>{})}
      m.classList.toggle('off',!on('video'));
      b.querySelector('.k').innerHTML=B('mic',on('audio')?'Calar':'Falar')+B('cam',on('video')?'Tapar':'Mostrar')+B('off','Desligar','no');
      const p=b.querySelector('p');p.textContent=msg||(remote?'':'A chamar'+(name?' '+name:'')+'…');p.hidden=!p.textContent;
      return;
    }
    b.innerHTML=ring?'<div class="q"><span></span><div>'+B('yes','Atender','yes')+B('nope','Agora não')+'</div></div>'
      :B('go',asking?'A ligar a câmara…':'Ligar vídeo')+(msg?'<p class="q" role="alert"></p>':'');
    if(ring)b.querySelector('span').textContent=(name||'O outro jogador')+' quer fazer uma videochamada.';
    else if(msg)b.querySelector('p').textContent=msg;
  }
  async function cam(){
    const k=tok;asking=true;msg='';draw();
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw {name:'NoMedia'};
      const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:{facingMode:'user',width:{ideal:480},height:{ideal:360},frameRate:{max:24}}});
      if(k!==tok||!rede){s.getTracks().forEach(t=>t.stop());return false}
      mine=s;return true;
    }catch(e){if(k===tok)msg=e?.name==='NotAllowedError'?'Falta autorizar a câmara e o microfone nas definições do navegador.':e?.name==='NotFoundError'?'Não encontrei câmara ou microfone.':'Não consegui ligar a câmara. Experimente abrir no Chrome ou no Safari.';return false}
    finally{asking=false}
  }
  function follow(c){
    calls.add(c);
    c.on('stream',s=>{if(!calls.has(c))return;remote=s;msg='';draw()});
    const end=()=>{if(!calls.delete(c))return;if(!calls.size&&mine){remote=null;stop();msg='A videochamada terminou.';draw()}};
    c.on('close',end);c.on('error',end);
    c.peerConnection?.addEventListener('connectionstatechange',()=>{const s=c.peerConnection?.connectionState;if(s==='failed'||s==='closed')end();
      else if(s==='disconnected')setTimeout(()=>{if(c.peerConnection?.connectionState==='disconnected')end()},8000)});
  }
  const traz=()=>window.Peer?Promise.resolve():lib??=new Promise((ok,no)=>{const e=document.createElement('script');
    e.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.3/dist/peerjs.min.js';e.onload=ok;e.onerror=()=>{lib=null;e.remove();no(Error('lib'))};document.head.append(e)});
  const avisa=()=>{if(rede&&viz)rede.diz(viz,{eu:meu,tu:other})};
  function abre(){ // cria o meu endereço de vídeo
    const r=rede;traz().then(()=>{if(rede!==r||!r)return;try{peer?.destroy()}catch{}
      const p=peer=new window.Peer();meu='';
      p.on('open',id=>{if(peer!==p)return;meu=id||p.id;avisa()});
      p.on('disconnected',()=>{if(peer===p&&!p.destroyed)setTimeout(()=>{try{peer===p&&p.reconnect()}catch{}},1500)});
      p.on('error',e=>{if(peer!==p)return;if(e?.type==='peer-unavailable'){other='';avisa()}else if(p.destroyed&&!mine)setTimeout(()=>{if(peer===p)abre()},4000)});
      p.on('call',c=>{
        if(peer!==p||c.peer!==other){try{c.close()}catch{}return}
        if(mine){follow(c);c.answer(mine);return}
        ring=c;c.on('close',()=>{if(ring===c){ring=null;draw()}});msg='';draw();if(typeof beep==='function')beep([660,880,660,880])});
    }).catch(()=>{setTimeout(()=>{if(rede===r&&r)abre()},6000)});
  }
  function recado(m){if(m.de!==viz||!m.d)return;const novo=String(m.d.eu||'');
    if(novo&&novo!==other){other=novo;if(mine&&caller&&!calls.size)call()}
    if(m.d.tu!==meu)avisa()}
  let fora=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)fora=Date.now();else if(rede&&!mine&&!ring&&fora&&Date.now()-fora>5000)abre()});
  function call(){if(peer&&other&&mine&&!peer.destroyed)try{const c=peer.call(other,mine);if(c)follow(c)}catch{}}
  function stop(){tok++;mine?.getTracks().forEach(t=>t.stop());mine=null;remote=null;caller=false;const cs=[...calls];calls.clear();cs.forEach(c=>{try{c.close()}catch{}})}
  const act={
    async go(){if(asking||mine)return;if(await cam()){caller=true;if(ring){const c=ring;ring=null;follow(c);c.answer(mine)}else call()}draw()},
    async yes(){const c=ring;if(!c||asking)return;if(await cam()){ring=null;follow(c);c.answer(mine)}else{ring=null;try{c.close()}catch{}}draw()},
    nope(){const c=ring;ring=null;try{c?.close()}catch{}draw()},
    off(){stop();msg='';draw()},
    mic(){mine?.getAudioTracks().forEach(t=>t.enabled=!t.enabled);draw()},
    cam(){mine?.getVideoTracks().forEach(t=>t.enabled=!t.enabled);draw()}
  };
  return {
    // chama-se quando os dois jogadores estão ligados; só aceita chamadas desse jogador
    link(p,id,n,dv){
      window.Perfil?.bar(dv,n);
      name=String(n||'').slice(0,12);if(rede===p&&viz===id)return;
      const mesma=rede===p;rede=p;viz=id;
      if(!mesma)p.on('v',m=>{if(rede===p)recado(m)});
      if(!peer||peer.destroyed)abre();avisa();clearInterval(bate);bate=setInterval(avisa,4000);draw();
    },
    end(){window.Perfil?.bar(null);stop();try{ring?.close()}catch{}ring=null;clearInterval(bate);try{peer?.destroy()}catch{}rede=null;viz=meu='';peer=null;other='';msg='';if(box)draw()}
  };
})();
