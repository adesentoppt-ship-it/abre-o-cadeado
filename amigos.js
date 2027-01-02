// Amigos: cada telemóvel tem um par de chaves e um código. Os dois têm de aceitar.
// Nomes, estado e chamadas entre amigos vão cifrados; só os dois telemóveis os conseguem ler.
window.Amigos=(()=>{
  const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('jogos-'+k))??d}catch{return d}}, set=(k,v)=>{try{localStorage.setItem('jogos-'+k,JSON.stringify(v))}catch{}};
  const S=crypto.subtle, EC={name:'ECDH',namedCurve:'P-256'}, enc=new TextEncoder(), dec=new TextDecoder(), ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))), un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const curto=async(u,n)=>[...new Uint8Array(await S.digest('SHA-256',u))].slice(0,n).map(x=>ABC[x&31]).join('');
  const limpaCod=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
  let eu=null, amigos=get('amigos',{}), pedidos=get('pedidos',{}), vivos=new Map(), muda=()=>{};
  // amigos[cod]={cod,pub,nome,ok}  ok=false enquanto se espera resposta
  const grava=()=>{set('amigos',amigos);set('pedidos',pedidos);muda()};
  async function chaves(pub){const k=await S.importKey('raw',un(pub),EC,false,[]),bits=new Uint8Array(await S.deriveBits({name:'ECDH',public:k},eu.priv,256));
    const junta=t=>{const a=enc.encode(t),u=new Uint8Array(a.length+32);u.set(a);u.set(bits,a.length);return u};
    return {aes:await S.importKey('raw',await S.digest('SHA-256',junta('chave')),'AES-GCM',false,['encrypt','decrypt']),top:'par/'+await curto(junta('topico'),24)}}
  async function fecha(k,o){const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await S.encrypt({name:'AES-GCM',iv},k.aes,enc.encode(JSON.stringify({...o,de:eu.cod,t:Date.now()})))),u=new Uint8Array(12+c.length);u.set(iv);u.set(c,12);return b64(u)}
  async function abre(k,x){const u=un(x),o=JSON.parse(dec.decode(await S.decrypt({name:'AES-GCM',iv:u.slice(0,12)},k.aes,u.slice(12))));return o}
  const nomeMeu=()=>Perfil.nome||'Sem nome', limpo=n=>Perfil.limpo(n)||'Sem nome';
  async function carta(cod,k,tipo){Rede.fala('cx/'+cod,{k:tipo,p:eu.pub,x:await fecha(k,{nome:nomeMeu()})})}
  async function diz(cod,o){const v=vivos.get(cod);if(v)Rede.fala(v.k.top,{x:await fecha(v.k,o)})}
  async function acorda(cod){ // liga o canal com um amigo aceite
    const a=amigos[cod];if(!a?.ok||vivos.has(cod))return;const v={k:null,visto:0,ult:0};vivos.set(cod,v);v.k=await chaves(a.pub);
    if(vivos.get(cod)!==v)return;
    Rede.escuta(v.k.top,async m=>{let o;try{o=await abre(v.k,m.x)}catch{return}if(o.de!==cod||!amigos[cod])return;
      if(!(o.t>v.ult-15000))return;v.ult=Math.max(v.ult,o.t);
      if(o.k==='fim'){apaga(cod,false);return}
      if(o.k==='off'){if(o.t>=v.ult)v.visto=0;estado();return}
      v.visto=Date.now();const n=o.nome&&limpo(o.nome);if(n&&n!==amigos[cod].nome){amigos[cod].nome=n;grava()}
      estado();
      if(o.k==='on'&&o.q)diz(cod,{k:'on',nome:nomeMeu()});
      if(o.k==='v')Video.recado('a:'+cod,o.d)});
    diz(cod,{k:'on',q:1,nome:nomeMeu()});
  }
  const online=cod=>Date.now()-(vivos.get(cod)?.visto||0)<23000;
  let antes='';
  function estado(){for(const c in amigos)if(amigos[c].ok){if(online(c))Video.contacto('a:'+c,mostra(c),d=>diz(c,{k:'v',d}));else Video.tira('a:'+c)}
    const x=Object.keys(amigos).map(c=>c+online(c)).join();if(x!==antes){antes=x;muda()}}
  const mostra=c=>{const n=amigos[c].nome;return Object.keys(amigos).some(o=>o!==c&&Perfil.mesmo(amigos[o].nome,n))?n+' ('+c.slice(0,4)+')':n};
  function apaga(cod,avisa=true){const v=vivos.get(cod);if(avisa&&v)diz(cod,{k:'fim'});delete amigos[cod];Video.tira('a:'+cod);if(v){setTimeout(()=>Rede.larga(v.k?.top),800);vivos.delete(cod)}grava();estado()}
  async function aceita(cod){const p=pedidos[cod];if(!p)return;delete pedidos[cod];amigos[cod]={cod,pub:p.pub,nome:p.nome,ok:true};grava();await carta(cod,await chaves(p.pub),'sim');acorda(cod)}
  async function caixa(m){
    if(typeof m.p!=='string'||m.p.length>120||m.p===eu.pub)return;let cod;try{cod=await curto(un(m.p),8)}catch{return}
    const a=amigos[cod];
    if(m.k==='ola'){Rede.fala('cx/'+cod,{k:'pub',p:eu.pub});return}
    if(m.k==='pub'){if(a&&!a.ok&&!a.pub){a.pub=m.p;grava();tenta(cod)}return}
    let k,o;try{k=await chaves(m.p);o=await abre(k,m.x)}catch{return}if(o.de!==cod)return;
    if(m.k==='ped'){
      if(a){if(!a.ok){a.pub=m.p;a.nome=limpo(o.nome);a.ok=true;grava()}delete pedidos[cod];carta(cod,k,'sim');acorda(cod);return}
      if(get('recusados',[]).includes(cod)||(!pedidos[cod]&&Object.keys(pedidos).length>=5))return;
      if(!pedidos[cod]){pedidos[cod]={pub:m.p,nome:limpo(o.nome)};grava()}
    }else if(m.k==='sim'&&a&&!a.ok){a.pub=m.p;a.nome=limpo(o.nome);a.ok=true;grava();acorda(cod)}
  }
  async function tenta(cod){const a=amigos[cod];if(!a||a.ok)return;if(!a.pub)Rede.fala('cx/'+cod,{k:'ola',p:eu.pub});else carta(cod,await chaves(a.pub),'ped')}
  const pronto=(async()=>{
    let g=get('chave',null);
    if(!g){const p=await S.generateKey(EC,true,['deriveBits']);g={priv:await S.exportKey('jwk',p.privateKey),pub:b64(await S.exportKey('raw',p.publicKey))};set('chave',g)}
    eu={priv:await S.importKey('jwk',g.priv,EC,false,['deriveBits']),pub:g.pub,cod:await curto(un(g.pub),8)};
    Rede.escuta('cx/'+eu.cod,caixa);
    for(const c in amigos)amigos[c].ok?acorda(c):setTimeout(()=>tenta(c),1500);
    let n=0;setInterval(()=>{n++;for(const c in amigos)if(amigos[c].ok)diz(c,{k:'on',nome:nomeMeu()});else if(n%1===0)tenta(c);estado()},8000);
    setTimeout(()=>{for(const c of vivos.keys())diz(c,{k:'on',q:1,nome:nomeMeu()})},2500);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)[300,2500].forEach(t=>setTimeout(()=>{for(const c of vivos.keys())diz(c,{k:'on',q:1,nome:nomeMeu()})},t))});
    addEventListener('pagehide',()=>{for(const c of vivos.keys())diz(c,{k:'off'})});
    muda();
  })();
  return {pronto,aceita,apaga,limpaCod,online,mostra,set aoMudar(f){muda=f},get cod(){return eu?.cod||''},
    get lista(){return Object.values(amigos).sort((a,b)=>(b.ok-a.ok)||(online(b.cod)-online(a.cod))||String(a.nome).localeCompare(b.nome))},get pedidos(){return Object.entries(pedidos).map(([cod,p])=>({cod,nome:p.nome}))},
    recusa(cod){delete pedidos[cod];set('recusados',[...get('recusados',[]),cod].slice(-50));grava()},
    tem:cod=>!!amigos[cod],
    async junta(txt,nome){await pronto;const cod=limpaCod(txt);if(cod.length!==8)return 'O código tem 8 letras e números.';if(cod===eu.cod)return 'Esse é o seu próprio código.';
      if(amigos[cod]?.ok)return 'Já são amigos.';set('recusados',get('recusados',[]).filter(c=>c!==cod));
      if(pedidos[cod]){await aceita(cod);return ''}
      amigos[cod]??={cod,pub:'',nome:nome?limpo(nome):'',ok:false};grava();tenta(cod);return ''}};
})();
