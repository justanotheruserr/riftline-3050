'use strict'
const field=id=>document.getElementById(id)
function row(parent,title,detail,action=''){
 const item=document.createElement('div')
 item.className='line'
 const name=document.createElement('b'), info=document.createElement('span')
 name.textContent=title
 info.textContent=detail
 item.append(name,info,action)
 field(parent).append(item)
}
async function activate(state,build){
 if(!confirm('Switch from '+state.live.active+' to '+build+'? The relay will restart and players will need to refresh.'))return
 try{
  const response=await fetch('/activate',{method:'POST',headers:{'Content-Type':'application/json','X-Operator':state.token},body:JSON.stringify({from:state.live.active,build})})
  if(!response.ok)throw Error('Release switch was declined. Check active rooms and reload the console.')
 }catch(error){alert(error.message)}
 refresh()
}
let previous=''
async function refresh(){
 try{
  const response=await fetch('/status')
  if(!response.ok)throw Error()
  const state=await response.json()
  const {rooms,live,builds,available,canSwitch}=state
  field('time').textContent='Updated '+new Date().toLocaleTimeString()
  field('state').textContent=live.state
  field('live').textContent=live.active
  field('rooms').textContent=available?rooms.length:'—'
  field('online').textContent=available?rooms.flatMap(room=>room.players).filter(player=>player.connected).length:'—'
  field('players').replaceChildren()
  if(!rooms.length)row('players',available?'No open rooms':'Activity unavailable',available?'New matches will appear here.':'Player counts require a current relay feed.')
  for(const room of rooms){
   const players=room.players.map(player=>player.faction+(player.connected?' • online':' • idle '+player.idleSeconds+'s')).join('   /   ')
   row('players',room.mode.toUpperCase()+' • '+room.theme,players,(room.started?'In play':'Lobby')+' · '+Math.floor(room.seconds/60)+' min')
  }
  const signature=JSON.stringify([live.active,builds,canSwitch,state.history])
  if(previous===signature)return
  previous=signature
  field('policy').textContent=canSwitch?'Choose a staged build. Switching briefly restarts multiplayer.':'Updates are paused while rooms are open or the server is unavailable.'
  field('builds').replaceChildren()
  for(const entry of builds){
   const current=entry.build===live.active
   const action=document.createElement(current?'b':'button')
   if(current){action.textContent='Live';action.className='active'}
   else{
    action.textContent=builds.indexOf(entry)>builds.findIndex(option=>option.build===live.active)?'Roll back':'Publish'
    action.disabled=!canSwitch
    action.onclick=()=>activate(state,entry.build)
   }
   row('builds','v'+entry.build,entry.changed+' changed files · '+(entry.bytes/1048576).toFixed(2)+' MB · Protocol '+entry.protocol,action)
  }
  field('changes').replaceChildren()
  for(const change of state.history.reverse())row('changes',change.previous+' → '+change.build,'Requested '+new Date(change.time*1000).toLocaleString())
  if(!state.history.length)row('changes','No changes yet','Release requests will appear here.')
 }catch{
  field('state').textContent='Disconnected'
  field('time').textContent='Check your SSH connection'
  for(const button of document.querySelectorAll('button'))button.disabled=true
  previous=''
 }
}
refresh()
setInterval(refresh,5000)
