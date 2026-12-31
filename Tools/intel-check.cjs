'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {fresh, seed} = require('./fixtures.cjs')
const save = sim => JSON.parse(JSON.stringify(sim.snapshot()))

for (const team of [0, 1]) {
  test('team ' + team + ' keeps scouted sites and forgets moving contacts independently', () => {
    const sim = fresh()
    const [scout, site, soldier, hq] = seed(sim, [
      ['07', team, -100, 0], ['B10', 1-team, 0, 0], ['I1', 1-team, 0, 8], ['B1', 1-team, 12, 0]
    ], true)
    scout.stance = soldier.stance = 'passive'
    sim.step(.05)
    assert.equal(sim.visible(hq, team), true)
    assert.equal(sim.visible(hq, team, false), false)
    assert.equal(sim.visible(site, team), false)
    assert.deepEqual(sim.contacts(team), [])
    scout.x = -8
    sim.step(.5)
    assert.equal(sim.visible(site, team), true)
    assert.equal(sim.visible(hq, team, false), true)
    assert.deepEqual(sim.contacts(team), [])
    scout.x = -100
    soldier.x = 60
    sim.step(.5)
    const seen = sim.contacts(team)
    assert.equal(seen.find(item => item.id === soldier.id).x, 0)
    const last = seen.find(item => item.id === site.id)
    assert.equal(last.building, true)
    assert.equal(last.code, 'B10')
    assert.ok(!('hp' in last) && !('queue' in last))
    site.hp = 1
    sim.step(13)
    assert.deepEqual(sim.contacts(team), [last])
    assert.equal(sim.visible(site, team), false)
    assert.deepEqual(sim.contacts(1-team), [])
    const saved = save(sim)
    const restored = fresh()
    restored.restore(saved)
    assert.deepEqual(restored.contacts(team), [last])
    delete saved.memories[team][0].building
    delete saved.memories[team][0].progress
    restored.restore(saved)
    assert.deepEqual(restored.contacts(team), [last])
  })
}

test('only re-scouting reveals construction, replacement and an empty site', () => {
  const sim = fresh()
  const [scout, site] = seed(sim, [['07', 0, -10, 0], ['B3', 1, 0, 0]], true)
  scout.stance = 'passive'
  site.progress = .25
  sim.step(.05)
  const progress = site.progress
  scout.x = -100
  sim.step(20)
  assert.equal(site.progress, 1)
  assert.equal(sim.contacts()[0].progress, progress)
  scout.x = -10
  sim.step(.05)
  assert.deepEqual(sim.contacts(), [])
  scout.x = -100
  sim.step(.05)
  const [complete] = sim.contacts()
  assert.equal(complete.progress, 1)
  site.hp = 0
  sim.step(.05)
  const [replacement] = seed(sim, [['B12', 1, 0, 0]])
  const observer = sim.units.find(unit => unit.id === scout.id)
  sim.step(15)
  assert.deepEqual(sim.contacts(), [complete])
  observer.x = -10
  sim.step(.05)
  assert.deepEqual(sim.contacts(), [])
  observer.x = -100
  sim.step(.05)
  assert.deepEqual(sim.contacts().map(item => item.code), ['B12'])
  replacement.hp = 0
  sim.step(.05)
  assert.equal(sim.contacts().length, 1)
  observer.x = -10
  sim.step(.05)
  observer.x = -100
  sim.step(.05)
  assert.deepEqual(sim.contacts(), [])
})

test('a co-op partner can discover a building for the shared team in one tick', () => {
  const sim = createMatch({relays:[], obstacles:[]}, 'normal', null, {allies:['US','JP'], factions:['US','AX']})
  const partner = sim.units.find(unit => unit.commander === 1 && unit.air)
  const site = sim.units.find(unit => unit.team && unit.code === 'B8')
  const origin = {x:partner.x, z:partner.z}
  sim.step(.05)
  assert.equal(sim.visible(site), false)
  Object.assign(partner, {x:site.x, z:site.z, stance:'passive'})
  sim.step(.05)
  assert.equal(sim.visible(site), true)
  Object.assign(partner, origin)
  sim.step(.05)
  assert.equal(sim.visible(site), false)
  assert.ok(sim.contacts().some(item => item.id === site.id))
  assert.ok(!sim.contacts(1).some(item => item.id === site.id))
})
