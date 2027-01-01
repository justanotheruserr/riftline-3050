'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')
const match=level=>createMatch({obstacles:[],relays:[]},level)
const bases=[['B1',1,232,-84],['B1',0,-232,84]]
const saved=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const style=(sim,units,stance)=>assert.equal(sim.orders({action:'set',ids:units.map(u=>u.id),stance}),'')
const copies=(number,code,team)=>Array.from({length:number},(_,index)=>[code,team,index%10*4,-80+Math.floor(index/10)*5])

test('An ambush stops the entire march until the shooter dies, including across save and reload',()=>{
  const sim=fresh()
  const [tank,partner,medic,enemy]=seed(sim,[['01',0,0,0],['02',0,0,5],['I6',0,-5,1],['02',1,9,0]],true)
  const group=[tank,partner,medic]
  style(sim,group,'returnFire')
  sim.stop([enemy])
  sim.order(group,120,0)
  const goals=group.map(unit=>({...unit.goal}))
  sim.step(.25)
  assert.ok(group.every(unit=>!unit.moving&&unit.path.length))
  const paused=group.map(unit=>unit.x)
  const copy=fresh()
  copy.restore(saved(sim))
  for(const game of [sim,copy])game.step(1)
  assert.deepEqual(group.map(unit=>unit.x),paused)
  for(const game of [sim,copy])game.step(10)
  assert.ok(enemy.hp<=0)
  assert.ok(group.every((unit,index)=>unit.x>paused[index]+5))
  assert.deepEqual(group.map(unit=>unit.goal),goals)
  assert.deepEqual(saved(copy),saved(sim))
})

test('Only incoming fire interrupts a route and breaking contact releases the halt',()=>{
  const sim=fresh()
  const [tank,enemy]=seed(sim,[['01',0,0,0],['01',1,7,4]],true)
  style(sim,[tank],'returnFire')
  enemy.stance='passive'
  sim.order([tank],100,0)
  sim.step(.8)
  assert.ok(tank.x>2)
  enemy.stance='hold'
  sim.step(.25)
  assert.ok(!tank.moving)
  enemy.x=-100
  sim.step(4.5)
  assert.ok(tank.moving&&tank.goal.x===100)
})

test('A trailing aircraft closes a large gap at flight speed then matches infantry pace',()=>{
  const sim=fresh()
  const [soldier,jet]=seed(sim,[['I2',0,0,0],['09',0,-50,0]],true)
  sim.order([soldier,jet],160,0)
  sim.step(2)
  assert.ok(jet.x>-20&&jet.x<=-16+.01)
  sim.step(6)
  assert.ok(Math.abs(jet.x-soldier.x-jet.march.x+soldier.march.x)<1)
  const before=jet.x
  sim.step(1)
  assert.ok(Math.abs(jet.x-before-sim.defs.I2.speed)<.1)
})

for(const level of ['easy','normal','hard']){
  test(level+' production reaches 65 including queued units, with no extra slot',()=>{
    const sim=match(level)
    seed(sim,[...bases,['B9',1,216,-84],['B10',1,234,-99],...copies(64,'I1',1)],true)
    sim.players[1].credits=10000
    sim.step(4.2)
    const side=sim.units.filter(u=>u.team)
    assert.equal(side.flatMap(u=>u.queue).filter(q=>sim.defs[q.code].r).length,1)
    assert.equal(sim.purchaseIssue('I1',1).reason,'limit')
  })
  test(level+' never sends an isolated dreadnought to a spotted enemy',()=>{
    const sim=match(level)
    const [,,ship]=seed(sim,[...bases,['11',1,200,-90],['07',1,-207,84],['01',0,-214,84]],true)
    sim.players[1].tech.warp=true
    sim.step(6)
    assert.ok(ship.x>180&&!ship.warp&&!ship.warpReadyAt)
  })
}

for(const [code,limit] of [['B3',5],['B4',10],['B5',10]]){
  test(code+' enforces the shared limit on layouts, unfinished sites and replacements',()=>{
    const sim=fresh()
    seed(sim,[...bases,...copies(limit-1,code,0)],true)
    sim.players[0].credits=5000
    sim.players[0].power=500
    const cmd={action:'layout',x:-215,z:84,items:[{code,x:0,z:-6},{code,x:0,z:6}]}
    assert.equal(sim.previewLayout(cmd).issue.reason,'limit')
    assert.ok(sim.orders(cmd))
    assert.equal(sim.players[0].credits,5000)
    assert.equal(sim.build(code,-215,84),'')
    assert.equal(sim.purchaseIssue(code,0,1).reason,'limit')
    assert.equal(sim.purchaseIssue(code,1),null)
    sim.units.at(-1).hp=0
    assert.notEqual(sim.purchaseIssue(code)?.reason,'limit')
  })
}

for(const [enemy,counter,tower] of [['09','09','B4'],['01','I2','B4'],['I1','06','B5']]){
  test('Spy Agency spots '+enemy+' and Hard orders '+counter+' and '+tower,()=>{
    const sim=match('hard')
    const [,,agency]=seed(sim,[...bases,['B14',1,221,-94],['B9',1,222,-78],['B10',1,242,-85],
      ['B8',1,247,-98],['B12',1,230,-71],...copies(6,enemy,0).map(([code,team,x])=>[code,team,x-230,96])],true)
    sim.players[1].credits=12000
    agency.scanIn=4.3
    sim.step(4.1)
    assert.equal(Object.keys(sim.snapshot().brain.intel).length,0)
    sim.step(3)
    const side=sim.units.filter(u=>u.team)
    assert.ok(side.some(u=>u.code===tower))
    sim.step(7)
    assert.ok(sim.units.some(u=>u.team&&(u.code===counter||u.queue.some(q=>q.code===counter))))
  })
}
