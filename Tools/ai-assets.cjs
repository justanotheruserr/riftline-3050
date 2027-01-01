'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {seed}=require('./fixtures.cjs')
const save=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const events=(sim,type)=>sim.events.filter(event=>event.type===type&&event.from.team===1)
const match=(level='hard')=>createMatch({obstacles:[],relays:[]},level)

test('Hard co-op enemy earns and spends its way to towers, war assets and Warp Drive',()=>{
  const map={obstacles:[],relays:[0,110,-110].map(z=>({x:0,z}))}
  const start=()=>createMatch(map,'hard',null,{factions:['US','JP'],allies:['US','RU']})
  const sim=start(),player=sim.players[1]
  assert.equal(sim.rules.mode,'coop')
  assert.equal(player.credits,2500)
  assert.equal(sim.build('B5',-214,73),'','Defend the player HQ long enough to reach late technology')
  sim.step(180)
  assert.ok(player.power>=0)
  for(const code of ['B4','B5'])assert.ok(sim.units.filter(unit=>unit.team&&unit.code===code&&unit.progress===1).length>=2)
  assert.equal(player.tech.warp,false)
  const copy=start()
  copy.restore(save(sim))
  for(const game of [sim,copy]){
    game.step(230)
    const enemy=game.players[1]
    for(const code of ['heavy','composite','fabrication','reactors','warp'])assert.ok(enemy.tech[code],code)
    const ship=game.units.find(unit=>unit.team&&unit.code==='11'&&unit.x<160)
    assert.ok(ship,'A dreadnought reached the front')
    ship.hp=ship.maxHp*.5
    game.units.find(unit=>unit.team&&unit.code==='B1').lastHit=game.time
    game.step(10)
    assert.ok(ship.recovery>game.time&&ship.x>190,'The damaged ship jumped back to base')
    for(const action of ['charge','orbital','warpCharge','warpArrive','citadelDrop','citadelReady'])
      assert.ok(events(game,action).length,action)
    assert.ok(enemy.credits>=0)
    assert.ok(Math.abs(enemy.credits-(2500+enemy.earned-enemy.spent))<1e-6)
  }
  assert.deepEqual(save(sim),save(copy))
})

test('Enemy ignores hidden contacts and waits for warp research, shield credits and a powered uplink',()=>{
  const sim=match('normal')
  const [,ship,,first,second]=seed(sim,[
    ['B1',1,232,-84],['11',1,-120,0],['B7',1,220,-85],['I1',0,0,0],['I2',0,4,0]
  ],true)
  const player=sim.players[1]
  player.credits=0
  player.cooldowns.orbital=0
  sim.step(4.1)
  assert.ok(!player.descent&&!player.citadel&&!ship.warp)
  first.x=221;first.z=-77
  second.x=223;second.z=-78
  sim.stop([first,second])
  for(const unit of [first,second])unit.stance='passive'
  const uplink=sim.units.find(unit=>unit.code==='B7')
  uplink.jammed=5
  sim.step(2.4)
  assert.ok(!player.descent&&!player.citadel&&!ship.warp)
  uplink.jammed=0
  player.credits=1200
  player.tech.warp=true
  sim.step(2.4)
  assert.ok(player.descent&&player.citadel&&ship.warp)
  assert.equal(player.spent,1200)
  sim.step(4)
  assert.ok(Math.hypot(ship.x-232,ship.z+84)<8)
  for(const action of ['charge','citadelDrop','warpCharge'])assert.equal(events(sim,action).length,1)
})

test('Hard guards split air and ground targets and send injured infantry back to a medic',()=>{
  for(const level of ['hard','normal']){
    const sim=match(level)
    const [,tank,jet,soldier,medic,air,ground]=seed(sim,[
      ['B1',1,232,-84],['01',1,226,-84],['09',1,221,-91],['I1',1,220,-78],['I6',1,241,-78],
      ['08',0,216,-84],['06',0,212,-78]
    ],true)
    sim.stop(sim.units)
    for(const unit of sim.units)unit.stance='passive'
    soldier.hp=30
    sim.step(4.1)
    assert.equal(jet.target,air)
    if(level==='hard'){
      assert.equal(tank.target,ground)
      assert.ok(soldier.recovery>sim.time&&soldier.goal.x>=medic.x)
      assert.equal(sim.snapshot().brain.retreats,1)
    }else{
      assert.notEqual(tank.target,ground)
      assert.ok(!soldier.recovery)
    }
  }
})

test('Hard saves a damaged dreadnought with one jump to a repair workshop',()=>{
  const sim=match()
  const [,ship,workshop]=seed(sim,[['B1',1,232,-84],['11',1,-120,0],['B13',1,242,-90]],true)
  ship.hp=250
  sim.players[1].tech.warp=true
  sim.step(8)
  assert.equal(events(sim,'warpArrive').length,1)
  assert.ok(ship.recovery>sim.time&&ship.warpReadyAt>sim.time)
  assert.ok(Math.hypot(ship.x-workshop.x,ship.z-workshop.z)<12&&ship.hp>250)
})

test('A visible enemy beside the AI dreadnought is passed over for an isolated contact',()=>{
  const sim=match()
  const [,,ship,nearby,isolated]=seed(sim,[
    ['B1',1,232,-84],['B7',1,220,-85],['11',1,0,0],['I1',0,4,0],['I1',0,-17,0]
  ],true)
  for(const unit of [ship,nearby,isolated])unit.stance='passive'
  sim.players[1].cooldowns.orbital=0
  sim.step(4.1)
  assert.equal(sim.players[1].descent.x,isolated.x)
  sim.step(6)
  assert.equal(isolated.hp,0)
  assert.equal(ship.hp,ship.maxHp)
  assert.equal(nearby.hp,nearby.maxHp)
})

test('Hard infantry secure the bunker next to a captured relay',()=>{
  const sim=createMatch({obstacles:[],relays:[{x:0,z:0}]},'hard')
  const [,guard]=seed(sim,[['B1',1,232,-84],['I1',1,0,0]],true)
  sim.step(30)
  assert.equal(sim.relays[0].owner,1)
  assert.equal(sim.relays[0].bunker.owner,1)
  assert.equal(sim.cover(guard),bunkerRules.cover)
})
