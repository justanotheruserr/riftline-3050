'use strict'
;(()=>{
 const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:0})
 const display=value=>value==null?'—':number.format(value)
 const elapsed=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
 const seconds=value=>display(value)+' s'
 const share=(value,total)=>total?display(value*100/total)+'%':'—'
 const metrics={
  army:['Army value','Replacement cost of all surviving mobile units.'],
  earned:['Credits collected','Cumulative income, excluding starting funds. Includes converted reinforcements.'],
  spent:['Credits spent','Purchases and construction, net of queue refunds.'],
  income:['Income per second','Income rate at each sample, in credits per second.'],
  cash:['Credits available','Unspent credits, including starting funds.'],
  held:['Territory','Relays held without opposition. Contested sites pay neither side.'],
  trained:['Units trained','Completed mobile units, excluding the initial force and reinforcements.'],
  usage:['Production efficiency','Share of total facility time actively training units, in percent.'],
  idle:['Idle seconds','Cumulative seconds across facilities with empty production queues.'],
  lost:['Losses','Units and structures destroyed since the start of the match.'],
  lossValue:['Value lost','Replacement cost of destroyed units and structures. Headquarters cost zero.'],
  tech:['Technology','Completed research projects and adopted doctrines.']
 }
 function node(tag,text,cls){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  if(cls)el.className=cls
  return el
 }
 function table(target,head,rows){
  const grid=node('table'),labels=grid.createTHead().insertRow(),body=grid.createTBody()
  for(const title of head)labels.append(node('th',title))
  for(const record of rows){
   const tr=body.insertRow()
   for(const value of record)tr.insertCell().textContent=value
  }
  target.append(grid)
 }
 function timeline(sim,local){
  const history=sim.history,events=[],sides=['You','Opponent']
  let lead=-1,biggest=null
  for(const frame of history.frames){
   const diff=frame.sides[0].army-frame.sides[1].army
   if(Math.abs(diff)<400)continue
   const ahead=diff>0?0:1
   if(lead!==-1&&lead!==ahead)events.push({t:frame.t,title:'Army lead changed',detail:sides[ahead^local]+' ahead by '+display(Math.abs(diff))+' credits',turn:true})
   lead=ahead
  }
  for(const battle of history.fights){
   const total=battle.count[0]+battle.count[1],swing=Math.abs(battle.value[0]-battle.value[1])
   if(!battle.hq&&total<3&&battle.value[0]+battle.value[1]<750)continue
   const hq=battle.hq===3?'Both headquarters fell':battle.hq&(1<<local)?'Your headquarters fell':'Enemy headquarters fell'
   const event={t:battle.end,title:battle.hq?hq:'Engagement · '+display(total)+' lost',battle,swing,
    detail:battle.hq&&!battle.value[0]&&!battle.value[1]?'Command center destroyed':
     'Value lost · You '+display(battle.value[local])+' / Opponent '+display(battle.value[1-local])}
   events.push(event)
   if(swing>0&&(!biggest||swing>biggest.swing))biggest=event
  }
  if(biggest){
   biggest.turn=true
   biggest.title+=' · Biggest loss difference'
  }
  for(const item of history.captures){
   events.push({t:item.t,title:'Relay '+(item.index+1)+' captured',detail:sides[item.team^local],site:item.index})
  }
  events.push({t:Math.max(history.frames.at(-1).t,sim.time),title:'Match ended',detail:sim.ended||sim.reason||(sim.winner===0?'Victory':sim.winner===1?'Defeat':'Draw')})
  return events.sort((a,b)=>a.t-b.t)
 }
 function drawMap(canvas,terrain,sim,frame,local,colors,highlight){
  const ctx=canvas.getContext('2d'),width=canvas.width,height=canvas.height
  const {halfX,halfZ}=window.FIELD||{halfX:320,halfZ:216}
  const xPos=x=>(x/halfX+1)*width/2,zPos=z=>(z/halfZ+1)*height/2
  ctx.fillStyle='#0a1d28';ctx.fillRect(0,0,width,height)
  if(terrain?.width){
   ctx.globalAlpha=.52;ctx.drawImage(terrain,0,0,width,height);ctx.globalAlpha=1
   ctx.fillStyle='#04121f4a';ctx.fillRect(0,0,width,height)
  }
  ctx.fillStyle='#b0edff21'
  for(let i=1;i<8;i++){
   ctx.fillRect(width*i/8,0,1,height)
   ctx.fillRect(0,height*i/8,width,1)
  }
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  const code=index=>alphabet.indexOf(frame.dots[index])
  const ring=(x,y,r,color)=>{
   ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke()
  }
  for(let i=frame.dots.length-4;i>=0;i-=4){
   const id=code(i),type=id&7,xy=code(i+2)
   const x=((code(i+1)<<3)+(xy>>3))*width/511,y=(((xy&7)<<6)+code(i+3))*height/511
   const color=colors[(id>>3)^local]
   ctx.fillStyle=color;ctx.strokeStyle='#04131e';ctx.lineWidth=2
   ctx.beginPath()
   if(type===0)ctx.arc(x,y,5.5,0,2*Math.PI)
   else if(type===3){ctx.moveTo(x,y-9);ctx.lineTo(x+7,y+6);ctx.lineTo(x-7,y+6);ctx.closePath()}
   else ctx.rect(x-7,y-7,14,14)
   if(type!==4)ctx.fill()
   else ctx.strokeStyle=color
   ctx.stroke()
   if(type===2)ring(x,y,23,color)
  }
  ctx.font='bold 21px Consolas,monospace';ctx.textBaseline='middle';ctx.textAlign='center'
  sim.relays.forEach((relay,index)=>{
   const x=xPos(relay.x),y=zPos(relay.z),owner=frame.sites[index]
   ctx.fillStyle=owner===-1?'#bbcccf':owner===2?'#ffe58b':colors[owner^local]
   ctx.strokeStyle='#081520';ctx.lineWidth=3
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.fillRect(-15,-15,30,30);ctx.strokeRect(-15,-15,30,30);ctx.restore()
   ctx.fillStyle='#04131e';ctx.fillText(index+1,x,y+1)
  })
  const focus=highlight?.battle||sim.relays[highlight?.site]
  if(focus){
   ring(xPos(focus.x),zPos(focus.z),38,'#f3ffac')
   ring(xPos(focus.x),zPos(focus.z),31,'#f3ffac88')
  }
 }
 function drawChart(canvas,frames,local,colors,metric,current){
  const ctx=canvas.getContext('2d'),width=canvas.width,height=canvas.height
  const left=91,right=width-18,bottom=height-44,top=25,start=frames[0].t,span=frames.at(-1).t-start||1
  const max=Math.max(1,...frames.flatMap(frame=>frame.sides.map(side=>side[metric]||0)))
  const min=Math.min(0,...frames.flatMap(frame=>frame.sides.map(side=>side[metric]||0)))
  const maxY=metric==='usage'?100:Math.ceil(max),minY=Math.floor(min)
  const x=frame=>left+(frame.t-start)/span*(right-left)
  const y=value=>bottom-(value-minY)/(maxY-minY)*(bottom-top)
  ctx.clearRect(0,0,width,height)
  ctx.font='21px Consolas,monospace';ctx.textBaseline='middle';ctx.textAlign='right'
  const steps=Math.min(4,maxY-minY)
  for(let i=0;i<=steps;i++){
   const value=Math.round(minY+(maxY-minY)*i/steps)
   ctx.fillStyle='#33505c';ctx.fillRect(left,y(value),right-left,1)
   ctx.fillStyle='#afc7cf';ctx.fillText(display(value),left-13,y(value),left-15)
  }
  ctx.textAlign='left';ctx.fillText(elapsed(start),left,height-14)
  ctx.textAlign='right';ctx.fillText(elapsed(frames.at(-1).t),right,height-14)
  ctx.fillStyle='#def5f522';ctx.fillRect(x(current),top,right-x(current),bottom-top)
  ctx.fillStyle='#def5f5';ctx.fillRect(x(current)-1,top,2,bottom-top)
  for(let side=0;side<2;side++){
   ctx.beginPath();ctx.strokeStyle=colors[side];ctx.lineWidth=4;ctx.lineJoin='round'
   ctx.setLineDash(side?[11,8]:[])
   let previous
   for(const frame of frames){
    const value=frame.sides[side^local][metric]
    if(value==null)continue
    if(previous===undefined)ctx.moveTo(x(frame),y(value))
    else{
     if(!['earned','cash','usage','idle'].includes(metric))ctx.lineTo(x(frame),y(previous))
     ctx.lineTo(x(frame),y(value))
    }
    previous=value
   }
   ctx.stroke();ctx.setLineDash([])
   const value=current.sides[side^local][metric]
   if(value!=null){
    ctx.beginPath();ctx.arc(x(current),y(value),side?5:9,0,2*Math.PI);ctx.fillStyle=colors[side];ctx.fill()
   }
  }
 }
 window.mountReview=(sim,container,terrain)=>{
  const history=sim.history
  if(sim.winner==null||!history?.frames?.length)return
  const frames=history.frames,local=sim.localTeam===1?1:0
  const colors=document.getElementById('palette')?.checked?['#72cdff','#ffad4e']:['#76edf8','#ff8972']
  const launch=node('button','Match review & replay  →')
  launch.id='reviewMatch';launch.setAttribute('aria-haspopup','dialog')
  const dialog=node('dialog');dialog.id='matchReview';dialog.setAttribute('aria-labelledby','reviewTitle')
  container.append(launch,dialog)
  const find=selector=>dialog.querySelector(selector)
  dialog.innerHTML=`
   <div class="rv-head"><div><div class="rv-kicker">RIFTLINE &nbsp; / &nbsp; AFTER ACTION</div><h2 id="reviewTitle">Match review</h2></div>
   <button id="reviewClose">Back to result</button></div>
   <div class="rv-source"></div>
   <div class="rv-main">
    <div class="rv-atlas">
     <canvas id="reviewMap" width="800" height="540" aria-label="Historical map of forces and relay ownership"></canvas>
     <div class="rv-key">● Ground &nbsp; ▲ Air &nbsp; ■ Base &nbsp; ◇ Relay &nbsp; <span>Gold = contested</span></div>
    </div>
    <div class="rv-plot">
     <select id="reviewMetric" aria-label="Compare both sides over time"></select>
     <div class="rv-values"><div>You <b></b></div><div>Opponent <b></b></div></div>
     <canvas id="reviewChart" width="880" height="290" aria-label="Comparison over time. Use the timeline below to seek."></canvas>
     <div class="rv-description"></div>
    </div>
   </div>
   <div class="rv-transport">
    <button id="reviewPlay">Play</button>
    <button id="reviewPrev" aria-label="Previous sample">‹</button>
    <button id="reviewNext" aria-label="Next sample">›</button>
    <input id="reviewSeek" type="range" min="0" step="1" aria-label="Match timeline">
    <output id="reviewTime"></output>
    <select id="reviewSpeed" aria-label="Replay speed"><option value="1">1×</option><option value="4">4×</option><option value="12" selected>12×</option><option value="30">30×</option></select>
   </div>
   <div class="rv-tabs" role="group" aria-label="Match details"></div>
   <div class="rv-detail"></div>
   <details class="rv-tips"><summary>Ideas for your next match</summary></details>`
  const play=find('#reviewPlay'),range=find('#reviewSeek'),metric=find('#reviewMetric'),detail=find('.rv-detail')
  const chart=find('#reviewChart'),map=find('#reviewMap'),speed=find('#reviewSpeed')
  const totals=[history.totals[local],history.totals[1-local]],last=frames.length-1
  const events=timeline(sim,local)
  const duration=sim.time-history.start
  const fmt=(key,value)=>display(value)+(key==='usage'&&value!=null?'%':'')
  const names=['You','Opponent']
  const sampleNote=['Map samples every '+history.stride+' s',history.start>0?'Recording began at '+elapsed(history.start)+' on resume. Earlier history is unavailable.':'',
   sim.time-frames[last].t>.1?'Last sample at '+elapsed(frames[last].t):'',
   frames.some(f=>f.omitted)?'Dense map samples omit some buildings.':''].filter(Boolean)
  find('.rv-source').textContent=sampleNote.join('  ·  ')
  dialog.style.setProperty('--you',colors[0]);dialog.style.setProperty('--foe',colors[1])
  for(const [key,[name]] of Object.entries(metrics))metric.add(new Option(name,key))
  let index=last,timer=null,selected=null
  range.max=last
  function seek(position,item=null){
   index=Math.min(last,Math.max(0,position))
   if(!item&&selected)find('.rv-events .active')?.classList.remove('active')
   selected=item
   range.value=index
   const frame=frames[index],key=metric.value
   find('#reviewTime').textContent=elapsed(frame.t)+' / '+elapsed(frames[last].t)
   range.setAttribute('aria-valuetext',elapsed(frame.t))
   find('#reviewNext').disabled=index===last
   find('#reviewPrev').disabled=index===0
   dialog.querySelectorAll('.rv-values b').forEach((label,side)=>label.textContent=fmt(key,frame.sides[side^local][key]))
   find('.rv-description').textContent=metrics[key][1]
   drawChart(chart,frames,local,colors,key,frame)
   drawMap(map,terrain,sim,frame,local,colors,item)
  }
  function stop(){
   clearTimeout(timer);timer=null;play.textContent='Play'
  }
  function advance(){
   if(index===last||!dialog.open)return stop()
   play.textContent='Pause'
   timer=setTimeout(()=>{seek(index+1);advance()},Math.max(35,1000*(frames[index+1].t-frames[index].t)/Number(speed.value)))
  }
  function jump(time,item){
   stop()
   const next=frames.findIndex(frame=>frame.t>=time)
   seek(next<0?last:next,item)
  }
  launch.onclick=()=>{dialog.showModal();dialog.scrollTop=0;seek(index)}
  find('#reviewClose').onclick=()=>dialog.close()
  dialog.onclose=stop
  dialog.onkeydown=event=>event.stopPropagation()
  play.disabled=last===0
  play.onclick=()=>{
   if(timer!=null)return stop()
   if(index===last)seek(0)
   advance()
  }
  find('#reviewPrev').onclick=()=>{stop();seek(index-1)}
  find('#reviewNext').onclick=()=>{stop();seek(index+1)}
  range.oninput=()=>{stop();seek(Number(range.value))}
  speed.onchange=()=>{if(timer!=null){stop();advance()}}
  metric.onchange=()=>seek(index,selected)
  chart.onclick=event=>{
   const ratio=(event.offsetX/chart.clientWidth*chart.width-91)/(chart.width-109)
   jump(frames[0].t+ratio*(frames[last].t-frames[0].t))
  }
  function compare(rows){
   table(detail,['Match totals',...names],rows.map(([label,get])=>[label,...[0,1].map(get)]))
  }
  function eventList(items){
   const list=node('div',null,'rv-events')
   for(const item of items){
    const button=node('button')
    button.append(node('time',item.baseline?'Earlier':elapsed(item.t)),node('strong',item.title),node('span',item.detail))
    if(item.turn)button.className='rv-turn'
    button.onclick=()=>{
     jump(item.t,item)
     for(const other of list.children)other.classList.toggle('active',other===button)
     dialog.scrollTop=0
    }
    list.append(button)
   }
   detail.append(list)
  }
  function moments(){
   detail.append(node('div','Select an event to see the next map sample. Lime marks changes in the army lead and the most uneven battle.','rv-note'))
   eventList(events)
  }
  function economy(){
   compare([
    ['Credits collected',i=>display(sim.players[i].earned)],
    ['Net spent',i=>display(sim.players[i].spent)],
    ['Credits left',i=>display(sim.players[i].credits)],
    ['Structures completed',i=>display(sim.statsByTeam[i].constructed)],
    ['Relays captured',i=>display(sim.statsByTeam[i].captures)],
    ['Average relay share',i=>share(totals[i].control,duration*sim.relays.length)],
    ['Held a majority',i=>seconds(totals[i].majority)],
    ['Power deficit',i=>seconds(totals[i].power)]
   ])
   detail.append(node('div','Relay share averages uncontested ownership across the recorded time. Spending includes refunds.','rv-note'))
  }
  function production(){
   const efficiency=line=>share(line.busy,line.busy+line.blocked+line.idle)
   compare([
    ['Units trained',i=>display(sim.statsByTeam[i].trained)],
    ['Production efficiency',i=>efficiency(totals[i])],
    ['Training time',i=>seconds(totals[i].busy)],
    ['Idle time',i=>seconds(totals[i].idle)],
    ['Waiting to deploy',i=>seconds(totals[i].blocked)]
   ])
   const facilities=Object.entries(totals[0].codes).map(([code,line])=>[
    window.ROSTER?.find(item=>item.id===code)?.name||code,efficiency(line),seconds(line.idle),
    efficiency(totals[1].codes[code]),seconds(totals[1].codes[code].idle)])
   table(detail,['Facility','You','Idle','Opponent','Idle'],facilities)
   detail.append(node('div','Seconds add up across completed facilities. Empty queues count as idle. Research labs are separate.','rv-note'))
  }
  function effectiveness(){
   compare([
    ['Army value at last sample',i=>display(frames[last].sides[i^local].army)],
    ['Units & structures lost',i=>display(sim.statsByTeam[i].lost)],
    ['Value lost',i=>display(totals[i].lossValue)],
    ['Enemies destroyed',i=>display(sim.statsByTeam[i].destroyed)]
   ])
   names.forEach((side,index)=>{
    const rows=Object.entries(sim.statsByTeam[index].byCode||{}).sort((a,b)=>b[1].damage-a[1].damage).map(([code,stats])=>{
     const id=code.startsWith('B')?code:sim.players[index].faction+'-'+code
     const entry=window.ROSTER?.find(item=>item.id===id)
     return [entry?.kit||entry?.name||code,display(stats.damage),display(stats.kills),display(stats.losses)]
    })
    if(rows.length)table(detail,[side,'Damage','Kills','Lost'],rows)
   })
   detail.append(node('div','Damage includes shields. Only types that dealt damage or took losses appear.','rv-note'))
  }
  function technology(){
   if(!history.tech.length)return detail.append(node('div','Neither side completed research or adopted a doctrine.','rv-note'))
   eventList(history.tech.map(item=>{
    const choice=window.STRATEGY?.doctrines.find(option=>option.id===item.code)
    return {...item,title:choice?.name||sim.defs[item.code]?.name||item.code,
     detail:names[item.team^local]+' · '+(choice?'Doctrine':'Research')}
   }))
  }
  for(const [label,show] of Object.entries({'Key moments':moments,Economy:economy,Production:production,Effectiveness:effectiveness,Technology:technology})){
   const button=node('button',label)
   find('.rv-tabs').append(button)
   button.onclick=()=>{
    for(const other of find('.rv-tabs').children){
     other.setAttribute('aria-pressed',String(other===button));other.classList.toggle('active',other===button)
    }
    detail.replaceChildren();show()
   }
   if(show===moments)button.click()
  }
  const tips=find('.rv-tips'),mine=totals[0],foe=totals[1]
  if(mine.power>=10)tips.append(node('p','Your grid ran short for '+seconds(mine.power)+'. Add a reactor before expanding production.'))
  if(duration>50&&foe.control-mine.control>duration*.5)tips.append(node('p','You held '+share(mine.control,duration*sim.relays.length)+' of relay time against '+share(foe.control,duration*sim.relays.length)+'. Try contesting a second site earlier.'))
  if(mine.codes.B9.idle>30&&sim.players[0].credits>=600)tips.append(node('p','Your barracks had '+seconds(mine.codes.B9.idle)+' of empty queues and you finished with '+display(sim.players[0].credits)+' credits. If you have room, queue reinforcements between engagements.'))
  tips.hidden=tips.childElementCount<2
 }
})()
