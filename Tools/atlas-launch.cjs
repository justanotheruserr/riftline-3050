'use strict'
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const root=path.resolve(__dirname,'..')
const destination=process.argv[2]
async function verify(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.setDefaultTimeout(60000)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,240))})
  await page.route('**/RTS/game.js',route=>route.fulfill({contentType:'application/javascript',body:
   fs.readFileSync(path.join(root,'RTS','game.js'),'utf8').replace(' function draw(now)',' window.inspectRegion=()=>({sim,map,parts,renderer})\n function draw(now)')}))
  await page.goto(pathToFileURL(path.join(root,'Play.html')).href+'#layout=delta&seed=3050&scale=7')
  await page.waitForSelector('#start:enabled')
  assert.equal(await page.textContent('#atlasPick'),'Braided Reach')
  const layouts=await page.evaluate(()=>Object.keys(Atlas.layouts))
  assert.equal(layouts.length,12)
  const results=[]
  await page.click('#openAtlas')
  for(const layout of layouts){
   await page.click('[data-layout='+layout+']')
   await page.click('#studioTest')
   await page.waitForFunction(()=>{const {sim,parts}=inspectRegion();return sim.time>.32&&sim.units.every(unit=>parts.get(unit)?.root)})
   const row=await page.evaluate(()=>{
    const {sim,map,renderer}=inspectRegion(),atlas=map.atlas
    return {layout:atlas.spec.layout,seed:atlas.spec.seed,scale:atlas.spec.scale,signature:atlas.signature,
     valid:atlas.validation.ok,units:sim.units.length,services:sim.relays.map(site=>site.kind),context:!renderer.getContext().isContextLost()}
   })
   console.log(row.layout,row.signature,row.units)
   assert.equal(row.layout,layout)
   assert.equal(row.scale,7)
   assert.equal(row.seed,3050)
   assert(row.valid&&row.context&&row.units>0)
   assert.deepEqual(row.services,['exchange','power','power','repair','repair'])
   results.push(row)
   await page.click('#pause')
   await page.click('#quit')
   await page.waitForSelector('#atlasStudio[open]')
  }
  assert.equal(new Set(results.map(row=>row.signature)).size,12)
  await page.click('[data-pane=events]')
  await page.selectOption('[data-custom=funds]','4000')
  await page.selectOption('[data-custom=deposits]','4')
  await page.selectOption('[data-custom=reserve]','360')
  await page.uncheck('[data-custom=damage]')
  await page.click('#studioTest')
  await page.waitForFunction(()=>inspectRegion().sim.time>.2)
  const economy=await page.evaluate(()=>{
   const {sim}=inspectRegion()
   return [sim.environment.deposits.length,sim.relays[0].reserve,Math.round(sim.players[0].credits-sim.players[0].earned)]
  })
  assert.deepEqual(economy,[4,360,4000])
  await page.click('#pause')
  await page.click('#save')
  await page.click('#quit')
  await page.click('#studioClose')
  await page.click('#load')
  await page.waitForSelector('#hud:not([hidden])')
  const restored=await page.evaluate(()=>[inspectRegion().sim.environment.deposits.length,FIELD.atlas.spec.custom.damage])
  assert.deepEqual(restored,[4,false])
  assert.deepEqual(errors,[])
  if(destination)fs.writeFileSync(destination,JSON.stringify({browser:browser.version(),results,economy,restored,errors},null,2)+'\n')
  console.log('All twelve Studio playtests and a custom economy save passed.')
 }finally{await browser.close()}
}
verify().catch(error=>{console.error(error);process.exitCode=1})

