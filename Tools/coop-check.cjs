'use strict'
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const root=path.resolve(__dirname,'..')
const output=process.argv.slice(2).find(option=>!option.startsWith('--'))
if(output)fs.mkdirSync(output,{recursive:true})
const photo=async(page,label)=>{
 if(output)await page.screenshot({path:path.join(output,'coop-'+label+'.jpg'),quality:91})
}
async function address(relay){
 const lines=createInterface({input:relay.stdout})
 for await(const line of lines)if(line.startsWith('Open on this computer:'))return line.split(' ').at(-1)
 throw Error('Failed to start relay')
}
async function run(){
 const relay=spawn('python',['-B','-u',path.join(root,'LAN.py'),'--local','--port','0'],{windowsHide:true,stdio:['ignore','pipe','inherit']})
 let browser
 try{
  const url=await address(relay)
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const source=fs.readFileSync(path.join(root,'RTS/game.js'),'utf8').replace(' function draw(now)',' window.inspect=()=>({sim,online,selected,parts,key,choose,focusX,focusZ}); function draw(now)')
  const errors=[]
  async function client(){
   const page=await browser.newPage({viewport:{width:1280,height:720}})
   page.setDefaultTimeout(180000)
   page.on('pageerror',error=>{console.error(error.stack?.slice(0,520)||error.message);errors.push(error.message)})
   page.on('response',async response=>{
    if(response.status()>=400)errors.push(response.url())
    if(response.url()!==url+'lan')return
    const reply=await response.json().catch(()=>null)
    if(reply?.error){console.error(reply.error);errors.push(reply.error)}
   })
   await page.route('**/RTS/game.js',route=>route.fulfill({contentType:'application/javascript',body:source}))
   return page
  }
  const host=await client(),guest=await client(),clients=[host,guest]
  await host.goto(pathToFileURL(path.join(root,'Play.html')).href)
  await host.waitForSelector('#start:enabled')
  await host.click('#lanSettings')
  assert.equal(await host.inputValue('#serverAddress'),await host.evaluate(()=>window.RIFTLINE_SERVER))
  await photo(host,'offline')
  await host.fill('#serverAddress','http://untrusted.invalid')
  await host.click('#connectServer')
  assert.match(await host.textContent('#lanError'),/HTTPS/)
  await host.click('#lanBack')
  await host.evaluate(url=>window.RIFTLINE_SERVER=url,url)
  await host.click('#multi')
  assert.ok(await host.isVisible('#lanLink'))
  assert.ok(await host.isHidden('#lanOffline'))
  await host.click('#lanBack')
  await host.click('#multi')
  await host.waitForURL(url+'#multiplayer')
  await host.waitForSelector('#lanLink:visible')
  await photo(host,'connecting')
  await host.waitForSelector('#lanMode:visible')
  assert.equal(await host.inputValue('#lanMode'),'coop')
  await host.selectOption('#lanFaction','US')
  await host.selectOption('#lanEnemy','CN')
  await host.selectOption('#lanDifficulty','hard')
  const learned=[65,20,15,10,12,30,0]
  await host.evaluate(profile=>localStorage.setItem('riftline.hard.v1.coop',JSON.stringify(profile)),learned)
  await host.selectOption('#lanMap','desert')
  await photo(host,'lobby')
  await host.click('#hostRoom')
  await host.waitForSelector('#roomCode:visible')
  const code=await host.textContent('#roomCode')
  assert.equal(await host.textContent('#lanHostSide'),'US · Joined')
  assert.equal(await host.isDisabled('#lanStart'),true)
  await photo(host,'waiting')
  const invite=await host.inputValue('#inviteUrl')
  assert.equal(invite,url+'#multiplayer='+code)
  await guest.goto(invite)
  await guest.waitForSelector('#lanFaction:visible')
  assert.equal(await guest.inputValue('#lanCode'),code)
  await guest.selectOption('#lanFaction','JP')
  await guest.click('#joinRoom')
  await host.waitForSelector('#lanStart:enabled')
  assert.equal(await host.textContent('#lanGuestSide'),'JP · Joined')
  assert.equal(await guest.isHidden('#lanStart'),true)
  assert.match(await guest.textContent('#lanWaitState'),/Waiting for the host/)
  await photo(host,'start')
  await photo(guest,'joined')
  await guest.click('#lanBack')
  await host.waitForSelector('#lanStart:disabled')
  await guest.click('#multi')
  await guest.click('#lanJoinTab')
  await guest.selectOption('#lanFaction','JP')
  await guest.fill('#lanCode',code)
  await guest.click('#joinRoom')
  await host.click('#lanStart')
  await Promise.all(clients.map(page=>page.waitForFunction(()=>window.inspect?.().sim?.time>0)))
  const states=await Promise.all(clients.map(async(page,seat)=>{
   await page.click('#army')
   const state=await page.evaluate(()=>{
    const {sim,online,selected,key,focusX,focusZ}=inspect()
    const armor=sim.units.filter(u=>!u.team&&u.code==='02')
    const enemy=sim.units.find(u=>u.team&&u.code==='02')
    const tank=selected.find(u=>u.code==='02')
    const order=sim.order([tank],-50,online.seat?70:-70)
    return {profile:online.base.rules.profile,allies:sim.rules.allies,team:sim.localTeam,seat:sim.commander,factions:sim.rules.factions,
     theme:sim.rules.theme,level:online.base.difficulty,keys:armor.map(u=>key(u.code,u)),enemy:key(enemy.code,enemy),
     own:selected.every(u=>u.commander===online.seat),count:selected.length,order,focusX,focusZ}
   })
   assert.equal(state.team,0)
   assert.equal(state.seat,seat)
   assert.equal(state.level,'hard')
   assert.deepEqual(state.profile,learned)
   assert.equal(state.theme,'desert')
   assert.deepEqual(state.factions,[seat?'JP':'US','CN'])
   assert.deepEqual(state.allies,['US','JP'])
   assert.deepEqual(state.keys,['US-02','JP-02'])
   assert.equal(state.enemy,'CN-02')
   assert.equal(state.count,7)
   assert.ok(state.own)
   assert.equal(state.order,'')
   await page.click('#tabs [data-id=train]')
   await page.click('#catalog [data-code=I1]')
   await photo(page,seat?'guest':'host')
   return state
  }))
  assert.notEqual(states[0].focusX,states[1].focusX)
  console.log('US and Japan have independent cameras, army selection, models and orders against hard China AI')
  await Promise.all(clients.map(page=>page.waitForFunction(()=>{
   const {sim}=inspect()
   return [0,1].every(seat=>sim.units.some(u=>!u.team&&u.commander===seat&&u.code==='02'&&u.goal?.z===(seat?70:-70))&&
    sim.units.filter(u=>!u.team&&u.commander===seat&&u.code==='I1').length===2)
  })))
  await guest.bringToFront()
  const controlled=await guest.evaluate(()=>{
   const {sim,choose,online}=inspect()
   const owned=sim.units.find(u=>u.code==='02'&&!u.team&&u.commander===online.seat)
   choose([owned])
   return owned.id
  })
  await guest.click('#pilot')
  await guest.waitForSelector('#pilotHud:visible')
  await guest.keyboard.down('w')
  try{
   await Promise.all(clients.map(page=>page.waitForFunction(id=>{
    const tank=inspect().sim.units.find(u=>u.id===id)
    return tank.direct&&Math.hypot(tank.direct.x,tank.direct.z)>.9
   },controlled)))
   const start=await host.evaluate(id=>{
    const unit=inspect().sim.units.find(u=>u.id===id)
    return {id,x:unit.x,z:unit.z}
   },controlled)
   await host.waitForFunction(({id,x,z})=>{
    const unit=inspect().sim.units.find(u=>u.id===id)
    return unit.direct&&Math.hypot(unit.x-x,unit.z-z)>.55
   },start)
  }finally{await guest.keyboard.up('w')}
  await guest.keyboard.press('v')
  await guest.waitForSelector('#pilotHud',{state:'hidden'})
  await Promise.all(clients.map(page=>page.waitForFunction(id=>!inspect().sim.units.find(u=>u.id===id).direct,controlled)))
  console.log('Guest entered Pilot, moved a Japanese tank on both clients and returned to command')
  const checkpoint=Math.max(300,Math.ceil(((await host.evaluate(()=>inspect().sim.netStatus.tick))+100)/100)*100)
  await Promise.all(clients.map(page=>page.waitForFunction(tick=>inspect().sim.netStatus.verified>=tick,checkpoint)))
  const enemyActivity=await guest.evaluate(()=>inspect().online.base.players[1].spent)
  assert.ok(enemyActivity>0,'AI did not take action')
  console.log('Both orders executed and recruits trained by both factions. AI active. Shared state verified at tick',checkpoint)
  await guest.evaluate(()=>{
   const {sim,choose}=inspect()
   choose([sim.units.find(u=>!u.team&&u.code==='B10'&&u.commander===0)])
  })
  const tankCard=guest.locator('#catalog [data-code="02"]')
  assert.equal(await tankCard.locator('img').getAttribute('data-model'),'US-02')
  await tankCard.click()
  await Promise.all(clients.map(page=>page.waitForFunction(()=>inspect().sim.units.some(u=>
    !u.team&&u.commander===0&&u.queue.some(q=>q.code==='02')))))
  assert.equal(await guest.evaluate(()=>inspect().sim.cancel('02')),'Nothing queued')
  await tankCard.click({button:'right'})
  await Promise.all(clients.map(page=>page.waitForFunction(()=>!inspect().sim.units.some(u=>
    !u.team&&u.queue.some(q=>q.code==='02')))))
  console.log('Partner factory selection, separate cancellation and shared queue updates verified')
  await host.bringToFront()
  await host.click('#pause')
  const handoff=process.argv.includes('--handoff')
  if(handoff){
   await guest.evaluate(()=>{
    const fetchNow=window.fetch.bind(window)
    window.fetch=async (url,init)=>{
     if(url==='/lan'&&JSON.parse(init.body).commands?.some(order=>order.op==='rally')){
      window.fetch=fetchNow
      await new Promise(resolve=>{window.resumeRally=resolve})
     }
     return fetchNow(url,init)
    }
    const {sim}=inspect()
    const factory=sim.units.find(u=>!u.team&&u.commander===1&&u.code==='B10')
    const error=sim.rally([factory],{x:-52,z:39})
    if(error)throw Error(error)
   })
   await guest.waitForFunction(()=>!!window.resumeRally)
  }
  const departing=host.waitForResponse(reply=>reply.url()===url+'lan'&&reply.request().postDataJSON()?.action==='leave')
  if(handoff)await host.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')))
  else await host.click('#quit')
  const departure=await departing
  assert.ok(departure.ok(),'Relay rejected the host leaving')
  assert.deepEqual(await departure.json(),{})
  if(handoff){
   const rally=guest.waitForResponse(reply=>reply.url()===url+'lan'&&
    reply.request().postDataJSON()?.commands?.some(order=>order.op==='rally'))
   await guest.evaluate(()=>window.resumeRally())
   const response=await rally
   assert.equal((await response.json()).left,0,'Guest order did not coincide with the handoff')
  }
  await guest.waitForFunction(()=>inspect().sim.netStatus.solo||inspect().sim.winner!==null)
  const state=await guest.evaluate(()=>({solo:inspect().sim.netStatus.solo,ended:inspect().sim.ended}))
  assert.equal(state.solo,true,state.ended||'Match ended before the guest took over')
  if(handoff)assert.ok(await guest.evaluate(()=>inspect().sim.units.some(u=>!u.team&&u.commander===1&&u.code==='B10'&&u.rally?.x===-52&&u.rally.z===39)))
  const before=await guest.evaluate(()=>inspect().sim.time)
  await guest.click('#army')
  await guest.waitForFunction(time=>inspect().sim.time>time+.5,before)
  assert.ok(await guest.evaluate(()=>inspect().sim.winner===null&&inspect().selected.length===16))
  assert.deepEqual(errors,[])
  console.log('Guest took over both armies after host left, AI match continues.')
 }finally{
  await browser?.close()
  relay.kill()
 }
}
run().catch(error=>{console.error(error);process.exitCode=1})

