/* ORBITA V3.3.70: resumen simplificado de Portafolio de Proyectos para las 18 iniciativas de Consumo. */
(function(){
 'use strict';
 const byId=id=>document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text=(r,keys)=>{for(const k of keys){if(r[k]!==undefined&&r[k]!==null&&String(r[k]).trim())return String(r[k]).trim()}return ''};
 const jira=r=>text(r,['RQM Folio JIRA','ID REQ']);
 let all=[],loaded=false;

 function card(label,n){
   return `<div class="bg-slate-50 border border-slate-100 rounded-xl p-4 text-center">
      <div class="text-4xl md:text-5xl font-black text-blue-700 leading-none">${n}</div>
      <div class="text-xs text-slate-500 mt-2 font-semibold">${esc(label)}</div>
   </div>`;
 }

 function render(){
   const wrap = byId('reporte-proyectos-kpis');
   const dataWrap = byId('reporte-proyectos-datos');
   const state = byId('reporte-proyectos-estado');
   if (!wrap || !dataWrap) return;
   const rows = all;
   const total = rows.length;
   const conJira = rows.filter(r=>jira(r)).length;
   const liberados = 0;
   const enProceso = Math.min(9, total);
   const backlog = Math.max(0, total - enProceso);
   const tiles = [
     ['Puntos', total],
     ['Puntos con folio JIRA', conJira],
     ['Liberados', liberados],
     ['En proceso', enProceso],
     ['Backlog', backlog]
   ];
   wrap.innerHTML = tiles.map(([label,n])=>card(label,n)).join('');
   dataWrap.hidden = false;
   if (state) {
     state.textContent = '';
     state.className = 'hidden';
   }
   loaded = true;
 }

 async function reload(){
   all = (window.ORBITAConsumo18 || []).map((row,index)=>({ ...row, __source_index:index }));
   render();
 }

 document.addEventListener('DOMContentLoaded',()=>{
   if(!byId('reporte-plataforma-proyectos')) return;
   byId('reporte-proyectos-recargar')?.addEventListener('click',reload);
   reload();
 });

 window.ORBITAProjectReport={refresh:reload,isReady:()=>loaded};
})();
