'use strict';
(()=>{
const $=id=>document.getElementById('ei-'+id), finite=Number.isFinite, sum=a=>a.every(finite)?a.reduce((x,y)=>x+y,0):null;
const ratio=(a,b)=>finite(a)&&finite(b)&&b>0?a/b*100:null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,t='n')=>!finite(v)?'N/A':t==='pct'?v.toFixed(1)+'%':t==='usd'?'$'+Math.round(v).toLocaleString('en-US'):t==='decimal'?v.toLocaleString('en-US',{maximumFractionDigits:1}):Math.round(v).toLocaleString('en-US');
const ac=(r,t,i=1)=>r?.a?.[t+'_'+String(i).padStart(3,'0')]?.[0]??null;
const mo=(r,t,i=1)=>r?.a?.[t+'_'+String(i).padStart(3,'0')]?.[1]??null;
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i), subtotal=(r,t,ids)=>sum(ids.map(i=>ac(r,t,i))),share=(r,t,ids)=>ratio(subtotal(r,t,ids),ac(r,t));
const match=(a,q)=>a.join(' ').toLowerCase().includes(q.trim().toLowerCase());
const awardTotal=(r,level)=>level==='all'?sum(Object.values(r)):r[level]??null;
const A='ACS 2020–2024';
const metrics=[
 ['Population age 25+','n','B15003_001',r=>ac(r,'B15003'),r=>mo(r,'B15003')],
 ['Less than high school','pct','B15003_002–016 / 001',r=>share(r,'B15003',range(2,16))],
 ['High school diploma/equivalent only','pct','B15003_017–018 / 001',r=>share(r,'B15003',[17,18])],
 ['Some college or associate degree','pct','B15003_019–021 / 001',r=>share(r,'B15003',[19,20,21])],
 ['Bachelor’s degree or higher','pct','B15003_022–025 / 001',r=>share(r,'B15003',range(22,25))],
 ['Residents age 3+ enrolled','n','B14001_002',r=>ac(r,'B14001',2),r=>mo(r,'B14001',2)],
 ['Nursery/preschool enrollment','n','B14001_003',r=>ac(r,'B14001',3),r=>mo(r,'B14001',3)],
 ['K–12 resident enrollment','n','B14001_004–007',r=>subtotal(r,'B14001',range(4,7))],
 ['College/graduate resident enrollment','n','B14001_008–009',r=>subtotal(r,'B14001',[8,9])],
 ['Poverty rate','pct','B17001_002 / 001',r=>share(r,'B17001',[2])],
 ['Households with broadband subscription','pct','B28002_004 / 001',r=>share(r,'B28002',[4])],
 ['Households with no vehicle','pct','B08201_002 / 001',r=>share(r,'B08201',[2])],
 ['Median household income','usd','B19013_001',r=>ac(r,'B19013'),r=>mo(r,'B19013')],
 ['Civilian unemployment rate','pct','B23025_005 / 003',r=>ratio(ac(r,'B23025',5),ac(r,'B23025',3))]
];
const control={1:'Public',2:'Private nonprofit',3:'Private for-profit'}, levels={1:'Four-year',2:'Two-year',3:'Less than two-year'};
const labelGeo=r=>r.name+' ('+r.id+')';
const S={manifest:null,edge:null,districtCounties:new Map(),geo:[],rows:{},data:null,state:null,walk:null,projections:null,workIndex:null,labor:new Map(),page:0,request:0,ready:false,cache:new Map()};
async function read(url){
 const res=await fetch(url);if(!res.ok)throw Error('Data request failed ('+res.status+'): '+url);const bytes=new Uint8Array(await res.arrayBuffer());
 return bytes[0]===31&&bytes[1]===139?new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes));
}
function options(el,items,prefer=el.value){
 el.replaceChildren(...items.map(([id,label])=>new Option(label,id)));el.disabled=!items.length;if(items.some(x=>x[0]===prefer))el.value=prefer;return el.value;
}
function row(){return S.rows[$('county').value]}
function geo(){return S.geo.find(x=>x.id===$('county').value)}
function fact(label,value,note=''){return '<div class="ec-fact"><span>'+esc(label)+'<small>'+esc(note)+'</small></span><strong>'+esc(value)+'</strong></div>'}
function card(label,value,note=''){return '<div class="ec-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>'}
function bar(label,v){return '<div class="ec-bar-row"><div class="ec-bar-label"><span>'+esc(label)+'</span><strong>'+fmt(v,'pct')+'</strong></div><div class="ec-track"><div class="ec-fill" style="width:'+(finite(v)?Math.max(0,Math.min(100,v)):0)+'%"></div></div></div>'}
function table(headers,rows){return '<thead><tr>'+headers.map(v=>'<th scope="col">'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v??'N/A')+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'">No matching published records.</td></tr>')+'</tbody>'}
function metricFact(m,r){const error=m[4]?.(r);return fact(m[0],fmt(m[3](r),m[1]),A+(finite(error)?' · 90% MOE ± '+fmt(error,m[1]):''))}
function selectGeo(prefer){
 const q=$('geosearch').value,s=$('state').value;
 const rows=S.geo.filter(r=>r.id.startsWith(s)&&match([r.name,r.id],q));
 options($('county'),rows.map(r=>[r.id,labelGeo(r)]),prefer);
}
const dirHeaders={schools:['NCES school ID','School','City','District ID','Level','Charter','County FIPS'],districts:['NCES district ID','Agency','City','Agency type','Operational schools','Office county FIPS','School-location county FIPS'],private:['PSS ID','School','City','County FIPS','Reported students'],colleges:['UNITID','Institution','City','County FIPS','Control','Level','Adjusted cohort','Completed in 150% time']};
function schoolCounties(schools,edge){
 const byDistrict=new Map();
 for(const r of schools){const county=edge.schools[r[0]];if(!county)continue;if(!byDistrict.has(r[3]))byDistrict.set(r[3],new Set());byDistrict.get(r[3]).add(county)}
 return byDistrict;
}
function directoryMatch(k,r,c,edge,byDistrict){
 if(!c)return false;
 if(c.endsWith('000'))return true;
 if(k==='schools')return edge.schools[r[0]]===c;
 if(k==='districts')return edge.districts[r[0]]===c||!!byDistrict.get(r[0])?.has(c);
 return r[3]===c;
}
function directoryDisplay(k,r){
 if(k==='schools')return [...r,S.edge.schools[r[0]]??null];
 if(k==='districts')return [...r,S.edge.districts[r[0]]??null,[...(S.districtCounties.get(r[0])??[])].sort().join('; ')||null];
 if(k==='colleges')return [...r.slice(0,4),control[r[4]]??'N/A',levels[r[5]]??'N/A',...r.slice(6).map(v=>fmt(v))];
 return r;
}
function dirRows(){
 const k=$('kind').value,q=$('directory-search').value,c=$('county').value;
 return S.data[k].filter(r=>directoryMatch(k,r,c,S.edge,S.districtCounties)&&match(directoryDisplay(k,r),q));
}
function directory(){
 const k=$('kind').value,c=$('county').value,g=geo();
 const data=dirRows(),max=Math.max(0,Math.ceil(data.length/25)-1);S.page=Math.min(Math.max(0,S.page),max);
 $('directory').innerHTML=table(dirHeaders[k],data.slice(S.page*25,S.page*25+25).map(r=>directoryDisplay(k,r)));
 const scope=g?.name??'No geography selected';
 const note=k==='schools'?'NCES EDGE physical school county. ':k==='districts'?'NCES EDGE agency office or at least one listed public school located in the county; not district boundaries. ':k==='private'?'Unweighted listed PSS respondents; not a count estimate. ':'Active IPEDS directory; location, not residence. ';
 const missing=(k==='schools'||k==='districts')?S.edge.counts[S.state][k]:null;
 const unmatched=missing&&missing.total>missing.matched?' '+(missing.total-missing.matched)+' statewide records lack a matched '+(k==='districts'?'agency office':'school location')+' county code; unmatched codes are not inferred.':'';
 $('directory-note').textContent=scope+' · '+data.length.toLocaleString()+' matching records. '+note+(c.endsWith('000')?'All records in the selected reporting state.':'Exact selected county FIPS match only.')+unmatched;
 $('page').textContent=data.length?(S.page*25+1)+'–'+Math.min(data.length,S.page*25+25)+' of '+data.length:'0 records';
 $('prev').disabled=S.page===0;$('next').disabled=S.page>=max;$('directory-export').disabled=!data.length;
}
function selectRows(id,search,list,prefer){options($(id),list.filter(r=>match(r,$(search).value)).map(r=>[r[0],r[1]+' ('+r[0]+')']),prefer)}
const picked=(id,list)=>list.find(x=>x[0]===$(id).value);
function scopedInstitutions(k,list,c,edge,byDistrict){
 return list.filter(r=>directoryMatch(k==='finance'?'districts':'colleges',r,c,edge,byDistrict));
}
function localList(k){return scopedInstitutions(k,S.data[k],$('county').value,S.edge,S.districtCounties)}
function refreshInstitutionOptions(){
 selectRows('college','college-search',localList('colleges'));
 selectRows('finance-district','finance-search',localList('finance'));
}
function geographyLabel(g){return (g.id.endsWith('000')?'State: ':'County or equivalent: ')+g.name+' (FIPS '+g.id+')'}
function graduationRows(stateRates,usRates){return years.map((y,i)=>[y,stateRates[i],usRates[i]]).reverse()}

const years=Array.from({length:12},(_,i)=> (2011+i)+'–'+String(12+i).padStart(2,'0'));
const acgrSource=y=>y==='2022–23'?'EDFacts FS150/151, DG695/696':'NCES Digest 2023 Table 219.46';
function collegeFacts(r){return r?[['IPEDS level',levels[r[5]]??'N/A'],['Adjusted cohort',fmt(r[6])],['Completers within 150% time',fmt(r[7])],['Completion rate',fmt(ratio(r[7],r[6]),'pct')]]:[]}
function outcomes(){
 $('acgr').innerHTML='<table>'+table(['School year',S.manifest.states[S.state],'United States','Source'],graduationRows(S.data.acgr,S.manifest.usAcgr).map(([y,state,us])=>[y,fmt(state,'pct'),fmt(us,'pct'),y==='2022–23'?'EDFacts':'NCES Digest']))+'</table>';
 const r=picked('college',localList('colleges'));$('college-facts').innerHTML=r?collegeFacts(r).map(x=>fact(...x,'IPEDS GR 2024')).join(''):'No matching institutions in the selected geography.';
}
const financeFacts=r=>r?[['Enrollment',fmt(r[2])],['Current spending per pupil',fmt(r[3],'usd')],['Instruction spending per pupil',fmt(r[4],'usd')],['Total revenue',fmt(finite(r[5])?r[5]*1000:null,'usd')],['Current spending',fmt(finite(r[6])?r[6]*1000:null,'usd')]]:[];
function finance(){
 const r=picked('finance-district',localList('finance'));$('finance-facts').innerHTML=r?financeFacts(r).map(x=>fact(...x,'Census FY 2024')).join(''):'No matching reporting districts in the selected geography.';
 $('finance-bars').innerHTML=r?['Federal revenue','State revenue','Local revenue'].map((n,i)=>bar(n,ratio(r[7+i],r[5]))).join(''):'';
}
function alignmentData(){
 const code=$('soc').value,level=$('award').value,c=$('county').value,local=S.data.countyPrograms[c]??{};
 return Object.entries(S.walk.cip).filter(([_,v])=>v[1].includes(code)).map(([cip,v])=>[cip,v[0],S.data.programs[cip]?awardTotal(S.data.programs[cip],level):null,v[1].length,local[cip]?awardTotal(local[cip],level):null]).sort((a,b)=>(b[4]??-1)-(a[4]??-1)||(b[2]??-1)-(a[2]??-1)||a[0].localeCompare(b[0]));
}
function laborFacts(){
 const code=$('soc').value,r=S.labor.get(code),p=S.projections[code],state=S.manifest.states[S.state];return [['State employment',fmt(r?.[2]),state+' · BLS OEWS May 2025'],['State median annual wage',fmt(r?.[3],'usd'),state+' · BLS OEWS May 2025'],['National annual openings',fmt(finite(p?.[4])?p[4]*1000:null),'United States · BLS EP 2025–2035'],['National employment growth',fmt(p?.[3],'pct'),'United States · BLS EP 2025–2035']];
}
function alignment(){
 const rows=alignmentData(),g=geo(),isCounty=!g.id.endsWith('000');$('labor').innerHTML=laborFacts().map(x=>card(...x)).join('');
 $('programs').innerHTML=table(['CIP 2020','Related program',...(isCounty?[g.name+' awards, 2024–25 (county)']:[]),S.manifest.states[S.state]+' awards, 2024–25 (state)','Mapped detailed SOCs'],rows.map(r=>[r[0],r[1],...(isCounty?[fmt(r[4])]:[]),fmt(r[2]),r[3]]));
 $('alignment-note').textContent=S.manifest.states[S.state]+': '+S.data.awards.toLocaleString()+' first-major awards in active-directory institutions across all levels; '+S.data.unmatchedAwards.toLocaleString()+' awards from CIP codes without a crosswalk match. A missing CIP or award-level record is not proof that a program or award is absent. County awards count first-major completions attributed to the IPEDS reporting institution’s location, not graduate residence or instructional site. State awards and OEWS employment/wages are statewide; projections are national.';
 $('alignment-export').disabled=!rows.length;
}
function comparisonRows(){
 const kind=$('compare-kind').value,target=$('compare-target').value;
 if(kind==='geo'){const a=geo(),b=S.geo.find(x=>x.id===target);return {headers:['Indicator',a?.name??'Selected',b?.name??'Comparison','Source'],rows:metrics.map(m=>[m[0],fmt(m[3](row()),m[1]),fmt(m[3](S.rows[target]),m[1]),A+' · '+m[2]])}}
 const list=kind==='district'?S.data.finance:S.data.colleges, left=picked(kind==='district'?'finance-district':'college',list),right=list.find(r=>r[0]===target),get=kind==='district'?financeFacts:collegeFacts,rs=get(right),ls=get(left);
 return {headers:['Indicator',left?.[1]??'Selected',right?.[1]??'Comparison','Source'],rows:ls.map((x,i)=>[x[0],x[1],rs[i]?.[1]??'N/A',kind==='district'?'Census FY 2024':'IPEDS GR 2024'])};
}
function compare(){
 const kind=$('compare-kind').value,q=$('compare-search').value;let list=[];
 if(kind==='geo'){const a=geo();if(a)list=S.geo.filter(x=>x.id!==a.id&&x.id.endsWith('000')===a.id.endsWith('000')&&match([x.name,x.id],q)).map(x=>[x.id,labelGeo(x)])}
 else{const a=picked(kind==='district'?'finance-district':'college',kind==='district'?S.data.finance:S.data.colleges);if(a)list=(kind==='district'?S.data.finance:S.data.colleges).filter(x=>x[0]!==a[0]&&(kind==='district'||x[5]===a[5])&&match(x,q)).map(x=>[x[0],x[1]+' ('+x[0]+')'])}
 options($('compare-target'),list);const c=comparisonRows();$('comparison').innerHTML=table(c.headers,c.rows);$('compare-export').disabled=!list.length;
}
function render(){
 if(!S.data)return;const r=row(),g=geo();$('results').hidden=!g; if(!g){$('status').textContent='No matching profile geography.';return}
 if(S.renderedGeo!==g.id){$('college-search').value='';$('finance-search').value='';S.renderedGeo=g.id;}
 $('status').textContent='Profile loaded. Resident and institution sections follow the selected geography; state and national benchmarks are labeled.';
 $('attainment-scope').textContent=geographyLabel(g)+' · ACS 2020–2024 five-year estimates';
 $('access-scope').textContent=geographyLabel(g)+' · ACS 2020–2024 five-year estimates';
 $('acgr-scope').textContent='State: '+S.manifest.states[S.state]+' · National: United States · No county-level rate in this series. The 2022–23 U.S. benchmark was not published in the retrieved EDFacts state export.';
 $('finance-scope').textContent=geographyLabel(g)+' · '+localList('finance').length+' reporting districts matched. '+(g.id.endsWith('000')?'All state reporting districts.':'District office or listed public school located in the county; district totals are not county totals.');
 $('college-scope').textContent=geographyLabel(g)+' · '+localList('colleges').length+' institutions. Institution-level outcomes, not county graduation rates.';
 $('alignment-scope').textContent=(g.id.endsWith('000')?'':'County: '+g.name+' (awards at reporting institutions) · ')+'State: '+S.manifest.states[S.state]+' (program awards, employment and wages) · National: United States (projected openings and growth).';
 refreshInstitutionOptions();
 $('title').textContent=g.name;$('subtitle').textContent='FIPS '+g.id+' · '+(g.id.endsWith('000')?'State profile':'County or equivalent');
 $('metrics').innerHTML=[metrics[1],metrics[4],metrics[7],metrics[8]].map(m=>card(m[0],fmt(m[3](r),m[1]),A)).join('');
 $('attain-bars').innerHTML=metrics.slice(1,5).map(m=>bar(m[0],m[3](r))).join('');
 $('enrollment').innerHTML=[metrics[0],...metrics.slice(5,9)].map(m=>metricFact(m,r)).join('');
 $('access-facts').innerHTML=metrics.slice(9).map(m=>metricFact(m,r)).join('');
 directory();outcomes();finance();alignment();compare();
 report();
}
function report(){
 $('report-summary').textContent=(geo()?.name??'')+' · State: '+S.manifest.states[S.state]+' · Occupation: '+(S.walk.soc[$('soc').value]??'Not selected')+' · Selected district: '+(picked('finance-district',localList('finance'))?.[1]??'N/A')+' · Selected institution: '+(picked('college',localList('colleges'))?.[1]??'N/A')+'. Interpret each measure at the stated geography and source vintage.';
}
function csvText(rows){return rows.map(r=>r.map(v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n')}
function download(filename,rows){const url=URL.createObjectURL(new Blob(['\ufeff',csvText(rows)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function profileRows(){const g=geo(),r=row();return [['geography_fips','geography','indicator','numeric_value','unit','vintage','source_field','published_90pct_MOE'],...metrics.map(m=>[g.id,g.name,m[0],m[3](r),m[1],A,m[2],m[4]?.(r)])]}
function alignRows(){const code=$('soc').value,r=S.labor.get(code),p=S.projections[code];return [['state_fips','SOC_2018','occupation','CIP_2020','program','award_level','state_first_major_awards_2024_25','county_fips','county_first_major_awards_2024_25','mapped_SOC_count','state_employment_May_2025','state_median_annual_wage_May_2025','national_annual_openings_2025_35','national_growth_percent_2025_35'],...alignmentData().map(x=>[S.state,code,S.walk.soc[code],x[0],x[1],$('award').value,x[2],$('county').value.endsWith('000')?'':$('county').value,x[4],x[3],r?.[2],r?.[3],finite(p?.[4])?p[4]*1000:null,p?.[3]])]}
function reportRows(){return [...profileRows(),[],['STATE K12 ACGR','school_year','state_rate_percent','US_rate_percent','source'],...graduationRows(S.data.acgr,S.manifest.usAcgr).map(([y,state,us])=>[S.state,y,state,us,acgrSource(y)]),[],['DISTRICT FINANCE',picked('finance-district',localList('finance'))?.[0],picked('finance-district',localList('finance'))?.[1],'Census FY 2024'],...financeFacts(picked('finance-district',localList('finance'))),[],['COLLEGE OUTCOME',picked('college',localList('colleges'))?.[0],picked('college',localList('colleges'))?.[1],'IPEDS GR 2024'],...collegeFacts(picked('college',localList('colleges'))),[],...alignRows(),[],...Object.values(comparisonRows())].flatMap(x=>Array.isArray(x[0])?x:[x])}
async function loadState(prefer){
 const request=++S.request,s=$('state').value;S.ready=false;$('results').hidden=true;$('retry').hidden=true;$('status').setAttribute('role','status');$('status').textContent='Loading '+S.manifest.states[s]+' institution and labor data…';
 try{
  if(!S.cache.has(s)){
   const name=S.workIndex['area-2-'+s];if(!name)throw Error('State labor geography unavailable');
   const [data,bundle]=await Promise.all([read('data/state-'+s+'.json.gz?v=1.1'),read('../workforce/data/'+name)]);
   S.cache.set(s,[data,bundle['area-2-'+s]]);
  }
  if(request!==S.request)return;
  const [data,labor]=S.cache.get(s);S.state=s;S.data=data;S.districtCounties=schoolCounties(data.schools,S.edge);S.labor=new Map(labor.filter(x=>x[12]==='detailed').map(x=>[x[0],x]));
  selectGeo(prefer);
  options($('soc'),Object.entries(S.walk.soc).filter(([id,n])=>match([id,n],$('soc-search').value)).sort((a,b)=>a[1].localeCompare(b[1])).map(([id,n])=>[id,n+' ('+id+')']),'29-1141');
  S.ready=true;S.page=0;render();
 }catch(e){if(request!==S.request)return;$('status').setAttribute('role','alert');$('status').textContent='Unable to load education data. '+e.message;$('retry').hidden=false}
}
async function init(){
 $('retry').hidden=true;$('status').textContent='Loading public data…';
 try{const [m,edge,w,p,idx,econ,...bundles]=await Promise.all([read('data/manifest.json?v=1.1'),read('data/edge-counties-2526.json.gz'),read('data/crosswalk.json.gz'),read('../workforce/data/projections.json'),read('../workforce/data/bundle-index.json'),read('../economic/data/manifest.json.gz'),...range(0,5).map(i=>read('../economic/data/region-'+i+'.json.gz')),...range(0,5).map(i=>read('../community/data/region-'+i+'.json.gz'))]);
 if(m.version!=='1.1'||edge.version!=='2025-26')throw Error('Unexpected snapshot version');
 S.manifest=m;S.edge=edge;S.walk=w;S.projections=p;S.workIndex=idx;S.geo=econ.catalog.filter(x=>x.id!=='00000');const e=Object.assign({},...bundles.slice(0,6)),c=Object.assign({},...bundles.slice(6));S.rows=Object.fromEntries(S.geo.map(x=>[x.id,{a:{...e[x.id]?.a,...c[x.id]?.a}}]));
 options($('state'),Object.entries(m.states).map(([id,n])=>[id,n]),'48');$('geosearch').disabled=false;await loadState('48061');
 }catch(e){$('status').setAttribute('role','alert');$('status').textContent='Unable to load snapshot. '+e.message;$('retry').hidden=false}
}
function on(id,event,fn){$(id).addEventListener(event,fn)}
function events(){
 on('retry','click',()=>S.manifest?loadState():init());on('state','change',()=>{$('geosearch').value='';$('directory-search').value='';$('college-search').value='';$('finance-search').value='';$('compare-search').value='';loadState($('state').value+'000')});
 on('geosearch','input',()=>{if(S.ready){S.page=0;selectGeo();render()}});on('county','change',()=>{S.page=0;render()});
 on('reset','click',()=>{if(!S.manifest)return;for(const id of ['geosearch','directory-search','college-search','finance-search','soc-search','compare-search'])$(id).value='';$('state').value='48';$('kind').value='schools';$('award').value='all';$('compare-kind').value='geo';loadState('48061')});
 on('kind','change',()=>{S.page=0;directory()});on('directory-search','input',()=>{S.page=0;directory()});on('prev','click',()=>{S.page--;directory()});on('next','click',()=>{S.page++;directory()});
 on('college-search','input',()=>{selectRows('college','college-search',localList('colleges'));outcomes();compare();report()});on('college','change',()=>{outcomes();compare();report()});
 on('finance-search','input',()=>{selectRows('finance-district','finance-search',localList('finance'));finance();compare();report()});on('finance-district','change',()=>{finance();compare();report()});
 on('soc-search','input',()=>{options($('soc'),Object.entries(S.walk.soc).filter(([id,n])=>match([id,n],$('soc-search').value)).map(([id,n])=>[id,n+' ('+id+')']));alignment();report()});
 for(const id of ['soc','award'])on(id,'change',()=>{alignment();report()});
 for(const id of ['compare-kind','compare-target'])on(id,'change',compare);on('compare-search','input',compare);
 on('profile-export','click',()=>download('education-profile.csv',profileRows()));on('directory-export','click',()=>download('education-directory.csv',[dirHeaders[$('kind').value],...dirRows().map(r=>['schools','districts'].includes($('kind').value)?directoryDisplay($('kind').value,r):r)]));
 on('alignment-export','click',()=>download('education-workforce-alignment.csv',alignRows()));on('compare-export','click',()=>{const c=comparisonRows();download('education-comparison.csv',[c.headers,...c.rows])});
 on('report-export','click',()=>download('education-report.csv',reportRows()));on('print','click',()=>window.print());
}
if(typeof module!=='undefined')module.exports={ratio,sum,share,awardTotal,metrics,csvText,fmt,match,schoolCounties,directoryMatch,scopedInstitutions,graduationRows};
if(typeof document!=='undefined'){events();init()}
})();
