'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});let errors=[];p.on('pageerror',e=>errors.push(e.message));
 // Stable, deterministic contract tests for live-detail success and failure; real HTTP probe is separate.
 let liveRequests=[],failLive=false;
 await p.route('https://api.usaspending.gov/api/v2/search/**',async route=>{const req=route.request(),body=req.postDataJSON();liveRequests.push(body);
 if(failLive){await route.fulfill({status:503,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});return;}
 let rows=req.url().includes('spending_over_time')?[{time_period:{fiscal_year:'2026'},aggregated_amount:12345}]:req.url().includes('spending_by_award')?[{'Award ID':'TEST-ONLY','Recipient Name':'Mock Recipient','Awarding Agency':'Mock Agency','Award Amount':1000,'CFDA Number':'84.010',generated_internal_id:'MOCK'}]:[{name:'Mock result',code:'84.010',amount:1000}];
 await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({results:rows})})});
 await p.goto(process.env.FUNDING_URL||'http://localhost:8765/funding/',{waitUntil:'domcontentloaded'});
 await p.locator('#fi-results').waitFor({state:'visible',timeout:60000});if(await p.locator('#cookie-decline').isVisible())await p.locator('#cookie-decline').click();
 await p.locator('#fi-geo-note').filter({hasText:'Cameron County'}).waitFor();
 await p.locator('#fi-context .ec-metric').first().locator('strong').filter({hasNotText:'N/A'}).waitFor();
 let orig=await p.locator('#fi-geo-metrics').innerText();await p.locator('#fi-geo-search').fill('48215');
 await p.locator('#fi-geo-note').filter({hasText:'Hidalgo County'}).waitFor();assert.notEqual(await p.locator('#fi-geo-metrics').innerText(),orig);
 assert.match(await p.locator('#fi-context').innerText(),/ACS 2020/);let place=await p.locator('#fi-geo-table').innerText();
 await p.locator('#fi-scope').selectOption('recipient_location');assert.notEqual(await p.locator('#fi-geo-table').innerText(),place);
 await p.locator('#fi-geo-search').fill('not a real county 99999');assert.match(await p.locator('#fi-geo-note').innerText(),/No geography/);
 await p.locator('#fi-geo-search').fill('48215');await p.locator('#fi-geo-note').filter({hasText:'Hidalgo'}).waitFor();
 await p.locator('#fi-search').fill('no possible opportunity 000111999');assert.match(await p.locator('#fi-opp-note').innerText(),/^0 of/);
 await p.locator('#fi-reset-opps').click();await p.locator('#fi-status-filter').selectOption('posted');assert.match(await p.locator('#fi-opp-table').innerText(),/posted/);
 await p.locator('#fi-opp-table [data-review]').first().click();assert.match(await p.locator('#fi-detail').innerText(),/Eligibility/);
 await p.locator('#fi-geo-check').selectOption('0');assert.match(await p.locator('#fi-score-result').innerText(),/Geographic requirement not met|category not listed/);
 await p.locator('#fi-weight-0').fill('25');assert.match(await p.locator('#fi-score-result').innerText(),/Weights must total 100/);
 await p.locator('#fi-reset-weights').click();
 await p.locator('#fi-history-aln').fill('84.010');await p.locator('#fi-recipient-type').selectOption('local_government');await p.locator('#fi-live').click();await p.locator('#fi-live-status').filter({hasText:'5 of 5'}).waitFor();
 assert.equal(liveRequests.length,5);assert.ok(liveRequests.every(x=>x.filters.recipient_locations[0].county==='215'&&x.filters.program_numbers[0]==='84.010'&&x.filters.recipient_type_names[0]==='local_government'));
 assert.match(await p.locator('#fi-live-result').innerText(),/Mock Recipient/);
 for(const [id,pattern] of [['export-opps',/Opportunity ID/],['export-geo',/48215/],['export-score',/Eligibility screen|Gate/],['export-trend',/Fiscal year/],['export-live',/Mock Recipient/],['export-programs',/Grants.gov extract/],['export-calendar',/Deadline/],['export-report',/STRATEGIC|Strategic funding report/]]){
   const event=p.waitForEvent('download');await p.locator('#fi-'+id).click();const d=await event;const data=fs.readFileSync(await d.path(),'utf8');assert.match(data,pattern,id);
 }
 await p.locator('#fi-year').selectOption(String(Number(await p.locator('#fi-year').inputValue())-1));assert.match(await p.locator('#fi-live-status').innerText(),/Selection changed/);assert.equal(await p.locator('#fi-export-live').isDisabled(),true);
 failLive=true;await p.locator('#fi-live').click();await p.locator('#fi-live-status').filter({hasText:'0 of 5'}).waitFor();assert.match(await p.locator('#fi-live-result').innerText(),/Request unavailable/);assert.equal(await p.locator('#fi-export-live').isDisabled(),true);
 await p.locator('#fi-program-search').fill('84.');assert.match(await p.locator('#fi-program-table').innerText(),/84\./);
 await p.locator('.ab-tool-nav a[href="#fi-history"]').click();await p.waitForFunction(()=>{const nav=document.querySelector('.ab-tool-nav').getBoundingClientRect(),s=document.querySelector('#fi-history').getBoundingClientRect();return s.top>=nav.bottom-4&&s.top<nav.bottom+55},{},{timeout:6000});
 assert.ok(await p.evaluate(()=>Math.abs(document.querySelector('.ab-tool-nav').getBoundingClientRect().top-document.querySelector('.navbar').getBoundingClientRect().bottom)<5));
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(250);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 assert.deepEqual(errors,[]);console.log('Funding browser tests passed (mocked live API; real responses validated separately)');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
