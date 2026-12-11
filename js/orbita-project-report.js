/* ORBITA V3.3.65: reporte ejecutivo visual de Plataforma de Proyectos. */
(function(){
 'use strict';
 const byId=id=>document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text=(r,keys)=>{for(const k of keys){if(r[k]!==undefined&&r[k]!==null&&String(r[k]).trim())return String(r[k]).trim()}return ''};
 const rawStatus=r=>text(r,['Etapa','Estatus','ESTATUS PROYECTO'])||'Sin estatus';
 const name=r=>text(r,['Proyecto','Nombre','NOMBRE DEL RQM','Resúmen','Resumen','Nota'])||'Sin nombre';
 const jira=r=>text(r,['RQM Folio JIRA','ID REQ']);
 const line=r=>String(r.__linea||'SIN LÍNEA');
 const folioParts=v=>{
  const str=String(v||'').toUpperCase().replace(/\s+/g,'');if(!str.includes('VU'))return [];
  return str.slice(str.indexOf('VU')+2).replace(/^-/,'').split('/').map(x=>x.replace(/^VU-?/,'').replace(/\D/g,'')).filter(Boolean).map(x=>'VU-'+x);
 };
 const selectedSet=()=>new Set((window.ORBITAConsumo18||[]).flatMap(x=>folioParts(x['RQM Folio JIRA'])));
 const matchesConsumo18=r=>folioParts(jira(r)).some(x=>selectedSet().has(x));
 const isReleased=r=>/liberad|concluid|producci[oó]n/i.test(rawStatus(r));
 const isStopped=r=>/deten/i.test(rawStatus(r));
 const isAttention=r=>isStopped(r)||/pte|pendiente|cancel/i.test(JSON.stringify(r))||rawStatus(r)==='Sin estatus';
 let all=[],loaded=false;
 const palette={
   'Liberado':'bg-emerald-50 text-emerald-700 border-emerald-200',
   'Detenido':'bg-rose-50 text-rose-700 border-rose-200',
   'Backlog':'bg-amber-50 text-amber-700 border-amber-200',
   'Definición':'bg-violet-50 text-violet-700 border-violet-200',
   'Desarrollo':'bg-blue-50 text-blue-700 border-blue-200',
   'Validación':'bg-cyan-50 text-cyan-700 border-cyan-200',
   'Seguimiento':'bg-slate-50 text-slate-700 border-slate-200',
   'Cancelado':'bg-slate-100 text-slate-600 border-slate-200',
   'Sin estatus':'bg-slate-100 text-slate-600 border-slate-200'
 };
 const toneBar=['#3157a1','#387af2','#20a88a','#ed9c32','#7f56d9','#ec6c78','#94a3b8'];
 function groupStage(v){
   const s=String(v||'').trim().toLowerCase();
   if(!s) return 'Sin estatus';
   if(/cancel/.test(s)) return 'Cancelado';
   if(/liberad|concluid|producci/.test(s)) return 'Liberado';
   if(/deten/.test(s)) return 'Detenido';
   if(/backlog/.test(s)) return 'Backlog';
   if(/defin|anal|descub|f&f|factibil|levant/.test(s)) return 'Definición';
   if(/desarroll|dev|constru|implemen/.test(s)) return 'Desarrollo';
   if(/qa|uat|certif|prueb|valid/.test(s)) return 'Validación';
   if(/seguimiento|iniciativa|operaci|mesa/.test(s)) return 'Seguimiento';
   if(/sin estatus/.test(s)) return 'Sin estatus';
   return 'Seguimiento';
 }
 function counts(rows,keyFn){const m=new Map();rows.forEach(r=>{const v=keyFn(r);m.set(v,(m.get(v)||0)+1)});return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
 function stageBadge(label,n){
   const cls=palette[label]||palette['Seguimiento'];
   return `<div class="rounded-2xl border ${cls} p-3">
      <div class="text-[11px] font-black uppercase tracking-wide">${esc(label)}</div>
      <div class="mt-2 text-2xl font-black">${n}</div>
      <div class="text-[10px] font-semibold mt-1">puntos</div>
   </div>`;
 }
 function lineBar(width,color){return `<div class="h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full rounded-full" style="width:${width}%;background:${color}"></div></div>`}
 function paintLineSummary(rows){
   const total = rows.length || 1;
   const lines = counts(rows,line);
   const wrap = byId('reporte-proyectos-lineas');
   wrap.innerHTML = lines.map(([label,n],i)=>{
     const pct=Math.round((n/total)*100);
     return `<div class="rounded-2xl border border-slate-100 p-4 bg-white">
       <div class="flex items-center justify-between gap-3 mb-2"><div class="font-black text-slate-800 text-sm">${esc(label)}</div><div class="text-sm font-black text-blue-700">${n}</div></div>
       ${lineBar((n/total)*100,toneBar[i%toneBar.length])}
       <div class="mt-2 text-[11px] text-slate-500 font-semibold">${pct}% del portafolio visible</div>
     </div>`;
   }).join('') || '<div class="text-sm text-slate-400 font-bold">Sin registros para esta selección.</div>';
 }
 function paintExecutiveCards(rows){
   const wrap = byId('reporte-proyectos-linea-cards');
   const lines = counts(rows,line);
   wrap.innerHTML = lines.map(([label])=>{
     const items=rows.filter(r=>line(r)===label);
     const total=items.length;
     const liberados=items.filter(isReleased).length;
     const detenidos=items.filter(isStopped).length;
     const atencion=items.filter(isAttention).length;
     const distrib=counts(items,r=>groupStage(rawStatus(r))).slice(0,4).map(([stage,n])=>`<span class="inline-flex items-center rounded-full px-2 py-1 text-[10px] font-black border ${palette[stage]||palette['Seguimiento']}">${esc(stage)} ${n}</span>`).join('');
     return `<article class="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
       <div class="flex items-start justify-between gap-3">
         <div>
           <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Línea de seguimiento</p>
           <h5 class="text-base font-black text-slate-900 mt-1">${esc(label)}</h5>
         </div>
         <div class="text-right">
           <div class="text-3xl leading-none font-black text-blue-700">${total}</div>
           <div class="text-[10px] font-semibold text-slate-500 mt-1">puntos</div>
         </div>
       </div>
       <div class="grid grid-cols-3 gap-2 mt-4 text-center">
         <div class="rounded-xl bg-emerald-50 border border-emerald-100 px-2 py-2"><div class="text-lg font-black text-emerald-700">${liberados}</div><div class="text-[10px] font-semibold text-emerald-700">Liberados</div></div>
         <div class="rounded-xl bg-rose-50 border border-rose-100 px-2 py-2"><div class="text-lg font-black text-rose-700">${detenidos}</div><div class="text-[10px] font-semibold text-rose-700">Detenidos</div></div>
         <div class="rounded-xl bg-amber-50 border border-amber-100 px-2 py-2"><div class="text-lg font-black text-amber-700">${atencion}</div><div class="text-[10px] font-semibold text-amber-700">Atención</div></div>
       </div>
       <div class="mt-4 flex flex-wrap gap-2">${distrib || '<span class="text-xs text-slate-400">Sin distribución disponible.</span>'}</div>
     </article>`;
   }).join('') || '<div class="text-sm text-slate-400 font-bold">Sin registros para esta selección.</div>';
 }
 function render(){
   if(!loaded) return;
   const rows=all;
   const released=rows.filter(isReleased).length;
   const stopped=rows.filter(isStopped).length;
   const attention=rows.filter(isAttention).length;
   const withJira=rows.filter(r=>jira(r)).length;
   const tiles=[['Puntos de seguimiento',rows.length],['Con folio JIRA',withJira],['Liberados',released],['Detenidos',stopped],['Requieren atención',attention]];
   byId('reporte-proyectos-kpis').innerHTML=tiles.map(([label,n])=>`<div class="bg-slate-50 border border-slate-100 rounded-xl p-3 text-center"><div class="text-2xl font-black text-blue-700">${n}</div><div class="text-[10px] text-slate-500 mt-1 font-semibold">${esc(label)}</div></div>`).join('');
   const etapas=counts(rows,r=>groupStage(rawStatus(r)));
   byId('reporte-proyectos-etapas').innerHTML=etapas.map(([label,n])=>stageBadge(label,n)).join('') || '<div class="text-sm text-slate-400 font-bold">Sin registros para esta selección.</div>';
   paintLineSummary(rows);
   paintExecutiveCards(rows);
   byId('reporte-proyectos-total').textContent=`${rows.length} puntos visibles`;
   const today=new Date().toLocaleDateString('es-MX',{day:'2-digit',month:'long',year:'numeric'});
   const synced=rows.filter(r=>!r.__pendiente_importacion).length;
   byId('reporte-proyectos-estado').textContent=`Seguimiento Consumo · ${rows.length} iniciativas · ${synced} sincronizadas en Supabase, ${rows.length-synced} pendientes de importar · Corte al ${today}`;
   byId('reporte-proyectos-datos').hidden=false;
 }
 async function reload(){
   loaded=false;
   window.ORBITAWeeklyReport?.update();
   const state=byId('reporte-proyectos-estado');
   if(state){state.textContent='Consultando Plataforma de Proyectos...';state.className='text-xs text-slate-500 mb-3';}
   try{
     const client=window.PMOAuth?.client;
     if(!client) throw Error('No se pudo iniciar el cliente autenticado.');
     const {data,error}=await client.from('pmo_proyectos_iniciativas').select('id,linea_seguimiento,fila_origen,datos').order('linea_seguimiento').order('fila_origen').limit(5000);
     if(error) throw error;
     const stored=(data||[]).map(x=>({...x.datos,__linea:x.linea_seguimiento||'SIN LÍNEA',__id:x.id}));
     const consumed=new Set();
     // One card per supplied initiative. Existing saved data wins; missing items
     // remain visible as SOURCE PREVIEW and are never reported as synchronized.
     all=(window.ORBITAConsumo18||[]).map((source,index)=>{
       const hit=stored.find((row,i)=>!consumed.has(i)&&folioParts(jira(row)).some(f=>folioParts(source['RQM Folio JIRA']).includes(f)));
       if(hit){consumed.add(stored.indexOf(hit));return hit;}
       return {...source,__linea:'CONSUMO',__pendiente_importacion:true,__source_index:index};
     });
     loaded=true;
     if(byId('reporte-plataforma-proyectos')) render();
     window.ORBITAWeeklyReport?.update();
     if(state&&(data||[]).length===5000) state.textContent+=' · Consulta limitada a 5000 registros; verifica que no existan coincidencias adicionales.';
   }catch(e){
     loaded=false;
     window.ORBITAWeeklyReport?.update();
     console.error('Reporte de proyectos:',e);
     if(byId('reporte-proyectos-datos'))byId('reporte-proyectos-datos').hidden=true;
     if(state){state.textContent='No fue posible consultar Plataforma de Proyectos. '+(e?.message||'Revisa la conexión o los permisos de lectura.');
     state.className='text-xs text-rose-700 mb-3';}
   }
 }
 document.addEventListener('DOMContentLoaded',()=>{
   if(!byId('reporte-plataforma-proyectos')&&!byId('orbita-weekly-report')) return;
   byId('reporte-proyectos-recargar')?.addEventListener('click',reload);
   reload();
 });
 window.ORBITAProjectReport={refresh:reload,isReady:()=>loaded,snapshot:()=>loaded?all.map(r=>({
   folio:jira(r)||'Sin folio',name:name(r),status:rawStatus(r),stage:groupStage(rawStatus(r))==='Validación'?'Pruebas':groupStage(rawStatus(r)),pending:Boolean(r.__pendiente_importacion)
 })):null};
})();
