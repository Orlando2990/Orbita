/* ÓRBITA V3.3.77 · YTD y matriz ejecutiva mensual; reporte HTML autónomo de solo lectura. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
const rqmStages=[['BACKLOG','Backlog','#64748b'],['ANALISIS','Análisis','#8b5cf6'],['DESARROLLO','Desarrollo','#2563eb'],['QA','QA','#d97706'],['UAT','UAT','#0891b2'],['LIBERADO','Liberado','#16a34a'],['CANCELADO','Cancelados','#ef4444']];
const jiraStages=[['Backlog','Backlog','#64748b'],['Definición','Definición','#8b5cf6'],['Desarrollo','Desarrollo','#2563eb'],['Pruebas','Pruebas','#0891b2'],['Seguimiento','Seguimiento','#475569'],['Liberado','Liberado','#16a34a'],['Detenido','Detenido','#d97706'],['Cancelado','Cancelado','#ef4444'],['Sin estatus','Sin estatus','#94a3b8']];
let current=null, readyRqm=false, rqmError='';
function monthlySprint(now=new Date()){
 const month=norm(now.toLocaleDateString('es-MX',{month:'long'}));
 const match=cats.sprints.find(s=>(norm(s.nombre)===month||(month==='SEPTIEMBRE'&&norm(s.nombre)==='SETIEMBRE'))&&Number(s.anio)===now.getFullYear());
 if(!match)throw Error(`No existe un Sprint configurado para ${month} ${now.getFullYear()}. No se exportará el histórico.`);
 return {id:String(match.id),label:etiquetaSprintPMO(match)};
}
function getYtd(){
 // El Panorama mantiene su alcance global, independiente de los filtros del Roadmap.
 const r=obtenerResumenYtdSeguimiento(todosLosProyectos);
 return [['Ingresos Totales',r.total],['RQM Liberados',r.liberados],['RQM Cancelados',r.cancelados],['RQM Faltantes',r.faltantes],['Avance Total',r.avance+'%'],['Proyección de terminación',r.proyeccion]];
}
function getSnapshot(){
 const sprint=monthlySprint();
 const byName=new Map();
 const monthly=ordenarProyectosSeguimiento(todosLosProyectos.filter(p=>String(obtenerSprintActualId(p)||'')===sprint.id),sprint.id);
 // Mantener Génesis como entrada predeterminada aun si el mes no tiene RQM.
 const genesis=(cats.sistemas||[]).find(s=>norm(s.nombre)==='GENESIS');
 if(genesis)byName.set(String(genesis.id),{name:genesis.nombre,type:'RQM',rows:[]});
 else if(!monthly.some(p=>norm(obtenerNombreSistemaSeguimiento(p))==='GENESIS'))byName.set('genesis-empty',{name:'Génesis',type:'RQM',rows:[]});
 for(const p of monthly){
  const name=obtenerNombreSistemaSeguimiento(p),key=String(p.sistema_id||name);
  if(!byName.has(key))byName.set(key,{name,type:'RQM',rows:[]});
  byName.get(key).rows.push({folio:String(p.id_req||'SIN ID'),name:String(p.nombre_rqm||'Sin nombre'),status:String(p.estatus||'BACKLOG'),stage:estatusOperativoSeguimiento(p.estatus),project:p});
 }
 const groups=[...byName.values()].sort((a,b)=>(norm(a.name)==='GENESIS'?-1:norm(b.name)==='GENESIS'?1:a.name.localeCompare(b.name,'es')));
 const jira=window.ORBITAProjectReport?.snapshot?.();
 if(jira==null)throw Error('Falta consultar las iniciativas de Jira. Usa Actualizar en Plataforma de Proyectos.');
 groups.push({name:'Jira · Consumo',type:'Jira',rows:jira.map(r=>({...r,stage:jiraStages.some(([s])=>s===r.stage)?r.stage:'Sin estatus'}))});
 return {groups,sprint,ytd:getYtd(),week:obtenerRangoSemanaActual(),exportDate:new Date().toLocaleDateString('es-MX'),jiraPending:jira.filter(r=>r.pending).length};
}
// Panorama ejecutivo: números por estatus, no nombres ni tarjetas operativas.
function renderCanvas(data){
 const canvas=$('orbita-weekly-canvas'),W=1440,M=28,inner=W-2*M;
 const gs=data.groups.filter(g=>g.type==='RQM'),jira=data.groups.find(g=>g.type==='Jira');
 const count=(g,k)=>g.rows.filter(r=>r.stage===k).length;
 const matrixStages=rqmStages.filter(([k])=>k!=='CANCELADO');
 const matrixTotal=g=>matrixStages.reduce((n,[k])=>n+count(g,k),0);
 const totals=Object.fromEntries(matrixStages.map(([k])=>[k,gs.reduce((n,g)=>n+count(g,k),0)]));
 const total=gs.reduce((n,g)=>n+matrixTotal(g),0);
 const tileH=89,tileGap=10,ytdY=136;
 const matrixY=ytdY+tileH+46,tableHead=42,rowH=46,tableEnd=matrixY+tableHead+(gs.length+1)*rowH;
 const progressY=tableEnd+68,progressEnd=progressY+gs.length*45;
 const jiraY=progressEnd+72,jiraEnd=jiraY+tileH+(data.jiraPending?42:20);
 const H=jiraEnd+8;
 const scale=Math.min(2,16380/Math.max(W,H),Math.sqrt(60000000/(W*H)));canvas.width=Math.ceil(W*scale);canvas.height=Math.ceil(H*scale);
 const c=canvas.getContext('2d');c.setTransform(scale,0,0,scale,0,0);
 const family=getComputedStyle(document.body).fontFamily||'Inter, ui-sans-serif, system-ui, sans-serif';
 const font=(size,weight)=>{c.font=`${weight} ${size}px ${family}`;};
 const rect=(x,y,w,h,r,fill,stroke)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}};
 const txt=(v,x,y,size=14,color='#1a2c48',weight=500,align='left',max)=>{font(size,weight);c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';let text=String(v);if(max&&c.measureText(text).width>max){while(text.length&&c.measureText(text+'…').width>max)text=text.slice(0,-1);text+='…';}c.fillText(text,x,y);};
 const rule=y=>{c.fillStyle='#e1e7ef';c.fillRect(M,y,inner,1);};
 const stageColors=['#64748b','#7c3aed','#2563eb','#b45309','#0e7490','#15803d','#be123c'];
 const stageFills=['#f1f5f9','#f5f3ff','#eff6ff','#fffbeb','#ecfeff','#ecfdf5','#fff1f2'];
 c.fillStyle='#fff';c.fillRect(0,0,W,H);
 const gradient=c.createLinearGradient(0,0,W,100);gradient.addColorStop(0,'#102545');gradient.addColorStop(1,'#173e72');rect(0,0,W,92,0,gradient);
 txt('Órbita  /  Seguimiento ejecutivo',M,24,14,'#c0d1e9',600);txt('Panorama semanal',M,59,28,'#fff',700);txt('Sprint '+data.sprint.label,W-M,26,14,'#fff',650,'right');txt(data.week,W-M,58,13,'#dbeafe',400,'right');
 txt('Resumen YTD',M,117,19,'#1a2c48',700);txt('Acumulado general de RQM',W-M,117,12,'#64748b',500,'right');
 // Misma geometría y jerarquía que .pmo-ytd-item en orbita-lab.css.
 const tiles=(items,y)=>{const w=(inner-tileGap*(items.length-1))/Math.max(1,items.length);items.forEach(([label,value],i)=>{const x=M+i*(w+tileGap);rect(x,y,w,tileH,8,'#f3f6fc');txt(value,x+w/2,y+34,29,'#275cb8',750,'center',w-20);txt(label,x+w/2,y+62,10,'#567093',600,'center',w-20);});};
 tiles(data.ytd,ytdY);
 txt('Situación del Sprint por sistema',M,matrixY-22,19,'#1a2c48',700);
 const first=240,cw=(inner-first)/(matrixStages.length+1);
 rect(M,matrixY,inner,tableHead,7,'#f3f6fc');txt('Sistema',M+14,matrixY+21,12,'#647993',650);
 ['Total',...matrixStages.map(([k,l])=>l)].forEach((l,i)=>txt(l,M+first+cw*(i+.5),matrixY+21,12,'#647993',650,'center',cw-10));
 const matrixRows=[...gs.map(g=>({name:g.name,total:matrixTotal(g),counts:matrixStages.map(([k])=>count(g,k))})),{name:'Total del Sprint',total,counts:matrixStages.map(([k])=>totals[k])}];
 matrixRows.forEach((g,i)=>{const y=matrixY+tableHead+i*rowH;if(i===matrixRows.length-1)rect(M,y,inner,rowH,7,'#f3f6fc');else rule(y+rowH);txt(g.name,M+14,y+rowH/2,14,'#1a2c48',700,'left',first-24);[g.total,...g.counts].forEach((n,j)=>{const x=M+first+cw*j; if(n)rect(x+8,y+8,cw-16,rowH-16,5,j===0?'#eff6ff':stageFills[j-1]);txt(n||'—',x+cw/2,y+rowH/2,15,n?(j===0?'#2459b4':stageColors[j-1]):'#94a3b8',n?700:400,'center');});});
 txt('Cumplimiento del Sprint por sistema',M,tableEnd+30,19,'#1a2c48',700);
 const barX=M+first,barW=inner-first-250;
 gs.forEach((g,i)=>{const y=progressY+i*45,n=g.rows.length,done=count(g,'LIBERADO'),cancel=count(g,'CANCELADO'),pending=n-done-cancel,eligible=n-cancel;txt(g.name,M,y+13,14,'#1a2c48',650,'left',first-16);rect(barX,y+5,barW,15,5,'#f1f5f9');if(n){c.save();c.beginPath();c.roundRect(barX,y+5,barW,15,5);c.clip();let x=barX;[[done,'#16a34a'],[pending,'#2863e8'],[cancel,'#cbd5e1']].forEach(([v,col])=>{const w=v/n*barW;c.fillStyle=col;c.fillRect(x,y+5,w,15);x+=w;});c.restore();}txt(eligible?`${done}/${eligible} · ${Math.round(done/eligible*100)}%`:'Sin RQM evaluables',W-M,y+13,14,'#2459b4',700,'right',230);});
 let lx=barX;[['#16a34a','Liberados'],['#2863e8','Pendientes'],['#cbd5e1','Cancelados']].forEach(([col,label])=>{rect(lx,progressEnd+3,10,10,2,col);txt(label,lx+17,progressEnd+8,12,'#64748b',500);lx+=130;});
 rule(progressEnd+28);txt('Portafolio de proyectos · Consumo',M,jiraY-27,19,'#1a2c48',700);txt(`${jira?.rows.length||0} iniciativas`,W-M,jiraY-27,12,'#64748b',500,'right');
 const jst=jiraStages.filter(([k])=>jira&&count(jira,k)>0);
 tiles(jst.map(([k,label])=>[label,count(jira,k)]),jiraY);
 if(!jst.length)txt('Sin iniciativas',M,jiraY+28,14,'#64748b');
 if(data.jiraPending)txt(`${data.jiraPending} iniciativas pendientes de importar`,M,jiraY+tileH+20,12,'#64748b',500);
 return canvas;
}
// Se reutiliza el renderizador original de cada tarjeta, no una captura del DOM filtrado.
// Extraer exclusivamente texto, etapas e iconos del renderizador original, sin scripts ni acciones.
function originalCard(row,sprintId){
 const t=document.createElement('template');t.innerHTML=renderizarTarjetaSeguimiento(row.project,sprintId);
 const source=t.content.querySelector('.pmo-follow-card');if(!source)throw Error('No fue posible generar el Roadmap original.');
 const accent=['green','yellow','red','neutral'].find(k=>source.querySelector('.pmo-follow-accent')?.classList.contains(k))||'neutral';
 const body=source.querySelector('.p-5'),heading=body.firstElementChild,info=heading.firstElementChild;
 const chips=[...info.firstElementChild.children].map((el,i)=>`<span class="chip ${i===0?'folio':i===1?'system':i===info.firstElementChild.children.length-1?'health '+accent:'order'}">${esc(el.textContent.trim())}</span>`).join('');
 const sprintLine=info.querySelector('p')?.textContent.trim()||'';
 const flags=[...info.lastElementChild.children].map(el=>`<span class="flag">${esc(el.textContent.trim())}</span>`).join('');
 const metrics=[...source.querySelectorAll('.pmo-metric-state')].map(el=>{const value=el.querySelector('.value');const color=value?.classList.contains('text-rose-600')?'red':value?.classList.contains('text-emerald-600')?'green':value?.classList.contains('text-blue-700')?'blue':'neutral';return `<div class="metric" title="${esc(el.getAttribute('title')||'')}"><span>${esc(el.querySelector('.label')?.textContent)}</span><b class="${color}">${esc(value?.textContent)}</b></div>`;}).join('');
 const steps=[...source.querySelectorAll('.pmo-chevron-step')];if(steps.length!==11)throw Error('El Roadmap original no contiene 11 etapas.');
 const stepHtml=steps.map((step,index)=>{
   const state=['done','active','pending'].find(k=>step.classList.contains(k))||'pending';
   const dates=step.querySelector('.pmo-chevron-date');
   const safeDates=[...dates.childNodes].map(node=>node.nodeType===3?esc(node.textContent):node.nodeName==='BR'?'<br>':`<span class="${node.classList?.contains('text-amber-600')?'commitment':''}">${esc(node.textContent)}</span>`).join('');
   return `<div class="step ${state}" style="--step-index:${index}" aria-label="${esc(step.getAttribute('aria-label'))}"><span class="number">${esc(step.querySelector('.pmo-chevron-number').textContent)}</span><span class="step-icon">${esc(step.querySelector('.pmo-chevron-icon').textContent)}</span><span class="step-title">${esc(step.querySelector('.pmo-chevron-title').textContent.trim())}</span><span class="step-date">${safeDates}</span><span class="step-status">${esc(step.querySelector('.pmo-chevron-status').textContent.replace(/\s+/g,' ').trim())}</span></div>`;
 }).join('');
 return `<article class="record-card ${accent}" data-record data-status="${esc(row.status)}" data-search="${esc(row.folio+' '+row.name)}"><div class="record-head"><div class="record-info"><div class="chips">${chips}</div><h3>${esc(row.name)}</h3><p class="sprint-line">${esc(sprintLine)}</p><div class="chips">${flags}</div></div><div class="metrics">${metrics}</div></div><div class="roadmap-scroll"><div class="roadmap-track">${stepHtml}</div></div></article>`;
}
const css=`*{box-sizing:border-box}html{color-scheme:light}body{margin:0;background:#f5f7fb;color:#1a2c48;font:14px/1.45 Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif}[hidden]{display:none!important}button,input,select{font:inherit}button{cursor:pointer}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #2563eb;outline-offset:2px}.shell{max-width:1660px;margin:auto;padding:0 24px}.header{background:linear-gradient(115deg,#102545,#173e72);color:#fff;border-bottom:1px solid #203659}.head-inner{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-top:24px;padding-bottom:24px;flex-wrap:wrap}.brand{font-weight:600;font-size:13px;color:#c0d1e9;display:flex;align-items:center;gap:12px}.brand .slash{color:#93a7c4;font-size:17px;font-weight:400}.brand strong{font-weight:650;color:#fff}.header h1{font-size:28px;margin:10px 0 0;line-height:1.2;font-weight:700;letter-spacing:-.5px;color:white}.cut{font-size:12px;color:#c0d1e9;text-align:right}.cut b{display:block;color:#fff;margin-bottom:6px;font-size:15px;font-weight:650}.main{padding-top:20px;padding-bottom:30px}.nav{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.nav button{padding:9px 14px;border:1px solid #dbe4ef;border-radius:8px;color:#365579;background:white;font-weight:650}.nav button[aria-current=true]{background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;box-shadow:inset 0 -2px #2563eb}.nav small{margin-left:6px;color:inherit}.panel{background:white;border:1px solid #e1e7ef;border-radius:12px;padding:18px}.panel-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.panel h2{margin:0;font-size:21px}.panel-desc{color:#64748b;font-size:12px;margin:5px 0 0}.panel-count{font-size:13px;color:#2459b4;font-weight:700}.filters{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:18px 0}.filters input,.filters select{border:1px solid #dbe4ef;background:white;border-radius:8px;padding:10px 12px;color:#172b4d;min-width:0}.filters input{flex:1 1 230px}.counter{color:#64748b;font-size:12px}.records{display:grid;gap:12px}.record-card{position:relative;overflow:hidden;border:1px solid #dce5ef;border-radius:13px;padding:16px 16px 16px 21px;background:white;--accent:#94a3b8}.record-card.green{--accent:#10b981}.record-card.yellow{--accent:#f59e0b}.record-card.red{--accent:#ef4444}.record-card:after{content:'';position:absolute;top:0;left:0;bottom:0;width:5px;background:var(--accent)}.record-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.record-info{flex:1 1 350px;min-width:0}.chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.chip,.flag{display:inline-flex;padding:5px 9px;border-radius:20px;border:1px solid transparent;font-size:11px;font-weight:700;line-height:1.2}.chip.folio{background:#0f172a;color:#fff}.chip.order{background:#f5f3ff;color:#6d28d9}.chip.system{background:#e0f2fe;color:#075985;border-color:#bae6fd}.chip.health.green{background:#ecfdf5;color:#047857;border-color:#a7f3d0}.chip.health.yellow{background:#fffbeb;color:#a16207;border-color:#fde68a}.chip.health.red{background:#fff1f2;color:#be123c;border-color:#fecdd3}.chip.health.neutral,.flag{background:#f1f5f9;color:#475569}.record-info h3{font-size:16px;font-weight:700;margin:8px 0 3px;overflow-wrap:anywhere}.sprint-line{font-size:12px;color:#64748b;margin:0 0 7px}.metrics{display:flex;flex-wrap:wrap;gap:7px;justify-content:flex-end}.metric{min-width:86px;padding:9px 8px;border:1px solid #e0e7f0;border-radius:10px;background:#f8fafc;text-align:center}.metric span{display:block;text-transform:uppercase;font-size:10px;font-weight:700;color:#64748b;letter-spacing:.2px}.metric b{display:block;margin-top:4px;font-size:15px;color:#334155}.metric .blue{color:#1d4ed8}.metric .red{color:#be123c}.metric .green{color:#047857}.roadmap-scroll{margin-top:14px;padding-top:12px;border-top:1px solid #e9eef4;overflow-x:auto}.roadmap-track{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));gap:5px;min-width:1200px;align-items:stretch}.step{min-width:0;min-height:164px;border:1px solid #dfe6ef;border-top:3px solid #cbd5e1;border-radius:7px;padding:6px 4px;display:flex;flex-direction:column;align-items:center;text-align:center;color:#64748b;background:white;--step:#94a3b8}.step.done{--step:#10b981;color:#065f46;border-top-color:var(--step)}.step.active{--step:#2563eb;color:#1d4ed8;border-top-color:var(--step);background:#eff6ff}.number{height:18px;min-width:18px;border-radius:999px;background:var(--step);color:white;display:grid;place-items:center;font-size:10px;font-weight:700}.step-icon{margin:4px 0;width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:#f1f5f9;font:17px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif}.step-title{font-size:11px;font-weight:700;line-height:1.2;min-height:42px;display:flex;align-items:center;justify-content:center;overflow-wrap:anywhere}.step-date{font-size:10px;line-height:1.22;color:#475569;min-height:30px;margin-top:auto;padding:3px 0}.commitment{color:#a16207;font-weight:700}.step-status{display:block;width:100%;margin-top:3px;padding:4px 1px;font-size:10px;line-height:1.15;font-weight:600;border-radius:5px;background:#f1f5f9}.done .step-status{background:#ccf5df}.active .step-status{background:#c9ddff}.table-wrap{overflow:auto;border:1px solid #e1e7ef;border-radius:9px}table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}th{font-size:11px;color:#64748b;background:#f5f7fb;text-transform:uppercase}td,th{padding:12px;border-bottom:1px solid #e9eef4;vertical-align:top}td:first-child{font-weight:700;color:#2459b4}tr:last-child td{border:0}.notice,.empty{padding:13px;background:#f5f7fb;color:#64748b;border-radius:8px;margin:12px 0}.notice{background:#fffbeb;color:#92400e}.section-label{font-size:14px;margin:20px 0 8px}.footer{font-size:12px;color:#64748b;text-align:center;margin-top:18px}@media(max-width:700px){.shell{padding-left:12px;padding-right:12px}.panel{padding:12px}.header h1{font-size:20px}.cut{text-align:left}.metric{min-width:70px}.record-info{flex-basis:100%}.record-card{padding:12px 10px 12px 16px}}@media print{.nav,.filters{display:none}.record-card{break-inside:avoid}.roadmap-track{min-width:0}.step-title{font-size:7px}.step-date,.step-status{font-size:7px}}
/* Movimiento discreto; contenido completo sin depender de JavaScript ni de la animación. */
.nav button,.filters input,.filters select,.record-card,.metric,.step{transition:background-color 160ms ease,border-color 160ms ease,box-shadow 160ms ease,color 160ms ease}
.nav button:hover{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}
.record-card:hover{border-color:#b8cbe5;box-shadow:0 3px 12px rgba(16,37,69,.06)}
.step:hover,.metric:hover{box-shadow:inset 0 0 0 1px #b8cbe5}
@keyframes report-enter{from{opacity:.25;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@keyframes roadmap-enter{from{opacity:.35;transform:translateY(3px)}to{opacity:1;transform:translateY(0)}}
@media screen and (prefers-reduced-motion:no-preference){
 .header,.nav{animation:report-enter 300ms ease-out both}
 .panel:not([hidden]){animation:report-enter 260ms ease-out both}
 .record-card:not([hidden]),tbody tr:not([hidden]){animation:report-enter 320ms ease-out both}
 .record-card:nth-child(2),tbody tr:nth-child(2){animation-delay:40ms}
 .record-card:nth-child(3),tbody tr:nth-child(3){animation-delay:80ms}
 .record-card:nth-child(n+4),tbody tr:nth-child(n+4){animation-delay:120ms}
 .record-card:not([hidden]) .metric{animation:roadmap-enter 300ms ease-out both}
 .record-card:not([hidden]) .step{animation:roadmap-enter 320ms ease-out both;animation-delay:calc(var(--step-index,0)*18ms)}
}
@media print,(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;transform:none!important;opacity:1!important}}
`;
function offlineScript(){
 const nav=document.querySelector('.nav'),panels=[...document.querySelectorAll('.panel')];
 function show(id){panels.forEach(p=>p.hidden=p.id!==id);nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.target===id)));window.scrollTo(0,0);}
 function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
 nav.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>show(b.dataset.target)));
 panels.forEach(p=>{const search=p.querySelector('input'),select=p.querySelector('select');function filter(){let n=0;const q=normalize(search.value);p.querySelectorAll('[data-record]').forEach(row=>{const ok=(!select.value||row.dataset.status===select.value)&&normalize(row.dataset.search).includes(q);row.hidden=!ok;if(ok)n++;});p.querySelector('.no-results').hidden=n!==0;}search.addEventListener('input',filter);select.addEventListener('change',filter);filter();});
 show(nav.querySelector('[aria-current=true]').dataset.target);
}
function buildHtml(data){
 // No incluir cancelados en el archivo, ni en filtros, contadores o contenido oculto.
 data={...data,groups:data.groups.map(g=>({...g,rows:g.rows.filter(r=>!norm(r.stage).includes('CANCEL')&&!norm(r.status).includes('CANCEL'))}))};
 const defaultIndex=Math.max(0,data.groups.findIndex(g=>norm(g.name)==='GENESIS'));
 const table=(rows,jira)=>`<div class="table-wrap"><table><thead><tr><th>Folio</th><th>${jira?'Iniciativa':'Requerimiento'}</th><th>Estatus original</th></tr></thead><tbody>${rows.map(r=>`<tr data-record data-status="${esc(r.status)}" data-search="${esc(r.folio+' '+r.name)}"><td>${esc(r.folio)}</td><td>${esc(r.name)}</td><td>${esc(r.status)}</td></tr>`).join('')}</tbody></table></div>`;
 const nav=data.groups.map((g,i)=>`<button data-target="system-${i}" aria-current="${i===defaultIndex}">${esc(g.name)} <small>${g.rows.length}</small></button>`).join('');
 const panels=data.groups.map((g,i)=>{const jira=g.type==='Jira',statuses=[...new Set(g.rows.map(r=>r.status))].sort((a,b)=>a.localeCompare(b,'es'));const active=g.rows;return `<section class="panel" id="system-${i}" ${i===defaultIndex?'':'hidden'}><div class="panel-head"><div><h2>${esc(g.name)}</h2></div><span class="panel-count">${g.rows.length} ${jira?'iniciativas':'requerimientos'}</span></div><div class="filters"><input type="search" placeholder="Buscar folio o nombre…" aria-label="Buscar folio o nombre"><select aria-label="Estatus"><option value="">Todos los estatus</option>${statuses.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select></div>${jira?`${data.jiraPending?`<p class="notice">${data.jiraPending} iniciativas pendientes de importar.</p>`:''}${table(g.rows,true)}`:`<div class="records">${active.map(r=>originalCard(r,data.sprint.id)).join('')}</div>`}<p class="empty no-results" hidden>Sin registros para esta selección.</p></section>`;}).join('');
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ÓRBITA · Reporte semanal</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"><style>${css}</style></head><body><header class="header"><div class="shell head-inner"><div><div class="brand">Órbita <span class="slash">/</span> <strong>Seguimiento ejecutivo</strong></div><h1>Reporte semanal</h1></div><div class="cut"><b>Sprint ${esc(data.sprint.label)}</b>${esc(data.week)}</div></div></header><main class="shell main"><nav class="nav" aria-label="Sistemas">${nav}</nav>${panels}</main><script>(${offlineScript.toString()})();<\/script></body></html>`;
}
function update(){const state=$('orbita-weekly-state');if(!state)return;const buttons=[...document.querySelectorAll('[data-weekly-export]')];current=null;buttons.forEach(b=>b.disabled=true);state.hidden=false;$('orbita-weekly-canvas').hidden=true;if(!readyRqm){state.textContent=rqmError||'Esperando los datos de Seguimiento Ejecutivo…';return;}try{const snap=getSnapshot();renderCanvas(snap);current=snap;$('orbita-weekly-canvas').hidden=false;state.textContent=snap.jiraPending?`${snap.jiraPending} iniciativas pendientes de importar.`:'';state.hidden=!state.textContent;buttons.forEach(b=>b.disabled=false);}catch(e){state.textContent=e.message;console.error('Reporte semanal:',e);}}
function save(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
function png(){if(!current)return;$('orbita-weekly-canvas').toBlob(b=>{if(b)save(b,nombreArchivoReporte('orbita_panorama_semanal')+'.png');else alert('No fue posible generar la imagen.');},'image/png');}
async function copy(){if(!current)return;try{await copiarDataUrlComoImagen($('orbita-weekly-canvas').toDataURL('image/png'));if(window.PMOImageCopied)PMOImageCopied();else {const state=$('orbita-weekly-state');state.textContent='Imagen copiada.';state.hidden=false;}}catch(e){alert('No fue posible copiar al portapapeles. Utiliza Descargar PNG.');}}
function html(){if(!current)return;try{save(new Blob([buildHtml(current)],{type:'text/html;charset=utf-8'}),nombreArchivoReporte('orbita_reporte_semanal')+'.html');}catch(e){console.error(e);alert('No fue posible exportar el reporte. Actualiza la vista e inténtalo nuevamente.');}}
window.ORBITAWeeklyReport={update,setRqmReady(value,error=''){readyRqm=Boolean(value);rqmError=error;update();}};
document.addEventListener('DOMContentLoaded',()=>{if(!$('orbita-weekly-report'))return;$('orbita-weekly-png').addEventListener('click',png);$('orbita-weekly-copy').addEventListener('click',copy);$('orbita-weekly-html').addEventListener('click',html);update();});
})();
