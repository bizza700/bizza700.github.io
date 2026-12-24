'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),z=require('node:zlib');
const {ratio,sum,share,metrics,awardTotal,csvText}=require('../../education/education-v1.js');
const load=p=>JSON.parse(p.endsWith('.gz')?z.gunzipSync(fs.readFileSync(p)):fs.readFileSync(p));
const manifest=load('education/data/manifest.json'),cross=load('education/data/crosswalk.json.gz'),catalog=load('economic/data/manifest.json.gz').catalog,ids=new Set(catalog.map(x=>x.id));
assert.equal(Object.keys(manifest.states).length,51);assert.equal(Object.keys(cross.cip).length,1949);assert.equal(Object.keys(cross.soc).length,867);
assert.ok(cross.cip['51.3801'][1].includes('29-1141'));
const metricsCounts={schools:0,districts:0,private:0,colleges:0,finance:0};
for(const s of Object.keys(manifest.states)){
 const d=load('education/data/state-'+s+'.json.gz');assert.equal(d.acgr.length,11);assert.ok(d.acgr.every(v=>v===null||v>=0&&v<=100));
 for(const k of Object.keys(metricsCounts)){const r=d[k];assert.equal(r.length,manifest.counts[s][k]);assert.equal(new Set(r.map(x=>x[0])).size,r.length);metricsCounts[k]+=r.length;}
 for(const r of [...d.private,...d.colleges])assert.ok(r[3]===null||ids.has(r[3])&&r[3].startsWith(s));
 for(const r of d.colleges)assert.ok(r[6]===null&&r[7]===null||r[6]>0&&r[7]>=0&&r[7]<=r[6]);
 assert.equal(Object.values(d.programs).reduce((a,v)=>a+awardTotal(v,'all'),0),d.awards);
 assert.equal(Object.entries(d.programs).filter(([k])=>!cross.cip[k]).reduce((a,[k,v])=>a+awardTotal(v,'all'),0),d.unmatchedAwards);
 for(const [k,v] of Object.entries(d.programs)){assert.match(k,/^\d{2}\.\d{4}$/);assert.ok(Object.values(v).every(x=>Number.isInteger(x)&&x>0))}
}
assert.deepEqual(metricsCounts,{schools:98286,districts:19091,private:22510,colleges:5857,finance:14085});
const tx=load('education/data/state-48.json.gz');assert.ok(tx.schools.some(x=>x[0]==='480000101146'));assert.ok(tx.colleges.some(x=>x[0]==='222178'&&x[3]==='48441'));assert.ok(tx.programs['51.3801']['5']>0);assert.equal(tx.acgr[10],90);
const all={};for(let i=0;i<6;i++){const e=load('economic/data/region-'+i+'.json.gz'),c=load('community/data/region-'+i+'.json.gz');for(const id of Object.keys(e)){assert.ok(c[id]);all[id]={a:{...e[id].a,...c[id].a}}}}
assert.equal(Object.keys(all).length,3196);for(const r of Object.values(all)){const a=metrics.slice(1,5).map(m=>m[3](r));if(a.every(Number.isFinite))assert.ok(Math.abs(sum(a)-100)<1e-6)}
assert.equal(ratio(3,0),null);assert.equal(sum([3,null]),null);assert.equal(share({},'B15003',[2]),null);assert.equal(awardTotal({3:2,5:4},'all'),6);assert.equal(awardTotal({5:4},'3'),null);assert.match(csvText([['=SUM(1,2)','a"b']]),/"'=SUM\(1,2\)","a""b"/);
console.log('Education snapshot and calculation tests passed',metricsCounts);
