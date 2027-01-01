// Requires Python 3.9+, Chrome and playwright-core. Run node Tools/map-lan.cjs.
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const path=require('node:path')
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')

async function address(relay){
 const lines=createInterface({input:relay.stdout})
 for await(const line of lines){
  if(line.startsWith('Open on this computer:'))return line.split(' ').at(-1)
 }
 throw Error('Failed to start the local relay')
}

async function checkLobby(host){
 const errors=await host.evaluate(async()=>{
  const call=async(action,data)=>(await fetch('/lan',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({protocol:16,action,...data})})).json()
  const create=atlas=>call('create',{side:'US',theme:'grass',rules:{atlas}})
  const spec=Atlas.normalize({layout:'delta',scale:10,season:'winter'})
  const blocked=[]
  for(const patch of [{sandbox:true},{edits:[{kind:'road',x:0,z:0,r:16}]},{triggers:[{at:5,action:'grant'}]},
    {custom:{funds:4000,reserve:180,deposits:2,damage:true}},
    {seed:0},{scale:6},{day:'invalid'},{resources:2},{season:'summer'},{layout:'city'}]){
   blocked.push((await create({...spec,...patch})).error)
  }
  const {code,token}=await create(spec)
  const guest=await call('join',{side:'JP',code})
  const ready=(token,signature)=>call('sync',{code,token,signature,ready:true,commands:[],after:0,seq:1})
  const first=await ready(token,'A1-01234567')
  const second=await ready(guest.token,'A1-76543210')
  const again=await ready(token,'A1-01234567')
  await call('leave',{code,token})
  return {blocked,first:first.loading,second:second.error,again:again.error}
 })
 assert.ok(errors.blocked.every(message=>message?.startsWith('Map ')))
 assert.equal(errors.first,true)
 assert.match(errors.second,/signatures differ/)
 assert.equal(errors.second,errors.again)
 console.log('Rejected',errors.blocked.length,'ineligible recipes and stopped mismatched maps before tick 1')
}

async function run(){
 const relay=spawn('python',['-B','-u',path.join(__dirname,'../LAN.py'),'--local','--port','0'],
  {windowsHide:true,stdio:['ignore','pipe','inherit']})
 let browser
 try{
  const url=await address(relay)
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const errors=[],samples=[[],[]]
  const clients=await Promise.all([0,1].map(async team=>{
   const page=await browser.newPage({viewport:{width:1280,height:720}})
   page.setDefaultTimeout(180000)
   page.on('pageerror',error=>{console.error(error.message);errors.push(error.message)})
   await page.addInitScript(()=>{
    let factory
    Object.defineProperty(window,'createMatch',{get:()=>function(map,...args){
     const update=map.updateWorld
     if(update)map.updateWorld=function(view,clock){
      window.view=view
      return update.call(this,view,clock)
     }
     return window.base=factory(map,...args)
    },set:value=>factory=value})
   })
   await page.goto(url)
   await page.waitForSelector('#start:enabled')
   if(!team)await checkLobby(page)
   page.on('response',async response=>{
    if(response.status()>=400)errors.push(response.url())
    if(response.url()!==url+'lan')return
    const request=response.request(),outgoing=request.postDataJSON()
    const reply=await response.json().catch(()=>null)
    if(reply?.error){console.error(reply.error);errors.push(reply.error)}
    if(outgoing.action!=='sync'||!reply?.tick)return
    samples[team].push({tick:reply.tick,up:request.postDataBuffer().length,
     down:Number(response.headers()['content-length']),recipe:!!reply.rules?.atlas,compact:!reply.rules})
   })
   return page
  }))
  const [host,guest]=clients
  await host.click('#openAtlas')
  await host.click('[data-layout=delta]')
  for(const [param,choice] of Object.entries({scale:'10',sites:'3',day:'cycle',season:'winter',intensity:'1.5',volatility:'seeded'})){
   await host.selectOption('[data-param='+param+']',choice)
  }
  await host.fill('#seedValue','212064')
  await host.press('#seedValue','Tab')
  await host.check('#studioWeather')
  await host.click('#studioApply')
  await Promise.all(clients.map(page=>page.click('#multi')))
  await host.selectOption('#lanMode','versus')
  assert.equal(await host.inputValue('#lanMap'),'atlas')
  assert.match(await host.textContent('#lanRules'),/212064.*1600.*1080.*3 relays.*Winter.*Seeded fronts/)
  await host.click('#hostRoom')
  await host.waitForSelector('#roomCode:visible')
  await guest.click('#lanJoinTab')
  await guest.fill('#lanCode',await host.textContent('#roomCode'))
  await guest.click('#joinRoom')
  await host.click('#lanStart')
  await Promise.all(clients.map(page=>page.waitForFunction(()=>window.view?.time>0)))
  const region=await Promise.all(clients.map((page,team)=>page.evaluate(team=>{
   const {atlas,halfX,halfZ}=FIELD
   const own=view.units.filter(unit=>unit.team===0&&!unit.building)
   const sight=own.every(unit=>view.sight(unit)===base.sight(base.units.find(u=>u.id===unit.id)))
   const order=view.order(own,team?-736:736,team?470:-470)
   const relay=view.relays[0]
   return {spec:atlas.spec,halfX,halfZ,signature:atlas.signature,version:view.environment.signature,
    aligned:view.environment===base.environment&&view.weather===base.weather&&view.environment.night>0,
    weather:base.rules.weather,kind:relay.kind,reserve:relay.reserve,sites:view.relays.length,order,sight}
  },team)))
  assert.deepEqual(region[0],region[1])
  const map=region[0]
  assert.equal(map.signature,map.version)
  assert.equal(map.spec.layout,'delta')
  assert.equal(map.spec.seed,212064)
  assert.equal(map.spec.season,'winter')
  assert.equal(map.spec.volatility,'seeded')
  assert.equal(map.spec.intensity,1.5)
  assert.deepEqual([map.halfX,map.halfZ,map.sites,map.kind,map.reserve],[800,540,3,'exchange',180])
  assert.equal(map.aligned&&map.sight&&map.weather,true)
  assert.equal(map.order,'')
  console.log('Both views agree on map',map.signature,'and expose the forecast, lighting, sight and exchange reserve')
  await Promise.all(clients.map(page=>page.waitForFunction(()=>
   base.units.some(u=>!u.team&&u.goal?.x>710&&u.goal.z< -450)&&
   base.units.some(u=>u.team&&u.goal?.x< -710&&u.goal.z>450))))
  const checkpoint=Math.ceil((await host.evaluate(()=>view.netStatus.tick)+110)/100)*100
  await Promise.all(clients.map(page=>page.waitForFunction(tick=>view.netStatus.verified>=tick,checkpoint)))
  for(const [team,series] of samples.entries()){
   const elapsed=(series.at(-1).tick-series[0].tick)/20
   assert.ok(elapsed>0&&!series.some(sample=>sample.recipe))
   assert.ok(series.slice(1).every(sample=>sample.compact))
   const rate=key=>Math.round(series.slice(1).reduce((total,row)=>total+row[key],0)/elapsed)
   console.log({team,verified:checkpoint,seconds:elapsed,syncs:series.length-1,
    requestBodyBytesPerSecond:rate('up'),responseBodyBytesPerSecond:rate('down')})
  }
  assert.deepEqual(errors,[])
 }finally{
  await browser?.close()
  relay.kill()
 }
}
run().catch(error=>{console.error(error);process.exitCode=1})
