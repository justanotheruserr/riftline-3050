'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed,battle}=require('./fixtures.cjs')
const save=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)

test('a fighter survives two launcher volleys and falls on the third',()=>{
  const sim=fresh()
  const [launcher,fighter]=seed(sim,[['04',0,0,0],['09',1,18,0]],true)
  sim.stop([launcher,fighter])
  const shots=()=>sim.events.filter(event=>event.type==='fire'&&event.from===launcher).length
  sim.step(4)
  assert.equal(shots(),2)
  assert.ok(fighter.hp>0&&fighter.hp<fighter.maxHp*.1)
  sim.step(1)
  assert.equal(shots(),3)
  assert.equal(fighter.hp,0)
  assert.ok(launcher.hp>0)
})

test('a dreadnought beats one fighter, loses to two, and ties its mirror',()=>{
  for(const first of [0,1]){
    assert.equal(battle(['11'],['09'],22,first).result,'win')
    assert.equal(battle(['11'],['09','09'],22,first).result,'loss')
    const duel=battle(['11'],['11'],10,first)
    assert.equal(duel.result,'draw')
    assert.equal(duel.left.damage,duel.right.damage)
  }
})

test('one strike destroys light and heavy tanks but leaves a repairable tower',()=>{
  const sim=fresh()
  const [light,heavy,tower,engineer]=seed(sim,[
    ['02',1,5,0],['01',1,-5,0],['B4',1,0,0],['I5',1,0,14],
    ['B1',1,55,0],['B1',0,-65,0],['B7',0,-54,0]
  ],true)
  sim.stop([light,heavy,engineer])
  sim.step(43)
  assert.equal(sim.strike(0,0),'')
  sim.step(orbitalRules.warning)
  assert.equal(light.hp,0)
  assert.equal(heavy.hp,0)
  assert.equal(tower.hp,tower.maxHp-480)
  assert.ok(tower.hp>180)
  sim.order([engineer],tower.x,tower.z,tower)
  sim.step(4)
  assert.ok(tower.hp>tower.maxHp-480&&tower.hp<tower.maxHp)
  sim.step(26)
  close(tower.hp,tower.maxHp)
  assert.ok(engineer.xp>=100)
})

test('one strike defeats Ace shields, armor and cover while sparing allies and counting losses once',()=>{
  const sim=createMatch({relays:[],obstacles:[{kind:'rock',x:9.2,z:0,r:1}]},'pvp')
  const [ship,tank,generator,ally]=seed(sim,[
    ['11',1,0,0],['01',1,6,0],['05D',1,12,0],['I1',0,-3,0],
    ['B1',0,-65,0],['B1',1,65,0],['B7',0,-54,0]
  ],true)
  sim.stop([ship,tank,generator,ally])
  for(const unit of [ship,tank,generator,ally])unit.stance='passive'
  for(const unit of [ship,tank])Object.assign(unit,{xp:500,rank:3})
  Object.assign(sim.players[1].tech,{armor:true,composite:true})
  sim.step(22)
  assert.equal(sim.strike(0,0),'')
  sim.step(orbitalRules.warning-1)
  Object.assign(generator,{fieldTime:supportRules.duration,fieldReserve:{}})
  sim.step(.95)
  assert.equal(ship.hp,ship.maxHp)
  assert.equal(ship.shield,ship.maxShield)
  assert.equal(tank.shield,supportRules.shieldHP)
  assert.ok(sim.cover(tank)>0)
  const damage=ship.hp+ship.shield+tank.hp+tank.shield
  sim.step(.05)
  assert.equal(ship.hp+ship.shield+tank.hp+tank.shield,0)
  assert.equal(ally.hp,ally.maxHp)
  assert.equal(generator.hp,generator.maxHp)
  assert.equal(sim.players[1].airUsed,0)
  sim.step(1)
  assert.equal(sim.statsByTeam[1].lost,2)
  assert.equal(sim.statsByTeam[0].byCode.B7.kills,2)
  assert.equal(sim.statsByTeam[0].byCode.B7.damage,damage)
  assert.equal(sim.events.filter(event=>event.type==='explode').length,2)
})

test('infantry can react after 2.5 seconds and leave the strike zone before impact',()=>{
  const sim=fresh()
  const [runner,inside,outside]=seed(sim,[
    ['I2',0,0,0],['I1',0,0,-10.45],['I1',0,0,10.47],
    ['B1',0,-65,0],['B1',1,65,0],['B7',1,48,0]
  ],true)
  sim.stop([runner,inside,outside])
  sim.step(22)
  assert.equal(sim.strike(0,0,1),'')
  for(let tick=0;tick<50;tick++)sim.step(.05)
  assert.equal(runner.hp,runner.maxHp)
  assert.equal(sim.order([runner],24,0),'')
  for(let tick=50;tick<119;tick++)sim.step(.05)
  assert.ok(runner.x>10+runner.r)
  assert.equal(inside.hp,inside.maxHp)
  sim.step(.05)
  assert.equal(inside.hp,0)
  assert.equal(runner.hp,runner.maxHp)
  assert.equal(outside.hp,outside.maxHp)
})

test('early defenses require power and outrange their intended opponents',()=>{
  for(const [towerCode,attacker] of [['B4','08'],['B5','I1']]){
    const sim=fresh()
    const [tower,enemy,generator]=seed(sim,[
      [towerCode,0,0,0],[attacker,1,32,0],['B12',0,-18,0]
    ],true)
    sim.stop([enemy])
    generator.progress=.1
    sim.step(.25)
    assert.ok(sim.players[0].power<0)
    assert.equal(enemy.hp,enemy.maxHp)
    generator.progress=1
    sim.step(.05)
    assert.ok(enemy.hp<enemy.maxHp)
    sim.step(11)
    assert.equal(enemy.hp,0)
    assert.equal(tower.hp,tower.maxHp)
    assert.ok(!enemy.cooldown)
  }
})

test('legacy saves preserve the health fraction once across classic, faction and allied rules',()=>{
  for(const rules of [{classic:true},{factions:['RU','JP']},{factions:['JP','US'],allies:['JP','RU']}]){
    const create=()=>createMatch({relays:[],obstacles:[]},rules.allies?'normal':'pvp',null,rules)
    const original=create()
    original.step(.25)
    const data=save(original)
    const expected=new Map()
    data.version=2
    for(const unit of data.troops){
      const group=rules.classic?null:unit.faction||rules.factions[unit.team]
      if(unit.code==='02')unit.maxHp=group==='RU'?Math.round(283*1.12):283
      else if(unit.code==='B9'){
        unit.maxHp=group==='JP'?Math.round(684*.92):684
        unit.progress=.55
      }else continue
      unit.hp=unit.maxHp*.375
      expected.set(unit.id,unit.code==='02'?(group==='RU'?Math.round(329*1.12):329):
        (group==='JP'?Math.round(840*.92):840))
    }
    const upgraded=create()
    upgraded.restore(data)
    assert.equal(data.version,2)
    assert.deepEqual(save(upgraded).history,data.history)
    for(const unit of upgraded.units)if(expected.has(unit.id)){
      assert.equal(unit.maxHp,expected.get(unit.id))
      close(unit.hp,unit.maxHp*.375)
      if(unit.code==='B9')assert.equal(unit.progress,.55)
    }
    const resumed=create()
    resumed.restore(save(upgraded))
    assert.deepEqual(save(resumed),save(upgraded))
    resumed.step(6)
    upgraded.step(6)
    assert.deepEqual(save(resumed),save(upgraded))
  }
})
