'use strict'
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const output=process.argv[2]
const read=file=>fs.readFileSync(path.join(root,'RTS',file),'utf8')
const mobile=['I1','I5','02','08','11','I2','I3','I4','01','03','04','05A','05B','05C','05D','05F','06','07','09','10']
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:750}})
 page.setDefaultTimeout(18000)
 const errors=[]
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
 async function enter(code,viaButton=false){
  await select(code)
  await page.evaluate(()=>{
   const {scene,focusX,focusZ,zoom}=check()
   window.originalView={background:scene.background,fog:scene.fog,focusX,focusZ,zoom}
  })
  if(viaButton)await page.click('#pilot')
  else await page.keyboard.press('v')
  await page.waitForFunction(()=>check().pilot.active&&check().pilot.unit===hero)
  await frames()
  const view=await page.evaluate(()=>{
   const {pilot,parts,elevation}=check()
   const camera=pilot.camera,eye=camera.position
   return {perspective:camera.isPerspectiveCamera,hidden:!parts.get(hero).root.visible,offset:Math.hypot(hero.x-eye.x,hero.z-eye.z),
    height:eye.y-elevation(hero.x,hero.z)-hero.alt,valid:camera.projectionMatrix.elements.every(Number.isFinite)}
  })
  assert.ok(view.perspective&&view.hidden&&view.offset<1.25&&view.height>0&&view.valid,code+' '+JSON.stringify(view))
  assert.equal(await page.locator('#pilotHud').isVisible(),true)
  assert.equal(await page.locator('#pilotAim svg').isVisible(),true)
  assert.equal(await page.locator('#unitCard').isVisible(),false)
 }
 async function checkExit(){
  await page.waitForFunction(()=>!check().pilot.active&&(!hero.direct||!check().sim.units.includes(hero))&&!document.pointerLockElement)
  assert.equal(await page.locator('#pilotHud').isVisible(),false)
  assert.equal(await page.locator('#hud aside').isVisible(),true)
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
 async function exerciseTarget(ally){
  await page.evaluate(ally=>{
   const {sim,pilot}=check(),heading=pilot.heading
   window.aimPoint=range=>({x:hero.x+range*Math.cos(heading),z:hero.z+range*Math.sin(heading)})
   const far=aimPoint(110)
   window.target=sim.qaSpawn('B10',ally?0:1,far.x,far.z)
   if(ally)target.hp=150
  },ally)
  await page.waitForFunction(()=>check().parts.get(target)?.root)
  if(!ally){
   await frames()
   assert.ok(await page.evaluate(()=>!check().parts.get(target).root.visible&&!check().sim.visible(target)&&check().pilot.target!==target))
  }
  await page.evaluate(()=>Object.assign(target,aimPoint(6.5)))
  await page.waitForFunction(()=>check().pilot.target===target)
  await capture(ally?'engineer':'infantry')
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
  await page.evaluate(()=>Object.assign(target,aimPoint(110)))
  await page.waitForFunction(()=>check().pilot.target!==target)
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
  await exerciseTarget(false)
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
  await page.evaluate(()=>Object.defineProperty(document.getElementById('field'),'requestPointerLock',{value:undefined,configurable:true}))
  await enter('I5')
  await exerciseTarget(true)
  const pitch=await page.evaluate(()=>check().pilot.pitch)
  await page.keyboard.down('ArrowUp')
  try{await page.waitForFunction(old=>check().pilot.pitch>old+.01,pitch)}
  finally{await page.keyboard.up('ArrowUp')}
  await page.click('#leavePilot')
  await page.evaluate(()=>delete document.getElementById('field').requestPointerLock)
  await checkExit()
  console.log('Engineer repair and leave button passed.')
  for(const code of mobile.slice(2)){
   await enter(code)
   if(code==='11')assert.match(await page.locator('#pilotCondition').innerText(),/340 shield/i)
   if(['02','08','11'].includes(code)){
    await move()
    await capture(code)
   }
   if(code==='10')await page.evaluate(()=>{hero.hp=0})
   else await page.keyboard.press('v')
   await checkExit()
   console.log(code+' passed')
  }
  await enter('I1')
  await page.evaluate(()=>document.getElementById('pause').click())
  await page.waitForFunction(()=>!check().pilot.active&&check().paused)
  await page.click('#resume')
  await checkExit()
  await capture('returned')
  assert.deepEqual(errors,[])
  console.log('20 mobile classes, death, menu and RTS return passed.')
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
