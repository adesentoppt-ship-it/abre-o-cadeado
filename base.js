// Base comum dos jogos: ecrãs, jogar no mesmo telemóvel, contra o computador e à distância (PeerJS, sem contas).
// Quem cria o jogo guarda o estado G; o outro envia jogadas e recebe o estado.
const $=i=>document.getElementById(i), COL=['#2447d6','#d3222f'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const copy=o=>JSON.parse(JSON.stringify(o)), wait=ms=>new Promise(r=>setTimeout(r,ms));
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
const pick=a=>a[Math.floor(Math.random()*a.length)], shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const slow=!matchMedia('(prefers-reduced-motion:reduce)').matches;
let mudo=false,ac;
function beep(ns,type='triangle'){
  if(mudo)return;
  try{ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume();
    ns.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.11;
      o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);
      o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.22)})}catch{}
}
function party(){
  for(let i=0;i<36&&slow;i++){const e=document.createElement('i');
    e.style.cssText=`position:fixed;top:-20px;left:${Math.random()*100}%;width:11px;height:16px;pointer-events:none;background:${['#2447d6','#d3222f','#fffdf6','#ffcb3d'][i%4]}`;
    document.body.append(e);e.animate([{},{transform:`translate(${Math.random()*120-60}px,108vh) rotate(720deg)`}],{duration:2200+Math.random()*900,delay:Math.random()*600,easing:'ease-in',fill:'forwards'}).onfinish=()=>e.remove()}
}
// Piparote: arrasta-se o dedo na direção do lance; cb recebe [dx,dy] em unidades do desenho (3 a 26)
function flick(svg,from,color,cb){
  let s=null,v=null,g=null;
  const at=e=>{const r=svg.getBoundingClientRect(),k=svg.viewBox.baseVal.width/r.width;return [(e.clientX-r.left)*k,(e.clientY-r.top)*k]};
  const end=ok=>{const w=v;s=v=null;g?.remove();g=null;if(ok&&w)cb(w)};
  svg.onpointerdown=e=>{s=at(e);v=null;try{svg.setPointerCapture(e.pointerId)}catch{}};
  svg.onpointermove=e=>{if(!s)return;const p=at(e);let x=p[0]-s[0],y=p[1]-s[1],l=Math.hypot(x,y);
    g?.remove();g=null;if(l<3){v=null;return}
    if(l>26){x*=26/l;y*=26/l;l=26}v=[x,y];
    const [a,b]=from,ux=x/l,uy=y/l,X=a+x,Y=b+y;
    g=document.createElementNS('http://www.w3.org/2000/svg','path');
    g.setAttribute('d',`M${a} ${b}L${X} ${Y}M${X-ux*4-uy*3} ${Y-uy*4+ux*3}L${X} ${Y}L${X-ux*4+uy*3} ${Y-uy*4-ux*3}`);
    for(const [k,w] of Object.entries({fill:'none',stroke:color,'stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round'}))g.setAttribute(k,w);svg.append(g)};
  svg.onpointerup=()=>end(true);svg.onpointercancel=()=>end(false);
}
async function slide(el,path,ms){
  const T=slow?ms:1,t0=performance.now();
  for(;;){const k=Math.min(1,(performance.now()-t0)/T),i=(1-(1-k)**2.2)*(path.length-1),a=Math.floor(i),b=Math.min(path.length-1,a+1),f=i-a;
    el.setAttribute('transform',`translate(${path[a][0]+(path[b][0]-path[a][0])*f} ${path[a][1]+(path[b][1]-path[a][1])*f})`);
    if(k===1)return;await Promise.race([new Promise(requestAnimationFrame),wait(60)])}
}
function Jogo(C){
  document.title=C.title;
  document.body.innerHTML=`<main><header><h1>${C.title}</h1><button id="snd" aria-pressed="true">Som: sim</button></header><div id="msg" role="status"></div><div id="stage"></div><section id="panel"></section></main>`;
  const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(C.id+'-'+k))??d}catch{return d}};
  const save=(k,v)=>{try{localStorage.setItem(C.id+'-'+k,JSON.stringify(v))}catch{}};
  const dev=Perfil.dev;
  const PRE='jogos-pt-'+C.id+'-', LOST='A ligação falhou. A tentar outra vez…', opts=C.opts||[], HR=(location.hash.match(/^#sala([1-6])$/)||[])[1];
  save('code',null);
  const S={scr:'home',mode:'',me:0,G:null,hold:false,curtain:false,busy:false,err:'',names:load('names',['Pai','Filha']),nn:Perfil.nome,code:'',opt:load('opt',{}),mv:0};
  let saiu=0,tok=0,later=null,link=null,key=null,clk=0;
  const person=(name,id)=>({name:String(name).slice(0,12),id,left:false});
  const newG=(a,b,mode)=>({at:Date.now(),mode,opt:copy(S.opt),rd:0,wins:[0,0],done:false,won:null,p:[a,b],d:C.fresh(S.opt,0,mode)});
  function apply(G,by,a){
    try{
      const p=G.p[by];
      if(a.t==='join'){const novo=by===1&&p.id&&p.id!==String(a.id);Object.assign(p,person(a.name,String(a.id)));
        if(novo)Object.assign(G,{rd:G.rd+1,wins:[0,0],done:false,won:null,d:C.fresh(G.opt,0,G.mode)});return}
      if(a.t==='left'){p.left=true;return}
      if(a.t==='again'){if(G.done){G.rd++;G.d=C.fresh(G.opt,G.rd%2,G.mode);G.done=false;G.won=null}return}
      if(G.done)return;
      C.act(G.d,by,a,G);
      const w=C.over(G.d);if(w!==null){G.done=true;G.won=w;if(w>=0)G.wins[w]++}
    }catch(e){console.warn(e)}
  }
  const live=a=>!!C.live?.(a);
  // ---- ligação ----
  let lib=null;
  const peerLib=()=>window.Peer?Promise.resolve():lib??=new Promise((ok,no)=>{const e=document.createElement('script');
    e.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.3/dist/peerjs.min.js';e.onload=ok;e.onerror=()=>{lib=null;e.remove();no(Error('lib'))};document.head.append(e)});
  const lost=on=>{if(on)S.err=LOST;else if(S.err===LOST)S.err='';else return;if(S.G&&!S.busy)render()};
  function room(code){
    link?.end();
    let G=null,peer=null,conn=null,out=[],n=0,dead=false,timer=0,host=false,first=null,fn=null,heard=0,since=0,seq={};
    const conns=new Set(), tell=()=>{if(fn&&G&&!dead)fn(copy(G))};
    const all=(a,by,skip)=>{if(!live(a))save('sala',{code,G,seq,t:Date.now()});
      conns.forEach(c=>{if(!c.open)return;if(!live(a))c.send({G,ack:c.last||0});else c.send(c===skip?{ack:c.last||0}:{act:a,by,ack:c.last||0})});tell()};
    const me={
      host(g,sq){host=true;G=g;seq=sq||{};return peerLib().then(()=>new Promise((ok,no)=>{let up=false;peer=new Peer(PRE+code);
        peer.on('open',()=>{up=true;ok()});peer.on('error',e=>{if(!up)no(e)});
        peer.on('disconnected',()=>{if(up&&!dead)setTimeout(wake,1000)});
        peer.on('connection',c=>{
          c.on('open',()=>{conns.add(c);c.send({G,ack:0})});c.on('close',()=>{conns.delete(c);setTimeout(()=>{const q=G.p[1];if(!dead&&c.dev&&q.id===c.dev&&!q.left&&![...conns].some(x=>x.open&&x.dev===c.dev)){apply(G,1,{t:'left'});all({},1)}},9000)});
          c.on('data',m=>{if(!m||typeof m!=='object')return;if(m.ping){c.send({pong:1});return}
            if(!m.a||typeof m.a!=='object')return;const id=String(m.dev),q=G.p[1];
            if(q.id!==id&&((q.id&&!q.left)||m.a.t!=='join')){c.send({full:1});return}
            if(m.a.t==='join'&&Perfil.mesmo(m.a.name,G.p[0].name)){c.send({full:1,nome:1});return}
            c.dev=id;
            if(m.n>(seq[id]||0)){seq[id]=m.n;if(m.a.t==='join')m.a.id=id;apply(G,1,m.a)}
            c.last=seq[id];if(G.p[1].id===id)window.Video?.link(peer,c.peer,G.p[1].name,id);all(m.a,1,c)})})}))},
      join(name){return peerLib().then(()=>new Promise((ok,no)=>{first={ok,no};out.push({n:n=Date.now(),dev,a:{t:'join',name}});dial();timer=setInterval(beat,3000)}))},
      do(a){if(host){apply(G,0,a);all(a,0)}else{const m={n:n=Math.max(n+1,Date.now()),dev,a};out.push(m);if(conn?.open)conn.send(m);if(live(a)){apply(G,1,a);tell()}}},
      on(f){fn=f;setTimeout(tell)},
      end(){if(dead)return;window.Video?.end();fn=null;dead=true;clearInterval(timer);removeEventListener('visibilitychange',wake,true);setTimeout(()=>peer?.destroy(),600);if(link===me)link=null}
    };
    function wake(){if(dead||document.hidden||!peer)return;if(host){if(peer.disconnected&&!peer.destroyed)peer.reconnect()}else beat()}
    function dial(){since=Date.now();try{peer?.destroy()}catch{}
      const p=peer=new Peer();
      p.on('open',()=>{if(dead||p!==peer)return;const c=conn=p.connect(PRE+code,{reliable:true});
        c.on('open',()=>{heard=Date.now();out.forEach(m=>c.send(m))});
        c.on('close',()=>{if(c===conn){conn=null;if(!dead)lost(true)}});
        c.on('data',m=>{if(c!==conn||!m||dead)return;heard=Date.now();
          if(m.full){if(first)first.no({type:m.nome?'nome':'full'});return}
          if(m.ack)out=out.filter(o=>o.n>m.ack);
          if(m.G){G=m.G;out.forEach(o=>live(o.a)&&apply(G,1,o.a))}else if(m.act&&G)apply(G,m.by,m.act);else return;
          if(first&&G.p[1].id===dev){first.ok();first=null}if(!first&&fn&&m.G&&!c.j&&(!G.p[1].id||(G.p[1].id===dev&&G.p[1].left))){c.j=1;me.do({t:'join',name:Perfil.nome})}
          if(!first&&G.p[1].id===dev)window.Video?.link(p,PRE+code,G.p[0].name,G.p[0].id);lost(false);tell()})});
      p.on('error',()=>{if(p===peer)conn=null})}
    function beat(){if(dead||document.hidden)return;const t=Date.now();
      if(conn?.open&&t-heard<10000){conn.send({ping:1});return}
      if(t-since>7000){if(G&&!first)lost(true);dial()}}
    addEventListener('visibilitychange',wake,true);
    return link=me;
  }
  // Entra na sala: se estiver vazia fica à espera, se já lá estiver alguém começa o jogo.
  async function enter(code,name,mine){
    await new Promise(r=>setTimeout(r,Math.max(0,1500-(Date.now()-saiu)))); // dá tempo a libertar a sala de onde se acabou de sair
    for(const t0=Date.now();mine===tok&&Date.now()-t0<60000;){
      const old=load('sala',null),back=old?.code===code&&old.G?.p?.[0]?.id===dev&&Date.now()-old.t<18e5;
      let k=room(code);
      try{await k.host(back?old.G:newG(person(name,dev),person('',''),'net'),back?old.seq:{});if(back)k.do({t:'join',name,id:dev});return [k,0]}
      catch(e){k.end();if(e?.type!=='unavailable-id')throw e}
      if(mine!==tok)break;
      k=room(code);let t;
      try{await Promise.race([k.join(name),new Promise((_,no)=>t=setTimeout(()=>no({type:'slow'}),14000))]);return [k,1]}
      catch(e){k.end();if(e?.type!=='slow')throw e}finally{clearTimeout(t)}
    }
    throw {type:'peer-unavailable'};
  }
  async function connect(n){
    const name=Perfil.limpo(S.nn);if(!name){S.err='Escreva primeiro o nome deste telemóvel.';return render()}
    Perfil.nome=S.nn=name;
    S.err='';S.scr='busy';S.code=String(n);render();const mine=++tok;
    try{
      const [k,seat]=await enter('sala'+n,name,mine);
      if(mine!==tok){k.end();return}
      Object.assign(S,{me:seat,mode:'net',G:null,scr:'play',mv:-1});k.on(state);
    }catch(e){if(mine!==tok)return;link?.end();tok++;S.scr='net';S.err=e?.type==='nome'?'Nessa sala já há alguém com o nome '+name+'. Escolha outro nome.':e?.type==='full'?'A Sala '+n+' já tem dois jogadores. Escolha outra sala.':e?.type==='peer-unavailable'?'A Sala '+n+' não respondeu. Tente outra vez ou escolha outra sala.':'Não consegui ligar. Veja a Internet e tente outra vez.';render()}
  }
  // ---- jogo ----
  const api={get me(){return S.me},get mode(){return S.mode},get G(){return S.G},get over(){return !!S.G?.done},get busy(){return S.busy||S.hold||S.curtain},
    nm:i=>esc(S.G.p[i].name),
    say:t=>{const e=$('msg').querySelector('p');if(e)e.textContent=t},
    score:(v,on)=>`<div class="sc">${[0,1].map(i=>`<span class="${on===i?'on':''}"><span class="c${i}" style="all:unset;color:${COL[i]}">${esc(S.G.p[i].name||'…')}</span><b>${esc(v[i])}</b></span>`).join('')}</div>`,
    clock(sec,cb){clearInterval(clk);let t=sec;const f=()=>{if($('clk'))$('clk').textContent=t};f();clk=setInterval(()=>{t--;f();if(t<=5&&t>0)beep([700]);if(t<=0){clearInterval(clk);cb()}},1000)},
    act(a){if(S.busy||S.hold||S.curtain||!S.G)return;doit(a,S.me)}};
  function doit(a,by){if(S.mode==='net')link?.do(a);else{const g=copy(S.G);apply(g,by,a);state(g)}}
  async function state(g){
    if(S.busy){later=g;return}
    const k=tok,old=S.G,o=1-S.me;
    if(S.mode==='net'){
      if(g.p[o].left)S.err=`${g.p[o].name} saiu do jogo. Pode voltar a entrar na Sala ${S.code}.`;else if(/saiu do jogo/.test(S.err))S.err='';
      if(!g.p[1].id){S.G=g;S.scr='lobby';return render()}
      S.scr='play';
    }
    const mv=g.d.mv?.n||0;
    if(C.anim&&old&&S.mv>=0&&mv&&mv!==S.mv){S.mv=mv;S.busy=true;try{await C.anim(g.d,api)}finally{if(k===tok)S.busy=false}if(k!==tok)return}
    S.mv=mv;S.G=g;
    if(S.mode==='duo'&&!g.done){const w=C.who(g.d);if(w!==null&&w!==S.me){if(C.secret===1)S.hold=true;else{S.me=w;if(C.secret)S.curtain=true}}}
    if(g.done&&!old?.done){if(S.mode==='duo'||g.won===S.me){party();beep([523,659,784,1046,784,1046])}else beep([392,330,262])}
    if(S.mode==='net'&&g.done&&g.won>=0)Perfil.conta(C.id+g.at+'-'+g.rd,g.p[o].id,g.p[o].name,g.won===S.me);
    render();
    if(later){const l=later;later=null;return state(l)}
    if(S.mode==='bot'&&!g.done&&C.who(g.d)===1){await wait(slow?900:60);if(k===tok&&S.G===g)doit(C.bot(g.d),1)}
  }
  function begin(mode){tok++;S.err='';
    const g=mode==='bot'?newG(person('Você','a'),person('Computador','b'),mode):newG(person(S.names[0],'a'),person(S.names[1],'b'),mode);
    Object.assign(S,{mode,me:mode==='duo'?C.who(g.d)??0:0,G:null,hold:false,curtain:false,busy:false,scr:'play',mv:0});later=null;state(g)}
  function leave(){if(S.mode==='net'&&link&&S.G)link.do({t:'left'});saiu=Date.now();save('sala',null);link?.end();tok++;clearInterval(clk);later=null;
    Object.assign(S,{G:null,mode:'',me:0,hold:false,curtain:false,busy:false,err:'',scr:'home'})}
  const btn=(a,t,c='')=>`<button id="b-${a}" data-a="${a}" class="${c}">${t}</button>`;
  const err=()=>S.err?`<p class="err" role="alert">${esc(S.err)}</p>`:'';
  const chks=()=>opts.map(o=>`<label class="chk"><input type="checkbox" data-opt="${o.id}" ${S.opt[o.id]?'checked':''}>${o.label}</label>`).join('');
  const inp=(id,l,v,x='')=>`<label>${l}<input type="text" id="${id}" autocomplete="off" value="${esc(v)}" ${x||'maxlength="12"'}></label>`;
  const V={
    home:()=>[C.lead,C.how,C.hero||'',(C.modes.includes('duo')?btn('duo','Jogar a dois<small>no mesmo telemóvel</small>','main'):'')+btn('net','Jogar à distância<small>cada um no seu telemóvel</small>','main')+(C.modes.includes('bot')?btn('bot',C.botName||'Jogar contra o computador'):'')+chks()+'<a class="lnk" href="jogos.html">Todos os jogos</a>'],
    names:()=>['Quem vai jogar?','','',inp('n0','Primeiro jogador',S.names[0])+inp('n1','Segundo jogador',S.names[1])+btn('start','Começar','main')+btn('home','Voltar')],
    net:()=>['Cada um no seu telemóvel','Escolham os dois a mesma sala.','',err()+inp('nn','Nome deste telemóvel',S.nn)+(HR?`<button class="main" data-a="join" data-r="${HR}" id="rh">Entrar na Sala ${HR}</button><p>Ou escolha outra sala:</p>`:'')
      +`<div class="rooms">${[1,2,3,4,5,6].map(n=>`<button data-a="join" data-r="${n}" id="r${n}">Sala ${n}</button>`).join('')}</div>`+chks()+btn('home','Voltar')],
    busy:()=>['A ligar…','Só um momento. Deixe o jogo aberto nos dois telemóveis.','',btn('home','Voltar')],
    lobby:()=>['Está na Sala '+esc(S.code),'À espera do outro jogador…','',`<p>No outro telemóvel: Jogar à distância e tocar em Sala ${esc(S.code)}.</p>
      <a class="lnk main" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Vamos jogar '+C.title+'! Estou na Sala '+S.code+': '+location.href.split('#')[0]+'#sala'+S.code)}">Chamar pelo WhatsApp</a><p>Depois volte aqui e deixe esta página aberta.</p>`+btn('home','Sair da sala')],
    play:()=>{const G=S.G;if(!G)return V.busy();
      if(S.curtain)return ['Passe o telemóvel a '+api.nm(S.me),'O outro não pode espreitar!','',btn('uncover','Sou eu, '+api.nm(S.me),'main')+btn('home','Sair do jogo')];
      const v=C.view(G.d,api);let t=v.t,s=v.s||'',p=v.foot||'';
      if(G.done){t=G.won<0?'Empate!':S.mode==='duo'?api.nm(G.won)+' ganhou!':G.won===S.me?'Você ganhou!':api.nm(G.won)+' ganhou!';s=`Vitórias: ${api.nm(0)} ${+G.wins[0]} · ${api.nm(1)} ${+G.wins[1]}`;p=btn('again','Jogar outra vez','main')}
      else if(S.hold)p=btn('next','Passar a '+api.nm(1-S.me),'main');
      return [t,s,v.html,err()+p+btn('home',G.done?'Início':'Sair do jogo'),v.key&&v.key+(G.done?'!':'')+S.me]}
  };
  function render(){
    const f=document.activeElement,fid=f?.id,sel=f?.selectionStart,[t,s,h,p,k]=V[S.scr]();
    $('msg').innerHTML=`<h2>${t}</h2>${s?`<p>${s}</p>`:''}`;
    if(!k||k!==key){clearInterval(clk);$('stage').innerHTML=h}
    if($('panel').dataset.h!==p){$('panel').innerHTML=p;$('panel').dataset.h=p}
    const fresh=!k||k!==key;key=k;
    const e=fid&&$(fid);if(e&&e!==document.activeElement&&!e.disabled){e.focus({preventScroll:true});try{e.setSelectionRange(sel,sel)}catch{}}
    if(S.scr==='play'&&S.G&&!S.curtain)C.patch?.(S.G.d,api,fresh);
  }
  const A={home(){leave()},duo(){S.scr='names'},net(){S.scr='net'},bot(){begin('bot');return true},join(b){connect(+b.dataset.r);return true},
    start(){S.names=[0,1].map(i=>$('n'+i).value.trim()||'Jogador '+(i+1));save('names',S.names);begin('duo');return true},
    uncover(){S.curtain=false},next(){S.hold=false;S.me=C.who(S.G.d)??1-S.me;S.curtain=true},
    again(){if(S.mode==='net')link?.do({t:'again'});else{const g=copy(S.G);apply(g,0,{t:'again'});if(S.mode==='duo')S.me=C.who(g.d)??0;state(g)}return true}};
  document.querySelector('main').addEventListener('click',e=>{const b=e.target.closest('[data-a],[data-m],[data-do]');if(!b||b.disabled)return;
    if(b.dataset.a){key=null;$('panel').dataset.h='';if(!A[b.dataset.a](b))render()}
    else if(b.dataset.m)api.act(JSON.parse(b.dataset.m));
    else if(!api.busy)C.do[b.dataset.do](S.G.d,api,b)});
  $('panel').addEventListener('change',e=>{const o=e.target.dataset.opt;if(o){S.opt[o]=e.target.checked;save('opt',S.opt)}});
  $('panel').addEventListener('input',e=>{const t=e.target;if(/^n[01]$/.test(t.id))S.names[+t.id[1]]=t.value;if(t.id==='nn')S.nn=t.value});
  document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.enter)$(e.target.dataset.enter)?.click()});
  $('snd').addEventListener('click',()=>{mudo=!mudo;$('snd').textContent='Som: '+(mudo?'não':'sim');$('snd').setAttribute('aria-pressed',!mudo);beep([600])});
  if(HR)S.scr='net';
  render();
}
