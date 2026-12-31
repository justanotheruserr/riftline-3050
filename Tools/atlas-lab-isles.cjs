'use strict'
const assert = require('node:assert/strict')
const {writeFileSync} = require('node:fs')
const {parseArgs} = require('node:util')
const {playPair} = require('./atlas-lab-bots.cjs')
const baseline = require('./atlas-lab-720.json').matches.filter(game=>game.layout==='isles' && game.scale===4)
global.window = global
require('../RTS/atlas.js')
require('../RTS/world-sim.js')
require('./load.cjs')

const round = value=>Math.round(value*1000)/1000
const distance = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function observe(sim,atlas) {
  const teams=[0,1].map(()=>({firstExchange:null,bridgeSamples:0,closeSamples:0,slowSamples:0}))
  const step=sim.step
  let tick=0,prior=new Map()
  sim.step=dt=>{
    step(dt)
    if (++tick%5 || sim.time>120.00001) return
    const next=new Map()
    const ground=sim.units.filter(unit=>!unit.building&&!unit.air)
    for (const unit of ground) {
      const row=teams[unit.team]
      if (row.firstExchange===null && distance(unit,sim.relays[0])<6.45) row.firstExchange=round(sim.time)
      if (atlas.kind(unit.x,unit.z)!=='bridge') continue
      row.bridgeSamples++
      if (ground.some(other=>unit!==other && other.team===unit.team && distance(unit,other)<3)) row.closeSamples++
      const previous=prior.get(unit.id)
      if (unit.moving && unit.path.length) {
        if (previous && distance(unit,previous)<.25) row.slowSamples++
        next.set(unit.id,{x:unit.x,z:unit.z})
      }
    }
    prior=next
  }
  return teams
}

function run(seed) {
  const traces=[]
  function start(atlas,factions,weather) {
    const {halfX,halfZ,baseX,baseZ,spec} = atlas
    Object.assign(FIELD,{halfX,halfZ,baseX,baseZ,scale:spec.scale,seed:spec.seed,extraSites:spec.sites===5,atlas})
    const sim=createMatch({atlas,obstacles:atlas.obstacles,relays:atlas.relays},'pvp',null,
      {victory:'control',theme:atlas.layout.theme,factions,weather,logistics:true})
    assert.equal(atlas.validation.alternatives,2)
    traces.push(observe(sim,atlas))
    return sim
  }
  const games=playPair(Atlas.generate({layout:'isles',scale:4,seed}),start,720,undefined,true)
  for (const [index,game] of games.entries()) {
    const ref=baseline[index]
    for (const key of ['layout','scale','sites','swap','day','volatility','intensity','resources','weather','limit']) {
      assert.equal(game[key],ref[key],key)
    }
    for (const team of [0,1]) for (const key of ['policy','faction']) {
      assert.equal(game.sides[team][key],ref.sides[team][key])
    }
    if (seed===3050) {
      for (const key of ['id','winner','seconds','ticks','calls','empty','sides','scars']) assert.deepEqual(game[key],ref[key],key)
    }
    game.opening=traces[index]
  }
  return games
}

function summarize(matches) {
  const sum=measure=>matches.reduce((total,game)=>total+measure(game),0)
  const pairs=matches.filter(game=>!game.swap).map((game,index)=>[game.winner,matches[2*index+1].winner])
  const starts=[0,1].map(team=>{
    const total=key=>sum(game=>game.opening[team][key])
    const samples=total('bridgeSamples')
    const arrivals=matches.map(game=>game.opening[team].firstExchange).filter(Number.isFinite)
    return {team,wins:sum(game=>Number(game.winner===team)),
      sweeps:pairs.filter(pair=>pair.every(winner=>winner===team)).length,
      exchangeArrivals:arrivals.length,meanFirstExchange:arrivals.length?round(arrivals.reduce((a,b)=>a+b,0)/arrivals.length):null,
      bridgeSamples:samples,closeSamples:total('closeSamples'),slowSamples:total('slowSamples'),
      closePercent:samples?round(100*total('closeSamples')/samples):null}
  })
  return {games:matches.length,starts,draws:sum(game=>Number(game.winner===-1)),
    unresolved:sum(game=>Number(game.winner===null)),orders:sum(game=>game.sides[0].orders+game.sides[1].orders),
    misses:sum(game=>game.sides[0].routeMisses+game.sides[1].routeMisses),calls:sum(g=>g.calls),empty:sum(g=>g.empty)}
}

const {values}=parseArgs({options:{out:{type:'string'},help:{type:'boolean',short:'h'}}})
if (values.help) {
  console.log('node Tools/atlas-lab-isles.cjs [--out results.json]\nReplay compact Kestrel Keys on seeds 3050 through 3062. The original pair is checked against atlas-lab-720.json.')
} else {
  assert.equal(baseline.length,2)
  const matches=Array.from({length:13},(_,i)=>3050+i).flatMap(run)
  const data={node:process.version,windowSeconds:120,samplingSeconds:.4,
    closeDefinition:'Allied ground unit within 3 units of a unit on a causeway',
    slowDefinition:'Under 0.25 units displaced between consecutive causeway samples with movement active and a remaining route',
    all:summarize(matches),newSeeds:summarize(matches.slice(2)),matches}
  if (values.out) writeFileSync(values.out,JSON.stringify(data)+'\n')
  console.log(JSON.stringify(values.out?{all:data.all,newSeeds:data.newSeeds}:data,null,2))
}
