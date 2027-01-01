'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {seed}=require('./fixtures.cjs')
const save=match=>JSON.parse(JSON.stringify(match.snapshot()))
const match=(relays=[],options={},level='hard',obstacles=[])=>createMatch({relays,obstacles},level,null,options)
const base=['B1',1,232,-84]
const target=['B1',0,-232,84]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function launch(sim,x,z){
  sim.players[0].cooldowns.orbital=0
  assert.equal(sim.strike(x,z),'')
}

test('Hard clears a strike by movement, stops reinforcements and resumes after impact and reload',()=>{
  const sim=match()
  const [,,,soldier,tank,medic,jet,inbound]=seed(sim,[base,target,['B7',0,-210,84],
    ['I1',1,0,0],['03',1,-3,0],['I6',1,0,-3],['09',1,0,1],['02',1,-24,2]],true)
  sim.order([soldier,tank,medic,jet],50,20,null,true)
  sim.order([inbound],60,2)
  const destination={...inbound.goal}
  launch(sim,0,0)
  sim.step(2)
  assert.ok(soldier.evasion&&inbound.evasion)
  assert.ok(Math.hypot(soldier.x,soldier.z)<12)
  const copy=match()
  copy.restore(save(sim))
  for(const game of [sim,copy])game.step(4.3)
  for(const unit of [soldier,tank,medic,jet,inbound]){
    assert.ok(unit.hp>0&&!unit.evasion,unit.code)
    assert.ok(Math.hypot(unit.x,unit.z)>orbitalRules.radius+unit.r)
  }
  assert.deepEqual(inbound.goal,destination)
  assert.deepEqual(save(sim),save(copy))
})

test('The blast still kills a late shielded ship and Normal does not use Hard evasion',()=>{
  for(const level of ['hard','normal']){
    const sim=match([],{},level)
    const [,,,ship]=seed(sim,[base,target,['B7',0,-210,84],['11',1,0,0]],true)
    launch(sim,0,0)
    if(level==='hard')sim.players[0].descent.arrives=.45
    sim.step(6.2)
    assert.equal(ship.hp,0)
  }
})

test('Hard finds an exit near a map corner and a blocked straight route',()=>{
  const sim=match([],{},'hard',[{x:306,z:210,r:4,kind:'rock'}])
  const [,,,unit]=seed(sim,[base,target,['B7',0,-210,84],['02',1,316,211]],true)
  launch(sim,315,211)
  for(let i=0;i<60;i++){
    sim.step(.1)
    assert.ok(unit.x<=FIELD.halfX-unit.r&&unit.z<=FIELD.halfZ-unit.r)
    assert.ok(distance(unit,{x:306,z:210})>=4+unit.r)
  }
  assert.ok(unit.hp>0)
})

test('Three wings actually converge from opposing flanks, including after a mid-march save',()=>{
  const sim=match()
  seed(sim,[base,target,...['01','02','I1','I2','03','05A','05D','06','07','I6'].map((code,i)=>
    [code,1,-98+i%4*5,78+Math.floor(i/4)*6])],true)
  const state=save(sim)
  state.timers[1]=4
  state.timers[4]=2
  sim.restore(state)
  sim.step(5)
  const push=save(sim).brain.pushes[0]
  assert.equal(push.wings.length,3)
  const wings=push.wings.map(wing=>sim.units.filter(unit=>wing.ids.includes(unit.id)))
  assert.ok(wings[0].some(u=>u.code==='I6')&&wings[0].some(u=>u.code==='03'))
  const copy=match()
  copy.restore(save(sim))
  const first=[]
  for(let i=0;i<110&&!sim.winner;i++){
    sim.step(.5)
    copy.step(.5)
    wings.forEach((group,index)=>{
      if(first[index])return
      const lead=group.find(u=>u.task==='wave'&&distance(u,push.goal)<27)
      if(lead)first[index]={time:sim.time,z:lead.z}
    })
    if(first.filter(Boolean).length===3)break
  }
  assert.equal(first.filter(Boolean).length,3)
  assert.ok((first[1].z-84)*(first[2].z-84)<0)
  const times=first.map(row=>row.time)
  assert.ok(Math.max(...times)-Math.min(...times)<9,JSON.stringify(first))
  assert.deepEqual(save(sim),save(copy))
})

test('A pair of ready dreadnoughts jumps together to a scouted relay and pays both cooldowns',()=>{
  const sim=match([{x:0,z:0}])
  const [,,left,right]=seed(sim,[base,target,['11',1,190,0],['11',1,140,20],['07',1,0,12]],true)
  sim.players[1].tech.warp=true
  sim.step(4.1)
  assert.equal(left.warp.arrives,right.warp.arrives)
  assert.ok(distance(left.warp,right.warp)>=10)
  assert.ok(left.warpReadyAt>right.warpReadyAt&&right.warpReadyAt>60)
  sim.step(3)
  assert.ok(Math.abs(left.x)<10&&Math.abs(right.x)<10)
})

test('Ready dreadnoughts wait for the ground attack and arrive together close to its objective',()=>{
  const sim=match()
  seed(sim,[base,target,['11',1,190,0],['11',1,140,20],
    ['02',1,-102,78],['05A',1,-97,84],['01',1,-100,90],['I2',1,-102,85]],true)
  const state=save(sim)
  state.players[1].tech.warp=true
  state.timers[1]=4
  sim.restore(state)
  const ships=sim.units.filter(u=>u.code==='11')
  sim.step(10)
  assert.equal(sim.snapshot().brain.pushes.length,1)
  assert.ok(ships.every(ship=>!ship.warp&&!ship.path.length))
  for(let i=0;i<120&&!ships[0].warp;i++)sim.step(.5)
  const meet=sim.snapshot().brain.rendezvous
  for(const ship of ships){
    assert.ok(ship.warp&&Math.abs(ship.warp.arrives-meet.at)<3)
    assert.ok(distance(ship.warp,{x:-232,z:84})<24)
  }
})

test('Hard concentrates fire, diverts excess shots, and moves exposed support back',()=>{
  const sim=match()
  const [,,one,two,three,medic,enemy,other]=seed(sim,[base,target,['I1',1,0,0],['I1',1,0,2],
    ['I1',1,0,4],['I6',1,0,6],['I1',0,6,0],['I1',0,6,4]],true)
  enemy.hp=16
  sim.step(.08)
  assert.equal(one.lastVictim,enemy.id)
  assert.equal(two.lastVictim,enemy.id)
  assert.equal(three.lastVictim,other.id)
  assert.ok(medic.reposition&&medic.x<0)
})

test('Long range units open distance while cooling down and return to their previous route',()=>{
  const sim=match()
  const [,,sniper,enemy]=seed(sim,[base,target,['I3',1,0,0],['I1',0,8,0]],true)
  sim.order([sniper],40,0,null,true)
  sniper.cooldown=2
  sim.step(.7)
  assert.ok(sniper.x<-2)
  enemy.x=100
  sim.step(1.5)
  assert.equal(sniper.goal.x,40)
  assert.ok(sniper.engage)
})

test('Hard anticipates an expansion from observed movement before the relay is contested',()=>{
  const game=match([{x:0,z:0},{x:0,z:105}])
  const [,,scout,tank,first,second]=seed(game,[base,target,['07',1,-37,105],['02',1,45,105],
    ['I1',0,-66,105],['I2',0,-66,109]],true)
  for(const unit of [scout,tank,first,second])unit.stance='passive'
  game.order([first,second],0,105)
  game.step(6)
  assert.equal(game.relays[1].owner,-1)
  assert.ok(!game.relays[1].contested&&first.x<-30)
  assert.equal(tank.task,'relay')
  assert.ok(distance(tank.goal,game.relays[1])<8)
})

test('Scouted air preference carries into a new match, speeds up air defense and yields to new evidence',t=>{
  const storage=new Map()
  const original=global.localStorage
  t.after(()=>{if(original)global.localStorage=original;else delete global.localStorage})
  global.localStorage={setItem:(key,value)=>storage.set(key,value),getItem:key=>storage.get(key)}
  const previous=match([{x:0,z:-80}])
  seed(previous,[base,target,['I1',1,0,-80],['07',0,10,-80],['01',0,140,120]],true)
  for(const u of previous.units)u.stance='passive'
  previous.step(18)
  hardMemory.record('solo',previous)
  const profile=hardMemory.read('solo')
  assert.deepEqual(profile,[100,0,0,0,100,0,0])
  assert.equal(hardMemory.read('coop'),null)
  const fresh=match(),learned=match([],{profile})
  for(const sim of [fresh,learned])sim.step(6)
  assert.ok(learned.units.some(u=>u.team&&u.code==='B4'))
  assert.ok(!fresh.units.some(u=>u.team&&u.code==='B4'))
  const changed=match([],{profile})
  seed(changed,[base,target,['I1',1,0,0],['01',0,10,0]],true)
  for(const u of changed.units)u.stance='passive'
  changed.step(24)
  assert.deepEqual(changed.snapshot().brain.study.bias,[0,100,0])
  assert.deepEqual(changed.lessons().slice(0,3),[60,40,0])
  assert.equal(match([],{profile},'normal').rules.profile,undefined)
  assert.equal(match([],{profile:[200]}).rules.profile,undefined)
})

test('Hidden formations do not train Hard or influence its production',()=>{
  const sim=match()
  seed(sim,[base,target,['09',0,0,0],['09',0,3,0],['09',0,6,0]],true)
  sim.step(22)
  assert.equal(sim.lessons(),null)
  assert.ok(!sim.units.some(u=>u.team&&u.code==='B4'))
})

for(const level of ['easy','normal','hard']){
  test(level+' trains the infantry role needed from a working barracks',()=>{
    const cases=[
      ['I1',['I4',0,212,-84]],['I2',['01',0,212,-84]],['I3',['I2',0,212,-84]],
      ['I4',['I3',0,212,-84]],['I5',['02',1,214,-80]],['I6',['I1',1,214,-80]]
    ]
    for(const [role,contact] of cases){
      const sim=match([],{},level)
      const [,barracks,,,,,subject]=seed(sim,[base,['B9',1,223,-81],['02',1,217,-84],
        ['B10',1,227,-94],['B3',1,242,-88],target,contact],true)
      for(const unit of sim.units)unit.stance='passive'
      if(subject.team)subject.hp*=.6
      sim.step(4.2)
      assert.equal(barracks.queue[0]?.code,role)
      assert.ok(sim.players[1].spent>=sim.defs[role].cost)
      sim.step(7)
      assert.ok(sim.units.some(unit=>unit.team&&unit.code===role),role)
    }
  })
}

test('Rebuilding a lost barracks comes before recruiting the replacement engineer',()=>{
  const sim=match()
  const [,tank]=seed(sim,[base,['02',1,217,-84],['B10',1,227,-94],target],true)
  tank.hp*=.6
  const damaged=tank.hp
  sim.step(5)
  const barracks=sim.units.find(unit=>unit.team&&unit.code==='B9')
  assert.ok(barracks&&barracks.progress<1&&!barracks.queue.length)
  sim.step(16)
  assert.ok(barracks.progress===1&&sim.units.some(unit=>unit.team&&unit.code==='I5'))
  assert.ok(tank.hp>damaged)
})

test('Hard sends local defenders to a raided outer depot and leaves the opposite flank alone',()=>{
  const sim=match()
  const [,,depot,guard,distant,raider]=seed(sim,[base,target,['B3',1,206,-84],
    ['02',1,224,-84],['02',1,272,-84],['I1',0,194,-84]],true)
  sim.step(4.1)
  assert.ok(depot.hp<depot.maxHp)
  assert.equal(guard.target,raider)
  assert.equal(guard.task,'guard')
  assert.ok(!distant.target&&!distant.task)
})

test('Hard prioritizes exposed targets while the enemy Citadel is active',()=>{
  const sim=match()
  const [,,tank,sheltered,exposed]=seed(sim,[base,target,['01',1,0,0],['02',0,8,0],['02',0,-13,0]],true)
  sim.players[0].cooldowns.citadel=0
  assert.equal(sim.citadel(27,0),'')
  for(const unit of [tank,sheltered,exposed])unit.stance='passive'
  sim.step(2.1)
  tank.stance='hold'
  sim.step(.6)
  assert.equal(tank.lastVictim,exposed.id)
  assert.ok(exposed.hp<exposed.maxHp&&sheltered.hp===sheltered.maxHp)
})
