'use strict'
const assert=require('node:assert/strict')
require('./load.cjs')
require('../RTS/atlas.js')
require('../RTS/world-sim.js')

const defaults={funds:2500,reserve:180,deposits:0,damage:true}
const baseline={layout:'delta',seed:3050}
const close=(value,expected)=>assert(Math.abs(value-expected)<1e-6,value+' differs from '+expected)
function start(atlas){
  const {halfX,halfZ,baseX,baseZ,spec,obstacles,relays}=atlas
  window.FIELD={halfX,halfZ,baseX,baseZ,scale:spec.scale,atlas}
  return createMatch({atlas,obstacles,relays},'pvp',null,{theme:atlas.layout.theme,factions:['US','US']})
}
function place(sim,code,team,point,offset=0){
  const unit=sim.units.find(item=>item.code===code&&item.team===team)
  Object.assign(unit,{x:point.x+offset,z:point.z,stance:'passive'})
  return unit
}
const save=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
const signatures=['A1-9c3fe717','A1-4bf32f11','A1-e8bc6e94','A1-6806ec06','A1-8b4d3d50','A1-d4e74ff6']
for(const scale of [4,7,10])for(const sites of [3,5]){
  const atlas=Atlas.generate({...baseline,sites,scale,custom:defaults})
  assert.equal(atlas.signature,signatures.shift())
  assert.equal(atlas.spec.custom,undefined)
  assert.equal(start(atlas).environment.deposits,undefined)
}
assert.equal(Atlas.normalize({custom:{deposits:-2,funds:'4000',reserve:500,damage:null}}).custom,undefined)
assert.deepEqual(Atlas.normalize({custom:{reserve:360,funds:0,unexpected:true}}).custom,{...defaults,reserve:360})
console.log('All six legacy delta signatures and canonical recipe defaults retained.')

let maps=0,paths=0
for(const layout of Object.keys(Atlas.layouts))for(const scale of [4,7,10])for(const sites of [3,5])for(const deposits of [2,4]){
  const atlas=Atlas.generate({layout,scale,sites,seed:3050,custom:{deposits}})
  assert(atlas.validation.ok,layout+' '+atlas.validation.errors)
  assert.equal(atlas.deposits.length,deposits)
  const sim=start(atlas)
  const blockers=Object.freeze(sim.units.filter(unit=>unit.building))
  for(const [index,point] of atlas.deposits.entries()){
    assert.deepEqual(atlas.deposits[index^1],{x:-point.x,z:-point.z})
    assert(atlas.passable(point.x,point.z,5))
    assert(atlas.relays.every(site=>Math.hypot(site.x-point.x,site.z-point.z)>=12))
    for(const vehicle of sim.units.filter(unit=>unit.code==='02')){
      const path=findRoute(vehicle,point,vehicle.r,blockers,false,atlas,sim.environment)
      const last=path[path.length-1]
      assert(last&&Math.hypot(last.x-point.x,last.z-point.z)<.01,layout+' unreachable '+index)
      paths++
    }
  }
  maps++
}
console.log(maps+' custom maps validated with '+paths+' vehicle routes from both starts.')

{
  const spec={layout:'heartland',scale:4,sites:3,seed:3050},edits=[]
  for(const site of Atlas.generate(spec).relays.slice(0,2)){
    edits.push({...site,kind:'water',r:62})
    for(let x=-68;x<=68;x+=4)edits.push({kind:'road',r:4,x:site.x+x,z:site.z})
    edits.push({...site,kind:'plain',r:9})
  }
  assert(Atlas.generate({...spec,edits}).validation.ok)
  const invalid=Atlas.generate({...spec,edits,custom:{deposits:2}})
  assert(!invalid.validation.ok)
  assert(invalid.validation.errors.some(issue=>issue.includes('deposits')))
  assert.throws(()=>start(invalid),/validation/)
}
{
  const atlas=Atlas.generate({...baseline,scale:4,custom:{funds:1500,reserve:90,deposits:4,damage:false}})
  const sim=start(atlas),[deposit]=sim.environment.deposits
  for(const player of sim.players)assert.equal(player.credits,1500)
  assert.equal(sim.relays[0].reserve,90)
  sim.step(1)
  assert.deepEqual(deposit.seen,[false,false])
  place(sim,'08',0,deposit)
  sim.step(.08)
  assert.deepEqual(deposit.seen,[true,false])
  assert.equal(deposit.amount,150)
  place(sim,'I1',0,deposit,2)
  place(sim,'I1',1,deposit,-2)
  sim.step(.08)
  assert.deepEqual(deposit.seen,[true,true])
  assert.equal(deposit.amount,150)
  const enemy=sim.units.find(unit=>unit.code==='I1'&&unit.team===1)
  enemy.x=0
  enemy.z=0
  const before=save(sim),copy=start(Atlas.generate(atlas.spec))
  copy.restore(before)
  const credits=sim.players[0].credits
  sim.step(1)
  copy.step(1)
  close(sim.players[0].credits-credits,150+sim.players[0].income)
  assert.equal(deposit.amount,0)
  assert.deepEqual(save(sim),save(copy))
  const after=save(sim)
  copy.restore(after)
  copy.step(1)
  close(copy.players[0].credits-sim.players[0].credits,sim.players[0].income)
  const malformed=structuredClone(after)
  malformed.environment.deposits[0].amount=999
  assert.throws(()=>start(atlas).restore(malformed),/deposit/)
  assert.equal(sim.build('B7',-atlas.baseX-14,atlas.baseZ-14),'')
  sim.step(43)
  const target=place(sim,'02',1,sim.environment.deposits[2])
  assert.equal(sim.strike(target.x,target.z),'')
  sim.step(orbitalRules.warning)
  assert.equal(target.hp,0)
  assert.equal(sim.environment.scars.length,0)
  sim.step(12)
  assert.equal(sim.relays[0].reserve,0)
  close(sim.relays[0].rate,7)
}
{
  const atlas=Atlas.generate({...baseline,custom:{funds:4000,reserve:360}})
  const sim=start(atlas)
  assert.deepEqual(sim.players.map(player=>player.credits),[4000,4000])
  sim.step(1)
  assert.equal(sim.relays[0].reserve,360)
  const copy=start(atlas)
  copy.restore(save(sim))
  assert.equal(copy.relays[0].reserve,360)
  const invalid=save(sim)
  invalid.sites[0].reserve=361
  assert.throws(()=>start(atlas).restore(invalid),/site/)
}
console.log('Editor gate, starting credits, sight, contested recovery, save integrity, damage switch and reserves passed.')
