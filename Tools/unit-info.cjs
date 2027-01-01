'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')
const create=(factions,allies)=>createMatch({relays:[],obstacles:[]},allies?'normal':'pvp',null,{factions,allies})
const save=game=>JSON.stringify(game.snapshot())
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' vs '+expected)

test('every recruit and building has a complete card with faction-specific spawn values',()=>{
  for(const faction of ['US','RU','JP','CN','AX']){
    const sim=create([faction,'JP'])
    const before=save(sim)
    const entries=Object.values(sim.defs).filter(def=>def.r)
    assert.equal(entries.length,36)
    for(const def of entries){
      const card=sim.unitInfo(def.code,faction)
      assert.ok(card.strengths&&card.weaknesses,def.code)
      for(const stat of ['hp','maxHp','shield','maxShield','cost','seconds','damage','interval','range','banks','speed','sight','rank','xp','damageReduction']){
        assert.ok(Number.isFinite(card[stat])&&card[stat]>=0,def.code+' '+stat)
      }
      assert.equal(card.cost,def.cost)
      assert.equal(card.hp,card.maxHp)
      assert.equal(card.shield,card.maxShield)
      assert.equal(card.damage,def.damage)
      assert.equal(card.banks,def.damage?(def.banks||1):0)
    }
    for(const unit of sim.units.filter(unit=>!unit.team)){
      const card=sim.unitInfo(unit.code)
      assert.equal(card.hp,unit.maxHp)
      assert.equal(card.sight,sim.sight(unit))
    }
    assert.equal(sim.unitInfo('weapons'),null)
    assert.equal(sim.unitInfo('unknown'),null)
    assert.equal(save(sim),before)
  }
})

test('a live card follows damage, armor, range, promotions and shields without changing the match',()=>{
  const sim=fresh()
  const [tank,ship,projector]=seed(sim,[['01',0,0,0],['11',0,0,6],['05D',0,-4,0]],true)
  Object.assign(projector,{fieldTime:5,fieldReserve:{}})
  Object.assign(tank,{hp:313.5,xp:500,rank:3})
  Object.assign(sim.players[0].tech,{weapons:true,armor:true,composite:true,optics:true,fabrication:true})
  sim.step(.05)
  ship.shield=16
  const before=save(sim)
  const card=sim.unitInfo('01',null,tank)
  assert.equal(card.hp,tank.hp)
  assert.equal(card.maxHp,tank.maxHp)
  assert.equal(card.shield,supportRules.shieldHP)
  assert.equal(card.maxShield,supportRules.shieldHP)
  assert.equal(card.rank,3)
  assert.equal(card.xp,500)
  close(card.damage,69*1.2*1.13)
  close(card.range,17*1.15)
  close(card.damageReduction,1-.8*.82*.91)
  close(sim.unitInfo('B9').seconds,6/1.25)
  const dread=sim.unitInfo('11',null,ship)
  assert.equal(dread.banks,3)
  assert.equal(dread.shield,16)
  assert.equal(dread.maxShield,340)
  assert.equal(save(sim),before)
})

test('live enemy health requires actual sight, while upgrades and rank remain private to either seat',()=>{
  const sim=create(['RU','JP'])
  const enemyHQ=sim.units.find(unit=>unit.team&&unit.code==='B1')
  assert.ok(sim.visible(enemyHQ))
  assert.equal(sim.unitInfo('B1','JP',enemyHQ),null)
  const enemy=sim.units.find(unit=>unit.team&&unit.code==='02')
  assert.equal(sim.unitInfo('02','JP',enemy),null)
  const scout=sim.units.find(unit=>!unit.team&&unit.code==='08')
  Object.assign(enemy,{x:scout.x+7,z:scout.z,hp:218,xp:250,rank:2})
  Object.assign(sim.players[1].tech,{weapons:true,optics:true,armor:true})
  const card=sim.unitInfo('02','RU',enemy)
  assert.equal(card.faction,'JP')
  assert.equal(card.hp,218)
  assert.equal(card.damage,sim.defs['02'].damage)
  assert.equal(card.range,sim.defs['02'].range)
  assert.equal(card.rank+card.xp+card.damageReduction,0)
  const own=sim.unitInfo('02',null,enemy,1)
  assert.equal(own.rank,2)
  assert.equal(own.xp,250)
  assert.ok(own.damage>card.damage&&own.range>card.range)
  assert.equal(sim.unitInfo('02',null,null,1).faction,'JP')
  enemy.x=enemyHQ.x
  assert.equal(sim.unitInfo('02','JP',enemy),null)
})

test('co-op cards use the producing faction and the shared economy',()=>{
  const sim=create(['US','AX'],['US','RU'])
  sim.players[0].tech.weapons=true
  for(const unit of sim.units.filter(unit=>!unit.team&&unit.code==='02')){
    const recruit=sim.unitInfo('02',unit.faction)
    const card=sim.unitInfo('02','JP',unit)
    assert.equal(card.faction,unit.faction)
    assert.equal(card.maxHp,recruit.maxHp)
    assert.equal(card.maxHp,unit.commander?368:329)
    assert.equal(card.damage,35*1.2)
    close(card.speed,6.33*(unit.commander?.94:1))
  }
  close(sim.unitInfo('08','US').seconds,9/1.15)
  close(sim.unitInfo('08','RU').seconds,9/.90)
})
