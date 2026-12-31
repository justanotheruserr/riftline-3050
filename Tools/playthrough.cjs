'use strict'
const assert=require('node:assert/strict')
const {mapEngine}=require('./load.cjs')
FIELD.extraSites=false
mapEngine().then(T=>{
  const seed=FIELD.seed
  const maps=Object.fromEntries(['snow','desert','grass'].map(theme=>[theme,buildMap(T,theme)]))
  for(const map of Object.values(maps)){assert.equal(map.relays.length,3);assert(map.relays[1].z<0&&map.relays[2].z>0)}
  const losses=[]
  for(const mission of CAMPAIGN){
   if(process.argv[3]&&!process.argv[3].includes(mission.id))continue
   const map=maps[mission.theme]
   const match=createMatch(map,process.argv[2]||'normal',mission,{factions:[mission.faction,mission.enemy],theme:mission.theme})
   const our=code=>match.units.filter(u=>!u.team&&(!code||u.code===code))
   const buy=code=>match.buy(code)
   const build=code=>{
     for(let dist=11;dist<=62;dist+=3)for(let i=0;i<30;i++){
       if(!match.build(code,-FIELD.baseX+dist*Math.cos(i*2.4),FIELD.baseZ+dist*Math.sin(i*2.4)))return
     }
   }
   const tick=seconds=>{match.step(seconds);match.events.splice(0)}
   const send=(list,p)=>match.order(list,p.x,p.z,null,true)
   const mobile=()=>our().filter(u=>!u.building)
   const p=match.players[0],center=match.relays[0]
   const fromHome=site=>Math.hypot(site.x+FIELD.baseX,site.z-FIELD.baseZ)
   const [near,far]=match.relays.slice(1).sort((a,b)=>fromHome(a)-fromHome(b))
   const reinforce=()=>{buy('I2');buy('I3');buy('02')}
   const twin=()=>{for(let i=0;i<6;i++)buy('I2');buy('I3');buy('I3');tick(16);send(mobile().slice(0,1),near);send(mobile().slice(1),center);for(let i=0;i<9;i++){tick(9);if(i%2)reinforce();send(mobile().filter(u=>u.x<26-FIELD.baseX),center)}}
   const mode=mission.type
   assert(match.objective)
   tick(1)
   if(mode==='hold'&&mission.count===1)send(mobile(),center)
   if(mode==='hold'&&mission.count===2)twin()
   if(mode==='upload'){build('B12');build('B7');twin()}
   if(mode==='escort'){buy('06');buy('I2');tick(8);send(mobile().filter(u=>u.code!=='I5'&&u.code!=='06'),center);send(our('06').concat(our('I5')),center)}
   if(mode==='defend'){
     const k=our(mission.asset)[0];build('B4');build('B5');reinforce();reinforce();tick(16)
     send(mobile(),{x:k.x+9,z:k.z-5})
   }
   if(mode==='scan'){build('B6');send(mobile(),center)}
   if(mode==='grid'){build('B3');build('B3');build('B3')}
   if(mode==='industry'){build('B12');build('B2');build('B3');tick(11);build('B3');buy('heavy');tick(15);build('B11')}
   if(mode==='survey'){buy('07');tick(6);send(mobile().filter(u=>u.air),center)}
   if(mode==='visit'){
     send(mobile().slice(0,1),near);send(mobile().slice(1,3),center);send(mobile().slice(3),far)
     for(let i=0;i<6&&match.winner===null;i++){
      reinforce();tick(10);send(mobile().filter(u=>u.x<26-FIELD.baseX&&!u.moving),center)
     }
   }
   if(mode==='accord'||mode==='research'){
     build('B12');build('B2');build('B3');tick(11);build('B2');buy('weapons');tick(12);buy('armor');tick(37);buy('optics');if(mode==='accord'){tick(38);buy('regeneration')}
     for(let i=0;i<35;i++){if(i%5===0)reinforce();if(i%12===0)buy('regeneration');tick(2)}
     if(mode==='accord')send(mobile(),center)
   }
   if(mode==='assault'||mode==='raid'){
     const structures=['B12','B3','B3','B3','B3','B4','B5','B12','B3','B3','B2','B3','B3','B12','B11','B7','B3','B3','B12','B6']
     const tech=['heavy','weapons','armor','optics','composite']
     const priority=['03','I2','01','I3','05D','03','I2','03','01','I2','05F','04','03','I3']
     let index=0
     for(let i=0;i<150&&match.winner===null;i++){
       const code=structures[0]
       if(code&&!match.canBuy(code)){
         const n=our(code).length
         build(code)
         if(our(code).length>n)structures.shift()
       }
       if(tech.length&&!match.canBuy(tech[0]))buy(tech.shift())
       if(!structures.length||our('B11').length){
         const role=priority[index%priority.length]
         if(!buy(role))index++
       }
       if(i>=72&&i%10===2){
         const target=match.units.find(u=>u.team&&(mode==='assault'?u.code==='B1':['B10','B8'].includes(u.code)))
         if(target)send(mobile(),target)
       }
       const front=mobile().some(u=>u.x>165)
       if(front&&our('B7').length){
          const station=match.units.find(u=>u.team&&['B4','B5'].includes(u.code))
          const focus=station||match.units.find(u=>u.team&&(mode==='assault'?u.code==='B1':['B10','B8'].includes(u.code)))
          if(focus)match.strike(focus.x,focus.z)
       }
       tick(2.5)
  
     }
   }
   tick(500)
   if(match.winner!==0)losses.push(mission.id)
   console.log(seed,mission.id,match.winner,Math.floor(match.time),match.objective)
  }
  assert.deepEqual(losses,[])
  console.log('All selected objectives won by scripted orders.')
}).catch(error=>{console.error(error);process.exitCode=1})

