'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),F=require('../../funding/funding-v1.js');
const read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
const g=read('funding/data/opportunities.json.gz'),h=read('funding/data/history.json.gz'),econ=read('economic/data/manifest.json.gz');
assert.equal(g.count,g.records.length);assert.equal(new Set(g.records.map(r=>r.id)).size,g.count);assert.ok(g.detailCount/g.count>.9);
assert.ok(g.records.every(r=>r.title&&r.number&&['forecasted','posted'].includes(r.status)));
assert.ok(g.records.some(r=>r.status==='posted')&&g.records.some(r=>r.status==='forecasted'));
assert.equal(h.years.length,5);assert.deepEqual(h.awardTypeCodes,['02','03','04','05','F001','F002']);
for(const scope of ['place_of_performance','recipient_location']){
 assert.ok(Object.keys(h.records[scope]).length>3100);assert.ok(h.years.every(y=>Number.isFinite(h.records[scope]['00000'][y])));
 assert.ok(h.years.every(y=>Number.isFinite(h.records[scope]['48215'][y])));
 assert.ok(Object.keys(h.records[scope]).every(k=>econ.catalog.some(r=>r.id===k)));
}
const programs=read('funding/data/programs.json.gz');assert.equal(Object.keys(programs.programs).length,programs.count);assert.ok(programs.count>2000);assert.ok(programs.programs['84.010']);
assert.notDeepEqual(h.records.place_of_performance['48215'],h.records.recipient_location['48215']);
assert.deepEqual(F.location('48215'),{country:'USA',state:'TX',county:'215'});
assert.deepEqual(F.location('48000'),{country:'USA',state:'TX'});assert.deepEqual(F.location('00000'),{country:'USA'});
assert.deepEqual(F.liveFilters('48215','recipient_location',2026,'Department of Education','84.010','small_business'),{time_period:[{start_date:'2025-10-01',end_date:'2026-09-30'}],award_type_codes:['02','03','04','05','F001','F002'],recipient_locations:[{country:'USA',state:'TX',county:'215'}],agencies:[{type:'awarding',tier:'toptier',name:'Department of Education'}],program_numbers:['84.010'],recipient_type_names:['small_business']});
const day='2026-12-24',o={id:'1',title:'School grant',number:'NOFO-1',agency:'Dept of Education',agencyCode:'ED',status:'posted',posted:'2026-12-01',close:'2027-01-01',categories:['ED'],applicants:['05'],floor:1000,ceiling:10000,instruments:['G'],alns:['84.010']};
const b={...o,id:'2',title:'Forecast',status:'forecasted',estimatedClose:'2027-02-01',close:null,applicants:['99'],ceiling:null};const c={...o,id:'3',title:'Closed date',close:'2026-12-01',ceiling:0};const d={...o,id:'4',title:'Undated',close:null,ceiling:null};
assert.deepEqual(F.queryRows([o,b,c,d],{status:'upcoming',sort:'deadline'},day).map(r=>r.id),['1','4']);
assert.deepEqual(F.queryRows([o,b,c,d],{applicant:'12',sort:'deadline'},day).map(r=>r.id),['2']);
assert.deepEqual(F.queryRows([o,b,c,d],{search:'84.010 school',min:'5000'},day).map(r=>r.id),['1']);
assert.deepEqual(F.calendar([o,b,c,d],'30',day).rows.map(x=>x.id),['1','4']);
let answers={org:'05',priority:'ED',request:'4000',geo:'1',need:'1',ready:'1',other:'1'};
assert.equal(F.assess(o,answers,F.defaults,day).score,100);
assert.equal(F.assess(o,{...answers,org:'23'},F.defaults,day).blocked,true);
assert.equal(F.assess(o,{...answers,geo:'0'},F.defaults,day).score,null);
assert.equal(F.assess(o,{...answers,other:'0'},F.defaults,day).score,null);
assert.equal(F.assess(c,answers,F.defaults,day).blocked,true);
assert.equal(F.assess(o,{org:'05'},F.defaults,day).coverage,30);
assert.equal(F.assess(o,answers,[20,20,20,20,5,5],day).score,null);
assert.match(F.csv([['=2+2','"quote"',-8]]),/"'=2\+2","""quote""","-8"/);
console.log('Funding data and model tests passed: '+g.count+' opportunities; '+h.years.join(', ')+'; '+econ.catalog.length+' catalog geographies');

// v1.1 preliminary matching and exact official ALN joins.
const p={org:'05',priority:'ED',request:'4000',project:'school'};
const candidates=F.preliminary([o,b,c,d,{...o,id:'5',applicants:['23']},{...o,id:'6',ceiling:3000}],p,day);
assert.deepEqual(candidates.map(m=>m.r.id),['1','4','2']);
assert.ok(candidates.every(m=>m.unknown.some(v=>v.includes('Geographic'))));
assert.equal(F.preliminary([o],{},day).length,0);
assert.equal(F.preliminary([{...o,instruments:['PC']}],p,day).length,0);
assert.deepEqual(F.queryRows([o,{...o,id:'99',title:'84.010 mentioned but not linked',alns:['84.011']}],{search:'84.010'},day).map(r=>r.id),['1']);
const catalog=F.joinedPrograms({'84.010':'Historical title','84.002':'Reference only'},{'84.010':{title:'Official title',status:'Active'},'84.099':{title:'Inactive official',status:'Inactive'}},[o,{...o,id:'2',alns:['84.010','84.010','84.011']}]);
assert.equal(catalog.find(x=>x.key==='84.010').name,'Official title');
assert.equal(catalog.find(x=>x.key==='84.010').posted,2);
assert.equal(catalog.find(x=>x.key==='84.002').official,null);
assert.equal(catalog.find(x=>x.key==='84.099').official.status,'Inactive');
assert.equal(F.assess(o,{...answers,match:'0'},F.defaults,day).blocked,true);
assert.equal(F.assess(o,{...answers,registration:'0'},F.defaults,day).score,null);
assert.equal(F.assess(o,{...answers,deadlineCheck:''},F.defaults,day).gate,'Mandatory checks incomplete');
const samFile='funding/data/sam-listings.json.gz';
if(!process.argv.includes('--core')&&fs.existsSync(samFile)){
 const sam=read(samFile), listings=Object.values(sam.listings);
 assert.equal(sam.source,'https://api.sam.gov/assistance-listings/v1/search');
 assert.equal(sam.statusFilter,'All');
 assert.ok(sam.count>=1000);assert.equal(sam.count,listings.length);assert.equal(sam.activeCount+sam.inactiveCount,sam.count);
 assert.ok(listings.every(x=>/^\d{2}\.[A-Z0-9]{3}$/.test(x.aln)&&sam.listings[x.aln]===x&&x.title&&['Active','Inactive'].includes(x.status)));
 assert.equal(listings.filter(x=>x.status==='Active').length,sam.activeCount);
 console.log('Official SAM.gov snapshot: '+sam.count+' listings; '+listings.filter(x=>Object.hasOwn(programs.programs,x.aln)).length+' USAspending reference overlaps; '+new Set(g.records.flatMap(x=>x.alns||[]).filter(x=>Object.hasOwn(sam.listings,x))).size+' opportunity ALN overlaps');
}
const checkpoint='.github/funding-sam-progress.json.gz';
if(!process.argv.includes('--core')&&fs.existsSync(checkpoint)){
 const stage=read(checkpoint), b=stage.batch;
 assert.ok(Number.isInteger(stage.requests)&&stage.requests>=0&&stage.requests<=100);
 if(b){
   const keys=Object.keys(b.rows);
   assert.ok(b.done>0&&b.done<b.pages&&keys.length<=b.count);
   assert.ok(keys.every(k=>/^\d{2}\.[A-Z0-9]{3}$/.test(k)&&b.rows[k].aln===k&&b.rows[k].title&&['Active','Inactive'].includes(b.rows[k].status)));
   console.log('Staged official SAM.gov coverage: '+keys.length+'/'+b.count+'; '+keys.filter(k=>Object.hasOwn(programs.programs,k)).length+' USAspending reference overlaps; '+new Set(g.records.flatMap(x=>x.alns||[]).filter(k=>Object.hasOwn(b.rows,k))).size+' opportunity ALN overlaps');
 }
}
console.log('Funding v1.1 matching, join, eligibility and fallback tests passed');
