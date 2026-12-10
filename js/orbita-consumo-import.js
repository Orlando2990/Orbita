/* ÓRBITA V3.3.66: importer of the 18 supplied Consumo initiatives.
   Explicit review + user confirmation required; never modifies existing rows. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // Convert composite refs like "VU-3124/3301" to individual identifiers.
 const ids=val=>{
   const s=String(val||'').toUpperCase().replace(/\s+/g,'');
   if(!s.includes('VU'))return [];
   const after=s.slice(s.indexOf('VU')+2).replace(/^-/, '');
   return [...new Set(after.split('/').map(x=>x.replace(/^VU-?/,'').replace(/\D/g,'')).filter(Boolean).map(x=>'VU-'+x))];
 };
 const matches=(a,b)=>ids(a).some(x=>ids(b).includes(x));
 let preview=null,working=false;
 async function fetchExisting(){
   const db=window.PMOAuth?.client;
   if(!db)throw new Error('No hay sesión Supabase disponible. Inicia sesión en ÓRBITA.');
   const collected=[];
   for(let from=0;from<20000;from+=800){
      const {data,error}=await db.from('pmo_proyectos_iniciativas').select('id,linea_seguimiento,fila_origen,datos').range(from,from+799);
      if(error)throw error;
      collected.push(...(data||[]));
      if((data||[]).length<800)return collected;
   }
   throw new Error('El portafolio supera 20,000 registros; se detuvo la importación para no generar duplicados.');
 }
 function analyze(existing){
   return (window.ORBITAConsumo18||[]).map(src=>{
     const folio=src['RQM Folio JIRA'];
     const hit=existing.find(x=>matches(folio,x.datos?.['RQM Folio JIRA']||x.datos?.['ID REQ']));
     return {src,hit};
   });
 }
 function status(msg,error=false){const e=$('consumo-import-status'); if(!e)return;e.textContent=msg;e.className='text-xs '+(error?'text-rose-700':'text-slate-600');}
 function show(){const m=$('consumo-import-modal');if(m){m.classList.remove('hidden');m.setAttribute('aria-hidden','false');}}
 function hide(){if(working)return;const m=$('consumo-import-modal');if(m){m.classList.add('hidden');m.setAttribute('aria-hidden','true');}}
 async function open(){
   if(window.PMOAuth?.canManage?.('proyectos')===false)return;
   show();
   $('consumo-import-preview').innerHTML='<p class="text-sm text-slate-500">Consultando folios existentes…</p>';
   $('consumo-import-save').disabled=true;
   status('Revisando coincidencias en Supabase…');
   try{
     const existing=await fetchExisting();preview=analyze(existing);
     const existCount=preview.filter(x=>x.hit).length, missing=preview.length-existCount;
     const table=`<div class="grid grid-cols-3 gap-2 my-3"><div class="bg-blue-50 p-3 rounded-xl text-center"><b class="text-2xl text-blue-700">18</b><p class="text-[11px]">En la lista</p></div><div class="bg-emerald-50 p-3 rounded-xl text-center"><b class="text-2xl text-emerald-700">${existCount}</b><p class="text-[11px]">Ya registrados</p></div><div class="bg-amber-50 p-3 rounded-xl text-center"><b class="text-2xl text-amber-700">${missing}</b><p class="text-[11px]">Por importar</p></div></div><div class="max-h-[46vh] overflow-y-auto border rounded-xl"><table class="w-full text-xs text-left"><thead class="sticky top-0 bg-slate-50"><tr><th class="p-3">Folio</th><th class="p-3">Iniciativa</th><th class="p-3">Resultado</th></tr></thead><tbody>${preview.map(x=>`<tr class="border-t"><td class="p-3 font-bold text-blue-700">${escapeHTML(x.src['RQM Folio JIRA'])}</td><td class="p-3">${escapeHTML(x.src.Proyecto)}</td><td class="p-3">${x.hit?'<span class="text-emerald-700 font-bold">Ya existe · se conserva</span>':'<span class="text-amber-700 font-bold">Nuevo</span>'}</td></tr>`).join('')}</tbody></table></div>`;
     $('consumo-import-preview').innerHTML=table;
     $('consumo-import-save').disabled=missing===0;
     $('consumo-import-save').textContent=missing?`Importar ${missing} iniciativas nuevas`:'Sin registros nuevos';
     status('Las coincidencias existentes no se modificarán. La importación solo agregará registros nuevos.');
   }catch(err){console.error(err);preview=null;status('No se pudo verificar el portafolio: '+(err.message||err),true);$('consumo-import-preview').innerHTML='';}
 }
 async function save(){
   if(working||!preview||window.PMOAuth?.canManage?.('proyectos')===false)return;
   const btn=$('consumo-import-save'),db=window.PMOAuth?.client;
   if(!db){status('No se detectó sesión autenticada.',true);return;}
   working=true;btn.disabled=true;
   let added=0,skipped=0;
   try{
     // Re-query immediately before writes; if any row changed, skip rather than overwrite.
     let existing=await fetchExisting();
     let next=Math.max(0,...existing.filter(x=>x.linea_seguimiento==='CONSUMO').map(x=>Number(x.fila_origen)||0))+1;
     for(const p of preview){
       const folio=p.src['RQM Folio JIRA'];
       if(existing.some(x=>matches(folio,x.datos?.['RQM Folio JIRA']||x.datos?.['ID REQ']))){skipped++;continue;}
       const datos={...p.src};
       // This field is internal to the import only; the original source columns remain intact.
       const {data,error}=await db.from('pmo_proyectos_iniciativas').insert({linea_seguimiento:'CONSUMO',fila_origen:next,datos}).select('id,fila_origen').single();
       if(error)throw new Error(`Folio ${folio}: ${error.message}`);
       existing.push({id:data.id,linea_seguimiento:'CONSUMO',fila_origen:data.fila_origen,datos});
       next=Math.max(next+1,Number(data.fila_origen)+1);
       added++;
       status(`Importando… ${added} nuevos, ${skipped} existentes conservados.`);
     }
     status(`Importación terminada: ${added} agregados, ${skipped} existentes conservados. Actualiza la página para verlos.`);
     btn.textContent='Importación finalizada';
     if(typeof window.loadFromSupabase==='function')await window.loadFromSupabase();
     if(typeof window.renderAll==='function')window.renderAll();
   }catch(err){console.error(err);status(`Se agregaron ${added}; se conservaron ${skipped}. Se detuvo por error: ${err.message||err}. Abre nuevamente la vista previa antes de reintentar.`,true);btn.textContent='Revisar de nuevo';}
   finally{working=false;}
 }
 document.addEventListener('DOMContentLoaded',()=>{
   const btn=$('consumo-import-open');if(!btn)return;
   if(window.PMOAuth?.canManage?.('proyectos')===false){btn.hidden=true;return;}
   btn.addEventListener('click',open);
   $('consumo-import-close').addEventListener('click',hide);
   $('consumo-import-cancel').addEventListener('click',hide);
   $('consumo-import-save').addEventListener('click',save);
 });
 window.ORBITAImportConsumo={open,ids,matches};
})();
