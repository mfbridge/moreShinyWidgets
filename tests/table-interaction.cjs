const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true,channel:process.env.MSW_BROWSER || 'chrome'});try{
 const page=await browser.newPage();const config={columns:[{key:'text',type:'text'},{key:'choice',type:'text',choices:['onset','offset']},{key:'locked',type:'text',readonly:true}],rows:[['one','onset','locked']],count:1,server:false,rowHeight:26,pageSize:128,cachePages:4,maxBatch:100,historyLimit:10};
 await page.setContent('<style>'+fs.readFileSync(path.join(__dirname,'../inst/www/table-editor.css'),'utf8')+'</style><div id="grid" class="msw-table-editor" style="height:300px" tabindex="0"><script class="msw-table-config" type="application/json">'+JSON.stringify(config)+'</script></div>');
 await page.evaluate(()=>{window.jQuery=scope=>({find:()=>[]});window.Shiny={InputBinding:class{},inputBindings:{register:b=>window.binding=b},addCustomMessageHandler:()=>{},setInputValue:()=>{}};});
 await page.addScriptTag({path:path.join(__dirname,'../inst/www/table-core.js')});await page.addScriptTag({path:path.join(__dirname,'../inst/www/table-editor.js')});await page.evaluate(()=>binding.initialize(document.getElementById('grid')));
 const double=async col=>{const cell=page.locator('[data-row="0"][data-col="'+col+'"]');await cell.waitFor();const r=await cell.boundingBox();await page.mouse.click(r.x+20,r.y+12);await page.waitForTimeout(120);await page.mouse.click(r.x+20,r.y+12);};
 const text=await page.locator('[data-row="0"][data-col="0"]').boundingBox(),choice=await page.locator('[data-row="0"][data-col="1"]').boundingBox();
 await page.mouse.click(text.x+20,text.y+12);await page.waitForTimeout(100);await page.mouse.move(choice.x+20,choice.y+12);await page.mouse.down({clickCount:2});await page.mouse.up({clickCount:2});assert.equal(await page.locator('input,select').count(),0);
 await page.waitForTimeout(550);
 await double(0);await page.locator('.msw-table-editing input').waitFor({timeout:2000});assert.equal(await page.locator('input').evaluate(e=>document.activeElement===e),true);await page.keyboard.press('Escape');
 await double(1);await page.locator('.msw-table-editing select').waitFor({timeout:2000});await page.locator('select').selectOption('offset');await page.waitForFunction(()=>document.querySelector('[data-row="0"][data-col="1"]').textContent==='offset');
 await double(2);assert.equal(await page.locator('input,select').count(),0);
 console.log('Human-paced separate clicks edit text/dropdowns and preserve read-only cells');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
