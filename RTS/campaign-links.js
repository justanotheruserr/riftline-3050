'use strict'
window.createCampaignLinks=function(chapters,storage=()=>window.localStorage){
 const directions=['Center','North','South']
 const session=new Map()
 const key=chapter=>'riftline.links.1.'+chapter.id
 function available(chapter){
  if(!chapter||chapter.chapter===1)return []
  const known=session.get(chapter.id)||new Set()
  try{
   const saved=JSON.parse(storage().getItem(key(chapter)))
   if(Array.isArray(saved))for(const name of directions)if(saved.includes(name))known.add(name)
  }catch{}
  session.set(chapter.id,known)
  return directions.filter(name=>known.has(name))
 }
 function record(sim){
  const source=sim.mission
  if(!source||sim.winner!==0||sim.difficulty==='pvp')return []
  const next=chapters.find(item=>item.faction===source.faction&&item.chapter===source.chapter+1)
  if(!next)return []
  const held=directions.filter((name,index)=>sim.relays[index]?.owner===0&&!sim.relays[index].contested)
  if(!held.length)return []
  const known=new Set([...available(next),...held])
  session.set(next.id,known)
  try{storage().setItem(key(next),JSON.stringify([...known]))}catch{}
  return held
 }
 function briefing(chapter,select){
  const choices=available(chapter)
  select.replaceChildren(new Option('Start fresh',''))
  for(const name of choices)select.add(new Option(name+' · R'+(directions.indexOf(name)+1),name))
  select.parentElement.hidden=!choices.length
 }
 function activate(sim,name){
  if(!name||sim.time!==0||sim.difficulty==='pvp'||!available(sim.mission).includes(name))return
  const site=sim.relays[directions.indexOf(name)]
  if(!site||site.owner!==-1||site.contested||site.capture!==0)return
  site.capture=.35
  return site
 }
 return {available,record,briefing,activate}
}
