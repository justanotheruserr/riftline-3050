'use strict'
const assert=require('node:assert/strict')
const {mapEngine}=require('./load.cjs')
require('../RTS/campaign-links.js')

async function fixtures(){
 FIELD.extraSites=false
 const engine=await mapEngine()
 const maps=Object.fromEntries(['grass','snow','desert'].map(theme=>[theme,buildMap(engine,theme)]))
 const launch=mission=>createMatch(maps[mission.theme],'normal',mission)
 const transitions=CAMPAIGN.filter(item=>item.chapter<3)
 assert.equal(transitions.length,10)
 for(const source of transitions){
  const data=new Map()
  const storage=()=>({getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)})
  const links=createCampaignLinks(CAMPAIGN,storage)
  const target=CAMPAIGN.find(item=>item.faction===source.faction&&item.chapter===source.chapter+1)
  const prior=launch(source)
  Object.assign(prior.relays[0],{owner:0,contested:true})
  Object.assign(prior.relays[1],{owner:0,contested:false})
  Object.assign(prior.relays[2],{owner:1,contested:false})
  for(const winner of [null,1,-1]){
   prior.winner=winner
   assert.deepEqual(links.record(prior),[])
  }
  prior.winner=0
  assert.deepEqual(links.record(prior),['North'])
  for(const chapter of CAMPAIGN)assert.deepEqual(links.available(chapter),chapter===target?['North']:[])
  const retry=launch(source)
  retry.winner=0
  retry.relays[0].owner=retry.relays[2].owner=0
  links.record(retry)
  const stored=createCampaignLinks(CAMPAIGN,storage)
  assert.deepEqual(stored.available(target),['Center','North','South'])
  const fresh=launch(target),linked=launch(target)
  assert.equal(stored.activate(fresh,''),undefined)
  assert.deepEqual(fresh.snapshot(),linked.snapshot())
  const site=stored.activate(linked,'North')
  assert.ok(site.z<0)
  assert.deepEqual(linked.relays.map(relay=>relay.capture),[0,.35,0])
  assert.equal(site.owner,-1)
  assert.equal(links.activate(linked,'North'),undefined)
  linked.step(.4)
  fresh.step(.4)
  assert.deepEqual(linked.players,fresh.players)
  assert.deepEqual(linked.stats,fresh.stats)
  const copy=launch(target)
  copy.restore(JSON.parse(JSON.stringify(linked.snapshot())))
  assert.equal(copy.relays[1].capture,.35)
  assert.equal(stored.activate(copy,'Center'),undefined)
  assert.equal(copy.relays[0].capture,0)
  const runner=copy.units.find(unit=>unit.team===0&&!unit.building&&!unit.air)
  runner.x=site.x
  runner.z=site.z
  copy.step(3.8)
  assert.equal(copy.relays[1].owner,-1)
  copy.step(.2)
  assert.equal(copy.relays[1].owner,0)
  const restarted=launch(target)
  assert.equal(stored.activate(restarted,'North').capture,.35)
  assert.equal(stored.activate(createMatch(maps.grass,'normal'),'North'),undefined)
  assert.equal(stored.activate(createMatch(maps.grass,'pvp',target),'North'),undefined)
 }
 const memory=createCampaignLinks(CAMPAIGN,()=>{throw Error('Unavailable storage')})
 const opening=launch(CAMPAIGN[0])
 opening.relays[2].owner=0
 opening.winner=0
 memory.record(opening)
 assert.deepEqual(memory.available(CAMPAIGN[1]),['South'])
 assert.deepEqual(memory.record({...opening,mission:CAMPAIGN[2]}),[])
 assert.deepEqual(memory.available(CAMPAIGN[0]),[])
 console.log('PASS: 10 campaign transitions, storage failure, replay, save, restart, no income before capture, skirmish and PvP isolation')
}

fixtures().catch(error=>{console.error(error);process.exitCode=1})
