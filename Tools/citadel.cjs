'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')
const save=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' vs '+expected)
const count=(sim,type)=>sim.events.filter(event=>event.type===type).length
function arena(rows){
  const sim=fresh()
  const units=seed(sim,rows,true)
  sim.stop(units)
  for(const unit of units)unit.stance='passive'
  return sim
}

test('Citadel charges once, lands after two seconds, lasts 45, and upgrades the next deployment only',()=>{
  const sim=fresh(),player=sim.players[0]
  for(const x of [NaN,Infinity,321,null,'3'])assert.ok(sim.citadel(x,0))
  player.credits=1199
  assert.match(sim.citadel(0,0),/credits/)
  assert.equal(player.spent,0)
  player.credits=1200
  assert.equal(sim.citadel(320,-216),'')
  assert.ok(sim.citadel(0,0))
  assert.equal(player.spent,1200)
  assert.equal(player.credits,0)
  assert.equal(player.cooldowns.citadel,150)
  assert.deepEqual(player.citadel,{x:320,z:-216,hp:6000,maxHp:6000,arrives:2,expires:47})
  assert.equal(count(sim,'citadelDrop'),1)
  player.tech.lattice=true
  sim.step(1.95)
  assert.equal(count(sim,'citadelReady'),0)
  const restored=fresh()
  restored.restore(save(sim))
  for(const game of [sim,restored]){
    game.step(.05)
    assert.equal(count(game,'citadelReady'),1)
    game.step(44.95)
    assert.equal(game.players[0].citadel.hp,6000)
    game.step(.05)
    assert.equal(game.players[0].citadel,null)
    assert.equal(count(game,'citadelDown'),1)
    assert.ok(game.canCitadel(0,0))
    game.step(102.95)
    game.players[0].credits=2000
    assert.equal(game.canCitadel(0,0),'Citadel recharging')
    game.step(.05)
    assert.equal(game.citadel(-70,-70),'')
    assert.equal(game.players[0].citadel.hp,9000)
    assert.equal(game.players[0].citadel.maxHp,9000)
    assert.equal(game.players[0].spent,2400)
  }
  assert.deepEqual(save(restored),save(sim))
})

test('Citadel catches direct hits at the perimeter ahead of mobile guards and blocks all splash',()=>{
  const sim=arena([['03',1,25,0],['02',0,3,0],['I1',0,5,0],['05B',0,0,-2],['05D',0,0,3]])
  const [enemy,tank,rifle,guard,projector]=sim.units
  sim.citadel(0,0)
  sim.step(2)
  sim.order([enemy],tank.x,tank.z,tank)
  sim.step(.05)
  assert.equal(count(sim,'citadelHit'),1)
  assert.equal(count(sim,'intercept')+count(sim,'shield')+count(sim,'hit'),0)
  assert.equal(tank.hp,tank.maxHp)
  assert.equal(rifle.hp,rifle.maxHp)
  assert.equal(guard.ability+projector.ability,0)
  const shot=sim.events.find(event=>event.type==='fire')
  assert.ok(shot.blocked)
  assert.deepEqual(shot.citadelHit,{x:22,z:0})
  assert.deepEqual(shot.to,shot.citadelHit)
  close(sim.players[0].citadel.hp,6000-94*.86)
  assert.equal(enemy.xp,0)
})

test('a beam that breaks the barrier does not spill through, while the next beam can hit',()=>{
  const sim=arena([['B5',1,-11,0],['I1',0,0,0],['B12',1,-70,0]])
  const [laser,rifle]=sim.units
  sim.citadel(0,0)
  sim.step(2)
  sim.players[0].citadel.hp=1
  laser.stance='auto'
  sim.step(.05)
  assert.equal(rifle.hp,rifle.maxHp)
  assert.equal(sim.players[0].citadel,null)
  const hit=sim.events.find(event=>event.type==='citadelHit')
  assert.deepEqual(hit.to,{x:0,z:0})
  assert.equal(hit.absorbed,1)
  assert.equal(count(sim,'citadelDown'),1)
  sim.step(.6)
  assert.ok(rifle.hp<rifle.maxHp)
  assert.equal(count(sim,'citadelHit'),1)
})

test('overlapping domes protect their own side including aircraft and structures, never enemy units',()=>{
  const sim=arena([['11',0,-12,0],['11',1,12,0],['B3',1,-3,0]])
  const [first,second,building]=sim.units
  for(const team of [0,1])assert.equal(sim.citadel(0,0,team),'')
  sim.step(2)
  sim.order([first],building.x,building.z,building)
  sim.order([second],first.x,first.z,first)
  sim.step(.05)
  assert.equal(building.hp,building.maxHp)
  assert.equal(first.shield,first.maxShield)
  assert.equal(count(sim,'citadelHit'),6)
  close(sim.players[0].citadel.hp,6000-3*54*.49)
  close(sim.players[1].citadel.hp,6000-3*54*1.22)
  const resumed=fresh()
  resumed.restore(save(sim))
  for(const game of [sim,resumed])game.step(2)
  assert.deepEqual(save(resumed),save(sim))
})

test('splash from an unprotected target is caught separately, including at the edge',()=>{
  const sim=arena([['03',1,42,0],['I1',0,24,0],['I2',0,22,0]])
  const [enemy,outside,edge]=sim.units
  sim.citadel(0,0)
  sim.step(2)
  sim.order([enemy],outside.x,outside.z,outside)
  sim.step(.05)
  assert.ok(outside.hp<outside.maxHp)
  assert.equal(edge.hp,edge.maxHp)
  assert.equal(count(sim,'citadelHit'),1)
  assert.equal(sim.events.find(event=>event.type==='fire').citadelHit,undefined)
})

test('the dome is inactive during descent and cannot stop an orbital strike',()=>{
  const sim=arena([['11',1,0,0],['B3',1,6,0],['B7',0,-80,0],['B1',0,-100,0],['09',0,-16,0]])
  const [ship,depot,,,fighter]=sim.units
  sim.step(22)
  sim.strike(0,0)
  sim.citadel(0,0,1)
  fighter.stance='auto'
  sim.step(.05)
  assert.ok(ship.shield<ship.maxShield)
  fighter.stance='passive'
  sim.step(5.95)
  assert.equal(ship.hp,0)
  assert.equal(depot.hp,depot.maxHp-480)
  assert.equal(sim.players[1].citadel.hp,6000)
})

test('Deep Scan affects powered radar sight only, including actual contacts',()=>{
  const sim=arena([['B6',0,0,0],['B12',0,0,40],['I1',1,99,0],['I1',0,-30,0]])
  const [radar,,contact,rifle]=sim.units
  sim.step(.05)
  const sight=sim.sight(rifle)
  assert.equal(sim.sight(radar),84)
  assert.equal(sim.visible(contact),false)
  sim.players[0].tech.deepScan=true
  close(sim.sight(radar),109.2)
  assert.equal(sim.visible(contact),true)
  assert.equal(sim.sight(rifle),sight)
  radar.jammed=2
  assert.equal(sim.visible(contact),false)
  radar.jammed=0
  sim.players[0].power=-1
  assert.equal(sim.visible(contact),false)
})

test('Warp cooldown scales with the distance traveled relative to the map diagonal',()=>{
  for(const [fromX,fromZ,x,z,seconds] of [
    [0,0,0,0,60],[0,0,1,1,61],[-160,-108,160,108,90],[-316,-212,320,216,120]
  ]){
    const sim=arena([['11',0,fromX,fromZ]])
    sim.players[0].tech.warp=true
    assert.equal(sim.warp(sim.units,x,z),'')
    assert.equal(sim.units[0].warpReadyAt,seconds)
  }
})

test('Warp removes only ready friendly ships from orders and preserves stats through a group jump and save',()=>{
  const sim=arena([['11',0,-100,0],['11',0,-77,0],['11',0,-65,0],['11',0,-52,0],['08',0,-34,0],['11',1,80,0]])
  const [ship,second,third,jammed,other,enemy]=sim.units
  assert.ok(sim.canWarp([ship],0,0))
  sim.players[0].tech.warp=true
  assert.ok(sim.canWarp([enemy],0,0))
  assert.ok(sim.canWarp([ship],321,0))
  assert.ok(sim.canWarp([other],0,0))
  jammed.jammed=8
  Object.assign(ship,{hp:815,shield:185,recharge:6,xp:250,rank:2})
  const ids=[ship.id,second.id,third.id,other.id]
  assert.equal(sim.orders({action:'plan',groups:[{ids,points:[{x:-170,z:40}]}]}),'')
  assert.ok(ship.march)
  const points=sim.warpPoints(sim.units,320,216)
  assert.equal(points.length,3)
  assert.equal(sim.warp(sim.units,320,216),'')
  for(const [index,unit] of [ship,second,third].entries()){
    const length=Math.hypot(points[index].x-unit.x,points[index].z-unit.z)
    assert.equal(unit.warpReadyAt,60+Math.ceil(60*length/Math.hypot(640,432)))
  }
  assert.equal(ship.path.length,0)
  assert.equal(ship.march,null)
  assert.deepEqual(sim.plans()[0].groups[0].ids,[other.id])
  assert.equal(count(sim,'warpCharge'),3)
  assert.equal(sim.events.find(event=>event.type==='warpCharge').to.x,-100)
  assert.ok(!jammed.warp&&!enemy.warp&&!other.warp)
  assert.ok(sim.warp([ship],0,0))
  sim.step(1.55)
  assert.equal(ship.x,-100)
  const restored=fresh()
  restored.restore(save(sim))
  for(const game of [sim,restored]){
    game.step(.05)
    assert.equal(count(game,'warpArrive'),3)
    const arrivals=game.units.slice(0,3)
    for(const [index,unit] of arrivals.entries()){
      assert.deepEqual({x:unit.x,z:unit.z},points[index])
      assert.ok(unit.x+unit.r<=320&&unit.z+unit.r<=216)
      for(const peer of arrivals)if(unit!==peer)assert.ok(Math.hypot(unit.x-peer.x,unit.z-peer.z)>=10)
    }
  }
  assert.deepEqual(save(sim),save(restored))
  assert.deepEqual([ship.hp,ship.shield,ship.xp,ship.rank],[815,185,250,2])
  const recovering=fresh()
  recovering.restore(save(sim))
  recovering.step(.9)
  assert.equal(count(recovering,'warpArrive'),0)
  assert.equal(count(recovering,'warpReady'),3)
  assert.ok(recovering.canWarp([recovering.units[0]],0,0))
  recovering.step(ship.warpReadyAt-2.55)
  assert.ok(recovering.canWarp([recovering.units[0]],0,0))
  recovering.step(.05)
  assert.equal(recovering.canWarp([recovering.units[0]],0,0),'')
})

test('Warp is vulnerable to enemy fire and cannot shoot while charging or recovering',()=>{
  const sim=arena([['11',0,0,0],['09',1,-13,0],['09',1,105,0]])
  const [ship,first,second]=sim.units
  for(const unit of sim.units)unit.stance='auto'
  sim.players[0].tech.warp=true
  assert.equal(sim.warp([ship],100,0),'')
  sim.step(1.55)
  assert.ok(ship.shield<ship.maxShield&&ship.x===0)
  const before=ship.shield
  sim.step(.9)
  assert.equal(ship.x,100)
  assert.ok(ship.shield<before)
  assert.equal(first.hp+second.hp,first.maxHp+second.maxHp)
  sim.step(.1)
  assert.ok(second.hp<second.maxHp)
  assert.equal(ship.warp,null)
})

test('invalid ability saves are rejected and old matches gain locked tier V projects',()=>{
  const sim=arena([['11',0,0,0]])
  sim.players[0].tech.warp=true
  sim.warp(sim.units,120,30)
  sim.citadel(-80,0)
  const invalid=save(sim)
  invalid.players[0].citadel.hp=7000
  assert.throws(()=>fresh().restore(invalid),/Citadel/)
  const badJump=save(sim)
  badJump.troops[0].warp.z=600
  assert.throws(()=>fresh().restore(badJump),/warp/)
  const legacy=save(fresh())
  for(const player of legacy.players){
    delete player.citadel
    delete player.cooldowns.citadel
    for(const code of ['warp','deepScan','lattice'])delete player.tech[code]
  }
  const copy=fresh()
  copy.restore(legacy)
  for(const player of copy.players){
    assert.equal(player.citadel,null)
    assert.equal(player.cooldowns.citadel,0)
    assert.equal(player.tech.warp||player.tech.deepScan||player.tech.lattice,false)
  }
})

test('the guest network view routes special abilities to the right team and remaps ability effects',async()=>{
  const source=require('node:fs').readFileSync(require.resolve('../RTS/net.js'),'utf8')
  for(const mode of ['versus','coop']){
    const elements={},element=()=>({options:[],value:'',setAttribute(){},close(){}})
    const byId=id=>elements[id]??=element()
    const document={getElementById:byId,createElement:element,body:{append(){}}}
    let room,sync
    const reply={theme:'grass',sides:['US','RU'],rules:{mode,enemy:'JP',difficulty:'normal'},
      tick:0,left:null,verified:0,commands:[]}
    const fetch=async(url,{body})=>{
      const request=JSON.parse(body)
      if(request.commands?.length){
        reply.tick++
        reply.commands=request.commands.map(command=>[reply.tick,1,command])
      }
      return {ok:true,json:async()=>request.action==='join'?{code:'TEST01',token:'guest'}:reply}
    }
    const setup=require('node:vm').runInNewContext(source+'\nsetupNetwork',{
      createMatch,FIELD,document,fetch,performance,AbortController,
      window:{addEventListener(){}},location:{protocol:'http:'},requestAnimationFrame:callback=>callback(),
      clearTimeout(){},setTimeout(callback,delay){if(delay<=50)sync=callback}
    })
    const network=setup({options:()=>({}),log(){},launch:joined=>{
      room=joined
      network.connect({obstacles:[],relays:[]},room)
    }})
    byId('lanJoin').onsubmit({preventDefault(){}})
    await new Promise(resolve=>setImmediate(resolve))
    const {base,view,team}=room
    assert.equal(team,mode==='coop'?0:1)
    const player=base.players[team]
    player.credits=9000
    Object.assign(player.tech,{heavy:true,warp:true,lattice:true})
    assert.equal(base.buy('11',team,room.commander),'')
    base.step(40)
    room.refresh()
    const ship=view.units.find(unit=>unit.code==='11'&&!unit.team)
    assert.ok(ship)
    assert.equal(view.unitInfo('11',undefined,ship).faction,'RU')
    assert.equal(view.unitInfo('02').maxHp,368)
    assert.equal(view.unitInfo('B1',null,view.units.find(unit=>unit.code==='B1'&&unit.team)),null)
    const spent=player.spent
    assert.equal(view.citadel(0,0),'')
    assert.equal(view.warp([ship],0,0),'')
    assert.equal(player.spent,spent)
    await sync()
    assert.equal(player.spent,spent+1200)
    assert.equal(player.citadel.maxHp,9000)
    assert.equal(base.players[1-team].citadel,null)
    assert.ok(ship.warp)
    const checkSide=type=>assert.equal(view.events.find(event=>event.type===type).from.team,0)
    checkSide('citadelDrop')
    checkSide('warpCharge')
    base.step(2)
    room.refresh()
    checkSide('citadelReady')
    checkSide('warpArrive')
    assert.equal(ship.x,0)
    const attacker=base.units.find(unit=>unit.team!==team&&unit.code==='I2')
    Object.assign(attacker,{x:12,z:0,cooldown:0,stance:'auto'})
    base.stop([attacker])
    player.citadel.hp=1
    base.step(.05)
    room.refresh()
    checkSide('citadelHit')
    checkSide('citadelDown')
    const shot=view.events.find(event=>event.type==='fire'&&event.citadelHit)
    assert.equal(shot.from.team,1)
    assert.equal(shot.to.x,0)
    assert.equal(shot.citadelHit.z,0)
    const controls={x:0,z:0,heading:0,pitch:0,target:attacker.id,fire:true}
    const foe=view.units.find(unit=>unit.id===attacker.id)
    assert.ok(view.direct(foe,controls))
    assert.ok(view.direct(ship,controls))
    base.units.find(unit=>unit.id===ship.id).stance='passive'
    base.step(.5)
    room.refresh()
    assert.equal(view.directTarget(ship,foe),'')
    assert.equal(view.direct(ship,controls),'')
    assert.equal(view.direct(ship,{...controls,fire:false,target:null}),'')
    assert.equal(room.pending.length,2)
    await sync()
    assert.ok(attacker.hp<attacker.maxHp)
    assert.equal(ship.direct.fire,false)
    if(mode==='coop'){
      const escort=view.units.find(unit=>unit.commander===1&&unit.code==='08')
      const ids=[ship.id,escort.id],point={x:50,z:30}
      const fromHost=async command=>{
        reply.commands=[[++reply.tick,0,command]]
        await sync()
        assert.ok(ship.direct,'host '+command.op+' interrupted the guest pilot')
        assert.equal(ship.goal,null)
      }
      await fromHost({op:'order',ids,...point})
      assert.ok(escort.goal)
      await fromHost({op:'stop',ids})
      assert.equal(escort.goal,null)
      await fromHost({op:'orders',action:'set',ids,stance:'hold'})
      assert.equal(ship.stance,'passive')
      assert.equal(escort.stance,'hold')
      await fromHost({op:'orders',action:'plan',groups:ids.map(id=>({ids:[id],points:[point]}))})
      assert.deepEqual(view.plans()[0].groups.map(group=>group.ids),[[escort.id]])
      await fromHost({op:'orders',action:'append',ids,point:{x:75,z:35}})
      assert.equal(view.plans()[0].groups[0].points.length,2)
      base.units.find(unit=>unit.id===ship.id).warpReadyAt=0
      await fromHost({op:'warp',ids:[ship.id],...point})
      assert.ok(!ship.warp)
    }
    assert.equal(view.direct(ship,null),'')
    await sync()
    assert.equal(ship.direct,null)
    if(mode==='coop'){
      const partner=view.units.find(unit=>unit.commander===0&&unit.code==='08')
      assert.ok(view.direct(partner,controls))
      reply.commands=[[++reply.tick,0,{op:'direct',ids:[partner.id],input:controls}],
        [reply.tick,0,{op:'order',ids:[ship.id],x:50,z:30}]]
      await sync()
      assert.ok(ship.goal,'host can command the ship after the guest leaves Pilot')
      assert.match(view.stop([partner]),/pilot/i)
      assert.equal(view.stop([partner,ship]),'')
      await sync()
      assert.ok(partner.direct)
      assert.equal(ship.goal,null)
      room.solo=true
      assert.equal(view.stop([partner]),'')
      assert.equal(partner.direct,null)
      assert.equal(view.direct(partner,controls),'')
      assert.ok(partner.direct)
    }
  }
})
