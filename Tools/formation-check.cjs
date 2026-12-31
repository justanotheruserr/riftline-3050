'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {fresh, seed} = require('./fixtures.cjs')
require('../RTS/atlas.js')
require('../RTS/world-sim.js')

const ids = units => units.map(unit => unit.id)
const spread = values => Math.max(...values) - Math.min(...values)
const distance = (left, right) => Math.hypot(left.x - right.x, left.z - right.z)
const snapshot = sim => JSON.parse(JSON.stringify(sim.snapshot()))

function line(sim, codes) {
  const spacing = Math.max(...codes.map(code => sim.defs[code].span || sim.defs[code].r * 2)) + .4
  const units = seed(sim, codes.map((code, index) =>
    [code, 0, 0, spacing * (index - (codes.length - 1) / 2)]), true)
  assert.equal(sim.orders({action:'set', ids:ids(units), formation:'line'}), '')
  return units
}

for (const [label, codes, dt, engage] of [
  ['infantry', ['I1', 'I2', 'I4'], .05, false],
  ['vehicles', ['01', '02', '05A'], .08, false],
  ['aircraft', ['07', '08', '09', '10'], 1/30, false],
  ['mixed force', ['I1', 'I2', '01', '05A', '09'], .05, false],
  ['unopposed advance', ['I2', '02', '09'], .05, true]
]) {
  test(label + ' line matches the pace of its slowest member', () => {
    const sim = fresh(), units = line(sim, codes)
    const lanes = units.map(unit => unit.z)
    const reference = fresh()
    const slowest = codes.reduce((left, right) => sim.defs[left].speed < sim.defs[right].speed ? left : right)
    const [solo] = seed(reference, [[slowest, 0, 0, 0]], true)
    assert.equal(reference.order([solo], 180, 0), '')
    assert.equal(sim.order(units, 180, 0, null, engage), '')
    const arrivals = new Map()
    let maxLead = 0, maxDrift = 0, paceError = 0
    while (sim.time < 45 && arrivals.size < units.length) {
      sim.step(dt)
      reference.step(dt)
      maxLead = Math.max(maxLead, spread(units.map(unit => unit.x)))
      units.forEach((unit, index) => {
        maxDrift = Math.max(maxDrift, Math.abs(unit.z - lanes[index]))
        paceError = Math.max(paceError, Math.abs(unit.x - solo.x))
        if (!unit.path.length && !arrivals.has(unit.id)) arrivals.set(unit.id, sim.time)
      })
    }
    assert.ok(maxLead < 1, 'peak lead was ' + maxLead.toFixed(2))
    assert.ok(maxDrift < 1, 'lateral drift was ' + maxDrift.toFixed(2))
    assert.ok(paceError < 2, 'difference from the solo pace was ' + paceError.toFixed(2))
    assert.equal(arrivals.size, units.length)
    assert.ok(spread([...arrivals.values()]) < .5)
    assert.ok(units.every(unit => Math.abs(unit.x - 180) < .5))
  })
}

test('default formation turns with the order and keeps support behind armor', () => {
  const sim = fresh()
  const group = seed(sim, [
    ['I5', 0, -4, -2], ['03', 0, -1, -5], ['01', 0, 1, 5], ['I1', 0, 4, 2], ['11', 0, 0, 0]
  ], true)
  const [engineer, artillery, tank] = group
  const along = unit => .6 * unit.x + .8 * unit.z
  assert.equal(sim.order(group, 108, 144), '')
  let maxDepth = 0
  for (let tick = 0; tick < 900; tick++) {
    sim.step(.05)
    maxDepth = Math.max(maxDepth, spread(group.map(along)))
    if (tick === 239 || tick === 899) {
      assert.ok(along(tank) > along(engineer) + 1)
      assert.ok(along(tank) > along(artillery) + 1)
    }
  }
  assert.ok(maxDepth < 14, 'formation stretched to ' + maxDepth.toFixed(2))
  assert.ok(group.every(unit => !unit.path.length && distance(unit, {x:108,z:144}) < 8))
})

test('the Delta starting army travels together around terrain and resumes from a save', () => {
  const atlas = Atlas.generate({layout:'delta', scale:4, seed:3050})
  const make = () => createMatch({atlas, obstacles:atlas.obstacles, relays:atlas.relays}, 'pvp')
  const sim = make()
  const group = sim.units.filter(unit => !unit.team && !unit.building)
  assert.ok(group.some(unit => unit.air && unit.alt > 2))
  const center = sim.relays[0]
  assert.equal(sim.order(group, center.x, center.z), '')
  let restored, maxLead = 0
  for (let tick = 0; tick < 1200; tick++) {
    sim.step(.05)
    restored?.step(.05)
    maxLead = Math.max(maxLead, spread(group.map(unit => distance(unit, center))))
    if (tick === 159) {
      restored = make()
      restored.restore(snapshot(sim))
    }
    if (tick === 399) assert.deepEqual(snapshot(restored), snapshot(sim))
  }
  assert.ok(maxLead < 45, 'terrain route stretched by ' + maxLead.toFixed(2))
  assert.ok(group.every(unit => distance(unit, center) < 12 && !unit.path.length))
  assert.deepEqual(snapshot(restored), snapshot(sim))
})

test('stopping one unit frees the remaining formation to accelerate', () => {
  const sim = fresh()
  const [slow, scout, fighter] = line(sim, ['I2', '05A', '09'])
  assert.equal(sim.order([slow, scout, fighter], 180, 0), '')
  sim.step(4)
  assert.equal(sim.stop([slow]), '')
  const start = slow.x
  sim.step(4)
  assert.equal(slow.x, start)
  assert.ok(scout.x > start + 48)
  assert.ok(Math.abs(scout.x - fighter.x) < 1)
  assert.equal(sim.order([fighter], fighter.x, 180), '')
  const turn = fighter.z
  sim.step(4)
  assert.ok(fighter.z > turn + 70)
  assert.ok(scout.x > start + 96)
})

for (const [code, enemyCode, decoyCode] of [['I1','01','I3'], ['01','02','01'], ['09','04','07']]) {
  for (const direction of [1, -1]) {
    test(code + ' returns fire while ' + (direction > 0 ? 'moving forward' : 'retreating'), () => {
      const sim = fresh()
      const [unit, shooter, decoy] = seed(sim, [
        [code, 0, 0, 0], [enemyCode, 1, 6, 0], [decoyCode, 1, 0, 4]
      ], true)
      sim.stop([shooter, decoy])
      assert.equal(sim.orders({action:'set', ids:[decoy.id], stance:'passive'}, 1), '')
      unit.cooldown = .1
      assert.equal(sim.order([unit], direction * 120, 0), '')
      sim.step(.05)
      assert.ok(unit.hp < unit.maxHp && shooter.hp === shooter.maxHp)
      const beforeShot = unit.x
      sim.step(.05)
      assert.ok(direction * (unit.x - beforeShot) > 0)
      assert.ok(unit.moving && unit.path.length && unit.goal.x === direction * 120)
      assert.equal(unit.lastVictim, shooter.id)
      assert.ok(shooter.hp < shooter.maxHp && decoy.hp === decoy.maxHp)
      if (unit.air) assert.equal('ammo' in unit, false)
      sim.step(.2)
      assert.ok(direction * unit.x > direction * beforeShot)
      assert.ok(unit.cooldown > 0)
    })
  }
}

test('passive, explicit focus and incompatible targets still constrain return fire', () => {
  const sim = fresh()
  const [unit, shooter, target] = seed(sim, [
    ['01', 0, 0, 0], ['02', 1, 4, 0], ['I1', 1, 8, 0]
  ], true)
  sim.stop([shooter, target])
  assert.equal(sim.orders({action:'set', ids:[unit.id], stance:'passive'}), '')
  sim.order([unit], -90, 0)
  sim.step(.25)
  assert.ok(unit.hp < unit.maxHp && !unit.cooldown && unit.x < 0)
  sim.order([unit], target.x, target.z, target)
  sim.step(.05)
  assert.equal(unit.lastVictim, target.id)
  assert.equal(shooter.hp, shooter.maxHp)
  const [tank, aircraft] = seed(sim, [['01', 0, 0, 0], ['09', 1, 4, 0]], true)
  sim.order([tank], -90, 0)
  sim.step(.3)
  assert.ok(tank.hp < tank.maxHp && !tank.cooldown && tank.x < 0)
  assert.equal(aircraft.hp, aircraft.maxHp)
})
