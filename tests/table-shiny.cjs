const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.MSW_BROWSER || 'msedge'});
 const page=await browser.newPage({viewport:{width:1000,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.argv[2] || process.env.MSW_TEST_URL || 'http://127.0.0.1:3877');
 await page.waitForFunction(()=>document.querySelector('#large-table [data-row="0"][data-col="0"]')?.textContent==='Row 1');
 await page.locator('#large-table [data-row="0"][data-col="1"]').dblclick();
 await page.locator('#large-table .msw-table-editing input').fill('7');await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('#large-table [data-row="0"][data-col="1"]')?.textContent==='7');
 await page.waitForFunction(()=>document.querySelector('#summary').textContent.includes('7'));
 await page.keyboard.press('Control+z');
 await page.waitForFunction(()=>document.querySelector('#large-table [data-row="0"][data-col="1"]')?.textContent==='1');
 await page.locator('#large-table [data-row="0"][data-col="0"]').click();
 await page.evaluate(()=>{const e=new Event('paste',{bubbles:true,cancelable:true});e.clipboardData={getData:()=> 'Updated\t9\tfalse'};document.getElementById('large-table').dispatchEvent(e);});
 await page.waitForFunction(()=>document.querySelector('#large-table [data-row="0"][data-col="0"]')?.textContent==='Updated');
 assert.equal(await page.locator('#large-table [data-row="0"][data-col="2"]').textContent(),'false');
 assert.deepEqual(errors,[]);
 if (process.env.MSW_SCREENSHOTS) await page.screenshot({path:require('node:path').join(process.env.MSW_SCREENSHOTS,'table-editor-shiny.png')});
 await browser.close();console.log('Served Shiny paging, edit acknowledgment, undo and typed paste passed');
})().catch(e=>{console.error(e);process.exit(1)});

