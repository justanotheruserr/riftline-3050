'use strict'
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const output=process.argv[2]
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:750}})
 page.setDefaultTimeout(90000)
 const errors=[]
 page.on('pageerror',error=>{errors.push(String(error));console.log(String(error))})
 page.on('console',entry=>{if(entry.type()==='error'){errors.push(entry.text());console.log(entry.text().slice(0,900))}})
 const src=fs.readFileSync(path.join(root,'RTS/game.js'),'utf8')
 await page.route('**/RTS/game.js',route=>route.fulfill({contentType:'application/javascript',body:src.replace('let nextSeed=rollSeed()','let nextSeed=3050').replace(' function draw(now)',' window.check=()=>({sim,ui,scene,fx,sound,vapor,volley,citadels,parts,zoomTo:n=>{zoom=n;center()}}); function draw(now)')}))
 await page.addInitScript(()=>localStorage.setItem('riftline.client.1',JSON.stringify({mute:true,graphics:'fast'})))
 async function frame(name){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  if(!output)return
  fs.mkdirSync(output,{recursive:true})
  await page.screenshot({path:path.join(output,'citadel-'+name+'.jpg'),quality:93})
 }
 try{
  await page.goto(pathToFileURL(path.join(root,'Play.html')).href)
  await page.click('#start')
  await page.waitForFunction(()=>check().sim?.time>0)
  const result=await page.evaluate(()=>{
   const {sim,ui,sound,zoomTo,vapor}=check(),base=sim.units.find(u=>!u.team&&u.code==='B1')
   window.step=sim.step;sim.step=()=>{}
   window.sounds=[]
   const record=sound.event
   sound.event=(type,...args)=>{if(type.startsWith('citadel'))sounds.push(type);record(type,...args)}
   const emit=vapor.emit
   window.trails=[]
   vapor.emit=(type,origin,end,...args)=>{trails.push(end);emit(type,origin,end,...args)}
   sim.players[0].tech.lattice=true
   const error=sim.citadel(base.x+10,base.z-5)
   if(error)throw Error(error)
   window.site=sim.players[0].citadel
   ui.jump(site);zoomTo(56)
   step(1.15)
   window.shell=()=>check().scene.children.flatMap(entry=>entry.children).find(child=>child.material?.uniforms?.impacts)
   return {hp:site.hp}
  })
  assert.equal(result.hp,9000)
  await frame('drop')
  assert.equal(await page.evaluate(()=>shell().visible),false)
  await page.evaluate(()=>step(1.02))
  await frame('ready')
  await page.evaluate(()=>{
   const {sim}=check(),from={team:0,code:'citadel',x:site.x,z:site.z},to={x:site.x+citadelRules.radius,z:site.z}
   site.hp=6120
   step(1.7)
   sim.events.push({type:'citadelHit',from,to})
   const shooter=sim.units.find(unit=>unit.code==='I1'&&!unit.team)
   sim.events.push({type:'fire',from:shooter,to,blocked:true,citadelHit:to})
  })
  await page.waitForFunction(()=>trails.length>0)
  await page.evaluate(()=>step(.34))
  await frame('active')
  const state=await page.evaluate(()=>{
   const {sim,volley,fx}=check()
   const hits=shell().material.uniforms.impacts.value
   const shots=fx.filter(entry=>entry.other?.profile&&entry.other.x===site.x+citadelRules.radius)
   return {visible:shell().visible,hit:hits.some(hit=>hit.x===citadelRules.radius),ratio:shell().material.uniforms.strength.value,
    blocked:trails.some(end=>end.x===site.x+citadelRules.radius&&end.z===site.z&&Number.isFinite(end.y)),
    invalid:shots.some(shot=>!Number.isFinite(shot.other.y))||volley.some(event=>event.citadelHit&&event.citadelHit.x!==site.x+citadelRules.radius)}
  })
  assert.deepEqual(state,{visible:true,hit:true,ratio:.68,blocked:true,invalid:false})
  await page.evaluate(()=>{step(.37);check().zoomTo(24)})
  await frame('projector')
  await page.evaluate(()=>{
   const {sim}=check()
   sim.time=site.expires-.05
   step(.1)
  })
  await page.waitForFunction(()=>shell()?.material.uniforms.opacity.value<=1&&!check().sim.players[0].citadel)
  await page.evaluate(()=>step(.62))
  await page.waitForFunction(()=>!shell())
  assert.deepEqual(await page.evaluate(()=>sounds),['citadelDrop','citadelReady','citadelHit','citadelDown'])
  await page.evaluate(()=>{
   const {sim,zoomTo}=check()
   document.getElementById('motion').checked=true
   sim.citadel(site.x,site.z,1)
   step(2.15)
   zoomTo(56)
  })
  await frame('hostile')
  assert.deepEqual(await page.evaluate(()=>[shell().visible,shell().material.uniforms.opening.value,check().sim.players[1].citadel.maxHp]),[true,1,6000])
  assert.deepEqual(errors,[])
  console.log('Citadel drop, deployment, 9,000 HP, perimeter ripple, audio cues and expiry cleanup passed.')
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1})
