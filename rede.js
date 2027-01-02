// Ligação entre os telemóveis através de servidores públicos de mensagens (MQTT por WebSocket seguro).
// Não depende da rede de cada telemóvel e volta a ligar sozinha quando se sai e volta à página.
// Usa vários servidores ao mesmo tempo: basta um funcionar. Só passam alcunhas e jogadas; o vídeo não passa por aqui.
window.Rede=(()=>{
  const SERV=window.REDE_SERV||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'], BASE='jogos-pt-a7c3e1/';
  const rid=()=>Math.random().toString(36).slice(2,11), enc=new TextEncoder(), dec=new TextDecoder();
  const subs=new Map(), vistos=new Set(), links=[];
  const str=s=>{const b=enc.encode(s);return [b.length>>8,b.length&255,...b]};
  function pack(tipo,corpo){let n=corpo.length;const l=[];do{let b=n%128;n=Math.floor(n/128);if(n)b|=128;l.push(b)}while(n);const u=new Uint8Array(1+l.length+corpo.length);u[0]=tipo;u.set(l,1);u.set(corpo,1+l.length);return u}
  const pub=(t,s)=>{const h=str(t),b=enc.encode(s),u=new Uint8Array(h.length+b.length);u.set(h);u.set(b,h.length);return pack(0x30,u)};
  const assina=t=>pack(0x82,[0,1,...str(t),0]), larga=t=>pack(0xa2,[0,2,...str(t)]);
  function chega(topico,txt){
    let m;try{m=JSON.parse(txt)}catch{return}
    if(!m||typeof m.i!=='string'||vistos.has(m.i))return;vistos.add(m.i);if(vistos.size>1500)for(const x of vistos){vistos.delete(x);if(vistos.size<1000)break}
    subs.get(topico)?.(m);
  }
  function servidor(url){
    const L={ok:false,ult:0,ws:null,abre,send(u){if(L.ok&&L.ws.readyState===1)try{L.ws.send(u)}catch{}}};let buf=new Uint8Array(0),espera=800,timer=0;
    function abre(){
      clearTimeout(timer);const v=L.ws;L.ok=false;L.ws=null;try{v?.close()}catch{}
      buf=new Uint8Array(0);let ws;try{ws=L.ws=new WebSocket(url,'mqtt')}catch{return tarde()}
      ws.binaryType='arraybuffer';L.ult=Date.now();
      ws.onopen=()=>ws.send(pack(0x10,[...str('MQTT'),4,2,0,40,...str('jg'+rid()+rid())]));
      ws.onclose=ws.onerror=()=>{if(L.ws!==ws)return;L.ok=false;L.ws=null;tarde()};
      ws.onmessage=e=>{if(L.ws!==ws)return;L.ult=Date.now();const d=new Uint8Array(e.data),j=new Uint8Array(buf.length+d.length);j.set(buf);j.set(d,buf.length);buf=j;
        for(;;){ // um pacote pode vir partido ou vários juntos
          if(buf.length<2)return;let n=0,k=1,p=1,b;do{if(p>=buf.length)return;b=buf[p++];n+=(b&127)*k;k*=128}while(b&128);
          if(buf.length<p+n)return;const t=buf[0]>>4,c=buf.slice(p,p+n);buf=buf.slice(p+n);
          if(t===2){if(c[1]!==0){ws.close();return}L.ok=true;espera=800;for(const s of subs.keys())ws.send(assina(s))}
          else if(t===9)pronto.forEach(f=>f());
          else if(t===3){const q=c[0]*256+c[1];chega(dec.decode(c.slice(2,2+q)),dec.decode(c.slice(2+q)))}
        }};
    }
    function tarde(){clearTimeout(timer);if(ativa){timer=setTimeout(abre,espera);espera=Math.min(15000,espera*1.8)}}
    L.fecha=()=>{clearTimeout(timer);const w=L.ws;L.ws=null;L.ok=false;try{w?.close()}catch{}};
    return L;
  }
  const pronto=new Set();let ativa=false,bat=0;
  function liga(){
    if(ativa)return;ativa=true;if(!links.length)SERV.forEach(u=>links.push(servidor(u)));links.forEach(l=>l.abre());
    bat=setInterval(()=>links.forEach(l=>{if(l.ws&&Date.now()-l.ult>(l.ok?32000:12000))l.abre();else if(l.ok&&Date.now()-l.ult>11000)l.send(new Uint8Array([0xc0,0]))}),4000);
  }
  function desliga(){if(subs.size)return;ativa=false;clearInterval(bat);links.forEach(l=>l.fecha())}
  const fala=(topico,m)=>{m.i=rid()+rid();const u=pub(topico,JSON.stringify(m));links.forEach(l=>l.send(u))};
  // ao voltar à página o telemóvel pode ter cortado a ligação sem avisar
  let fora=0;const volta=()=>{if(document.hidden){fora=Date.now();return}if(ativa&&fora&&Date.now()-fora>2500)links.forEach(l=>l.abre());fora=0};
  document.addEventListener('visibilitychange',volta);addEventListener('pageshow',e=>{if(e.persisted&&ativa)links.forEach(l=>l.abre())});addEventListener('online',()=>{if(ativa)links.forEach(l=>l.abre())});

  // Mesma forma de usar que o Peer do PeerJS: com nome é o dono da sala, sem nome é quem entra
  return class{
    // canal simples por assunto, usado pelos amigos
    static escuta(t,f){liga();subs.set(BASE+t,f);links.forEach(l=>l.send(assina(BASE+t)))}
    static larga(t){if(subs.delete(BASE+t))links.forEach(l=>l.send(larga(BASE+t)))}
    static fala(t,m){fala(BASE+t,m)}
    constructor(nome){
      this.id=nome||'c-'+rid()+rid();this.h={};this.cs=new Map();this.eu=rid()+rid();this.dono=!!nome;this.aberta=false;this.destroyed=false;this.disconnected=false;this.cheia=()=>false;
      this.t=BASE+this.id;liga();
      const ass=()=>{if(this.destroyed||this.ass)return;this.ass=true;if(this.dono)this.sonda();else{this.aberta=true;this.e('open')}};
      subs.set(this.t,m=>this.recebe(m));pronto.add(this.p=ass);links.forEach(l=>l.send(assina(this.t)));
      this.falha=setTimeout(()=>{if(!this.ass)this.e('error',{type:'network'})},20000);
      this.rel=setInterval(()=>this.repete(),700);
      this.vv=()=>{if(!document.hidden&&this.dono&&this.aberta)setTimeout(()=>this.pergunta(),1800)};document.addEventListener('visibilitychange',this.vv);
    }
    on(k,f){(this.h[k]??=[]).push(f);return this}
    e(k,x){(this.h[k]||[]).forEach(f=>f(x))}
    pergunta(){if(!this.destroyed)fala(this.t,{k:'quem',n:this.eu,c:this.cheia(),a:this.aberta})}
    sonda(){let n=0;const f=()=>{if(this.destroyed||this.perdeu)return;if(n++<4){this.pergunta();setTimeout(f,600)}else{this.aberta=true;this.e('open')}};f()}
    perde(){if(this.perdeu)return;this.perdeu=true;if(this.aberta)this.e('perdeu');else this.e('error',{type:'unavailable-id'})}
    recebe(m){
      if(this.destroyed||this.perdeu)return;
      if(this.dono&&m.n){if(m.n===this.eu)return;
        if(m.k==='quem'){ // dois donos: fica quem já tem jogo; senão quem já estava; senão o de nome menor
          const meu=(this.cheia()?4:0)+(this.aberta?2:0)+(this.eu<m.n?1:0),dele=(m.c?4:0)+(m.a?2:0)+(this.eu<m.n?0:1);
          if(meu>dele)fala(this.t,{k:'aqui',n:this.eu,p:m.n});else this.perde()}
        else if(m.k==='aqui'&&m.p===this.eu)this.perde();
        return}
      if(typeof m.f!=='string')return;let c=this.cs.get(m.f);
      if(m.k==='oi'){if(!this.dono||!this.aberta)return;if(!c){c=this.conn(m.f,m.s);this.e('connection',c)}if(c.s!==m.s)return;this.para(c,{k:'ok'});this.abre(c);return}
      if(!c||c.s!==m.s||c.fim)return;c.ouvi=Date.now();
      if(m.k==='ok')this.abre(c);
      else if(m.k==='tchau')this.acaba(c);
      else if(m.k==='v')this.e('v',{de:c.peer,d:m.d});
      else if(m.k==='r'){for(const q of c.env.keys())if(q<=m.q)c.env.delete(q)}
      else if(m.k==='d'&&Number.isInteger(m.q)){
        this.abre(c);if(m.q>c.ult&&m.q<c.ult+500)c.rec.set(m.q,m.d);
        while(c.rec.has(c.ult+1)){const d=c.rec.get(++c.ult);c.rec.delete(c.ult);c.e('data',d)}
        if(!c.conf)c.conf=setTimeout(()=>{c.conf=0;if(!c.fim)this.para(c,{k:'r',q:c.ult})},60)}
    }
    para(c,m){fala(BASE+c.peer,{...m,f:this.id,s:c.s})}
    conn(id,s){const P=this,c={peer:id,s:s||rid()+rid(),h:{},on:this.on,e:this.e,open:false,fim:false,env:new Map(),q:0,ult:0,rec:new Map(),ouvi:Date.now(),
      send(d){if(c.fim)return;const q=++c.q,t=JSON.stringify(d);c.env.set(q,{t,em:Date.now()});P.para(c,{k:'d',q,d})},close(){P.para(c,{k:'tchau'});P.acaba(c)}};this.cs.set(id,c);return c}
    abre(c){if(!c.open&&!c.fim){c.open=true;c.e('open')}}
    acaba(c){if(c.fim)return;c.fim=true;c.open=false;this.cs.delete(c.peer);c.e('close')}
    connect(id){const c=this.conn(id);const f=()=>{if(c.open||c.fim||this.destroyed)return;this.para(c,{k:'oi'});setTimeout(f,900)};f();return c}
    repete(){const a=Date.now();for(const c of this.cs.values()){let n=0;for(const [q,m] of c.env)if(a-m.em>1300&&n++<12){m.em=a;this.para(c,{k:'d',q,d:JSON.parse(m.t)})}
      if(c.env.size&&!document.hidden&&a-c.ouvi>45000&&this.dono)this.acaba(c)}}
    diz(id,d){const c=this.cs.get(id);if(c&&!c.fim)this.para(c,{k:'v',d})}
    reconnect(){}
    destroy(){if(this.destroyed)return;for(const c of [...this.cs.values()]){this.para(c,{k:'tchau'});c.fim=true}this.destroyed=true;this.cs.clear();clearInterval(this.rel);clearTimeout(this.falha);document.removeEventListener('visibilitychange',this.vv);
      pronto.delete(this.p);if(subs.delete(this.t))links.forEach(l=>l.send(larga(this.t)));setTimeout(desliga,1500)}
  };
})();
