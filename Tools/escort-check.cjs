'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const save=sim=>JSON.parse(JSON.stringify(sim.snapshot()))

test('an idle engineer is ready on first damage and finds even lightly damaged units outside reach',()=>{
  const sim=fresh()
  const [engineer,tank,scout,rifle]=seed(sim,[['I5',0,0,0],['01',0,4,0],['07',0,16,0],['I1',0,1,2]],true)
  sim.step(.05)
  tank.hp-=35
  scout.hp-=3
  rifle.hp-=40
  sim.step(.05)
  assert.equal(tank.hp,tank.maxHp-14)
  sim.step(5)
  assert.equal(tank.hp,tank.maxHp)
  assert.equal(scout.hp,scout.maxHp)
  assert.equal(rifle.hp,rifle.maxHp-40)
  assert.ok(engineer.x>5&&engineer.x<10)
})

test('an assigned repair completes before the engineer moves on to another patient',()=>{
  const sim=fresh()
  const [engineer,tank,other]=seed(sim,[['I5',0,0,0],['01',0,5,0],['02',0,-15,0]],true)
  tank.hp-=10
  other.hp-=110
  sim.order([engineer],tank.x,tank.z,tank)
  sim.step(.05)
  assert.equal(tank.hp,tank.maxHp)
  assert.equal(other.hp,other.maxHp-110)
  sim.step(9)
  assert.equal(other.hp,other.maxHp)
})

for(const formation of ['grid','line','column','screen','wedge']){
  test(formation+' puts armor ahead of engineers, including on a reversal',()=>{
    const sim=fresh()
    const [engineer,tank]=seed(sim,[['I5',0,4,0],['01',0,0,0]],true)
    const group=[engineer,tank]
    for(const unit of group)unit.formation=formation
    for(const direction of [1,-1]){
      const start=tank.x
      sim.order(group,100*direction,0)
      for(let tick=0;tick<160;tick++){
        sim.step(.05)
        if(tick>55)assert.ok(direction*(tank.x-engineer.x)>2,formation+' lost its screen')
      }
      assert.ok(distance(tank,engineer)<sim.defs.I5.range+tank.r)
      assert.ok(direction*(tank.x-start)>29)
    }
    sim.step(30)
    assert.ok(group.every(unit=>!unit.path.length))
    assert.ok(tank.x<engineer.x)
  })
}

for(const advance of [true,false]){
  test((advance?'advance':'direct attack')+' keeps engineers in repair range behind halted armor',()=>{
    const sim=fresh()
    const [engineer,tank,foe]=seed(sim,[['I5',0,0,0],['01',0,0,4],['B1',1,72,0]],true)
    sim.order([engineer,tank],foe.x,foe.z,advance?null:foe,advance)
    tank.hp-=90
    sim.step(8)
    assert.equal(tank.hp,tank.maxHp)
    sim.step(7)
    assert.equal(tank.lastVictim,foe.id)
    tank.hp-=100
    const restored=fresh()
    restored.restore(save(sim))
    sim.step(10)
    restored.step(10)
    assert.deepEqual(save(restored),save(sim))
    assert.equal(tank.hp,tank.maxHp)
    assert.ok(engineer.x<tank.x-2)
    assert.ok(distance(tank,engineer)<=sim.defs.I5.range+tank.r)
    assert.ok(tank.x>49&&tank.x<52)
    sim.stop([engineer])
    const start={x:engineer.x,z:engineer.z}
    sim.step(1)
    assert.equal(distance(start,engineer),0)
  })
}

test('a destroyed escort does not send an engineer charging into an enemy position',()=>{
  const sim=fresh()
  const [engineer,tank,foe]=seed(sim,[['I5',0,0,0],['01',0,0,4],['B1',1,72,0]],true)
  sim.order([engineer,tank],foe.x,foe.z,foe)
  sim.step(5)
  tank.hp=0
  const start=engineer.x
  sim.step(10)
  assert.equal(engineer.x,start)
  assert.ok(!engineer.path.length)
})
