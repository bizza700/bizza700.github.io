const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const {percentile,evaluate,buildPercentiles,metrics,factors,presets,sectors,ratio,change}=require('../../business-location/business-location-v1.js');
const read=name=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../../economic/data',name+'.json.gz'))));
const manifest=read('manifest');
const data=Object.assign({},...Array.from({length:6},(_,i)=>read('region-'+i)));
assert.deepEqual(Object.keys(data).sort(),manifest.catalog.map(x=>x.id).sort());
assert.equal(new Set(manifest.catalog.map(x=>x.id)).size,3196);
assert.deepEqual(manifest.years,[2020,2021,2022,2023,2024,2025]);
assert.equal(manifest.vintages.cbp,'2023');
const counties=manifest.catalog.filter(x=>!x.id.endsWith('000')).map(x=>({...data[x.id],id:x.id}));
assert.equal(counties.length,3144);
for(const r of counties)assert.match(r.id,/^\d{5}$/);
const us=data['00000'],c=data['48061'];
assert.equal(us.i.all[0],8361342);
assert.equal(metrics.population.get(c),426120);
assert.equal(metrics.establishments.get(c,'44'),1037);
assert.equal(metrics.establishments.get(c,'31'),176);
assert.equal(metrics.annualpay.get(c,'44'),569591000);
assert.equal(metrics.density.get(c,'44'),1037/426120*10000);
assert.equal(ratio(null,1),null);assert.equal(ratio(1,0),null);assert.equal(change(0,5),-100);
assert.equal(metrics.payroll.get({i:{}},'44'),null);
const p=percentile([{id:'a',value:1},{id:'b',value:1},{id:'c',value:3},{id:'d',value:null}]);
assert.equal(p.get('a'),25);assert.equal(p.get('b'),25);assert.equal(p.get('c'),100);assert.equal(p.has('d'),false);
assert.equal(percentile([{id:'a',value:0}]).get('a'),50);
assert.equal(Object.keys(sectors).length,19);
for(const k of Object.keys(sectors)){
 const ps=buildPercentiles(counties,k,us);
 let ranked=0;
 for(const r of counties){
  const low=evaluate(r.id,ps,presets[k],'low'),high=evaluate(r.id,ps,presets[k],'high');
  assert.ok(low.coverage>=0&&low.coverage<=100);
  if(low.score!==null){ranked++;assert.ok(low.score>=0&&low.score<=100);assert.equal(low.coverage,100)}
  else assert.ok(low.coverage<100);
  if(low.scores[3]!==null)assert.ok(Math.abs(low.scores[3]+high.scores[3]-100)<1e-9);
 }
 assert.ok(ranked>0);
 const zero=evaluate('48061',ps,[0,0,0,0,0],'low');
 assert.equal(zero.score,null);assert.equal(zero.coverage,null);
 console.log(k,sectors[k],ranked,'ranked counties');
}
const empty=Object.fromEntries(factors.flatMap(f=>f.keys).map(k=>[k,new Map()]));
empty.population.set('a',50);empty.income.set('a',70);
assert.equal(evaluate('a',empty,[1,0,0,0,0],'low').score,60);
assert.equal(evaluate('a',empty,[1,1,0,0,0],'low').score,null);
assert.equal(evaluate('a',empty,[1,1,0,0,0],'low').coverage,50);
console.log('PASS: nationwide data join, exact sector keys, units, percentiles, scoring coverage, zero weights, and all industry presets.');
