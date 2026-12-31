const fs = require('node:fs')
const os = require('node:os')
const {performance} = require('node:perf_hooks')
require('./load.cjs')
const round = n => +n.toFixed(3)
const percentile = (values,p) => round([...values].sort((a,b)=>a-b)[Math.ceil(p*values.length)-1])
const measuring = (samples,fn) => {
 const start = performance.now()
 fn()
 samples.push(performance.now()-start)
}
function run(count) {
 const map = {
  obstacles:Array.from({length:100},(_,index)=>({x:-400+index%25*32,z:index<50?-238+Math.floor(index/25)*30:210+Math.floor(index/25-2)*30,r:5})),
  relays:[0,1,-1,2,-2].map(index=>({x:58*index,z:160*index})), elevation:()=>0
 }
 const match = createMatch(map,'pvp')
 const state = JSON.parse(JSON.stringify(match.snapshot()))
 const rifle = state.troops.filter(v=>v.code==='I1')
 delete state.history
 state.troops = state.troops.filter(v=>v.building)
 for (let i=0;i<count;i++){
  const team=i%2,pair=Math.floor(i/2),row=pair%100
  const soldier=structuredClone(rifle[team])
  Object.assign(soldier,{id:++state.timers[5],x:(team?1:-1)*(4+Math.floor(pair/100)*2.8+(row>20?14:0)),z:(row-49.5)*2.8,cooldown:(pair%14)*.05})
  state.troops.push(soldier)
 }
 match.restore(state)
 const groups=[0,1].map(team=>match.units.filter(u=>!u.building&&u.team===team))
 const send=team=>match.order(groups[team],team?-72:72,0,null,true)
 const commands=[],steps=[]
 for(let i=0;i<4;i++)for(const team of [0,1])measuring(commands,()=>send(team))
 let fired=0
 for(let i=0;i<36;i++){
  measuring(steps,()=>match.step(.05))
  fired+=match.events.filter(e=>e.type==='fire').length
  match.events.length=0
 }
 const {rss,heapUsed}=process.memoryUsage()
 const sample=steps.slice(6)
 const moved=match.units.filter(u=>!u.building&&u.moving).length
 if(fired===0||moved===0)throw Error('Invalid workload')
 const result={count,moved,fired,remaining:match.units.filter(u=>!u.building).length,
  stepMedianMs:percentile(sample,.5),stepP95Ms:percentile(sample,.95),commandMedianMs:percentile(commands.slice(2),.5),
  heapMiB:round(heapUsed/1048576),rssMiB:round(rss/1048576)}
 console.log(result)
 return result
}
const summary={timestamp:new Date().toISOString(),node:process.version,cpu:os.cpus()[0].model,
 scenario:'PVP on a 1120 x 756 flat field, five relays, 100 distant scenery blockers and 10 initial buildings. Inject N riflemen using the snapshot API. Two teams advance on opposite goals. One warmup and three measured orders per side, then six warmup steps and 30 measured 50ms steps. Command time per team. Process memory sampled at end of each run. No rendering, AI or networking.',
 results:[100,500,1000,2000].map(run)}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(summary,null,2))
