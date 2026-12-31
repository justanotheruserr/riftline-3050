'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const save=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const heals=sim=>sim.events.filter(event=>event.type==='heal')

test('each faction trains medics from its barracks without research',()=>{
  for(const faction of ['US','RU','CN','JP','AX']){
    const sim=createMatch({relays:[],obstacles:[]},'pvp',null,{factions:[faction,'US']})
    const info=sim.unitInfo('I6',faction)
    const credits=sim.players[0].credits
    assert.equal(sim.buy('I6'),'')
    assert.equal(sim.players[0].credits,credits-info.cost)
    assert.equal(sim.units.find(unit=>!unit.team&&unit.code==='B9').queue[0].code,'I6')
    sim.step(info.seconds+.2)
    const medic=sim.units.find(unit=>!unit.team&&unit.code==='I6')
    assert.equal(medic.hp,info.maxHp,faction)
    assert.equal(info.damage,0)
  }
})

test('a medic triages the more seriously wounded soldier first and stops at full health',()=>{
  const sim=fresh()
  const [medic,nearby,critical]=seed(sim,[['I6',0,0,0],['I1',0,2,0],['I3',0,7,0]],true)
  nearby.hp-=3
  critical.hp=6
  sim.step(.05)
  assert.equal(heals(sim).length,1)
  assert.equal(heals(sim)[0].from,medic)
  assert.equal(heals(sim)[0].to,critical)
  assert.ok(critical.hp>6)
  assert.equal(nearby.hp,nearby.maxHp-3)
  sim.step(10)
  assert.equal(critical.hp,critical.maxHp)
  assert.equal(nearby.hp,nearby.maxHp)
  const xp=medic.xp
  const count=heals(sim).length
  assert.ok(xp>0)
  sim.step(2)
  assert.equal(heals(sim).length,count)
  assert.equal(medic.xp,xp)
})

test('medics cannot treat themselves, casualties, enemies, vehicles, aircraft or buildings',()=>{
  const sim=fresh()
  const squad=seed(sim,[
    ['I6',0,0,0],['I2',0,2,0],['I1',1,-3,0],['01',0,5,0],
    ['05A',0,3,3],['08',0,0,5],['B9',0,0,-6]
  ],true)
  const [medic,dead]=squad
  for(const unit of squad){
    unit.hp-=30
    unit.stance='passive'
  }
  dead.hp=0
  medic.stance='aggressive'
  const hp=squad.map(unit=>unit.hp)
  for(const unit of squad){
    assert.ok(sim.directTarget(medic,unit),unit.code)
    if(unit!==dead)assert.ok(sim.order([medic],unit.x,unit.z,unit),unit.code)
  }
  sim.step(3)
  assert.deepEqual(squad.map(unit=>unit.hp),hp)
  assert.equal(heals(sim).length,0)
  assert.ok(!sim.events.some(event=>event.from===medic&&['repair','fire'].includes(event.type)))
  assert.equal(medic.xp,0)
})

test('a specific healing order takes priority, then automatic care resumes for other infantry',()=>{
  const sim=fresh()
  const [medic,engineer,second]=seed(sim,[['I6',0,0,0],['I5',0,5,0],['I6',0,-4,0]],true)
  engineer.hp-=5
  second.hp=10
  second.jammed=10
  assert.equal(sim.order([medic],engineer.x,engineer.z,engineer),'')
  sim.step(.05)
  assert.equal(engineer.hp,engineer.maxHp)
  assert.equal(second.hp,10)
  sim.step(8)
  assert.equal(second.hp,second.maxHp)
})

test('Field care increases actual healing and a jammed medic cannot treat anyone',()=>{
  function amount(upgrade){
    const sim=fresh()
    const [medic,patient]=seed(sim,[['I6',0,0,0],['I2',0,3,0]],true)
    sim.players[0].tech.fieldcare=upgrade
    patient.hp=10
    medic.jammed=.4
    sim.step(.2)
    assert.equal(patient.hp,10)
    sim.step(.35)
    assert.equal(heals(sim).length,1)
    const card=sim.unitInfo('I6',null,medic)
    assert.ok(Math.abs(patient.hp-10-card.healing)<1e-6)
    assert.ok(card.healInterval>0)
    return patient.hp-10
  }
  assert.ok(Math.abs(amount(false)*1.3-amount(true))<1e-6)
})

test('hold allows nearby healing but only a free medic closes a safe gap',()=>{
  for(const held of [true,false]){
    const sim=fresh()
    const [medic,near,far]=seed(sim,[['I6',0,0,0],['I3',0,1,2],['I1',0,14,0]],true)
    if(held)sim.stop([medic])
    near.hp-=10
    far.hp-=26
    sim.step(7)
    assert.equal(near.hp,near.maxHp)
    if(held){
      assert.equal(far.hp,far.maxHp-26)
      assert.equal(medic.x,0)
    }else{
      assert.equal(far.hp,far.maxHp)
      assert.ok(medic.x>0&&medic.x<far.x-3)
    }
  }
})

test('a wounded soldier beyond a hostile line does not pull a medic into danger',()=>{
  const sim=fresh()
  const [medic,patient,enemy]=seed(sim,[['I6',0,0,0],['I1',0,14,0],['I1',1,11,2]],true)
  patient.stance=enemy.stance='passive'
  patient.hp=15
  sim.step(3)
  assert.equal(medic.x,0)
  assert.equal(patient.hp,15)
  enemy.hp=0
  sim.step(4)
  assert.ok(medic.x>0&&patient.hp>15)
})

test('a long healing order stops short of a hostile crossing and resumes once clear',()=>{
  const sim=fresh()
  const [medic,patient,enemy]=seed(sim,[['I6',0,0,0],['I1',0,50,0],['I1',1,21,0]],true)
  patient.stance=enemy.stance='passive'
  patient.hp=5
  assert.equal(sim.order([medic],patient.x,patient.z,patient),'')
  sim.step(7)
  assert.ok(enemy.x-medic.x>sim.defs.I1.range+medic.r)
  assert.equal(patient.hp,5)
  enemy.hp=0
  sim.step(14)
  assert.ok(patient.hp>5&&medic.x<patient.x)
})

for(const advance of [true,false]){
  test((advance?'attack-move':'direct attack')+' keeps the medic behind fighting infantry and in healing range',()=>{
    const sim=fresh()
    const [medic,rifle,foe]=seed(sim,[['I6',0,0,0],['I1',0,0,3],['B1',1,72,0]],true)
    assert.equal(sim.order([medic,rifle],foe.x,foe.z,advance?null:foe,advance),'')
    rifle.hp-=32
    sim.step(7)
    assert.equal(rifle.hp,rifle.maxHp)
    assert.ok(medic.x>15&&medic.x<rifle.x-1)
    sim.step(10)
    assert.equal(rifle.lastVictim,foe.id)
    rifle.hp-=22
    sim.step(4)
    assert.equal(rifle.hp,rifle.maxHp)
    assert.ok(medic.x<rifle.x-1)
    assert.ok(distance(rifle,medic)<=sim.defs.I6.range+rifle.r)
    assert.ok(!sim.events.some(event=>event.type==='fire'&&event.from===medic))
    rifle.hp=0
    const position=medic.x
    sim.step(5)
    assert.ok(medic.x<=position+.1,'medic continued advancing after losing the escort')
  })
}

test('a mixed assault keeps the medic close enough to reach both wounded infantry ranks',()=>{
  for(const formation of ['line','grid','screen','wedge','column']){
    const sim=fresh()
    const group=seed(sim,[
      ['I6',0,0,0],['I1',0,0,3],['I2',0,0,5],['02',0,1,7],['I5',0,0,9],['B1',1,78,0]
    ],true)
    const enemy=group.pop()
    const [medic,rifle,rocketeer]=group
    for(const unit of group)unit.formation=formation
    assert.equal(sim.order(group,enemy.x,enemy.z,enemy),'')
    sim.step(20)
    rifle.hp-=35
    rocketeer.hp-=35
    sim.step(8)
    assert.equal(rifle.hp,rifle.maxHp,formation+' left the front infantry wounded')
    assert.equal(rocketeer.hp,rocketeer.maxHp,formation+' missed the second rank')
    assert.ok(medic.x<rifle.x-1,formation+' medic ahead of front line')
  }
})

test('a medic stays behind infantry and armor when a column reverses direction',()=>{
  const sim=fresh()
  const group=seed(sim,[['I6',0,4,0],['I1',0,0,2],['02',0,-3,0]],true)
  const [medic,rifle,tank]=group
  for(const unit of group)unit.formation='column'
  for(const direction of [1,-1]){
    const start=rifle.x
    assert.equal(sim.order(group,direction*105,0),'')
    sim.step(10)
    assert.ok(direction*(rifle.x-start)>25)
    assert.ok(direction*(rifle.x-medic.x)>1)
    assert.ok(direction*(tank.x-medic.x)>1)
  }
})

test('co-op medics support a different commander and resume treatment across saves',()=>{
  const coop=()=>createMatch({relays:[],obstacles:[]},'normal',null,{allies:['JP','CN'],factions:['JP','US']})
  const sim=coop()
  assert.equal(sim.buy('I6',0,1),'')
  sim.step(7)
  const medic=sim.units.find(unit=>unit.code==='I6'&&unit.commander===1)
  const patient=sim.units.find(unit=>unit.code==='I4'&&unit.commander===0)
  assert.equal(medic.faction,'CN')
  assert.equal(patient.faction,'JP')
  Object.assign(medic,{x:-10,z:0})
  Object.assign(patient,{x:-5,z:0,hp:15})
  sim.step(.1)
  assert.ok(patient.hp>15)
  const resumed=coop()
  resumed.restore(save(sim))
  for(const game of [sim,resumed]){
    game.step(10)
    assert.equal(game.units.find(unit=>unit.id===patient.id).hp,patient.maxHp)
  }
  assert.deepEqual(save(resumed).troops,save(sim).troops)
})
