'use strict'
const assert=require('node:assert/strict')
require('./load.cjs')
require('../RTS/atlas.js')
require('../RTS/world-sim.js')

const recipe={layout:'delta',seed:3050,scale:4}
const base=Atlas.generate(recipe)
function start(atlas=base,weather=false,difficulty='pvp'){
  assert.equal(atlas.validation.ok,true)
  const {halfX,halfZ,baseX,baseZ,spec,obstacles,relays}=atlas
  window.FIELD={halfX,halfZ,baseX,baseZ,scale:spec.scale,atlas}
  return createMatch({atlas,obstacles,relays},difficulty,null,{theme:atlas.layout.theme,weather,factions:['US','US']})
}
const snapshot=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const unit=(sim,code,team=0)=>sim.units.find(agent=>agent.code===code&&agent.team===team)
const close=(value,expected)=>assert(Math.abs(value-expected)<1e-6,value+' differs from '+expected)
function place(agent,point,offset=0){
  Object.assign(agent,{x:point.x+offset,z:point.z,stance:'passive'})
  return agent
}
const cells={}
for(let index=0;index<base.cols*base.rows;index++){
  const {x,z}=base.pos(index)
  if(Math.abs(x)>165||Math.abs(z)>150)continue
  cells[base.kind(x,z)]??={x,z}
}
function cruisingSpeed(sim,agent,point){
  sim.order([agent],point.x+4,point.z)
  sim.step(.24)
  const startX=agent.x
  sim.step(.08)
  assert.equal(base.kind(agent.x,agent.z),base.kind(point.x,point.z))
  return (agent.x-startX)/(.08*sim.defs[agent.code].speed)
}
function speed(kind,code,storm=false){
  const sim=start(base,storm)
  if(storm)sim.step(90)
  const point=cells[kind],agent=place(unit(sim,code),point)
  return cruisingSpeed(sim,agent,point)
}
close(speed('road','02'),1.32)
close(speed('forest','02'),.56)
close(speed('forest','I1'),.87)
close(speed('shallow','02',true),.44/1.36)
{
  const sim=start(),scout=unit(sim,'I1')
  const field=sim.sight(place(scout,cells.plain))
  assert(sim.sight(place(scout,cells.highland))>field)
  assert(sim.sight(place(scout,cells.forest))<field)
  assert.match(sim.checkBuild('B3',cells.water.x,cells.water.z),/terrain/)
  const vehicle=unit(sim,'02')
  place(vehicle,cells.water)
  sim.step(.08)
  assert(base.passable(vehicle.x,vehicle.z,vehicle.r))
}
function received(kind){
  const sim=start(),point=cells[kind]
  const target=place(unit(sim,'I1'),point)
  const attacker=place(unit(sim,'I1',1),point,3)
  attacker.stance='hold'
  sim.step(.08)
  return target.maxHp-target.hp
}
assert(received('plain')>0)
close(received('forest'),.83*received('plain'))
console.log('Ground profiles, storm crossing, elevation, cover, building and collision checks passed.')

{
  const atlas=Atlas.generate({...recipe,day:'cycle',triggers:[
    {at:15,action:'storm'},{at:5,action:'grant'},{at:5,action:'message',text:'Rising water'},
    {at:25,action:'storm'},{at:85,action:'storm'}
  ]})
  const sim=start(atlas,true)
  const daySight=sim.sight(unit(sim,'I1'))
  assert.equal(sim.weather.remaining,15)
  sim.step(5)
  for(const player of sim.players)close(player.credits,2500+5*15+200)
  assert.match(sim.environment.message,/Rising water/)
  sim.step(10)
  assert.equal(sim.weather.active,true)
  assert.equal(sim.weather.remaining,35)
  const copy=start(atlas)
  copy.restore(snapshot(sim))
  sim.step(70)
  copy.step(70)
  assert.deepEqual(snapshot(copy),snapshot(sim))
  assert.equal(sim.weather.remaining,35)
  sim.step(35)
  assert.equal(sim.weather.active,false)
  assert.equal(sim.weather.remaining,90)
  close(sim.environment.night,1)
  close(sim.sight(unit(sim,'I1')),daySight*.82)
  const disabled=start(atlas,false)
  disabled.step(95)
  assert.equal(disabled.weather.active,false)
  assert.equal(disabled.weather.remaining,0)
  assert.throws(()=>start().restore(snapshot(sim)),/battlefield/)
  const seeded=seed=>start(Atlas.generate({...recipe,volatility:'seeded',seed}),true).weather.remaining
  assert.equal(seeded(3050),seeded(3050))
  assert.notEqual(seeded(3050),seeded(3051))
}
console.log('Forecast overlap, disabled fronts, deterministic seeds, day cycle and one-shot events passed.')

{
  const atlas=Atlas.generate({...recipe,resources:1.5})
  const sim=start(atlas),player=sim.players[0],initial=player.power
  const [exchange,power,,repair]=sim.relays
  place(unit(sim,'I1'),exchange)
  place(unit(sim,'I2'),power)
  const vehicle=place(unit(sim,'02'),repair)
  sim.step(6.1)
  assert.equal(sim.statsByTeam[0].captures,3)
  assert.equal(player.power,initial+6)
  close(player.income,15+(9+7+7)*1.5)
  vehicle.hp-=100
  sim.step(1)
  close(vehicle.hp,vehicle.maxHp-94)
  place(unit(sim,'I1',1),power,3)
  place(unit(sim,'I2',1),repair,3)
  sim.step(.08)
  assert.equal(player.power,initial)
  const hp=vehicle.hp
  sim.step(1)
  close(vehicle.hp,hp)
  close(player.income,15+9*1.5)
  const reserve=exchange.reserve,credits=player.credits
  sim.step(95)
  close(exchange.reserve,0)
  close(player.credits-credits,(15+7*1.5)*95+reserve*1.5)
  close(exchange.rate,7*1.5)
  place(unit(sim,'I1'),cells.plain)
  place(unit(sim,'I3',1),exchange)
  sim.step(6.1)
  assert.equal(exchange.owner,-1)
  place(unit(sim,'I3',1),cells.highland)
  sim.step(5)
  assert(exchange.reserve>=5&&exchange.reserve<5.2)
}
console.log('Power, workshop, contested suspension, scaled income, depletion and regeneration passed.')

{
  const sim=start()
  assert.equal(sim.build('B7',-base.baseX-14,base.baseZ-14),'')
  sim.step(43)
  const point=cells.road
  const vehicle=place(unit(sim,'02',1),point)
  assert.equal(sim.strike(point.x,point.z),'')
  sim.step(orbitalRules.warning)
  assert.equal(vehicle.hp,0)
  const scar=sim.environment.scars[0]
  assert.equal(scar.level,3)
  assert.equal(scar.salvage,12)
  const traveler=place(unit(sim,'02'),point)
  const player=sim.players[0],credits=player.credits,bounty=scar.salvage
  close(cruisingSpeed(sim,traveler,point),1.32/1.51)
  sim.step(.68)
  close(player.credits-credits,player.income+bounty)
  assert.equal(scar.salvage,0)
  place(unit(sim,'I5'),point,-1)
  sim.step(3)
  const saved=snapshot(sim),copy=start()
  copy.restore(saved)
  sim.step(2.1)
  copy.step(2.1)
  assert.equal(scar.level,2)
  assert.deepEqual(snapshot(copy),snapshot(sim))
  sim.step(10)
  assert.equal(sim.environment.scars.length,0)
  saved.environment.scars[0].level=4
  assert.throws(()=>start().restore(saved),/battlefield/)
}
console.log('Persistent damage, salvage, movement cost, saved engineer progress and invalid state rejection passed.')

{
  const sim=start(base,true,'normal')
  sim.step(40)
  assert.equal(Object.keys(sim.snapshot().brain.intel).length,0)
  assert(sim.units.some(agent=>agent.team===1&&agent.task==='relay'))
  sim.step(65)
  assert(sim.statsByTeam[1].captures>0)
  for(const agent of sim.units)if(!agent.air&&!agent.building)assert(base.passable(agent.x,agent.z,agent.r))
}
console.log('AI patrol and capture on live terrain with restricted opening intelligence passed.')
