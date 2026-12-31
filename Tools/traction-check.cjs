'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {fresh, seed} = require('./fixtures.cjs')

function sample(sim, unit, dt) {
  const {x, z, angle} = unit
  sim.step(dt)
  const dx = unit.x - x, dz = unit.z - z
  const spin = unit.angle - angle
  const turn = Math.abs(Math.atan2(Math.sin(spin), Math.cos(spin)))
  assert.ok(turn <= 3.5 * dt + 1e-9, 'instant change of heading')
  const slip = Math.sin(unit.angle) * dx - Math.cos(unit.angle) * dz
  assert.ok(Math.abs(slip) < 1e-7, 'sideways displacement of ' + slip)
  return (Math.cos(unit.angle) * dx + Math.sin(unit.angle) * dz) / dt
}

for (const code of ['01','02','03','04','06']) {
  test(code + ' pivots before moving, accelerates, turns on a new order and brakes', () => {
    const sim = fresh()
    const [vehicle] = seed(sim, [[code,0,0,0]], true)
    sim.order([vehicle],0,40)
    for(let tick = 0; tick < 6; tick++) assert.equal(sample(sim, vehicle, .05),0)
    assert.ok(vehicle.angle > .6 && vehicle.angle < Math.PI / 2)
    const speeds = []
    while(vehicle.z < 4 && sim.time < 4) speeds.push(sample(sim, vehicle, .025))
    const motion = speeds.filter(speed => speed > .0001)
    assert.ok(motion[0] < motion.at(-1) / 3 && vehicle.z >= 4)
    const start = vehicle.z
    sim.order([vehicle],12,start)
    for(let tick = 0; tick < 5; tick++) assert.equal(sample(sim, vehicle, .05),0)
    let last = 0
    while(vehicle.path.length && sim.time < 12) last = sample(sim, vehicle, .025)
    assert.ok(last > 0 && last < sim.defs[code].speed * .45)
    assert.equal(vehicle.x,12)
    assert.equal(vehicle.z,start)
    assert.equal(vehicle.moving,false)
    assert.equal(sample(sim, vehicle, .08),0)
  })
}

test('short reverse keeps its bearing while a long unobstructed transfer turns the hull', () => {
  const sim = fresh()
  const [unit] = seed(sim,[['01',0,0,0]],true)
  sim.order([unit],-8,0)
  for(let tick = 0; tick < 20; tick++) assert.ok(sample(sim,unit,.05) < 0)
  assert.ok(Math.abs(unit.angle) < 1e-8)
  sim.stop([unit])
  assert.equal(sample(sim,unit,.05),0)
  sim.order([unit],-80,0)
  for(let tick = 0; tick < 15; tick++) assert.equal(sample(sim,unit,.05),0)
  sim.step(.7)
  assert.ok(Math.cos(unit.angle) < -.99 && unit.x < -3)
})

test('idle hull stays planted when firing off-axis or an infantry unit enters its footprint', () => {
  const sim = fresh()
  const [unit, enemy, ally] = seed(sim,[['01',0,0,0],['02',1,0,10],['I1',0,0,-.8]],true)
  sim.stop([unit,enemy,ally])
  sim.step(.3)
  assert.ok(enemy.hp < enemy.maxHp)
  assert.equal(unit.angle,0)
  assert.equal(unit.x,0)
  assert.equal(unit.z,0)
  assert.ok(Math.abs(ally.z) >= unit.r + ally.r - 1e-8)
})

test('a save during a pivot or reverse reproduces the same next position and heading', () => {
  const sim = fresh()
  const [unit] = seed(sim,[['02',0,0,0]],true)
  const snapshot = match => JSON.parse(JSON.stringify(match.snapshot()))
  for(const [x,z] of [[0,20],[0,0]]){
    sim.order([unit],x,z)
    sim.step(.19)
    assert.ok(z ? unit.pivoting : unit.reversing)
    const clone = fresh()
    clone.restore(snapshot(sim))
    sim.step(1.6)
    clone.step(1.6)
    assert.deepEqual(snapshot(clone),snapshot(sim))
  }
})

