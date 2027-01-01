'use strict'
;(()=>{
 const formations=['grid','line','column','wedge','screen']
 const stances=['auto','hold','passive','aggressive','returnFire']
 const field=()=>window.FIELD||{halfX:320,halfZ:216}
 const finite=Number.isFinite
 const integer=Number.isInteger
 const copy=value=>JSON.parse(JSON.stringify(value))
 const mean=(units,key)=>units.reduce((sum,unit)=>sum+unit[key],0)/units.length

 window.createOperations=sim=>{
  const base={order:sim.order,stop:sim.stop}
  let plans=[],serial=0
  const locate=(ids,team)=>sim.units.filter(unit=>unit.team===team&&!unit.building&&unit.hp>0&&ids.includes(unit.id))
  const mine=team=>plans.filter(plan=>plan.team===team)
  const validStyle=entry=>(entry.formation===undefined||formations.includes(entry.formation))&&
     (entry.stance===undefined||stances.includes(entry.stance))
  const validIds=ids=>Array.isArray(ids)&&ids.length>0&&ids.length<=128&&
    ids.every(id=>integer(id)&&id>0&&id<=2147483647)&&new Set(ids).size===ids.length
  function validPoint(point){
   const {halfX,halfZ}=field()
   return point&&finite(point.x)&&finite(point.z)&&Math.abs(point.x)<=halfX&&Math.abs(point.z)<=halfZ&&
    (point.advance===undefined||typeof point.advance==='boolean')&&
    (point.target===undefined||integer(point.target)&&point.target>=0&&point.target<=2147483647)
  }
  const waypoint=point=>({x:point.x,z:point.z,advance:!!point.advance,target:point.target||0})
  function previewLayout(layout,team=0,commander=0){
   const result={items:[],cost:0,power:0,error:''}
   const entries=layout?.items
   if(!validPoint(layout)||!Array.isArray(entries)||entries.length<1||entries.length>12){
    result.error='Choose a layout with 1 to 12 structures and a valid site'
    return result
   }
   for(const item of entries){
    const def=item&&Object.hasOwn(sim.defs,item.code)&&sim.defs[item.code]
    if(!def||typeof item.code!=='string'||!item.code.startsWith('B')||item.code==='B1'||!finite(item.x)||!finite(item.z)){
     result.error='Invalid structure in layout'
     return result
    }
    const x=layout.x+item.x,z=layout.z+item.z,code=item.code
    let error=sim.checkBuild(code,x,z,team,commander)
    const pending=result.items.filter(entry=>entry.code===code).length
    if(def.limit&&pending)error=sim.purchaseIssue(code,team,commander,pending)?.message||error
    if(def.unique&&result.items.some(item=>item.code===code))error='Only one '+def.unique+' per team'
    for(const other of result.items)if(Math.hypot(x-other.x,z-other.z)<def.r+sim.defs[other.code].r+1.2){
     error='Structures overlap'
     other.error=other.error||error
    }
    result.cost+=def.cost
    result.power+=Math.max(0,def.power)
    result.items.push({code,x,z,error})
    if(!result.error&&error){
     result.error=error
     const issue=sim.purchaseIssue(code,team,commander,pending)
     if(issue?.message===error)result.issue=issue
    }
   }
   const shortage=sim.resourceIssue(result.cost,result.power,team)
   if(shortage){
    result.error='Layout · '+shortage.message
    result.issue=shortage
   }
   return result
  }
  function prune(){
   for(const plan of plans)plan.groups=plan.groups.filter(group=>group.ids.length)
   plans=plans.filter(plan=>plan.groups.length)
  }
  function detach(units){
   if(!plans.length)return
   const moved=new Set(units.map(unit=>unit.id))
   for(const plan of plans)for(const group of plan.groups)group.ids=group.ids.filter(id=>!moved.has(id))
   prune()
  }
  for(const name of ['order','stop']){
   sim[name]=(units,...args)=>{
    const result=base[name](units,...args)
    if(!result)detach(units)
    return result
   }
  }
  function applyStyle(units,style){
   for(const unit of units){
    if(style.formation)unit.formation=style.formation
    if(style.stance)unit.stance=style.stance
    if(style.stance&&style.stance!=='hold')unit.holdPosition=false
    if((style.stance==='hold'||style.stance==='passive')&&unit.response)base.stop([unit])
   }
  }
  function dispatch(group,team){
   const members=locate(group.ids,team)
   const point=group.points[group.next]
   if(!point||!members.length){group.ids=[];return}
   const target=point.target&&sim.units.find(unit=>unit.id===point.target&&unit.hp>0)
   const visible=target&&(target.team===team||!sim.visible||sim.visible(target,team))
   if(point.target&&!visible&&members.every(unit=>unit.code==='I6'))return
   base.order(members,point.x,point.z,visible?target:null,point.advance)
  }
  function activate(plan){
   plan.active=true
   for(const group of plan.groups){
    applyStyle(locate(group.ids,plan.team),group)
    dispatch(group,plan.team)
   }
  }
  function completed(unit){
   if(unit.hunt||unit.scatter)return false
   if(unit.target?.hp>0){
    if(unit.target.team!==unit.team)return false
    if((unit.code==='I5'||unit.code==='I6')&&unit.target.hp<unit.target.maxHp)return false
    return Math.hypot(unit.target.x-unit.x,unit.target.z-unit.z)<=unit.r+unit.target.r+5
   }
   return !unit.path.length||!!unit.response
  }
  function tick(){
   if(!plans.length)return
   const live=new Map(sim.units.filter(unit=>unit.hp>0).map(unit=>[unit.id,unit]))
   for(const plan of plans){
    for(const group of plan.groups)group.ids=group.ids.filter(id=>live.has(id))
    if(!plan.active){
     if(sim.time+1e-7>=plan.at&&(plan.relay<0||sim.relays[plan.relay]?.owner===plan.team))activate(plan)
     continue
    }
    for(const group of plan.groups){
     if(!group.ids.length||!group.ids.every(id=>completed(live.get(id))))continue
     group.next++
     dispatch(group,plan.team)
    }
   }
   prune()
  }
  function prepare(cmd,team,commander){
   if(!cmd||!sim.players[team])return 'Invalid order'
   if(cmd.action==='layout'){
    const preview=previewLayout(cmd,team,commander)
    return preview.error||{preview}
   }
   const current=mine(team)
   const existing=current.find(plan=>plan.id===cmd.id)
   if(cmd.action==='cancel'||cmd.action==='launch'){
    if(!existing)return 'Plan is no longer available'
    if(cmd.action==='launch'&&existing.active)return 'Plan is already running'
    return {existing}
   }
   if(cmd.action==='set'||cmd.action==='append'){
    if(!validIds(cmd.ids))return 'Select mobile units'
    const units=locate(cmd.ids,team)
    if(!units.length)return 'Select mobile units'
    if(cmd.action==='set'){
     if(!validStyle(cmd)||!(cmd.formation||cmd.stance))return 'Choose a formation or stance'
     return {units}
    }
    if(!validPoint(cmd.point))return 'Invalid waypoint'
    const group=current.flatMap(plan=>plan.groups).find(group=>group.ids.length===units.length&&units.every(unit=>group.ids.includes(unit.id)))
    if(group?.points.length>=16)return 'Route limit reached'
    if(!group&&current.length>=8)return 'Finish or cancel an existing plan'
    return {group,units}
   }
   if(cmd.action!=='plan')return 'Unknown operation'
   if(cmd.id!=null&&!existing)return 'Plan is no longer available'
   if(!existing&&current.length>=8)return 'Finish or cancel an existing plan'
   if(!Array.isArray(cmd.groups)||!cmd.groups.length||cmd.groups.length>4)return 'Choose 1 to 4 groups'
   const delay=cmd.delay??0,relay=cmd.relay??-1
   if(!finite(delay)||delay<0||delay>300||!integer(relay)||relay< -1||relay>=sim.relays.length)return 'Invalid launch condition'
   const groups=[],units=[],selected=new Set()
   let count=0
   for(const group of cmd.groups){
    if(!group||!validStyle(group)||!validIds(group.ids))return 'Invalid group'
    if(!Array.isArray(group.points)||group.points.length<1||group.points.length>16||!group.points.every(validPoint))return 'Choose 1 to 16 waypoints'
    count+=group.ids.length
    if(count>128)return 'Group too large'
    const members=locate(group.ids,team)
    if(!members.length)return 'A group has no surviving mobile units'
    for(const unit of members){
     if(selected.has(unit.id))return 'A unit can only join one group per plan'
     selected.add(unit.id)
     units.push(unit)
    }
    groups.push({ids:members.map(unit=>unit.id),points:group.points.map(waypoint),next:0,
      formation:group.formation||members[0].formation||'grid',stance:group.stance||members[0].stance||'auto'})
   }
   return {existing,units,groups,relay,delay}
  }
  function discard(plan){
   if(plan.active)for(const group of plan.groups)base.stop(locate(group.ids,plan.team))
   plans=plans.filter(item=>item!==plan)
  }
  function orders(cmd,team=0,commander=0){
   const checked=prepare(cmd,team,commander)
   if(typeof checked==='string')return checked
   const {existing,units,group,groups,delay,relay,preview}=checked
   switch(cmd.action){
    case 'cancel':discard(existing);break
    case 'launch':activate(existing);break
    case 'layout':
     for(const {code,x,z} of preview.items){
      const error=sim.build(code,x,z,team,commander)
      if(error)return error
     }
     break
    case 'set':{
     applyStyle(units,cmd)
     for(const plan of mine(team))for(const entry of plan.groups){
      if(!entry.ids.every(id=>cmd.ids.includes(id)))continue
      if(cmd.formation)entry.formation=cmd.formation
      if(cmd.stance)entry.stance=cmd.stance
     }
     if(cmd.formation){
      const routed=new Set(mine(team).filter(plan=>plan.active).flatMap(plan=>plan.groups.flatMap(group=>group.ids)))
      const free=units.filter(unit=>!routed.has(unit.id)&&!unit.target)
      if(free.length>1){
       const moving=free.filter(unit=>unit.path.length&&unit.goal)
       const goals=moving.length?moving.map(unit=>unit.goal):free
       base.order(free,mean(goals,'x'),mean(goals,'z'),null,free.some(unit=>unit.engage))
      }
     }
     break
    }
    case 'append':{
     const point=waypoint(cmd.point)
     if(group){group.points.push(point);break}
     detach(units)
     const wait=units.some(unit=>!completed(unit))
     const entry={ids:units.map(unit=>unit.id),points:[point],formation:units[0].formation||'grid',stance:units[0].stance||'auto',next:wait?-1:0}
     plans.push({id:++serial,team,groups:[entry],at:sim.time,relay:-1,active:true})
     if(!wait)dispatch(entry,team)
     break
    }
    case 'plan':{
     if(existing)discard(existing)
     detach(units)
     const plan={id:existing?.id??++serial,team,groups,at:sim.time+delay,relay,active:false}
     plans.push(plan)
     if(!delay&&(relay<0||sim.relays[relay].owner===team))activate(plan)
     break
    }
   }
   prune()
   return ''
  }
  sim.orders=orders
  sim.checkOrders=(cmd,team=0,commander=0)=>{
   const check=prepare(cmd,team,commander)
   return typeof check==='string'?check:''
  }
  sim.previewLayout=previewLayout
  sim.plans=(team=0)=>copy(mine(team))
  function restore(data){
   serial=integer(data?.serial)?data.serial:0
   plans=[]
   if(!Array.isArray(data?.plans))return
   for(const saved of data.plans){
    if(!saved||!integer(saved.id)||!finite(saved.at)||![0,1].includes(saved.team))continue
    if(!Array.isArray(saved.groups)||saved.groups.length>4)continue
    const groups=saved.groups.filter(group=>validIds(group?.ids)&&locate(group.ids,saved.team).length)
    const checked=prepare({action:'plan',groups,relay:saved.relay},saved.team)
    if(typeof checked==='string')continue
    checked.groups.forEach((group,index)=>{
     const next=groups[index].next
     if(integer(next)&&next>=-1&&next<group.points.length)group.next=next
    })
    plans.push({id:saved.id,team:saved.team,groups:checked.groups,at:saved.at,relay:checked.relay,active:!!saved.active})
    serial=Math.max(serial,saved.id)
   }
  }
  return {tick,snapshot:()=>({serial,plans:copy(plans)}),restore}
 }
})()
