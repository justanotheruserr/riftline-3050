'use strict'
const {chromium}=require('playwright-core')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const root=path.join(__dirname,'..')
async function test(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',entry=>{if(entry.type()==='error')errors.push(entry.text().slice(0,500))})
  for(const file of ['vendor/three-r180','RTS/finish','RTS/unit-detail','RTS/unit-batch','RTS/running-gear','RTS/tracers','RTS/plumes','RTS/vapor']){
   await page.addScriptTag({path:path.join(root,file+'.js')})
  }
  const game=fs.readFileSync(path.join(root,'RTS/game.js'),'utf8')
  const chunk=(start,end)=>game.slice(game.indexOf(start),game.indexOf(end,game.indexOf(start)))
  const source=chunk(' const urls={}',' loading.phase(\'Preparing light')+chunk(' function articulate(',' const gear=createRunningGear')+chunk(' async function model(id)',' const studio=new T.Scene()')
  const assets=Object.fromEntries(['US-01','US-I1','AX-04','US-05D'].map(name=>[name,fs.readFileSync(path.join(root,'GLB',name+'.glb')).toString('base64')]))
  const result=await page.evaluate(async({source,assets})=>{
   window.cacheGLB=assets
   const load=new Function('return (async()=>{'+source+
    'const min=Math.min,max=Math.max,sin=Math.sin,cos=Math.cos,clamp=(v,a,b)=>min(b,max(a,v)),vec=(...args)=>new T.Vector3(...args),loader=new GLTFLoader(),pool={},gear=createRunningGear(T),finish=createSurfaceFinish(T);return {T,model,gear}})()')
   const {T,model,gear}=await load()
   const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
   renderer.setSize(800,450)
   renderer.shadowMap.enabled=true
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-22,22,12.375,-12.375,.1,125)
   camera.position.set(0,40,24)
   camera.lookAt(0,0,0)
   const sun=new T.DirectionalLight(0xffffff,3)
   sun.position.set(-13,24,8)
   sun.castShadow=true
   Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25})
   sun.shadow.camera.updateProjectionMatrix()
   scene.add(sun,new T.HemisphereLight(0xfafaff,0x999999,1))
   const entries=[]
   for(const [row,id] of Object.keys(assets).entries()){
    const {obj,size,base}=await model(id)
    for(let i=0;i<8;i++){
     const root=new T.Group(),body=obj.clone()
     root.add(body)
     scene.add(root)
     root.scale.setScalar((row===1?1.65:3.9)/Math.max(size.x,size.z,size.y))
     root.position.set((i-3.5)*5,0,(row-1.5)*5)
     root.rotation.y=.12*i
     body.position.y=-base
     const turret=body.getObjectByName('Turret')
     if(turret)turret.rotation.y=-i*.18
     const entry={root,body,template:obj}
     gear.attach(entry)
     if(entry.drive)gear.roll(entry,{angle:i*.18},i*.28,0)
     body.traverse(mesh=>{if(mesh.morphTargetInfluences&&row===1)mesh.morphTargetInfluences[0]=.08*i})
     entries.push(entry)
    }
   }
   entries[4].root.visible=false
   function frame(){
    renderer.render(scene,camera)
    const gl=renderer.getContext(),pixels=new Uint8Array(800*450*4)
    gl.readPixels(0,0,800,450,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pixels}
   }
   const original=frame()
   const batches=createUnitBatches(T,scene)
   for(const entry of entries)batches.attach(entry,entry.template)
   const grouped=frame()
   let difference=0,total=0
   for(let i=0;i<original.pixels.length;i+=4){
    for(let channel=0;channel<3;channel++){
     difference+=Math.abs(original.pixels[i+channel]-grouped.pixels[i+channel])
     total+=original.pixels[i+channel]
    }
   }
   const activeBatches=()=>scene.children.filter(mesh=>mesh.isInstancedMesh&&mesh.visible)
   scene.onBeforeRender(renderer,scene,new T.PerspectiveCamera())
   const pilotBypass=!activeBatches().length&&entries.every(entry=>entry.body.visible)
   scene.onAfterRender()
   for(let index=0;index<8;index++)entries[index].root.visible=index<3
   scene.onBeforeRender(renderer,scene,camera)
   const visibleCounts=[...new Set(activeBatches().map(batch=>batch.count))].sort()
   scene.onAfterRender()
   for(const entry of entries)batches.detach(entry)
   const released=scene.children.filter(mesh=>mesh.isInstancedMesh).length===0
   const instrument={stamps:0}
   const canvas=document.createElement('canvas')
   canvas.width=1280;canvas.height=720
   const ctx=canvas.getContext('2d')
   for(const op of ['drawImage','stroke','fill','fillRect']){
    const original=ctx[op].bind(ctx)
    ctx[op]=(...args)=>{instrument.stamps++;original(...args)}
   }
   const tracers=createTracers(ctx),plumes=createPlumes(ctx),smoke=new T.Scene(),vapor=createVapor(T,smoke)
   const detailTest=detail=>{
    vapor.reset()
    instrument.stamps=0
    for(let i=0;i<96;i++){
     const id=['US-01','US-I1','AX-04','JP-09','CN-02','RU-07'][i%6]
     const kind=[2,3].includes(i%6)?'rocket':'shot'
     const profile=tracers.profile(id,kind)
     const start={x:100+i%8*50,y:50+Math.floor(i/8)*50,z:0}
     const end={x:start.x+285,y:start.y+32,z:0}
     const style={kind,r:profile.size,seed:i,other:{profile,heavy:i%6===0}}
     if(i<30)vapor.emit(kind,{x:0,y:1,z:0},{x:20,y:1,z:2,profile},profile.life,profile.size,'grass',detail)
     for(const t of [.04,.32,.62,.9]){
      tracers.draw(style,start,profile.size*15,t,end,15,detail)
      plumes.draw({kind:'sparks',seed:i},end,12,t,detail)
     }
    }
    vapor.update(.41)
    vapor.update(.01)
    return {canvasDraws:instrument.stamps,smokeParticles:smoke.children[0].geometry.instanceCount}
   }
   return {before:original.calls,after:grouped.calls,triangles:[original.triangles,grouped.triangles],
    pixelDifference:difference/total,released,pilotBypass,visibleCounts,full:detailTest(1),dense:detailTest(15/36)}
  },{source,assets})
  console.log(result)
  assert.deepEqual(errors,[])
  assert(result.released)
  assert(result.pilotBypass)
  assert.deepEqual(result.visibleCounts,[3,8])
  assert(result.after<result.before*.35)
  assert(result.pixelDifference<.015)
  assert(result.dense.canvasDraws<result.full.canvasDraws*.8)
  assert(result.dense.smokeParticles<result.full.smokeParticles*.75)
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
