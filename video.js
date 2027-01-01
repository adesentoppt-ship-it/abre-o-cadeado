// Videochamada entre os dois jogadores, pela mesma ligação do jogo (PeerJS). Nada é gravado.
// A câmara só liga quando a própria pessoa toca em "Ligar vídeo" ou "Atender".
window.Video=(()=>{
  let peer=null,other='',name='',mine=null,ring=null,calls=new Set(),caller=false,asking=false,msg='',box=null,remote=null,tok=0;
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
    if(!peer){b.innerHTML='';return}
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
      if(k!==tok||!peer){s.getTracks().forEach(t=>t.stop());return false}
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
      name=String(n||'').slice(0,12);if(peer===p&&other===id)return;
      const again=mine&&caller,same=peer===p;peer=p;other=id;ring=null;
      if(!same)p.on('call',c=>{
        if(peer!==p||c.peer!==other){try{c.close()}catch{}return}
        if(mine){follow(c);c.answer(mine);return}
        ring=c;c.on('close',()=>{if(ring===c){ring=null;draw()}});msg='';draw();if(typeof beep==='function')beep([660,880,660,880])});
      if(mine){const cs=[...calls];calls.clear();cs.forEach(c=>{try{c.close()}catch{}});remote=null}
      if(again)call();draw();
    },
    end(){window.Perfil?.bar(null);stop();try{ring?.close()}catch{}ring=null;peer=null;other='';msg='';if(box)draw()}
  };
})();
