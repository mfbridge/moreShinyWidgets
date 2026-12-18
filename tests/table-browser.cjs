const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.MSW_BROWSER || "msedge"});
 const page=await browser.newPage({viewport:{width:900,height:600}});
 const config={columns:[{key:'name',type:'text'},{key:'value',type:'integer',min:0,max:10}],rows:[['one',1],['two',2]],count:2,linkedRow:true,server:false,rowHeight:26,pageSize:128,cachePages:4,maxBatch:100,historyLimit:10};
 await page.setContent('<style>'+fs.readFileSync(path.join(__dirname,'../inst/www/table-editor.css'),'utf8')+'</style><div id="grid" class="msw-table-editor" style="height:320px" tabindex="0"><script class="msw-table-config" type="application/json">'+JSON.stringify(config)+'</script></div>');
 await page.evaluate(()=>{window.jQuery=scope=>({find:()=>[]});window.Shiny={InputBinding:class{},inputBindings:{register:b=>window.binding=b},addCustomMessageHandler:(type,fn)=>window.receive=fn,setInputValue:(id,value)=>{window.sent??=[];window.sent.push({id,value});}};});
 await page.addScriptTag({path:path.join(__dirname,'../inst/www/table-core.js')});
 await page.addScriptTag({path:path.join(__dirname,'../inst/www/table-editor.js')});
 await page.evaluate(()=>{binding.initialize(document.getElementById('grid'));binding.subscribe(document.getElementById('grid'),()=>{});});
 const grip=page.locator('[data-resize-col="0"]');
 await grip.waitFor({state:'visible'});
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-row="0"][data-col="0"]')).lineHeight==='25px');
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-rowheader="0"]')).textAlign==='center');
 await page.evaluate(()=>{const el=document.getElementById('grid'); el.dispatchEvent(new CustomEvent('msw-table-highlight',{detail:{row:1}}));});
 assert.equal(await page.locator('[data-rowheader="1"].msw-table-linked-row').count(),1);
 assert.equal(await page.locator('[data-row="0"][data-col="0"].msw-table-active').count(),1);
 assert.match(await page.locator('[data-rowheader="1"]').evaluate(e=>getComputedStyle(e).boxShadow),/rgb\(242, 140, 40\)/);
 await page.evaluate(()=>document.documentElement.style.setProperty('--bs-warning-text-emphasis','#ac812c'));
 assert.match(await page.locator('[data-rowheader="1"]').evaluate(e=>getComputedStyle(e).boxShadow),/rgb\(172, 129, 44\)/);
 await page.evaluate(()=>document.documentElement.style.setProperty('--bs-warning-text-emphasis','#ffb86c'));
 assert.match(await page.locator('[data-rowheader="1"]').evaluate(e=>getComputedStyle(e).boxShadow),/rgb\(255, 184, 108\)/);
 await page.evaluate(()=>document.getElementById('grid').dispatchEvent(new CustomEvent('msw-table-highlight',{detail:{row:null}})));
 assert.equal(await page.locator('.msw-table-linked-row').count(),0);
 const edge=await grip.boundingBox();
 await page.mouse.move(edge.x+4,edge.y+10);await page.mouse.down();await page.mouse.move(edge.x+84,edge.y+10);await page.mouse.up();await page.waitForTimeout(40);
 assert.equal(await page.locator('[data-row="0"][data-col="0"]').evaluate(el=>el.getBoundingClientRect().width),200);
 assert.equal(await page.locator('[data-row="0"][data-col="1"]').evaluate(el=>parseInt(el.style.left)),244);
 await page.locator('[data-resize-col="0"]').dblclick();await page.waitForTimeout(40);
 assert((await page.locator('[data-row="0"][data-col="0"]').evaluate(el=>el.getBoundingClientRect().width))<120);
 assert.equal(await page.locator('input').count(),0);
 await page.locator('[data-row="1"][data-col="0"]').dblclick();await page.locator('input').fill('A substantially longer value to fit without clipping');await page.keyboard.press('Enter');
 await page.locator('[data-resize-col="0"]').dblclick();await page.waitForTimeout(40);
 assert((await page.locator('[data-row="1"][data-col="0"]').evaluate(el=>el.getBoundingClientRect().width))>200);
 assert(await page.locator('[data-row="1"][data-col="0"]').evaluate(el=>el.scrollWidth<=el.clientWidth));
 await page.locator('[data-header-col="0"]').click();
 await page.locator('[data-header-col="1"]').click({modifiers:['Shift']});
 await page.locator('[data-resize-col="1"]').dblclick();await page.waitForTimeout(40);
 assert((await page.locator('[data-row="0"][data-col="1"]').evaluate(el=>el.getBoundingClientRect().width))<120);
 assert((await page.locator('[data-row="1"][data-col="0"]').evaluate(el=>el.getBoundingClientRect().width))>200);
 assert.equal(await page.locator('[data-header-col].msw-table-header-selected').count(),2);
 await page.locator('[data-row="0"][data-col="0"]').dblclick();
 assert.equal(await page.locator('[data-rowheader="0"].msw-table-header-selected').count(),1);
 assert.equal(await page.locator('[data-header-col="0"].msw-table-header-selected').count(),1);
 assert.match(await page.locator('[data-rowheader="0"]').evaluate(el=>getComputedStyle(el).boxShadow),/-2px 0px 0px 0px inset/);
 assert.match(await page.locator('[data-header-col="0"]').evaluate(el=>getComputedStyle(el).boxShadow),/0px -2px 0px 0px inset/);
 assert.deepEqual(await page.locator('.msw-table-editing input').evaluate(input => ({focused:document.activeElement===input,start:input.selectionStart,end:input.selectionEnd,value:input.value,caret:getComputedStyle(input).caretColor})),{focused:true,start:3,end:3,value:'one',caret:'rgb(34, 34, 34)'});
 await page.keyboard.press('ArrowLeft');await page.keyboard.type('X');
 assert.equal(await page.locator('.msw-table-editing input').inputValue(),'onXe');
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('[data-row="0"][data-col="0"]').textContent(),'one');
 assert.equal(await page.locator('.msw-table-editing').count(),0);
 await page.locator('[data-header-col="1"]').click();await page.waitForTimeout(40);
 assert.equal(await page.locator('[data-col="1"].msw-table-selected').count(),2);
 await page.locator('[data-row="0"][data-col="1"]').dblclick();await page.locator('.msw-table-cell input').fill('4');await page.keyboard.press('Enter');
 assert.equal(await page.locator('[data-row="0"][data-col="1"]').textContent(),'4');
 await page.keyboard.press('Control+z');await page.waitForTimeout(40);assert.equal(await page.locator('[data-row="0"][data-col="1"]').textContent(),'1');
 await page.keyboard.press('Control+y');await page.waitForTimeout(40);assert.equal(await page.locator('[data-row="0"][data-col="1"]').textContent(),'4');
 await page.locator('[data-row="0"][data-col="0"]').click();
 await page.evaluate(()=>{const e=new Event('paste',{bubbles:true,cancelable:true});e.clipboardData={getData:()=> 'changed\t99'};document.getElementById('grid').dispatchEvent(e);});
 assert.equal(await page.locator('[data-row="0"][data-col="0"]').textContent(),'one');
 assert.match(await page.locator('.msw-table-status').textContent(),/maximum/);
 if (process.env.MSW_SCREENSHOTS) await page.screenshot({path:path.join(process.env.MSW_SCREENSHOTS,'table-editor-local.png')});
 await page.evaluate(config=>{binding.unsubscribe(document.getElementById('grid'));const wide={...config,columns:Array.from({length:1000},(_,i)=>({key:'c'+i})),rows:Array.from({length:2},()=>Array(1000).fill('wide'))};document.getElementById('grid').innerHTML='<script class="msw-table-config" type="application/json">'+JSON.stringify(wide)+'</script>';binding.initialize(document.getElementById('grid'));},config);
 await page.evaluate(()=>{const scroll=document.querySelector('.msw-table-scroll');scroll.scrollLeft=100000;scroll.dispatchEvent(new Event('scroll'));});
 await page.waitForTimeout(40);assert((await page.locator('.msw-table-cell').count())<60);
 await page.evaluate(config=>{binding.unsubscribe(document.getElementById('grid'));document.getElementById('grid').innerHTML='<script class="msw-table-config" type="application/json">'+JSON.stringify({...config,rows:[],server:true})+'</script>';binding.initialize(document.getElementById('grid'));receive({id:'grid',action:'page',revision:0,start:0,rows:[['one',1],['two',2]]});},config);
 await page.waitForTimeout(40);
 await page.locator('[data-row="0"][data-col="0"]').dblclick();await page.locator('input').fill('edited');await page.keyboard.press('Enter');
 await page.waitForTimeout(40);
 assert.equal(await page.locator('[data-row="0"][data-col="0"]').textContent(),'one');
 await page.evaluate(()=>{
  window.flashes=[];
  window.watch=new MutationObserver(()=>{if([...document.querySelectorAll('[data-row]')].some(cell=>cell.textContent==='…'))flashes.push('loading');});
  watch.observe(document.querySelector('.msw-table-space'),{childList:true,subtree:true});
  const edit=sent.findLast(message=>message.id.endsWith('_edits')).value;
  receive({id:'grid',action:'ack',transaction:edit.transaction,revision:1,count:2,cells:[{row:0,col:0,value:'accepted'}]});
 });
 await page.waitForTimeout(60);
 assert.equal(await page.locator('[data-row="0"][data-col="0"]').textContent(),'accepted');
 assert.equal(await page.locator('[data-row="1"][data-col="0"]').textContent(),'two');
 assert.deepEqual(await page.evaluate(()=>{watch.disconnect();return flashes;}),[]);
 await page.evaluate(config=>{binding.unsubscribe(document.getElementById('grid'));document.getElementById('grid').innerHTML='<script class="msw-table-config" type="application/json">'+JSON.stringify({...config,rows:[],count:1000000,server:true})+'</script>';binding.initialize(document.getElementById('grid'));},config);
 const pinned=await page.locator('[data-header-col="0"]').elementHandle();
 const pinnedY=(await pinned.boundingBox()).y;
 for(let i=0;i<15;i++){
  await page.evaluate(i=>{const scroll=document.querySelector('.msw-table-scroll');scroll.scrollTop=i*26000;scroll.dispatchEvent(new Event('scroll'));},i);
  // A jump may land while the previous page is being prefetched. Respond
  // through the next frame until every new visible row has real values.
  await page.waitForFunction(row=>{
   for (const {id,value} of window.sent.splice(0)) {
    if(id.endsWith('_request')) receive({id:'grid',action:'page',revision:value.revision,token:value.token,
     start:value.start,rows:Array.from({length:value.size},(_,i)=>['row '+(value.start+i),2])});
   }
   return document.querySelector('[data-row="'+row+'"][data-col="0"]')?.textContent==='row '+row &&
    [...document.querySelectorAll('[data-col="0"]')].every(cell=>cell.textContent==='row '+cell.dataset.row);
  },i*1000);
  assert(await pinned.evaluate((node,y)=>node.isConnected && node.getBoundingClientRect().top===y,pinnedY));
  assert((await page.locator('.msw-table-cell').count())<100);
 }
 if (process.env.MSW_SCREENSHOTS) await page.screenshot({path:path.join(process.env.MSW_SCREENSHOTS,'table-editor-large.png')});
 await page.evaluate(config=>{binding.unsubscribe(document.getElementById('grid'));document.getElementById('grid').innerHTML='<script class="msw-table-config" type="application/json">'+JSON.stringify({...config,columns:[{key:'anchor',type:'text',choices:['onset','offset']}],rows:[['onset']],count:1,server:false})+'</script>';binding.initialize(document.getElementById('grid'));document.querySelector('.msw-table-scroll').scrollTop=0;},config);
 assert.equal(await page.locator('[data-row="0"][data-col="0"].msw-table-choice').count(),1);
 assert((await page.locator('[data-row="0"][data-col="0"]').evaluate(e=>parseFloat(getComputedStyle(e,'::after').borderRightWidth)))>0);
 await page.evaluate(()=>{const picker=HTMLSelectElement.prototype.showPicker;HTMLSelectElement.prototype.showPicker=function(){window.pickerCalls=(window.pickerCalls || 0)+1;return picker.call(this);};});
 await page.locator('[data-row="0"][data-col="0"]').dblclick();
 assert.equal(await page.evaluate(()=>window.pickerCalls),1);
 assert.deepEqual(await page.locator('.msw-table-editing select option').evaluateAll(els=>els.map(e=>e.value)),['','onset','offset']);
 await page.locator('.msw-table-editing select').selectOption('offset');
 await page.waitForFunction(()=>document.querySelector('[data-row="0"][data-col="0"]')?.textContent==='offset');
 await page.locator('[data-row="0"][data-col="0"]').dblclick();await page.keyboard.press('Escape');if(await page.locator('select').count()) await page.keyboard.press('Escape');assert.equal(await page.locator('select').count(),0);
 await page.keyboard.press('Control+z');await page.waitForFunction(()=>document.querySelector('[data-row="0"][data-col="0"]')?.textContent==='onset');
 // A new server revision invalidates both the editor's address and delayed
 // choice callbacks. Disposing must leave the replacement row untouched.
 await page.evaluate(() => {
  document.addEventListener('msw:edit-choice', event => {
   event.preventDefault();
   window.staleFinish = event.detail.finish;
   event.detail.onDispose(() => { window.pickerDisposed = true; });
  }, {once: true});
 });
 await page.locator('[data-row="0"][data-col="0"]').dblclick();
 await page.evaluate(() => {
  receive({id:'grid', action:'reset', revision:99, count:1});
  window.staleFinish('offset');
 });
 await page.waitForFunction(() => window.pickerDisposed && !document.querySelector('.msw-table-editing'));
 assert.equal(await page.locator('[data-row="0"][data-col="0"]').textContent(),'onset');
 await page.evaluate(config=>{binding.unsubscribe(document.getElementById('grid'));document.getElementById('grid').innerHTML='<script class="msw-table-config" type="application/json">'+JSON.stringify({...config,columns:[{key:'fixed',type:'text',readonly:true,choices:['onset','offset']},{key:'locked',type:'text',readonly:true}],rows:[['onset','text']],count:1,server:false})+'</script>';binding.initialize(document.getElementById('grid'));},config);
 await page.locator('[data-row="0"][data-col="0"]').dblclick();assert.equal(await page.locator('select,input').count(),0);
 await page.locator('[data-row="0"][data-col="1"]').dblclick();assert.equal(await page.locator('select,input').count(),0);
 await browser.close(); console.log('Browser edit, undo/redo, atomic paste and million-row virtual scrolling passed');
})().catch(e=>{console.error(e);process.exitCode=1;});


