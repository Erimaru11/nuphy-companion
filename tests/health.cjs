const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage();
 p.setDefaultTimeout(10000); p.setDefaultNavigationTimeout(45000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.argv[2]||pathToFileURL('.build/pages/index.html').href);
 const val=id=>p.textContent('#'+id);
 assert.equal(await val('webVersion'),'v0.2.0-beta');
 for(const btn of await p.locator('#supported button').all()){
   await btn.click();
   await p.click('#healthButton');
   assert.equal(await p.locator('#healthMap i').count(),await p.locator('#board i').count());
   await p.click('#healthClose');
 }
 await p.click('#healthButton');
 for(const limit of [20,30,50,80]){
   await p.click('#switchChoice');
   await p.selectOption('#sense',String(limit));
   await p.keyboard.press('a');
   assert.match(await val('stepAction'),/Start with A/);
   for(const code of ['KeyA','KeyS']){
     await p.click('#stepAction');
     await p.evaluate(({code,limit})=>{
       const send=(t,repeat=false)=>{
         for(const type of ['keydown','keyup']){
           const e=new KeyboardEvent(type,{bubbles:true,code,repeat});
           Object.defineProperty(e,'timeStamp',{value:t});
           document.activeElement.dispatchEvent(e);
         }
       };
       for(let i=0;i<30;i++){
         send(500*i);
         if(!i && code==='KeyA'){send(limit);send(2*limit);send(3*limit,true);}
       }
     },{code,limit});
     await p.waitForFunction(()=>['Compare','Download'].some(word=>document.getElementById('stepAction').textContent.startsWith(word)));
   }
   assert.deepEqual(await p.locator('#comparison tr').nth(2).locator('td').allTextContents(),['Rapid repeats','2','0']);
   assert.deepEqual(await p.locator('#comparison tr').nth(3).locator('td').allTextContents(),['Triple bursts','1','0']);
   await p.click('#allTests');
 }
 await p.click('#freeChoice');
 await p.click('#healthStart');
 await p.evaluate(()=>{
   for(let i=0;i<3;i++) for(const type of ['keydown','keyup'])
     document.activeElement.dispatchEvent(new KeyboardEvent(type,{bubbles:true,code:'KeyA'}));
 });
 assert.equal(await val('pairs'),'2');
 await p.keyboard.down('b');await p.keyboard.down('b');
 assert.equal(await val('presses'),'4');
 await p.waitForTimeout(5100);
 assert.equal(await val('holds'),'1');
 await p.keyboard.up('b');
 await p.keyboard.press('Escape');
 await p.keyboard.press('c');
 assert.equal(await val('presses'),'4');
 await p.click('#healthReset');
 assert.equal(await val('pairs'),'0');
 await p.click('#healthStart');
 await p.keyboard.press('x');
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 await p.keyboard.press('y');
 assert.equal(await val('presses'),'1');
 await p.click('#healthClose');
 await p.click('#healthButton');
 assert.equal(await val('presses'),'0');
 for(const width of [390,1280]){
   await p.setViewportSize({width,height:800});
   assert(await p.evaluate(()=>health.scrollWidth<=health.clientWidth && document.documentElement.scrollWidth<=innerWidth));
 }
 await p.click('#healthClose');
 await p.addInitScript(()=>{
   const device=Object.assign(new EventTarget(),{
     vendorId:0x19f5, productId:0x32d5, collections:[{usagePage:0xff60,usage:0x61}],
     opened:true, async close(){this.opened=false},
     async sendReport(id,packet){
       const reply=packet.slice();
       if(reply[0]===1) reply[2]=13;
       if(reply[0]===17) reply[1]=4;
       if(reply[0]===8) reply[0]=255;
       this.dispatchEvent(Object.assign(new Event('inputreport'),{data:new DataView(reply.buffer)}));
     }
   });
   Object.defineProperty(navigator,'hid',{value:Object.assign(new EventTarget(),{
     getDevices:async()=>[],requestDevice:async()=>[device]
   })});
 });
 await p.reload();
 await p.click('#connectButton');
 await p.waitForSelector('#writeKey');
 assert(!await p.isVisible('#previewStrip'));
 await p.click('#connectedHealth');
 assert(await p.isVisible('#health'));
 await p.click('#healthClose');
 await p.click('#disconnectButton');
 assert(await p.isVisible('#previewStrip'));
 assert(await p.isVisible('#healthButton'));
 await p.click('#healthButton');
 await p.click('#wakeChoice');
 await p.clock.install();
 await p.evaluate(()=>healthRadio.read('Firmware D3',[8,7,0,1]));
 await p.selectOption('#wakeMode','420');
 await p.click('#healthStart');
 await p.clock.fastForward(421000);
 assert.match(await val('wakePrompt'),/Tap A/);
 await p.keyboard.down('a'); await p.keyboard.down('a'); await p.keyboard.up('a');
 assert.equal(await val('repeats'),'1');
 assert.match(await val('eventsLog'),/first press after/);
 await p.keyboard.press('Escape');
 await p.evaluate(()=>healthRadio.read('Firmware D3',[9,8,0,1]));
 assert.match(await val('radioDelta'),/Wake attempts 7 → 8/);
 await p.click('#moreHealth > summary');
 const file=p.waitForEvent('download');
 await p.click('#healthExport');
 const txt=require('fs').readFileSync(await (await file).path(),'utf8');
 assert.match(txt,/wake released/);
 assert.match(txt,/first press after/);
 await p.evaluate(()=>healthRadio.read('Firmware D3',[0,0,0,0]));
 assert.match(await val('radioDelta'),/reset/i);
 await p.click('#healthReset');
 assert.equal(await val('eventCount'),'0');
 assert.deepEqual(errors,[]);
 console.log('Keyboard Health PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
