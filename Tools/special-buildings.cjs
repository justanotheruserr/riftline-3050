'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')

test('special buildings reserve their slot at placement, including in layouts and co-op',()=>{
 const sim=fresh()
 seed(sim,[['B1',0,-232,84],['B1',1,232,-84]],true)
 const player=sim.players[0]
 player.credits=6000
 sim.step(.05)
 for(const code of ['B14','B15']){
  const duplicate={action:'layout',x:-232,z:84,items:[{code,x:-14,z:0},{code,x:14,z:0}]}
  assert.match(sim.orders(duplicate),/one .* per team/)
  assert.ok(!sim.units.some(unit=>unit.code===code))
 }
 const layout={action:'layout',x:-232,z:84,items:[{code:'B14',x:-14,z:0},{code:'B15',x:14,z:0}]}
 assert.equal(sim.orders(layout),'')
 assert.equal(player.power,18)
 for(const code of ['B14','B15']){
  assert.match(sim.canBuy(code),/one .* per team/)
  assert.equal(sim.canBuy(code,1),'')
 }
 const coop=createMatch({relays:[],obstacles:[]},'normal',null,{factions:['US','AX'],allies:['US','JP']})
 coop.players[0].credits=5000
 assert.equal(coop.build('B14',-248,62,0,1),'')
 assert.equal(coop.units.find(unit=>unit.code==='B14').commander,1)
 assert.match(coop.canBuy('B14',0,0),/one .* per team/)
})

test('market pays only after construction and suspends during outages and jamming',()=>{
 const sim=fresh()
 const [reactor]=seed(sim,[['B12',0,-232,84],['B1',1,232,-84]],true)
 sim.step(.05)
 const player=sim.players[0],income=player.income
 assert.equal(sim.build('B15',-246,84),'')
 sim.step(19)
 assert.equal(player.income,income)
 sim.step(1.1)
 assert.equal(player.income,income+15)
 const market=sim.units.find(unit=>unit.code==='B15')
 market.jammed=.2
 sim.step(.1)
 assert.equal(player.income,income)
 sim.step(.1)
 assert.equal(player.income,income+15)
 reactor.progress=.5
 sim.step(.05)
 assert.equal(player.power<0,true)
 assert.equal(player.income,0)
 reactor.progress=1
 market.hp=0
 sim.step(.1)
 assert.equal(sim.canBuy('B15'),'')
})

test('Spy Agency alternates sectors, records confirmed contacts and preserves its schedule across saves',()=>{
 const sim=fresh()
 const [,agency,,depot,scout]=seed(sim,[['B1',0,-232,84],['B14',0,-247,84],
  ['B1',1,232,-84],['B3',1,244,-84],['07',1,0,0]],true)
 assert.equal(sim.visible(depot),false)
 sim.step(.05)
 assert.equal(sim.visible(depot),true)
 assert.equal(sim.visible(scout),false)
 const restored=fresh()
 restored.restore(sim.snapshot())
 assert.equal(restored.visible(restored.units.find(unit=>unit.code==='B3')),true)
 for(const game of [sim,restored]){
  game.step(8)
  assert.equal(game.visible(game.units.find(unit=>unit.code==='B3')),false)
  assert.ok(game.contacts().some(contact=>contact.id===depot.id))
  game.step(32)
  assert.equal(game.visible(game.units.find(unit=>unit.code==='07')),true)
 }
 assert.deepEqual(restored.players[0].sweep,sim.players[0].sweep)
 agency.jammed=2
 sim.step(1)
 assert.equal(sim.visible(scout),false)
 assert.equal(agency.scanIn,40)
})
