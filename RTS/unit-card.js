'use strict'
function createUnitCard({inspect,thumbnail,enabled}){
 const card=document.getElementById('unitCard'),hud=document.getElementById('hud')
 const field=document.getElementById('field'),rail=hud.querySelector('aside')
 const header=hud.querySelector('header'),footer=hud.querySelector('footer')
 const selector='#catalog button[data-code]:not(.tech), #selection[tabindex], #selectedModel[tabindex]'
 const clamp=(value,low,high)=>Math.max(low,Math.min(high,value))
 const number=value=>Number(value.toFixed(2)).toLocaleString('en-US',{maximumFractionDigits:2})
 let anchor=null,selected=null,subject=null,keyboard=false,overField=false
 let nextShow=0,lastPaint=0,lastData='',lastModel='',point={x:0,y:0}
 card.innerHTML=`
  <div class="cardHead">
   <div class="cardPhoto"></div>
   <div><div class="cardFaction"></div><strong class="cardName"></strong><div class="cardRole"></div></div>
  </div>
  <div class="cardHealth"><div><b>Health</b><span></span></div></div>
  <div class="cardShield"><div><b>Shield</b><span></span></div></div>
  <div class="cardMetrics"></div>
  <div class="cardTraits">
   <div><b>Strengths</b><span></span></div>
   <div><b>Weaknesses</b><span></span></div>
  </div>
  <div class="cardLine"></div>
  <div class="cardRequirement" hidden></div>`
 const find=name=>card.querySelector('.card'+name)
 function gauge(name,value,max){
  const row=find(name)
  row.hidden=!max
  if(!max)return
  row.querySelector('span').textContent=number(Math.ceil(value))+' / '+number(Math.ceil(max))
  row.style.setProperty('--fill',clamp(value/max*100,0,100)+'%')
 }
 function paint(data){
  const {model,name,role,faction,relation,enemy,rank,xp,damage,range,sight,speed,interval,banks,damageReduction,cost,seconds,power}=data
  if(lastModel!==model){
   const photo=new Image()
   photo.alt=''
   find('Photo').replaceChildren(photo)
   thumbnail(model,photo)
   lastModel=model
  }
  card.dataset.code=data.code
  card.classList.toggle('enemy',enemy)
  find('Faction').textContent=relation+'  /  '+faction
  find('Name').textContent=name
  find('Role').textContent=role
  gauge('Health',data.hp,data.maxHp)
  gauge('Shield',data.shield,data.maxShield)
  const grid=find('Metrics')
  grid.replaceChildren()
  function metric(label,value){
   const stat=document.createElement('div'),amount=document.createElement('b')
   amount.textContent=value
   stat.append(label,amount)
   grid.append(stat)
  }
  if(damage){
   metric(banks>1?'Damage / bank':'Damage',number(damage))
   metric('Interval',number(interval)+'s')
  }
  if(data.healing){
   metric('Healing',number(data.healing)+' HP')
   metric('Interval',number(data.healInterval)+'s')
  }
  if(range)metric(data.supportRange?'Fire range':damage?'Range':'Reach',number(range))
  if(data.supportRange)metric('Support',number(data.supportRange))
  if(speed)metric('Speed',number(speed))
  if(sight)metric('Sight',number(sight))
  if(damageReduction>0&&!enemy)metric('Reduction',number(Math.round(100*damageReduction))+'%')
  if(power)metric('Power',(power>0?'+':'')+number(power))
  if(banks>1)metric('Banks',number(banks))
  const [strengths,weaknesses]=find('Traits').querySelectorAll('span')
  strengths.textContent=data.code==='I7'?'Auto-ensnare · 50% chance to turn up to 3 enemies for 60s. Retry in 30s on failure or 300s on success. Limit 2 per army.':data.strengths
  weaknesses.textContent=data.weaknesses
  const details=[]
  if(cost)details.push('◆ '+number(cost))
  if(seconds)details.push(number(seconds)+'s')
  if(enemy)details.push('Base stats')
  else if(data.veterancy){
   const current=window.UNIT_RANKS[rank],next=window.UNIT_RANKS[rank+1]
   details.push(current.name+' · '+number(Math.floor(xp))+' XP')
   details.push(next?next.name+' at '+number(next.xp)+' XP':'Maximum rank')
   if(rank){
    const skill=data.healing?'healing speed':data.code==='I5'?'repair speed':data.supportRange?'damage and support speed':'damage'
    details.push('+'+Math.round(current.bonus*100)+'% '+skill+' · −'+Math.round(current.reduction*100)+'% damage taken')
   }
  }
  else if(data.progress<1)details.push(Math.floor(data.progress*100)+'% built')
  const line=find('Line')
  line.hidden=!details.length
  line.textContent=details.join('   ·   ')
  const requirement=find('Requirement')
  requirement.hidden=!data.requirement
  requirement.textContent=data.requirement||''
 }
 function hide(){
  if(anchor)anchor.dataset.code?anchor.setAttribute('aria-describedby','tip'):anchor.removeAttribute('aria-describedby')
  anchor=null;subject=null;keyboard=false;card.hidden=true
 }
 function place(){
  const edge=rail.getBoundingClientRect().left-10,top=header.getBoundingClientRect().bottom+10
  const bottom=footer.getBoundingClientRect().top-10
  const {width,height}=card.getBoundingClientRect()
  let left=10,y=bottom-height
  if(anchor?.dataset.code){
   const box=anchor.getBoundingClientRect()
   left=edge-width
   y=box.top+(box.height-height)*.5
  }else if(!anchor){
   left=point.x+28+width<=edge?point.x+28:point.x-width-28
   y=point.y-height*.4
   if(left<10){
    left=clamp(point.x-width/2,10,edge-width)
    y=point.y-height-28>=top?point.y-height-28:point.y+28
   }
  }
  const room=bottom-top>=height
  y=clamp(y,room?top:8,(room?bottom:innerHeight-8)-height)
  if(!anchor&&left<point.x+10&&left+width>point.x-10&&y<point.y+10&&y+height>point.y-10){
   card.hidden=true
   return
  }
  card.style.left=Math.round(left)+'px'
  card.style.top=Math.round(y)+'px'
 }
 function render(){
  const data=inspect(anchor?.dataset.code||subject?.code,subject)
  if(!data)return hide()
  const stamp=JSON.stringify(data)
  const changed=stamp!==lastData
  if(changed){paint(data);lastData=stamp}
  card.hidden=false
  if(anchor)anchor.setAttribute('aria-describedby',anchor.dataset.code?'unitCard tip':'unitCard')
  place()
  lastPaint=performance.now()
 }
 function open(source,focus){
  if(!source||!enabled())return
  hide()
  anchor=source;keyboard=focus
  if(!anchor.dataset.code)subject=selected
  render()
 }
 function selection(unit){
  if(selected===unit)return
  selected=unit
  if(anchor&&!anchor.dataset.code)hide()
  for(const id of ['selection','selectedModel']){
   const node=document.getElementById(id)
   if(unit)node.tabIndex=0
   else node.removeAttribute('tabindex')
  }
 }
 hud.addEventListener('focusin',event=>{
  if(event.target.matches(':focus-visible'))open(event.target.closest(selector),true)
 })
 hud.addEventListener('focusout',event=>{if(keyboard&&event.target===anchor)hide()})
 function hover(event){
  if(event.buttons)return
  const source=event.target.closest(selector)
  if(source&&(source!==anchor||keyboard))open(source,false)
  else if(!source&&keyboard)hide()
 }
 hud.addEventListener('pointerover',event=>{if(!keyboard)hover(event)})
 hud.addEventListener('pointermove',hover)
 hud.addEventListener('pointerout',event=>{
  if(anchor&&!keyboard&&anchor.contains(event.target)&&!anchor.contains(event.relatedTarget))hide()
 })
 window.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&keyboard&&!card.hidden)event.preventDefault()
  if(event.key!=='Shift'&&event.key!=='Control')hide()
 },true)
 window.addEventListener('pointerdown',()=>{overField=false;hide()},true)
 window.addEventListener('blur',hide)
 window.addEventListener('resize',hide)
 document.getElementById('catalog').addEventListener('scroll',()=>{
  if(!anchor?.dataset.code)return
  if(keyboard||anchor.matches(':hover'))place()
  else hide()
 })
 field.addEventListener('pointerleave',()=>{overField=false;if(!anchor)hide()})
 field.addEventListener('pointermove',event=>{
  if(event.buttons)return
  overField=true
  if(anchor||Math.hypot(event.clientX-point.x,event.clientY-point.y)>8){
   hide()
   point={x:event.clientX,y:event.clientY}
   nextShow=performance.now()+340
  }
 })
 function update(unit){
  if(!enabled()){
   if(anchor||subject)hide()
   return false
  }
  const now=performance.now()
  if(anchor){
   if(!anchor.isConnected||!anchor.getClientRects().length||subject&&subject.hp<=0)hide()
   else if(now-lastPaint>=180)render()
   return false
  }
  if(!overField||!unit){if(subject)hide();return false}
  if(subject!==unit){
   hide()
   subject=unit
   nextShow=now+340
  }
  if(now>=nextShow&&(card.hidden||now-lastPaint>=180))render()
  return !card.hidden
 }
 return {selection,update,hide}
}
