'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')
const save=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const open={relays:[],obstacles:[]}
const start=(faction='JP',enemy='US',allies)=>createMatch(open,allies?'normal':'pvp',null,{factions:[faction,enemy],allies})

test('only Japanese barracks can train Lunara, including mixed co-op and the opposing side',()=>{
  for(const faction of ['US','RU','CN','AX']){
    const sim=start(faction,'JP')
    const credits=sim.players[0].credits
    assert.match(sim.buy('I7'),/Japanese/)
    assert.equal(sim.players[0].credits,credits)
    assert.equal(sim.buy('I7',1),'')
    sim.step(sim.defs.I7.seconds+.1)
    assert.equal(sim.units.find(u=>u.code==='I7').team,1)
  }
  const coop=start('US','RU',['US','JP'])
  assert.match(coop.buy('I7',0,0),/Japanese/)
  assert.equal(coop.buy('I7',0,1),'')
  const barracks=coop.units.find(u=>u.code==='B9'&&u.faction==='JP')
  assert.equal(barracks.queue[0].code,'I7')
  barracks.hp=0
  assert.match(coop.buy('I7',0,1),/barracks/)
})

test('two slots per army count pending recruits across Japanese barracks and release on cancel or death',()=>{
  const sim=start('JP','US',['JP','JP'])
  sim.players[0].credits=10000
  assert.equal(sim.buy('I7',0,0),'')
  assert.equal(sim.buy('I7',0,1),'')
  assert.match(sim.buy('I7',0,1),/limit reached/)
  assert.equal(sim.cancel('I7',0,0),'')
  assert.equal(sim.buy('I7',0,0),'')
  sim.step(sim.defs.I7.seconds+.1)
  const casters=sim.units.filter(u=>u.code==='I7')
  assert.equal(casters.length,2)
  assert.deepEqual(casters.map(u=>u.commander).sort(),[0,1])
  Object.assign(casters[0],{originalTeam:0,team:1,ensnared:55})
  assert.match(sim.buy('I7'),/limit reached/)
  casters[0].hp=0
  assert.equal(sim.buy('I7'),'')
})

function roll(success,rows,prepare=()=>{}){
  for(let tick=1;tick<=40;tick++){
    const sim=fresh()
    const units=seed(sim,rows,true)
    prepare(sim,units)
    const peer=fresh()
    peer.restore(save(sim))
    sim.step(tick*.001)
    peer.step(tick*.001)
    assert.deepEqual(save(peer),save(sim))
    if(sim.events.some(event=>event.type===(success?'ensnare':'resist')))return {sim,units}
  }
  assert.fail('No matching roll')
}

test('one group roll turns three nearby opponents, clears stale orders and triggers fire at former allies',()=>{
  const rows=[['I7',0,0,0],['01',1,31,0],['I1',1,32,2],['07',1,34,0],['02',1,36,0],['01',1,30,15],['B3',1,32,-5],['I5',1,34,-2]]
  const {sim,units:[caster,tank,soldier,drone,other,distant,building,engineer]}=roll(true,rows,(sim,[caster,tank,soldier,drone])=>{
    sim.order([caster],tank.x,tank.z,tank)
    sim.order([soldier],caster.x,caster.z,caster)
    sim.direct(drone,{x:0,z:0,heading:0,pitch:0,fire:false},1)
    tank.stance='passive'
  })
  assert.equal(caster.ensnareCooldown,300)
  assert.equal(caster.target,null)
  assert.equal(sim.events.filter(event=>event.type==='ensnare').length,1)
  assert.equal(sim.events.filter(event=>event.type==='ensnared').length,3)
  for(const ally of [tank,soldier,drone]){
    assert.equal(ally.team,0)
    assert.equal(ally.originalTeam,1)
    assert.equal(ally.ensnared,60)
    assert.equal(ally.target,null)
    assert.ok(!ally.direct)
    assert.ok(sim.events.some(event=>event.type==='fire'&&event.from===ally&&event.to.team===1))
  }
  for(const enemy of [other,distant,building,engineer])assert.equal(enemy.team,1)
  assert.ok(sim.events.filter(event=>event.type==='fire').every(event=>event.from.team!==event.to.team))
  assert.equal(sim.players[0].airUsed,1)
  assert.equal(sim.players[1].airUsed,0)
})

test('a failed attempt retries after 30 seconds in continuous combat and never earlier',()=>{
  const {sim,units:[caster,enemy]}=roll(false,[['I7',0,0,0],['01',1,32,0]])
  assert.equal(caster.ensnareCooldown,30)
  assert.equal(enemy.team,1)
  sim.events.length=0
  sim.step(29.99)
  assert.ok(!sim.events.some(e=>e.type==='ensnare'||e.type==='resist'))
  sim.step(.01)
  assert.equal(sim.events.filter(e=>e.type==='ensnare'||e.type==='resist').length,1)
  assert.ok([300,30].includes(caster.ensnareCooldown))
})

test('a co-op recruit retains faction, returns to the right commander and drops hostile orders',()=>{
  const {sim,units:[caster,ally,foe]}=roll(true,[['I7',1,0,0],['01',0,33,0],['02',0,43,0]],(sim,[caster,ally])=>{
    Object.assign(ally,{commander:1,faction:'RU'})
  })
  assert.equal(ally.team,1)
  assert.equal(ally.commander,undefined)
  assert.equal(ally.originalCommander,1)
  assert.equal(ally.faction,'RU')
  sim.order([ally],foe.x,foe.z,foe)
  ally.ensnared=.05
  sim.events.length=0
  sim.step(.05)
  assert.equal(ally.team,0)
  assert.equal(ally.commander,1)
  assert.equal(ally.faction,'RU')
  assert.equal(ally.target,null)
  assert.ok(!sim.events.some(e=>e.type==='fire'&&e.from.team===e.to.team))
  assert.equal(caster.team,1)
})

test('the effect survives reload and expires at 60s independently of the caster cooldown',()=>{
  const {sim,units:[caster,enemy]}=roll(true,[['I7',0,0,0],['01',1,32,0]],(sim,[caster,enemy])=>{
    enemy.stance='hold'
    enemy.commander=1
    enemy.faction='RU'
  })
  sim.step(59.99)
  assert.equal(enemy.team,0)
  assert.ok(enemy.ensnared>0&&enemy.ensnared<.011)
  const peer=fresh()
  peer.restore(save(sim))
  for(const game of [sim,peer])game.step(.01)
  assert.deepEqual(save(sim),save(peer))
  assert.equal(enemy.team,1)
  assert.equal(enemy.ensnared,0)
  assert.equal(enemy.commander,1)
  assert.equal(enemy.faction,'RU')
  assert.equal(enemy.stance,'hold')
  assert.ok(Math.abs(caster.ensnareCooldown-240)<1e-6)
  assert.ok(enemy.hp<enemy.maxHp)
  enemy.hp=enemy.maxHp=50000
  sim.events.length=0
  sim.step(239.99)
  assert.ok(!sim.events.some(e=>e.type==='ensnare'||e.type==='resist'))
  sim.step(.01)
  assert.equal(sim.events.filter(e=>e.type==='ensnare'||e.type==='resist').length,1)
})

test('Lunara outranges all other mobile units, keeps a rear slot, and lets the frontline advance',()=>{
  const sim=fresh()
  const [caster,tank,foe]=seed(sim,[['I7',0,-12,0],['01',0,-5,0],['01',1,28,0]],true)
  const range=sim.defs.I7.range
  for(const d of Object.values(sim.defs))if(d.speed&&d.code!=='I7'){
    assert.ok(range>window.unitReach(d,{tech:{optics:true},radar:true}),d.code)
  }
  assert.ok(range<sim.defs.B4.range&&range<sim.defs.B5.range)
  caster.ensnareCooldown=200
  foe.stance='passive'
  sim.order([tank,caster],40,0,null,true)
  assert.ok(caster.goal.x<tank.goal.x)
  sim.step(5)
  assert.ok(caster.x<-8&&tank.x>6)
  assert.ok(sim.events.some(e=>e.type==='fire'&&e.from===caster))
})
