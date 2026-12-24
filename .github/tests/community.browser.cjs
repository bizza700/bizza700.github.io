'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const base=process.env.COMMUNITY_URL||'http://localhost:8765/community/';
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.locator('#ci-results').waitFor({state:'visible',timeout:60000});
 if(await page.locator('#cookie-decline').isVisible())await page.locator('#cookie-decline').click();
 assert.match(await page.locator('#ci-title').innerText(),/Cameron County/);
 assert.match(await page.locator('#ci-status').innerText(),/3,144/);
 assert.match(await page.locator('#ci-metrics').innerText(),/426,120/);
 assert.match(await page.locator('#ci-health-facts').innerText(),/35.9%/);
 assert.match(await page.locator('#ci-basic').innerText(),/N\/A/);
 // Verify sticky nav and anchor offsets, using corporate header.
 await page.locator('.ab-tool-nav a[href="#ci-housing"]').click();await page.waitForTimeout(700);
 const position=await page.evaluate(()=>({nav:document.querySelector('.ab-tool-nav').getBoundingClientRect().top,header:document.querySelector('.navbar').getBoundingClientRect().bottom,section:document.querySelector('#ci-housing').getBoundingClientRect().top,navBottom:document.querySelector('.ab-tool-nav').getBoundingClientRect().bottom,scrollY:window.scrollY}));
 assert.ok(position.scrollY>100);assert.ok(Math.abs(position.nav-position.header)<3,JSON.stringify(position));assert.ok(position.section>=position.navBottom-3,JSON.stringify(position));
 // Filters and no-results recovery.
 await page.locator('#ci-state').selectOption('48000');await page.locator('#ci-search').fill('48061');assert.match(await page.locator('#ci-status').innerText(),/^1 matching/);
 await page.locator('#ci-search').fill('no_such_county_123');assert.equal(await page.locator('#ci-results').isVisible(),false);assert.match(await page.locator('#ci-status').innerText(),/No communities match/);
 await page.locator('#ci-search').fill('Cameron');await page.locator('#ci-results').waitFor({state:'visible'});
 // Preset with missing optional CDC indicators must not impute a score.
 await page.locator('#ci-preset').selectOption('housing');assert.match(await page.locator('#ci-breakdown .ci-score').innerText(),/N\/A/);assert.match(await page.locator('#ci-breakdown .ci-score').innerText(),/80.0%/);
 await page.locator('#ci-weight-reset').click();assert.match(await page.locator('#ci-breakdown .ci-score').innerText(),/100.0%/);
 const weightBefore=await page.locator('#ci-weight-value-0').innerText();
 const slider=page.locator('#ci-weights input').first();await slider.focus();await slider.press('ArrowRight');
 assert.equal(await page.locator('#ci-preset').inputValue(),'custom');assert.notEqual(await page.locator('#ci-weight-value-0').innerText(),weightBefore);
 // County shortlist and benchmark controls: actual TX/US records.
 await page.locator('#ci-compare-search').fill('48029');await page.locator('#ci-compare-add').click();assert.match(await page.locator('#ci-compare-table').innerText(),/Bexar County/);assert.match(await page.locator('#ci-compare-table').innerText(),/United States/);
 await page.locator('#ci-compare-group').selectOption('housing');assert.match(await page.locator('#ci-compare-table').innerText(),/Rent cost burden/);assert.doesNotMatch(await page.locator('#ci-compare-table').innerText(),/Median age/);
 await page.locator('#ci-benchmarks').uncheck();assert.doesNotMatch(await page.locator('#ci-compare-table').innerText(),/United States/);
 // Exports contain actual identifiers, fields, and weights.
 for(const [button,name,need] of [['#ci-export-profile','community-profile-48061.csv','B25070'],['#ci-export-rank','community-needs-ranking.csv','active_weight_coverage_percent'],['#ci-export-compare','community-comparison.csv','48029'],['#ci-report-export','community-report-48061.csv','normalized weight']]){
   const event=page.waitForEvent('download');await page.locator(button).click();const dl=await event;assert.equal(dl.suggestedFilename(),name);const data=fs.readFileSync(await dl.path(),'utf8');assert.ok(data.includes(need),button);assert.ok(data.includes('48061'),button)
 }
 await page.locator('#ci-reset').click();assert.equal(await page.locator('#ci-state').inputValue(),'all');assert.equal(await page.locator('#ci-search').inputValue(),'');assert.match(await page.locator('#ci-status').innerText(),/3,144 matching/);
 // Narrow viewport: no page-level horizontal overflow, desktop table scrolls in panel.
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(200);
 const dims=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth,nav:getComputedStyle(document.querySelector('.ab-tool-nav')).position}));assert.ok(dims.scroll<=dims.width+2,JSON.stringify(dims));assert.equal(dims.nav,'sticky');
 await page.locator('#ci-health').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await page.waitForTimeout(300);
 const mobilePos=await page.evaluate(()=>({nav:document.querySelector('.ab-tool-nav').getBoundingClientRect().top,header:document.querySelector('.navbar').getBoundingClientRect().bottom}));assert.ok(Math.abs(mobilePos.nav-mobilePos.header)<3,JSON.stringify(mobilePos));
 await page.locator('#ci-state').selectOption('48000');await page.locator('#ci-search').fill('48061');assert.match(await page.locator('#ci-title').innerText(),/Cameron County/);
 await page.emulateMedia({media:'print'});assert.equal(await page.locator('#ci-report').isVisible(),true);assert.equal(await page.locator('#ci-explorer').isVisible(),false);assert.match(await page.locator('#ci-report-summary').innerText(),/Community indicators/);await page.emulateMedia({media:'screen'});
 // Failed local snapshot requests must show a usable error and retry.
 const other=await browser.newPage();await other.route('**/community/data/manifest.json',r=>r.abort());await other.goto(base);await other.locator('#ci-error').waitFor({state:'visible'});assert.equal(await other.locator('#ci-retry').isVisible(),true);await other.unroute('**/community/data/manifest.json');await other.locator('#ci-retry').click();await other.locator('#ci-results').waitFor({state:'visible',timeout:60000});await other.close();
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS: browser layout, sticky anchor navigation, search, missing data, weight controls, comparison, CSV exports, reset, mobile, print, and retry.');
})().catch(e=>{console.error(e);process.exit(1)});
