'use strict'
// Run like the other browser checks with playwright-core and Chrome installed.
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const root=path.resolve(__dirname,'..')
const read=file=>fs.readFileSync(path.join(root,'RTS',file),'utf8')

// Advance real simulation steps without rendering. The network adapter normally
// steps room.base between draws, including when a client catches up after a pause.
function checkForest(layout){
 const assert=(ok,label)=>{if(!ok)throw Error(layout+' / '+label)}
 const standing=tree=>tree.group.visible&&tree.age==null
 const {start,state}=window.forestTest
 start(layout)
 const {map,sim,online,bounds,T,particles,falling,splinters}=state()
 const match=online?.base||sim
 for(const unit of match.units)unit.stance='passive'
 function tick(){
  match.step(.05)
  online?.refresh()
 }
 // Select separate passable corridors. Keep all test sites away from bases,
 // other units and the camera so neither sight nor model loading can help.
 function grove(){
  const tree=map.destructibles.find(item=>{
   if(!standing(item)||!/Fir|Alder|Pine|[Pp]alm/.test(item.group.name))return false
   if(Math.abs(item.x)>bounds.halfX-20||Math.abs(item.z)>bounds.halfZ-20)return false
   const gap=point=>Math.hypot(point.x-item.x,point.z-item.z)
   return match.units.every(unit=>gap(unit)>32)&&map.obstacles.every(rock=>gap(rock)>rock.r+9)&&
    (!map.atlas||[-6,-4,-2,0,2,4,6].every(dz=>map.atlas.at(item.x,item.z+dz).pass))
  })
  assert(tree,'expected a clear approach to a grove')
  return tree
 }
 const first=grove()
 const parked=match.qaSpawn('05A',0,first.x,first.z)
 parked.stance='passive'
 tick()
 const other=grove()
 parked.x=other.x;parked.z=other.z
 tick()
 assert(standing(first)&&standing(other),'spawning or teleporting cleared a tree')
 let index,fallenCount=0
 const controls={x:0,z:1,heading:Math.PI/2,pitch:0,fire:false}
 function cross(code,team=0,ordered=false){
  const tree=grove(),owner=online&&!team?1:0
  const unit=match.qaSpawn(code,team,tree.x,tree.z-4,1,owner)
  unit.angle=controls.heading
  unit.stance='passive'
  if(ordered)match.order([unit],tree.x,tree.z+4)
  for(let step=0;step<120&&unit.z<tree.z+1.1;step++){
   if(!ordered)assert(!match.direct(unit,controls,team,owner),code+' pilot input')
   tick()
  }
  match.stop([unit])
  assert(unit.z>tree.z,code+' did not cross the test site')
  if(unit.air||code[0]==='I'){
   assert(standing(tree),code+' should pass over or between trees')
   return
  }
  assert(!standing(tree),code+' did not fell the tree')
  fallenCount++
  if(team)return
  particles(.32)
  map.updateWorld?.(sim,.32)
  map.group.updateMatrixWorld(true)
  const direction=new T.Vector3(0,1,0).applyQuaternion(tree.group.quaternion)
  assert(direction.z>.41&&Math.abs(direction.x)<.1,code+' fall direction')
  assert(splinters.visible&&splinters.count>=7,code+' missing debris')
  index=map.destructibles.indexOf(tree)
 }
 cross('I1')
 cross('08')
 cross('05C')
 cross('06',0,true)
 cross('01')
 cross('05D',1)
 const paths=()=>JSON.stringify(state().map.vegetation.snapshotPaths())
 const cleared=paths()
 assert(cleared!=='[]','no permanent clearing for saplings')
 const save=document.getElementById('save')
 if(!online)save.onclick()
 particles(3)
 assert(!falling.size&&!splinters.visible&&!map.destructibles[index].group.visible,'debris or tree remained')
 if(!online){
  start(layout)
  const fresh=state().map
  assert(fresh===map&&standing(fresh.destructibles[index])&&paths()==='[]','cached terrain did not reset')
  document.getElementById('load').onclick()
  const restored=state().map
  assert(!restored.destructibles[index].group.visible&&paths()===cleared,'save during a fall did not restore the clearing')
 }
 return {layout,fallenCount}
}

async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  page.setDefaultTimeout(150000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error))
  const harness=`
   window.forestTest={
    state:()=>({sim,map,bounds,online,T,falling,splinters,particles}),
    start(layout){
     nextSeed=3050
     theme='grass'
     selectedAtlas=layout==='canopy'?Atlas.generate({layout,scale:4,seed:3050}):null
     if(selectedAtlas)theme=selectedAtlas.layout.theme
     if(layout==='coop'){
      const sides=['US','JP']
      const rules={...ui.rules(theme,false),mode:'coop',allies:sides,difficulty:'normal',factions:['US','AX'],enemy:'AX'}
      online={code:'ABCDEF',coop:true,team:0,seat:0,commander:0,sides,rules,netStatus:{}}
     }
     begin()
    }
   }
   function draw(now)`
  const game=read('game.js').replace('let nextSeed=rollSeed()','let nextSeed=3050').replace(' function draw(now)',harness)
  const sim=read('sim.js').replace('  function spawn(code,team,','  sim.qaSpawn=spawn; function spawn(code,team,')
  for(const [name,body] of [['game',game],['sim',sim]]){
   await page.route('**/RTS/'+name+'.js',route=>route.fulfill({contentType:'application/javascript',body}))
  }
  await page.addInitScript(()=>{
   const schedule=window.requestAnimationFrame.bind(window)
   window.requestAnimationFrame=callback=>callback.name==='draw'?1:schedule(callback)
   localStorage.setItem('riftline.client.1',JSON.stringify({mute:true,graphics:'fast'}))
  })
  await page.goto(pathToFileURL(path.join(root,'Play.html')).href)
  await page.waitForFunction(()=>window.forestTest||document.getElementById('start')?.textContent.includes('Launch error'))
  for(const layout of ['grass','canopy','coop']){
   if(errors.length)throw errors[0]
   console.log(await page.evaluate(checkForest,layout))
  }
  if(errors.length)throw errors[0]
 }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
