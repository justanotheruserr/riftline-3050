'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')
const root=path.resolve(__dirname,'..')
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:750}})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const src=fs.readFileSync(path.join(root,'RTS/game.js'),'utf8')
  const expose=' window.check=()=>({sim,ui,pos,hud,mode,sound}); function draw(now)'
  await page.route('**/RTS/game.js',route=>route.fulfill({contentType:'application/javascript',body:
   src.replace('let nextSeed=rollSeed()','let nextSeed=3050').replace(' function draw(now)',expose)}))
  await page.addInitScript(()=>localStorage.setItem('riftline.client.1',JSON.stringify({mute:true,graphics:'fast'})))
  await page.goto(pathToFileURL(path.join(root,'Play.html')).href)
  await page.click('#start')
  await page.waitForFunction(()=>check().sim?.time>0)
  await page.evaluate(()=>{
   const {sim,sound}=check()
   sim.step=()=>{}
   window.spoken=[]
   sound.warning=(...keys)=>spoken.push(keys)
   window.own=code=>sim.units.find(unit=>!unit.team&&unit.code===code)
   window.resources=(credits,power)=>{Object.assign(sim.players[0],{credits,power});check().hud()}
   resources(124.3,1)
  })
  const entry=code=>page.locator('#catalog [data-code="'+code+'"]')
  const expectWarning=async(message,...keys)=>{
   const text=await page.locator('.purchaseWarning').innerText()
   assert.match(text,message)
   assert.deepEqual(await page.evaluate(()=>spoken.splice(0)),[keys])
  }
  await page.click('#tabs [data-id=build]')
  await entry('B9').hover()
  assert.match(await page.locator('#unitCard').innerText(),/186 credits and 2 power/)
  if(process.argv[2]){
   fs.mkdirSync(process.argv[2],{recursive:true})
   await page.screenshot({path:path.join(process.argv[2],'resource-card.jpg'),quality:92})
  }
  await entry('B9').focus()
  assert.match(await page.locator('#tip').innerText(),/186 credits and 2 power/)
  assert.deepEqual(await page.evaluate(()=>spoken),[])
  await page.keyboard.press('Enter')
  await expectWarning(/186 credits and 2 power/,'both')
  assert.equal(await page.evaluate(()=>check().mode),'')
  await page.evaluate(()=>resources(500,-3))
  await entry('B4').evaluate(button=>button.click())
  await expectWarning(/8 power.*reactor/is,'power','reactor')
  await entry('B11').evaluate(button=>button.click())
  await expectWarning(/Heavy engineering/,'research')
  await page.evaluate(()=>{own('B3').hp=0;resources(40,50)})
  await entry('B3').evaluate(button=>button.click())
  await expectWarning(/380 credits/,'credits')
  await page.click('#tabs [data-id=train]')
  await entry('I6').evaluate(button=>button.click())
  await expectWarning(/130 credits.*supply depot/is,'credits','depot')
  if(process.argv[2])await page.screenshot({path:path.join(process.argv[2],'resource-warning.jpg'),quality:92})
  const outcomes=await page.evaluate(()=>{
   resources(5000,50)
   const recruit=document.querySelector('#catalog [data-code="I6"]')
   const producer=own('B9')
   for(let count=0;count<6;count++)recruit.click()
   const queued=producer.queue.length,passive=spoken.length
   recruit.click()
   producer.hp=0
   recruit.click()
   return {queued,passive,spoken:spoken.splice(0)}
  })
  assert.deepEqual(outcomes,{queued:6,passive:0,spoken:[['queue'],['barracks']]})
  await page.click('#tabs [data-id=build]')
  await entry('B12').click()
  const center=await page.evaluate(()=>check().pos(own('B1')))
  await page.mouse.click(center.x,center.y)
  await expectWarning(/Site occupied/,'site')
  assert.equal(await page.evaluate(()=>check().mode),'B12')
  await page.evaluate(()=>resources(50,50))
  await page.mouse.click(center.x,center.y)
  await expectWarning(/275 credits/,'credits','depot')
  await page.keyboard.press('Escape')
  await page.click('#ops')
  await page.click('[data-tool=layouts]')
  await page.evaluate(()=>{
   resources(425,3)
   const buttons=Array.from(document.querySelectorAll('#toolBody button'))
   buttons.find(button=>button.textContent.startsWith('Twin defenses')).click()
   check().ui.place(own('B1'))
  })
  await expectWarning(/300 credits and 7 power/,'both')
  assert.deepEqual(errors,[])
  console.log('Chrome verified silent inspection, credit and power deficits, depot advice, technology, producer, queue, placement and full layout warnings.')
 }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1})
