'use strict'
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const output=process.argv[2]
const read=file=>fs.readFileSync(path.join(root,'RTS',file),'utf8')
const mobile=['I1','I5','I6','02','08','11','I2','I3','I4','01','03','04','05A','05B','05C','05D','05F','06','07','09','10']
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:750}})
 page.setDefaultTimeout(18000)
 const errors=[]
 const interiors=new Map()
 page.on('pageerror',error=>{errors.push(String(error));console.log(error.stack?.slice(0,780)||String(error))})
 page.on('console',entry=>{if(entry.type()==='error'){errors.push(entry.text());console.log(entry.text().slice(0,520))}})
 const game=read('game.js').replace('let nextSeed=rollSeed()','let nextSeed=3050')
  .replace(' function draw(now)',' window.check=()=>({sim,choose,ui,focusX,focusZ,zoom,parts,pilot,scene,elevation,selected,paused}); function draw(now)')
 const sim=read('sim.js').replace('  function spawn(code,team,','  sim.qaSpawn=spawn; function spawn(code,team,')
 for(const [name,body] of [['game',game],['sim',sim]]){
  await page.route('**/RTS/'+name+'.js',route=>route.fulfill({contentType:'application/javascript',body}))
 }
 await page.addInitScript(()=>localStorage.setItem('riftline.client.1',JSON.stringify({mute:true,graphics:'fast'})))
 const frames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 async function capture(name){
  if(!output)return
  fs.mkdirSync(output,{recursive:true})
  await page.screenshot({path:path.join(output,'first-person-'+name+'.jpg'),quality:92})
 }
 async function select(code){
  await page.evaluate(code=>{
   const {sim,choose,ui}=check()
   if(window.hero?.hp>0)Object.assign(hero,{x:base.x-21,z:base.z+staged++*3,stance:'passive'})
   window.hero=sim.qaSpawn(code,0,base.x+23,base.z+5)
   hero.stance='passive'
   choose([hero])
   ui.jump(hero)
  },code)
  await page.waitForFunction(()=>check().parts.get(hero)?.root?.visible)
 }
 async function pointerMode(mode){
  await page.evaluate(mode=>{
   const field=document.getElementById('field')
   window.lockRequests=0
   delete field.requestPointerLock
   if(mode==='native')return
   const reject=()=>{
    window.lockRequests++
    return Promise.reject(new DOMException('Pointer lock denied','NotAllowedError'))
   }
   Object.defineProperty(field,'requestPointerLock',{value:mode==='denied'?reject:undefined,configurable:true})
  },mode)
 }
 async function checkCursor(){
  const samples=await page.evaluate(()=>{
   const button=document.getElementById('leavePilot').getBoundingClientRect()
   const spots=[[innerWidth/2,innerHeight/2],[7,12],[innerWidth-7,innerHeight-7],[50,innerHeight-60]]
   if(button.width)spots.push([button.left+5,button.top+5],[button.right-22,button.top+button.height/2])
   return spots.map(([x,y])=>{
    const node=document.elementFromPoint(x,y)
    return {node:node.id||node.tagName,cursor:getComputedStyle(node).cursor}
   })
  })
  assert.ok(samples.every(item=>item.cursor==='none'),'visible pointer in Pilot '+JSON.stringify(samples))
  assert.equal(await page.locator('#unitCard').isVisible(),false)
 }
 async function enter(code,viaButton=false,reuse=false){
  if(!reuse)await select(code)
  await page.evaluate(()=>{
   const {scene,focusX,focusZ,zoom}=check()
   const cursor=getComputedStyle(document.getElementById('field')).cursor
   window.originalView={background:scene.background,fog:scene.fog,focusX,focusZ,zoom,cursor}
  })
  if(viaButton)await page.click('#pilot')
  else await page.keyboard.press('v')
  await page.waitForFunction(()=>check().pilot.active&&check().pilot.unit===hero)
  await frames()
  const view=await page.evaluate(()=>{
   const {pilot,parts,elevation}=check()
   const camera=pilot.camera,eye=camera.position
   const expected=1/Math.tan(camera.fov*Math.PI/360)
   return {perspective:camera.isPerspectiveCamera,hidden:!parts.get(hero).root.visible,offset:Math.hypot(hero.x-eye.x,hero.z-eye.z),
    height:eye.y-elevation(hero.x,hero.z)-hero.alt,valid:camera.projectionMatrix.elements.every(Number.isFinite),
    fov:camera.fov,projectionError:Math.abs(camera.projectionMatrix.elements[5]-expected)}
  })
  assert.ok(view.perspective&&view.hidden&&view.offset<1.25&&view.height>0&&view.valid,code+' '+JSON.stringify(view))
  assert.ok(view.projectionError<1e-5&&view.fov>60,code+' entered zoomed '+JSON.stringify(view))
  const shape=await page.evaluate(()=>{
   const model=check().pilot.camera.children.find(item=>item.isGroup)
   const sizes=[]
   model.traverse(mesh=>{
    if(mesh.isMesh){
     const vertices=mesh.geometry.attributes.position
     sizes.push(vertices.count,...vertices.array.slice(0,6))
    }
   })
   return {name:model.name,sizes}
  })
  assert.ok(shape.name.endsWith('-'+code)&&shape.sizes.length>0,code+' is missing its cockpit or equipment')
  interiors.set(code,shape.sizes.join('/'))
  assert.equal(await page.locator('#pilotHud').isVisible(),true)
  assert.equal(await page.locator('#pilotAim svg').isVisible(),true)
  await checkCursor()
 }
 async function checkExit(){
  await page.waitForFunction(()=>!check().pilot.active&&(!hero.direct||!check().sim.units.includes(hero))&&!document.pointerLockElement)
  assert.equal(await page.locator('#pilotHud').isVisible(),false)
  assert.equal(await page.locator('#hud aside').isVisible(),true)
  assert.ok(await page.evaluate(()=>{
   const style=getComputedStyle(document.getElementById('field'))
   return style.cursor===originalView.cursor&&style.cursor!=='none'
  }),'RTS cursor did not return')
  assert.ok(await page.evaluate(()=>{
   const {scene,focusX,focusZ,zoom,pilot}=check()
   return !scene.children.includes(pilot.camera)&&scene.background===originalView.background&&scene.fog===originalView.fog&&
    zoom===originalView.zoom&&Math.hypot(focusX-originalView.focusX,focusZ-originalView.focusZ)<.05
  }),'RTS camera or lighting did not reset')
  if(await page.evaluate(()=>hero.hp>0))await page.waitForFunction(()=>check().parts.get(hero)?.root?.visible)
 }
 async function move(key='w'){
  const start=await page.evaluate(key=>{
   const heading=check().pilot.heading+({w:0,d:Math.PI/2,s:Math.PI,a:-Math.PI/2})[key]
   return {x:hero.x,z:hero.z,dx:Math.cos(heading),dz:Math.sin(heading)}
  },key)
  await page.keyboard.down(key)
  try{await page.waitForFunction(start=>(hero.x-start.x)*start.dx+(hero.z-start.z)*start.dz>.6,start)}
  finally{await page.keyboard.up(key)}
  await frames()
  const distance=await page.evaluate(()=>Math.hypot(hero.x-check().pilot.camera.position.x,hero.z-check().pilot.camera.position.z))
  assert.ok(distance<1.25,'camera lost moving unit')
 }
 async function overlap(zoomFirst){
  const first=zoomFirst?'right':'left',second=zoomFirst?'left':'right'
  const initial=await page.evaluate(()=>target.hp)
  await page.mouse.down({button:first})
  try{
   await page.waitForFunction(zoom=>zoom?check().pilot.camera.getEffectiveFOV()<48:hero.direct?.fire,zoomFirst)
   await page.mouse.down({button:second})
   await page.waitForFunction(initial=>hero.direct?.fire&&check().pilot.camera.getEffectiveFOV()<48&&target.hp<initial,initial)
   await page.mouse.up({button:first})
   await page.waitForFunction(zoom=>{
    const fov=check().pilot.camera.getEffectiveFOV()
    return zoom?hero.direct?.fire&&fov>65:!hero.direct?.fire&&fov<48
   },zoomFirst)
   await checkCursor()
  }finally{
   await page.mouse.up({button:second})
  }
  await page.waitForFunction(()=>!hero.direct?.fire&&check().pilot.camera.getEffectiveFOV()>65)
  const idle=await page.evaluate(()=>({until:check().sim.time+Math.max(hero.cooldown,.1)+.2,hp:target.hp}))
  await page.waitForFunction(until=>check().sim.time>=until,idle.until)
  assert.equal(await page.evaluate(()=>target.hp),idle.hp,'continued shooting after releasing both buttons')
 }
 async function exerciseTarget(ally,replay=false){
  await page.evaluate(ally=>{
   const {sim,pilot}=check(),heading=pilot.heading
   window.aimPoint=range=>({x:hero.x+range*Math.cos(heading),z:hero.z+range*Math.sin(heading)})
   const far=aimPoint(110)
   if(window.target)Object.assign(target,{x:base.x-55,z:base.z+20})
   window.target=sim.qaSpawn(hero.code==='I6'?'I1':'B10',ally?0:1,far.x,far.z)
   if(ally)target.hp=Math.min(150,target.maxHp/2)
  },ally)
  await page.waitForFunction(()=>check().parts.get(target)?.root)
  if(!ally){
   await frames()
   assert.ok(await page.evaluate(()=>!check().parts.get(target).root.visible&&!check().sim.visible(target)&&check().pilot.target!==target))
  }
  await page.evaluate(()=>Object.assign(target,aimPoint(6.5)))
  await page.waitForFunction(()=>check().pilot.target===target)
  if(!replay)await capture(ally?'engineer':'infantry')
  const initial=await page.evaluate(()=>target.hp)
  if(ally)await page.keyboard.down('Space')
  else await page.mouse.down()
  try{
   await page.waitForFunction(({initial,ally})=>ally?target.hp>initial:target.hp<initial,{initial,ally})
  }finally{
   if(ally)await page.keyboard.up('Space')
   else await page.mouse.up()
  }
  assert.equal(await page.evaluate(()=>check().paused),false)
  if(!ally){
   await overlap(true)
   await overlap(false)
  }
  await page.evaluate(()=>Object.assign(target,aimPoint(110)))
  await page.waitForFunction(()=>check().pilot.target!==target)
 }
 async function overlappingContacts(){
  await page.evaluate(()=>{
   const far=aimPoint(17)
   window.distant=check().sim.qaSpawn('I1',1,far.x,far.z)
   distant.stance='passive'
  })
  await page.waitForFunction(()=>check().pilot.target===distant)
  assert.match(await page.locator('#pilotTarget').innerText(),/out of range/i)
  assert.equal(await page.locator('#pilotRange').isVisible(),true)
  const beyond=await page.locator('#pilotRange').innerText()
  assert.match(beyond,/\d/)
  await page.evaluate(()=>{
   const near=aimPoint(5)
   window.closeContact=check().sim.qaSpawn('I1',1,near.x,near.z+.2)
   closeContact.stance='passive'
  })
  await frames()
  assert.ok(await page.evaluate(()=>check().pilot.target===closeContact&&check().sim.visible(distant)),
   'a distant contact hid a nearby target in the reticle')
  assert.doesNotMatch(await page.locator('#pilotTarget').innerText(),/out of range/i)
  assert.notEqual(await page.locator('#pilotRange').innerText(),beyond)
  await page.mouse.down()
  try{await page.waitForFunction(()=>closeContact.hp<closeContact.maxHp)}
  finally{await page.mouse.up()}
  assert.ok(await page.evaluate(()=>distant.hp===distant.maxHp))
  await page.evaluate(()=>{
   Object.assign(distant,aimPoint(130))
   Object.assign(closeContact,aimPoint(135))
  })
  await page.waitForFunction(()=>!check().pilot.target)
 }
 async function fallbackControls(){
  await pointerMode('denied')
  await select('I1')
  await page.hover('#selection')
  await page.waitForSelector('#unitCard',{state:'visible'})
  await enter('I1',false,true)
  assert.equal(await page.evaluate(()=>!!document.pointerLockElement),false)
  const attempts=await page.evaluate(()=>window.lockRequests)
  assert.ok(attempts>0)
  await exerciseTarget(false,true)
  assert.ok(await page.evaluate(()=>window.lockRequests)>attempts,'mouse press did not retry pointer lock')
  await page.keyboard.down('w')
  await page.mouse.down({button:'right'})
  await page.mouse.down()
  await page.waitForFunction(()=>hero.direct?.fire&&hero.moving&&check().pilot.camera.getEffectiveFOV()<40)
  await page.keyboard.press('Escape')
  await checkExit()
  await page.mouse.up()
  await page.mouse.up({button:'right'})
  await page.keyboard.up('w')
  await frames()
  assert.ok(await page.evaluate(()=>check().selected[0]===hero&&!hero.goal&&!hero.direct&&!hero.moving),
   'movement or order leaked out of Pilot')
  await enter('I1',false,true)
  await frames()
  assert.ok(await page.evaluate(()=>!hero.direct.fire&&!hero.moving&&!hero.direct.x&&!hero.direct.z),
   'held input leaked into the next Pilot session')
  await page.keyboard.press('v')
  await checkExit()
  await pointerMode('native')
  console.log('Denied lock, retries, overlapping mouse buttons, held input exit and projection reset passed.')
 }
 try{
  await page.goto(pathToFileURL(path.join(root,'Play.html')).href,{timeout:120000})
  await page.click('#start',{timeout:120000})
  await page.waitForFunction(()=>check().sim?.time>0,null,{timeout:90000})
  await page.evaluate(()=>{
   const {sim,choose}=check()
   window.staged=0
   window.base=sim.units.find(unit=>!unit.team&&unit.code==='B1')
   for(const unit of sim.units)if(!unit.building)unit.stance='passive'
   choose([base])
  })
  const eligible=()=>page.evaluate(()=>{
   const button=document.getElementById('pilot')
   return button.getClientRects().length>0&&!button.disabled
  })
  assert.equal(await eligible(),false,'building should not be pilotable')
  await page.evaluate(()=>check().choose(check().sim.units.filter(unit=>!unit.team&&!unit.building).slice(0,2)))
  assert.equal(await eligible(),false,'multiple selection should not be pilotable')
  await enter('I1',true)
  await page.waitForFunction(()=>document.pointerLockElement===document.getElementById('field'))
  await exerciseTarget(false)
  await overlappingContacts()
  for(const key of ['w','s','a','d'])await move(key)
  const previous=await page.evaluate(()=>check().pilot.heading)
  await page.mouse.down()
  await page.mouse.move(740,390,{steps:5})
  await page.mouse.up()
  await page.waitForFunction(previous=>Math.abs(check().pilot.heading-previous)>.015,previous)
  const fieldOfView=await page.evaluate(()=>check().pilot.camera.getEffectiveFOV())
  await page.mouse.down({button:'right'})
  try{await page.waitForFunction(fov=>check().pilot.camera.getEffectiveFOV()<fov-1,fieldOfView)}
  finally{await page.mouse.up({button:'right'})}
  await page.keyboard.press('Escape')
  await checkExit()
  console.log('Infantry HUD, movement, fog, fire, mouse look, zoom and Escape passed.')
  await pointerMode('missing')
  await enter('I5')
  await exerciseTarget(true)
  const pitch=await page.evaluate(()=>check().pilot.pitch)
  await page.keyboard.down('ArrowUp')
  try{await page.waitForFunction(old=>check().pilot.pitch>old+.01,pitch)}
  finally{await page.keyboard.up('ArrowUp')}
  await page.hover('#leavePilot')
  await checkCursor()
  await page.click('#leavePilot')
  await checkExit()
  console.log('Engineer repair and leave button passed.')
  await fallbackControls()
  for(const code of mobile.slice(2)){
   await enter(code)
   if(code==='I6')await exerciseTarget(true,true)
   if(code==='11')assert.match(await page.locator('#pilotCondition').innerText(),/340 shield/i)
   if(['02','08','11'].includes(code))await move()
   await capture(code)
   if(code==='10')await page.evaluate(()=>{hero.hp=0})
   else await page.keyboard.press('v')
   await checkExit()
   console.log(code+' passed')
  }
  assert.equal(new Set(interiors.values()).size,mobile.length,'Each class should have distinct geometry')
  await page.setViewportSize({width:1024,height:690})
  await enter('02')
  for(const [width,height] of [[1024,690],[800,540]]){
   await page.setViewportSize({width,height})
   await frames()
   assert.ok(await page.evaluate(()=>{
    const box=id=>document.getElementById(id).getBoundingClientRect()
    return box('pilotVitals').right<box('pilotKeys').left&&box('pilotKeys').bottom<=innerHeight&&
      box('pilotKeys').top>box('pilotAim').top+40&&box('pilotCallsign').right<box('leavePilot').left
   }), 'overlapping pilot displays at '+width+'x'+height)
   await capture('compact-'+width)
  }
  await page.keyboard.press('v')
  await checkExit()
  await page.setViewportSize({width:1280,height:750})
  await enter('I1')
  await page.evaluate(()=>document.getElementById('pause').click())
  await page.waitForFunction(()=>!check().pilot.active&&check().paused)
  await page.click('#resume')
  await checkExit()
  await capture('returned')
  assert.deepEqual(errors,[])
  console.log(mobile.length+' mobile classes, death, menu and RTS return passed.')
 }catch(error){
  await capture('failure').catch(()=>{})
  const detail=await page.evaluate(()=>{
   const {pilot,sim,parts,paused}=check()
   return {code:window.hero?.code,sim:sim.time,active:pilot.active,heading:pilot.heading,pitch:pilot.pitch,
    locked:!!document.pointerLockElement,target:pilot.target?.id,expected:window.target?.id,seen:parts.get(window.target)?.seen,
    direct:window.hero?.direct,paused}
  }).catch(()=>null)
  console.error(detail)
  throw error
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1})
