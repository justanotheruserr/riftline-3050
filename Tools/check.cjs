'use strict'
const {spawnSync} = require('node:child_process')
const path = require('node:path')
const scripts = ['counter-check','reach-check','ship-test','progression','unit-info','initiative','cover-check','targeting','support-check','escort-check','medic-check','durability','timing','citadel','ai-assets','bunkers','pilot-check','tie','features','intel-check','orders','campaign','review','history','formation-check','traction-check','ally-check']
for (const name of scripts) {
  console.log('\nChecking ' + name)
  const result = spawnSync(process.execPath,[path.join(__dirname, name + '.cjs')],{stdio:'inherit'})
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status || 1)
}
console.log('\nAll simulation checks passed.')
