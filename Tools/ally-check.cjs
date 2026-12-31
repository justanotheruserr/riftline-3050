'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {mapEngine}=require('./load.cjs')
require('../RTS/atlas.js')
require('../RTS/world-sim.js')

function match(allies,map={obstacles:[],relays:[]}){
  return createMatch(map,'normal',null,{allies,factions:[allies[0],'AX'],logistics:true})
}
const find=(sim,seat,code)=>sim.units.find(unit=>unit.commander===seat&&unit.code===code)
function verify(map,theme){
  const sim=match(['US','JP'],map)
  const allies=sim.units.filter(unit=>!unit.team)
  assert.equal(allies.filter(unit=>unit.code==='B1').length,1)
  assert.equal(sim.players[0].disconnected,0)
  assert.ok(sim.players[0].power>0)
  for(const seat of [0,1]){
    for(const code of ['B8','B9','B10','B3','02','08','I1','I2','I3','I4','I5']){
      assert.equal(find(sim,seat,code).faction,seat?'JP':'US')
    }
  }
  for(const unit of allies){
    if(map.atlas&&!unit.air){
      const fits=unit.building?map.atlas.canBuild:map.atlas.passable
      assert.ok(fits(unit.x,unit.z,unit.r),theme+' '+unit.code)
    }
    for(const other of [...allies,...map.obstacles]){
      if(other===unit||!!other.air!==!!unit.air)continue
      const gap=Math.hypot(other.x-unit.x,other.z-unit.z)-other.r-unit.r
      assert.ok(gap>(unit.building&&other.building?1.2:0),theme+' '+unit.code+' / '+other.code+' '+gap)
    }
  }
  const force=allies.filter(u=>!u.building)
  const center=sim.relays[0]
  assert.equal(sim.order(force,center.x,center.z),'')
  assert.ok(force.every(u=>u.path.length))
  sim.step(9)
  assert.ok(force.every(unit=>unit.x>allies[0].x+30),theme+' blocked initial movement')
}

test('both co-op groups deploy and depart on all 12 Atlas regions',()=>{
  for(const layout of Object.keys(Atlas.layouts)){
    const atlas=Atlas.generate({layout,scale:4,seed:3050})
    verify({atlas,relays:atlas.relays,obstacles:atlas.obstacles},layout)
  }
})

test('both groups deploy on all three classic fields',async()=>{
  const three=await mapEngine()
  global.FIELD.relayVersion=2
  for(const theme of ['grass','desert','snow']){
    verify(buildMap(three,theme),theme)
    global.gc?.()
  }
})

test('same unit orders use separate factories, support cancellation and retain faction traits',()=>{
  const sim=match(['CN','RU'])
  assert.equal(sim.players[0].income,22)
  assert.equal(sim.buy('02',0,0),'')
  assert.equal(sim.buy('02',0,1),'')
  assert.equal(sim.cancel('02',0,1),'')
  assert.equal(find(sim,0,'B10').queue.length,1)
  assert.equal(find(sim,1,'B10').queue.length,0)
  assert.equal(sim.buy('02',0,1),'')
  const before=sim.units.length
  sim.step(6.5)
  assert.ok(sim.units.slice(before).some(u=>u.code==='02'&&u.faction==='CN'))
  assert.equal(find(sim,1,'B10').queue.length,1)
  sim.step(1)
  const recruit=sim.units.slice(before).find(u=>u.code==='02'&&u.commander===1)
  assert.equal(recruit.faction,'RU')
  assert.equal(recruit.maxHp,Math.round(sim.defs['02'].hp*1.12))
})

test('shared economy and research apply to either commander, including layouts',()=>{
  const sim=match(['AX','JP'])
  const hq=find(sim,0,'B1')
  const layout={action:'layout',x:hq.x+24,z:hq.z,items:[{code:'B2',x:0,z:0}]}
  assert.equal(sim.previewLayout(layout,0,1).error,'')
  assert.equal(sim.checkOrders(layout,0,1),'')
  assert.equal(sim.orders(layout,0,1),'')
  const lab=find(sim,1,'B2')
  assert.equal(lab.maxHp,Math.round(sim.defs.B2.hp*.92))
  assert.equal(sim.players[0].credits,2500-sim.defs.B2.cost)
  sim.step(10.1)
  assert.equal(sim.buy('heavy',0,0),'')
  assert.equal(sim.canBuy('heavy',0,1),'Already researched or queued')
  sim.step(sim.defs.heavy.seconds*.82)
  assert.ok(sim.players[0].tech.heavy)
  assert.equal(sim.players[0].relayRate,8)
  assert.equal(match(['AX','AX']).players[0].relayRate,8)
  const mixed=match(['CN','US'])
  assert.ok(mixed.sight(find(mixed,1,'08'))>mixed.sight(find(mixed,0,'08')))
})
