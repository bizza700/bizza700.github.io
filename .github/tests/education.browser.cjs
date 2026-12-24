'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const base=process.env.EDUCATION_URL||'http://localhost:8765/education/';
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.locator('#ei-results').waitFor({state:'visible',timeout:60000});
 if(await p.locator('#cookie-decline').isVisible())await p.locator('#cookie-decline').click();
 assert.match(await p.locator('#ei-title').innerText(),/Cameron County/);
 assert.match(await p.locator('#ei-labor').innerText(),/State employment/);
 assert.match(await p.locator('#ei-attainment-scope').innerText(),/Cameron County/);
 assert.match(await p.locator('#ei-access-scope').innerText(),/Cameron County/);
 assert.match(await p.locator('#ei-finance-scope').innerText(),/Cameron County.*11 reporting districts/);
 assert.match(await p.locator('#ei-college-scope').innerText(),/Cameron County.*9 institutions/);
 assert.match(await p.locator('#ei-acgr-scope').innerText(),/State: Texas.*United States/);
 assert.equal(await p.locator('#ei-acgr tbody tr:first-child td:first-child').innerText(),'2022–23');assert.match(await p.locator('#ei-acgr tbody tr:first-child').innerText(),/90.3%.*N\/A.*EDFacts/s);
 assert.equal(await p.locator('#ei-acgr tbody tr:last-child td:first-child').innerText(),'2011–12');
 assert.match(await p.locator('#ei-alignment-scope').innerText(),/County: Cameron County.*State: Texas.*National: United States/);
 assert.match(await p.locator('#ei-programs thead').innerText(),/Cameron County.*awards/s);
 assert.match(await p.locator('#ei-programs tbody tr').filter({hasText:'51.3801'}).innerText(),/24/);
 const attainment=await p.locator('#ei-attain-bars').innerText(),access=await p.locator('#ei-access-facts').innerText(),labor=await p.locator('#ei-labor').innerText(),programs=await p.locator('#ei-programs').innerText();
 assert.match(await p.locator('#ei-programs').innerText(),/51\.3801/);
 await p.locator('#ei-geosearch').fill('no county 123');assert.equal(await p.locator('#ei-results').isVisible(),false);
 await p.locator('#ei-geosearch').fill('48061');assert.match(await p.locator('#ei-title').innerText(),/Cameron County/);
 // Directory inherits the main geography for every kind, with no scope toggle.
 assert.match(await p.locator('#ei-directory-note').innerText(),/Cameron County.*167 matching records/);
 assert.ok((await p.locator('#ei-directory tbody tr td:last-child').allTextContents()).every(x=>x==='48061'));
 await p.locator('#ei-kind').selectOption('districts');assert.match(await p.locator('#ei-directory-note').innerText(),/Cameron County/);assert.ok((await p.locator('#ei-directory tbody tr').allTextContents()).every(x=>x.includes('48061')));
 for(const kind of ['private','colleges']){await p.locator('#ei-kind').selectOption(kind);assert.match(await p.locator('#ei-directory-note').innerText(),/Cameron County/);assert.ok((await p.locator('#ei-directory tbody tr td:nth-child(4)').allTextContents()).every(x=>x==='48061'))}
 await p.locator('#ei-kind').selectOption('schools');
 await p.locator('#ei-geosearch').fill('48029');assert.match(await p.locator('#ei-directory-note').innerText(),/Bexar County/);
 assert.ok((await p.locator('#ei-directory tbody tr td:last-child').allTextContents()).every(x=>x==='48029'));
 assert.match(await p.locator('#ei-attainment-scope').innerText(),/Bexar County/);assert.notEqual(await p.locator('#ei-attain-bars').innerText(),attainment);
 assert.match(await p.locator('#ei-access-scope').innerText(),/Bexar County/);assert.notEqual(await p.locator('#ei-access-facts').innerText(),access);
 assert.match(await p.locator('#ei-alignment-scope').innerText(),/Bexar County/);assert.equal(await p.locator('#ei-labor').innerText(),labor);assert.notEqual(await p.locator('#ei-programs').innerText(),programs);
 assert.match(await p.locator('#ei-finance-scope').innerText(),/Bexar County/);assert.match(await p.locator('#ei-college-scope').innerText(),/Bexar County/);
 await p.locator('#ei-finance-search').fill('4811680');assert.equal(await p.locator('#ei-finance-district option').count(),0);
 await p.locator('#ei-college-search').fill('227377');assert.equal(await p.locator('#ei-college option').count(),0);
 await p.locator('#ei-geosearch').fill('48061');
 await p.locator('#ei-directory-search').fill('Crosbyton');assert.match(await p.locator('#ei-directory-note').innerText(),/0 matching records/);
 await p.locator('#ei-directory-search').fill('BRYSS ACADEMY');assert.match(await p.locator('#ei-directory').innerText(),/480002209256/);
 await p.locator('#ei-finance-search').fill('4813200');assert.equal(await p.locator('#ei-finance-district option').count(),0);
 await p.locator('#ei-finance-search').fill('4822530');assert.match(await p.locator('#ei-finance-facts').innerText(),/16,780/);
 await p.locator('#ei-college-search').fill('222178');assert.equal(await p.locator('#ei-college option').count(),0);
 await p.locator('#ei-college-search').fill('227377');assert.match(await p.locator('#ei-college-facts').innerText(),/29.8%/);
 await p.locator('#ei-soc-search').fill('29-1141');assert.match(await p.locator('#ei-programs').innerText(),/51\.3801/);
 await p.locator('#ei-award').selectOption('5');assert.match(await p.locator('#ei-programs tbody tr').filter({hasText:'51.3801'}).innerText(),/12,392/);
 await p.locator('#ei-compare-search').fill('48029');assert.match(await p.locator('#ei-comparison').innerText(),/Bexar County/);
 for(const [id,need] of [['profile-export','48061'],['directory-export','480002209256'],['alignment-export','51.3801'],['compare-export','Bexar'],['report-export','DISTRICT FINANCE']]){
  const event=p.waitForEvent('download');await p.locator('#ei-'+id).click();const d=await event;const contents=fs.readFileSync(await d.path(),'utf8');assert.match(contents,new RegExp(need.replace('.','\\.')));
  if(id==='alignment-export'){assert.match(contents,/county_first_major_awards_2024_25/);assert.match(contents,/48061/);}
  if(id==='report-export'){assert.ok(contents.indexOf('2022–23')<contents.indexOf('2021–22'));assert.match(contents,/EDFacts FS150/);}

 }
 await p.locator('.ab-tool-nav a[href="#ei-alignment"]').click();await p.waitForFunction(()=>{const nav=document.querySelector('.ab-tool-nav').getBoundingClientRect(),section=document.querySelector('#ei-alignment').getBoundingClientRect();return section.top>=nav.bottom-4&&section.top<nav.bottom+50},{},{timeout:5000});
 const pos=await p.evaluate(()=>({nav:document.querySelector('.ab-tool-nav').getBoundingClientRect().top,head:document.querySelector('.navbar').getBoundingClientRect().bottom,section:document.querySelector('#ei-alignment').getBoundingClientRect().top,bottom:document.querySelector('.ab-tool-nav').getBoundingClientRect().bottom}));
 assert.ok(Math.abs(pos.nav-pos.head)<4,JSON.stringify(pos));assert.ok(pos.section>=pos.bottom-4,JSON.stringify(pos));
 await p.locator('#ei-geosearch').fill('48000');assert.match(await p.locator('#ei-directory-note').innerText(),/Texas/);
 await p.locator('#ei-directory-search').fill('Crosbyton');assert.match(await p.locator('#ei-directory').innerText(),/480000101146/);
 assert.match(await p.locator('#ei-finance-scope').innerText(),/State: Texas.*1,048 reporting districts|State: Texas.*1048 reporting districts/);
 await p.locator('#ei-finance-search').fill('4813200');assert.match(await p.locator('#ei-finance-facts').innerText(),/17,963/);
 await p.locator('#ei-college-search').fill('222178');assert.match(await p.locator('#ei-college-facts').innerText(),/59.0%/);
 await p.locator('#ei-state').selectOption('06');await p.locator('#ei-title').filter({hasText:'California'}).waitFor();assert.match(await p.locator('#ei-alignment-note').innerText(),/California/);
 await p.locator('#ei-reset').click();await p.locator('#ei-title').filter({hasText:'Cameron County'}).waitFor();
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(150);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 assert.deepEqual(errors,[]);console.log('Education browser tests passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
