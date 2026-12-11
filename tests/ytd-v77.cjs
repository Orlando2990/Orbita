const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..','js',n),'utf8');
const app=read('pmo-app.js'), weekly=read('orbita-weekly-report.js');
const segment=(source,a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const elements=new Map();const element=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',value:'',options:[{textContent:'Todos los sprints'},{textContent:'DICIEMBRE 2026'}],selectedIndex:0});return elements.get(id)};
const ctx={document:{getElementById:id=>id==='orbita-weekly-state'?null:element(id),addEventListener(){}},contextoMetricasPMO:()=>({}),obtenerSprintActualId:p=>p.sprint_actual_id,obtenerSprintActualNombre:p=>p.sprint_actual_id==='dec'?'DICIEMBRE 2026':'NOVIEMBRE 2026',ordenarProyectosSeguimiento:p=>p,actualizarTextosReporteSeguimiento(){},renderizarGraficasSeguimientoEjecutivo(){},renderizarResumenPorSistema(){},actualizarAvanceGeneralSeguimiento(){},renderizarTarjetaSeguimiento:()=>'',};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(read('pmo-metrics.js'),ctx);
vm.runInContext(segment(app,'function normalizarTexto(', '\n        }')+'\n}'+segment(app,'function escaparHtmlPMO(', 'function obtenerResumenUrgentesDashboard(')+segment(app,'function estatusOperativoSeguimiento(', 'function actualizarAvanceGeneralSeguimiento(')+segment(app,'function obtenerNombreSprintSeleccionado(', 'function obtenerRangoSemanaActual(')+segment(app,'function obtenerProyectosSeguimientoFiltrados(', 'let importacionPMO ='),ctx);
vm.runInContext(weekly.replace('window.ORBITAWeeklyReport={update,','window.ORBITAWeeklyReport={getYtd,renderCanvas,update,'),ctx);
let id=0;const rows=(n,estatus,sprint_actual_id,sistema_id='G')=>Array.from({length:n},()=>({id:++id,id_req:'RQM '+id,nombre_rqm:'Proyecto '+id,estatus,sprint_actual_id,sistema_id}));
ctx.todosLosProyectos=[...rows(4,'LIBERADO','dec'),...rows(8,'CANCELADO','dec'),...rows(4,'UAT','dec'),...rows(4,'BACKLOG','dec','S'),...rows(39,'LIBERADO','nov'),...rows(4,'CANCELADO','nov'),...rows(6,'BACKLOG','nov')];
const clean=x=>JSON.parse(JSON.stringify(x));
const title=element('seguimiento-filtro-sprint');
for(const [sprint,system,status,expected,heading] of [['','','',[69,43,12,14],'Resumen YTD'],['dec','','',[20,4,8,8],'Resumen del Sprint DICIEMBRE 2026'],['dec','S','',[4,0,0,4],'Resumen del Sprint DICIEMBRE 2026'],['dec','','CANCELADO',[8,0,8,0],'Resumen del Sprint DICIEMBRE 2026'],['dec','missing','',[0,0,0,0],'Resumen del Sprint DICIEMBRE 2026']]){
 title.value=sprint;title.selectedIndex=sprint?1:0;element('seguimiento-filtro-sistema').value=system;element('seguimiento-filtro-estatus').value=status;
 const r=ctx.obtenerResumenYtdSeguimiento(ctx.obtenerProyectosSeguimientoFiltrados(true));assert.deepEqual([r.total,r.liberados,r.cancelados,r.faltantes],expected);assert.equal(r.total,r.liberados+r.cancelados+r.faltantes);
 ctx.renderizarSeguimientoEjecutivo();const html=element('seguimiento-kpis').innerHTML;assert.ok(html.includes(heading));assert.equal((html.match(/class="pmo-ytd-item"/g)||[]).length,6);assert.match(html,new RegExp('>'+expected[2]+'</div><div class="pmo-ytd-label">RQM Cancelados'));
 assert.deepEqual(clean(ctx.ORBITAWeeklyReport.getYtd().slice(0,4)),[['Ingresos Totales',69],['RQM Liberados',43],['RQM Cancelados',12],['RQM Faltantes',14]]);
}
console.log('PASS: seis tarjetas, conciliación global/mensual/sistema/cancelados/vacíos, título dinámico y panorama global independiente de filtros.');
