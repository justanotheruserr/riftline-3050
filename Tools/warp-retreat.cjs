'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {seed}=require('./fixtures.cjs')
const rows=[['B1',1,232,-84],['B1',0,-232,84],['B13',1,242,-90]]
const start=(level='hard')=>createMatch({relays:[{x:0,z:0}],obstacles:[]},level)
const saved=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

for(const level of ['easy','normal','hard']){
  test(level+' recalls a damaged ship ahead of a paired jump, keeping the other in reserve',()=>{
    const sim=start(level)
    const [,,workshop,damaged,escort]=seed(sim,[...rows,['11',1,110,0],['11',1,130,0]],true)
    damaged.hp=damaged.maxHp*.62
    sim.players[1].tech.warp=true
    sim.step(1.2)
    assert.ok(damaged.warp&&distance(damaged.warp,workshop)<1)
    const copy=start(level)
    copy.restore(saved(sim))
    for(const game of [sim,copy])game.step(5)
    assert.ok(!escort.warp&&!escort.warpReadyAt)
    assert.ok(distance(damaged,workshop)<12&&damaged.recovery>sim.time)
    assert.deepEqual(saved(copy),saved(sim))
  })
}

test('Loss of shields under fire triggers withdrawal before serious hull damage',()=>{
  const sim=start()
  const [,,workshop,ship,enemy]=seed(sim,[...rows,['11',1,0,0],['09',0,14,0]],true)
  ship.shield=30
  sim.stop([enemy])
  sim.players[1].tech.warp=true
  sim.step(.65)
  assert.ok(ship.hp>ship.maxHp*.9&&ship.underAttackUntil>sim.time)
  assert.ok(ship.warp&&distance(ship.warp,workshop)<1)
})

const pair=[['11',1,170,-80],['11',1,180,-60]]
function evaluateLanding(level,nearby){
  const sim=start(level)
  const [,,,left,right]=seed(sim,[...rows,...pair,...nearby],true)
  for(const unit of sim.units)unit.stance='passive'
  sim.players[1].tech.warp=true
  sim.step(4.2)
  assert.equal(!!left.warp,!!right.warp)
  return !!left.warp
}
for(const level of ['easy','normal','hard']){
  test(level+' waits for current scouting and avoids a losing jump',()=>{
    const scout=['07',1,0,10]
    assert.equal(evaluateLanding(level,[]),false,'No vision')
    assert.equal(evaluateLanding(level,[['07',1,19,0]]),false,'Only one slot visible')
    assert.equal(evaluateLanding(level,[scout,['B4',0,0,16]]),false,'Known tower')
    assert.equal(evaluateLanding(level,[scout,['09',0,0,16]]),false,'Fighter in range')
    assert.equal(evaluateLanding(level,[scout,['B4',0,0,-30]]),true,'Unseen tower cannot influence the decision')
    const armor=Array.from({length:5},(_,index)=>['01',0,index*4-8,16])
    assert.equal(evaluateLanding(level,[scout,...armor]),false,'Outnumbered')
    const reinforcements=armor.map(([code,,x])=>[code,1,x,-12])
    assert.equal(evaluateLanding(level,[scout,...armor,...reinforcements]),true,'Favorable with support')
  })
}

test('A previously scouted anti-air tower still deters a jump after leaving sight',()=>{
  const game=start()
  const [,,,left,right,scout,tower]=seed(game,[...rows,...pair,['07',1,0,-16],['B4',0,0,-30]],true)
  for(const unit of game.units)unit.stance='passive'
  game.players[1].tech.warp=true
  game.step(.2)
  assert.ok(game.visible(tower,1))
  scout.z=10
  game.step(4)
  assert.ok(!game.visible(tower,1)&&!left.warp&&!right.warp)
})

test('A scout covering the second relay allows the pair to skip the blind first relay',()=>{
  const game=createMatch({relays:[{x:0,z:0},{x:0,z:100}],obstacles:[]},'normal')
  const [,,,left,right]=seed(game,[...rows,...pair,['07',1,0,112]],true)
  game.players[1].tech.warp=true
  game.step(4.2)
  assert.equal(left.warp.z,100)
  assert.equal(right.warp.z,100)
})

test('The next charge after an offensive jump is reserved for escape, respecting the real cooldown',()=>{
  const sim=start()
  const [,,workshop,left,right]=seed(sim,[...rows,['11',1,170,0],['11',1,180,0],['07',1,0,12]],true)
  sim.players[1].tech.warp=true
  sim.step(7)
  assert.ok(distance(left,{x:0,z:0})<10)
  assert.ok(left.warpReadyAt>60&&right.warpReadyAt>60)
  const state=saved(sim)
  state.time=Math.max(left.warpReadyAt,right.warpReadyAt)+1
  for(const unit of state.troops)if(unit.code==='11')unit.x+=130
  state.timers[0]=state.time
  sim.restore(state)
  const ships=sim.units.filter(unit=>unit.code==='11')
  sim.step(.1)
  assert.ok(ships.every(ship=>!ship.warp))
  ships[0].hp=ships[0].maxHp*.55
  ships[1].hp=ships[1].maxHp*.55
  ships[1].warpReadyAt=sim.time+2
  sim.step(.5)
  assert.ok(ships[0].warp&&distance(ships[0].warp,workshop)<1)
  assert.ok(!ships[1].warp)
  sim.step(2)
  assert.ok(ships[1].warp&&distance(ships[1].warp,workshop)<1)
})
