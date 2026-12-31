'use strict'
const assert=require('node:assert/strict')
require('./load.cjs')
const make=()=>createMatch({obstacles:[],relays:[{x:0,z:0}]},'pvp',null,{factions:['RU','AX']})

const original=make()
original.step(1)
assert.equal(original.buy('I1'),'')
original.step(6)
const own=original.history.totals[0]
assert.ok(Math.abs(own.busy+own.idle-21)<1e-6)
assert.ok(Math.abs(own.busy-3.04)<.001)
assert.equal(original.players[0].spent,95)
assert.ok(original.events.length)
assert.equal(original.history.frames.length,3)
assert.equal(original.history.frames.at(-1).sides[0].trained,1)

const data=JSON.parse(JSON.stringify(original.snapshot()))
const loaded=make()
loaded.restore(data)
const legacy=make()
delete data.history
legacy.restore(data)
assert.ok(Math.abs(legacy.history.start-7)<.001)
assert.ok(legacy.history.frames.length===1)
for(const sim of [original,loaded]){
  sim.players[0].tech.heavy=true
  sim.units.find(u=>u.team===0&&u.code==='I1').x=0
  sim.units.find(u=>u.team===0&&u.code==='I1').z=0
  sim.step(12)
}
assert.deepEqual(loaded.history,original.history)
assert.equal(loaded.history.tech[0].code,'heavy')
assert.equal(loaded.history.captures.length,1)

const outcome=make()
const hq=outcome.units.find(u=>u.team===1&&u.code==='B1')
const vehicle=outcome.units.find(u=>u.team===0&&u.code==='02')
hq.hp=1
Object.assign(vehicle,{x:hq.x-8,z:hq.z})
outcome.order([vehicle],hq.x,hq.z,hq)
outcome.step(4)
assert.equal(outcome.winner,0)
assert.ok(outcome.history.fights[0].hq&2)
assert.ok(outcome.events.some(event=>event.type==='explode'))
assert.ok(outcome.history.frames.at(-1).sides[1].lost>=1)

const extended=make(),clock=createHistory(extended)
for(let i=0;i<350;i++)extended.units.push({...extended.units[0],id:i+100})
for(let i=1;i<=4900;i++){
 extended.time=i
 clock.tick(1)
}
assert.ok(extended.history.frames.at(-1).omitted>0)
assert.ok(extended.history.stride>3)
assert.ok(extended.history.frames.length<=241)
assert.equal(extended.history.frames[0].t,0)
assert.ok(JSON.stringify(extended.history).length<430000)
console.log('Save/restore, legacy save, training, relay capture, tech, combat and long match passed.',
  extended.history.frames.length,'frames,',JSON.stringify(extended.history).length,'bytes')
