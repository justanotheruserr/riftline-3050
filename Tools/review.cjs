'use strict'
const assert = require('node:assert/strict')
require('./load.cjs')
const match=()=>createMatch({obstacles:[],relays:[{x:0,z:0},{x:0,z:143},{x:0,z:-143}]},'pvp',null,{factions:['US','US'],weather:true,theme:'desert',logistics:true})
const unit=(game,id)=>game.units.find(unit=>unit.id===id)
const snapshot=game=>JSON.parse(JSON.stringify(game.snapshot()))
const restore=game=>{const copy=match();copy.restore(snapshot(game));return copy}
const step=(game,n)=>{for(let i=0;i<n;i++)game.step(.05)}
const scenarios={
  save(){
    const game=match(), soldier=unit(game,7), enemy=unit(game,19)
    soldier.x=0;soldier.z=0
    enemy.x=8;enemy.z=0;enemy.hp=1
    assert.equal(game.orders({action:'plan',delay:50,groups:[{ids:[19],points:[{x:90,z:0}]},{ids:[20],points:[{x:90,z:0}]}]},1),'')
    game.order([soldier],8,0,enemy)
    step(game,1)
    assert(!unit(game,19))
    const copy=restore(game)
    step(game,20);step(copy,20)
    assert.equal(game.plans(1).length,1)
    assert.deepEqual(copy.plans(1),game.plans(1))
    assert.equal(soldier.x,unit(copy,7).x)
    assert.equal(soldier.z,unit(copy,7).z)
  },
  formation(){
    const game=match(), left=unit(game,7), right=unit(game,8)
    assert.equal(game.orders({action:'plan',groups:[{ids:[7],points:[{x:-320,z:160},{x:-249,z:189}]},{ids:[8],points:[{x:-467,z:180},{x:-500,z:200}]}]}),'')
    assert.equal(game.orders({action:'set',ids:[7,8],formation:'column'}),'')
    assert.equal(left.goal.x,-320)
    assert.equal(right.goal.x,-467)
  },
  legacyFlight(){
    const game=match(), data=snapshot(game)
    const air=data.troops.find(u=>u.id===12)
    Object.assign(air,{parked:true,returning:false,ammo:0,maxAmmo:12,pad:10,alt:.18,
      resume:{p:{x:air.x+30,z:air.z}}})
    delete air.rank
    delete air.xp
    delete data.players[0].tech.academy
    data.players[0].airCap=2
    game.restore(data)
    const active=unit(game,12)
    assert(active.alt>2)
    assert.equal(active.rank,0)
    assert.equal(active.xp,0)
    assert.equal(game.players[0].tech.academy,false)
    assert(!('ammo' in active || 'parked' in active || 'airCap' in game.players[0]))
    step(game,160)
    assert(Math.abs(active.x-air.resume.p.x)<.2)
    assert.equal(game.orders({action:'plan',groups:[{ids:[12],points:[{x:air.x,z:air.z}]}]}),'')
    step(game,160)
    assert.equal(game.plans().length,0)
    assert(Math.abs(active.x-air.x)<.2)
  },
  passive(){
    const game=match(), assassin=unit(game,10), enemy=unit(game,21)
    assassin.x=0;assassin.z=0
    enemy.x=12;enemy.z=0
    game.order([assassin],50,0,null,true)
    step(game,1)
    assert(assassin.hunt)
    assert.equal(game.orders({action:'set',ids:[10],stance:'passive'}),'')
    step(game,32)
    assert.equal(enemy.hp,enemy.maxHp)
  }
}
for(const [name,test] of Object.entries(scenarios)){
  try { test();console.log(name,'passed') }
  catch(err){console.error(name,err);process.exitCode=1}
}
