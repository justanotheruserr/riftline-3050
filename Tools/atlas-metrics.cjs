'use strict'
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {chromium} = require('playwright-core')

const root = path.resolve(__dirname, '..')
const report = process.argv[2] || 'atlas-measurement.json'
const captures = process.argv[3]
const cases = [['delta', 7], ['city', 10], ['canopy', 10], ['continent', 10]]

function instrument() {
  localStorage.setItem('riftline.client.1', JSON.stringify({mute:true, graphics:'balanced'}))
  window.frame = () => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now())))
  window.summary = samples => {
    if (!samples.length) return {count:0}
    const sorted = samples.slice().sort((left,right) => left-right)
    return {
      count:sorted.length, totalMs:sorted.reduce((sum,value) => sum+value,0),
      medianMs:sorted[Math.ceil(sorted.length/2)-1],
      p95Ms:sorted[Math.ceil(sorted.length*.95)-1], maxMs:sorted.at(-1)
    }
  }
  window.wrap = (owner, method, samples) => {
    const original = owner[method]
    owner[method] = function(...args) {
      const start = performance.now()
      const result = original.apply(this,args)
      samples.push(performance.now()-start)
      return result
    }
    return () => {owner[method] = original}
  }
  window.measure = async count => {
    for (let warm=0; warm<8; warm++) await frame()
    const {sim,map,renderer} = inspectMatch()
    const steps=[], updates=[], intervals=[], routes=[]
    const restore = [wrap(sim,'step',steps),wrap(map,'updateWorld',updates),wrap(window,'findRoute',routes)]
    const startTime = sim.time
    let last = await frame()
    for (const list of [steps,updates,routes]) list.length = 0
    for (let index=0; index<count; index++) {
      const next = await frame()
      intervals.push(next-last)
      last = next
    }
    for (const reset of restore) reset()
    const gaps = summary(intervals)
    return {
      gaps, callbacksPerSecond:count*1000/gaps.totalMs, sceneRefreshesPerSecond:updates.length*1000/gaps.totalMs,
      step:summary(steps), updateWorld:summary(updates), findRoute:summary(routes),
      jsHeapMiB:performance.memory.usedJSHeapSize/1048576,
      ...renderer.info.memory, units:sim.units.length, elapsedGameSeconds:sim.time-startTime
    }
  }
}

async function issueOrder() {
  document.getElementById('army').click()
  const {selected,sim} = inspectMatch()
  const target = sim.relays[0]
  const routes = []
  const restore = wrap(window,'findRoute',routes)
  const start = performance.now()
  sim.order(selected,target.x,target.z)
  const synchronousMs = performance.now()-start
  restore()
  const onRoute = selected.filter(unit => unit.goal && unit.path.length).length
  const callbackMs = await frame()-start
  return {selected:selected.length,onRoute,synchronousMs,callbackMs,routes:summary(routes)}
}

async function terrainChanges() {
  const {map,sim,focusX,focusZ} = inspectMatch()
  const cpu=[], visible=[], replans=[]
  for (let index=0; index<24; index++) {
    const point = {x:focusX-15+index%6*6,z:focusZ-9+Math.floor(index/6)*6}
    const updates = []
    const resetMap = wrap(map,'updateWorld',updates)
    const resetRoutes = wrap(window,'findRoute',replans)
    const start = performance.now()
    worldProbe.damage(point,1)
    const logic = performance.now()-start
    const next = await frame()
    resetMap()
    resetRoutes()
    if (!updates.length) throw new Error('Missing terrain update')
    cpu.push(logic+updates[0])
    visible.push(next-start)
  }
  return {marks:sim.environment.scars.length,cpu:summary(cpu),nextFrame:summary(visible),replans:summary(replans)}
}

async function run() {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']})
  const data = {timestamp:new Date().toISOString(),node:process.version,chrome:browser.version(),
    windows:os.release(),cpu:os.cpus()[0].model,logicalCPU:os.cpus().length,hostGiB:Math.round(os.totalmem()/2**30),
    errors:[],cases:[]}
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
    page.setDefaultTimeout(90000)
    page.on('pageerror',error=>{console.error(error);data.errors.push(String(error))})
    page.on('console',msg=>{if(msg.type()==='error') data.errors.push(msg.text().slice(0,300))})
    const source = fs.readFileSync(path.join(root,'RTS','game.js'),'utf8')
      .replace('let nextSeed=rollSeed()', 'let nextSeed=3050')
      .replace(' function draw(now)', `
        window.inspectMatch=()=>({sim,map,renderer,parts,selected,focusX,focusZ})
        window.lookAtRegion=(x,z,span)=>{focusX=x;focusZ=z;zoom=span;center()}
        const originalWorld=window.createWorldSimulation
        window.createWorldSimulation=(...args)=>window.worldProbe=originalWorld(...args)
        window.launchRegion=spec=>{
          const start=performance.now()
          selectedAtlas=Atlas.generate(spec)
          const built=performance.now()
          if(!selectedAtlas.validation.ok)throw Error('Rejected map')
          theme=selectedAtlas.layout.theme
          begin()
          return {start,generateMs:built-start,beginMs:performance.now()-built,signature:bounds.atlas.signature}
        }
        function draw(now)`)
    await page.route('**/RTS/game.js',route=>route.fulfill({contentType:'application/javascript',body:source}))
    await page.addInitScript(instrument)
    await page.goto(pathToFileURL(path.join(root,'Play.html')).href)
    await page.waitForSelector('#start:enabled')
    data.launch = await page.evaluate(()=>{
      const gl = inspectMatch().renderer.getContext()
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      const enabledMs = performance.now()
      let previous = enabledMs, minimum = Infinity
      while (previous-enabledMs < 6) {
        const next = performance.now()
        if (next>previous) minimum = Math.min(minimum,next-previous)
        previous = next
      }
      return {enabledMs,observedTimerStepMs:+minimum.toFixed(6),renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        width:innerWidth,height:innerHeight,graphics:document.getElementById('graphics').value}
    })
    console.log(data.launch)
    for (const [layout,scale] of cases) {
      const spec = {layout,scale,seed:3050}
      const result = {spec,...await page.evaluate(spec=>launchRegion(spec),spec)}
      await page.waitForFunction(()=>{const {sim,parts}=inspectMatch();return sim.time>0&&sim.units.every(unit=>parts.get(unit)?.root)})
      result.readyMs = await page.evaluate(async start=>await frame()-start,result.start)
      result.base = await page.evaluate(()=>measure(45))
      result.order = await page.evaluate(issueOrder)
      assert.ok(result.order.selected>0 && result.order.onRoute===result.order.selected)
      result.moving = await page.evaluate(()=>measure(45))
      await page.evaluate(()=>document.getElementById('mapToggle').click())
      result.overview = await page.evaluate(()=>measure(30))
      if (captures) await page.screenshot({path:path.join(captures,'metrics-'+layout+'-overview.jpg'),quality:95})
      await page.evaluate(()=>document.getElementById('mapToggle').click())
      result.terrain = await page.evaluate(terrainChanges)
      assert.equal(result.terrain.marks,24)
      data.cases.push(result)
      console.log(layout,result.readyMs,result.base.callbacksPerSecond,result.overview.callbacksPerSecond,result.terrain.marks)
      fs.writeFileSync(report,JSON.stringify(data,null,2)+'\n')
      if (captures) {
        const style=await page.addStyleTag({content:'#hud,#fx{visibility:hidden!important}'})
        const views=await page.evaluate(()=>{
          const {map}=inspectMatch()
          const {atlas}=map
          const views=[[0,0,102,'102'],[0,0,280,'280'],[-atlas.baseX-2,atlas.baseZ,23,'base']]
          const nearest=map.destructibles.filter(prop=>['Fan palm','Fir','Alder'].includes(prop.group.name))
            .sort((left,right)=>Math.hypot(left.x,left.z)-Math.hypot(right.x,right.z))
          const trees=nearest.find(prop=>[[0,13],[0,-13],[13,0],[-13,0]].some(([dx,dz])=>
            ['water','shallow','ice','bridge'].includes(atlas.kind(prop.x+dx,prop.z+dz))))||nearest[0]
          if (trees) views.push([trees.x-5,trees.z,26,'trees'])
          for (const kind of ['bridge','cliff']) {
            let best=Infinity, view
            for(let east=-180;east<=180;east+=4) for(let south=-180;south<=180;south+=4) {
              const distance=Math.hypot(east,south)
              if(distance>=best || atlas.kind(east,south)!==kind)continue
              best=distance
              view=[east-4,south,kind==='bridge'?42:24,kind]
            }
            if(view)views.push(view)
          }
          return views
        })
        for(const [east,south,span,tag] of views) {
          await page.evaluate(async args=>{lookAtRegion(...args);await frame();await frame()},[east,south,span])
          await page.screenshot({path:path.join(captures,'metrics-'+layout+'-'+tag+'.jpg'),quality:95})
        }
        await style.evaluate(element=>element.remove())
      }
    }
    assert.deepEqual(data.errors,[])
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
