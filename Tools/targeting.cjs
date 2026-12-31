'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {fresh, seed} = require('./fixtures.cjs')

for (const [role, decoy, danger] of [
  ['01','05A','01'], ['09','07','09'], ['05A','01','07'], ['08','01','07']
]) {
  test(role + ' favors ' + danger + ' over a nearby ' + decoy, () => {
    const sim = fresh()
    const [unit, close, priority] = seed(sim, [
      [role,0,0,0], [decoy,1,4,0], [danger,1,0,8]
    ], true)
    sim.step(.05)
    assert.equal(unit.lastVictim, priority.id)
    assert.equal(close.hp, close.maxHp)
  })
}

test('a recent attack on an ally draws support and survives a replay', () => {
  const sim = fresh()
  const [unit, ally, decoy, enemy] = seed(sim, [
    ['I1',0,0,0], ['I5',0,3,0], ['I1',1,0,4], ['I1',1,8,0]
  ], true)
  unit.cooldown=.1
  decoy.cooldown=1
  sim.order([enemy], ally.x, ally.z, ally)
  sim.step(.05)
  assert.ok(ally.hp < ally.maxHp && unit.hp === unit.maxHp)
  const resumed = fresh()
  resumed.restore(JSON.parse(JSON.stringify(sim.snapshot())))
  for (const match of [sim, resumed]) {
    match.step(.05)
    assert.equal(match.units[0].lastVictim, enemy.id)
  }
})

test('multiple attackers are ranked by threat, and a direct order takes precedence', () => {
  const sim = fresh()
  const [unit, tank, jeep, other] = seed(sim, [
    ['01',0,0,0], ['01',1,9,0], ['05A',1,0,5], ['I1',1,-5,0]
  ], true)
  unit.cooldown=.1
  other.cooldown=1
  sim.step(.05)
  assert.equal(unit.pressure.source, jeep.id)
  sim.step(.05)
  assert.equal(unit.lastVictim, tank.id)
  sim.order([unit], other.x, other.z, other)
  unit.cooldown=0
  sim.step(.05)
  assert.equal(unit.lastVictim, other.id)
})

test('banks reserve only enough hits for shields and health, then switch', () => {
  const sim = fresh()
  const [ship, target, other] = seed(sim, [
    ['11',0,0,0], ['01',1,8,0], ['01',1,0,9]
  ], true)
  Object.assign(target, {hp:30,shield:65,barrier:2})
  sim.order([ship], target.x, target.z, target)
  sim.step(.05)
  assert.equal(target.hp, 0)
  assert.equal(ship.lastVictim, other.id)
  assert.ok(Math.abs(other.maxHp-other.hp-54*1.36) < .001)
})

test('repair crews favor endangered allies unless assigned a patient', () => {
  for (const assigned of [false,true]) {
    const sim = fresh()
    const [crew, safe, danger, enemy] = seed(sim, [
      ['I5',0,0,0], ['02',0,0,5], ['02',0,5,0], ['I1',1,11,0]
    ], true)
    safe.hp=100
    danger.hp=160
    crew.ability=.1
    sim.order([enemy], danger.x, danger.z, danger)
    if (assigned) sim.order([crew], safe.x, safe.z, safe)
    sim.step(.05)
    assert.ok(danger.hp < 160)
    const before = danger.hp
    sim.step(.05)
    assert.equal(safe.hp, assigned ? 121 : 100)
    assert.equal(danger.hp, before + (assigned ? 0 : 21))
  }
})

for (const [role, source, distance] of [
  ['I1','02',12], ['01','03',28], ['08','09',18], ['07','11',23]
]) {
  test(role + ' closes on an attacker outside reach and fires only from legal range', () => {
    const sim = fresh()
    const [unit, enemy] = seed(sim, [[role,0,0,0],[source,1,distance,0]],true)
    sim.stop([enemy])
    sim.step(.05)
    assert.equal(enemy.lastVictim, unit.id)
    assert.equal(unit.lastVictim, undefined)
    const reach = unitReach(sim.defs[role],sim.players[0]) + enemy.r
    assert.ok(distance > reach)
    for (let tick = 0; tick < 100 && !unit.lastShot; tick++) {
      const gap = Math.hypot(enemy.x-unit.x,enemy.z-unit.z)
      sim.step(.05)
      if (unit.lastShot) assert.ok(gap <= reach)
    }
    assert.equal(unit.lastVictim, enemy.id)
    assert.ok(unit.x > 0 && unit.x < distance-reach+1)
    assert.ok(!unit.moving)
  })
}

test('a hidden shooter leaves a firing position, not continuous tracking through fog', () => {
  const sim = fresh()
  const [unit, enemy] = seed(sim, [['01',0,0,0],['03',1,28,0]],true)
  sim.step(.05)
  assert.equal(enemy.lastVictim,unit.id)
  assert.equal(sim.visible(enemy),false)
  enemy.stance='passive'
  enemy.x=0
  enemy.z=42
  sim.step(1)
  assert.ok(unit.x>1 && Math.abs(unit.z)<.01)
  assert.equal(sim.visible(enemy),false)
  const copy = fresh()
  copy.restore(JSON.parse(JSON.stringify(sim.snapshot())))
  for (const game of [sim,copy]) {
    game.step(5)
    const defender = game.units[0]
    assert.ok(!defender.moving && defender.x<13 && Math.abs(defender.z)<.01)
    assert.equal(defender.lastShot,undefined)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(sim.snapshot())),JSON.parse(JSON.stringify(copy.snapshot())))
})

test('long-range pressure respects orders, relay duty and target compatibility', () => {
  for (const action of ['stop','hold','passive','retreat','relay','incompatible']) {
    const sim = fresh()
    const [unit, enemy] = seed(sim,[['01',0,0,0],[action==='incompatible'?'09':'03',1,19,0]],true)
    if (action==='relay') sim.relays.push({x:-5,z:0,capture:0,owner:0})
    if (action==='stop') sim.stop([unit])
    if (action==='hold'||action==='passive') sim.orders({action:'set',ids:[unit.id],stance:action})
    if (action==='retreat') sim.order([unit],-80,0)
    sim.step(2)
    assert.equal(enemy.lastVictim,unit.id,action)
    assert.equal(unit.lastShot,undefined,action)
    if (action==='retreat') assert.ok(unit.x<0 && unit.goal.x===-80)
    else assert.equal(unit.x,0,action)
  }
})

test('a short retreat cancels the automatic approach even after arriving', () => {
  const sim = fresh()
  const [unit, enemy] = seed(sim,[['01',0,0,0],['03',1,28,0]],true)
  sim.step(.55)
  assert.ok(unit.x>0)
  enemy.stance='passive'
  sim.order([unit],-1,0)
  sim.step(1.6)
  assert.equal(unit.x,-1)
  assert.ok(!unit.moving)
})

test('an outranged unit switches from a nearby decoy to the shooter once in range', () => {
  const sim = fresh()
  const [unit, attacker, decoy] = seed(sim,[['01',0,0,0],['03',1,28,0],['01',1,4,6]],true)
  decoy.stance='passive'
  sim.step(.05)
  assert.equal(unit.lastVictim,decoy.id)
  assert.equal(attacker.lastVictim,unit.id)
  sim.step(4)
  assert.ok(decoy.hp>0)
  assert.equal(unit.lastVictim,attacker.id)
})

test('nearby allies answer a lethal hit while moving and do not pass the alert down the line', () => {
  const sim = fresh()
  const [ward, helper, distant, decoy, shooter] = seed(sim, [
    ['I5',0,0,0], ['05A',0,14,0], ['01',0,27,0], ['I1',1,14,3], ['01',1,8,0]
  ], true)
  ward.hp=1
  decoy.stance='passive'
  helper.cooldown=.1
  sim.order([helper],100,0)
  sim.order([shooter],ward.x,ward.z,ward)
  sim.step(.05)
  assert.equal(ward.hp,0)
  sim.step(.1)
  assert.equal(helper.lastVictim,shooter.id)
  assert.ok(helper.x>14&&helper.moving&&helper.goal.x===100)
  assert.equal(distant.x,27)
  assert.equal(distant.lastVictim,decoy.id)
})

test('responders can close on unseen artillery firing at a moving ally without tracking it through fog', () => {
  const sim = fresh()
  const [ward, armor, aircraft, shooter] = seed(sim, [
    ['I1',0,0,0], ['01',0,-2,7], ['08',0,-2,-7], ['03',1,28,0]
  ], true)
  sim.order([ward],-100,0)
  sim.order([shooter],ward.x,ward.z,ward)
  sim.step(.05)
  assert.equal(shooter.lastVictim,ward.id)
  assert.equal(sim.visible(shooter),false)
  shooter.stance='passive'
  sim.stop([shooter])
  shooter.x=0
  shooter.z=54
  sim.step(.5)
  for(const unit of [armor,aircraft]){
    assert.ok(unit.x>-2)
    assert.equal(unit.response.label,'Supporting ally')
    assert.ok(unit.goal.x>8&&Math.abs(unit.goal.z)<7)
  }
  assert.ok(ward.x<0&&ward.goal.x===-100)
  const resumed = fresh()
  resumed.restore(JSON.parse(JSON.stringify(sim.snapshot())))
  for(const match of [sim,resumed]){
    match.step(6)
    for(const unit of match.units.filter(unit=>unit.code==='01'||unit.code==='08')){
      assert.ok(!unit.moving&&unit.x<17)
      assert.equal(unit.lastShot,undefined)
    }
  }
  assert.deepEqual(JSON.parse(JSON.stringify(sim.snapshot())),JSON.parse(JSON.stringify(resumed.snapshot())))
})

test('air support engages a distant attacker while manual, held, and passive escorts keep their orders', () => {
  const sim = fresh()
  const [ward, air, held, passive, pilot, shooter] = seed(sim, [
    ['I1',0,0,0], ['08',0,0,7], ['02',0,0,-8], ['08',0,0,-12], ['09',0,5,4], ['03',1,26,0]
  ], true)
  sim.stop([held,ward])
  passive.stance='passive'
  sim.order([shooter],ward.x,ward.z,ward)
  for(let i=0;i<40;i++){
    sim.direct(pilot,{x:0,z:0,heading:0,pitch:0,fire:false,target:null})
    sim.step(.05)
  }
  assert.equal(air.lastVictim,shooter.id)
  for(const unit of [held,passive,pilot]){
    assert.equal(unit.lastShot,undefined)
    assert.ok(!unit.moving)
  }
})

test('a personal attacker outranks allied distress and the latter expires after combat', () => {
  const sim = fresh()
  const [ward, helper, personal, enemy, decoy] = seed(sim, [
    ['01',0,0,0], ['01',0,10,0], ['I1',1,11,6], ['01',1,3,0], ['01',1,10,-5]
  ], true)
  ward.stance=decoy.stance='passive'
  helper.cooldown=.1
  sim.order([personal],helper.x,helper.z,helper)
  sim.order([enemy],ward.x,ward.z,ward)
  sim.step(.1)
  assert.equal(helper.lastVictim,personal.id)
  sim.stop([personal,enemy])
  personal.stance=enemy.stance='passive'
  helper.cooldown=5
  sim.step(5.1)
  assert.equal(helper.lastVictim,decoy.id)
})

test('incoming aircraft do not stall an allied tank responding to a ground attacker', () => {
  const sim = fresh()
  const [ward, tank, aircraft, attacker] = seed(sim, [
    ['01',0,0,8], ['01',0,0,0], ['08',1,7,-5], ['03',1,25,9]
  ], true)
  sim.stop([ward])
  sim.order([aircraft],tank.x,tank.z,tank)
  sim.order([attacker],ward.x,ward.z,ward)
  sim.step(3)
  assert.equal(aircraft.lastVictim,tank.id)
  assert.equal(attacker.lastVictim,ward.id)
  assert.equal(tank.lastVictim,attacker.id)
})
