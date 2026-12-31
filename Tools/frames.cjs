const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')
const report=process.argv[2]
const root=path.resolve(__dirname,'..')
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']})
 try{
  const data={timestamp:new Date().toISOString(),node:process.version,chrome:browser.version(),os:os.release(),cpu:os.cpus()[0].model,logicalCPU:os.cpus().length,hostGiB:Math.round(os.totalmem()/2**30),errors:[]}
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
  page.on('pageerror',e=>{console.error(e);data.errors.push(e.message)})
  page.on('console',e=>{if(e.type()==='error')data.errors.push(e.text().slice(0,300))})
  page.setDefaultTimeout(90000)
  await page.route('**/RTS/game.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'RTS','game.js'),'utf8')
   .replace('let nextSeed=rollSeed()', 'let nextSeed=3050')
   .replace(' function draw(now)', ' window.observed=()=>({zoom,sim,renderer,parts,selected})\n function draw(now)')}))
  await page.addInitScript(()=>{
   window.nextFrame=()=>new Promise(r=>requestAnimationFrame(()=>r(performance.now())))
   window.measure=async n=>{
    for(let i=0;i<8;i++)await nextFrame()
    const frames=[await nextFrame()]
    for(let i=0;i<n;i++)frames.push(await nextFrame())
    const samples=frames.slice(1).map((x,i)=>x-frames[i]).sort((a,b)=>a-b)
    const dt=(frames.at(-1)-frames[0])/n
    return {n,meanMs:dt,p50Ms:samples[Math.floor(.50*n)],p95Ms:samples[Math.ceil(.95*n)-1],fps:1000/dt,heapMiB:performance.memory.usedJSHeapSize/1048576,geometry:observed().renderer.info.memory.geometries,textures:observed().renderer.info.memory.textures}
   }
  })
  const record=(key,value)=>{data[key]=value;console.log(key,value)}
  await page.goto(pathToFileURL(path.join(root,'Play.html')).href)
  await page.waitForSelector('#start:enabled')
  record('startup',await page.evaluate(()=>{
   const gl=observed().renderer.getContext()
   const ext=gl.getExtension('WEBGL_debug_renderer_info')
   return {enabledMs:performance.now(),quality:document.querySelector('#graphics')?.value,seed:FIELD.seed,renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),width:innerWidth,height:innerHeight}
  }))
  await page.evaluate(()=>{window.startTime=performance.now();document.querySelector('#start').click()})
  await page.waitForFunction(()=>{const o=observed();return o.sim&&o.sim.units.every(u=>o.parts.get(u)?.root)})
  record('matchStartMs',await page.evaluate(async()=>await nextFrame()-startTime))
  record('base',await page.evaluate(()=>measure(45)))
  record('order',await page.evaluate(async()=>{
   document.querySelector('#army').click()
   const before=performance.now()
   const e=new PointerEvent('pointerdown',{button:2,clientX:820,clientY:450})
   document.querySelector('#field').dispatchEvent(e)
   const issued=performance.now(),list=observed().selected
   const ordered=list.filter(v=>v.goal).length
   const next=await nextFrame()
   return {units:list.length,ordered,synchronousMs:issued-before,nextAnimationMs:next-before}
  }))
  await page.evaluate(()=>document.querySelector('#mapToggle').click())
  record('overview',await page.evaluate(()=>measure(30)))
  await page.evaluate(()=>document.querySelector('#mapToggle').click())
  record('state',await page.evaluate(()=>({time:observed().sim.time,zoom:observed().zoom,energy:document.querySelector('#energy').textContent})))
  if(report)fs.writeFileSync(report,JSON.stringify(data,null,2)+'\n')
  if(data.startup.seed!==3050||data.order.units===0||data.order.units!==data.order.ordered)throw Error('Unexpected map or incomplete order')
  if(data.errors.length)throw Error(JSON.stringify(data.errors))
 }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1})
