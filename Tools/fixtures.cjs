'use strict'
require('./load.cjs')
global.FIELD = {halfX:320, halfZ:216, baseX:232, baseZ:84, scale:4, seed:3050, extraSites:true}
const fresh = () => createMatch({relays:[], obstacles:[]}, 'pvp')
const defs = fresh().defs

// Restore replaces references. Return only the new units, in fixture order.
function seed(match, rows, replace = false) {
  const state = match.snapshot()
  if (!state.rules.classic) throw Error('These unit templates require classic rules')
  if (replace) state.troops = []
  const first = state.troops.length
  for (const [code, team, x, z] of rows) {
    const def = match.defs[code]
    const building = code.startsWith('B')
    const unit = {
      id: ++state.timers[5], code, team, x, z, r:def.r, hp:def.hp, maxHp:def.hp,
      angle:team ? Math.PI : 0, building, air:def.air, progress:1,
      alt:def.air ? 5 : 0, queue:[], path:[], moving:false, goal:null, target:null,
      cooldown:0, ability:0, shield:0, barrier:0, jammed:0, revision:state.timers[6]
    }
    if (def.maxShield) Object.assign(unit, {shield:def.maxShield, maxShield:def.maxShield, recharge:0})
    if (building) state.timers[6]++
    state.troops.push(unit)
  }
  delete state.history
  match.restore(state)
  return match.units.slice(first)
}

const sum = (list, value) => list.reduce((total, item) => total + value(item), 0)
const round = value => +value.toFixed(2)
const alive = unit => unit.hp > 0
function score(group, stats) {
  const survivors = group.filter(alive)
  const cost = sum(group, unit => defs[unit.code].cost)
  const remaining = sum(survivors, unit => defs[unit.code].cost * unit.hp / unit.maxHp)
  const damage = sum(Object.values(stats.byCode), item => item.damage)
  return {
    cost, alive:survivors.length, count:group.length, hp:round(sum(survivors, unit => unit.hp)),
    shield:round(sum(survivors, unit => unit.shield)), valuePct:round(remaining * 100 / cost),
    damage:round(damage), damagePer100:round(damage * 100 / cost), byCode:stats.byCode
  }
}

function battle(left, right, gap = 22, first = 0, dt = .05, limit = 36) {
  const match = fresh()
  const rows = []
  for (const team of [first, 1 - first]) {
    const army = team ? right : left
    const sign = team ? -1 : 1
    const spacing = Math.max(...army.map(code => defs[code].span || defs[code].r * 2)) + .32
    const width = Math.ceil(Math.sqrt(army.length))
    army.forEach((code, index) => {
      const row = Math.floor(index / width)
      const slots = Math.min(width, army.length - row * width)
      const offset = index % width - (slots - 1) / 2
      rows.push([code, team, -sign * (gap / 2 + row * spacing), sign * offset * spacing])
    })
  }
  const units = seed(match, rows, true)
  const groups = [0, 1].map(team => units.filter(unit => unit.team === team))
  for (const unit of units) {
    const error = match.order([unit], unit.team ? -36 : 36, unit.z, null, true)
    if (error) throw Error(error)
  }
  while (match.time < limit - 1e-7 && groups.every(group => group.some(alive))) {
    match.step(Math.min(dt, limit - match.time))
    match.events.length = 0
  }
  const [west, east] = groups.map((group, team) => score(group, match.statsByTeam[team]))
  const result = west.alive ? (east.alive ? 'timeout' : 'win') : (east.alive ? 'loss' : 'draw')
  return {gap, first:first ? 'right' : 'left', dt, seconds:round(match.time), result, left:west, right:east}
}
module.exports = {fresh, defs, seed, battle}
