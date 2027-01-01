'use strict'
function setupNetwork({launch,log,options,paused=()=>false,blockedPurchase}){
 function reportFailure(error,action){
  if(blockedPurchase&&(action.op==='buy'||action.op==='build'||action.op==='orders'&&action.action==='layout')){
   blockedPurchase(error,action)
  }else log(error,true)
 }
 const byId=id=>document.getElementById(id)
 const browserMode=location.protocol==='http:'||location.protocol==='https:'
 let active=null
 let button=byId('multi')
 if(!button){
  button=document.createElement('button')
  button.id='multi'
  button.textContent='Multiplayer'
  byId('load').after(button)
 }
 const dialog=document.createElement('dialog')
 dialog.id='lanDialog'
 dialog.setAttribute('aria-labelledby','lanTitle')
 dialog.innerHTML=`<div class="tag">MULTIPLAYER &nbsp; / &nbsp; TWO PLAYERS</div>
 <h2 id="lanTitle">Play together</h2>
 <div id="lanOffline">
  <p>Open the same game server as your friend. Each player can choose a faction, then play co-op against the AI or challenge each other in a duel.</p>
  <form class="duo" id="lanConnect">
   <input id="serverAddress" aria-label="Game server address" placeholder="https://your-server.example" required autocomplete="off" spellcheck="false">
   <button class="primary" id="connectServer">Connect to server</button>
  </form>
  <div id="desktopHost"></div>
  <details id="lanInstructions"><summary>Host on a local network</summary>
   <p>Run <b>LAN.py</b> with Python in the game folder. Type <b>LAN</b> and press Enter, then have your friend open the network address in their browser. For two windows on this computer, press Enter without typing LAN.</p>
  </details>
 </div>
 <div id="lanLive">
  <div id="lanOptions">
   <div id="lanIdentity"><label for="lanFaction">Your faction</label><select id="lanFaction"></select></div>
   <div id="lanColumns">
    <div>
     <h3>Create a room</h3>
     <label>Mode<select id="lanMode"><option value="coop">Co-op vs AI</option><option value="versus">1 vs 1</option></select></label>
     <div id="lanBot" class="duo">
      <label>Enemy AI<select id="lanEnemy"></select></label>
      <label>Difficulty<select id="lanDifficulty"><option value="easy">Easy</option><option value="normal" selected>Normal</option><option value="hard">Hard</option></select></label>
     </div>
     <label>Host map<select id="lanMap"><option value="grass">Grassland</option><option value="snow">Tundra</option><option value="desert">Desert</option></select></label>
     <p id="lanRules"></p>
     <button class="primary" id="hostRoom">Create room</button>
    </div>
    <div>
     <h3>Join a room</h3>
     <form id="lanJoin">
      <label for="lanCode">Room code</label>
      <div class="duo"><input id="lanCode" placeholder="ABC123" maxlength="6" minlength="6" required autocomplete="off" spellcheck="false"><button id="joinRoom">Join</button></div>
     </form>
     <p>The host sets the mode and map. Each player picks their own faction.</p>
     <div class="tag">HOW TO PLAY</div>
     <p><b>Co-op</b> · Fight the AI from allied bases. Share credits and upgrades. Select your own army with the Army button or drag to command both.</p>
     <p><b>1 vs 1</b> · Command opposing armies with separate bases and resources.</p>
    </div>
   </div>
  </div>
  <div id="lanWait" hidden>
   <p id="waitSummary"></p>
   <output id="roomCode"></output>
   <p id="inviteText"></p>
   <div class="duo" id="inviteRow"><input readonly id="inviteUrl" aria-label="Room invite link"><button id="copyInvite">Copy invite</button></div>
   <p>Waiting for the second player. The match starts when both maps are ready.</p>
  </div>
 </div>
 <p id="lanError" role="alert"></p><button id="lanBack">Back</button>`
 document.body.append(dialog)
 if(!browserMode&&window.RIFTLINE_SERVER&&!byId('serverAddress').value)byId('serverAddress').value=window.RIFTLINE_SERVER
 const localHost=host=>['localhost','127.0.0.1','[::1]'].includes(host)
 byId('lanConnect').onsubmit=e=>{
  e.preventDefault()
  const address=byId('serverAddress').value.trim()
  let url
  try{url=new URL(address)}catch{}
  if(!url||url.username||url.password||url.pathname!=='/'||url.search||
     !/^#?(?:multiplayer(?:=[A-Z0-9]{6})?)?$/i.test(url.hash)||
     !(url.protocol==='https:'||url.protocol==='http:'&&localHost(url.hostname))){
   byId('lanError').textContent='Enter an HTTPS server address or a local test address such as http://127.0.0.1:3050.'
   return
  }
  location.assign(url.origin+'/'+(url.hash||'#multiplayer'))
 }
 byId('copyInvite').onclick=async()=>{
  const field=byId('inviteUrl')
  try{
   await navigator.clipboard.writeText(field.value)
   byId('copyInvite').textContent='Copied'
  }catch{
   field.focus();field.select()
   byId('copyInvite').textContent='Press Ctrl+C'
  }
 }
 const status=document.createElement('output')
 status.id='lanStatus'
 status.hidden=true
 document.body.append(status)
 const summary=rules=>{
  const {atlas}=rules,items=[]
  if(rules.profile)items.push('Hard AI remembers past co-op matches')
  if(atlas){
   items.push(Atlas.layouts[atlas.layout].name,'Seed '+atlas.seed,160*atlas.scale+' × '+108*atlas.scale,atlas.sites+' relays')
   if(atlas.season!=='native')items.push(atlas.season==='wet'?'Wet season':'Winter')
   items.push({day:'Daylight',dusk:'Dusk',cycle:'Day and night'}[atlas.day])
  }
  const weather=atlas?(atlas.volatility==='seeded'?'Seeded':'Fixed')+' fronts ×'+atlas.intensity:'Dynamic weather'
  return [...items,rules.victory==='control'?'Relay control':'Destroy HQ',rules.weather?weather:'Clear skies',rules.logistics?'Logistics on':'Logistics off'].join(' · ')
 }
 const mapChoice=byId('lanMap')
 const competitive=spec=>validAtlasRecipe(spec)&&!Object.hasOwn(spec,'custom')&&!spec.sandbox&&!spec.edits.length&&!spec.triggers.length
 const mapWarning='Map edits, events, custom economies and sandbox maps are for solo play. Choose a different host map or join a room.'
 function hostRules(){
  const {weather=false,logistics=false,victory='hq',atlas}=options()
  const rules={weather,logistics,victory,mode:byId('lanMode').value}
  if(rules.mode==='coop'){
   rules.enemy=byId('lanEnemy').value
   rules.difficulty=byId('lanDifficulty').value
   if(rules.difficulty==='hard')rules.profile=window.hardMemory.read('coop')
  }
  if(mapChoice.value==='atlas')rules.atlas=atlas
  return rules
 }
 mapChoice.onchange=()=>{
  const rules=hostRules()
  const blocked=mapChoice.value==='atlas'&&!competitive(rules.atlas)
  byId('hostRoom').disabled=blocked
  byId('lanRules').textContent=blocked?mapWarning:'Host rules · '+summary(rules)
  byId('lanError').textContent=''
 }
 byId('lanMode').onchange=()=>{
  byId('lanBot').hidden=byId('lanMode').value!=='coop'
  mapChoice.onchange()
 }
 byId('lanOffline').hidden=browserMode
 byId('lanLive').hidden=!browserMode
 for(const option of byId('side').options){
  byId('lanFaction').add(option.cloneNode(true))
  byId('lanEnemy').add(option.cloneNode(true))
 }
 button.onclick=()=>{
  byId('lanFaction').value=byId('side').value
  byId('lanEnemy').value=byId('enemy').value
  byId('lanDifficulty').value=options().difficulty||'normal'
  const {atlas,theme}=options()
  mapChoice.querySelector('[value="atlas"]')?.remove()
  if(atlas)mapChoice.add(new Option(Atlas.layouts[atlas.layout].name,'atlas'))
  mapChoice.value=atlas?'atlas':theme
  mapChoice.onchange()
  waiting(false);dialog.showModal()
  if(!browserMode)byId('serverAddress').focus()
 }
 function waiting(on){
  byId('lanOptions').hidden=on
  byId('lanWait').hidden=!on
  byId('lanBack').textContent=on?'Cancel room':'Back'
 }
 async function send(action,data){
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),3800)
  try{
   const build=action==='create'||action==='join'?window.RIFTLINE_BUILD:undefined
   const res=await fetch('/lan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({protocol:15,build,action,...data}),signal:controller.signal,keepalive:action==='leave'})
   if(!res.ok)throw Error('Server unavailable')
   return await res.json()
  }finally{clearTimeout(timeout)}
 }
 function leave(){
  const current=active
  active=null
  status.hidden=true
  if(current?.token){
   clearTimeout(current.timer)
   clearTimeout(current.readyTimer)
   send('leave',{code:current.code,token:current.token}).catch(()=>{})
  }
 }
 byId('lanBack').onclick=()=>{leave();dialog.close()}
 dialog.oncancel=leave
 window.addEventListener('pagehide',leave)
 async function enter(host){
  if(window.riftUpdates&&!await window.riftUpdates.gate())return
  if(active)return
  byId('lanError').textContent=''
  const side=byId('lanFaction').value
  const room={code:byId('lanCode').value.trim().toUpperCase(),seat:host?0:1,tick:0,pending:[],seq:0,
   ready:false,started:false,samples:[],netStatus:{tick:0,verified:-1,rtt:0,retrying:false,waiting:true}}
  active=room
  byId('hostRoom').disabled=byId('joinRoom').disabled=true
  try{
   const rules=host?hostRules():null
   if(host&&mapChoice.value==='atlas'&&!competitive(rules.atlas))throw Error(mapWarning)
   const theme=rules?.atlas?Atlas.layouts[rules.atlas.layout].theme:mapChoice.value
   const res=await send(host?'create':'join',host?{side,theme,rules}:{side,code:room.code})
   if(res.requiredBuild)window.riftUpdates?.requireBuild(res.requiredBuild)
   if(res.error)throw Error(res.error)
   Object.assign(room,res)
   if(active!==room){
    send('leave',{code:room.code,token:room.token}).catch(()=>{})
    return
   }
   if(host){
    byId('roomCode').textContent=room.code
    byId('waitSummary').textContent=(rules.mode==='coop'?'Co-op vs '+rules.enemy+' · '+rules.difficulty:'1 vs 1')+' · '+mapChoice.selectedOptions[0].textContent
    const local=localHost(location.hostname)
    byId('inviteRow').hidden=local
    byId('inviteText').textContent=local?'Send your partner the network address printed by the host and the code above.':'Share this invite privately. Your partner opens it, chooses a faction and selects Join.'
    byId('inviteUrl').value=location.origin+'/#multiplayer='+room.code
    byId('copyInvite').textContent='Copy invite'
    waiting(true)
   }
   room.last=performance.now()
   sync(room)
  }catch(error){
   if(active!==room)return
   active=null
   byId('lanError').textContent=/^(Room|Game version|No free|Map |Invalid match)/.test(error.message)?error.message:'Cannot reach the game server. Check the connection and try again.'
  }finally{
   if(active===room||!active){
    byId('joinRoom').disabled=false
    byId('hostRoom').disabled=mapChoice.value==='atlas'&&!competitive(options().atlas)
   }
  }
 }
 byId('hostRoom').onclick=()=>enter(true)
 byId('lanJoin').onsubmit=e=>{e.preventDefault();enter(false)}
 function openInvite(){
  if(!browserMode)return
  const invite=location.hash.match(/^#multiplayer(?:=([A-Z0-9]{6}))?$/i)
  if(!invite)return
  button.click()
  if(invite[1]){
   byId('lanCode').value=invite[1].toUpperCase()
   byId('lanFaction').focus()
  }
  history.replaceState(null,'',location.pathname+location.search)
 }
 function failure(room,message){
  if(room.view){
   room.view.ended=message
   room.view.winner=-1
  }else{
   waiting(false)
   byId('lanError').textContent=message
  }
  leave()
 }
 function checksum(sim,signature){
  const snapshot=sim.snapshot()
  const data=JSON.stringify([signature,sim.rules,sim.environment,sim.weather,sim.relays,snapshot.troops,snapshot.players,snapshot.operations,
    snapshot.statsByTeam,snapshot.timers,snapshot.brain,snapshot.winner],(key,value)=>typeof value==='number'?Math.round(value*1000):value)
  let value=2166136261
  for(let i=0;i<data.length;i++)value=Math.imul(value^data.charCodeAt(i),16777619)
  return value>>>0
 }
 function nextBatch(room){
  if(!room.started)return []
  let bytes=-1,count=0
  while(count<16&&count<room.pending.length){
   bytes+=JSON.stringify(room.pending[count]).length+1
   if(bytes>21500)break
   count++
  }
  return room.pending.splice(0,count)
 }
 function launchReady(room,data){
  dialog.close()
  room.coop=data.rules.mode==='coop'
  room.team=room.coop?0:room.seat
  room.commander=room.coop?room.seat:0
  room.netStatus.mode=data.rules.mode
  const factions=room.coop?[data.sides[0],data.rules.enemy]:data.sides
  room.rules={...data.rules,factions,theme:data.theme,personality:'balanced'}
  if(room.coop)room.rules.allies=data.sides
  room.sides=data.sides
  status.textContent='Waiting for both maps · '+summary(room.rules)
  status.hidden=false
  launch(room,data)
  room.last=performance.now()
  const ready=()=>{
   if(room!==active||room.ready)return
   clearTimeout(room.readyTimer)
   if(window.riftLoad?.failed)return leave()
   if(window.riftLoad?.active){
    room.readyTimer=setTimeout(ready,100)
    return
   }
   room.ready=true
   room.last=performance.now()
  }
  requestAnimationFrame(()=>requestAnimationFrame(ready))
  if(!room.ready)room.readyTimer=setTimeout(ready,3500)
 }
 function schedule(room,delay){
  clearTimeout(room.timer)
  room.timer=setTimeout(()=>sync(room),delay)
 }
 async function sync(room){
  if(room!==active||room.view?.winner!=null)return
  const {token,code,tick,seq}=room
  const commands=room.outbox??=nextBatch(room)
  const request=room.request={}
  const start=performance.now()
  let data
  try{
   const state=room.started?{live:true}:{ready:room.ready,signature:room.ready?room.signature:undefined}
   data=await send('sync',{code,token,after:tick,seq:seq+1,...state,
    commands:commands.length?commands:undefined,samples:room.samples.length?room.samples:undefined})
  }catch{
   if(active!==room||room.request!==request)return
   if(performance.now()-room.last>(room.started?24000:120000))return failure(room,'Connection lost')
   if(room.view){
    status.hidden=false
    status.textContent='Reconnecting to host…'
   }
   room.netStatus.retrying=true
   schedule(room,room.retryDelay=room.retryDelay?Math.min(700,room.retryDelay*2):150)
   return
  }
  if(active!==room||room.request!==request)return
  if(data.error)return failure(room,data.error)
  room.last=performance.now()
  const rtt=Math.max(0,room.last-start-(data.waitMs||0))
  room.netStatus.rtt=Math.round(rtt)
  room.retryDelay=0
  room.netStatus.retrying=false
  room.samples=[]
  if(commands.length)room.seq++
  room.outbox=null
  if(!data.waiting){
   if(!room.view){
    if(data.rules.atlas&&!competitive(data.rules.atlas))return failure(room,'Map settings are invalid. Refresh both windows.')
    launchReady(room,data)
   }
   room.started=!data.loading
   room.netStatus.waiting=!room.started
   room.netStatus.verified=data.verified
   if(room.started&&!status.hidden){
    status.hidden=true
    log((room.coop?room.sides.join(' + ')+' vs '+room.rules.enemy:'1 vs 1')+' · '+summary(room.rules))
   }
   let index=0,slice=performance.now()
   room.applying=true
   while(room.tick<data.tick&&room.base.winner===null){
    room.tick++
    while(index<data.commands.length&&data.commands[index][0]===room.tick){
     const [,seat,action]=data.commands[index++]
     const err=applyOrder(room,seat,action)
     if(seat===room.seat&&err)reportFailure(err,action)
    }
    room.base.step(.05)
    if(room.tick===1||room.tick%100===0)room.samples.push([room.tick,checksum(room.base,room.signature)])
    if(room.tick<data.tick&&performance.now()-slice>=6){
     if(globalThis.scheduler?.yield)await globalThis.scheduler.yield()
     else await new Promise(resolve=>setTimeout(resolve,0))
     if(active!==room)return
     slice=performance.now()
    }
   }
   room.applying=false
   room.netStatus.tick=room.tick
   if(room.tick!==tick)room.refresh()
   if(data.left!==null&&room.view.winner===null){
    if(data.left===room.seat)return failure(room,'Connection lost')
    if(room.coop){
     room.solo=true
     room.netStatus.solo=true
     room.netStatus.waiting=false
     status.hidden=true
     for(const command of room.pending.splice(0)){
      const error=applyOrder(room,room.seat,command)
      if(error)reportFailure(error,command)
     }
     room.refresh()
     log('Partner left · Continue solo with both armies')
     return
    }
    room.view.ended='Opponent left the match'
    room.view.winner=0
    status.hidden=true
    return
   }
  }
  // Account for transit and simulation time so they don't add to the poll interval.
  const delay=Math.max(0,Math.min(150,Math.floor((data.nextMs??50)-rtt-(performance.now()-room.last))))
  schedule(room,data.waiting?300:data.loading?160:room.pending.length?0:delay)
 }
 function queued(room,code,team,owner){
  const sim=room.base,shared=!room.coop||sim.defs[code]?.producer==='B2'
  return sim.units.some(u=>u.team===team&&(shared||u.commander===owner)&&u.queue.some(q=>q.code===code))
 }
 function partnerPilot(room,seat){
  if(room.coop&&!room.solo)return room.base.units.find(u=>!u.team&&u.commander!==seat&&u.direct)?.id
 }
 // Check again at the shared tick in case the partner entered Pilot while an order was in flight.
 function sharedOrder(room,seat,cmd){
  const plan=cmd.op==='orders'&&cmd.action==='plan'
  if(cmd.op==='direct'||(!plan&&!Array.isArray(cmd.ids)))return cmd
  const pilot=partnerPilot(room,seat)
  if(!pilot)return cmd
  const excludePilot=group=>({...group,ids:group.ids.filter(id=>id!==pilot)})
  if(plan){
   const groups=cmd.groups.map(excludePilot).filter(group=>group.ids.length)
   return groups.length?{...cmd,groups}:null
  }
  const order=excludePilot(cmd)
  return order.ids.length?order:null
 }
 function applyOrder(room,seat,cmd){
  cmd=sharedOrder(room,seat,cmd)
  if(!cmd)return 'Partner is piloting this unit'
  const sim=room.base
  const team=room.coop?0:seat
  const commander=room.coop?seat:0
  const producer=room.coop&&(cmd.commander===0||cmd.commander===1)?cmd.commander:commander
  const {op,code,x,z}=cmd
  if(['cancel','buy','build'].includes(op)&&!Object.hasOwn(sim.defs,code))return 'Unknown type'
  if(op==='buy')return sim.buy(code,team,producer)
  if(op==='cancel'&&code[0]==='B'){
   const site=sim.players[team].buildQueue.find(item=>item.code===code&&item.id===cmd.site)
   return site?sim.cancelBuild(site.id,team):'Nothing queued'
  }
  if(op==='cancel')return queued(room,code,team,producer)?sim.cancel(code,team,producer):'Nothing queued'
  if(op==='build')return sim.build(code,x,z,team,commander)
  if(op==='strike')return sim.strike(x,z,team)
  if(op==='citadel')return sim.citadel(x,z,team)
  if(op==='doctrine')return sim.chooseDoctrine(code,team)
  if(op==='orders')return sim.orders(cmd,team,commander)
  const units=sim.units.filter(u=>u.team===team&&cmd.ids.includes(u.id))
  if(op==='warp')return sim.warp(units,x,z,team)
  if(op==='direct')return sim.direct(units[0],cmd.input,team,commander,room.solo)
  if(op==='stop')return sim.stop(units)
  if(op==='rally'){
   for(const u of units)if(u.building)u.rally={x,z}
   return ''
  }
  if(op==='order'){
   const target=sim.units.find(u=>u.id===cmd.target)
   return sim.order(units,x,z,sim.visible(target,team)?target:null,!!cmd.advance)
  }
 }
 function connect(map,room){
  room.signature=map.atlas?.signature
  const difficulty=room.coop?room.rules.difficulty:'pvp'
  const sim=room.base=createMatch(map,difficulty,null,room.rules),team=room.team,models=new Map()
  const commander=room.commander
  const own=unit=>unit.team===team?0:1
  // Only blend the rendered copies. Orders, visibility and checksums use the fixed-step simulation.
  const motion=[]
  let frameStart=0,span=50
  function present(now){
   if(!motion.length)return
   const left=Math.max(0,1-(now-frameStart)/span)
   for(const {model,x,z,angle,dx,dz,turn} of motion){
    model.x=x-dx*left
    model.z=z-dz*left
    model.angle=angle-turn*left
   }
   if(!left)motion.length=0
  }
  function queue(cmd){
   cmd=sharedOrder(room,room.seat,cmd)
   if(!cmd)return 'Partner is piloting this unit'
   if(cmd.op==='strike'&&(Math.abs(cmd.x)>FIELD.halfX||Math.abs(cmd.z)>FIELD.halfZ))return 'Outside map'
   if(cmd.op==='order'||cmd.op==='rally'){
    cmd.x=Math.max(-FIELD.halfX,Math.min(FIELD.halfX,cmd.x))
    cmd.z=Math.max(-FIELD.halfZ,Math.min(FIELD.halfZ,cmd.z))
   }
   if(active!==room||room.view.winner!=null)return 'Match closed'
   if(cmd.ids&&(!cmd.ids.length||cmd.ids.length>128))return 'Select units'
   if(cmd.op==='direct'){
    const last=room.pending.at(-1)
    const preserveTap=last?.input?.fire&&last.input.target&&cmd.input&&
     (!cmd.input.fire||cmd.input.target!==last.input.target)
    if(last?.op==='direct'&&last.ids[0]===cmd.ids[0]&&!preserveTap){
     room.pending[room.pending.length-1]=cmd
     return ''
    }
   }
   if(room.pending.length>=64)return 'Waiting for connection'
   const serialized=JSON.stringify(cmd)
   if(serialized.length>21500)return 'Order too large'
   if(room.solo){
    const result=applyOrder(room,room.seat,JSON.parse(serialized))
    room.refresh()
    return result
   }
   room.pending.push(JSON.parse(serialized))
   // An order can overtake an idle poll. Never replace a batch awaiting its acknowledgement.
   if(room.started&&room.pending.length===1&&!room.outbox?.length&&!room.netStatus.retrying&&!room.applying){
    room.outbox=null
    schedule(room,0)
   }
   return ''
  }
  const ids=group=>group.filter(u=>!u.team&&u.hp>0).map(u=>u.id)
  const native=u=>sim.units.find(v=>v.id===u.id)
  const ships=group=>{
   const pilot=partnerPilot(room,room.seat)
   return group.filter(unit=>!unit.team&&unit.code==='11'&&unit.id!==pilot).map(native)
  }
  function cancelBuild(id){
   const site=sim.players[team].buildQueue.find(item=>item.id===id)
   return site?queue({op:'cancel',code:site.code,site:id}):'Nothing queued'
  }
  const view=room.view={
   defs:sim.defs,research:sim.research,events:[],stats:sim.statsByTeam[team],players:[sim.players[team],sim.players[1-team]],
   statsByTeam:[sim.statsByTeam[team],sim.statsByTeam[1-team]],history:sim.history,localTeam:team,netStatus:room.netStatus,
   difficulty,commander,rules:{...sim.rules,atlas:room.rules.atlas,mode:room.rules.mode,
    allies:room.rules.allies,factions:[room.sides[room.seat],room.rules.factions[1-team]]},
   visible:(u,viewer=0,includeObjectives=true)=>{const unit=native(u);return !!unit&&sim.visible(unit,team^viewer,includeObjectives)},
   sight:u=>{const unit=native(u);return unit?sim.sight(unit):0},
   unitInfo(code,faction,u=null){
    const unit=u&&native(u)
    return u&&!unit?null:sim.unitInfo(code,faction||room.sides[room.seat],unit,team)
   },
   cover:sim.cover,
   exitPoint:u=>sim.exitPoint(native(u)),
   contacts:(viewer=0)=>sim.contacts(team^viewer),
   canDoctrine:id=>sim.canDoctrine(id,team),
   chooseDoctrine:id=>sim.canDoctrine(id,team)||queue({op:'doctrine',code:id}),
   plans:()=>sim.plans(team),
   previewLayout:layout=>sim.previewLayout(layout,team,commander),
   orders:cmd=>sim.checkOrders(cmd,team,commander)||queue({...cmd,op:'orders'}),
   relays:sim.relays.map(()=>({})),winner:null,time:0,
   step(dt){
    if(!room.solo)return present(performance.now())
    if(sim.winner!==null)return
    sim.step(dt)
    room.refresh()
   },
   canBuy:(code,owner=commander)=>sim.canBuy(code,team,owner),
   purchaseIssue:(code,owner=commander)=>sim.purchaseIssue(code,team,owner),
   checkBuild:(code,x,z)=>sim.checkBuild(code,x,z,team,commander),
   buildWait:id=>sim.buildWait(id,team),
   cancelBuild,
   buy:(code,owner=commander)=>sim.canBuy(code,team,owner)||queue({op:'buy',code,...room.coop?{commander:owner}:{}}),
   cancel:(code,owner=commander)=>code[0]==='B'?cancelBuild(sim.players[team].buildQueue.findLast(item=>item.code===code)?.id):
    queued(room,code,team,owner)?queue({op:'cancel',code,...room.coop?{commander:owner}:{}}):'Nothing queued',
   build:(code,x,z)=>sim.checkBuild(code,x,z,team,commander)||queue({op:'build',code,x,z}),
   strike:(x,z)=>queue({op:'strike',x,z}),
   canCitadel:(x,z)=>sim.canCitadel(x,z,team),
   citadel:(x,z)=>sim.canCitadel(x,z,team)||queue({op:'citadel',x,z}),
   canWarp:(group,x,z)=>sim.canWarp(ships(group),x,z,team),
   warpPoints:(group,x,z)=>sim.warpPoints(ships(group),x,z,team),
   canDirect:unit=>sim.canDirect(unit&&native(unit),team,commander,room.solo),
   directTarget:(unit,target)=>sim.directTarget(unit&&native(unit),target&&native(target),team,commander,room.solo),
   direct(unit,input){
    const error=view.canDirect(unit)
    if(error)return error
    const controls=input===null?null:sim.directInput(input)
    if(input!==null&&!controls)return 'Invalid pilot controls'
    return queue({op:'direct',ids:[unit.id],input:controls})
   },
   warp:(group,x,z)=>sim.canWarp(ships(group),x,z,team)||queue({op:'warp',ids:ids(group.filter(unit=>unit.code==='11')),x,z}),
   order:(group,x,z,target,advance=false)=>group.some(u=>!u.building)?queue({op:'order',ids:ids(group),target:target?.id||0,x,z,advance}):'Select mobile units',
   stop:group=>queue({op:'stop',ids:ids(group)}),
   rally:(group,{x,z})=>queue({op:'rally',ids:ids(group),x,z})
  }
  const sites=new Map()
  function copy(u){
   if(u?.owner!==undefined&&sites.has(u))return sites.get(u)
   if(!u?.id)return u?.code==='B7'||u?.code==='citadel'?{...u,team:own(u)}:u
   if(!models.has(u.id))models.set(u.id,{})
   return Object.assign(models.get(u.id),u,{team:own(u)})
  }
  room.refresh=()=>{
   const muted=paused()
   const elapsed=sim.time-view.time
   const now=performance.now()
   present(now)
   motion.length=0
   if(room.started&&!room.solo&&!muted&&elapsed>0&&elapsed<=.201&&sim.winner===null){
    span=Math.min(125,Math.max(50,span*.75+elapsed*250))
    for(const unit of sim.units){
     const model=models.get(unit.id)
     if(!model||unit.building||unit.hp<=0||unit.warp||model.warp)continue
     const {x,z,angle}=unit,dx=x-model.x,dz=z-model.z,delta=angle-model.angle
     if(!dx&&!dz&&!delta||dx*dx+dz*dz>64)continue
     motion.push({model,x,z,angle,dx,dz,turn:Math.atan2(Math.sin(delta),Math.cos(delta))})
    }
   }
   frameStart=now
   view.time=sim.time
   view.winner=sim.winner===null?null:sim.winner===-1?-1:sim.winner===team?0:1
   view.weather=sim.weather
   view.environment=sim.environment
   view.reason=sim.reason
   view.objective=sim.objective
   view.units=sim.units.map(copy)
   const localTeam=value=>value==null||value<0?-1:value===team?0:1
   const project=(target,r)=>Object.assign(target,r,{
    owner:localTeam(r.owner),claimant:localTeam(r.claimant),capture:team?-r.capture:r.capture
   })
   sim.relays.forEach((r,i)=>{
    const relay=view.relays[i]
    const bunker=r.bunker&&project(relay.bunker||{},r.bunker)
    project(relay,r)
    relay.bunker=bunker
    sites.set(r,relay)
    if(bunker)sites.set(r.bunker,bunker)
   })
   if(muted)view.events.length=0
   for(const event of sim.events.splice(0)){
    if(event.type==='notice'&&event.team!==undefined&&event.team!==team)continue
    if(event.type==='promotion'&&event.from.team!==team)continue
    const from=copy(event.from),to=copy(event.to)
    let text=event.text
    if(team&&event.type==='notice'&&from?.owner!==undefined){
     const label=view.relays.includes(from)?'Relay':'Bunker'
     text=from.owner<0?label+' neutralized':from.owner?'Enemy captured a '+label.toLowerCase():label+' captured'
    }
    if(!muted)view.events.push({...event,from,to,text})
   }
   if(view.events.length>768)view.events.splice(0,view.events.length-768)
   for(const [id,obj] of models)if(obj.hp<=0)models.delete(id)
   present(now)
  }
  room.refresh()
  return view
 }
 return {connect,leave,openInvite}
}

