'use strict';
(() => {
const $=id=>document.getElementById('ci-'+id);
const finite=Number.isFinite;
const sum=xs=>xs.every(finite)?xs.reduce((a,b)=>a+b,0):null;
const sub=(a,b)=>finite(a)&&finite(b)&&a>=b?a-b:null;
const ratio=(a,b,k=100)=>finite(a)&&finite(b)&&b>0?a/b*k:null;
const change=(a,b)=>finite(a)&&finite(b)&&b>0?(a/b-1)*100:null;
const ac=(r,t,i=1)=>r?.a?.[t+'_'+String(i).padStart(3,'0')]?.[0]??null;
const mo=(r,t,i=1)=>r?.a?.[t+'_'+String(i).padStart(3,'0')]?.[1]??null;
const ps=(r,k)=>r?.p?.[k]?.[0]??null;
const be=(r,k,i=5)=>r?.b?.[k]?.[i]??null;
const cb=(r,k)=>r?.i?.[k]?.[0]??null;
const seq=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const acsum=(r,t,indices)=>sum(indices.map(i=>ac(r,t,i)));
const range=(r,t,inds,denom=1)=>ratio(acsum(r,t,inds),ac(r,t,denom));
const rate=(t,num,denom=1)=>r=>ratio(ac(r,t,num),ac(r,t,denom));
const reverse=(v)=>finite(v)?100-v:null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const fmt=(v,kind='n')=>!finite(v)?'N/A':kind==='usd'?usd.format(v):kind==='pct'?v.toFixed(1)+'%':kind==='score'||kind==='decimal'?v.toFixed(1):Math.round(v).toLocaleString('en-US');
const A='ACS 2020–2024',P='CDC PLACES 2025 · 2023 BRFSS',B='BEA 2025',C='CBP 2023';
const metrics={};
const define=(key,group,label,kind,vintage,get,source,note='',uncertainty=()=>null)=>{metrics[key]={group,label,kind,vintage,get,source,note,uncertainty}};
function direct(k,g,label,kind,t,i=1,note=''){
 define(k,g,label,kind,A,r=>ac(r,t,i),t+'_'+String(i).padStart(3,'0'),note,r=>{const m=mo(r,t,i);return finite(m)?'90% MOE ± '+fmt(m,kind):null});
}
function derived(k,g,label,kind,source,get,note=''){define(k,g,label,kind,A,get,source,note)}
function places(k,g,label,source,note='Adults 18+; crude model-based prevalence.'){
 define(k,g,label,'pct',P,r=>ps(r,source),source.toUpperCase()+'_CrudePrev',note,r=>{const a=r?.p?.[source];return a&&finite(a[1])&&finite(a[2])?'95% CI '+fmt(a[1],'pct')+' to '+fmt(a[2],'pct'):null});
}
const G='demographics',W='wellbeing',H='housing',E='education',X='health';
direct('population',G,'Population','n','B01003');
direct('medianage',G,'Median age (years)','decimal','B01002');
direct('households',G,'Households','n','B11001');
derived('family',G,'Family households','pct','B11001_002 / B11001_001',rate('B11001',2));
derived('alone',G,'Householders living alone','pct','B11001_008 / B11001_001',rate('B11001',8));
derived('child',G,'Age under 18','pct','B01001_003–006, 027–030 / 001',r=>range(r,'B01001',[...seq(3,6),...seq(27,30)]));
derived('workingage',G,'Age 18–64','pct','B01001_007–019, 031–043 / 001',r=>range(r,'B01001',[...seq(7,19),...seq(31,43)]));
derived('senior',G,'Age 65+','pct','B01001_020–025, 044–049 / 001',r=>range(r,'B01001',[...seq(20,25),...seq(44,49)]));
for(const [key,label,i] of [['hispanic','Hispanic or Latino (any race)',12],['white','White alone, non-Hispanic',3],['black','Black alone, non-Hispanic',4],['aian','American Indian / Alaska Native alone, non-Hispanic',5],['asian','Asian alone, non-Hispanic',6],['nhpi','Native Hawaiian / Pacific Islander alone, non-Hispanic',7],['other','Other race alone, non-Hispanic',8],['multi','Two or more races, non-Hispanic',9]]){
 derived(key,G,label,'pct','B03002_'+String(i).padStart(3,'0')+' / 001',rate('B03002',i));
}
derived('newresidents',G,'Moved from another county, state or abroad in past year','pct','B07003_010, 013, 016 / 001',r=>range(r,'B07003',[10,13,16]),'Population age 1+; excludes movers within the county; not net migration.');
derived('samehouse',G,'Same home as one year ago','pct','B07003_004 / 001',rate('B07003',4),'Population age 1+.');
define('popgrowth',G,'Population change, 2020–2025','pct','BEA 2020–2025',r=>change(be(r,'pop'),be(r,'pop',0)),'CAINC1 line 2','Exact FIPS match; observation years differ from ACS.');
direct('income',W,'Median household income','usd','B19013');
direct('povertycount',W,'People below poverty level','n','B17001',2);
derived('poverty',W,'Poverty rate','pct','B17001_002 / 001',rate('B17001',2),'Population for whom poverty status is determined.');
derived('unemployment',W,'Civilian unemployment rate','pct','B23025_005 / 003',r=>ratio(ac(r,'B23025',5),ac(r,'B23025',3)),'Multi-year ACS estimate, not a current monthly rate.');
define('pcpi',W,'Per capita personal income','usd',B,r=>be(r,'pcpi'),'CAINC1 line 3','Nominal dollars; includes income components beyond wages.');
places('foodinsecu',W,'Food insecurity in past 12 months','foodinsecu');
places('housinsecu',W,'Housing insecurity in past 12 months','housinsecu');
places('shututility',W,'Utility services threat in past 12 months','shututility');
places('loneliness',W,'Feeling socially isolated','loneliness');
places('foodstamp',W,'Received food stamps in past 12 months','foodstamp');
direct('housingunits',H,'Housing units','n','B25002');
derived('occupied',H,'Occupied housing units','pct','B25002_002 / 001',rate('B25002',2));
derived('vacant',H,'Vacant housing units','pct','B25002_003 / 001',rate('B25002',3));
derived('owner',H,'Owner-occupied share','pct','B25003_002 / 001',rate('B25003',2),'Occupied housing units.');
derived('renter',H,'Renter-occupied share','pct','B25003_003 / 001',rate('B25003',3),'Occupied housing units.');
direct('rent',H,'Median gross monthly rent','usd','B25064');
direct('homevalue',H,'Median owner-occupied home value','usd','B25077');
derived('rentburden',H,'Rent cost burden (30%+ income)','pct','B25070_007–010 / (001 − 011)',r=>ratio(acsum(r,'B25070',[7,8,9,10]),sub(ac(r,'B25070',1),ac(r,'B25070',11))),'Renter households with computed gross-rent-to-income ratio.');
derived('severerent',H,'Severe rent burden (50%+ income)','pct','B25070_010 / (001 − 011)',r=>ratio(ac(r,'B25070',10),sub(ac(r,'B25070',1),ac(r,'B25070',11))));
derived('ownerburden',H,'Owner cost burden (30%+ income)','pct','B25091_008–011, 019–022 / (001 − 012 − 023)',r=>ratio(acsum(r,'B25091',[8,9,10,11,19,20,21,22]),sub(ac(r,'B25091',1),acsum(r,'B25091',[12,23]))),'Owner households with computed cost-to-income ratio.');
derived('crowding',H,'Overcrowding (more than 1 person per room)','pct','B25014_005–007, 011–013 / 001',r=>range(r,'B25014',[5,6,7,11,12,13]));
derived('nohs',E,'Less than high school diploma','pct','B15003_002–016 / 001',r=>range(r,'B15003',seq(2,16)));
derived('hs',E,'High school diploma or equivalent only','pct','B15003_017–018 / 001',r=>range(r,'B15003',[17,18]));
derived('somecollege',E,'Some college or associate degree','pct','B15003_019–021 / 001',r=>range(r,'B15003',[19,20,21]));
derived('bachelor',E,'Bachelor’s degree or higher','pct','B15003_022–025 / 001',r=>range(r,'B15003',[22,23,24,25]));
direct('enrolled',E,'Residents enrolled in school','n','B14001',2,'Population age 3+.');
direct('prek',E,'Nursery / preschool enrollment','n','B14001',3);
derived('k12',E,'Kindergarten–grade 12 enrollment','n','B14001_004–007',r=>acsum(r,'B14001',[4,5,6,7]));
derived('highered',E,'College / graduate enrollment','n','B14001_008–009',r=>acsum(r,'B14001',[8,9]));
define('edu_est',E,'Educational services employer establishments','n',C,r=>cb(r,'61'),'NAICS 61','CBP excludes most government employers; not a school count.');
places('uninsured',X,'Adults 18–64 without health insurance','access2','Adults age 18–64; crude model-based prevalence.');
places('poorhealth',X,'Fair or poor health','ghlth');
places('diabetes',X,'Diagnosed diabetes','diabetes');
places('highbp',X,'High blood pressure','bphigh');
places('mental',X,'Frequent mental distress','mhlth');
places('checkup',X,'Routine checkup in past year','checkup');
places('disabilityadult',X,'Adults with any disability','disability');
derived('disability',X,'Civilian noninstitutionalized population with disability','pct','C18108_003,004,007,008,011,012 / 001',r=>range(r,'C18108',[3,4,7,8,11,12]));
define('health_est',X,'Health/social assistance employer establishments','n',C,r=>cb(r,'62'),'NAICS 62','CBP employer establishments; not a count of clinicians or accessible care.');
derived('nocar',X,'Households with no vehicle available','pct','B08201_002 / 001',rate('B08201',2));
derived('broadband',X,'Households with broadband subscription','pct','B28002_004 / 001',rate('B28002',4),'Any type of broadband subscription, not network availability.');
derived('nobroadband',X,'Households without broadband subscription','pct','(B28002_001 − 004) / 001',r=>ratio(sub(ac(r,'B28002',1),ac(r,'B28002',4)),ac(r,'B28002',1)));
derived('nointernet',X,'Households without internet access','pct','B28002_013 / 001',rate('B28002',13));
places('lacktrpt',X,'Lack of reliable transportation in past 12 months','lacktrpt');

const groups={demographics:'Population & households',wellbeing:'Community well-being',housing:'Housing',education:'Education & human capital',health:'Health & accessibility'};
const domains=[
 {name:'Economic security',keys:['poverty','unemployment','income'],reverse:['income'],description:'Poverty, unemployment and lower household income.'},
 {name:'Housing affordability',keys:['rentburden','ownerburden','crowding'],reverse:[],description:'Rent and owner cost burden; overcrowding.'},
 {name:'Educational attainment',keys:['nohs'],reverse:[],description:'Adults 25+ without a high school diploma.'},
 {name:'Health and care access',keys:['uninsured','poorhealth','mental'],reverse:[],description:'Uninsured adults 18–64, fair/poor health, mental distress (CDC).'},
 {name:'Transportation and digital access',keys:['nocar','nobroadband'],reverse:[],description:'Households without a vehicle or broadband subscription.'},
 {name:'Basic needs (limited CDC coverage)',keys:['foodinsecu','shututility'],reverse:[],description:'Food insecurity and utility threat (CDC). Optional; unavailable in many counties.'}
];
const presets={balanced:[25,25,20,15,15,0],housing:[20,35,5,5,15,20],health:[15,10,5,35,20,15],education:[25,15,35,10,15,0]};
const keys=Object.keys(metrics);
const scoreKeys=[...new Set(domains.flatMap(d=>d.keys))];
function percentile(values){
 const valid=values.filter(x=>finite(x.value)).sort((a,b)=>a.value-b.value),result=new Map();
 for(let i=0;i<valid.length;){let j=i+1;while(j<valid.length&&valid[j].value===valid[i].value)j++;
  const p=valid.length===1?50:100*(i+(j-i-1)/2)/(valid.length-1);for(let k=i;k<j;k++)result.set(valid[k].id,p);i=j}
 return result;
}
function buildPercentiles(rows){return Object.fromEntries(scoreKeys.map(k=>[k,percentile(rows.map(r=>({id:r.id,value:metrics[k].get(r)})))]))}
function evaluate(id,p,weights){
 let available=0,weighted=0;const total=weights.reduce((a,b)=>a+b,0);
 const scores=domains.map((d,i)=>{const v=d.keys.map(k=>{const n=p[k]?.get(id);return finite(n)?(d.reverse.includes(k)?100-n:n):null});const s=v.every(finite)?sum(v)/v.length:null;if(finite(s)){available+=weights[i];weighted+=s*weights[i]}return s});
 return {score:total>0&&available===total?weighted/total:null,coverage:total>0?100*available/total:null,scores};
}
const S={rows:[],all:new Map(),selected:null,manifest:null,econ:null,weights:[...presets.balanced],percentiles:null,scoreMap:new Map(),filtered:[],shortlist:[],page:0,pageSize:20,started:false};
async function read(url,gzip=false){
 const res=await fetch(url);if(!res.ok)throw Error('Data request failed ('+res.status+')');
 if(!gzip)return res.json();
 const bytes=await res.arrayBuffer(),u=new Uint8Array(bytes);
 if(u[0]===31&&u[1]===139){if(!('DecompressionStream' in globalThis))throw Error('A current browser with gzip support is required.');return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
 return JSON.parse(new TextDecoder().decode(bytes));
}
function merge(econ,supplement,catalog){
 const all=new Map();for(const c of catalog){const old=econ[c.id],fresh=supplement[c.id];if(!old||!fresh)throw Error('Missing catalog data for '+c.id);all.set(c.id,{id:c.id,n:c.name,a:{...old.a,...fresh.a},b:old.b,i:old.i,p:fresh.p})}
 return all;
}
function val(r,k){return metrics[k].get(r)}
function evidence(r,k){return metrics[k].uncertainty(r)}
function note(r,k){const m=metrics[k];return [m.vintage,evidence(r,k),m.note].filter(Boolean).join(' · ')}
function match(r,q){return (r.n+' '+r.id).toLowerCase().includes(q.trim().toLowerCase())}
function options(el,list,prefer){const old=prefer??el.value;el.replaceChildren(...list.map(x=>new Option(x.name,x.id)));if(list.some(x=>x.id===old))el.value=old;el.disabled=!list.length;return el.value}
function geography(){return S.rows.filter(r=>($('state').value==='all'||r.id.slice(0,2)===$('state').value.slice(0,2))&&match(r,$('search').value))}
function refreshCounty(prefer){const id=options($('county'),geography().map(r=>({id:r.id,name:r.n+' ('+r.id+')'})),prefer);S.selected=S.all.get(id)||null}
function compute(){S.scoreMap=new Map(S.rows.map(r=>[r.id,evaluate(r.id,S.percentiles,S.weights)]))}
function fact(k,r){const m=metrics[k];return '<div class="ec-fact"><span>'+esc(m.label)+'<small>'+esc(note(r,k))+'</small></span><strong>'+esc(fmt(val(r,k),m.kind))+'</strong></div>'}
function facts(id,r,ks){$(id).innerHTML=ks.map(k=>fact(k,r)).join('')}
function bar(label,v,kind='pct',max=100){const w=finite(v)&&max>0?Math.min(100,Math.max(0,v/max*100)):0;return '<div class="ec-bar-row"><div class="ec-bar-label"><span>'+esc(label)+'</span><strong>'+esc(fmt(v,kind))+'</strong></div><div class="ec-track" aria-hidden="true"><div class="ec-fill" style="width:'+w+'%"></div></div></div>'}
function bars(id,r,ks){$(id).innerHTML=ks.map(k=>bar(metrics[k].label,val(r,k),metrics[k].kind)).join('')}
function card(label,value,caption){return '<div class="ec-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(caption)+'</small></div>'}
function metricCard(r,k){return card(metrics[k].label,fmt(val(r,k),metrics[k].kind),metrics[k].vintage)}
function effectiveWeights(){const total=S.weights.reduce((a,b)=>a+b,0);return S.weights.map(n=>total?100*n/total:0)}
function renderWeights(){const w=effectiveWeights();$('weights').innerHTML=domains.map((d,i)=>'<label class="ci-weight"><span><span>'+esc(d.name)+'</span><strong id="ci-weight-value-'+i+'">'+w[i].toFixed(1)+'%</strong></span><input type="range" min="0" max="100" step="1" data-weight="'+i+'" value="'+S.weights[i]+'" aria-label="'+esc(d.name)+' raw weight"><small>'+esc(d.description)+'</small></label>').join('');updateWeights()}
function updateWeights(){const w=effectiveWeights(),total=S.weights.reduce((a,b)=>a+b,0);domains.forEach((d,i)=>{$('weight-value-'+i).textContent=w[i].toFixed(1)+'%'});$('weight-status').textContent=total?'Raw weight total: '+total+'. Displayed weights are normalized to 100%.':'Set at least one weight above zero to calculate a score.'}
function selected(){
 const r=S.selected;if(!r)return;const s=S.scoreMap.get(r.id);
 $('title').textContent=r.n;$('subtitle').textContent='FIPS '+r.id+' · County / county equivalent';
 $('metrics').innerHTML=metricCard(r,'population')+metricCard(r,'income')+metricCard(r,'poverty')+card('Community need score',fmt(s.score,'score')+(finite(s.score)?' / 100':''),finite(s.coverage)?fmt(s.coverage,'pct')+' active weight coverage':'No active weights');
 bars('age',r,['child','workingage','senior']);bars('race',r,['hispanic','white','black','aian','asian','nhpi','other','multi']);
 facts('demographic-facts',r,['medianage','households','family','alone','popgrowth','newresidents','samehouse']);
 facts('economic',r,['income','povertycount','poverty','unemployment','pcpi']);
 facts('basic',r,['foodinsecu','housinsecu','shututility','loneliness','foodstamp']);
 facts('stock',r,['housingunits','occupied','vacant','owner','renter','crowding']);
 facts('affordability',r,['rent','homevalue','rentburden','severerent','ownerburden']);
 bars('attainment',r,['nohs','hs','somecollege','bachelor']);
 facts('enrollment',r,['enrolled','prek','k12','highered','edu_est']);
 facts('health-facts',r,['uninsured','poorhealth','diabetes','highbp','mental','checkup','disability','disabilityadult','health_est']);
 facts('access',r,['nocar','lacktrpt','broadband','nobroadband','nointernet']);
 $('breakdown').innerHTML='<p class="ci-score">'+fmt(s.score,'score')+(finite(s.score)?' / 100':'')+'<small>'+esc(finite(s.coverage)?fmt(s.coverage,'pct')+' active weight coverage':'No active weights')+'</small></p>'+domains.map((d,i)=>'<div class="ci-domain">'+bar(d.name,s.scores[i],'score')+'<p class="ec-note">'+esc(d.keys.map(k=>metrics[k].label+': '+fmt(val(r,k),metrics[k].kind)+(evidence(r,k)?' ('+evidence(r,k)+')':'')).join(' · '))+(S.weights[i]===0?' · Excluded from total':'')+'</p></div>').join('');
}
function rankings(){
 const metric=$('sort').value;S.filtered=geography().map(r=>({id:r.id,r,s:S.scoreMap.get(r.id)})).sort((a,b)=>{
  if(metric==='name')return a.r.n.localeCompare(b.r.n);
  const x=metric==='score'?a.s.score:val(a.r,metric),y=metric==='score'?b.s.score:val(b.r,metric);
  return (finite(y)?y:-Infinity)-(finite(x)?x:-Infinity)||a.r.n.localeCompare(b.r.n);
 });
 const pages=Math.max(1,Math.ceil(S.filtered.length/S.pageSize));S.page=Math.min(S.page,pages-1);const start=S.page*S.pageSize,end=Math.min(start+S.pageSize,S.filtered.length);
 $('page-info').textContent=S.filtered.length?(start+1)+'–'+end+' of '+S.filtered.length.toLocaleString()+' communities · '+S.filtered.filter(x=>finite(x.s.score)).length.toLocaleString()+' scored':'No matching communities';
 $('prev').disabled=S.page===0;$('next').disabled=S.page>=pages-1;
 $('rankings').innerHTML=S.filtered.slice(start,end).map(({id,r,s})=>'<tr class="'+(id===S.selected?.id?'ci-selected-row':'')+'"><td><button type="button" class="ci-rank-button" data-select="'+id+'">'+esc(r.n)+'</button><small>'+id+'</small></td><td>'+fmt(s.score,'score')+'</td><td>'+fmt(s.coverage,'pct')+'</td><td>'+fmt(val(r,'population'))+'</td><td>'+fmt(val(r,'poverty'),'pct')+'</td><td>'+fmt(val(r,'rentburden'),'pct')+'</td><td><button type="button" data-add="'+id+'" '+(id===S.selected?.id||S.shortlist.includes(id)||S.shortlist.length>=4?'disabled':'')+'>'+(id===S.selected?.id?'Selected':S.shortlist.includes(id)?'Added':'Add')+'</button></td></tr>').join('')||'<tr><td colspan="7">No matching counties.</td></tr>';
 $('export-rank').disabled=!S.filtered.length;
}
function comparisonRows(){
 const selected=S.selected;const countyRows=[selected,...S.shortlist.filter(id=>id!==selected?.id).map(id=>S.all.get(id))].filter(Boolean);
 if($('benchmarks').checked&&selected){const st=S.all.get(selected.id.slice(0,2)+'000'),us=S.all.get('00000');return [...countyRows,st,us].filter(Boolean)}
 return countyRows;
}
function comparison(){
 if(!S.selected)return;
 const candidates=S.rows.filter(r=>r.id!==S.selected.id&&!S.shortlist.includes(r.id)&&match(r,$('compare-search').value));
 options($('compare-county'),candidates.map(r=>({id:r.id,name:r.n+' ('+r.id+')'})));
 $('compare-add').disabled=!candidates.length||S.shortlist.length>=4;
 $('shortlist').innerHTML=S.shortlist.filter(id=>id!==S.selected.id).map(id=>'<button type="button" data-remove="'+id+'" aria-label="Remove '+esc(S.all.get(id).n)+'">'+esc(S.all.get(id).n)+' ×</button>').join('');
 $('compare-status').textContent='Selected community plus '+S.shortlist.filter(id=>id!==S.selected.id).length+' of 4 additional counties.';
 const rows=comparisonRows(),g=$('compare-group').value;
 const use=keys.filter(k=>g==='all'||metrics[k].group===g);
 const head='<thead><tr><th scope="col">Indicator / vintage</th>'+rows.map(r=>'<th scope="col">'+esc(r.n)+'<br>'+r.id+'</th>').join('')+'</tr></thead>';
 const scoreRows=[['Community need score',r=>fmt(S.scoreMap.get(r.id)?.score,'score')],['Active weight coverage',r=>fmt(S.scoreMap.get(r.id)?.coverage,'pct')],...domains.map((d,i)=>[d.name+' percentile',r=>fmt(S.scoreMap.get(r.id)?.scores[i],'score')])];
 const line=(label,fn)=>'<tr><th scope="row">'+esc(label)+'</th>'+rows.map(r=>'<td>'+fn(r)+'</td>').join('')+'</tr>';
 const body=scoreRows.map(([l,f])=>line(l,r=>esc(f(r)))).join('')+use.map(k=>line(metrics[k].label+' · '+metrics[k].vintage,r=>esc(fmt(val(r,k),metrics[k].kind))+(evidence(r,k)?'<small>'+esc(evidence(r,k))+'</small>':''))).join('');
 $('compare-table').innerHTML=head+'<tbody>'+body+'</tbody>';
}
function report(){
 const r=S.selected;if(!r)return;const s=S.scoreMap.get(r.id),w=effectiveWeights();
 const sectionRows=Object.entries(groups).map(([g,label])=>'<tr><th colspan="4" scope="colgroup">'+esc(label)+'</th></tr>'+keys.filter(k=>metrics[k].group===g).map(k=>'<tr><th scope="row">'+esc(metrics[k].label)+'</th><td>'+esc(fmt(val(r,k),metrics[k].kind))+'</td><td>'+esc(metrics[k].vintage)+'</td><td>'+esc(evidence(r,k)||'')+'</td></tr>').join('')).join('');
 $('report-summary').innerHTML='<h3>'+esc(r.n)+' · FIPS '+r.id+'</h3><div class="ci-report-stats">'+metricCard(r,'population')+metricCard(r,'poverty')+card('Community need score',fmt(s.score,'score'),fmt(s.coverage,'pct')+' active weight coverage')+'</div><h3>Needs assessment weights and domain scores</h3><div class="ec-table-wrap"><table><thead><tr><th scope="col">Domain</th><th scope="col">Normalized weight</th><th scope="col">Need percentile</th></tr></thead><tbody>'+domains.map((d,i)=>'<tr><th scope="row">'+esc(d.name)+'</th><td>'+w[i].toFixed(1)+'%</td><td>'+fmt(s.scores[i],'score')+'</td></tr>').join('')+'</tbody></table></div><h3>Community indicators</h3><div class="ec-table-wrap"><table><thead><tr><th scope="col">Indicator</th><th scope="col">Value</th><th scope="col">Vintage</th><th scope="col">Uncertainty</th></tr></thead><tbody>'+sectionRows+'</tbody></table></div><h3>Comparison context</h3><p class="ec-muted">'+esc(comparisonRows().map(x=>x.n+' ('+x.id+')').join(' · '))+'</p><p class="ec-muted">Download the full comparison CSV for all selected geographies. Data snapshot: '+esc(S.manifest.snapshot)+'.</p>';
}
function render(){
 $('results').hidden=!S.selected;
 $('status').textContent=S.selected?geography().length.toLocaleString()+' matching communities. '+S.rows.length.toLocaleString()+' nationwide county equivalents.':'No communities match your filters. Change the state or search terms.';
 if(!S.selected)return;S.shortlist=S.shortlist.filter(id=>id!==S.selected.id);selected();rankings();comparison();report();
}
function add(id){if(id&&S.all.has(id)&&!id.endsWith('000')&&id!==S.selected?.id&&!S.shortlist.includes(id)&&S.shortlist.length<4){S.shortlist.push(id);render()}}
function csvCell(v){
 if(v===null||v===undefined)return '';
 let s=typeof v==='number'?String(v):String(v);if(typeof v!=='number'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';
}
function csvText(rows){return rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'}
function download(name,rows){const url=URL.createObjectURL(new Blob(['\uFEFF'+csvText(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const indicatorsHeader=['fips','geography','category','indicator','value','unit','source_vintage','source_fields','uncertainty','notes'];
function indicatorRows(rows){
 return rows.flatMap(r=>keys.map(k=>{const m=metrics[k];return [r.id,r.n,groups[m.group],m.label,val(r,k),m.kind==='pct'?'percent':m.kind==='usd'?'USD':m.kind==='decimal'?'years':'count',m.vintage,m.source,evidence(r,k),m.note]}));
}
function scoreRows(rows){
 const w=effectiveWeights();
 return rows.flatMap(r=>{const s=S.scoreMap.get(r.id);return s?[
 [r.id,r.n,'Needs assessment','Overall community need score',s.score,'0–100','County midrank percentiles','Weighted active domains',null,'No score if an active domain is missing.'],
 [r.id,r.n,'Needs assessment','Active weight coverage',s.coverage,'percent','County midrank percentiles','Available active weight / total active weight',null,''],
 ...domains.flatMap((d,i)=>[[r.id,r.n,'Needs assessment',d.name+' need percentile',s.scores[i],'0–100','County midrank percentiles',d.keys.map(k=>metrics[k].source).join('; '),null,d.description],[r.id,r.n,'Needs assessment',d.name+' normalized weight',w[i],'percent','User-selected weights','Raw weight '+S.weights[i],null,'']])
 ]:[]});
}
function exportProfile(rows,name){download(name,[indicatorsHeader,...indicatorRows(rows),...scoreRows(rows)])}
function exportRank(){
 const w=effectiveWeights();
 const head=['fips','community','need_score','active_weight_coverage_percent','population','poverty_percent','rent_cost_burden_percent',...domains.flatMap(d=>[d.name+' percentile',d.name+' normalized weight percent'])];
 const rows=S.filtered.map(({id,r,s})=>[id,r.n,s.score,s.coverage,val(r,'population'),val(r,'poverty'),val(r,'rentburden'),...domains.flatMap((d,i)=>[s.scores[i],w[i]])]);
 download('community-needs-ranking.csv',[head,...rows]);
}
function events(){
 $('state').addEventListener('change',()=>{S.page=0;refreshCounty();render()});
 $('search').addEventListener('input',()=>{S.page=0;refreshCounty();render()});
 $('county').addEventListener('change',()=>{S.selected=S.all.get($('county').value)||null;render()});
 $('reset').addEventListener('click',()=>{if(!S.started)return;$('state').value='all';$('search').value='';$('compare-search').value='';$('preset').value='balanced';$('sort').value='score';$('compare-group').value='all';$('benchmarks').checked=true;S.weights=[...presets.balanced];S.shortlist=[];S.page=0;refreshCounty('48061');renderWeights();compute();render()});
 $('preset').addEventListener('change',()=>{const p=presets[$('preset').value];if(p){S.weights=[...p];S.page=0;renderWeights();compute();render()}});
 $('weight-reset').addEventListener('click',()=>{$('preset').value='balanced';S.weights=[...presets.balanced];S.page=0;renderWeights();compute();render()});
 $('weights').addEventListener('input',e=>{if(e.target.matches('[data-weight]')){S.weights[Number(e.target.dataset.weight)]=Number(e.target.value);$('preset').value='custom';S.page=0;updateWeights();compute();render()}});
 $('sort').addEventListener('change',()=>{S.page=0;rankings()});
 $('prev').addEventListener('click',()=>{S.page=Math.max(0,S.page-1);rankings()});
 $('next').addEventListener('click',()=>{S.page++;rankings()});
 $('rankings').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.add)add(b.dataset.add);if(b.dataset.select&&S.all.has(b.dataset.select)){const id=b.dataset.select;$('county').value=id;S.selected=S.all.get(id);render()}});
 $('compare-search').addEventListener('input',comparison);
 $('compare-add').addEventListener('click',()=>add($('compare-county').value));
 $('shortlist').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(b){S.shortlist=S.shortlist.filter(id=>id!==b.dataset.remove);render()}});
 $('compare-group').addEventListener('change',comparison);$('benchmarks').addEventListener('change',()=>{comparison();report()});
 $('export-profile').addEventListener('click',()=>exportProfile([S.selected],'community-profile-'+S.selected.id+'.csv'));
 $('export-rank').addEventListener('click',exportRank);
 $('export-compare').addEventListener('click',()=>exportProfile(comparisonRows(),'community-comparison.csv'));
 $('report-export').addEventListener('click',()=>exportProfile(comparisonRows(),'community-report-'+S.selected.id+'.csv'));
 $('print').addEventListener('click',()=>window.print());
 $('retry').addEventListener('click',init);
}
async function init(){
 $('error').hidden=true;$('retry').hidden=true;$('status').textContent='Loading verified nationwide county data…';
 try{
  const [econ,manifest,...payload]=await Promise.all([read('../economic/data/manifest.json.gz',true),read('data/manifest.json'),...Array.from({length:6},(_,i)=>read('../economic/data/region-'+i+'.json.gz',true)),...Array.from({length:6},(_,i)=>read('data/region-'+i+'.json.gz',true))]);
  if(manifest.version!=='1.0'||manifest.geographies!==econ.catalog.length||manifest.counties!==econ.catalog.filter(c=>!c.id.endsWith('000')).length)throw Error('Data catalog version or coverage mismatch.');
  S.econ=econ;S.manifest=manifest;S.all=merge(Object.assign({},...payload.slice(0,6)),Object.assign({},...payload.slice(6)),econ.catalog);
  S.rows=[...S.all.values()].filter(r=>!r.id.endsWith('000')).sort((a,b)=>a.n.localeCompare(b.n));S.percentiles=buildPercentiles(S.rows);compute();
  const states=[...S.all.values()].filter(r=>r.id!=='00000'&&r.id.endsWith('000')).sort((a,b)=>a.n.localeCompare(b.n));
  options($('state'),[{id:'all',name:'All states and D.C.'},...states.map(r=>({id:r.id,name:r.n}))],'all');
  $('search').disabled=false;refreshCounty('48061');renderWeights();S.started=true;render();
 }catch(e){$('error').hidden=false;$('error').textContent='Unable to load the county snapshot. '+e.message;$('retry').hidden=false;$('status').textContent='Data unavailable.';$('results').hidden=true;}
}
if(typeof module!=='undefined'&&module.exports) module.exports={metrics,domains,presets,percentile,buildPercentiles,evaluate,merge,csvText,ratio,fmt};
if(typeof document!=='undefined'){events();init()}
})();
