'use strict';
const $=id=>document.getElementById('bl-'+id);
const finite=Number.isFinite;
const ratio=(a,b,k=1)=>finite(a)&&finite(b)&&b>0?a/b*k:null;
const change=(a,b)=>finite(a)&&finite(b)&&b>0?(a/b-1)*100:null;
const mul=(v,k)=>finite(v)?v*k:null;
const ac=(r,k)=>r.a?.[k]?.[0]??null;
const moe=(r,k)=>r.a?.[k]?.[1]??null;
const be=(r,k,i=5)=>r.b?.[k]?.[i]??null;
const cb=(r,k='all',i=0)=>r.i?.[k]?.[i]??null;
const fmt=(v,t='n')=>!finite(v)?'N/A':t==='pct'?v.toFixed(1)+'%':t==='score'?v.toFixed(1):t==='density'||t==='lq'?v.toFixed(2):t==='usd'?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v):t==='big'?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(v):Math.round(v).toLocaleString('en-US');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sectors={'11':'Agriculture, forestry, fishing and hunting','21':'Mining, quarrying, oil and gas','22':'Utilities','23':'Construction','31':'Manufacturing (31–33)','42':'Wholesale trade','44':'Retail trade (44–45)','48':'Transportation and warehousing (48–49)','51':'Information','52':'Finance and insurance','53':'Real estate and rental','54':'Professional, scientific and technical services','55':'Management of companies','56':'Administrative and waste services','61':'Educational services','62':'Health care and social assistance','71':'Arts, entertainment and recreation','72':'Accommodation and food services','81':'Other services'};
const presets={'11':[10,30,25,10,25],'21':[10,30,25,10,25],'22':[15,30,25,10,20],'23':[25,25,20,10,20],'31':[10,30,30,10,20],'42':[25,25,20,10,20],'44':[35,15,15,20,15],'48':[15,30,25,10,20],'51':[20,35,15,10,20],'52':[30,25,10,15,20],'53':[30,15,15,15,25],'54':[25,35,15,10,15],'55':[15,35,20,10,20],'56':[20,35,25,10,10],'61':[35,25,15,15,10],'62':[35,25,10,15,15],'71':[35,15,15,20,15],'72':[35,20,20,15,10],'81':[30,25,20,15,10]};
const factors=[
 {name:'Market demand',keys:['population','income'],description:'Higher population + median household income (ACS).'},
 {name:'Workforce scale',keys:['labor','employment'],description:'Higher civilian labor force (ACS) + selected sector covered employment (CBP).'},
 {name:'Operating affordability',keys:['rent','payroll'],description:'Lower residential gross rent (ACS) + sector annual payroll per covered employee (CBP).'},
 {name:'Competitive landscape',keys:['density'],description:'Selected sector establishments per 10,000 residents (CBP / ACS); direction set by competition preference.'},
 {name:'Economic growth',keys:['growth','popgrowth'],description:'Higher 2020–2025 real GDP growth + population growth (BEA).'}
];
const metrics={
 population:{label:'Population',vintage:'ACS 2020–2024',kind:'n',get:r=>ac(r,'B01003_001'),moe:'B01003_001'},
 income:{label:'Median household income',vintage:'ACS 2020–2024',kind:'usd',get:r=>ac(r,'B19013_001'),moe:'B19013_001'},
 rent:{label:'Median gross rent (monthly)',vintage:'ACS 2020–2024',kind:'usd',get:r=>ac(r,'B25064_001'),moe:'B25064_001'},
 home:{label:'Median owner-occupied home value',vintage:'ACS 2020–2024',kind:'usd',get:r=>ac(r,'B25077_001'),moe:'B25077_001'},
 poverty:{label:'Poverty rate',vintage:'ACS 2020–2024',kind:'pct',get:r=>ratio(ac(r,'B17001_002'),ac(r,'B17001_001'),100)},
 labor:{label:'Civilian labor force',vintage:'ACS 2020–2024',kind:'n',get:r=>ac(r,'B23025_003'),moe:'B23025_003'},
 unemployment:{label:'Civilian unemployment rate',vintage:'ACS 2020–2024',kind:'pct',get:r=>ratio(ac(r,'B23025_005'),ac(r,'B23025_003'),100)},
 education:{label:'Bachelor’s degree or higher (25+)',vintage:'ACS 2020–2024',kind:'pct',get:r=>{const v=[22,23,24,25].map(i=>ac(r,'B15003_0'+i));return v.every(finite)?ratio(v.reduce((a,b)=>a+b,0),ac(r,'B15003_001'),100):null}},
 establishments:{label:'Sector employer establishments',vintage:'CBP 2023',kind:'n',get:(r,k)=>cb(r,k)},
 employment:{label:'Sector covered employees',vintage:'CBP 2023',kind:'n',get:(r,k)=>cb(r,k,1),flag:(r,k)=>cb(r,k,3)},
 annualpay:{label:'Sector annual payroll',vintage:'CBP 2023',kind:'usd',get:(r,k)=>mul(cb(r,k,2),1000),flag:(r,k)=>cb(r,k,4)},
 payroll:{label:'Sector payroll per covered employee',vintage:'CBP 2023',kind:'usd',get:(r,k)=>ratio(mul(cb(r,k,2),1000),cb(r,k,1)),flag:(r,k)=>[cb(r,k,3),cb(r,k,4)].filter(Boolean).join('/')},
 density:{label:'Sector establishments per 10,000 residents',vintage:'CBP 2023 / ACS 2020–2024',kind:'density',get:(r,k)=>ratio(cb(r,k),ac(r,'B01003_001'),10000)},
 lq:{label:'Sector employment location quotient (U.S.)',vintage:'CBP 2023',kind:'lq',get:(r,k,us)=>ratio(ratio(cb(r,k,1),cb(r,'all',1)),ratio(cb(us,k,1),cb(us,'all',1))),flag:(r,k)=>[cb(r,k,3),cb(r,'all',3)].filter(Boolean).join('/')},
 total:{label:'All covered employer establishments',vintage:'CBP 2023',kind:'n',get:r=>cb(r)},
 growth:{label:'Real GDP growth, 2020–2025',vintage:'BEA 2020–2025',kind:'pct',get:r=>change(be(r,'real'),be(r,'real',0))},
 annualgrowth:{label:'Real GDP growth, 2024–2025',vintage:'BEA 2024–2025',kind:'pct',get:r=>change(be(r,'real'),be(r,'real',4))},
 popgrowth:{label:'Population growth, 2020–2025',vintage:'BEA 2020–2025',kind:'pct',get:r=>change(be(r,'pop'),be(r,'pop',0))},
 incgrowth:{label:'Nominal personal income growth, 2020–2025',vintage:'BEA 2020–2025',kind:'pct',get:r=>change(be(r,'income'),be(r,'income',0))},
 pcpi:{label:'Per capita personal income',vintage:'BEA 2025',kind:'usd',get:r=>be(r,'pcpi')},
 gdp:{label:'Nominal GDP',vintage:'BEA 2025',kind:'big',get:r=>mul(be(r,'gdp'),1000)}
};
const scoreKeys=[...new Set(factors.flatMap(f=>f.keys))];
function percentile(values){
 const sorted=values.filter(x=>finite(x.value)).sort((a,b)=>a.value-b.value),result=new Map();
 for(let i=0;i<sorted.length;){let j=i+1;while(j<sorted.length&&sorted[j].value===sorted[i].value)j++;const p=sorted.length===1?50:100*(i+(j-i-1)/2)/(sorted.length-1);for(let k=i;k<j;k++)result.set(sorted[k].id,p);i=j}return result;
}
function buildPercentiles(rows,sector,us){
 return Object.fromEntries(scoreKeys.map(k=>[k,percentile(rows.map(r=>({id:r.id,value:metrics[k].get(r,sector,us)})))]));
}
function evaluate(id,percentiles,weights,mode){
 const total=weights.reduce((a,b)=>a+b,0);let available=0,weighted=0;
 const scores=factors.map((f,i)=>{const vals=f.keys.map(k=>{const p=percentiles[k].get(id);return finite(p)?(['rent','payroll'].includes(k)||(k==='density'&&mode==='low')?100-p:p):null});const s=vals.every(finite)?vals.reduce((a,b)=>a+b,0)/vals.length:null;if(finite(s)){available+=weights[i];weighted+=s*weights[i]}return s});
 return {score:total>0&&available===total?weighted/total:null,coverage:total>0?100*available/total:null,scores};
}
const S={manifest:null,rows:[],all:new Map(),us:null,selected:null,sector:'44',weights:[...presets['44']],mode:'low',percentiles:null,scored:[],filtered:[],shortlist:[],page:0,pageSize:20};
function value(r,k){return metrics[k].get(r,S.sector,S.us)}
function evidence(r,k){const m=metrics[k],details=[];if(m.moe&&finite(moe(r,m.moe)))details.push('90% MOE ± '+fmt(moe(r,m.moe),m.kind));if(m.flag&&m.flag(r,S.sector))details.push('CBP noise '+m.flag(r,S.sector));return details.join(' · ')}
async function read(name){const res=await fetch('../economic/data/'+name+'.json.gz');if(!res.ok)throw Error('Data request failed ('+res.status+')');const bytes=await res.arrayBuffer(),u=new Uint8Array(bytes);if(u[0]===31&&u[1]===139){if(!('DecompressionStream' in globalThis))throw Error('A current browser is required for gzip data.');return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}return JSON.parse(new TextDecoder().decode(bytes))}
function options(el,list,prefer){const old=prefer??el.value;el.replaceChildren(...list.map(x=>new Option(x.name,x.id)));if(list.some(x=>x.id===old))el.value=old;el.disabled=!list.length;return el.value}
function match(r,q){return (r.n+' '+r.id).toLowerCase().includes(q.trim().toLowerCase())}
function geographicRows(){const q=$('search').value,state=$('state').value;return S.rows.filter(r=>(state==='all'||r.id.startsWith(state.slice(0,2)))&&match(r,q))}
function refreshCounty(prefer){const list=geographicRows();const id=options($('county'),list.map(r=>({id:r.id,name:r.n+' ('+r.id+')'})),prefer);S.selected=S.all.get(id)||null;}
function refreshSector(prefer){const q=$('sector-search').value.trim().toLowerCase();const id=options($('sector'),Object.entries(sectors).filter(([k,n])=>(k+' '+n).toLowerCase().includes(q)).map(([id,name])=>({id,name:id+' · '+name})),prefer);return id}
function refreshCompare(){const list=S.rows.filter(r=>match(r,$('compare-search').value)&&!S.shortlist.includes(r.id));options($('compare-county'),list.map(r=>({id:r.id,name:r.n+' ('+r.id+')'})));$('compare-add').disabled=!list.length||S.shortlist.length>=5}
function calc(rebuild=false){if(rebuild||!S.percentiles)S.percentiles=buildPercentiles(S.rows,S.sector,S.us);S.scored=S.rows.map(r=>({id:r.id,n:r.n,population:value(r,'population'),density:value(r,'density'),growth:value(r,'growth'),...evaluate(r.id,S.percentiles,S.weights,S.mode)}));S.scoreMap=new Map(S.scored.map(r=>[r.id,r]));}
function fact(label,v,note=''){return '<div class="ec-fact"><span>'+esc(label)+(note?'<small>'+esc(note)+'</small>':'')+'</span><strong>'+esc(v)+'</strong></div>'}
function facts(r,keys){return keys.map(k=>fact(metrics[k].label,fmt(value(r,k),metrics[k].kind),metrics[k].vintage+(evidence(r,k)?' · '+evidence(r,k):''))).join('')}
function bar(label,v,maximum,kind){return '<div class="ec-bar-row"><div class="ec-bar-label"><span>'+esc(label)+'</span><strong>'+esc(fmt(v,kind))+'</strong></div><div class="ec-track" aria-hidden="true"><div class="ec-fill" style="width:'+(finite(v)&&maximum>0?Math.max(0,Math.min(100,v/maximum*100)):0)+'%"></div></div></div>'}
function renderWeights(){const total=S.weights.reduce((a,b)=>a+b,0);$('weights').innerHTML=factors.map((f,i)=>'<label class="bl-weight"><span class="bl-weight-line"><span>'+esc(f.name)+'</span><strong id="bl-weight-value-'+i+'">'+(total?(100*S.weights[i]/total).toFixed(1):'0')+'%</strong></span><input type="range" min="0" max="100" step="1" value="'+S.weights[i]+'" data-weight="'+i+'" aria-label="'+esc(f.name)+' raw weight"><small>'+esc(f.description)+'</small></label>').join('');updateWeightLabels()}
function updateWeightLabels(){const total=S.weights.reduce((a,b)=>a+b,0);factors.forEach((f,i)=>{$('weight-value-'+i).textContent=(total?(100*S.weights[i]/total).toFixed(1):'0')+'%'});$('weight-status').textContent=total?'Raw weight total: '+total+'. Normalized weights shown above.':'Set at least one weight above zero to calculate scores.'}
function selected(){const r=S.selected;if(!r)return;const s=S.scoreMap.get(r.id);$('title').textContent=r.n;$('subtitle').textContent='FIPS '+r.id+' · '+S.sector+' '+sectors[S.sector];$('add').disabled=S.shortlist.includes(r.id)||S.shortlist.length>=5;
 $('metrics').innerHTML=[['Location suitability',fmt(s.score,'score'),finite(s.coverage)?fmt(s.coverage,'pct')+' weight coverage':'No active weights'],...['population','income','establishments'].map(k=>[metrics[k].label,fmt(value(r,k),metrics[k].kind),metrics[k].vintage])].map(([a,b,c])=>'<div class="ec-metric"><span>'+esc(a)+'</span><strong>'+esc(b)+'</strong><small>'+esc(c)+'</small></div>').join('');
 $('breakdown').innerHTML='<p class="bl-score">'+fmt(s.score,'score')+(finite(s.score)?' / 100':'')+'</p>'+factors.map((f,i)=>{const raw=f.keys.map(k=>metrics[k].label+': '+fmt(value(r,k),metrics[k].kind)+(evidence(r,k)?' ('+evidence(r,k)+')':'')).join(' · ');return bar(f.name,s.scores[i],100,'score')+'<p class="ec-note">'+esc(raw)+(S.weights[i]===0?' · Excluded from total':'')+'</p>'}).join('');
 $('sector-title').textContent=S.sector+' · '+sectors[S.sector]+' · CBP 2023';
 $('competitive').innerHTML=facts(r,['establishments','employment','annualpay','payroll','density','lq','total']);
 $('consumers').innerHTML=facts(r,['population','income','rent','home','poverty','labor','unemployment','education']);
 const vals=S.manifest.years.map((y,i)=>mul(be(r,'real',i),1000));const max=Math.max(0,...vals.filter(finite));$('trend').innerHTML=S.manifest.years.map((y,i)=>bar(String(y),vals[i],max,'big')).join('');
 $('growth-facts').innerHTML=facts(r,['growth','annualgrowth','popgrowth','incgrowth','pcpi','gdp']);
}
function rankings(){const ids=new Set(geographicRows().map(r=>r.id)),key=$('sort').value;S.filtered=S.scored.filter(r=>ids.has(r.id)).sort((a,b)=>key==='name'?a.n.localeCompare(b.n):((b[key]??-Infinity)-(a[key]??-Infinity)||a.id.localeCompare(b.id)));const pages=Math.max(1,Math.ceil(S.filtered.length/S.pageSize));S.page=Math.min(S.page,pages-1);const start=S.page*S.pageSize,end=Math.min(start+S.pageSize,S.filtered.length);$('page-info').textContent=S.filtered.length?(start+1)+'–'+end+' of '+S.filtered.length.toLocaleString()+' markets · '+S.filtered.filter(r=>finite(r.score)).length.toLocaleString()+' scored':'No matching markets';$('prev').disabled=S.page===0;$('next').disabled=S.page>=pages-1;
 $('rankings').innerHTML=S.filtered.slice(start,end).map(r=>'<tr class="'+(r.id===S.selected?.id?'bl-selected-row':'')+'"><td><button class="bl-rank-button" data-select="'+r.id+'">'+esc(r.n)+'</button><small class="ec-muted"> '+r.id+'</small></td><td>'+fmt(r.score,'score')+'</td><td>'+fmt(r.coverage,'pct')+'</td><td>'+fmt(r.population)+'</td><td>'+fmt(r.density,'density')+'</td><td>'+fmt(r.growth,'pct')+'</td><td><button type="button" data-add="'+r.id+'" '+(S.shortlist.includes(r.id)||S.shortlist.length>=5?'disabled':'')+'>'+ (S.shortlist.includes(r.id)?'Added':'Add')+'</button></td></tr>').join('')||'<tr><td colspan="7">No matching counties.</td></tr>';
 $('export-rank').disabled=!S.filtered.length;
}
function comparison(){refreshCompare();const rows=S.shortlist.map(id=>S.all.get(id));$('shortlist').innerHTML=rows.map(r=>'<button type="button" data-remove="'+r.id+'" aria-label="Remove '+esc(r.n)+'">'+esc(r.n)+' ×</button>').join('');$('compare-status').textContent=rows.length?rows.length+' of 5 locations selected. Remove any location above to change shortlist.':'Add counties from the rankings, selected market or comparison search.';$('export-compare').disabled=!rows.length;
 $('compare-table').innerHTML=rows.length?'<thead><tr><th scope="col">Indicator / vintage</th>'+rows.map(r=>'<th scope="col">'+esc(r.n)+'<br>'+r.id+'</th>').join('')+'</tr></thead><tbody>'+[['Suitability score',r=>fmt(S.scoreMap.get(r.id).score,'score')],['Active weight coverage',r=>fmt(S.scoreMap.get(r.id).coverage,'pct')],...factors.map((f,i)=>[f.name+' percentile',r=>fmt(S.scoreMap.get(r.id).scores[i],'score')]),...Object.keys(metrics).map(k=>[metrics[k].label+' · '+metrics[k].vintage,r=>fmt(value(r,k),metrics[k].kind)+(evidence(r,k)?' · '+evidence(r,k):'')])].map(([label,fn])=>'<tr><th scope="row">'+esc(label)+'</th>'+rows.map(r=>'<td>'+esc(fn(r))+'</td>').join('')+'</tr>').join('')+'</tbody>':'';
}
function report(){const r=S.selected;if(!r)return;const s=S.scoreMap.get(r.id),total=S.weights.reduce((a,b)=>a+b,0);$('report-summary').innerHTML='<p><strong>'+esc(r.n)+' ('+r.id+')</strong> · '+esc(sectors[S.sector])+' · '+fmt(s.score,'score')+' suitability score · '+fmt(s.coverage,'pct')+' coverage</p><p>'+esc(factors.map((f,i)=>f.name+' '+(total?(100*S.weights[i]/total).toFixed(1):'0')+'%').join(' · '))+'</p><p>Competition preference: '+esc(S.mode==='low'?'Lower establishment density':'Stronger industry presence')+'</p><p>Shortlist: '+esc(S.shortlist.map(id=>S.all.get(id).n).join('; ')||'None')+'</p>'}
function render(){if(!S.manifest)return;const geo=geographicRows();$('status').textContent=!S.selected?'No county matches. Change the state or search.':geo.length.toLocaleString()+' matching counties of '+S.rows.length.toLocaleString()+' nationwide · '+(S.sector?sectors[S.sector]:'Select industry');$('results').hidden=!S.selected||!$('sector').value;if(!$('sector').value){$('status').textContent='No sectors match. Change the industry search.';return}if(!S.selected)return;selected();rankings();comparison();report()}
function add(id){if(S.all.has(id)&&S.shortlist.length<5&&!S.shortlist.includes(id)){S.shortlist.push(id);render()}}
function csv(name,rows){const encode=v=>{let s=String(v??'');if(typeof v==='string'&&/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const blob=new Blob([rows.map(row=>row.map(encode).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function weightItems(){let total=S.weights.reduce((a,b)=>a+b,0);return S.weights.map(w=>total?w/total*100:null)}
function rankExport(){csv('business-location-markets-'+S.sector+'.csv',[['FIPS','County','NAICS sector','Industry','Competition preference','Score','Coverage (%)','Population (ACS 2020–2024)','Sector establishments per 10k (CBP 2023 / ACS 2020–2024)','Real GDP growth % (BEA 2020–2025)',...factors.map(f=>f.name+' percentile'),...factors.map(f=>f.name+' normalized weight (%)')],...S.filtered.map(s=>[s.id,s.n,S.sector,sectors[S.sector],S.mode,s.score,s.coverage,s.population,s.density,s.growth,...s.scores,...weightItems()])])}
function detailRows(ids){return ids.flatMap(id=>{const r=S.all.get(id),s=S.scoreMap.get(id),weights=weightItems(),base=[id,r.n,S.sector,sectors[S.sector],S.mode];return [['Composite suitability','Advanced Bytes model','score',s.score,'',''],['Active weight coverage','Advanced Bytes model','percent',s.coverage,'',''],...factors.flatMap((f,i)=>[[f.name+' percentile','Advanced Bytes model','score',s.scores[i],'',''],[f.name+' normalized weight','User priorities','percent',weights[i],'','']]),...Object.keys(metrics).map(k=>{const m=metrics[k];return [m.label,m.vintage,m.kind==='big'||m.kind==='usd'?'USD':m.kind==='pct'?'percent':m.kind==='lq'?'ratio':m.kind==='density'?'establishments per 10000 residents':'count',value(r,k),m.moe?moe(r,m.moe):null,m.flag?m.flag(r,S.sector):'']}),...S.manifest.years.map((y,i)=>['Real GDP (chained 2017 dollars)','BEA '+y,'USD',mul(be(r,'real',i),1000),'',''])].map(a=>[...base,...a])})}
const detailHeader=['FIPS','County','NAICS sector','Industry','Competition preference','Indicator','Vintage','Unit','Value','90% MOE','Noise flags'];
function reportExport(){const ids=[S.selected.id,...S.shortlist.filter(id=>id!==S.selected.id)];csv('business-location-report-'+S.selected.id+'.csv',[detailHeader,...detailRows(ids)])}
function activateSector(id){if(!id){render();return}if(id!==S.sector){S.sector=id;S.weights=[...presets[id]];calc(true);renderWeights()}S.page=0;render()}
function reset(){S.sector='44';S.weights=[...presets['44']];S.mode='low';S.shortlist=[];S.page=0;$('state').value='all';$('search').value='';$('sector-search').value='';$('compare-search').value='';$('competition-mode').value='low';$('sort').value='score';refreshSector('44');refreshCounty('48061');calc(true);renderWeights();render()}
async function boot(){try{const m=await read('manifest');S.manifest=m;const chunks=await Promise.all([...new Set(m.catalog.map(x=>x.id[0]))].map(k=>read('region-'+k)));const data=Object.assign({},...chunks);if(m.catalog.some(x=>!data[x.id])||new Set(m.catalog.map(x=>x.id)).size!==m.catalog.length)throw Error('County catalog and data bundle do not match');S.all=new Map(m.catalog.map(x=>[x.id,{...data[x.id],id:x.id,n:x.name}]));S.us=S.all.get('00000');S.rows=[...S.all.values()].filter(x=>!x.id.endsWith('000'));options($('state'),[{id:'all',name:'All states and DC'},...m.catalog.filter(x=>x.id!=='00000'&&x.id.endsWith('000'))],'all');reset()}catch(e){S.manifest=null;$('status').textContent='Unable to load nationwide data: '+e.message+'. Reload to retry.'}}
if(typeof document!=='undefined'){
 for(const key of ['state','search','county','sector-search','sector','competition-mode','reset'])$(key).disabled=true;
 $('state').addEventListener('change',()=>{refreshCounty();S.page=0;render()});$('search').addEventListener('input',()=>{refreshCounty();S.page=0;render()});$('county').addEventListener('change',()=>{S.selected=S.all.get($('county').value)||null;render()});
 $('sector-search').addEventListener('input',()=>activateSector(refreshSector()));$('sector').addEventListener('change',()=>activateSector($('sector').value));$('competition-mode').addEventListener('change',()=>{S.mode=$('competition-mode').value;calc();S.page=0;render()});
 $('weights').addEventListener('input',e=>{if(e.target.dataset.weight===undefined)return;S.weights[Number(e.target.dataset.weight)]=Number(e.target.value);updateWeightLabels();calc();S.page=0;render()});
 $('restore').addEventListener('click',()=>{S.weights=[...presets[S.sector]];calc();renderWeights();S.page=0;render()});$('sort').addEventListener('change',()=>{S.page=0;rankings()});
 $('prev').addEventListener('click',()=>{S.page--;rankings()});$('next').addEventListener('click',()=>{S.page++;rankings()});
 $('rankings').addEventListener('click',e=>{const a=e.target.closest('button');if(!a)return;if(a.dataset.add)add(a.dataset.add);if(a.dataset.select){$('county').value=a.dataset.select;S.selected=S.all.get(a.dataset.select);render();$('title').scrollIntoView({block:'start',behavior:'smooth'})}});
 $('compare-search').addEventListener('input',refreshCompare);$('compare-add').addEventListener('click',()=>add($('compare-county').value));$('add').addEventListener('click',()=>{if(S.selected)add(S.selected.id)});$('shortlist').addEventListener('click',e=>{const button=e.target.closest('[data-remove]');if(button){S.shortlist=S.shortlist.filter(id=>id!==button.dataset.remove);render()}});
 $('export-rank').addEventListener('click',rankExport);$('export-compare').addEventListener('click',()=>csv('business-location-comparison-'+S.sector+'.csv',[detailHeader,...detailRows(S.shortlist)]));$('export-report').addEventListener('click',reportExport);$('print').addEventListener('click',()=>window.print());$('reset').addEventListener('click',reset);
 boot().then(()=>{if(S.manifest)for(const key of ['search','sector-search','competition-mode','reset'])$(key).disabled=false});
}
if(typeof module!=='undefined')module.exports={percentile,evaluate,buildPercentiles,metrics,factors,presets,sectors,ratio,change};
