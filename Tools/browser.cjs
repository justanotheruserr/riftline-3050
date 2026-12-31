const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const started=performance.now()
const info=(...args)=>console.log(((performance.now()-started)/1000).toFixed(2)+'s',...args)
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const errors=[]
  const verified=[-1,-1]
  const clients=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:1360,height:800}})))
  const [host,guest]=clients
  await Promise.all(clients.map(async(page,index)=>{
   page.setDefaultTimeout(90000)
   page.on('console',event=>{if(event.type()==='error')console.error(index,event.text().slice(0,300))})
   page.on('pageerror',error=>{console.error(error.message);errors.push(error.message)})
   page.on('response',async response=>{
    if(response.status()>=400)errors.push(response.url())
    if(!response.url().endsWith('/lan'))return
    const data=await response.json().catch(()=>null)
    if(data?.error){console.error(data.error);errors.push(data.error)}
    if(data?.verified!==undefined)verified[index]=Math.max(verified[index],data.verified)
   })
   await page.addInitScript(()=>{
    let factory
    Object.defineProperty(window,'createMatch',{get:()=>function(...args){return window.base=factory(...args)},set:value=>factory=value})
   })
   await page.goto('http://127.0.0.1:'+process.argv[2]+'/')
   await page.waitForFunction(()=>!!document.querySelector('#lanDialog')||document.querySelector('#start').textContent.startsWith('Launch error'))
   const message=await page.textContent('#start')
   assert.ok(!message.startsWith('Launch error'),message)
   info('Lobby ready',index)
   if(!index){
    await page.click('#rulesButton')
    await page.selectOption('#victory','control')
    await page.check('#weather')
    await page.check('#logistics')
    await page.click('#rulesApply')
    info('Host rules set')
   }
   await page.click('#multi')
   await page.selectOption('#lanFaction',index?'JP':'AX')
  }))
  await host.selectOption('#lanMode','versus')
  await host.selectOption('#lanMap','desert')
  await host.click('#hostRoom')
  await host.waitForSelector('#roomCode:visible')
  const code=await host.textContent('#roomCode')
  await guest.fill('#lanCode',code)
  await guest.click('#joinRoom')
  info('Joined room')
  await Promise.all(clients.map(page=>page.waitForFunction(()=>window.base?.time>0)))
  const layouts=await Promise.all(clients.map(page=>page.evaluate(()=>[FIELD.seed,base.rules,base.relays.map(({x,z})=>[x,z])])))
  assert.deepEqual(layouts[0],layouts[1])
  const [seed,rules,relays]=layouts[0]
  assert.equal(seed,parseInt(code,36))
  assert.equal(relays.length,5)
  assert.deepEqual(rules.factions,['AX','JP'])
  assert.equal(rules.theme,'desert')
  assert.equal(rules.weather&&rules.logistics,true)
  assert.equal(rules.victory,'control')
  info('Both live with host settings and shared desert map')
  await Promise.all(clients.map(async(page,index)=>{
   await page.click('#army')
   await page.click('#ops')
   await page.selectOption(index?'#unitstance':'#unitformation',index?'passive':'line')
   await page.click('#closeOps')
   const mini=await page.locator('#mini').boundingBox()
   await page.mouse.click(mini.x+mini.width*(index?.015:.985),mini.y+mini.height*.5,{button:'right'})
   await page.click('[data-id=train]')
   await page.click(index?'[data-code=I3]':'[data-code=I2]')
  }))
  await Promise.all(clients.map(page=>page.waitForFunction(()=>{
   const has=(team,check)=>base.units.some(unit=>unit.team===team&&check(unit))
   return has(0,u=>u.goal?.x>500&&u.formation==='line')&&has(1,u=>u.goal?.x< -500&&u.stance==='passive')
     &&has(0,u=>u.code==='I2'&&u.id>24)&&has(1,u=>u.code==='I3'&&u.id>24)
  })))
  const tick=await host.evaluate(()=>Math.round(base.time*20))
  const checkpoint=100*Math.ceil((tick+1)/100)
  info('Host line, guest passive, opposite edge moves, I2 and I3 confirmed',tick)
  await Promise.all(clients.map(page=>page.waitForFunction(goal=>Math.round(base.time*20)>goal+15,checkpoint)))
  assert.ok(Math.min(...verified)>=checkpoint,'Peer comparison did not advance: '+verified)
  info('Both verified through tick',Math.min(...verified))
  await host.click('#pause')
  await host.click('#quit')
  await guest.waitForFunction(()=>document.querySelector('#heading').textContent==='Victory')
  info('Guest victory acknowledged')
  await guest.click('#quit')
  await guest.click('#start')
  await guest.waitForFunction(()=>base.difficulty==='normal')
  assert.deepEqual(errors,[])
  info('Returned to solo without errors')
 }finally{await browser.close()}
}
run()
