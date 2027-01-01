'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
const {fresh,seed}=require('./fixtures.cjs')
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' vs '+expected)
const saved=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const arena=()=>createMatch({obstacles:[],relays:[{x:0,z:0}]},'pvp')

test('Every aircraft stays on station, fires continuously without an airstrip and earns XP',()=>{
  for(const code of ['07','08','09','10','11']){
    const sim=fresh()
    const [flight,target]=seed(sim,[[code,0,0,0],['B1',1,10,0]],true)
    target.hp=target.maxHp=100000
    sim.step(45)
    const shots=sim.events.filter(event=>event.type==='fire'&&event.from===flight&&!event.bank)
    assert.ok(shots.length>20,code+' fired '+shots.length+' times')
    assert.ok(flight.x===0&&flight.alt>2&&flight.xp>0)
    assert.ok(target.hp<target.maxHp)
  }
})

test('An aircraft captures, contests and defends the relay while airborne',()=>{
  const sim=arena()
  const [flight,opponent]=seed(sim,[['09',0,0,0],['I1',1,30,0]])
  flight.stance=opponent.stance='passive'
  const site=sim.relays[0]
  const balance=sim.players[0].income
  sim.step(3)
  close(site.capture,.5)
  assert.equal(site.claimant,0)
  opponent.x=0
  sim.step(5)
  assert.ok(site.contested)
  assert.equal(site.claimant,-1)
  close(site.capture,.5)
  opponent.x=30
  sim.step(3.1)
  assert.equal(site.owner,0)
  assert.equal(sim.players[0].income,balance+7)
  const xp=flight.xp
  assert.ok(xp>0)
  sim.step(2)
  assert.equal(flight.xp,xp)
  opponent.x=0
  sim.step(.03)
  assert.equal(sim.players[0].income,balance)
  assert.equal(site.owner,0)
  assert.equal(site.claimant,-1)
  flight.x=-30
  sim.step(6.1)
  assert.equal(site.owner,-1)
  assert.equal(site.claimant,1)
})

test('Combat awards actual damage and promotes once per rank across a save',()=>{
  const sim=fresh()
  const [tank,target]=seed(sim,[['01',0,0,0],['01',1,8,0]],true)
  target.stance='passive'
  target.hp=target.maxHp=10000
  sim.step(.02)
  const damage=target.maxHp-target.hp
  close(tank.xp,damage*.18)
  sim.step(16)
  assert.equal(tank.rank,2)
  assert.equal(target.xp,0)
  const copy=fresh()
  copy.restore(saved(sim))
  assert.equal(copy.units[0].rank,2)
  const before=target.hp
  sim.step(1.83)
  close(before-target.hp,damage*1.06)
  sim.step(200)
  copy.step(1.83)
  copy.step(200)
  assert.deepEqual(saved(sim),saved(copy))
  assert.equal(tank.xp,1250)
  const names=['Private First Class','Corporal','Sergeant','Staff Sergeant','Sergeant First Class',
    'Master Sergeant','Sergeant Major','Lieutenant','Captain']
  const promotions=game=>game.events.filter(event=>event.type==='promotion').map(event=>event.text)
  assert.deepEqual(promotions(sim),names)
  assert.deepEqual(promotions(copy),names.slice(2))
})

test('Each promotion improves individual attack, protection and treatment speed, including migrated saves',()=>{
  const sim=fresh()
  seed(sim,[['01',0,0,0],['I6',0,8,0],['01',0,14,0]],true)
  const snapshot=saved(sim)
  let damage=0,interval=Infinity,reduction=-1
  for(const xp of [0,50,100,175,250,375,500,700,950,1250]){
    for(const unit of snapshot.troops.slice(0,2))Object.assign(unit,{xp,rank:xp>=500?3:0})
    sim.restore(snapshot)
    const [tank,medic,privateTank]=sim.units
    const armor=sim.unitInfo('01',null,tank),care=sim.unitInfo('I6',null,medic)
    assert.ok(armor.damage>damage&&armor.damageReduction>reduction&&care.healInterval<interval)
    assert.equal(sim.unitInfo('01',null,privateTank).damage,sim.defs['01'].damage)
    assert.equal(UNIT_RANKS[privateTank.rank].name,'Private')
    damage=armor.damage
    reduction=armor.damageReduction
    interval=care.healInterval
  }
  close(damage,sim.defs['01'].damage*1.2)
  close(interval,sim.defs.I6.interval/1.2)
  close(reduction,.12)
})

test('Repair crews gain XP only from actual repairs. Field service boosts healing',()=>{
  for(const code of ['I5','05F']){
    const sim=fresh()
    const [crew,patient]=seed(sim,[[code,0,0,0],['01',0,4,0]],true)
    const rate=code==='I5'?21:15
    patient.hp=1
    sim.players[0].tech.fieldcare=true
    sim.step(.05)
    close(patient.hp,1+rate*1.3)
    sim.step(40)
    close(patient.hp,patient.maxHp)
    close(crew.xp,(patient.maxHp-1)*.35)
    assert.equal(crew.rank,3)
    assert.equal(patient.xp,0)
  }
})

test('Useful jamming, interception and barrier absorption reward their support unit',()=>{
  for(const code of ['05B','05C','05D']){
    const sim=fresh()
    const [support,ally,foe]=seed(sim,[[code,0,0,0],['02',0,4,0],['02',1,11,0]],true)
    support.stance=ally.stance='passive'
    sim.order([foe],ally.x,ally.z,ally)
    sim.step(.1)
    assert.ok(support.xp>0,code+' should earn XP')
    assert.equal(ally.xp,0)
    if(code==='05B')assert.equal(ally.hp,ally.maxHp)
    if(code==='05C')assert.ok(foe.jammed>0)
    if(code==='05D')assert.ok(ally.shield>0&&ally.shield<75)
  }
})

test('All fifteen projects obey prerequisites and survive a two-player save with their history',()=>{
  const sim=fresh()
  seed(sim,[['B2',0,-250,75],['B2',1,250,-75]])
  assert.equal(sim.research.length,15)
  for(const [code,prerequisite] of [['warp','reactors'],['deepScan','academy'],['lattice','resilience']]){
    assert.deepEqual(sim.defs[code].requires,[prerequisite])
  }
  for(const player of sim.players)player.credits=50000
  for(const code of sim.research.slice(3))assert.match(sim.canBuy(code),/^Research /)
  for(const code of sim.research){
    for(const team of [0,1]){
      assert.equal(sim.buy(code,team),'')
      assert.match(sim.buy(code,team),/Already/)
    }
    sim.step(sim.defs[code].seconds+.2)
    for(const player of sim.players)assert.equal(player.tech[code],true)
  }
  assert.equal(sim.history.tech.length,30)
  const copy=fresh()
  copy.restore(saved(sim))
  assert.deepEqual(copy.history.tech,sim.history.tech)
  const generation=copy.players[0].generation
  assert.equal(copy.build('B12',-252,98),'')
  copy.step(5.7)
  const reactor=copy.units.find(unit=>unit.code==='B12')
  assert.equal(reactor.progress,1)
  assert.equal(copy.players[0].generation,generation+34)
  reactor.hp-=60
  reactor.lastHit=copy.time
  copy.step(9)
  close(reactor.hp,reactor.maxHp-60)
  copy.step(3)
  assert.ok(reactor.hp>=reactor.maxHp-52.1&&reactor.hp<reactor.maxHp-51.5)
})

test('Relay sync and War academy increase capture speed and XP for their own side',()=>{
  const sim=arena()
  const [flight]=seed(sim,[['07',1,0,0]],true)
  Object.assign(sim.players[1].tech,{coordination:true,academy:true})
  sim.step(4.9)
  assert.equal(sim.relays[0].owner,1)
  close(flight.xp,35*1.4)
  assert.equal(sim.statsByTeam[1].captures,1)
})
