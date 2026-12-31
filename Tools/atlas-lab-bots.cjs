'use strict'
const gap = (left,right)=>Math.hypot(left.x-right.x,left.z-right.z)
const round = value=>Math.round(value*1000)/1000
const policies = {
  center:{opening:[0,0,0,1,2,0],roster:['02','I2','02','I1'],depots:1},
  network:{opening:[1,2,2,1,0,1],roster:['05A','I1','I2','06'],depots:2},
  mobile:{opening:[2,1,0,2,1,0],roster:['05A','02','06'],depots:1}
}

function controller(sim,atlas,team,name) {
  const policy=policies[name], goals=new Map()
  const arrivals=new Set(),held=new Set(),visits=new Set()
  const costs=atlas.validation.starts[team].vehicle
  const rank=[0,...costs.map((_,i)=>i).slice(1).sort((a,b)=>costs[a]-costs[b])]
  let serial=0,recruits=0,orders=0,routeMisses=0
  function place(own) {
    const origin=own.find(unit=>unit.code==='B1')
    const count=own.filter(unit=>unit.code==='B3').length
    if (!origin || count>policy.depots || sim.canBuy('B3',team)) return
    const direction=team ? -1 : 1
    for (const [dx,dz] of [[-20,4],[-10,-16],[3,-22],[19,17]]) {
      if (!sim.build('B3',origin.x+dx*direction,origin.z+dz*direction,team)) return
    }
  }
  function think() {
    const own=sim.units.filter(unit=>unit.team===team)
    const ground=own.filter(unit=>!unit.building&&!unit.air)
    const visible=sim.units.filter(unit=>unit.team!==team && sim.visible(unit,team))
    const queued=own.reduce((sum,unit)=>sum+unit.queue.length,0)
    place(own)
    if (ground.length+queued<12 && queued<2) {
      if (!sim.buy(policy.roster[recruits%policy.roster.length],team)) recruits++
    }
    const assignments=sim.relays.map(()=>0)
    for (const unit of ground) {
      const goal=goals.get(unit.id)
      if (goal!==undefined) assignments[goal]++
    }
    function pick(unit) {
      const scores=sim.relays.map((site,i)=>{
        if (site.owner===team&&!site.contested) return -Infinity
        const observed=visible.filter(other=>gap(other,site)<18).length
        const priority=i===0 ? (name==='center'?5:1) : name==='network'?2:0
        const resistance=observed*(name==='mobile'?3:.75)
        return priority+site.baseRate*.2-resistance-gap(unit,site)/(12*atlas.cell)-assignments[i]*1.5
      })
      const best=Math.max(...scores)
      return best===-Infinity ? undefined : rank.find(i=>scores[i]===best)
    }
    for (const unit of ground) {
      const current=goals.get(unit.id),site=sim.relays[current]
      if (site && (unit.path.length || (gap(unit,site)<6.45 &&
        (site.contested || site.owner!==team || assignments[current]<=1)))) continue
      if (site && site.owner!==team && gap(unit,site)>6.45 &&
        visible.some(other=>gap(other,unit)<=sim.sight(unit))) continue
      const next=serial<policy.opening.length ? rank[policy.opening[serial++]] : pick(unit)
      if (next===undefined) continue
      const point=sim.relays[next]
      if (current!==undefined) assignments[current]--
      assignments[next]++
      goals.set(unit.id,next)
      if (gap(point,unit)<6.45) continue
      sim.order([unit],point.x,point.z,null,true)
      orders++
      if (!unit.path.length || gap(unit.path.at(-1),point)>=6.45) routeMisses++
    }
    const scout=own.find(unit=>unit.air && !unit.path.length)
    if (scout) {
      const contest=rank.find(i=>sim.relays[i].contested)
      const site=sim.relays[contest??rank.find(i=>sim.relays[i].owner!==team)??0]
      if (gap(site,scout)>8) sim.order([scout],site.x,site.z,null,true)
    }
  }
  function observe() {
    for (const [index,site] of sim.relays.entries()) {
      if (site.owner===team) held.add(index)
      for (const unit of sim.units) {
        if (unit.team!==team || unit.building || unit.air || gap(unit,site)>=6.45) continue
        arrivals.add(unit.id)
        visits.add(index)
      }
    }
  }
  function summary() {
    const player=sim.players[team],stat=sim.statsByTeam[team],history=sim.history.totals[team]
    return {team,policy:name,faction:player.faction,earned:round(player.earned),spent:player.spent,
      trained:stat.trained,losses:stat.lost,builds:stat.constructed,captures:stat.captures,
      held:[...held],final:sim.relays.filter(site=>site.owner===team&&!site.contested).length,
      siteSeconds:round(history.control),majoritySeconds:round(history.majority),
      participants:arrivals.size,visited:[...visits],orders,routeMisses}
  }
  return {think,observe,summary}
}

exports.playPair=function(atlas,start,seconds,weather,suite) {
  const {layout,scale,seed}=atlas.spec
  const layoutIndex=Object.keys(Atlas.layouts).indexOf(layout),sizeIndex=[4,7,10].indexOf(scale)
  const pool=Object.keys(STRATEGY.factions)
  const actors=Object.keys(policies)
  const offset=layoutIndex+sizeIndex
  const pairing=[0,1].map(index=>({faction:pool[(offset+index*2)%pool.length],policy:actors[(offset+index)%actors.length]}))
  const climate=(layoutIndex+2*sizeIndex)%3
  if (suite) {
    weather=climate!==0
    atlas=Atlas.generate({...atlas.spec,resources:[.5,1,1.5][(Math.floor(layoutIndex/3)+sizeIndex)%3],day:['day','dusk','cycle'][climate],
      volatility:climate===2?'seeded':'fixed',intensity:climate===2?1.5:1,sites:layoutIndex%4===sizeIndex?3:5})
  }
  const matches=[]
  for (const swap of [false,true]) {
    const line=swap ? pairing.slice().reverse() : pairing
    const sim=start(atlas,line.map(item=>item.faction),weather??true)
    const sides=line.map((actor,team)=>controller(sim,atlas,team,actor.policy))
    let storm=0,ticks=0,peak=0,calls=0,empty=0,routeMs=0
    const route=window.findRoute
    window.findRoute=(...args)=>{
      const begin=performance.now()
      const path=route(...args)
      routeMs+=performance.now()-begin
      calls++
      if (!path.length) empty++
      return path
    }
    const before=performance.now()
    try {
      while (sim.time<seconds-1e-7 && sim.winner===null) {
        if (ticks%50===0) for (const side of sides) side.think()
        const dt=Math.min(.08,seconds-sim.time)
        sim.step(dt)
        ticks++
        if (sim.weather.active) storm+=dt
        if (ticks%5===0 || sim.winner!==null) for (const side of sides) side.observe()
        peak=Math.max(peak,sim.units.length)
        sim.events.length=0
      }
    } finally { window.findRoute=route }
    const {sites,day,volatility,intensity,resources}=atlas.spec
    matches.push({layout,scale,seed,id:atlas.signature,swap,sites,day,volatility,intensity,resources,
      weather:sim.rules.weather,stormSeconds:round(storm),scars:sim.environment.scars.length,
      winner:sim.winner,seconds:round(sim.time),limit:seconds,peak,ticks,calls,empty,
      routeMs:round(routeMs),wallMs:round(performance.now()-before),sides:sides.map(side=>side.summary())})
  }
  return matches
}
