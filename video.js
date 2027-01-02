// Videochamada (PeerJS), independente do jogo: vive na página principal. Nada é gravado.
// Só toca quem está ligado como adversário na sala ou como amigo aceite; a câmara só liga com um toque da própria pessoa.
window.Video=(()=>{
  const C=new Map(), calls=new Set(), soltas=new Set();
  let peer=null,meu='',lib=null,mine=null,remote=null,com=null,ring=null,toca=0,caller=false,asking=false,msg='',tok=0,prazo=0,fora=0,mudo=null;
  const box=()=>document.getElementById('vc'), B=(a,t,c='')=>`<button type="button" data-v="${a}" class="${c}">${t}</button>`;
  const on=k=>!!mine?.getTracks().some(t=>t.kind===k&&t.enabled);
  const som=()=>{try{mudo??=new (window.AudioContext||window.webkitAudioContext)();mudo.resume();[660,880,660,880].forEach((f,i)=>{const o=mudo.createOscillator(),g=mudo.createGain(),t=mudo.currentTime+i*.16;o.frequency.value=f;g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.15);o.connect(g).connect(mudo.destination);o.start(t);o.stop(t+.16)})}catch{}try{navigator.vibrate?.(300)}catch{}};
  function draw(){
    const b=box();if(!b)return;
    if(mine){
      if(!b.querySelector('.b'))b.innerHTML=`<div class="b"><video class="r" playsinline autoplay aria-label="Vídeo da outra pessoa"></video><video class="m" playsinline autoplay muted aria-label="O seu vídeo"></video><div class="k"></div></div><p role="status"></p>`;
      const m=b.querySelector('.m'),r=b.querySelector('.r'),p=b.querySelector('p');
      if(m.srcObject!==mine){m.srcObject=mine;m.muted=true;m.play?.().catch(()=>{})}
      if(r.srcObject!==remote){r.srcObject=remote;r.play?.().catch(()=>{})}
      m.classList.toggle('off',!on('video'));
      b.querySelector('.k').innerHTML=B('mic',on('audio')?'Calar':'Falar')+B('cam',on('video')?'Tapar':'Mostrar')+B('off','Desligar','no');
      p.textContent=msg||(remote?'Em chamada com '+(com?.nome||''):'A chamar '+(com?.nome||'')+'…');
    }else if(ring){
      b.innerHTML='<div class="q"><span role="alert"></span><div>'+B('yes','Atender','yes')+B('nope','Agora não')+'</div></div>'+(msg?'<p class="q" role="alert"></p>':'');
      b.querySelector('span').textContent=ring.nome+' está a ligar por vídeo.';if(msg)b.querySelector('p').textContent=msg;
    }else{
      b.innerHTML=(asking?'<p class="q">A ligar a câmara…</p>':window.Casa?.barra()||'')+(msg?'<p class="q" role="alert"></p>':'');
      if(msg)b.lastElementChild.textContent=msg;
    }
    window.Casa?.pinta?.();
  }
  const diz=t=>{msg=t;draw();const k=t;setTimeout(()=>{if(msg===k&&!mine){msg='';draw()}},7000)};
  async function cam(){
    const k=++tok;asking=true;msg='';draw();
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw {name:'NoMedia'};
      const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:{facingMode:'user',width:{ideal:480},height:{ideal:360},frameRate:{max:24}}});
      if(k!==tok){s.getTracks().forEach(t=>t.stop());return false}
      mine=s;return true;
    }catch(e){if(k===tok)diz(e?.name==='NotAllowedError'?'Falta autorizar a câmara e o microfone nas definições do navegador.':e?.name==='NotFoundError'?'Não encontrei câmara ou microfone.':'Não consegui ligar a câmara. Experimente abrir no Chrome ou no Safari.');return false}
    finally{if(k===tok)asking=false}
  }
  function follow(c){
    calls.add(c);
    c.on('stream',s=>{if(!calls.has(c))return;clearTimeout(prazo);remote=s;msg='';draw()});
    const end=()=>{if(!calls.delete(c))return;if(!calls.size&&mine){const q=com?.nome,f=!!remote;stop();diz(f?'A videochamada terminou.':(q||'A outra pessoa')+' não atendeu.')}};
    c.on('close',end);c.on('error',end);
    c.peerConnection?.addEventListener('connectionstatechange',()=>{const s=c.peerConnection?.connectionState;if(s==='failed'||s==='closed')end();
      else if(s==='disconnected')setTimeout(()=>{if(c.peerConnection?.connectionState==='disconnected')end()},10000)});
  }
  function marca(){const e=com&&C.get(com.id);if(peer&&!peer.destroyed&&meu&&e?.vid&&mine&&caller&&!calls.size)try{const c=peer.call(e.vid,mine);if(c)follow(c)}catch{}}
  function stop(){tok++;asking=false;clearTimeout(prazo);mine?.getTracks().forEach(t=>t.stop());mine=null;remote=null;caller=false;com=null;const cs=[...calls];calls.clear();cs.forEach(c=>{try{c.close()}catch{}});arruma()}
  const cala=()=>{clearInterval(toca);toca=0};
  function larga(){const r=ring;ring=null;cala();try{r?.c.close()}catch{}}
  async function liga(id){
    const e=C.get(id);if(!e||asking||mine)return;
    if(ring&&ring.id===id)return act.yes();
    com={id,nome:e.nome};if(!await cam()){com=null;draw();return}
    caller=true;prazo=setTimeout(()=>{if(mine&&!remote){const q=com?.nome;stop();diz(q+' não atendeu.')}},40000);marca();draw();avisa(id);
  }
  const act={
    async yes(){const r=ring;if(!r||asking)return;cala();com={id:r.id,nome:r.nome};if(await cam()){if(ring!==r){stop();diz('A chamada já tinha terminado.');return}ring=null;follow(r.c);r.c.answer(mine)}else{com=null;larga()}draw()},
    nope(){larga();draw()}, off(){stop();msg='';draw()},
    mic(){mine?.getAudioTracks().forEach(t=>t.enabled=!t.enabled);draw()},
    cam(){mine?.getVideoTracks().forEach(t=>t.enabled=!t.enabled);draw()}
  };
  function recebe(c,e){
    if(mine){if(com?.id===e.id||C.get(com?.id)?.vid===c.peer){follow(c);c.answer(mine)}else{try{c.close()}catch{}}return}
    if(ring){if(ring.c.peer!==c.peer){try{c.close()}catch{}return}larga()}
    ring={c,id:e.id,nome:e.nome};c.on('close',()=>{if(ring?.c===c){ring=null;cala();draw()}});msg='';som();cala();toca=setInterval(som,3000);draw();
  }
  const quem=v=>[...C.values()].find(e=>e.vid&&e.vid===v);
  // ---- endereço de vídeo deste telemóvel ----
  const traz=()=>window.Peer?Promise.resolve():lib??=new Promise((ok,no)=>{const e=document.createElement('script');
    e.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.3/dist/peerjs.min.js';e.onload=ok;e.onerror=()=>{lib=null;e.remove();no(Error('lib'))};document.head.append(e)});
  let abrindo=0;
  function abre(){
    const k=++abrindo;traz().then(()=>{if(k!==abrindo||!C.size)return;try{peer?.destroy()}catch{}
      const p=peer=new window.Peer();meu='';
      p.on('open',id=>{if(peer!==p)return;meu=id||p.id;C.forEach(e=>avisa(e.id));marca()});
      p.on('disconnected',()=>{if(peer===p&&!p.destroyed)setTimeout(()=>{try{if(peer===p)p.reconnect()}catch{}},1500)});
      p.on('error',e=>{if(peer!==p)return;
        if(e?.type==='peer-unavailable'){const x=com&&C.get(com.id);if(x){x.vid='';const cs=[...calls];calls.clear();cs.forEach(c=>{try{c.close()}catch{}});avisa(x.id)}}
        else if(p.destroyed&&!mine)setTimeout(()=>{if(peer===p)abre()},4000)});
      p.on('call',c=>{if(peer!==p){try{c.close()}catch{}return}const e=quem(c.peer);if(e)recebe(c,e);else{soltas.add(c);setTimeout(()=>{if(soltas.delete(c))try{c.close()}catch{}},6000)}});
    }).catch(()=>setTimeout(()=>{if(k===abrindo&&C.size)abre()},6000));
  }
  function arruma(){if(!C.size&&!mine&&!ring&&peer){abrindo++;try{peer.destroy()}catch{}peer=null;meu=''}}
  function avisa(id){const e=C.get(id);if(e)e.diz({eu:meu,tu:e.vid||'',...(e.mais?.()||{})})}
  setInterval(()=>C.forEach(e=>{if(!meu||!e.vid||e.conf!==meu)avisa(e.id)}),4000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)fora=Date.now();else if(C.size&&!mine&&!ring&&fora&&Date.now()-fora>5000)abre()});
  document.addEventListener('click',e=>{const a=e.target.closest?.('[data-v]')?.dataset.v;if(a&&act[a])act[a]()});
  return {liga,draw,diz,
    get ocupado(){return !!(mine||asking||ring)},
    // dá a conhecer uma pessoa a quem se pode ligar; diz() é o canal por onde se trocam os endereços
    contacto(id,nome,diz,mais){const e=C.get(id);if(e){e.nome=nome;e.diz=diz;e.mais=mais;avisa(id);return}
      C.set(id,{id,nome,diz,mais,vid:'',conf:''});if(!peer||peer.destroyed)abre();avisa(id);draw()},
    tira(id){if(!C.delete(id))return;if(ring?.id===id&&!quem(ring.c.peer))larga();arruma();draw()},
    recado(id,d){const e=C.get(id);if(!e||!d)return;const v=String(d.eu||'');e.conf=String(d.tu||'');
      if(v&&v!==e.vid){e.vid=v;if(com?.id===id)marca();for(const c of soltas)if(c.peer===v){soltas.delete(c);recebe(c,e)}}
      if(e.conf!==meu||(v&&!d.tu))avisa(id)}};
})();
