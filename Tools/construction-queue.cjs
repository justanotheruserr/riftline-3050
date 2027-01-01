'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')

function match(...extras){
  const sim=fresh()
  seed(sim,[['B1',0,-232,84],['B1',1,232,-84],...extras],true)
  sim.step(.05)
  for(const player of sim.players)player.credits=0
  return sim
}

test('both PvP teams reserve sites and spend once when income covers construction',()=>{
  const sim=match()
  for(const team of [0,1]){
    const player=sim.players[team],x=team?218:-218,z=team?-84:84
    assert.match(sim.build('B9',null,z,team),/Invalid site/)
    assert.match(sim.build('B9',0,0,team),/closer/)
    assert.equal(sim.build('B9',x,z,team),'')
    assert.equal(sim.units.length,2)
    assert.equal(player.credits,0)
    assert.match(sim.buildWait(player.buildQueue[0].id,team),/credits/)
    assert.match(sim.build('B3',x+1,z,team),/occupied/)
    assert.match(sim.build('B11',x+15,z,team),/Research/)
    player.credits=sim.defs.B9.cost-1
  }
  sim.step(.5)
  for(const player of sim.players){
    assert.equal(player.buildQueue.length,0)
    assert.ok(Math.abs(player.credits-(player.income*.5-1))<1e-7)
    assert.equal(sim.units.filter(unit=>unit.team===player.team&&unit.code==='B9').length,1)
  }
})

test('unfunded plans count toward team limits, cancel without refund and leave presets atomic',()=>{
  const sim=match(),player=sim.players[0]
  const layout={action:'layout',x:-232,z:84,items:[{code:'B3',x:-14,z:0},{code:'B3',x:14,z:0}]}
  assert.match(sim.orders(layout),/credits/)
  assert.equal(player.buildQueue.length,0)
  for(const [x,z] of [[-246,84],[-218,84],[-232,98],[-232,70],[-246,98]])assert.equal(sim.build('B3',x,z),'')
  assert.match(sim.canBuy('B3'),/limit/)
  const first=player.buildQueue[0].id
  assert.equal(sim.cancelBuild(first),'')
  assert.match(sim.cancelBuild(first),/Nothing/)
  assert.equal(sim.build('B3',-246,84),'')
  assert.equal(sim.cancel('B3'),'')
  assert.equal(sim.checkBuild('B3',-246,84),'')
  assert.equal(player.credits,0)
  player.credits=5000
  sim.step(.1)
  assert.equal(player.buildQueue.length,0)
  assert.equal(sim.units.filter(unit=>unit.code==='B3').length,4)
})

test('queued reactor can start past a power shortage and unlock waiting construction',()=>{
  const sim=match(['B7',0,-246,84],['B7',0,-232,70],['B7',0,-232,98])
  const player=sim.players[0]
  assert.equal(sim.build('B4',-216,84),'')
  const id=player.buildQueue[0].id
  assert.match(sim.buildWait(id),/credits and .*power/)
  assert.equal(sim.build('B12',-216,98),'')
  player.credits=900
  sim.step(.1)
  assert.deepEqual(player.buildQueue.map(site=>site.code),['B4'])
  assert.match(sim.buildWait(id),/power/)
  sim.step(sim.defs.B12.seconds+1)
  assert.equal(player.buildQueue.length,0)
  assert.equal(sim.units.filter(unit=>unit.code==='B4').length,1)
})

test('occupied sites wait without stalling other plans and retry when clear',()=>{
  const sim=match(['I1',0,-250,68])
  const player=sim.players[0],unit=sim.units.find(unit=>unit.code==='I1')
  assert.equal(sim.build('B9',-218,84),'')
  assert.equal(sim.build('B3',-246,84),'')
  Object.assign(unit,{x:-218,z:84})
  player.credits=1000
  sim.step(.1)
  assert.deepEqual(player.buildQueue.map(site=>site.code),['B9'])
  assert.match(sim.buildWait(player.buildQueue[0].id),/occupied/)
  unit.z=65
  sim.step(.1)
  assert.equal(player.buildQueue.length,0)
  assert.equal(sim.units.filter(unit=>unit.code==='B9').length,1)
})

test('saving preserves pending orders and their IDs while accepting older matches',()=>{
  const sim=match()
  assert.equal(sim.build('B9',-218,84),'')
  const saved=JSON.parse(JSON.stringify(sim.snapshot())),other=fresh()
  other.restore(saved)
  assert.deepEqual(other.players[0].buildQueue,sim.players[0].buildQueue)
  for(const game of [sim,other]){
    game.players[0].credits=800
    game.step(.5)
  }
  assert.deepEqual(other.units.map(unit=>unit.id),sim.units.map(unit=>unit.id))
  assert.equal(other.players[0].credits,sim.players[0].credits)
  saved.players[0].buildQueue[0].code='I1'
  assert.throws(()=>other.restore(saved),/Invalid construction queue/)
  delete saved.players[0].buildQueue
  delete saved.players[0].buildSerial
  other.restore(saved)
  assert.deepEqual(other.players[0].buildQueue,[])
})

test('co-op shares unique reservations and retains the builder, AI still requires funds',()=>{
  const sim=createMatch({relays:[],obstacles:[]},'normal',null,{factions:['US','AX'],allies:['US','JP']})
  sim.players[0].credits=0
  assert.equal(sim.build('B14',-248,62,0,1),'')
  assert.match(sim.canBuy('B14',0,0),/one .* per team/)
  sim.players[0].credits=5000
  sim.step(.1)
  assert.equal(sim.units.find(unit=>unit.code==='B14').commander,1)
  sim.players[1].credits=0
  assert.match(sim.build('B2',248,-62,1),/credits/)
  assert.equal(sim.players[1].buildQueue.length,0)
})
