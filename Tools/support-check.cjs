'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {fresh, seed} = require('./fixtures.cjs')

function setup(rows) {
  const sim = fresh()
  const units = seed(sim, rows, true)
  for (const unit of units) unit.stance = 'passive'
  return [sim, ...units]
}
function aim(sim, source, target) {
  assert.equal(sim.order([source], target.x, target.z, target), '')
}
const events = (sim, type) => sim.events.filter(event => event.type === type)

test('the first long-range hit raises one field, with separate reserves for arriving units', () => {
  const [sim, projector, spare, ally, arrival, ship, enemy, idle] = setup([
    ['05D',0,0,0], ['05D',0,0,3], ['02',0,6,0], ['07',0,10,1],
    ['11',0,-2,0], ['04',1,26,0], ['I1',1,12,0]
  ])
  sim.step(.2)
  assert.equal(projector.ability, 0)
  assert.equal(spare.ability, 0)
  aim(sim, enemy, ally)
  sim.step(.05)
  sim.stop([enemy])
  assert.equal(ally.hp, ally.maxHp)
  const remaining = ally.shield
  assert.ok(remaining > 0 && remaining < 75)
  assert.equal(events(sim,'hit')[0].absorbed, 75 - remaining)
  assert.equal(events(sim,'shield').length, 1)
  assert.equal(projector.fieldTime, 5)
  assert.equal(projector.ability, 16)
  assert.equal(spare.ability, 0)
  assert.equal(spare.shield, 75)
  assert.equal(ship.shield, ship.maxShield)
  assert.equal(idle.shield, 0)
  assert.equal(arrival.shield, 0)
  sim.order([arrival], 4, 1)
  sim.step(.6)
  assert.equal(arrival.shield, 75)
  assert.equal(arrival.barrier, projector.fieldTime)
  ally.x = 8.01
  sim.step(.05)
  assert.equal(ally.shield, 0)
  ally.x = 8
  sim.step(.05)
  assert.equal(ally.shield, remaining)
  sim.step(4.3)
  assert.equal(projector.fieldTime, 0)
  assert.equal(projector.ability > 0, true)
  for (const unit of [ally, arrival, spare, projector]) assert.equal(unit.shield, 0)
})

test('jamming suspends a field and destroying its source removes it', () => {
  const [sim, projector, ally, enemy] = setup([['05D',0,0,0], ['I1',0,5,0], ['02',1,11,0]])
  aim(sim, enemy, ally)
  sim.step(.05)
  const shield = ally.shield
  projector.jammed = .1
  sim.step(.05)
  assert.equal(ally.shield, 0)
  sim.step(.05)
  assert.equal(ally.shield, shield)
  projector.hp = 0
  sim.step(.05)
  assert.equal(ally.shield, 0)
  assert.equal(ally.barrierSource, 0)
})

test('a spent barrier stays spent until its generator recharges', () => {
  const [sim, projector, ally, enemy] = setup([['05D',0,0,0], ['01',0,4,0], ['01',1,12,0]])
  aim(sim, enemy, ally)
  sim.step(.05)
  assert.equal(ally.shield, 0)
  assert.equal(events(sim,'hit')[0].absorbed, 75)
  assert.ok(ally.hp < ally.maxHp)
  sim.step(2)
  assert.equal(events(sim,'hit')[1].absorbed, 0)
  sim.stop([enemy])
  sim.step(13.95)
  assert.ok(projector.ability > 0)
  aim(sim, enemy, ally)
  sim.step(.05)
  assert.equal(events(sim,'shield').length, 2)
  assert.equal(events(sim,'hit')[2].absorbed, 75)
})

test('the largest simultaneous projectile is blocked before splash, even if fired last', () => {
  for (const codes of [['I1','03'], ['03','I1']]) {
    const [sim, guard, ally, other, ...foes] = setup([
      ['05B',0,0,0], ['01',0,5,0], ['I1',0,5,2], ...codes.map((code,index) => [code,1,11,3*index])
    ])
    for (const foe of foes) aim(sim, foe, ally)
    sim.step(.05)
    const fire = events(sim,'fire').find(event => event.blocked)
    assert.equal(fire.from.code, '03')
    assert.equal(fire.guardId, guard.id)
    const block = sim.events[sim.events.indexOf(fire)+1]
    assert.equal(block.type, 'intercept')
    assert.equal(block.from, guard)
    assert.equal(block.to, ally)
    assert.equal(block.attackerId, fire.from.id)
    assert.equal(events(sim,'repair').length, 0)
    assert.equal(other.hp, other.maxHp)
    assert.equal(events(sim,'hit').length, 1)
    assert.equal(events(sim,'hit')[0].from.code, 'I1')
    assert.equal(guard.ability, 4)
  }
})

test('an interceptor saves a threatened ally before a larger nonlethal hit', () => {
  const [sim, guard, tank, ally, heavy, light] = setup([
    ['05B',0,0,0], ['01',0,5,0], ['I1',0,5,4], ['01',1,14,0], ['I1',1,10,4]
  ])
  ally.hp = 4
  aim(sim, heavy, tank)
  aim(sim, light, ally)
  sim.step(.05)
  assert.equal(ally.hp, 4)
  assert.ok(tank.hp < tank.maxHp)
  assert.equal(guard.ability, 4)
  assert.equal(ally.pressure.source, light.id)
})

test('beams, melee, jamming and range limits prevent interception', () => {
  for (const [code, x, jammed] of [['I4',4,0], ['I3',4,0], ['11',4,0], ['02',4,1], ['02',8.1,0]]) {
    const [sim, guard, ally, enemy] = setup([['05B',0,0,0], ['01',0,x,0], [code,1,x+3.2,0]])
    guard.jammed = jammed
    aim(sim, enemy, ally)
    sim.step(.05)
    assert.ok(ally.hp < ally.maxHp, code)
    assert.equal(guard.ability, 0)
    assert.equal(events(sim,'intercept').length, 0)
  }
})

test('idle support closes a small gap to protect an ally, respecting hold orders', () => {
  for (const code of ['05B','05D']) {
    const [sim, guard, ally, enemy] = setup([[code,0,0,0], ['02',0,12,0], ['02',1,21,0]])
    guard.stance = 'defensive'
    sim.stop([guard])
    aim(sim, enemy, ally)
    sim.step(.1)
    assert.equal(guard.x, 0)
    guard.holdPosition = false
    sim.step(.1)
    assert.ok(guard.response?.protect)
    const hp = ally.hp
    sim.step(1.4)
    assert.equal(ally.hp, hp)
    assert.ok(guard.ability > 0)
  }
})

test('co-op commanders share protection across a save with a partially spent field and a cooling guard', () => {
  const [template, guard, projector, ally, enemy] = setup([
    ['05B',0,0,0], ['05D',0,0,3], ['02',0,5,0], ['02',1,12,0]
  ])
  for (const unit of [guard,projector]) Object.assign(unit, {commander:0,faction:'US'})
  Object.assign(ally, {commander:1,faction:'JP'})
  const coop = () => createMatch({relays:[],obstacles:[]}, 'normal', null, {allies:['US','JP'],factions:['US','AX']})
  const sim = coop()
  const start = sim.snapshot()
  start.troops = template.snapshot().troops
  start.timers[5] = enemy.id
  sim.restore(start)
  aim(sim, sim.units[3], sim.units[2])
  sim.step(.05)
  assert.equal(sim.units[1].ability, 0)
  assert.equal(sim.units[2].hp, ally.maxHp)
  assert.equal(events(sim,'intercept').length, 1)
  sim.step(1.4)
  const saved = JSON.parse(JSON.stringify(sim.snapshot()))
  assert.ok(saved.troops[0].ability > 0)
  assert.ok(saved.troops[2].shield > 0 && saved.troops[2].shield < 75)
  const resumed = coop()
  resumed.restore(saved)
  for (const match of [sim,resumed]) {
    match.events.length = 0
    match.step(3)
    assert.equal(events(match,'intercept').length, 1)
    assert.ok(match.units[2].shield < saved.troops[2].shield)
    assert.equal(match.units[2].hp, ally.maxHp)
    assert.equal(match.units[2].commander, 1)
  }
  assert.deepEqual(resumed.snapshot().troops, sim.snapshot().troops)
})
