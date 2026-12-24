const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),vm=require('node:vm');
const dir=path.resolve(__dirname,'../economic');
const read=name=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,'data',name+'.json.gz'))));
const manifest=read('manifest'), records=Object.assign({},...Array.from({length:6},(_,i)=>read('region-'+i)));
const {defs,S,sectorRows,ratio,change,education}=require('../economic/economic-v1.js');
assert.equal(manifest.catalog.length,3196);assert.equal(Object.keys(records).length,3196);
for(const c of manifest.catalog){assert.match(c.id,/^\d{5}$/);assert.equal(records[c.id].n,c.name);assert.equal(c.coverage[0],true)}
const counties=manifest.catalog.filter(c=>!c.id.endsWith('000'));
assert.equal(counties.length,3144);assert.equal(counties.filter(c=>c.coverage[1]).length,3142);assert.equal(counties.filter(c=>c.coverage[2]).length,3091);
assert.equal(records['48061'].a.B19013_001[0],52601);
assert.equal(defs[11][3](records['48061']),17830713000);
assert.equal(defs[7][3](records['48061']),6732);
assert.equal(defs[13][3](records['48061']),42169);
assert.equal(ratio(null,2),null);assert.equal(ratio(1,0),null);assert(Math.abs(change(90,100)+10)<1e-10);
assert.equal(defs[12][3](records['15005']),null);assert.equal(defs[7][3](records['48269']),null);
S.us=records['00000'];const industry=sectorRows(records['48061']).find(x=>x.code==='62');assert(industry.emp===44342&&industry.lq>1);
assert(education(records['48061'])>20&&education(records['48061'])<25);
console.log('PASS: 3,196 records, exact FIPS, source coverage, known county values, unit conversion, missing values, growth, LQ and attainment.');
// Exercise the real browser script against a minimal DOM adapter and actual compressed data.
// This validates event/control wiring and generated results; it is not a visual browser test.
class Element{
 constructor(){this.value='';this.innerHTML='';this.textContent='';this.disabled=false;this.hidden=true;this.listeners={};this.children=[]}
 replaceChildren(...children){this.children=children;this.value=children[0]?.value||''}
 addEventListener(event,fn){this.listeners[event]=fn} click(){this.listeners.click?.();if(this.download)downloads.push(this.download)}
}
const elems=new Map(),downloads=[];const doc={getElementById:id=>{if(!elems.has(id))elems.set(id,new Element());return elems.get(id)},createElement:()=>new Element()};
const context={document:doc,Option:class{constructor(text,value){this.text=text;this.value=value}},fetch:async url=>new Response(fs.readFileSync(path.join(dir,url))),Response,Blob,DecompressionStream,TextDecoder,URL,Intl,console,setTimeout,window:{print(){}}};
vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(dir,'economic-v1.js'),'utf8'),context);
const el=k=>doc.getElementById('ec-'+k), pause=()=>new Promise(r=>setTimeout(r,150));
(async()=>{for(let i=0;i<30&&el('results').hidden;i++)await pause();assert(!el('results').hidden,el('status').textContent);assert.match(el('title').textContent,/Cameron County/);assert.match(el('metrics').innerHTML,/52,601/);for(let i=0;i<20&&!el('comparison').innerHTML;i++)await pause();assert.match(el('col-b').textContent,/Texas/);
el('state').value='all';el('search').value='36061';await el('search').listeners.input();for(let i=0;i<20&&el('results').hidden;i++)await pause();assert.match(el('title').textContent,/New York County/);el('benchmark-type').value='us';await el('benchmark-type').listeners.change();assert.match(el('col-b').textContent,/United States/);
el('sector-search').value='manufacturing';el('sector-search').listeners.input();assert.match(el('industries').innerHTML,/Manufacturing/);assert(!el('industries').innerHTML.includes('Retail trade'));
el('export').listeners.click();el('industry-export').listeners.click();el('compare-export').listeners.click();assert.equal(downloads.length,3);
el('search').value='not-a-county';el('search').listeners.input();assert(el('results').hidden);assert.match(el('status').textContent,/No county matches/);
el('reset').listeners.click();for(let i=0;i<20&&el('results').hidden;i++)await pause();assert.match(el('title').textContent,/Cameron County/);
console.log('PASS: gzip initialization, county search, state/U.S. comparison, sector filter, three exports, empty search and reset (DOM adapter).')})().catch(e=>{console.error(e);process.exitCode=1});
