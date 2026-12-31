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
   const {root,body,field,length}=parts.get(ship)
   const rest=body.position.x
   window.meshes=[]
   body.traverse(node=>{if(node.isMesh)meshes.push([node,node.material])})
   window.warpView=()=>{
    const projection=root.getObjectByName('WarpBlueprint')
    const gates=root.parent.children.filter(child=>child.name==='WarpGate')
    const surface=meshes[0][0].material
    const plane=(Array.isArray(surface)?surface[0]:surface).clippingPlanes?.[0]
    const center=root.localToWorld(root.position.clone().set(body.position.x-rest,0,0))
    const axis=root.position.clone().set(length*.5,0,0).applyQuaternion(root.quaternion)
    return {
     x:ship.x,z:ship.z,offset:(body.position.x-rest)*root.scale.x,
     blueprint:!!projection?.visible&&projection.position.x===rest,
     shield:field.visible,gateCount:gates.length,
     atGate:gates.some(gate=>gate.visible&&Math.abs(plane.distanceToPoint(gate.position))<.0001),
     nose:plane?.distanceToPoint(center.clone().sub(axis)),
     stern:plane?.distanceToPoint(center.add(axis)),
     restored:!projection&&body.position.x===rest&&field.visible&&gates.length===0&&
      meshes.every(([node,material])=>node.material===material)
    }
   }
   return pos({x:ship.x+18,z:ship.z})
  })
  assert.equal(await frame('before'),0)
  const before=await page.evaluate(()=>warpView())
  assert.ok(before.restored)
  await page.click('#warp')
  await page.mouse.click(dest.x,dest.y)
  await page.waitForFunction(()=>ship.warp&&check().warps.count===1)
  assert.equal(await frame('charge',.72),1)
  assert.equal(await frame('out',.39),1)
  assert.ok(await page.evaluate(()=>meshes.length&&meshes.every(([node,material])=>node.material!==material)))
  assert.equal(await frame('crossing',.32),1)
  const leaving=await page.evaluate(()=>warpView())
  assert.ok(leaving.atGate&&leaving.offset<0&&leaving.nose<0&&leaving.stern>0&&!leaving.shield)
  assert.deepEqual([leaving.x,leaving.z],[before.x,before.z])
  assert.equal(await frame('arrive',.37),2)
  const image=await page.evaluate(()=>warpView())
  assert.ok(image.blueprint&&image.gateCount===2&&image.atGate&&image.nose<0&&image.stern<0)
  assert.notEqual(image.x,before.x)
  assert.equal(await frame('in',.24),2)
  const entering=await page.evaluate(()=>warpView())
  assert.ok(entering.atGate&&entering.offset>0&&entering.offset<image.offset&&entering.nose>0&&entering.stern<0)
  assert.deepEqual([entering.x,entering.z],[image.x,image.z])
  assert.equal(await frame('after',.55),0)
  assert.ok(await page.evaluate(()=>!ship.warp&&warpView().restored))
  assert.deepEqual(await page.evaluate(()=>sounds),['warpCharge','warpArrive','warpReady'])
  await page.evaluate(()=>{
   document.getElementById('motion').checked=true
   ship.warpReadyAt=0
   const err=check().sim.warp([ship],ship.x-18,ship.z)
   if(err)throw Error(err)
  })
  assert.equal(await frame('reduced',1.18),0)
  assert.ok(await page.evaluate(()=>ship.warp&&warpView().restored))
  assert.equal(await frame('reduced-end',1.4),0)
  assert.ok(await page.evaluate(()=>!ship.warp&&warpView().restored))
  assert.deepEqual(errors,[])
  console.log('Chrome passed Warp Drive targeting, portal crossings, blueprint, wake, shield and hull restoration, audio sequence, reduced motion')
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
