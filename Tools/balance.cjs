'use strict'
const {parseArgs} = require('node:util')
const {battle, defs} = require('./fixtures.cjs')
require('../roster.js')
require('../RTS/catalog.js')
const roster = Object.values(defs).filter(def => def.speed > 0)
const samples = [
  ['I4', 'I3'], ['I1*3', 'I4'], ['I2*3', '01'], ['01', 'I1*6'],
  ['06', 'I1*4'], ['04', '09'], ['09', '08'], ['03', 'I1*7'],
  ['11', '01*3'], ['11', '09'], ['11', '09*2'], ['11', '09*3'], ['11', '04*3'],
  ['01,I5', '02*2'], ['I1*2,I2*2', '05A,02']
]
const help = [
  'node Tools/balance.cjs [left right] [--gap 10,22,40] [--seconds 36] [--json]',
  'node Tools/balance.cjs --list',
  'Example: node Tools/balance.cjs "I2*3,I5" "01,05A" --gap 22',
  'No groups runs the examples. Use mobile unit codes, up to 64 units per side.',
  'Every distance runs twice, changing which group is inserted first.',
  'Results are from the left side. A timeout means both sides survived.'
].join('\n')

function group(input) {
  const units = []
  for (const token of input.toUpperCase().split(',')) {
    const [, code, count = '1'] = /^([A-Z0-9]+)(?:\*([1-9]\d*))?$/.exec(token.trim()) || []
    if (!roster.some(def => def.code === code)) throw Error('Invalid group entry ' + token + '. See --list.')
    if (units.length + Number(count) > 64) throw Error('Maximum group size is 64 units.')
    units.push(...Array(Number(count)).fill(code))
  }
  return units
}

function main() {
  const {values, positionals} = parseArgs({allowPositionals:true, options:{
    list:{type:'boolean'}, help:{type:'boolean',short:'h'}, json:{type:'boolean'},
    gap:{type:'string',default:'10,22,40'}, seconds:{type:'string',default:'36'}
  }})
  if (values.help) return console.log(help)
  if (values.list) {
    const rows = roster.map(({code,cost,hp,maxShield,desc}) => {
      const model = ROSTER.find(unit => unit.id === (defs[code].faction || 'US') + '-' + code)
      return {code, role:code.startsWith('I') ? model.name : model.role, cost, hp, shield:maxShield || 0, desc}
    })
    return values.json ? console.log(JSON.stringify(rows,null,2)) : console.table(rows)
  }
  if (![0,2].includes(positionals.length)) throw Error('Supply two groups or neither. See --help.')
  const gaps = values.gap.split(',').map(Number)
  const limit = Number(values.seconds)
  if (gaps.length > 20 || !gaps.every(gap => gap >= 10 && gap <= 200)) throw Error('Use up to 20 gaps from 10 to 200.')
  if (!(limit >= 1 && limit <= 300)) throw Error('Duration must be 1 to 300 seconds.')
  const trials = []
  for (const [left,right] of positionals.length ? [positionals] : samples) {
    const west = group(left), east = group(right)
    for (const gap of gaps) for (const first of [0,1]) {
      trials.push({west:left, east:right, ...battle(west,east,gap,first,.05,limit)})
    }
  }
  if (values.json) return console.log(JSON.stringify({limit,trials},null,2))
  const paired = (trial,key) => [trial.left[key],trial.right[key]].join(' / ')
  console.log('Pairs show left / right. Damage includes shields. Value weights remaining hull HP by cost.')
  console.table(trials.map(trial => ({
    left:trial.west, right:trial.east, gap:trial.gap, first:trial.first, result:trial.result,
    sec:trial.seconds, cost:paired(trial,'cost'), alive:paired(trial,'alive'), 'value %':paired(trial,'valuePct'),
    damage:paired(trial,'damage'), 'per 100 cr':paired(trial,'damagePer100')
  })))
}
try { main() } catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
