'use strict';
const Funding = (() => {
const applicants={'00':'State governments','01':'County governments','02':'City or township governments','04':'Special district governments','05':'Independent school districts','06':'Public / state-controlled higher education','07':'Federally recognized tribal governments','08':'Public / Indian housing authorities','11':'Other Native American tribal organizations','12':'501(c)(3) nonprofits (not higher education)','13':'Other nonprofits (not higher education)','20':'Private higher education','21':'Individuals','22':'For-profit organizations (not small businesses)','23':'Small businesses','25':'Other applicants (see notice)','99':'Unrestricted (subject to notice)'};
const categories={ACA:'Affordable Care Act',AG:'Agriculture',AR:'Arts',BC:'Business and commerce',CD:'Community development',CP:'Consumer protection',DPR:'Disaster prevention and relief',ED:'Education',ELT:'Employment, labor and training',EN:'Energy',ENV:'Environment',FN:'Food and nutrition',HL:'Health',HO:'Housing',HU:'Humanities',ISS:'Income security and social services',IS:'Information and statistics',LJL:'Law, justice and legal services',NR:'Natural resources',RA:'Recovery Act',RD:'Regional development',RT:'Recreation and tourism',ST:'Science, technology and research',T:'Transportation',O:'Other (see notice)'};
const instruments={G:'Grant',CA:'Cooperative agreement',O:'Other',PC:'Procurement contract'};
const states=Object.fromEntries('01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56'.split(' ').map((x,i)=>[x,'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ')[i]]));
const factors=['Organizational eligibility','Strategic priority alignment','Geographic eligibility','Community needs alignment','Funding amount suitability','Application readiness'];
const defaults=[30,25,20,15,5,5], pageSize=15;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const fmt=v=>finite(v)?new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(v):'N/A';
const usd=v=>finite(v)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v):'N/A';
const compact=v=>finite(v)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(v):'N/A';
const pct=v=>finite(v)?v.toFixed(1)+'%':'N/A';
const ratio=(a,b)=>finite(a)&&finite(b)&&b>0?100*a/b:null;
const arr=(r,k)=>Array.isArray(r?.[k])?r[k]:[];
const named=(codes,labels)=>codes.map(c=>labels[c]||c).join('; ')||'Not supplied';
const today=()=>new Date().toISOString().slice(0,10);
const deadline=r=>r.status==='forecasted'?(r.estimatedClose||null):r.close||null;
const dueLabel=r=>deadline(r)?(r.status==='forecasted'?'Estimated ':'')+deadline(r)+(deadline(r)<today()?' (past)':''):'Not stated';
const oppURL=r=>'https://www.grants.gov/search-results-detail/'+encodeURIComponent(r.id);
const grantLink=r=>'<a href="'+oppURL(r)+'" target="_blank" rel="noopener">'+esc(r.number)+'</a>';
const sum=values=>values.every(finite)?values.reduce((a,b)=>a+b,0):null;
const dateTime=v=>v?v.replace('T',' ').replace(/\.\d+\+00:00$/,' UTC').replace(/\+00:00$/,' UTC'):'Unavailable';
const scoreInput=v=>v===''||v===null||v===undefined?null:Number(v);
function queryRows(rows,f,day=today()){
 let q=(f.search||'').toLowerCase().trim(),agency=(f.agency||'').trim().toLowerCase();
 return rows.filter(r=>{
  const matches=r.title+' '+r.number+' '+arr(r,'alns').join(' ')+' '+(r.description||'')+' '+(r.eligibility||'')+' '+r.agency;
  return (!q||q.split(/\s+/).every(t=>matches.toLowerCase().includes(t)))&&
  (!agency||((r.agency||'')+' '+(r.agencyCode||'')).toLowerCase().includes(agency))&&
  (!f.status||(f.status==='upcoming'?r.status==='posted'&&(!r.close||r.close>=day):r.status===f.status))&&
  (!f.applicant||arr(r,'applicants').includes(f.applicant)||arr(r,'applicants').includes('99'))&&
  (!f.category||arr(r,'categories').includes(f.category))&&(!f.instrument||arr(r,'instruments').includes(f.instrument))&&
  (!f.min||(finite(r.ceiling)&&r.ceiling>0&&r.ceiling>=Number(f.min)))&&(!f.deadline||(deadline(r)&&deadline(r)<=f.deadline&&deadline(r)>=day));
 }).sort((a,b)=>{
   if(f.sort==='new')return (b.posted||'').localeCompare(a.posted||'')||a.title.localeCompare(b.title);
   if(f.sort==='amount')return (b.ceiling>0?b.ceiling:-1)-(a.ceiling>0?a.ceiling:-1)||a.title.localeCompare(b.title);
   if(f.sort==='title')return a.title.localeCompare(b.title);
   const rank=r=>deadline(r)&&deadline(r)>=day?0:deadline(r)?2:1;
   return rank(a)-rank(b)||(deadline(a)||'9999').localeCompare(deadline(b)||'9999')||a.title.localeCompare(b.title);
 });
}
function assess(r,answers,w,day=today()){
 if(!r)return {values:Array(6).fill(null),score:null,coverage:0,gate:'Select an opportunity',blocked:false};
 const a=arr(r,'applicants'),c=arr(r,'categories'),org=answers.org,priority=answers.priority;
 const orgMatch=org&&a.length?(a.includes(org)||a.includes('99')?1:a.includes('25')?null:0):null;
 const geo=scoreInput(answers.geo),need=scoreInput(answers.need),ready=scoreInput(answers.ready),other=scoreInput(answers.other),requested=Number(answers.request);
 let amount=null;
 if(requested>0&&finite(requested)){
   if((r.ceiling>0&&requested>r.ceiling)||(r.floor>0&&requested<r.floor))amount=0;
   else if(r.ceiling>0&&r.floor>0)amount=1;
 }
 const values=[orgMatch,priority&&c.length?(c.includes(priority)?1:0):null,geo,need,amount,ready];
 const total=w.reduce((x,y)=>x+y,0),known=w.reduce((x,y,i)=>x+(values[i]!==null?y:0),0);
 const blocked=orgMatch===0||geo===0||other===0||(r.status==='posted'&&r.close&&r.close<day);
 const gate=orgMatch===0?'Selected applicant category not listed; verify notice':geo===0?'Geographic requirement not met':other===0?'Mandatory requirement not met':r.status==='posted'&&r.close&&r.close<day?'Posted deadline has passed':r.status==='forecasted'?'Forecast only; not an open award application':orgMatch===1&&geo===1&&other===1?'User reviewed mandatory checks; official decision remains with agency':'Mandatory checks incomplete';
 return {values,score:!blocked&&total===100&&known>0?Math.round(100*w.reduce((a,x,i)=>a+(values[i]!==null?x*values[i]:0),0)/known):null,coverage:known,gate,blocked};
}
function calendar(rows,window,day=today()){
 const end=window==='all'?'9999-12-31':new Date(Date.parse(day+'T00:00:00Z')+Number(window)*86400000).toISOString().slice(0,10);
 const future=rows.filter(r=>deadline(r)&&deadline(r)>=day&&deadline(r)<=end).sort((a,b)=>deadline(a).localeCompare(deadline(b))||a.title.localeCompare(b.title));
 const unscheduled=rows.filter(r=>!deadline(r));
 return {future,unscheduled,rows:[...future,...unscheduled],past:rows.filter(r=>deadline(r)&&deadline(r)<day).length};
}
function location(id){let result={country:'USA'};if(id!=='00000'){result.state=states[id.slice(0,2)];if(!result.state)throw Error('Invalid state FIPS');if(!id.endsWith('000'))result.county=id.slice(2);}return result}
function liveFilters(id,scope,year,agency,aln,recipient){
 let f={time_period:[{start_date:(year-1)+'-10-01',end_date:year+'-09-30'}],award_type_codes:['02','03','04','05','F001','F002']};
 f[scope==='recipient_location'?'recipient_locations':'place_of_performance_locations']=[location(id)];
 if(agency)f.agencies=[{type:'awarding',tier:'toptier',name:agency}];if(aln)f.program_numbers=[aln];if(recipient)f.recipient_type_names=[recipient];return f;
}
function csv(rows){return '\uFEFF'+rows.map(row=>row.map(v=>{
 let s=String(v??'');if(typeof v==='string'&&/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';
 }).join(',')).join('\r\n')}
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'">No matching records.</td></tr>')+'</tbody></table>';
const plainTable=(headers,rows)=>table(headers,rows.map(r=>r.map(esc)));
const wrapTable=html=>'<div class="ec-table-wrap" tabindex="0">'+html+'</div>';
const metric=(name,value,note='')=>'<div class="ec-metric"><span>'+esc(name)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>';
const S={data:null,hist:null,programs:null,cat:[],geo:'48061',page:0,programPage:0,calPage:0,selected:null,filtered:[],live:null,weights:defaults.slice(),context:null,cache:new Map(),geoToken:0,liveToken:0};
const $=id=>document.getElementById('fi-'+id), val=id=>$(id).value, set=(id,v)=>$(id).value=v, txt=(id,v)=>$(id).textContent=v, markup=(id,v)=>$(id).innerHTML=v, current=()=>S.cat.find(r=>r.id===S.geo), scopeName=()=>val('scope')==='recipient_location'?'Recipient location':'Place of performance';
function download(name,rows){const u=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='advanced-bytes-'+name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function opts(el,options,value){el.replaceChildren(...options.map(([v,l])=>new Option(l,v)));if(options.some(x=>x[0]===value))el.value=value}
function labelOptions(obj){return Object.entries(obj).sort((a,b)=>a[1].localeCompare(b[1]))}
async function read(path){let r=await fetch(path);if(!r.ok)throw Error(path+' ('+r.status+')');let u=new Uint8Array(await r.arrayBuffer());return JSON.parse(u[0]===31&&u[1]===139?await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(u))}
function reviewButton(r){return '<button type="button" class="fi-review-link" data-review="'+esc(r.id)+'">Review</button>'}
function opportunityRows(){
 return S.filtered.map(r=>[r.id,r.number,r.title,r.agency,r.agencyCode,r.status,r.posted,deadline(r),r.status==='forecasted'?'estimated':'announced',r.floor,r.ceiling,r.total,named(arr(r,'applicants'),applicants),named(arr(r,'categories'),categories),named(arr(r,'instruments'),instruments),arr(r,'alns').join('; '),r.match,r.eligibility,r.detail?'yes':'no',oppURL(r),S.data.extractDate,S.data.retrieved]);
}
const oppHead=['Opportunity ID','Number','Title','Agency','Agency code','Status','Posting date','Deadline','Deadline type','Source award floor ($)','Source award ceiling ($)','Estimated program funding ($)','Applicant categories','Activity categories','Instruments','ALNs','Matching requirement','Eligibility text','XML detail matched','Official URL','Extract release','Retrieved UTC'];
function filters(){return Object.fromEntries(['search','status-filter','agency','applicant','category','instrument','min','deadline','sort'].map(k=>[k==='status-filter'?'status':k,val(k)]))}
function updateOpp(reset=true){
 S.filtered=queryRows(S.data.records.filter(r=>!(r.instruments?.length&&r.instruments.every(x=>x==='PC'))),filters()); if(reset){S.page=0;S.calPage=0}
 const posted=S.filtered.filter(r=>r.status==='posted').length,forecast=S.filtered.length-posted,up=S.filtered.filter(r=>r.status==='posted'&&r.close&&r.close>=today()).length;
 markup('opp-metrics',metric('Matching opportunities',fmt(S.filtered.length),'Current filters')+metric('Posted',fmt(posted),'Verify closing dates')+metric('Forecasted',fmt(forecast),'Not yet posted')+metric('Posted future deadlines',fmt(up),'Dated today or later'));
 txt('opp-note',fmt(S.filtered.length)+' of '+fmt(S.data.records.filter(r=>!(r.instruments?.length&&r.instruments.every(x=>x==='PC'))).length)+' in-scope opportunities match. Numeric filters exclude ceilings not stated or $0.');renderOppPage();renderCalendar();renderReport();
}
function paginate(items,page,prev,next,status){const last=Math.max(0,Math.ceil(items.length/pageSize)-1);page=Math.min(Math.max(0,page),last);$(prev).disabled=page===0;$(next).disabled=page>=last;txt(status,items.length?'Page '+(page+1)+' of '+(last+1):'No records');return [items.slice(page*pageSize,(page+1)*pageSize),page]}
function renderOppPage(){
 let [rows,page]=paginate(S.filtered,S.page,'prev','next','page');S.page=page;
 const headers=['Opportunity','Agency','Status','Deadline','Stated ceiling','Review'];
 $('opp-table').innerHTML=table(headers,rows.map(r=>['<div class="fi-title-cell">'+esc(r.title)+'<span class="fi-sub">'+grantLink(r)+' · '+esc(arr(r,'alns').join(', ')||'ALN not stated')+'</span></div>',esc(r.agency),'<span class="fi-pill '+(r.status==='forecasted'?'fi-forecast':'')+'">'+esc(r.status)+'</span>',esc(dueLabel(r)),esc(r.ceiling>0?usd(r.ceiling):'Not stated / $0'),reviewButton(r)])).replace(/^<table>|<\/table>$/g,'');
}
function resetReviews(){for(const id of ['geo-check','need','ready','other'])set(id,'')}
function selectOpportunity(id){
 const r=S.data.records.find(x=>x.id===id);if(!r)return;if(S.selected?.id!==id)resetReviews();S.selected=r;
 markup('detail','<h3>'+esc(r.title)+'</h3><p>'+grantLink(r)+' · '+esc(r.agency)+' · '+esc(r.status)+'</p><div class="ec-metrics">'+metric('Stated award floor',r.floor===null||r.floor===undefined?'Not stated':usd(r.floor))+metric('Stated award ceiling',r.ceiling===null||r.ceiling===undefined?'Not stated':usd(r.ceiling))+metric('Estimated program total',usd(r.total))+metric('Deadline',dueLabel(r))+'</div><p><strong>Applicant categories:</strong> '+esc(named(arr(r,'applicants'),applicants))+'</p><p><strong>Eligibility:</strong> '+esc(r.eligibility||'Not supplied in joined extract. Read the official announcement.')+'</p><p><strong>Category:</strong> '+esc(named(arr(r,'categories'),categories))+' · <strong>Instrument:</strong> '+esc(named(arr(r,'instruments'),instruments))+' · <strong>Matching:</strong> '+esc(r.match||'Not stated')+'</p><p><strong>Source update:</strong> '+esc(r.updated||'Not stated')+' · <strong>Forecast posting date:</strong> '+esc(r.estimatedPost||'Not stated')+'</p>'+ (r.closeExplanation?'<p>'+esc(r.closeExplanation)+'</p>':'')+'<details><summary>Opportunity description</summary><p>'+esc(r.description||'Not supplied')+'</p></details><div class="fi-actions"><a href="'+oppURL(r)+'" target="_blank" rel="noopener">Open official announcement</a><a href="#fi-alignment">Screen funding alignment</a></div>');
 renderScore();renderReport();
}
function historyValue(id,y,scope=val('scope')){return S.hist.records[scope]?.[id]?.[y]??null}
function relatedGeos(){const ids=[S.geo];if(S.geo!=='00000'&&!S.geo.endsWith('000'))ids.push(S.geo.slice(0,2)+'000');if(S.geo!=='00000')ids.push('00000');return ids.map(id=>S.cat.find(r=>r.id===id)).filter(Boolean)}
function geoRows(){return relatedGeos().map(r=>[r.id,r.name,val('scope'),Number(val('year')),historyValue(r.id,val('year')),S.hist.retrieved])}
function trendRows(){return S.hist.years.slice().reverse().map(y=>[S.geo,current()?.name,val('scope'),y,historyValue(S.geo,y),S.hist.retrieved])}
const historyHeader=['FIPS','Geography','Location basis','Fiscal year','Net prime grant/cooperative agreement obligations ($)','Retrieved UTC'];
function invalidateLive(){S.liveToken++;S.live=null;$('live').disabled=false;$('export-live').disabled=true;txt('live-status','Selection changed. Load detailed funding to retrieve current results.');markup('live-result','')}
function geographyOptions(){
 const state=val('state'),q=val('geo-search').toLowerCase().trim();
 const rows=S.cat.filter(r=>(state==='00'?r.id==='00000':r.id.slice(0,2)===state)&&(!q||(r.name.toLowerCase().includes(q)||r.id.includes(q))));
 opts($('county'),rows.map(r=>[r.id,r.name+' ('+r.id+')']),S.geo);
 if(rows.length){setGeography(val('county'))}else{S.geo=null;S.context=null;S.geoToken++;invalidateLive();renderGeo();renderScore();renderReport()}
}
async function setGeography(id){if(!id)return;const changed=S.geo!==id;S.geo=id;set('county',id);if(changed){resetReviews();invalidateLive()}S.context=null;renderGeo();renderScore();renderReport();const token=++S.geoToken,key=id[0];
 try{if(!S.cache.has(key))S.cache.set(key,read('../economic/data/region-'+key+'.json.gz').catch(e=>{S.cache.delete(key);throw e}));const data=await S.cache.get(key);if(token!==S.geoToken)return;S.context=data[id]||null;renderGeo();renderReport()}catch(e){if(token===S.geoToken){S.context=null;markup('context','<p class="fi-empty">Community context unavailable. Try selecting the geography again.</p>');renderReport()}}
}
function contextRows(){let a=S.context?.a||{},get=k=>a[k]?.[0]??null;return [['Population',get('B01003_001'),'persons'],['Median household income',get('B19013_001'),'USD'],['Poverty rate',ratio(get('B17001_002'),get('B17001_001')),'%'],['Unemployment rate',ratio(get('B23025_005'),get('B23025_003')),'%'],['Bachelor’s degree or higher',ratio(sum(['022','023','024','025'].map(k=>get('B15003_'+k))),get('B15003_001')),'%']]}
function contextValue(r){return r[2]==='USD'?usd(r[1]):r[2]==='%'?pct(r[1]):fmt(r[1])}
function renderGeo(){
 const g=current();if(!g){txt('geo-note','No geography matches the search.');for(const x of ['geo-metrics','geo-table','context','trend','trend-table'])markup(x,'');txt('trend-scope','Select a geography.');return}
 let year=Number(val('year')),v=historyValue(g.id,year),prior=historyValue(g.id,year-1),pop=S.context?.a?.B01003_001?.[0];
 txt('geo-note',g.name+' ('+g.id+') · FY '+year+' · '+scopeName()+'. State and U.S. values are separate source totals; no allocation across counties.');
 markup('geo-metrics',metric('Net obligations',compact(v),'FY '+year+' · dollars')+metric('Prior fiscal year',compact(prior),'FY '+(year-1))+metric('Year-over-year change',finite(v)&&finite(prior)&&prior>0?pct(100*(v-prior)/prior):'N/A','Only positive prior-year base')+metric('Population',fmt(pop),'ACS 2020–2024'));
 markup('geo-table',plainTable(['Geography','FIPS','FY '+year+' obligations'],geoRows().map(r=>[r[1],r[0],usd(r[4])])));
 markup('context',contextRows().map(r=>metric(r[0],contextValue(r),'ACS 2020–2024')).join(''));
 const rows=trendRows(),max=Math.max(1,...rows.map(r=>finite(r[4])?Math.abs(r[4]):0));
 txt('trend-scope',g.name+' · '+scopeName()+' · '+S.hist.years[0]+'–'+S.hist.years.at(-1)+' completed fiscal years. Source snapshot '+dateTime(S.hist.retrieved)+'.');
 markup('trend',rows.map(r=>'<div class="fi-bar-line"><span>FY '+r[3]+'</span><div class="ec-track" aria-hidden="true">'+(finite(r[4])?'<div class="ec-fill '+(r[4]<0?'negative':'')+'" style="width:'+Math.abs(r[4])/max*100+'%"></div>':'')+'</div><strong>'+esc(compact(r[4]))+'</strong></div>').join(''));
 markup('trend-table',plainTable(['Fiscal year','Net transaction obligations ($)'],rows.map(r=>[r[3],usd(r[4])])));
}
function answers(){return {org:val('org'),priority:val('priority'),request:val('request'),geo:val('geo-check'),need:val('need'),ready:val('ready'),other:val('other')}}
function assessment(){return assess(S.selected,answers(),S.weights)}
function scoreRows(){const a=assessment();return factors.map((f,i)=>[f,S.weights[i],a.values[i]===null?'Unknown':a.values[i]*100])}
function renderScore(){
 const r=S.selected,a=assessment(),total=S.weights.reduce((x,y)=>x+y,0);
 markup('score-opportunity',r?'<strong>'+esc(r.title)+'</strong><p>'+grantLink(r)+' · '+esc(r.status)+' · '+esc(current()?.name||'No geography selected')+'</p>':'<p>Choose Review on a funding opportunity above.</p>');
 $('score-result').classList.toggle('fi-block',!!a.blocked);
 markup('score-result','<strong>'+esc(a.score===null?'Score not available':a.score+' / 100')+'</strong> <span>· Evidence weight '+a.coverage+' / 100</span><p>'+esc(total!==100?'Weights must total 100 before scoring. Current total: '+total:a.gate)+'</p><p class="ec-note">Known factors are weighted and normalized; unknown factors are excluded. Partial scores are not comparable to fully reviewed scores.</p>');
 markup('score-table',plainTable(['Factor','Weight (%)','Evidence score (%)'],scoreRows()));
}
function renderWeights(){markup('weights',factors.map((f,i)=>'<label>'+esc(f)+'<input id="fi-weight-'+i+'" type="number" min="0" max="100" step="1" value="'+S.weights[i]+'"></label>').join(''));factors.forEach((_,i)=>$('weight-'+i).addEventListener('input',()=>{S.weights[i]=Math.max(0,Math.min(100,Number(val('weight-'+i))||0));renderScore();renderReport()}))}
function programRows(){
 const type=val('program-type'),q=val('program-search').toLowerCase().trim(),index=new Map();
 if(type==='aln')for(const [key,name] of Object.entries(S.programs.programs))index.set(key,{key,name,agencies:new Set(),posted:0,forecasted:0});
 for(const r of S.data.records.filter(r=>!(r.instruments?.length&&r.instruments.every(x=>x==='PC')))){for(const key of type==='aln'?arr(r,'alns'):[r.agencyCode||r.agency]){
   if(!key)continue;if(!index.has(key))index.set(key,{key,name:null,agencies:new Set(),posted:0,forecasted:0});const x=index.get(key);x.agencies.add(r.agency);x[r.status]++;
 }}
 return [...index.values()].map(x=>({...x,agency:[...x.agencies].sort().join('; ')})).filter(x=>(x.key+' '+x.agency+' '+(x.name||'')).toLowerCase().includes(q)).sort((a,b)=>b.posted+b.forecasted-a.posted-a.forecasted||a.key.localeCompare(b.key));
}
function renderPrograms(){const all=programRows();let [rows,p]=paginate(all,S.programPage,'program-prev','program-next','program-page');S.programPage=p;txt('program-note',fmt(all.length)+' matching '+(val('program-type')==='aln'?'ALNs · USAspending reference retrieved '+dateTime(S.programs.retrieved):'agencies from source-listed opportunities')+'. Opportunity counts are nonexclusive across ALNs; absence of a current listing does not establish program status.');
 $('program-table').innerHTML=table([val('program-type')==='aln'?'ALN':'Agency code','Program name / listed agency','Posted','Forecasted','Explore'],rows.map(r=>[esc(r.key),esc(r.name||r.agency||'Name unavailable')+(r.name&&r.agency?'<span class="fi-sub">'+esc(r.agency)+'</span>':''),fmt(r.posted),fmt(r.forecasted),'<button data-program="'+esc(r.key)+'">Find opportunities</button>'])).replace(/^<table>|<\/table>$/g,'');
}
function renderCalendar(){const c=calendar(S.filtered,val('window'));let [rows,p]=paginate(c.rows,S.calPage,'cal-prev','cal-next','cal-page');S.calPage=p;txt('calendar-note',fmt(c.future.length)+' dated upcoming · '+fmt(c.unscheduled.length)+' with no published deadline · '+fmt(c.past)+' past dates excluded. Unscheduled entries follow upcoming dates.');
 $('calendar-table').innerHTML=table(['Deadline','Type','Estimated posting','Opportunity','Agency','Review'],rows.map(r=>[esc(deadline(r)||'Not stated'),r.status==='forecasted'?'Forecast / estimated':'Posted',esc(r.estimatedPost||'Not stated'),esc(r.title)+'<span class="fi-sub">'+grantLink(r)+'</span>',esc(r.agency),reviewButton(r)])).replace(/^<table>|<\/table>$/g,'');
}
async function api(endpoint,body){const res=await fetch('https://api.usaspending.gov/api/v2/search/'+endpoint+'/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'omit',signal:AbortSignal.timeout(60000)});if(!res.ok)throw Error('USAspending returned '+res.status);const d=await res.json();if(!Array.isArray(d.results))throw Error('Invalid USAspending response');return d.results}
async function loadLive(){
 if(!current()){txt('live-status','Select a geography first.');return}
 const aln=val('history-aln').trim().toUpperCase();if(aln&&!/^\d{2}\.[0-9A-Z]{3}$/.test(aln)){txt('live-status','Enter a valid ALN, such as 84.010.');return}
 const token=++S.liveToken;S.live=null;$('live').disabled=true;$('export-live').disabled=true;markup('live-result','');txt('live-status','Loading USAspending details for '+current().name+'…');
 const filter=liveFilters(S.geo,val('scope'),Number(val('year')),val('history-agency').trim(),aln,val('recipient-type'));
 const where=current().name+' · '+scopeName()+' · FY '+val('year')+' · '+(val('history-agency')||'All agencies')+' · '+(aln||'All ALNs')+' · '+($('recipient-type').selectedOptions[0]?.textContent||'All recipient types');
 const post={filters:filter,limit:20,page:1,spending_level:'transactions'};
 const calls=[['Awarding agencies','spending_by_category/awarding_agency',post],['Assistance listing programs','spending_by_category/cfda',post],['Recipients','spending_by_category/recipient',post],['Award records','spending_by_award',{filters:filter,fields:['Award ID','Recipient Name','Award Amount','Awarding Agency','CFDA Number','generated_internal_id'],limit:20,page:1,sort:'Award Amount',order:'desc'}],['Filtered obligations','spending_over_time',{group:'fiscal_year',filters:filter,spending_level:'transactions'}]];
 const responses=await Promise.allSettled(calls.map(c=>api(c[1],c[2])));if(token!==S.liveToken)return;
 const data=responses.map((r,i)=>({title:calls[i][0],rows:r.status==='fulfilled'?r.value:null,error:r.status==='rejected'?String(r.reason):null}));
 S.live={where,filter,data,retrieved:new Date().toISOString()};$('live').disabled=false;$('export-live').disabled=!data.some(x=>x.rows!==null);
 txt('live-status',where+' · Retrieved '+dateTime(S.live.retrieved)+' · '+data.filter(x=>x.rows!==null).length+' of '+data.length+' requests succeeded. Results limited to top 20 per table.');
 markup('live-result',data.map(x=>'<div class="fi-live-block"><h3>'+esc(x.title)+'</h3>'+(x.rows===null?'<p class="ec-note">Request unavailable. Retry or use <a href="https://www.usaspending.gov/search">USAspending advanced search</a>.</p>':x.title==='Award records'?'<p class="ec-note">Whole award amounts, not annual obligations.</p><div class="ec-table-wrap" tabindex="0">'+table(['Award ID','Recipient','Agency','ALN','Whole award amount'],x.rows.map(r=>['<a target="_blank" rel="noopener" href="https://www.usaspending.gov/award/'+encodeURIComponent(r.generated_internal_id||'')+'">'+esc(r['Award ID'])+'</a>',esc(r['Recipient Name']),esc(r['Awarding Agency']),esc(r['CFDA Number']||'Not stated'),usd(r['Award Amount'])]))+'</div>':x.title==='Filtered obligations'?wrapTable(plainTable(['Fiscal year','Net obligations'],x.rows.map(r=>[r.time_period?.fiscal_year,usd(r.aggregated_amount)]))):'<div class="ec-table-wrap" tabindex="0">'+plainTable(['Name','Code','Net obligations'],x.rows.map(r=>[r.name,r.code||'Not stated',usd(r.amount)]))+'</div>')+'</div>').join(''));renderReport();
}
function liveRows(){if(!S.live)return [];const r=[['LIVE USAspending',S.live.where,S.live.retrieved,JSON.stringify(S.live.filter)]];for(const x of S.live.data){r.push([x.title,x.rows===null?'Unavailable':'Top 20 / source results']);if(x.rows)r.push(...x.rows.map(y=>[x.title,JSON.stringify(y)]))}return r}
function reportRows(){
 const g=current(),a=assessment();
 return [['Advanced Bytes Funding Intelligence','Strategic funding report'],['Generated UTC',new Date().toISOString()],['Geography',g?.name,S.geo],['Location basis',scopeName()],['Snapshot FY',val('year')],['Grants.gov extract',S.data.extractDate,S.data.extractUrl,S.data.retrieved],['USAspending historical retrieval',S.hist.retrieved],['ACS vintage','2020–2024'],[],['COMMUNITY CONTEXT','Estimate','Unit'],...contextRows(),[],['GEOGRAPHIC FUNDING'],historyHeader,...(g?geoRows():[]),[],['HISTORICAL TREND'],historyHeader,...(g?trendRows():[]),[],['ALIGNMENT'],['Reviewed opportunity',S.selected?.id,S.selected?.title,S.selected?oppURL(S.selected):''],['Eligibility screen',a.gate],['Score',a.score,'Known weight',a.coverage],['Review inputs',JSON.stringify(answers())],['Factor','Weight (%)','Evidence score (%)'],...scoreRows(),[],['MATCHING OPPORTUNITIES',S.filtered.length],['Opportunity filters',JSON.stringify(filters())],oppHead,...opportunityRows(),[],...liveRows(),[],['Methodology','Net prime transactions; source location basis; no inferred geographic eligibility; score is not award probability; verify notice.']];
}
function renderReport(){if(!S.data||!S.hist)return;const g=current(),a=assessment(),r=S.selected,year=val('year');
 markup('report-summary','<h3>'+esc(g?.name||'No geography selected')+' · '+esc(scopeName())+'</h3><p>FY '+esc(year)+' · Grants.gov extract '+esc(S.data.extractDate)+' · USAspending snapshot '+esc(dateTime(S.hist.retrieved))+'</p><div class="ec-metrics">'+metric('Net obligations',g?compact(historyValue(S.geo,year)):'N/A','Selected fiscal year')+metric('Filtered opportunities',fmt(S.filtered.length),'National catalog')+metric('Alignment',a.score===null?'Not scored':a.score+' / 100','Evidence weight '+a.coverage+' / 100')+metric('Live detail',S.live?'Loaded':'Not loaded','Optional query')+'</div><h3>Community context · ACS 2020–2024</h3>'+plainTable(['Measure','Estimate'],contextRows().map(r=>[r[0],contextValue(r)]))+'<h3>Historical trend</h3>'+plainTable(['Fiscal year','Net obligations'],g?trendRows().map(r=>[r[3],usd(r[4])]):[])+'<h3>Reviewed opportunity</h3><p>'+esc(r?r.title:'None selected')+' · '+esc(a.gate)+'</p><h3>Opportunity shortlist preview</h3><p class="ec-note">First 10 matching listings; full filtered set is in the CSV export.</p>'+table(['Opportunity','Deadline','Agency'],S.filtered.slice(0,10).map(r=>[esc(r.title)+' '+grantLink(r),esc(dueLabel(r)),esc(r.agency)]))+(S.live?'<h3>Live detail · '+esc(S.live.where)+'</h3><p>'+esc(dateTime(S.live.retrieved))+' · See detailed report CSV for source records.</p>':''));
 for(const t of $('report-summary').querySelectorAll(':scope > table')){const w=document.createElement('div');w.className='ec-table-wrap';w.tabIndex=0;t.before(w);w.append(t)}
}
function setup(){
 const agency=[...new Set(S.data.records.map(r=>r.agency).filter(Boolean))].sort();$('agency-list').replaceChildren(...agency.map(x=>new Option(x,x)));
 opts($('applicant'),[['','All applicant types'],...labelOptions(applicants)]);opts($('org'),[['','Not selected'],...labelOptions(applicants).filter(r=>!['99','25'].includes(r[0]))]);opts($('category'),[['','All activities'],...labelOptions(categories)]);opts($('priority'),[['','Not selected'],...labelOptions(categories)]);
 opts($('state'),[['00','United States (domestic)'],...S.cat.filter(r=>r.id!=='00000'&&r.id.endsWith('000')).map(r=>[r.id.slice(0,2),r.name])],'48');
 opts($('year'),S.hist.years.slice().reverse().map(y=>[String(y),'FY '+y]),String(S.hist.years.at(-1)));
 txt('grants-vintage','Grants.gov extract '+S.data.extractDate+' · '+fmt(S.data.count)+' source-listed posted / forecasted opportunities · '+fmt(S.data.detailCount)+' joined details · Retrieved '+dateTime(S.data.retrieved));
 txt('history-vintage','USAspending snapshot '+dateTime(S.hist.retrieved)+' · FY '+S.hist.years[0]+'–'+S.hist.years.at(-1)+' · Net grant and cooperative agreement obligations');
 for(const id of ['search','status-filter','agency','applicant','category','instrument','min','deadline','sort'])$(id).addEventListener('input',()=>updateOpp());
 $('reset-opps').onclick=()=>{for(const id of ['search','status-filter','agency','applicant','category','instrument','min','deadline'])set(id,'');set('sort','deadline');updateOpp()};
 $('prev').onclick=()=>{S.page--;renderOppPage()};$('next').onclick=()=>{S.page++;renderOppPage()};
 $('program-prev').onclick=()=>{S.programPage--;renderPrograms()};$('program-next').onclick=()=>{S.programPage++;renderPrograms()};
 $('cal-prev').onclick=()=>{S.calPage--;renderCalendar()};$('cal-next').onclick=()=>{S.calPage++;renderCalendar()};
 for(const id of ['program-search','program-type'])$(id).addEventListener('input',()=>{S.programPage=0;renderPrograms()});
 $('window').onchange=()=>{S.calPage=0;renderCalendar()};
 $('state').onchange=()=>{set('geo-search','');S.geo=null;geographyOptions()};
 $('geo-search').oninput=geographyOptions;$('county').onchange=()=>setGeography(val('county'));
 for(const id of ['scope','year'])$(id).onchange=()=>{invalidateLive();renderGeo();renderReport()};
 for(const id of ['history-agency','history-aln','recipient-type'])$(id).addEventListener('input',()=>{invalidateLive();renderReport()});
 for(const id of ['org','priority','request','geo-check','need','ready','other'])$(id).addEventListener('input',()=>{renderScore();renderReport()});
 $('reset-weights').onclick=()=>{S.weights=defaults.slice();renderWeights();renderScore();renderReport()};
 document.querySelector('.funding-tool').addEventListener('click',e=>{const x=e.target.closest('[data-review],[data-program]');if(!x)return;if(x.dataset.review){selectOpportunity(x.dataset.review);$('detail').scrollIntoView({block:'center'});}else if(x.dataset.program){$('reset-opps').click();if(val('program-type')==='aln')set('search',x.dataset.program);else set('agency',x.dataset.program);updateOpp();$('opportunities').scrollIntoView()}});
 $('export-opps').onclick=()=>download('opportunities',[oppHead,...opportunityRows()]);
 $('export-geo').onclick=()=>download('geographic-funding',[historyHeader,...(current()?geoRows():[])]);
 $('export-trend').onclick=()=>download('historical-trend',[historyHeader,...(current()?trendRows():[])]);
 $('export-score').onclick=()=>{const a=assessment();download('alignment',[['Opportunity',S.selected?.id,S.selected?.title],['Geography',current()?.name],['Gate',a.gate],['Score',a.score,'Known weight',a.coverage],['Inputs',JSON.stringify(answers())],['Factor','Weight (%)','Evidence score (%)'],...scoreRows()])};
 $('export-programs').onclick=()=>download('program-index',[['Index type','Code','USAspending program name','Grants.gov agencies','Posted','Forecasted','Grants.gov extract','USAspending reference retrieval'],...programRows().map(r=>[val('program-type'),r.key,r.name,r.agency,r.posted,r.forecasted,S.data.extractDate,S.programs.retrieved])]);
 $('export-calendar').onclick=()=>download('calendar',[['Deadline','Date type','Estimated posting','ID','Title','Status','Agency','Official URL','Extract date'],...calendar(S.filtered,val('window')).rows.map(r=>[deadline(r),r.status==='forecasted'?'estimated':'announced',r.estimatedPost,r.id,r.title,r.status,r.agency,oppURL(r),S.data.extractDate])]);
 $('live').onclick=loadLive;$('export-live').onclick=()=>download('live-history',liveRows());
 $('export-report').onclick=$('nav-report').onclick=()=>download('strategic-funding-report',reportRows());$('print').onclick=()=>window.print();
 renderWeights();geographyOptions();updateOpp();renderPrograms();renderScore();
}
async function init(){
 $('retry').hidden=true;$('results').hidden=true;$('nav-report').disabled=true;txt('status','Loading published funding datasets…');
 try{const [grants,hist,programs,econ]=await Promise.all([read('data/opportunities.json.gz'),read('data/history.json.gz'),read('data/programs.json.gz'),read('../economic/data/manifest.json.gz')]);S.data=grants;S.hist=hist;S.programs=programs;S.cat=econ.catalog;setup();$('results').hidden=false;$('nav-report').disabled=false;txt('status','Funding snapshots loaded. Official sources may change after retrieval.');}
 catch(e){txt('status','Funding datasets unavailable. '+e.message);$('retry').hidden=false;}
}
if(typeof document!=='undefined'){ $('retry').onclick=init;init() }
return {queryRows,assess,calendar,location,liveFilters,csv,deadline,applicants,categories,defaults};
})();
if(typeof module!=='undefined')module.exports=Funding;
