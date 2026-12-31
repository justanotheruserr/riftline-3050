'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed,battle}=require('./fixtures.cjs')
const save=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)

function stationaryAI(obstacles=[]){
  const sim=createMatch({relays:[],obstacles},'normal')
  const state=sim.snapshot()
  state.timers[0]=1000
  sim.restore(state)
  return sim
}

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

test('a partial strike hits one of two AI tanks and leaves a repairable tower',()=>{
  const sim=stationaryAI()
  const [light,heavy,tower,engineer]=seed(sim,[
    ['02',1,5,0],['01',1,-5,0],['B4',1,0,0],['I5',1,0,14],
    ['B1',1,55,0],['B1',0,-65,0],['B7',0,-54,0]
  ],true)
  sim.stop([light,heavy,engineer])
  sim.step(43)
  assert.equal(sim.strike(0,0),'')
  sim.step(orbitalRules.warning)
  assert.equal([light,heavy].filter(unit=>unit.hp===0).length,1)
  assert.equal(tower.hp,tower.maxHp-480)
  assert.ok(tower.hp>180)
  sim.order([engineer],tower.x,tower.z,tower)
  sim.step(4)
  assert.ok(tower.hp>tower.maxHp-480&&tower.hp<tower.maxHp)
  sim.step(26)
  close(tower.hp,tower.maxHp)
  assert.ok(engineer.xp>=100)
})

test('selected orbital hits defeat Ace shields, armor and cover while sparing allies and counting losses once',()=>{
  const sim=stationaryAI([{kind:'rock',x:9.2,z:0,r:1}])
  const [ship,tank,generator,ally,spared]=seed(sim,[
    ['11',1,0,0],['01',1,6,0],['05D',1,12,0],['I1',0,-3,0],['I3',1,-6,0],
    ['B1',0,-65,0],['B1',1,65,0],['B7',0,-54,0]
  ],true)
  sim.stop([ship,tank,generator,ally,spared])
  for(const unit of [ship,tank,generator,ally,spared])unit.stance='passive'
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
  assert.equal(spared.hp,spared.maxHp)
  assert.equal(ally.hp,ally.maxHp)
  assert.equal(generator.hp,generator.maxHp)
  assert.equal(sim.players[1].airUsed,0)
  sim.step(1)
  assert.equal(sim.statsByTeam[1].lost,2)
  assert.equal(sim.statsByTeam[0].byCode.B7.kills,2)
  assert.equal(sim.statsByTeam[0].byCode.B7.damage,damage)
  assert.equal(sim.events.filter(event=>event.type==='explode').length,2)
})

function orbitalMatch(fieldSeed){
  const previous=window.FIELD
  window.FIELD={...previous,seed:fieldSeed}
  let sim
  try{sim=stationaryAI()}finally{window.FIELD=previous}
  const units=seed(sim,[
    ...[-8,-4,0,4,8].map(x=>['I1',1,x,0]),
    ['I2',0,0,-3],['B3',0,0,-8],['B3',1,0,7],
    ['B1',0,-65,0],['B1',1,65,0],['B7',0,-54,0]
  ],true)
  sim.stop(units)
  for(const unit of units)unit.stance='passive'
  sim.players[0].cooldowns.orbital=0
  assert.equal(sim.strike(0,0),'')
  return sim
}

test('one roll per impact lets all five AI units escape or picks three distinct enemies across field seeds',()=>{
  const outcomes=new Set()
  let escaped=0
  for(let fieldSeed=1;fieldSeed<=128;fieldSeed++){
    const sim=orbitalMatch(fieldSeed)
    const enemies=sim.units.slice(0,5)
    const [ally,base,depot]=sim.units.slice(5,8)
    sim.step(orbitalRules.warning)
    const losses=enemies.filter(unit=>unit.hp===0)
    if(!losses.length)escaped++
    else{
      assert.equal(losses.length,3)
      outcomes.add(losses.map(unit=>unit.id).join(','))
    }
    assert.equal(sim.statsByTeam[1].lost,losses.length)
    assert.deepEqual(sim.events.find(event=>event.type==='orbital').to.result,
      {lost:losses.length,escaped:5-losses.length,buildings:1,buildingDamage:480})
    const escapes=sim.events.filter(event=>event.type==='evade')
    assert.ok(escapes.every(event=>event.from===event.to))
    assert.deepEqual(escapes.map(event=>event.from.id).sort(),enemies.filter(unit=>unit.hp>0).map(unit=>unit.id).sort())
    assert.equal(ally.hp,ally.maxHp)
    assert.equal(base.hp,base.maxHp)
    assert.equal(depot.hp,depot.maxHp-480)
  }
  assert.ok(escaped>=40&&escaped<=88,'Both roll outcomes must be common')
  assert.equal(outcomes.size,10,'Every three-of-five subset was selected')
})

test('orbital rolls agree between peers and survive loading during a second warning',()=>{
  const first=orbitalMatch(3),peer=orbitalMatch(3)
  for(const sim of [first,peer]){
    sim.step(orbitalRules.warning)
    assert.equal(sim.statsByTeam[1].lost,3)
    sim.players[0].cooldowns.orbital=0
    assert.equal(sim.strike(0,0),'')
    sim.step(orbitalRules.warning-.05)
  }
  const resumed=stationaryAI()
  resumed.restore(save(first))
  for(const sim of [first,peer,resumed]){
    sim.step(.05)
    assert.equal(sim.units.filter(unit=>unit.team===1&&!unit.building).length,2)
    assert.ok(!sim.units.some(unit=>unit.team===1&&unit.code==='B3'))
    assert.equal(sim.players[0].descent,null)
  }
  assert.deepEqual(save(peer),save(first))
  assert.deepEqual(save(resumed),save(first))
})

test('incoming orbital strikes destroy every exposed player unit against hard AI and in both PvP directions',()=>{
  for(const [difficulty,attacker] of [['hard',1],['pvp',1],['pvp',0]]){
    const sim=createMatch({relays:[],obstacles:[]},difficulty)
    const defender=1-attacker
    const [depot,ship,tank,soldier,ally,ownDepot]=seed(sim,[
      ['B3',defender,0,0],['11',defender,-7,0],['02',defender,7,0],['I1',defender,0,7],
      ['I6',attacker,0,-5],['B3',attacker,0,-9],
      ['B1',defender,-65,0],['B1',attacker,65,0],['B7',attacker,54,0]
    ],true)
    sim.stop(sim.units)
    for(const unit of sim.units)unit.stance='passive'
    sim.players[attacker].cooldowns.orbital=0
    if(difficulty==='hard')sim.step(4.1)
    else assert.equal(sim.strike(0,0,attacker),'')
    const warning=sim.players[attacker].descent
    assert.ok(warning&&warning.x===0&&warning.z===0,'Expected a strike on the player depot')
    sim.step(warning.arrives-sim.time-.05)
    assert.equal(ship.shield,ship.maxShield)
    for(const unit of [depot,ship,tank,soldier])assert.equal(unit.hp,unit.maxHp)
    sim.step(.05)
    for(const unit of [ship,tank,soldier])assert.equal(unit.hp+unit.shield,0)
    assert.equal(depot.hp,depot.maxHp-480)
    for(const unit of [ally,ownDepot])assert.equal(unit.hp,unit.maxHp)
    assert.equal(sim.statsByTeam[defender].lost,3)
    const impact=sim.events.find(event=>event.type==='orbital')
    assert.equal(impact.from.team,attacker)
    assert.deepEqual(impact.to.result,{lost:3,escaped:0,buildings:1,buildingDamage:480})
    assert.ok(!sim.events.some(event=>event.type==='evade'))
  }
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
  assert.deepEqual(sim.events.find(event=>event.type==='orbital').to.result,
    {lost:1,escaped:0,buildings:0,buildingDamage:0})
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
