'use strict'
const {parseArgs} = require('node:util')
const {readFileSync,writeFileSync} = require('node:fs')
const os = require('node:os')
const assert = require('node:assert/strict')
global.window = global
require('../RTS/atlas.js')
require('../RTS/world-sim.js')
require('./load.cjs')

const layouts = Object.keys(Atlas.layouts)
const samples = [3050,1,2147483647,19,81,377,4093,65535,440522,1310003,90357821,1984567123]
const gap = (left,right)=>Math.hypot(left.x-right.x,left.z-right.z)
const round = value=>Math.round(value*1000)/1000
const percentGap = (a,b)=>round(100*Math.abs(a-b)/Math.max(.001,a,b))
const mirror = i=>i===0 ? 0 : i%2 ? i+1 : i-1
function percentile(array,quantile) {
  return round(array[Math.ceil(array.length*quantile)-1])
}
function distribution(array) {
  if (!array.length) return null
  array.sort((a,b)=>a-b)
  return {n:array.length,p50:percentile(array,.5),p95:percentile(array,.95),max:round(array.at(-1))}
}
function start(atlas,factions=['US','US'],weather=false) {
  const {halfX,halfZ,baseX,baseZ,spec} = atlas
  Object.assign(FIELD,{halfX,halfZ,baseX,baseZ,scale:spec.scale,seed:spec.seed,extraSites:spec.sites===5,atlas})
  const match = createMatch({atlas,obstacles:atlas.obstacles,relays:atlas.relays},'pvp',null,
    {victory:'control',theme:atlas.layout.theme,factions,weather,logistics:true})
  assert.ok(match.environment,'Atlas environment is missing')
  return match
}

function recipes() {
  const cases = []
  for (const layout of layouts) for (const scale of [4,7,10]) {
    for (const [index,seed] of samples.entries()) {
      const choices = [1,1.5,.5]
      cases.push({layout,scale,seed,sites:index%3===1 ? 3 : 5,water:choices[index%3],
        roughness:choices[(index+Math.floor(index/3))%3],density:choices[(index+Math.floor(index/6))%3],
        resources:choices[index%3]})
    }
    if (['heartland','delta','canopy'].includes(layout)) {
      for (const season of ['winter','wet']) cases.push({layout,scale,seed:3050,season})
    }
  }
  return cases
}

function analyze(atlas,stats) {
  const {spec,validation,nav,relays} = atlas
  const {ok,errors,warnings,imbalance,alternatives,retries,starts} = validation
  const result = {id:atlas.signature,layout:spec.layout,scale:spec.scale,seed:spec.seed,season:spec.season,
    sites:spec.sites,resources:spec.resources,imbalance,alternatives,retries,errors:errors.slice(),warnings:warnings.slice()}
  if (!ok) return result
  const sim = start(atlas)
  result.availableIncome=round(sim.relays.reduce((sum,site)=>sum+site.baseRate,0))
  result.positions=sim.relays.map(({kind,x,z})=>[kind,x,z])
  result.rates=sim.relays.map(site=>site.baseRate)
  const walls = Object.freeze(sim.units.filter(unit=>unit.building))
  const rainy = {...sim.environment,storm:true,scars:[{x:0,z:0,r:9,level:3}]}
  result.stress = spec.seed%2===1 && spec.seed!==3050
  const fail = message=>result.errors.push(message)
  let mismatches = 0,blocked = 0
  for (let i=0;i<nav.land.length;i++) {
    const j=nav.land.length-1-i
    if (!nav.infantry[i]) blocked++
    if (nav.land[i]!==nav.land[j] || Math.abs(nav.heights[i]-nav.heights[j])>.0001) mismatches++
  }
  result.blockedPct=round(blocked*100/nav.land.length)
  result.unpairedCells=mismatches
  if (mismatches && !spec.sandbox) fail('Rotated terrain or height cells differ')
  const seats = result.starts = []
  for (const team of [0,1]) {
    const own = sim.units.filter(unit=>unit.team===team)
    const hq = own.find(unit=>unit.code==='B1')
    const enemy = walls.find(unit=>unit.team!==team && unit.code==='B1')
    const seat = {buildable:starts[team].buildable,highGround:starts[team].highGround,wet:starts[team].wetCells,
      eligibleArea:0,credits:sim.players[team].credits,income:sim.players[team].income,paths:{}}
    seats.push(seat)
    for (let x=-28;x<=28;x++) for (let z=-28;z<=28;z++) {
      if (x*x+z*z<=28*28 && !sim.checkBuild('B3',hq.x+x,hq.z+z,team)) seat.eligibleArea++
    }
    for (const unit of own) {
      if (unit.air) continue
      const fits = unit.building ? atlas.canBuild : atlas.passable
      if (!fits(unit.x,unit.z,unit.r)) fail('Invalid spawn '+team+' '+unit.code)
    }
    for (const code of ['I1','02']) {
      const unit = own.find(item=>item.code===code)
      const profile = code==='I1' ? 'infantry' : 'vehicle'
      const paths = seat.paths[profile] = []
      for (const [index,spot] of [...relays,enemy].entries()) {
        const environment = result.stress ? rainy : sim.environment
        const begin = performance.now()
        const path = findRoute(unit,spot,unit.r,walls,false,atlas,environment)
        stats.routes.push(performance.now()-begin)
        const label = 'Seat '+team+' '+code+' to '+index
        if (!path.length || gap(path.at(-1),spot)>(spot.r ? spot.r+unit.r+.2 : .01)) fail(label+' missed')
        let distance = 0,cost = 0,wetDistance = 0,previous = unit,collision = false
        for (const point of path) {
          const length = gap(point,previous)
          const steps = Math.max(1,Math.ceil(length/.6))
          distance+=length
          for (let sample=0;sample<=steps;sample++) {
            const x=previous.x+(point.x-previous.x)*sample/steps
            const z=previous.z+(point.z-previous.z)*sample/steps
            if (!atlas.passable(x,z,unit.r-.0001) ||
              walls.some(b=>(b.x-x)**2+(b.z-z)**2<(unit.r+b.r-.0001)**2)) collision=true
            if (sample) {
              const tile=atlas.index(x,z)
              cost+=length*nav[profile][tile]/steps
              wetDistance+=length*nav.wet[tile]/steps
            }
          }
          previous=point
        }
        if (collision) fail(label+' intersects a footprint')
        paths.push([round(distance),round(cost),round(wetDistance),round(cost/sim.defs[code].speed)])
      }
    }
  }
  result.liveGap=percentGap(seats[0].eligibleArea,seats[1].eligibleArea)
  for (const profile of ['infantry','vehicle']) for (let i=0;i<relays.length;i++) {
    const value=percentGap(seats[0].paths[profile][i][1],seats[1].paths[profile][mirror(i)][1])
    result.liveGap=Math.max(result.liveGap,value)
  }
  if (result.liveGap>7) result.warnings.push('Live path cost or available depot area differs by '+result.liveGap+'%. Inspect the affected lane or pad.')
  return result
}

function trial(atlas,faction,team) {
  const sim=start(atlas,[faction,faction])
  const close = atlas.validation.starts[team].infantry.slice(1)
  const index = 1+close.indexOf(Math.min(...close))
  const trips = [['I1',index],['02',0]].map(([code,site])=>{
    const unit=sim.units.find(unit=>unit.team===team && unit.code===code)
    const point=sim.relays[site]
    assert.equal(sim.order([unit],point.x,point.z),'')
    return {code,site,unit,point,elapsed:null,distance:0}
  })
  while (sim.time<150 && trips.some(trip=>trip.elapsed===null)) {
    const origin=trips.map(({unit})=>({x:unit.x,z:unit.z}))
    sim.step(.08)
    sim.events.length=0
    for (const [i,trip] of trips.entries()) if (trip.elapsed===null) {
      trip.distance+=gap(trip.unit,origin[i])
      if (gap(trip.unit,trip.point)<6.45) trip.elapsed=round(sim.time)
    }
  }
  return {id:atlas.signature,team,faction,trips:trips.map(({code,site,elapsed,distance})=>({code,site,elapsed,distance:round(distance)}))}
}

function checkEdits() {
  const run=(name,edits,sandbox,expected)=>{
    const atlas=Atlas.generate({layout:'delta',scale:7,seed:3050,edits,sandbox})
    assert.equal(atlas.validation.ok,expected,name)
    return {name,accepted:expected,errors:atlas.validation.errors,warnings:atlas.validation.warnings}
  }
  const tests=[
    run('Paired road and grade',[{kind:'road',x:140,z:140,r:25},{kind:'raise',x:140,z:140,r:10}],false,true),
    run('Drowned exchange',[{kind:'water',x:0,z:0,r:40}],false,false),
    run('Spawn obstruction',[{kind:'cliff',x:-406,z:147,r:50}],true,false),
    run('Stacked objectives',[{kind:'site',x:0,z:0,index:1,r:4}],true,false),
    run('Unequal access',[{kind:'site',x:-352,z:147,index:1,r:4},{kind:'road',x:-352,z:147,r:20}],true,true)
  ]
  assert.ok(tests.at(-1).warnings.length,'Expected a warning for unequal access')
  return tests
}

function main() {
  const {values}=parseArgs({options:{
    suite:{type:'boolean'},tournament:{type:'boolean'},recipe:{type:'string'},layout:{type:'string'},scale:{type:'string'},seed:{type:'string'},
    play:{type:'boolean'},seconds:{type:'string',default:'360'},out:{type:'string'},help:{type:'boolean',short:'h'}
  }})
  if (values.help) return console.log([
    'node Tools/atlas-lab.cjs [--layout delta --seed 3050 --scale 7 | --recipe MapStudio.json | --suite]',
    '  --play             Play swapped control matches on the selected map or all 36 standard layout and scale combinations',
    '  --tournament       Only play the 36 pairs. Skip separate route and arrival measurements.',
    '  --seconds 360      Limit a match to 10-900 simulated seconds',
    '  --out result.json  Write all rows for analysis. Without this flag, a single map prints its data.',
    '  Layouts: '+layouts.join(', ')
  ].join('\n'))
  const seconds=Number(values.seconds)
  if (!(seconds>=10 && seconds<=900)) throw Error('Limit must be 10 to 900 seconds')
  if (Number(!!values.suite)+Number(!!values.tournament)+Number(!!values.recipe)+Number(!!(values.layout||values.scale||values.seed))>1)
    throw Error('Choose one source, such as --recipe or --suite')
  const selected={layout:values.layout??'heartland',scale:Number(values.scale??7),seed:Number(values.seed??3050)}
  if (values.tournament) {
    const {playPair}=require('./atlas-lab-bots.cjs')
    const matches=[]
    for (const layout of layouts) for (const scale of [4,7,10]) {
      matches.push(...playPair(Atlas.generate({layout,scale,seed:3050}),start,seconds,undefined,true))
    }
    const summary={wins:[0,1].map(team=>matches.filter(game=>game.winner===team).length),
      draws:matches.filter(game=>game.winner===-1).length,unresolved:matches.filter(game=>game.winner===null).length}
    const data={node:process.version,platform:os.platform(),processor:os.cpus()[0].model,seconds,summary,matches}
    if (values.out) writeFileSync(values.out,JSON.stringify(data)+'\n')
    return console.log(values.out?summary:JSON.stringify(data,null,2))
  }
  if (!layouts.includes(selected.layout)||![4,7,10].includes(selected.scale)||!Number.isInteger(selected.seed)||
     selected.seed<1||selected.seed>2147483647) throw Error('Check layout, scale and seed. See --help.')
  let input
  if (values.recipe) {
    const record=JSON.parse(readFileSync(values.recipe,'utf8').replace(/^\uFEFF/,''))
    const spec=record?.spec??record
    if (!layouts.includes(spec?.layout)) throw Error('Expected an exported Map Studio recipe')
    input={spec,weather:record.weather===true}
  }
  const cases=values.suite ? recipes() : [input?.spec??selected]
  const data={node:process.version,platform:os.platform(),processor:os.cpus()[0].model,
    seeds:values.suite?samples:undefined,recipe:!values.suite?Atlas.normalize(cases[0]):undefined,
    pathColumns:['distance','baseTerrainCost','wetDistance','secondsAtBaseSpeed'],maps:[],arrivals:[],matches:[]}
  const stats={routes:[],generation:[]}
  let repeats=0
  for (const spec of cases) {
    const before=performance.now(),atlas=Atlas.generate(spec)
    stats.generation.push(performance.now()-before)
    const probe=analyze(atlas,stats)
    data.maps.push(probe)
    if (values.suite && spec.seed!==3050) continue
    assert.equal(Atlas.generate(atlas.spec).signature,atlas.signature,'Recipe replay')
    repeats++
    if (probe.errors.length) continue
    if (values.suite && spec.season) continue
    for (const team of [0,1]) data.arrivals.push(trial(atlas,'US',team))
    if (values.suite && spec.layout==='heartland' && spec.scale===7) {
      for (const faction of Object.keys(STRATEGY.factions).filter(code=>code!=='US')) data.arrivals.push(trial(atlas,faction,0))
    }
    if (values.play) data.matches.push(...require('./atlas-lab-bots.cjs').playPair(atlas,start,seconds,input?.weather,!!values.suite))
  }
  if (values.suite) data.edits=checkEdits()
  const failures=data.maps.filter(map=>map.errors.length)
  const summary=data.summary={maps:data.maps.length,invalid:failures.length,
    flagged:data.maps.filter(map=>map.warnings.length).length,repeats,
    generationMs:distribution(stats.generation),routeMs:distribution(stats.routes),
    arrivalMisses:data.arrivals.flatMap(item=>item.trips).filter(trip=>trip.elapsed===null).length,
    matches:data.matches.length,peakProcessMiB:round(process.resourceUsage().maxRSS/1024)}
  if (values.out) writeFileSync(values.out,JSON.stringify(data)+'\n')
  console.log(values.suite || values.out ? summary : JSON.stringify(data,null,2))
  if (failures.length || summary.arrivalMisses) {
    console.error('Review map or arrival failures',failures.slice(0,2))
    process.exitCode=1
  }
}
try {main()} catch(error) {
  console.error(error.message)
  process.exitCode=1
}
