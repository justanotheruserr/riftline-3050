'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')
require('../RTS/atlas.js')
require('../RTS/world-sim.js')
const snapshot=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const make=()=>createMatch({relays:[{x:0,z:0}],obstacles:[]},'pvp')
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' vs '+expected)

test('Every Atlas relay has accessible bunker terrain and mirrored positions',()=>{
  for(const layout of Object.keys(Atlas.layouts)){
    const atlas=Atlas.generate({layout,scale:4,seed:3050})
    const sim=createMatch({atlas,relays:atlas.relays,obstacles:atlas.obstacles},'pvp')
    for(const site of sim.relays){
      const post=site.bunker
      assert.ok(atlas.passable(post.x,post.z,.5),layout)
      assert.ok(Math.hypot(post.x-site.x,post.z-site.z)<=10.01)
      assert.equal(post.owner,-1)
      const mirror=sim.relays.find(other=>other.x===-site.x&&other.z===-site.z)
      if(mirror&&mirror!==site){
        close(post.x,-mirror.bunker.x)
        close(post.z,-mirror.bunker.z)
      }else if(mirror===site){
        close(Math.hypot(post.x+atlas.baseX,post.z-atlas.baseZ),Math.hypot(post.x-atlas.baseX,post.z+atlas.baseZ))
      }
    }
  }
})

test('Only infantry claim a bunker, contests freeze, opposing infantry can neutralize then take it',()=>{
  const sim=make()
  const {x,z}=sim.relays[0].bunker
  const [tank,air,blue,red]=seed(sim,[['01',0,x-2,z],['08',1,x,z],['I1',0,35,0],['I1',1,50,0]],true)
  sim.stop(sim.units)
  for(const unit of sim.units)unit.stance='passive'
  const site=sim.relays[0],post=site.bunker
  sim.step(6)
  assert.equal(post.owner,-1)
  Object.assign(blue,{x,z})
  sim.step(2)
  close(post.capture,.4)
  Object.assign(red,{x:x+2,z})
  sim.step(2)
  assert.ok(post.contested)
  close(post.capture,.4)
  red.x=50
  sim.step(3)
  assert.equal(post.owner,0)
  assert.equal(site.owner,-1)
  assert.equal(sim.statsByTeam[0].captures,0)
  for(const unit of [tank,air,red])assert.equal(sim.cover(unit),0)
  close(sim.cover(blue),.45)
  red.x=x+2
  assert.equal(sim.cover(red),0)
  blue.x=40
  sim.step(5)
  assert.equal(post.owner,-1)
  sim.step(5)
  assert.equal(post.owner,1)
  close(sim.cover(red),.45)
  const old=snapshot(sim)
  delete old.sites[0].bunker
  sim.restore(old)
  assert.equal(sim.relays[0].bunker.owner,-1)
})

test('Bunker reduces incoming damage but a Citadel and bunker combined cannot save infantry inside an orbital ring',()=>{
  const sim=make()
  const {x,z}=sim.relays[0].bunker
  const [soldier,shooter,outside]=seed(sim,[
    ['I1',0,x,z],['I1',1,x+7,z],['I1',0,x,z+10.47],['B7',1,80,0],['B1',1,100,0]
  ],true)
  sim.stop(sim.units)
  for(const unit of sim.units)unit.stance='passive'
  sim.step(21)
  const before=soldier.hp
  shooter.stance='hold'
  sim.step(.05)
  const coveredDamage=before-soldier.hp
  shooter.cooldown=0
  shooter.z=outside.z
  sim.step(.05)
  close(coveredDamage,(outside.maxHp-outside.hp)*.55)
  const outsideHealth=outside.hp
  shooter.z=z
  shooter.stance='passive'
  assert.equal(sim.citadel(x,z),'')
  assert.equal(sim.strike(x,z,1),'')
  sim.step(5.95)
  assert.ok(soldier.hp>0&&sim.players[0].citadel.hp>0)
  sim.step(.05)
  assert.equal(soldier.hp,0)
  assert.equal(shooter.hp,0)
  assert.equal(outside.hp,outsideHealth)
})

test('Co-op infantry from both commanders share cover and replay the same partial claim',()=>{
  const start=()=>createMatch({relays:[{x:0,z:0}],obstacles:[]},'normal',null,{factions:['US','AX'],allies:['US','JP']})
  const sim=start(),copy=start()
  const {x,z}=sim.relays[0].bunker
  const soldiers=sim.units.filter(unit=>!unit.team&&unit.code==='I1')
  for(const unit of soldiers)Object.assign(unit,{x:x+unit.commander*2,z})
  sim.step(1)
  copy.restore(snapshot(sim))
  sim.step(3)
  copy.step(3)
  assert.equal(sim.relays[0].bunker.owner,0)
  assert.ok(soldiers.every(soldier=>sim.cover(soldier)===.45))
  assert.deepEqual(snapshot(copy),snapshot(sim))
})

test('Attack move closes on a flanking attacker and resumes its saved destination',()=>{
  const sim=fresh(),copy=fresh()
  const [tank,shooter]=seed(sim,[['01',0,0,0],['03',1,0,24]],true)
  sim.stop([shooter])
  sim.order([tank],100,0,null,true)
  sim.step(.4)
  assert.ok(tank.counterMove)
  assert.ok(tank.underAttackUntil>sim.time&&shooter.engagedUntil>sim.time)
  copy.restore(snapshot(sim))
  for(const match of [sim,copy]){
    const [defender,enemy]=match.units
    match.step(3)
    assert.equal(defender.lastVictim,enemy.id)
    assert.ok(defender.engagedUntil>match.time)
    assert.equal(defender.goal.x,100)
    enemy.stance='passive'
    enemy.z=70
    match.step(6)
    assert.ok(!defender.counterMove&&defender.x>10)
    assert.ok(defender.engagedUntil<match.time&&defender.underAttackUntil<match.time)
  }
  assert.deepEqual(snapshot(sim),snapshot(copy))
})

test('Retreat or manual piloting cancels an attack move response without overriding pilot aim',()=>{
  for(const direct of [false,true]){
    const sim=fresh()
    const [tank,shooter]=seed(sim,[['01',0,0,0],['03',1,0,24]],true)
    sim.stop([shooter])
    sim.order([tank],100,0,null,true)
    sim.step(.4)
    assert.ok(tank.counterMove)
    shooter.z=8
    if(direct)sim.direct(tank,{x:-1,z:0,heading:0,pitch:0,target:null,fire:false})
    else sim.order([tank],-70,0)
    sim.step(.1)
    assert.ok(!tank.counterMove)
    if(direct){
      assert.equal(tank.lastShot,undefined)
      assert.ok(tank.direct)
    }else{
      assert.equal(tank.lastVictim,shooter.id)
      assert.equal(tank.goal.x,-70)
    }
  }
})

test('A rifleman behind engaged armor can move into range without abandoning the formation',()=>{
  const sim=fresh()
  const [tank,rifle,enemy]=seed(sim,[['01',0,0,0],['I1',0,0,-2.1],['03',1,0,15]],true)
  sim.order([enemy],tank.x,tank.z,tank)
  sim.order([tank,rifle],100,0,null,true)
  const goal=rifle.goal.x
  sim.step(2.6)
  assert.equal(tank.lastVictim,enemy.id)
  assert.equal(rifle.lastVictim,enemy.id)
  assert.equal(rifle.goal.x,goal)
  assert.equal(rifle.march.id,tank.march.id)
})
