'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),z=require('node:zlib');
const {ratio,sum,share,metrics,awardTotal,csvText,schoolCounties,directoryMatch,scopedInstitutions,graduationRows}=require('../../education/education-v1.js');
const load=p=>JSON.parse(p.endsWith('.gz')?z.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p));
const manifest=load('education/data/manifest.json'),cross=load('education/data/crosswalk.json.gz'),catalog=load('economic/data/manifest.json.gz').catalog,ids=new Set(catalog.map(x=>x.id));
assert.equal(Object.keys(manifest.states).length,51);assert.equal(Object.keys(cross.cip).length,1949);assert.equal(Object.keys(cross.soc).length,867);
assert.ok(cross.cip['51.3801'][1].includes('29-1141'));
const edge=load('education/data/edge-counties-2526.json.gz');assert.equal(edge.version,'2025-26');assert.equal(Object.keys(edge.schools).length,98998);assert.equal(Object.keys(edge.districts).length,19247);
const metricsCounts={schools:0,districts:0,private:0,colleges:0,finance:0};
for(const s of Object.keys(manifest.states)){
 const d=load('education/data/state-'+s+'.json.gz');assert.equal(d.acgr.length,12);assert.ok(d.acgr.every(v=>v===null||v>=0&&v<=100));
 for(const k of Object.keys(metricsCounts)){const r=d[k];assert.equal(r.length,manifest.counts[s][k]);assert.equal(new Set(r.map(x=>x[0])).size,r.length);metricsCounts[k]+=r.length;}
 assert.ok(d.schools.length&&d.districts.length, 'Missing CCD coverage '+s);
 assert.ok(Number.isFinite(d.acgr[11]),'Missing 2022–23 state graduation '+s);
 const byDistrict=schoolCounties(d.schools,edge);
 for(const kind of ['schools','districts']){
  const mapped=d[kind].filter(r=>edge[kind][r[0]]);
  assert.equal(mapped.length,edge.counts[s][kind].matched);assert.equal(d[kind].length,edge.counts[s][kind].total);
  for(const r of mapped){assert.ok(ids.has(edge[kind][r[0]])&&edge[kind][r[0]].startsWith(s));assert.ok(directoryMatch(kind,r,edge[kind][r[0]],edge,byDistrict))}
 }
 for(const r of [...d.private,...d.colleges])assert.ok(r[3]===null||ids.has(r[3])&&r[3].startsWith(s));
 for(const r of d.colleges)assert.ok(r[6]===null&&r[7]===null||r[6]>0&&r[7]>=0&&r[7]<=r[6]);
 assert.equal(Object.values(d.programs).reduce((a,v)=>a+awardTotal(v,'all'),0),d.awards);
 assert.equal(Object.entries(d.programs).filter(([k])=>!cross.cip[k]).reduce((a,[k,v])=>a+awardTotal(v,'all'),0),d.unmatchedAwards);
 const countySums={};
 for(const [county,programs] of Object.entries(d.countyPrograms)){
  assert.ok(ids.has(county)&&county.startsWith(s));
  for(const [cip,levels] of Object.entries(programs))for(const [level,count] of Object.entries(levels)){
   assert.ok(Number.isInteger(count)&&count>0);
   (countySums[cip]??={})[level]=(countySums[cip][level]??0)+count;
  }
 }
 for(const [cip,levels] of Object.entries(countySums))for(const [level,count] of Object.entries(levels))assert.ok(count<=d.programs[cip][level]);
 for(const [k,v] of Object.entries(d.programs)){assert.match(k,/^\d{2}\.\d{4}$/);assert.ok(Object.values(v).every(x=>Number.isInteger(x)&&x>0))}
}
assert.deepEqual(metricsCounts,{schools:99004,districts:19255,private:22510,colleges:5781,finance:14075});
assert.equal(manifest.version,'1.1');
 assert.equal(manifest.usAcgr[11],null);
 assert.equal(Object.values(manifest.counts).reduce((n,x)=>n+x.collegeCountyEdgeFallback,0),82);
 assert.equal(Object.values(manifest.counts).reduce((n,x)=>n+x.collegeCountyUnmatched,0),1);
 const tx=load('education/data/state-48.json.gz');assert.ok(tx.schools.some(x=>x[0]==='480000101146'));assert.ok(tx.colleges.some(x=>x[0]==='222178'&&x[3]==='48441'));assert.equal(tx.programs['51.3801']['5'],12392);assert.equal(tx.countyPrograms['48061']['51.3801']['3'],24);assert.equal(tx.acgr[11],90.3);
const txBy=schoolCounties(tx.schools,edge);
assert.equal(tx.schools.filter(r=>directoryMatch('schools',r,'48061',edge,txBy)).length,167);
assert.ok(tx.schools.some(r=>r[0]==='480002209256'&&directoryMatch('schools',r,'48061',edge,txBy)));
assert.ok(!tx.schools.some(r=>r[0]==='480000101146'&&directoryMatch('schools',r,'48061',edge,txBy)));
assert.ok(tx.schools.some(r=>r[0]==='480000101146'&&directoryMatch('schools',r,'48000',edge,txBy)));
for(const kind of ['private','colleges'])assert.ok(tx[kind].filter(r=>directoryMatch(kind,r,'48061',edge,txBy)).every(r=>r[3]==='48061'));
assert.equal(scopedInstitutions('finance',tx.finance,'48061',edge,txBy).length,11);
assert.equal(scopedInstitutions('colleges',tx.colleges,'48061',edge,txBy).length,9);
assert.equal(scopedInstitutions('colleges',tx.colleges,'48001',edge,txBy).length,0);
assert.ok(!scopedInstitutions('finance',tx.finance,'48061',edge,txBy).some(r=>r[0]==='4813200'));
assert.ok(scopedInstitutions('finance',tx.finance,'48000',edge,txBy).some(r=>r[0]==='4813200'));
assert.deepEqual(graduationRows(tx.acgr,manifest.usAcgr)[0],['2022–23',90.3,null]);
assert.equal(graduationRows(tx.acgr,manifest.usAcgr).at(-1)[0],'2011–12');
const exampleMap=new Map([['D',new Set(['48061','48029'])]]);
assert.ok(directoryMatch('districts',['D'],'48061',{districts:{D:'48141'}},exampleMap));assert.ok(!directoryMatch('districts',['D'],'48001',{districts:{D:'48141'}},exampleMap));
const all={};for(let i=0;i<6;i++){const e=load('economic/data/region-'+i+'.json.gz'),c=load('community/data/region-'+i+'.json.gz');for(const id of Object.keys(e)){assert.ok(c[id]);all[id]={a:{...e[id].a,...c[id].a}}}}
assert.equal(Object.keys(all).length,3196);for(const r of Object.values(all)){const a=metrics.slice(1,5).map(m=>m[3](r));if(a.every(Number.isFinite))assert.ok(Math.abs(sum(a)-100)<1e-6)}
assert.equal(ratio(3,0),null);assert.equal(sum([3,null]),null);assert.equal(share({},'B15003',[2]),null);assert.equal(awardTotal({3:2,5:4},'all'),6);assert.equal(awardTotal({5:4},'3'),null);assert.match(csvText([['=SUM(1,2)','a"b']]),/"'=SUM\(1,2\)","a""b"/);
console.log('Education snapshot and calculation tests passed',metricsCounts);
