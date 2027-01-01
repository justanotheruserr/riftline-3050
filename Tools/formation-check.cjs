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
  const units = seed(sim, codes.map((code, index) => [code, 0, 0, index]), true)
  assert.equal(sim.orders({action:'set', ids:ids(units), formation:'line'}), '')
  const center = (units.length - 1) / 2
  const slots = formationSlots(units, 100, center, sim.defs)
  if (slots) units.forEach((unit,index) => { unit.z = slots[index].z - center })
  return units
}

function useScale(context, scale) {
  const previous = global.FIELD
  context.after(() => { global.FIELD = previous })
  global.FIELD = {...previous, scale, halfX:80*scale, halfZ:54*scale, baseX:58*scale, baseZ:21*scale}
}

for (const formation of ['grid','line','column','wedge','screen']) {
  test(formation+' packs mixed footprints without clipping or pushing support ahead', () => {
    const sim = fresh()
    const codes = ['01','02','03','04','01','06','05A','05D','I1','I2','I3','I5','I6','I2','I1','11','08','07','09','05F']
    const units = seed(sim,codes.map(code => [code,0,0,0]),true)
    const radius = unit => Math.max(unit.r,(sim.defs[unit.code].span||0)/2)
    assert.equal(sim.orders({action:'set',ids:ids(units),formation}),'')
    const slots = formationSlots(units,100,0,sim.defs)
    assert.ok(spread(slots.map(slot=>slot.z))<36)
    assert.ok(spread(slots.map(slot=>slot.x))<48)
    for (const index of [11,12]) assert.ok(slots[index].x<slots[0].x-2)
    for (const positions of [slots,formationSlots(units,-320,216,sim.defs)]) {
      units.forEach((unit,index)=>{
        const point=positions[index]
        assert.ok(Math.abs(point.x)+radius(unit)<=320.001&&Math.abs(point.z)+radius(unit)<=216.001)
        for(let prior=0;prior<index;prior++){
          if(unit.air!==units[prior].air)continue
          assert.ok(distance(point,positions[prior])>=radius(unit)+radius(units[prior]))
        }
      })
    }
  })
}

test('a large wedge has one point and fills its center as it fans out',()=>{
  const sim=fresh()
  const units=seed(sim,Array.from({length:21},()=>['01',0,0,0]),true)
  assert.equal(sim.orders({action:'set',ids:ids(units),formation:'wedge'}),'')
  const slots=formationSlots(units,100,0,sim.defs)
  const rows=[...new Set(slots.map(slot=>slot.x))].sort((a,b)=>b-a)
  assert.deepEqual(rows.map(x=>slots.filter(slot=>slot.x===x).length),[1,2,3,4,5,6])
  assert.ok(spread(slots.map(slot=>slot.z))<26)
})

for (const scale of [2, 4, 7, 10]) {
  test('short and long orders use the same natural pace on scale ' + scale, context => {
    useScale(context, scale)
    for (const codes of [['09'], ['07', '09'], ['01'], ['05A'], ['01', '02'], ['I1'], ['I2', '01', '09']]) {
      const sim = fresh()
      const pace = Math.min(...codes.map(code => sim.defs[code].speed))
      for (const goal of [pace * 3, scale * 70]) {
        const units = line(sim, codes)
        assert.equal(sim.order(units, goal, 0), '')
        sim.step(1.5)
        const start = units.map(unit => unit.x)
        sim.step(1)
        units.forEach((unit, index) => {
          const speed = unit.x - start[index]
          assert.ok(Math.abs(speed - pace) < .01,
            codes.join(' + ') + ' moved at ' + speed.toFixed(2) + ' instead of ' + pace + ' toward ' + goal)
        })
      }
    }
  })
}

test('widely spaced aircraft regroup without exceeding their flight speed', context => {
  useScale(context, 10)
  const sim = fresh()
  const aircraft = seed(sim, [['09', 0, 0, -40], ['09', 0, 0, 40]], true)
  assert.equal(sim.order(aircraft, 700, 0), '')
  const speed = sim.defs['09'].speed
  for (let tick = 0; tick < 200; tick++) {
    const before = aircraft.map(({x,z}) => ({x,z}))
    sim.step(.05)
    aircraft.forEach((unit, index) => assert.ok(distance(unit, before[index]) <= speed * .05 + 1e-6))
  }
  assert.ok(aircraft.every(unit => unit.x > speed * 7))
  assert.ok(distance(...aircraft) < 12)
})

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
    const deadline = slowest.startsWith('I') ? 50 : 45
    while (sim.time < deadline && arrivals.size < units.length) {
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

for (const [scale, infantry, vehicle, storm] of [
  [7, 'I2', '01', false],
  [10, 'I1', '01', true],
  [10, 'I1', '03', true]
]) {
  test(infantry + ' + ' + vehicle + ' + aircraft march together through a turn on scale ' + scale, context => {
    useScale(context, scale)
    const sim = createMatch({relays:[], obstacles:[]}, 'pvp', null, {theme:'snow', weather:storm})
    const group = line(sim, [infantry, vehicle, '09'])
    const [foot, armor, aircraft] = group
    if (storm) sim.time = 90
    const pace = Math.min(sim.defs[infantry].speed, sim.defs[vehicle].speed) * (storm ? .8 : 1)
    function march(seconds) {
      for (let tick = 0; tick < 20 * seconds; tick++) {
        const before = group.map(({x,z}) => ({x,z}))
        sim.step(.05)
        group.forEach((unit, index) => {
          const speed = distance(unit, before[index]) / .05
          assert.ok(speed <= pace + .01, unit.code + ' exceeded marching pace at ' + speed.toFixed(2))
        })
      }
    }
    assert.equal(sim.order(group, 380, 0), '')
    march(8)
    assert.ok(group.every(unit => unit.x > 8 * pace * .9))
    assert.equal(sim.order(group, foot.x, 340), '')
    march(10)
    const start = group.map(unit => unit.z)
    march(3)
    assert.ok(group.every((unit, index) => unit.z - start[index] > 3 * pace * .9))
    assert.ok(spread(group.map(unit => unit.z)) < 1)
    assert.equal(sim.stop([foot]), '')
    const halt = foot.z, departure = armor.z
    sim.step(6)
    assert.equal(foot.z, halt)
    const vehiclePace = sim.defs[vehicle].speed * (storm ? .8 : 1)
    assert.ok(Math.abs((armor.z - departure) / 6 - vehiclePace) < .05)
    assert.ok(Math.abs(armor.z - aircraft.z) < 1)
  })
}

for (const hz of [20, 60]) {
  for (const codes of [['01'], ['01', '01', '01'], ['01', '02', '03']]) {
    test(codes.join(' + ') + ' regains cruising speed after a right-angle turn at ' + hz + ' Hz', () => {
      const sim = fresh(), units = line(sim, codes)
      function advance(seconds) {
        for (let tick = 0; tick < seconds * hz; tick++) sim.step(1 / hz)
      }
      assert.equal(sim.order(units, 180, 0), '')
      advance(4)
      const before = units[0].x
      advance(1)
      const cruise = units[0].x - before
      const expected = Math.min(...codes.map(code => sim.defs[code].speed))
      assert.ok(Math.abs(cruise - expected) < .01)
      const center = units.reduce((sum, unit) => sum + unit.x, 0) / units.length
      assert.equal(sim.order(units, center, 170), '')
      advance(7)
      const start = units.map(unit => unit.z)
      advance(3)
      units.forEach((unit, index) => {
        const pace = (unit.z - start[index]) / 3
        assert.ok(pace > .9 * cruise && pace <= expected + .01,
          unit.code + ' moved at ' + pace.toFixed(2) + ' after cruising at ' + cruise.toFixed(2))
      })
      assert.ok(spread(units.map(unit => unit.z)) < 1, 'line did not regroup after turning')
    })
  }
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
  for (let tick = 0; tick < 1000; tick++) {
    sim.step(.05)
    maxDepth = Math.max(maxDepth, spread(group.map(along)))
    if (tick === 239 || tick === 999) {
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
  for (let tick = 0; tick < 1300; tick++) {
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
  const scoutSpeed = sim.defs[scout.code].speed
  assert.ok(Math.abs(scout.x - start - 4 * scoutSpeed) < .1)
  assert.ok(Math.abs(scout.x - fighter.x) < 1)
  assert.equal(sim.order([fighter], fighter.x, 180), '')
  const turn = fighter.z
  sim.step(4)
  assert.ok(Math.abs(fighter.z - turn - 4 * sim.defs[fighter.code].speed) < .1)
  assert.ok(Math.abs(scout.x - start - 8 * scoutSpeed) < .1)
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
