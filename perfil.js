// Nome deste telemóvel e vitórias contra cada pessoa, iguais em todos os jogos. Fica guardado só neste telemóvel.
window.Perfil=(()=>{
  const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('jogos-'+k))??d}catch{return d}}, set=(k,v)=>{try{localStorage.setItem('jogos-'+k,JSON.stringify(v))}catch{}};
  const e=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'), limpo=s=>String(s??'').replace(/\s+/g,' ').trim().slice(0,12);
  const igual=s=>limpo(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const dev=get('dev',null)||Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2,6);set('dev',dev);
  let quem=null,el=null;
  const v=n=>n+(n===1?' vitória':' vitórias');
  function bar(id,nome){
    if(id!==undefined)quem=id?{id,nome:limpo(nome)}:null;
    if(!el){const s=document.createElement('style');s.textContent='#pf{display:flex;gap:8px;margin:0 0 8px;font:700 15px/1.3 Nunito,system-ui,sans-serif}#pf:empty{display:none}#pf span{flex:1 1 0;min-width:0;background:#fffdf6;color:#1b1c3a;border-radius:12px;padding:5px 10px;overflow-wrap:anywhere}#pf b::after{content:": "}';document.head.append(s);el=document.createElement('div');el.id='pf'}
    const h=document.querySelector('main header');if(h&&!el.isConnected)h.after(el);
    const r=quem&&(get('vit',{})[quem.id]||{eu:0,ele:0});
    el.innerHTML=quem?`<span><b>${e(get('nome',''))}</b>${v(r.eu)}</span><span><b>${e(quem.nome)}</b>${v(r.ele)}</span>`:'';
  }
  return {dev,limpo,bar,get nome(){return get('nome','')},set nome(n){set('nome',limpo(n))},
    mesmo:(a,b)=>!!igual(a)&&igual(a)===igual(b),
    // conta cada jogo uma só vez, mesmo que a página volte a abrir
    conta(chave,id,nome,ganhei){const f=get('feitos',[]),k=chave+'-'+id;if(!id||f.includes(k))return;f.push(k);set('feitos',f.slice(-60));
      const t=get('vit',{}),r=t[id]??={eu:0,ele:0};r.nome=limpo(nome);r[ganhei?'eu':'ele']++;set('vit',t);bar()},
    lista:()=>Object.values(get('vit',{})).sort((a,b)=>b.eu+b.ele-a.eu-a.ele)};
})();
