"use strict";
const $ = s=>document.querySelector(s), id = s=>$('#'+s);
const levels=['critical','high','medium','low','info'];
const names=['Critique','Élevée','Moyenne','Faible','Information'];
const colors=['#bd392d','#df7234','#d7a029','#6f9482','#aeb6af'];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const date=t=>new Date(t*1000).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
const stamp=t=>new Date(t*1000).toLocaleString('fr-FR');
const mode=id('mode'), level=id('level'), query=id('query'), state=id('state'), source=id('source');
const workshop=location.port==='8081';
if(workshop){
  id('upload').classList.add('primary');
  document.title='Atelier Rivage · Vigie';
  mode.parentElement.hidden=true;
  mode.value='local';
  id('workshop').hidden=false;
  id('exercise').onclick=()=>id('guide').showModal();
  $('#importer h2').textContent='Importer dans l’atelier';
  $('#importer p').textContent='Utilise uniquement des fichiers fictifs. L’atelier est réinitialisé au redémarrage du serveur de simulation.';
}
id('scan').hidden=workshop;
let scanStarted=false;
async function runCheck(){
  const summary=id('scanSummary'), list=id('scanRows');
  scanStarted=true;
  id('scan').lastChild.textContent='Voir le diagnostic';
  id('again').disabled=true;
  list.replaceChildren();
  summary.textContent='Vérification des protections Windows en cours…';
  try{
    const result=await api('diagnostic',{});
    const counts={ok:0, review:0, unknown:0};
    for(const check of result.checks){
      counts[check.status]++;
      const row=document.createElement('div');
      row.className='check '+check.status;
      const title=document.createElement('span'), status=document.createElement('span');
      title.textContent=check.title;
      status.textContent=check.label;
      row.append(title,status);
      if(check.advice){
        const note=document.createElement('small');
        note.textContent=check.advice;
        row.append(note);
      }
      list.append(row);
    }
    summary.textContent=stamp(result.timestamp)+' · '+counts.ok+' OK · '+counts.review+' à vérifier · '+counts.unknown+' indisponible'+(counts.unknown>1?'s':'');
  }catch(err){
    summary.textContent=err.message==='Opération impossible'?'Redémarre le serveur Vigie pour activer le diagnostic.':err.message;
  }finally{ id('again').disabled=false }
}
id('scan').onclick=()=>{
  id('diagnosis').showModal();
  if(!scanStarted) runCheck();
};
id('again').onclick=runCheck;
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
  const icon=i===4?'<circle cx="8" cy="8" r="6" fill="none" stroke="#707871" stroke-width="1.4"/><path d="M8 7v4M8 4.5v1" stroke="#707871" stroke-width="1.6"/>':
    [0,1,2,3].map(j=>'<rect x="'+(j*4+1)+'" y="'+(10-j*3)+'" width="2.6" height="'+(5+j*3)+'" rx=".7" fill="'+(j<4-i?colors[i]:'#e1e3de')+'"/>').join('');
  return '<span class="badge"><svg aria-hidden="true" viewBox="0 0 16 16">'+icon+'</svg>'+names[i]+'</span>';
}
let days=30;
document.querySelectorAll('[data-days]').forEach(button=>button.onclick=()=>{
  days=Number(button.dataset.days);
  for(const b of document.querySelectorAll('[data-days]')) b.setAttribute('aria-pressed',String(b===button));
  overview(mode.value==='demo'?demo:local);
});
function overview(data){
  const n=days, today=new Date();
  const buckets=Array.from({length:n},(_,i)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()-n+i+1));
  const map=new Map(buckets.map(d=>[d.toDateString(),0]));
  const open=levels.map(()=>0);
  for(const r of data){
    const key=new Date(r.first_seen*1000).toDateString();
    if(map.has(key)) map.set(key,map.get(key)+1);
    if(!r.closed) open[levels.indexOf(r.level)]++;
  }
  const values=[...map.values()], max=Math.max(4,Math.ceil(Math.max(...values)/4)*4);
  const period=date(buckets[0]/1000)+' – '+date(today/1000);
  id('total').innerHTML='<b>'+values.reduce((a,b)=>a+b,0)+'</b>'+period;
  const points=values.map((v,i)=>[100*i/(n-1),100-100*v/max]);
  const line=points.map(p=>p.join(',')).join(' ');
  const area=points.map(([x,y])=>x+'% '+y+'%').join(',');
  id('chart').innerHTML=[0,1,2,3,4].map(i=>'<div class="grid" style="bottom:'+i*25+'%"><span>'+i*max/4+'</span></div>').join('')+
    '<div class="shade" style="clip-path:polygon(0 100%,'+area+',100% 100%)"></div>'+
    '<svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true"><polyline points="'+line+'" vector-effect="non-scaling-stroke"/></svg>'+
    values.map((v,i)=>{
      const label=date(buckets[i]/1000);
      const axis=i===0||i===n-1||(n===30&&i%6===0&&i<25)||n===7;
      return '<div class="sample'+(i===0?' first':'')+'" tabindex="'+(i===n-1?0:-1)+'" role="img" aria-label="'+label+' · '+v+'" style="left:'+points[i][0]+'%;--y:'+points[i][1]+'%;width:'+100/(n-1)+'%">'+
        '<i></i><span>'+label+' · '+v+'</span>'+
        (axis?'<small class="'+(i===0||i===n-1||i===(n===7?3:12)?'major':'')+'">'+label+'</small>':'')+'</div>';
    }).join('');
  const sum=open.reduce((a,b)=>a+b,0);
  const important=open[0]+open[1];
  id('severity').innerHTML='<div class="count"><b>'+sum+'</b>'+important+' de gravité élevée ou critique</div>'+
    '<div class="scale" aria-hidden="true">'+open.map((x,i)=>x?'<i style="flex:'+x+';background:'+colors[i]+'"></i>':'').join('')+'</div>'+
    '<div class="legend">'+open.map((x,i)=>'<button data-index="'+i+'">'+badge(levels[i])+'<strong>'+x+'</strong><span>'+Math.round(100*x/(sum||1))+' %</span></button>').join('')+'</div>';
}
id('chart').onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  const next=e.key==='ArrowLeft'?e.target.previousElementSibling:e.target.nextElementSibling;
  if(next?.classList.contains('sample')){
    e.preventDefault();
    e.target.tabIndex=-1;
    next.tabIndex=0;
    next.focus();
  }
};
function filters(show){
  id('options').hidden=!show;
  id('filters').setAttribute('aria-expanded',String(show));
}
id('filters').onclick=()=>filters(id('options').hidden);
id('clear').onclick=()=>reset();
function render(){
  const data=mode.value==='demo'?demo:local;
  nav.forEach((b,i)=>b.classList.toggle('active',i===view));
  $('h1').textContent=pageTitles[view];
  const assetsCount=new Set(data.map(r=>r.host)).size, sources=new Set(data.map(r=>r.source)).size;
  id('context').textContent=assetsCount+' actif'+(assetsCount!==1?'s':'')+' · '+sources+' source'+(sources!==1?'s':'')+(data.length?' · Dernière observation le '+date(data[0].last_seen):'');
  const activeFilters=[source,level,state].filter(el=>el.value!=='').length;
  $('#filters span').textContent=activeFilters?'Filtres ('+activeFilters+')':'Filtres';
  updateTitle();
  id('overview').hidden=!!view;
  if(!view) overview(data);
  const q=query.value.trim().toLowerCase();
  rows=data.filter(r=>(!source.value||source.value===r.source)&&(!level.value||level.value===r.level)&&
    (!state.value||state.value==r.closed)&&(exactHost?r.host===exactHost:(r.host+' '+r.title).toLowerCase().includes(q)));
  const assets=view===1;
  $('table').classList.toggle('assets',assets);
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
    const cells=assets?[esc(r.host),r.sources,'<span class="mobile-label">Total · </span>'+r.count,'<span class="mobile-label">Ouverts · </span>'+r.opened]:[esc(r.title),esc(r.host),badge(r.level),r.source,'<span class="status '+(r.closed?'closed">Clos':'">Ouvert')+'</span>'];
    return '<tr data-row="'+(start+i)+'"><td><button>'+cells.shift()+'</button></td>'+cells.map(c=>'<td>'+c+'</td>').join('')+'<td title="'+stamp(r.last_seen)+'">'+date(r.last_seen)+'</td><td>›</td></tr>';
  }).join('')||'<tr><td colspan="7">'+(data.length?'Aucun résultat pour ces filtres':'Importez un premier rapport pour consulter vos constats')+'</td></tr>';
  $('footer span').textContent=rows.length?(start+1)+' – '+Math.min(start+10,rows.length)+' sur '+rows.length:'';
  id('prev').disabled=!page; id('next').disabled=start+10>=rows.length; id('export').disabled=!rows.length;
}
function reset(v=view){
  filters(false);
  exactHost=""; view=v; page=0; query.value=state.value=level.value=source.value=id('notice').textContent='';
  render();
}
nav.forEach((b,i)=>b.onclick=()=>reset(i));
id('brand').onclick=()=>reset(0);
const pageTitles=['Surface externe','Actifs','Constats'];
const updateTitle=()=>{document.title=pageTitles[view]+(workshop?' · Atelier Rivage':'')+' · Vigie'};
mode.onchange=()=>reset();
for(const el of [source,state,level,query]) el.oninput=()=>{if(el===query)exactHost="";page=0; render()};
id('severity').onclick=e=>{
  const b=e.target.closest('button');
  if(b){reset(2);level.value=levels[b.dataset.index];state.value='0';filters(true);render()}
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
