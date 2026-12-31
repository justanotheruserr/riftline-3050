'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed,defs}=require('./fixtures.cjs')
const input=values=>({x:0,z:0,heading:0,pitch:0,fire:false,target:null,...values})
const count=(sim,type)=>sim.events.filter(event=>event.type===type).length
function arena(rows,obstacles=[]){
  const sim=createMatch({relays:[],obstacles},'pvp')
  seed(sim,rows,true)
  sim.stop(sim.units)
  for(const unit of sim.units)unit.stance='passive'
  return sim
}
function steer(sim,unit,values,ticks){
  for(let index=0;index<ticks;index++){
    if(index%2===0)assert.equal(sim.direct(unit,input(values)),'')
    sim.step(.05)
  }
}
const mobile=Object.values(defs).filter(def=>def.speed>0)
assert.equal(mobile.length,21)
for(const {code,banks,speed} of mobile){
  test(code+' moves and uses only its aimed action on the held trigger',()=>{
    const action=code==='I6'?'heal':code==='I5'?'repair':'fire'
    const support=action!=='fire'
    const sim=arena([[code,0,0,0],[code==='I6'?'I1':'B1',support?0:1,7,0]])
    const [unit,target]=sim.units
    if(support)target.hp-=60
    const hp=target.hp
    assert.equal(sim.canDirect(unit),'')
    assert.equal(sim.directTarget(unit,target),'')
    steer(sim,unit,{target:target.id},3)
    steer(sim,unit,{heading:Math.PI,target:target.id,fire:true},3)
    steer(sim,unit,{fire:true},2)
    assert.equal(target.hp,hp)
    assert.equal(count(sim,action),0)
    steer(sim,unit,{target:target.id,fire:true},4)
    assert.equal(count(sim,action),banks||1)
    assert.ok(support?target.hp>hp:target.hp<hp)
    assert.ok(unit.xp>0)
    steer(sim,unit,{x:-1},10)
    assert.ok(unit.x<-.1&&unit.x>=-speed*.5-.01)
    assert.equal(count(sim,action),banks||1)
    assert.equal(sim.direct(unit,null),'')
    assert.equal(unit.direct,null)
    assert.equal(unit.moving,false)
  })
}

test('selection and trigger checks enforce faction, class, sight, range, aim and cooldown',()=>{
  const sim=arena([['02',0,0,0],['I1',0,2,4],['08',1,8,0],['I1',1,8,4],['01',1,16,0],['B1',1,110,0]])
  const [unit,ally,air,decoy,distant,hq]=sim.units
  assert.ok(sim.canDirect(air))
  assert.ok(sim.canDirect(hq,1))
  assert.match(sim.directTarget(unit,hq),/No target/)
  assert.match(sim.directTarget(unit,air),/air/)
  assert.match(sim.directTarget(unit,ally),/Friendly/)
  assert.match(sim.directTarget(unit,distant),/range/)
  for(const target of [ally,air,distant,hq,decoy])steer(sim,unit,{target:target.id,fire:true},2)
  assert.equal(count(sim,'fire'),0)
  const heading=Math.atan2(decoy.z,decoy.x)
  steer(sim,unit,{target:decoy.id,fire:true,heading},20)
  assert.equal(count(sim,'fire'),1)
  steer(sim,unit,{target:decoy.id,fire:true,heading},11)
  assert.equal(count(sim,'fire'),2)
  assert.equal(distant.hp,distant.maxHp)
  assert.equal(ally.hp,ally.maxHp)
})

test('a direct repair follows the reticle and respects damage, field care and jamming',()=>{
  const sim=arena([['I5',0,0,0],['02',0,5,0],['11',0,6,0],['I1',0,3,-2],['02',1,6,6]])
  const [engineer,tank,ship,rifle,foe]=sim.units
  assert.ok(sim.directTarget(engineer,tank))
  for(const unit of [tank,ship,rifle,foe])unit.hp-=50
  assert.ok(sim.directTarget(engineer,rifle))
  assert.ok(sim.directTarget(engineer,foe))
  sim.players[0].tech.fieldcare=true
  engineer.jammed=.2
  steer(sim,engineer,{target:ship.id,fire:true},3)
  assert.equal(count(sim,'repair'),0)
  steer(sim,engineer,{target:ship.id,fire:true},4)
  assert.equal(count(sim,'repair'),1)
  assert.ok(Math.abs(ship.hp-ship.maxHp+50-27.3)<1e-6)
  assert.equal(tank.hp,tank.maxHp-50)
})

test('manual steering observes obstacles, map edges, diagonal pace, hull turns and reverse',()=>{
  const sim=arena([['01',0,0,0],['09',0,319,40],['I1',0,0,20]],[{x:0,z:8,r:2,kind:'rock'}])
  const [tank,jet,rifle]=sim.units
  steer(sim,tank,{z:1},2)
  assert.ok(tank.pivoting&&tank.x===0&&tank.z===0)
  steer(sim,tank,{z:1},40)
  assert.ok(tank.z>3.5&&tank.z<=8-2-tank.r)
  const forward=tank.z
  steer(sim,tank,{z:-1},10)
  assert.ok(tank.reversing&&tank.z<forward&&tank.x===0)
  steer(sim,jet,{x:1},10)
  assert.equal(jet.x,FIELD.halfX-jet.r)
  steer(sim,rifle,{x:1,z:1},20)
  assert.ok(Math.abs(Math.hypot(rifle.x,rifle.z-20)-defs.I1.speed)<1e-6)
})

test('control detaches one planned member, switches pilots and expires on missing input',()=>{
  const sim=arena([['02',0,0,0],['07',0,10,0]])
  const [first,second]=sim.units
  assert.equal(sim.orders({action:'plan',delay:5,groups:[{ids:[first.id,second.id],points:[{x:40,z:40}]}]}),'')
  assert.equal(sim.direct(first,input({x:1})),'')
  assert.deepEqual(sim.plans()[0].groups[0].ids,[second.id])
  steer(sim,second,{x:1},2)
  assert.equal(first.direct,null)
  assert.equal(sim.plans().length,0)
  const restored=fresh()
  restored.restore(JSON.parse(JSON.stringify(sim.snapshot())))
  for(const game of [sim,restored]){
    game.step(.5)
    assert.equal(game.units[1].direct,null)
    const at=game.units[1].x
    game.step(.5)
    assert.equal(game.units[1].x,at)
  }
  assert.equal(second.x,restored.units[1].x)
  steer(sim,first,{x:1},2)
  sim.order([first],-45,0)
  assert.equal(first.direct,null)
  assert.ok(first.path.length)
})

test('co-op protects the other commander and simultaneous pilots keep their own inputs',()=>{
  const sim=createMatch({relays:[],obstacles:[]},'normal',null,{factions:['US','AX'],allies:['US','JP']})
  const [host,guest]=sim.units.filter(unit=>!unit.team&&unit.code==='08')
  assert.ok(sim.direct(guest,input(),0,0))
  assert.ok(sim.direct(host,input(),0,1))
  assert.equal(sim.direct(host,input({x:1}),0,0),'')
  assert.equal(sim.direct(guest,input({x:-1}),0,1),'')
  assert.ok(sim.direct(guest,null,0,0))
  const [x1,x2]=[host.x,guest.x]
  sim.step(.1)
  assert.ok(host.x>x1&&guest.x<x2)
  assert.equal(sim.direct(host,input({z:1}),0,1,true),'')
  assert.equal(host.direct.z,1)
})

test('invalid controls and warping units cannot take over a unit or change its position',()=>{
  const sim=arena([['11',0,0,0]])
  const [ship]=sim.units
  for(const invalid of [{x:4},{z:Infinity},{heading:NaN},{pitch:'2'},{fire:1},{target:1.2}]){
    assert.ok(sim.direct(ship,input(invalid)))
  }
  assert.equal(ship.direct,undefined)
  sim.players[0].tech.warp=true
  steer(sim,ship,{x:1},1)
  assert.equal(sim.warp([ship],200,0),'')
  assert.equal(ship.direct,null)
  assert.match(sim.direct(ship,input({x:-1})),/Warp/)
  sim.step(1.6)
  assert.equal(ship.x,200)
})

test('a same-tick press and release fires once and a late exit preserves a replacement order',()=>{
  const sim=arena([['I1',0,0,0],['02',1,6,0]])
  const [unit,target]=sim.units
  sim.direct(unit,input({fire:true,target:target.id}))
  sim.direct(unit,input({fire:false,target:null}))
  steer(sim,unit,{},18)
  assert.equal(count(sim,'fire'),1)
  assert.equal(sim.order([unit],-22,0),'')
  assert.equal(sim.direct(unit,null),'')
  assert.equal(unit.goal.x,-22)
  sim.step(.4)
  assert.ok(unit.x<0)
})
