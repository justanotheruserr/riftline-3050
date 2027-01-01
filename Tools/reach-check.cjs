'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {defs,fresh,seed}=require('./fixtures.cjs')

const armed=Object.values(defs).filter(def=>def.damage>0)
const input=target=>({x:0,z:0,heading:0,pitch:0,fire:true,target:target.id})
const near=(value,want,label)=>assert.ok(Math.abs(value-want)<1e-6,label+' '+value+' vs '+want)
function power(team,radar=true){
  const side=team?1:-1
  const rows=[['B12',team,side*115,0]]
  if(radar)rows.push(['B6',team,side*112,14])
  return rows
}

for(const [name,optics,radar] of [['base',false,false],['optics',true,false],['radar',false,true],['all projects',true,true]]){
  test(name+' reaches the card boundary in automatic and first-person play',()=>{
    for(const def of armed)for(const pilot of def.speed?[false,true]:[false]){
      const sim=fresh(),code=def.code
      const [unit,target]=seed(sim,[[code,0,0,0],['01',1,64,0],...power(0,radar)],true)
      const player=sim.players[0]
      if(optics&&radar)for(const key of sim.research)player.tech[key]=true
      else player.tech.optics=optics
      target.stance='passive'
      sim.stop([unit,target])
      sim.step(.05)
      assert.equal(player.radar,radar)
      const card=sim.unitInfo(code,null,unit)
      near(card.range,def.range*(optics?1.15:1)*(radar?1.08:1),code)
      assert.ok(card.sight>=card.range,code)
      const edge=card.range+target.r
      target.x=edge+.01
      if(pilot){
        assert.ok(sim.directTarget(unit,target),code)
        assert.equal(sim.direct(unit,input(target)),'')
      }
      sim.step(.05)
      assert.equal(target.hp,target.maxHp,code)
      target.x=edge-.01
      sim.step(.05)
      if(pilot)assert.equal(sim.directTarget(unit,target),'',code)
      assert.ok(target.hp<target.maxHp,code)
    }
  })
}

test('both unupgraded towers get first contact against every compatible fully upgraded mobile class',()=>{
  for(const tower of ['B4','B5'])for(const def of armed){
    if(!def.speed||tower==='B5'&&def.air)continue
    const sim=fresh(),gap=defs[tower].range+def.r-.01
    const [gun,unit]=seed(sim,[[tower,0,0,0],[def.code,1,gap,0],...power(0,false),...power(1)],true)
    for(const key of sim.research)sim.players[1].tech[key]=true
    Object.assign(unit,{xp:UNIT_RANKS.at(-1).xp,rank:UNIT_RANKS.length-1})
    sim.stop([unit])
    sim.step(.05)
    assert.ok(sim.players[1].radar&&!sim.players[0].radar)
    assert.ok(gap>unitReach(def,sim.players[1])+gun.r)
    assert.equal(gun.lastVictim,unit.id,def.code)
    assert.equal(unit.lastShot,undefined,def.code)
    assert.equal(gun.hp,gun.maxHp,def.code)
  }
})

test('radar loss removes its bonus from both the card and live fire',()=>{
  const sim=fresh()
  const [unit,target,generator,radar]=seed(sim,[['03',0,0,0],['02',1,36,0],...power(0)],true)
  sim.players[0].tech.optics=true
  target.stance='passive'
  sim.stop([unit,target])
  sim.step(.05)
  assert.ok(target.hp<target.maxHp)
  for(const offline of ['jam','power']){
    radar.jammed=offline==='jam'?2:0
    generator.progress=offline==='power'?.2:1
    unit.cooldown=0
    const hp=target.hp
    sim.step(.05)
    assert.equal(sim.players[0].radar,false)
    near(sim.unitInfo('03',null,unit).range,29*1.15,offline)
    assert.equal(target.hp,hp)
    assert.match(sim.directTarget(unit,target),/range/)
  }
})

test('repair and disruption radii stay fixed under optics and radar',()=>{
  for(const code of ['I5','05F','05C','B13'])for(const pilot of code==='I5'?[true,false]:[false]){
    const sim=fresh(),jam=code==='05C',distance=code==='I5'?8:12
    const [unit,target]=seed(sim,[[code,0,0,0],['01',jam?1:0,distance+defs['01'].r+.01,0],...power(0)],true)
    sim.players[0].tech.optics=true
    unit.stance=target.stance='passive'
    target.hp-=70
    const hp=target.hp
    if(pilot)assert.equal(sim.direct(unit,input(target)),'')
    sim.step(.05)
    assert.equal(target.hp,hp)
    assert.equal(target.jammed,0)
    const card=sim.unitInfo(code,null,unit)
    assert.equal(card.supportRange??card.range,distance)
    target.x-=.02
    unit.ability=0
    sim.step(.05)
    assert.ok(jam?target.jammed>0:target.hp>hp,code)
  }
})

test('long-range initiative follows effective sight and the assassin can pursue a spotted upgraded sniper',()=>{
  const sim=fresh()
  const [gun,target]=seed(sim,[['03',0,0,0],['02',1,33,0]],true)
  gun.stance='aggressive'
  target.stance='passive'
  sim.step(1)
  assert.ok(gun.x>0)
  assert.equal(gun.lastVictim,target.id)
  const fight=fresh()
  const [assassin,sniper,,radar]=seed(fight,[['I4',0,0,0],['I3',1,26,0],...power(0),...power(1)],true)
  radar.x=-40
  fight.players[1].tech.optics=true
  fight.stop([sniper])
  fight.step(.1)
  assert.equal(sniper.lastVictim,assassin.id)
  assert.equal(assassin.hunt.id,sniper.id)
  fight.step(4)
  assert.equal(sniper.hp,0)
  assert.ok(assassin.hp>0)
})
