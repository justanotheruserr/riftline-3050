'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {seed} = require('./fixtures.cjs')
require('../RTS/atlas.js')
require('../RTS/world-sim.js')

const rock = {x:0, z:0, r:4}
const match = (obstacles=[rock], relays=[]) => createMatch({obstacles, relays}, 'pvp')
const snapshot = sim => JSON.parse(JSON.stringify(sim.snapshot()))
function encounter(sim, code='I1') {
  const [unit, enemy] = seed(sim, [[code,0,9,0],['I1',1,9,6]], true)
  enemy.stance = 'hold'
  return {unit, enemy}
}

test('Both teams can use rocky edges, keep firing and resume from a mid-move save', () => {
  for (const [code, team, bonus] of [['I1',0,.16],['02',1,.1]]) {
    const sim = match()
    const [unit, enemy] = seed(sim, [[code,team,9,0],['I1',1-team,9,6]], true)
    enemy.stance = 'hold'
    sim.step(.08)
    assert.equal(unit.response?.label,'Taking cover')
    assert.equal(unit.lastVictim,enemy.id)
    const copy = match()
    copy.restore(snapshot(sim))
    sim.step(1.8)
    copy.step(1.8)
    assert.deepEqual(snapshot(copy),snapshot(sim))
    assert.equal(unit.response,null)
    assert.equal(unit.moving,false)
    assert.equal(sim.cover(unit),bonus)
    assert(unit.lastShot > 1)
  }
})

test('Damage reduction depends on the present terrain and applies during hold', () => {
  function taken(obstacles) {
    const sim = match(obstacles)
    const [unit, enemy] = seed(sim, [['I1',0,5,0],['I1',1,5,6]], true)
    unit.stance = enemy.stance = 'hold'
    sim.step(.08)
    return unit.maxHp - unit.hp
  }
  const baseline = taken([])
  assert(baseline > 0)
  assert(Math.abs(taken([rock])-.84*baseline)<1e-8)
  for (const kind of ['oasis','tree']) assert.equal(taken([{...rock,kind}]),baseline)
  const sim = match()
  const units = seed(sim,[['07',0,6,0],['B3',0,8,0]],true)
  for (const unit of units) assert.equal(sim.cover(unit),0)
})

test('Atlas units seek passable forest and rubble, then stay put', () => {
  for (const [kind, bonus] of [['forest',.17],['ruins',.12]]) {
    const atlas = Atlas.generate({layout:'delta',seed:3050,scale:4,edits:[
      {kind:'plain',x:50,z:36,r:20},{kind,x:42,z:34,r:5}
    ]})
    const sim = createMatch({atlas,obstacles:atlas.obstacles,relays:atlas.relays},'pvp')
    const [unit, enemy] = seed(sim,[['I1',0,49,34],['I1',1,49,40]],true)
    enemy.stance = 'hold'
    assert.equal(sim.cover(unit),0)
    sim.step(.05)
    assert.equal(unit.response?.label,'Taking cover')
    sim.step(1)
    assert(atlas.passable(unit.x,unit.z,unit.r))
    assert.equal(sim.cover(unit),bonus)
    const settled = [unit.x,unit.z]
    sim.step(2.5)
    assert.deepEqual([unit.x,unit.z],settled)
  }
})

test('Direct orders, stop, hold and passive take precedence over cover', () => {
  for (const action of ['stop','move','focus','hold','passive']) {
    const sim = match()
    const {unit, enemy} = encounter(sim)
    sim.step(.05)
    assert(unit.response)
    if (action==='stop') sim.stop([unit])
    else if (action==='move') sim.order([unit],30,0)
    else if (action==='focus') sim.order([unit],enemy.x,enemy.z,enemy)
    else assert.equal(sim.orders({action:'set',ids:[unit.id],stance:action}),'')
    const start = unit.x
    sim.step(1)
    assert(!unit.response)
    if (action==='move') assert(unit.x>start+4)
    else assert.equal(unit.x,start)
    if (action==='focus') assert.equal(unit.target,enemy)
  }
})

test('Units retain a relay when the only cover would take them out of it', () => {
  const sim = match([rock],[{x:14,z:0}])
  const {unit, enemy} = encounter(sim)
  enemy.stance = 'passive'
  sim.step(6.2)
  assert.equal(unit.x,9)
  assert.equal(sim.relays[0].owner,0)
})

test('Cover does not override active repair, assassin pursuit or a moving formation', () => {
  const sim = match()
  const [engineer, tank, enemy] = seed(sim,[['I5',0,9,0],['02',0,9,-4],['I1',1,9,6]],true)
  tank.hp -= 50
  enemy.stance = tank.stance = 'hold'
  sim.step(.1)
  assert(tank.hp>tank.maxHp-50)
  assert(!engineer.response)
  const [assassin, sniper] = seed(sim,[['I4',0,9,0],['I3',1,9,8]],true)
  sniper.stance = 'hold'
  sim.step(.2)
  assert.equal(assassin.hunt?.id,sniper.id)
  const [one, two, foe] = seed(sim,[['I1',0,9,0],['I1',0,9,-2],['I1',1,9,6]],true)
  foe.stance = 'hold'
  sim.order([one,two],24,0)
  sim.step(.8)
  for (const unit of [one,two]) {
    assert(unit.march)
    assert(!unit.response)
    assert(unit.x>9)
  }
})
