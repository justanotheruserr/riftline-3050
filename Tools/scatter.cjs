'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {seed}=require('./fixtures.cjs')
const field=(mode='pvp',obstacles=[])=>createMatch({relays:[],obstacles},mode)
const saved=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const distance=(unit,zone={x:0,z:0})=>Math.hypot(unit.x-zone.x,unit.z-zone.z)
const safe=(unit,zone)=>distance(unit,zone)>orbitalRules.radius+unit.r
function attack(sim,team=1,x=0,z=0){
  sim.players[team].cooldowns.orbital=0
  assert.equal(sim.strike(x,z,team),'')
}
const structures=[['B1',0,-200,80],['B1',1,200,-80],['B7',0,-180,80],['B7',1,180,-80]]

for(const [mode,team] of [['hard',0],['pvp',0],['pvp',1]]){
  test(mode+' team '+team+' escapes on individual paths then resumes its formation and route',()=>{
    const sim=field(mode)
    const [tank,medic,jet,runner,unselected]=seed(sim,[
      ['01',team,-7,0],['I6',team,1,6],['09',team,0,-1],['I2',team,-5,-5],['I1',team,4,-3],
      ...structures],true)
    const group=[tank,medic,jet,runner]
    sim.stop(sim.units)
    attack(sim,1-team)
    sim.step(3.8)
    assert.ok(group.every(unit=>!unit.moving&&!safe(unit)))
    assert.equal(sim.order(group,80,0),'')
    assert.ok(group.every(unit=>!unit.march))
    sim.step(.5)
    assert.ok(distance(jet,{x:0,z:-1})>8)
    assert.ok(tank.x<-7.6)
    assert.ok(medic.z>8)
    const peer=field(mode)
    peer.restore(saved(sim))
    for(const game of [sim,peer])game.step(1.8)
    assert.ok(group.every(unit=>unit.hp>0&&safe(unit)))
    assert.equal(unselected.hp,0)
    assert.ok(group.every(unit=>unit.march&&unit.march.id===tank.march.id&&unit.goal.x>70))
    assert.deepEqual(saved(peer),saved(sim))
  })
}

test('Return fire and attack-move never halt an escape, even when hit',()=>{
  const sim=field()
  const [tank,escort,enemy]=seed(sim,[['01',0,-6,1],['I5',0,4,-1],['I1',1,-14,2],...structures],true)
  const group=[tank,escort]
  sim.stop(sim.units)
  enemy.stance='hold'
  sim.orders({action:'set',ids:group.map(unit=>unit.id),stance:'returnFire'})
  attack(sim)
  sim.order(group,70,0,null,true)
  sim.step(2.6)
  assert.ok(tank.hp<tank.maxHp&&tank.lastVictim===enemy.id)
  assert.ok(safe(tank)&&safe(escort))
  sim.step(3.6)
  assert.ok(group.every(unit=>unit.engage&&unit.stance==='returnFire'))
})

test('The safe side of a group stays outside, and stop or replacement orders take precedence',()=>{
  const sim=field()
  const [tank,withdrawn,jet,runner]=seed(sim,[['01',0,-12,0],['I1',0,5,-6],['09',0,3,-3],['I2',0,5,5],...structures],true)
  attack(sim)
  sim.order([tank,withdrawn,jet,runner],100,0)
  sim.step(2)
  assert.ok(safe(withdrawn)&&safe(jet))
  sim.stop([withdrawn])
  sim.order([jet],-30,-95)
  for(let tick=0;tick<79;tick++){
    sim.step(.05)
    assert.ok(safe(tank))
  }
  sim.step(.2)
  assert.equal(withdrawn.goal,null)
  assert.ok(jet.goal.z===-95&&jet.z<-65)
  assert.ok(tank.goal.x>90&&runner.goal.x>90)
})

test('The original waypoint is retained while the squad waits outside the warning',()=>{
  const sim=field()
  const group=seed(sim,[['I2',0,-6,0],['01',0,6,0],...structures],true).slice(0,2)
  attack(sim)
  assert.equal(sim.orders({action:'plan',groups:[{ids:group.map(unit=>unit.id),points:[{x:38,z:0},{x:40,z:50}]}]}),'')
  sim.step(5)
  assert.equal(sim.plans()[0].groups[0].next,0)
  sim.step(1.2)
  assert.ok(group.every(unit=>unit.goal.x>30&&Math.abs(unit.goal.z)<5))
  sim.step(40)
  assert.equal(sim.plans().length,0)
  assert.ok(group.every(unit=>distance(unit,{x:40,z:50})<4))
})

test('Late repeated orders let a tank reverse straight out without losing acceleration',()=>{
  const sim=field()
  const [tank]=seed(sim,[['01',0,-9,0],...structures],true)
  attack(sim)
  sim.step(5.1)
  for(let tick=0;tick<8;tick++){
    sim.order([tank],80,0)
    sim.step(.1)
    assert.ok(tank.reversing&&tank.x< -9)
  }
  sim.step(.2)
  assert.ok(tank.hp>0)
})

test('Overlapping warnings keep escape active until the later impact',()=>{
  const sim=field()
  const group=seed(sim,[['I2',0,-5,0],['01',0,5,0],...structures],true).slice(0,2)
  attack(sim,1,-3,0)
  sim.step(.5)
  attack(sim,0,3,0)
  sim.order(group,65,0)
  sim.step(5.6)
  assert.ok(group.every(unit=>unit.hp>0&&!unit.march&&safe(unit,{x:3,z:0})))
  sim.step(.5)
  assert.ok(group.every(unit=>unit.hp>0&&unit.march&&unit.goal.x>58))
})

test('A tank reverses out at the map boundary, avoiding blocked exits',()=>{
  const sim=field('pvp',[{x:302,z:208,r:2}])
  const [tank]=seed(sim,[['01',0,310,210],...structures],true)
  attack(sim,1,316,213)
  sim.order([tank],222,114)
  for(let tick=0;tick<120;tick++){
    sim.step(.05)
    assert.ok(tank.x<=320-tank.r&&tank.z<=216-tank.r)
    assert.ok(distance(tank,{x:302,z:208})>=2+tank.r)
  }
  assert.ok(tank.hp>0&&safe(tank,{x:316,z:213}))
})

test('Co-op troops follow both commanders and agree after restoring a live warning',()=>{
  const start=()=>createMatch({relays:[],obstacles:[]},'normal',null,{factions:['US','AX'],allies:['US','JP']})
  const sim=start()
  const state=saved(sim)
  state.troops=state.troops.filter(unit=>unit.code==='B1'||!unit.team&&['I2','02'].includes(unit.code))
  const tower=sim.snapshot().troops.find(unit=>unit.code==='B8'&&unit.team)
  Object.assign(tower,{code:'B7',r:sim.defs.B7.r})
  state.troops.push(tower)
  const groups=state.troops.filter(unit=>!unit.building)
  groups.forEach((unit,index)=>{unit.x=index%2?5:-5;unit.z=index<2?-4:4})
  sim.restore(state)
  attack(sim)
  for(const seat of [0,1])sim.order(sim.units.filter(unit=>!unit.building&&unit.commander===seat),45,seat?20:-20)
  sim.step(1)
  const copy=start()
  copy.restore(saved(sim))
  for(const game of [sim,copy])game.step(6)
  assert.deepEqual(saved(sim),saved(copy))
  const survivors=sim.units.filter(unit=>!unit.building&&!unit.team)
  assert.equal(survivors.length,4)
  assert.ok(survivors.every(unit=>unit.commander?unit.goal.z>15:unit.goal.z< -15))
})
