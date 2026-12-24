const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://localhost:8765/business-location/');
 await page.locator('#bl-results').waitFor({state:'visible',timeout:30000});
 if(await page.locator('#cookie-decline').isVisible())await page.click('#cookie-decline');
 const text=sel=>page.locator(sel).innerText();
 assert.match(await text('#bl-title'),/Cameron County/);
 assert.match(await text('#bl-status'),/3,144/);
 assert.match(await text('#bl-competitive'),/1,037/);
 const initial=await text('.bl-score');
 await page.selectOption('#bl-sector','31');
 assert.match(await text('#bl-subtitle'),/Manufacturing/);
 assert.match(await text('#bl-competitive'),/176/);
 assert.notEqual(await text('.bl-score'),initial);
 const score=await text('.bl-score');
 await page.selectOption('#bl-competition-mode','high');
 assert.notEqual(await text('.bl-score'),score);
 for(let i=0;i<5;i++)await page.locator('#bl-weights input').nth(i).fill('0');
 assert.equal(await text('.bl-score'),'N/A');
 await page.click('#bl-restore');
 assert.notEqual(await text('.bl-score'),'N/A');
 await page.selectOption('#bl-state','48000');
 assert.match(await text('#bl-status'),/254 matching/);
 await page.fill('#bl-search','Hidalgo');
 assert.match(await text('#bl-title'),/Hidalgo County/);
 await page.click('#bl-add');
 await page.fill('#bl-compare-search','48061');
 await page.click('#bl-compare-add');
 assert.match(await text('#bl-compare-table'),/Hidalgo County/);
 assert.match(await text('#bl-compare-table'),/Cameron County/);
 for(const button of ['export-rank','export-compare','export-report']){
  const pending=page.waitForEvent('download');await page.click('#bl-'+button);const d=await pending;
  assert.match(d.suggestedFilename(),/\.csv$/);
  const data=await fs.readFile(await d.path(),'utf8');assert.match(data,/FIPS/);assert.ok(data.split('\r\n').length>1);
 }
 await page.fill('#bl-search','xyzzy-not-a-county');
 assert.match(await text('#bl-status'),/No county matches/);
 assert.equal(await page.locator('#bl-results').isVisible(),false);
 await page.click('#bl-reset');
 await page.fill('#bl-sector-search','not-a-sector');
 assert.match(await text('#bl-status'),/No sectors match/);
 await page.click('#bl-reset');
 await page.click('#bl-next');assert.match(await text('#bl-page-info'),/21–40/);
 await page.click('#bl-prev');
 async function sticky(){
  await page.locator('#bl-comparison').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  await page.waitForTimeout(500);
  const nav=await page.locator('.ab-tool-nav').boundingBox(),header=await page.locator('.navbar').boundingBox();
  assert.ok(Math.abs(nav.y-(header.y+header.height))<3,JSON.stringify({nav,header}));
 }
 await sticky();
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(300);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await sticky();
 assert.deepEqual(errors,[]);
 console.log('PASS: desktop and mobile browser, filters, scoring, comparison, CSV exports, pagination, sticky navigation, no JavaScript errors.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
