'use strict'
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),output=process.argv[2]

async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:750}})
  page.setDefaultTimeout(65000)
  const errors=[]
  page.on('pageerror',error=>{if(!errors.length)console.error(error.message);errors.push(error.message)})
  page.on('console',entry=>{if(entry.type()==='error'&&errors.length<2){errors.push(entry.text().slice(0,1200));console.error(errors.at(-1))}})
  const src=fs.readFileSync(path.join(root,'RTS/game.js'),'utf8')
  const exposed=' window.check=()=>({sim,parts,ui,sound,choose,pos,warps,zoomTo:n=>{zoom=n;center()}}); function draw(now)'
  await page.route('**/RTS/game.js',route=>route.fulfill({contentType:'application/javascript',body:
   src.replace('let nextSeed=rollSeed()','let nextSeed=3050').replace(' function draw(now)',exposed)}))
  await page.addInitScript(()=>localStorage.setItem('riftline.client.1',JSON.stringify({mute:true,graphics:'fast',motion:false})))
  async function frame(name,seconds=0){
   const result=await page.evaluate(async dt=>{
    if(dt)step(dt)
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
    return check().warps.count
   },seconds)
   if(output){
    fs.mkdirSync(output,{recursive:true})
    await page.screenshot({path:path.join(output,'warp-'+name+'.jpg'),quality:93})
   }
   return result
  }
  await page.goto(pathToFileURL(path.join(root,'Play.html')).href)
  await page.click('#start')
  await page.waitForFunction(()=>check().sim?.time>0)
  await page.evaluate(()=>{
   const {sim,ui,choose,zoomTo,sound}=check()
   window.step=sim.step;sim.step=()=>{}
   window.sounds=[]
   const record=sound.event
   sound.event=(type,...args)=>{if(type.startsWith('warp'))sounds.push(type);record(type,...args)}
   sim.players[0].credits=10000
   Object.assign(sim.players[0].tech,{warp:true,heavy:true})
   const err=sim.buy('11')
   if(err)throw Error(err)
   step(40)
   window.ship=sim.units.find(unit=>!unit.team&&unit.code==='11')
   sim.stop([ship])
   ship.x+=26;ship.z-=14
   ship.alt=5.8;ship.angle=.5
   ui.jump({x:ship.x+9,z:ship.z-4})
   zoomTo(31);choose([ship])
   document.getElementById('motion').checked=false
  })
  await page.waitForFunction(()=>check().parts.get(ship)?.root?.visible)
  const dest=await page.evaluate(()=>{
   const {parts,pos}=check()
   window.meshes=[]
   parts.get(ship).body.traverse(node=>{if(node.isMesh)meshes.push([node,node.material])})
   return pos({x:ship.x+18,z:ship.z})
  })
  assert.equal(await frame('before'),0)
  await page.click('#warp')
  await page.mouse.click(dest.x,dest.y)
  await page.waitForFunction(()=>ship.warp&&check().warps.count===1)
  assert.equal(await frame('charge',.72),1)
  assert.equal(await frame('out',.39),1)
  assert.ok(await page.evaluate(()=>meshes.length&&meshes.every(([node,material])=>node.material!==material)))
  assert.equal(await frame('arrive',.56),2)
  assert.equal(await frame('in',.235),2)
  assert.equal(await frame('after',.7),0)
  assert.ok(await page.evaluate(()=>!ship.warp&&meshes.every(([node,material])=>node.material===material)))
  assert.deepEqual(await page.evaluate(()=>sounds),['warpCharge','warpArrive','warpReady'])
  await page.evaluate(()=>{
   document.getElementById('motion').checked=true
   ship.warpReadyAt=0
   const err=check().sim.warp([ship],ship.x-18,ship.z)
   if(err)throw Error(err)
  })
  assert.equal(await frame('reduced',1.18),0)
  assert.equal(await frame('reduced-end',1.4),0)
  assert.deepEqual(errors,[])
  console.log('Chrome passed Warp Drive targeting, charge, departing hull, simultaneous wake and arrival, material restoration, audio sequence, reduced motion')
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
