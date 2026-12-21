"use strict";
const $ = s=>document.querySelector(s), id = s=>$('#'+s);
const levels=['critical','high','medium','low','info'];
const names=['Critique','Élevée','Moyenne','Faible','Information'];
const colors=['#c82f44','#f0783e','#edbd46','#449b89','#91a3bd'];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const date=t=>new Date(t*1000).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
const stamp=t=>new Date(t*1000).toLocaleString('fr-FR');
const mode=id('mode'), level=id('level'), query=id('query'), state=id('state'), source=id('source');
const workshop=location.port==='8081';
if(workshop){
  document.title='Atelier Rivage · Vigie';
  mode.hidden=true;
  mode.value='local';
  id('workshop').hidden=false;
  id('exercise').onclick=()=>id('guide').showModal();
  $('#importer h2').textContent='Importer dans l’atelier';
  $('#importer p').textContent='Utilise uniquement des fichiers fictifs. L’atelier est réinitialisé au redémarrage du serveur de simulation.';
}
level.innerHTML='<option value="">Toutes gravités</option>'+levels.map((x,i)=>'<option value="'+x+'">'+names[i]+'</option>').join('');
const nav=[...document.querySelectorAll('nav button')];
let exactHost="", local=[], view=0, page=0, rows=[], selected;
const demo=[];
const labels=['Certificat révoqué','Certificat TLS expiré','Politique de sécurité incomplète','En-tête de sécurité absent','Sous-domaine observé','Service ouvert · 443/tcp https','Variante de domaine · omission'];
const hosts=['api','console','auth','docs','cdn','mail','support','status','portal','shop','app','static','media','vpn','files','id','www','cloud','sync','billing','dev','test','assets','data'];
const counts=[2,4,3,6,5,8,4,2,3,6,4,5,7,9,5,3,4,2,5,8,6,10,7,4,3,6,5,8,4,6];
counts.reverse().forEach((n,d)=>{
  for(let i=0;i<n;i++){
    const k=demo.length, j=k%7, t=Math.floor(Date.now()/1000)-86400*d-i*60;
    const host=j===6?'atelier'+k+'.example':hosts[k%hosts.length]+'.atelier.example';
    demo.push({id:k,host,title:labels[j],level:levels[Math.min(4,j)],source:['Nuclei','Nuclei','Nuclei','Nuclei','Subfinder','Nmap','DNSTwist'][j],first_seen:t,last_seen:t,closed:Number(k>6 && (j===0?k%5!==0:k%4===0))});
  }
});
function badge(l){
  const i=levels.indexOf(l);
  return '<span class="badge" style="--c:'+colors[i]+'">'+names[i]+'</span>';
}
function overview(data){
  const n=Number(id('days').value), today=new Date();
  const buckets=Array.from({length:n},(_,i)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()-n+i+1));
  const map=new Map(buckets.map(d=>[d.toDateString(),0]));
  const open=levels.map(()=>0);
  for(const r of data){
    const key=new Date(r.first_seen*1000).toDateString();
    if(map.has(key)) map.set(key,map.get(key)+1);
    if(!r.closed) open[levels.indexOf(r.level)]++;
  }
  const values=[...map.values()], max=Math.max(4,Math.ceil(Math.max(...values)/4)*4);
  id('total').innerHTML='<b>'+values.reduce((a,b)=>a+b,0)+'</b> sur '+n+' jours';
  id('chart').innerHTML=[0,1,2,3,4].map(i=>'<div class="grid" style="bottom:'+i*25+'%"><span>'+i*max/4+'</span></div>').join('')+
    values.map((v,i)=>{
      const label=date(buckets[i]/1000);
      return '<div class="bar" title="'+label+' · '+v+'"><div style="height:'+100*v/max+'%"></div>'+
        (i===0||i===n-1||(n===30&&i%6===0&&i<25)||(n===7&&i===3)?'<small>'+label+'</small>':'')+'</div>';
    }).join('');
  const sum=open.reduce((a,b)=>a+b,0);
  let angle=0;
  const arcs=open.map((x,i)=>{
    const start=angle; angle+=360*x/(sum||1);
    return x?colors[i]+' '+start+'deg '+Math.max(start,angle-1.6)+'deg, white 0 '+angle+'deg':'';
  }).filter(Boolean);
  id('severity').innerHTML='<div class="ring" style="background:'+(sum?'conic-gradient('+arcs.join(',')+')':'#edf0f5')+'"><div><b>'+sum+'</b>ouverts</div></div><div class="legend">'+
    open.map((x,i)=>'<button data-index="'+i+'">'+badge(levels[i])+'<strong>'+x+'</strong></button>').join('')+'</div>';
}
function render(){
  const data=mode.value==='demo'?demo:local;
  nav.forEach((b,i)=>b.classList.toggle('active',i===view));
  $('h1').textContent=pageTitles[view];
  updateTitle();
  id('overview').hidden=!!view;
  if(!view) overview(data);
  const q=query.value.trim().toLowerCase();
  rows=data.filter(r=>(!source.value||source.value===r.source)&&(!level.value||level.value===r.level)&&
    (!state.value||state.value==r.closed)&&(exactHost?r.host===exactHost:(r.host+' '+r.title).toLowerCase().includes(q)));
  const assets=view===1;
  if(assets){
    const groups=new Map();
    for(const r of rows){
      if(!groups.has(r.host)) groups.set(r.host,{host:r.host,last_seen:r.last_seen,sources:new Set(),count:0,opened:0});
      const g=groups.get(r.host);
      g.sources.add(r.source); g.count++; if(!r.closed) g.opened++;
    }
    rows=[...groups.values()].map(g=>({...g,sources:[...g.sources].join(', ')}));
  }
  id('caption').innerHTML=['Derniers constats','Hôtes','Résultats'][view]+' <span>'+rows.length+'</span>';
  $('thead').innerHTML='<tr>'+(assets?['Actif','Sources','Constats','Ouverts','Dernière observation']:['Constat','Actif','Gravité','Source','Statut','Dernière observation']).map(s=>'<th>'+s+'</th>').join('')+'<th></th></tr>';
  const start=page*10;
  $('tbody').innerHTML=rows.slice(start,start+10).map((r,i)=>{
    const cells=assets?[esc(r.host),r.sources,r.count,r.opened]:[esc(r.title),esc(r.host),badge(r.level),r.source,r.closed?'Clos':'Ouvert'];
    return '<tr data-row="'+(start+i)+'"><td><button>'+cells.shift()+'</button></td>'+cells.map(c=>'<td>'+c+'</td>').join('')+'<td title="'+stamp(r.last_seen)+'">'+date(r.last_seen)+'</td><td>›</td></tr>';
  }).join('')||'<tr><td colspan="7">'+(data.length?'Aucun résultat pour ces filtres':'Importez un premier rapport pour consulter vos constats')+'</td></tr>';
  $('footer span').textContent=rows.length?(start+1)+' – '+Math.min(start+10,rows.length)+' sur '+rows.length:'';
  id('prev').disabled=!page; id('next').disabled=start+10>=rows.length; id('export').disabled=!rows.length;
}
function reset(v=view){
  exactHost=""; view=v; page=0; query.value=state.value=level.value=source.value=id('notice').textContent='';
  render();
}
nav.forEach((b,i)=>b.onclick=()=>reset(i));
id('brand').onclick=()=>reset(0);
const pageTitles=['Surface externe','Actifs','Constats'];
const updateTitle=()=>{document.title=pageTitles[view]+(workshop?' · Atelier Rivage':'')+' · Vigie'};
mode.onchange=()=>reset();
for(const el of [source,state,level,query,id('days')]) el.oninput=()=>{if(el===query)exactHost="";page=0; render()};
id('severity').onclick=e=>{
  const b=e.target.closest('button');
  if(b){reset(2);level.value=levels[b.dataset.index];state.value='0';render()}
};
id('prev').onclick=()=>{page--;render()};
id('next').onclick=()=>{page++;render()};
id('export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}));
  a.download='vigie-'+(workshop?'simulation':mode.value)+'-'+(view===1?'actifs':'constats')+'.json';
  a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
async function api(path,body){
  const res=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  const result=await res.json();
  if(!res.ok) throw Error(result.error||'Opération impossible');
  return result;
}
$('tbody').onclick=e=>{
  const tr=e.target.closest('[data-row]'); if(!tr)return;
  selected=rows[tr.dataset.row];
  if(view===1){view=2;page=0;query.value=exactHost=selected.host;render();return}
  const r=selected;
  $('#detail div').innerHTML=badge(r.level)+'<h2>'+esc(r.title)+'</h2><p>'+esc(r.host)+' · '+r.source+'</p><p>Première observation · '+stamp(r.first_seen)+'<br>Dernière observation · '+stamp(r.last_seen)+'</p>';
  id('toggle').textContent=r.closed?'Rouvrir':'Clore le constat';
  id('detail').showModal();
};
id('toggle').onclick=async()=>{
  try{
    if(mode.value==='local') await api('status',{id:selected.id,closed:!selected.closed});
    selected.closed=Number(!selected.closed);
    page=0; render();
  }catch{ id('notice').textContent='Modification impossible. Rechargez la page.' }
  id('detail').close();
};
document.querySelectorAll('.cancel').forEach(b=>b.onclick=()=>b.closest('dialog').close());
id('format').onchange=()=>id('hint').textContent=['Fichier XML','Fichier JSONL','Fichier texte ou JSONL','Fichier JSON'][id('format').selectedIndex]+' · 3 Mo max.';
id('upload').onclick=()=>{id('error').textContent='';id('format').onchange();id('importer').showModal()};
$('form').onsubmit=async e=>{
  e.preventDefault();
  const f=id('file').files[0];
  try{
    if(f.size>3000000) throw Error('Fichier trop volumineux');
    const result=await api('import',{source:id('format').value,data:await f.text()});
    local=await api('events');mode.value='local';reset(0);
    id('notice').textContent='Import terminé · '+result.count+' constats traités';
    id('importer').close();id('file').value='';
  }catch(err){id('error').textContent=err.message}
};
api('events').then(data=>{local=data;mode.value=data.length?'local':'demo';render()}).catch(()=>id('notice').textContent='Serveur local indisponible');
