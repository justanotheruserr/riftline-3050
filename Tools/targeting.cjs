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
