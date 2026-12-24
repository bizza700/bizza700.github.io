'use strict';
// Lightweight real-data DOM adapter for smoke-testing runtime controls without a browser.
// The browser smoke test separately verifies true DOM behavior and layout.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const root=path.join(__dirname,'../..'),html=fs.readFileSync(path.join(root,'community/index.html'),'utf8');
class Element{
 constructor(id){this.id=id;this.value='';this.hidden=false;this.disabled=false;this.checked=false;this.innerHTML='';this.textContent='';this.listeners={}}
 addEventListener(k,f){this.listeners[k]=f}
 replaceChildren(...list){this.options=list;this.value=list[0]?.value||''}
 emit(k,event={target:this}){this.listeners[k]?.(event)}
}
const elements=new Map([...html.matchAll(/id="(ci-[^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
for(let i=0;i<6;i++)elements.set('ci-weight-value-'+i,new Element('ci-weight-value-'+i));
const get=id=>{const el=elements.get('ci-'+id);assert.ok(el,id);return el};
for(const [k,v] of Object.entries({preset:'balanced',sort:'score','compare-group':'all'}))get(k).value=v;
get('benchmarks').checked=true;get('results').hidden=true;
const ctx=vm.createContext({document:{getElementById:id=>elements.get(id)||null},Option:class{constructor(name,value){this.text=name;this.value=value}},
 fetch:async url=>{const p=path.resolve(root,'community',url);try{return new Response(fs.readFileSync(p),{status:200})}catch{return new Response('',{status:404})}},
 Response,Blob,DecompressionStream,TextDecoder,Uint8Array,console,Intl,Number,URL,setTimeout,window:{print(){}}});
vm.runInContext(fs.readFileSync(path.join(root,'community/community-v1.js'),'utf8'),ctx);
(async()=>{
 for(let i=0;i<100&&get('results').hidden&&get('error').hidden;i++)await new Promise(r=>setTimeout(r,50));
 assert.equal(get('error').hidden,true,get('error').textContent);assert.equal(get('results').hidden,false);
 assert.match(get('title').textContent,/Cameron County/);assert.match(get('status').textContent,/3,144/);assert.match(get('metrics').innerHTML,/426,120/);
 get('state').value='48000';get('state').emit('change');get('search').value='48061';get('search').emit('input');assert.match(get('status').textContent,/^1 matching/);
 get('search').value='xyzzy';get('search').emit('input');assert.equal(get('results').hidden,true);
 get('search').value='48061';get('search').emit('input');assert.equal(get('results').hidden,false);
 get('preset').value='housing';get('preset').emit('change');assert.match(get('breakdown').innerHTML,/N\/A/);assert.match(get('breakdown').innerHTML,/80.0%/);
 get('weight-reset').emit('click');assert.match(get('breakdown').innerHTML,/100.0%/);
 get('compare-search').value='48029';get('compare-search').emit('input');get('compare-add').emit('click');assert.match(get('compare-table').innerHTML,/Bexar County/);assert.match(get('compare-table').innerHTML,/United States/);
 get('compare-group').value='housing';get('compare-group').emit('change');assert.match(get('compare-table').innerHTML,/Rent cost burden/);assert.doesNotMatch(get('compare-table').innerHTML,/Median age/);
 get('benchmarks').checked=false;get('benchmarks').emit('change');assert.doesNotMatch(get('compare-table').innerHTML,/United States/);
 get('reset').emit('click');assert.match(get('status').textContent,/3,144 matching/);
 console.log('PASS: real-data runtime initialization, county filtering, empty state, presets, comparison and reset with DOM adapter');
})().catch(e=>{console.error(e);process.exit(1)});
