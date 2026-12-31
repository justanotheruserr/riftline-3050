'use strict'
;(()=>{
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
 const MAX_FRAMES=241, MAX_UNITS=288, MAX_FIGHTS=64, MAX_CAPTURES=48
 const factories=['B8','B9','B10','B11']
 const clock=time=>Math.round(time*1000)/1000
 const fraction=(value,half)=>Math.min(511,Math.max(0,Math.round((value/half+1)*255.5)))
 const rate=(active,total)=>total?Math.round(100*active/total):null
 function counters(){
  return {busy:0,idle:0,blocked:0,power:0,majority:0,control:0,lossValue:0,
   codes:Object.fromEntries(factories.map(code=>[code,{busy:0,idle:0,blocked:0}]))}
 }
 function valid(data,sim){
  const array=(items,max)=>Array.isArray(items)&&items.length<=max
  const finite=Number.isFinite
  const pair=items=>array(items,2)&&items.length===2
  const rows=['frames','tech','fights','captures']
  return data?.version===1&&finite(data.stride)&&data.stride>=3&&finite(data.start)&&
   array(data.frames,MAX_FRAMES)&&data.frames.length&&array(data.tech,2*(sim.research.length+2))&&array(data.fights,MAX_FIGHTS)&&
   array(data.captures,MAX_CAPTURES)&&rows.every(key=>data[key].every(row=>finite(row?.t)&&row.t<=sim.time+.001))&&
   data.frames.every(frame=>pair(frame.sides)&&frame.sides.every(side=>side&&Object.values(side).every(v=>v===null||finite(v)))&&
    typeof frame.dots==='string'&&frame.dots.length<=4*MAX_UNITS&&array(frame.sites,sim.relays.length))&&
   data.fights.every(f=>pair(f.count)&&pair(f.value)&&f.count.concat(f.value,[f.x,f.z,f.end]).every(finite))&&
   data.tech.every(item=>typeof item.code==='string'&&(item.team===0||item.team===1))&&
   pair(data.totals)&&data.totals.every(total=>total&&['busy','idle','blocked','power','majority','control','lossValue'].every(key=>finite(total[key]))&&
    factories.every(code=>['busy','idle','blocked'].every(key=>finite(total.codes?.[code]?.[key]))))
 }
 window.createHistory=sim=>{
  const {halfX,halfZ}=window.FIELD||{halfX:320,halfZ:216}
  const history=sim.history={}
  let owners,known,losses,next
  function producer(building,dt){
   const total=history.totals[building.team],line=total.codes[building.code]
   if(!line)return
   const item=building.queue[0]
   const key=!item?'idle':item.progress>=1?'blocked':'busy'
   line[key]+=dt
   total[key]+=dt
  }
  function technology(baseline){
   for(const player of sim.players){
    const team=player.team,done=known[team]
    for(const code of sim.research){
     if(!player.tech[code]||done.has(code))continue
     done.add(code)
     history.tech.push({team,code,t:clock(sim.time),baseline})
    }
    for(const code of player.doctrines||[]){
     if(done.has(code))continue
     done.add(code)
     history.tech.push({team,code,t:clock(sim.time),baseline})
    }
   }
  }
  function capture(){
   const army=[0,0],held=[0,0]
   const sites=sim.relays.map(site=>{
    if(site.contested)return 2
    if(site.owner>=0)held[site.owner]++
    return site.owner
   })
   let dots='',omitted=0
   function mark(unit){
    if(dots.length>=MAX_UNITS*4){omitted++;return}
    const type=unit.code==='B1'?2:unit.building?unit.progress<1?4:1:unit.air?3:0
    const x=fraction(unit.x,halfX),z=fraction(unit.z,halfZ)
    dots+=alphabet[type+unit.team*8]+alphabet[x>>3]+alphabet[(x&7)*8+(z>>6)]+alphabet[z&63]
   }
   for(const unit of sim.units)if(unit.hp>0&&!unit.building){
    army[unit.team]+=sim.defs[unit.code].cost
    mark(unit)
   }
   for(const unit of sim.units)if(unit.hp>0&&unit.code==='B1')mark(unit)
   for(const unit of sim.units)if(unit.hp>0&&unit.building&&unit.code!=='B1')mark(unit)
   const sides=sim.players.map((player,team)=>{
    const stat=sim.statsByTeam[team],total=history.totals[team]
    return {earned:Math.round(player.earned),spent:Math.round(player.spent),cash:Math.round(player.credits),
     army:army[team],held:held[team],trained:stat.trained,lost:stat.lost,income:player.income,
     tech:known[team].size,idle:Math.round(total.idle),usage:rate(total.busy,total.busy+total.idle+total.blocked),
     lossValue:total.lossValue}
   })
   const frames=history.frames,t=clock(sim.time)
   if(frames.at(-1)?.t===t)frames.pop()
   if(frames.length>=MAX_FRAMES){
    history.frames=frames.filter((_,index)=>index%2===0)
    history.stride*=2
   }
   history.frames.push({t,sides,sites,dots,omitted})
   next=history.start+history.frames.length*history.stride
  }
  function casualties(){
   const current=sim.statsByTeam[0].lost+sim.statsByTeam[1].lost
   if(current===losses)return
   let remaining=current-losses
   losses=current
   for(let index=sim.events.length-1;index>=0&&remaining>0;index--){
    const event=sim.events[index]
    if(event.type!=='explode')continue
    remaining--
    const {x,z,code,team}=event.to,cost=sim.defs[code].cost
    history.totals[team].lossValue+=cost
    const t=clock(sim.time)
    let fight=history.fights.find(item=>t-item.end<=10&&t-item.t<=40&&(item.x-x)**2+(item.z-z)**2<38**2)
    if(!fight){
     fight={t,end:t,x:Math.round(x),z:Math.round(z),count:[0,0],value:[0,0],hq:0}
     history.fights.push(fight)
     if(history.fights.length>MAX_FIGHTS){
      const score=item=>item.hq?Infinity:item.value[0]+item.value[1]
      let weakest=0
      for(let i=1;i<MAX_FIGHTS;i++)if(score(history.fights[i])<score(history.fights[weakest]))weakest=i
      history.fights.splice(weakest,1)
     }
    }
    fight.end=t
    fight.count[team]++
    fight.value[team]+=cost
    if(code==='B1')fight.hq|=1<<team
   }
  }
  function tick(dt){
   technology(false)
   casualties()
   let first=0,second=0
   for(let index=0;index<sim.relays.length;index++){
    const {owner,contested}=sim.relays[index]
    if(owner!==owners[index]){
     if(owner!==-1){
      history.captures.push({t:clock(sim.time),team:owner,index})
      if(history.captures.length>MAX_CAPTURES)history.captures.shift()
     }
     owners[index]=owner
    }
    if(!contested&&owner===0)first++
    if(!contested&&owner===1)second++
   }
   for(let team=0;team<2;team++){
    const total=history.totals[team],held=team?second:first
    total.control+=held*dt
    if(held>sim.relays.length/2)total.majority+=dt
    if(sim.players[team].power<0)total.power+=dt
   }
   if(sim.time+1e-7>=next||sim.winner!==null)capture()
  }
  function restore(data){
   const loaded=valid(data,sim)
   Object.assign(history,loaded?data:{version:1,start:sim.time,stride:3,frames:[],fights:[],tech:[],captures:[],totals:[counters(),counters()]})
   known=[new Set(),new Set()]
   for(const entry of history.tech)known[entry.team].add(entry.code)
   owners=sim.relays.map(site=>site.owner)
   losses=sim.statsByTeam[0].lost+sim.statsByTeam[1].lost
   next=history.start+history.frames.length*history.stride
   technology(sim.time>0)
   if(!loaded)capture()
  }
  restore()
  return {tick,producer,restore,snapshot:()=>history}
 }
})()
