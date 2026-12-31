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
 page.setDefaultTimeout(65000)
 const errors=[]
 page.on('pageerror',e=>{errors.push(String(e));console.log(String(e))})
 page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,140))})
 const src=fs.readFileSync(path.join(root,'RTS/game.js'),'utf8')
 await page.route('**/RTS/game.js',r=>r.fulfill({contentType:'application/javascript',body:src.replace('let nextSeed=rollSeed()','let nextSeed=3050').replace(' function draw(now)',' window.check=()=>({sim,parts,remembered,ui,pos,pick,scene}); function draw(now)')}))
 await page.addInitScript(()=>localStorage.setItem('riftline.client.1',JSON.stringify({mute:true,graphics:'fast'})))
 try{
  await page.goto(pathToFileURL(path.join(root,'Play.html')).href)
  await page.click('#start')
  await page.waitForFunction(()=>check().sim?.time>0)
  await page.evaluate(()=>{
   const {sim,ui}=check()
   const scout=sim.units.find(u=>!u.team&&u.air),site=sim.units.find(u=>u.team&&u.code==='B10')
   const spot={x:scout.x,z:scout.z}
   Object.assign(scout,{x:site.x,z:site.z,stance:'passive'})
   sim.step(.05)
   if(!sim.visible(site))throw Error('No discovery')
   Object.assign(scout,spot)
   sim.step(.05)
   sim.step(13)
   window.target=site
   ui.jump(site)
  })
  await page.waitForFunction(()=>check().remembered.get(target.id)?.root?.visible)
  const result=await page.evaluate(()=>{
   const {sim,remembered,parts,pick,pos}=check()
   return {site:target.code,remembered:remembered.size,visible:parts.get(target).root.visible,hover:pick(pos(target))?.code,mouse:pos(target)}
  })
  console.log('memory',result)
  assert.equal(result.visible,false)
  assert.equal(result.hover,undefined)
  await page.mouse.move(result.mouse.x,result.mouse.y)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  if(output){
   fs.mkdirSync(output,{recursive:true})
   await page.screenshot({path:path.join(output,'last-known.jpg'),quality:90})
  }
  await page.evaluate(()=>{const {sim}=check();target.hp=0;sim.step(.1)})
  await page.waitForFunction(()=>check().remembered.get(target.id)?.root?.visible&&!check().sim.units.includes(target))
  const marked=await page.evaluate(()=>{
   const mini=document.getElementById('mini'),ratio=mini.width/(2*FIELD.halfX)
   const centerX=mini.width/2+target.x*ratio,centerY=mini.height/2+target.z*ratio
   const pixels=mini.getContext('2d').getImageData(centerX-5,centerY-5,11,11).data
   for(let offset=0;offset<pixels.length;offset+=4){
    if(pixels[offset]>215&&pixels[offset+1]>165&&pixels[offset+2]<155)return true
   }
   return false
  })
  assert.ok(marked,'minimap has no amber structure marker')
  await page.click('#mapToggle')
  await page.waitForFunction(()=>check().remembered.get(target.id)?.root?.visible===false)
  await page.evaluate(()=>{
    const {sim}=check()
    const scout=sim.units.find(u=>!u.team&&u.air)
    Object.assign(scout,{x:target.x,z:target.z})
    sim.step(.05)
  })
  await page.waitForFunction(()=>!check().remembered.has(target.id))
  assert.deepEqual(errors,[])
  console.log('Fog site hidden, remembered, persisted through loss and cleared upon re-scout.')
 }finally{await browser.close()}
}
run().catch(err=>{console.error(err.message);process.exitCode=1})
