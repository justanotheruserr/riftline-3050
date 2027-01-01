'use strict'
window.createCommandUI=function(ctx){
 const el=id=>document.getElementById(id)
 const read=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
 const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
 const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
 const button=(name,fn,tip)=>{const node=document.createElement('button');node.textContent=name;node.onclick=fn;if(tip)node.title=tip;return node}
 const prefKey='riftline.client.1',saved=read(prefKey,{})
 const settings=[...el('settings').querySelectorAll('input,select')]
 const defaults={army:'f',attack:'q',halt:'x',hold:'g',home:'h',mapToggle:'m',ops:'o',pilot:'v'}
 const captions={army:'Select army',attack:'Attack-move',halt:'Stop',hold:'Hold position',home:'Home',mapToggle:'Map',ops:'Orders',pilot:'Pilot unit'}
 const validKey=k=>/^[a-z]$/.test(k)&&!'wasd'.includes(k)
 let keys={...defaults},capture=''
 if(saved.keys&&!saved.keys.pilot)saved.keys.pilot=[...'vplkntuy'].find(k=>!Object.values(saved.keys).includes(k))
 if(saved.keys&&!saved.keys.hold)saved.keys.hold=[...'gjklbcnt'].find(k=>!Object.values(saved.keys).includes(k))
 if(Object.keys(keys).every(k=>validKey(saved.keys?.[k]))&&new Set(Object.keys(keys).map(k=>saved.keys[k])).size===Object.keys(keys).length){
  for(const k in keys)keys[k]=saved.keys[k]
 }
 for(const item of settings){
  const value=saved[item.id]
  if(item.type==='checkbox')item.checked=typeof value==='boolean'?value:item.id==='motion'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  else if(item.type==='range'&&Number.isFinite(+value))item.value=value
  else if(item.options&&Array.from(item.options).some(o=>o.value===value))item.value=value
  if(item.type==='range'){
   const display=document.createElement('output')
   display.setAttribute('for',item.id)
   const update=()=>{display.value=item.value+'%'}
   update()
   item.addEventListener('input',update)
   item.after(display)
  }
 }
 const serialize=()=>{
  const prefs={keys}
  for(const item of settings)prefs[item.id]=item.type==='checkbox'?item.checked:item.value
  if(!write(prefKey,prefs))text(el('keysNotice'),'Settings apply for this session only.')
 }
 function bind(){
  el('bindings').replaceChildren()
  for(const [id,k] of Object.entries(keys)){
   const face=k.toUpperCase(),item=el(id)
   item.setAttribute('aria-keyshortcuts',face)
   const badge=item.querySelector('small')
   if(badge){
    badge.textContent=face
    badge.setAttribute('aria-hidden','true')
    if(id!=='pilot')item.title=item.title.replace(/ \[[A-Z]\]$/,'')+' ['+face+']'
   }
   const btn=button(captions[id],()=>{capture=id;bind()})
   const tag=document.createElement('kbd')
   tag.textContent=capture===id?'…':face;btn.append(tag);btn.classList.toggle('active',capture===id)
   el('bindings').append(btn)
  }
  for(const node of document.querySelectorAll('[data-combo]'))node.textContent=node.dataset.combo.split(' ').map(k=>keys[k].toUpperCase()).join(' / ')
  mapLabel()
 }
 function mapLabel(){
  const full=el('mapToggle').getAttribute('aria-pressed')==='true'
  el('mapToggle').textContent=(full?'Back':'Map')+' · '+keys.mapToggle.toUpperCase()
  el('mapToggle').title='Toggle full map ('+keys.mapToggle.toUpperCase()+')'
 }
 function shortcut(key){return Object.keys(keys).find(k=>keys[k]===key)}
 function stopCapture(){capture='';bind();text(el('keysNotice'),'Choose a key, then press a letter. Esc cancels.')}
 bind()
 el('resetKeys').onclick=()=>{keys={...defaults};stopCapture();serialize()}
 document.addEventListener('keydown',e=>{
  if(!capture||!el('panel').open)return
  e.preventDefault();e.stopPropagation()
  const key=e.key.toLowerCase()
  if(key==='escape')return stopCapture()
  if(!validKey(key)||e.altKey||e.ctrlKey||e.metaKey)return text(el('keysNotice'),'Choose a letter other than W, A, S, D.')
  const old=shortcut(key)
  if(old&&old!==capture)keys[old]=keys[capture]
  keys[capture]=key;stopCapture();serialize()
 },true)
 const manual=(tab='manual',end=false)=>{
  if(capture)stopCapture()
  const lobby=!el('lobby').hidden
  el('panelTabs').hidden=end
  el('overviewTab').hidden=lobby
  for(const [id,content] of [['overviewTab','overview'],['manualTab','manual'],['optionsTab','settings']]){
   el(content).hidden=end||tab!==content
   el(id).classList.toggle('active',tab===content)
  }
  if(lobby)text(el('heading'),tab==='manual'?'Field manual':'Settings')
  if(!end&&tab==='overview'){
   const sim=ctx.sim(),army=sim.units.filter(unit=>!unit.team&&!unit.building)
   text(el('frontName'),el('sector').textContent+'  ·  '+el('time').textContent)
   text(el('frontGoal'),sim.mission?sim.objective:sim.rules.victory==='control'?'Hold a majority of relays for 90 seconds or destroy enemy HQ.':'Defend your command center and destroy the enemy HQ.')
   text(el('frontRelays'),sim.relays.filter(site=>site.owner===0).length+' / '+sim.relays.length)
   text(el('frontUnits'),String(army.length))
   text(el('frontRanks'),String(army.reduce((sum,u)=>sum+(u.rank||0),0)))
   text(el('frontTech'),sim.research.filter(code=>sim.players[0].tech[code]).length+' / '+sim.research.length)
  }
 }
 el('overviewTab').onclick=()=>manual('overview')
 el('manualTab').onclick=()=>manual()
 el('optionsTab').onclick=()=>manual('settings')
 el('options').onclick=()=>{
  el('guide').click()
  manual('settings')
  el('optionsTab').focus({preventScroll:true})
 }
 for(const bar of document.querySelectorAll('#levels,#theater,#modes,#panelTabs,#opTabs,#chapters')){
  const update=()=>{
   for(const control of bar.querySelectorAll('button:not([aria-haspopup])'))control.setAttribute('aria-pressed',String(control.classList.contains('active')))
  }
  new MutationObserver(update).observe(bar,{childList:true,subtree:true,attributeFilter:['class']})
  update()
 }
 function scaleUI(){
  const ratio=Number(el('interfaceSize').value)/100
  document.documentElement.style.setProperty('--interface',String(innerWidth<1024?Math.min(1,ratio):ratio))
  document.documentElement.classList.toggle('reduce-motion',el('motion').checked)
 }
 scaleUI()
 el('settings').oninput=event=>{scaleUI();serialize();ctx.applySettings(event.target.id)}
 const ruleFields=['personality','weather','logistics','victory']
 const defaultsRules={personality:'balanced',weather:false,logistics:false,victory:'hq'}
 function cleanRules(data={}){
  return {personality:Object.hasOwn(STRATEGY.personalities,data.personality)?data.personality:'balanced',
   weather:data.weather===true,logistics:data.logistics===true,victory:data.victory==='control'?'control':'hq'}
 }
 let options=cleanRules(read('riftline.rules.1',defaultsRules))
 for(const [id,info] of Object.entries(STRATEGY.personalities))el('personality').add(new Option(info.name,id))
 const rules=(theme,mission)=>({...mission?defaultsRules:options,factions:[el('side').value,el('enemy').value],theme})
 function applyWeather(weather){
  options.weather=weather
  write('riftline.rules.1',options)
  traits()
 }
 function traits(){
  const info=STRATEGY.factions[el('side').value]
  el('factionTrait').textContent=info?info.desc:''
  el('rulesSummary').textContent=[STRATEGY.personalities[options.personality].name,options.victory==='hq'?'HQ':'Control',options.weather?'Weather':'',options.logistics?'Supply':''].filter(Boolean).join(' · ')
  el('winText').textContent=options.victory==='control'?'Hold a relay majority for 90 seconds or destroy enemy HQ.':'Destroy enemy HQ. Capture relays to earn credits.'
 }
 function explain(){
  el('aiTrait').textContent=STRATEGY.personalities[el('personality').value].desc
  el('victoryTip').textContent=el('victory').value==='hq'?'Protect your command center and destroy the opposing one.':'Hold a majority of relays for 90 seconds or destroy the opposing command center.'
 }
 el('rulesButton').onclick=()=>{
  const labels=[]
  for(const id of ['side','enemy']){
   const row=document.createElement('p'),info=STRATEGY.factions[el(id).value]
   const label=document.createElement('b');label.textContent=(id==='side'?'You':'Rival')+' · '+info.name+'   '
   row.append(label,info.desc);labels.push(row)
  }
  el('matchTraits').replaceChildren(...labels)
  for(const id of ruleFields)el(id)[el(id).type==='checkbox'?'checked':'value']=options[id]
  explain();el('rulesDialog').showModal()
 }
 el('rulesDialog').onchange=explain
 el('rulesCancel').onclick=()=>el('rulesDialog').close()
 el('rulesApply').onclick=()=>{
  for(const id of ruleFields)options[id]=el(id)[el(id).type==='checkbox'?'checked':'value']
  write('riftline.rules.1',options);traits();el('rulesDialog').close()
 }
 function loadMatch(slot){
  const raw=localStorage.getItem(slot)
  if(!raw)return null
  const data=JSON.parse(raw),state=data?.state
  const number=Number.isFinite,point=v=>number(v?.x)&&number(v?.z)
  const invalid=()=>{throw Error('Saved match is unreadable or belongs to another version.')}
  if(!state||state.winner!=null||!number(state.time)||state.time<0||!teams.includes(data.side)||!teams.includes(data.enemy)
   ||!['grass','desert','snow'].includes(data.theme)||!['normal','easy','hard'].includes(data.difficulty)
   ||!(data.atlas?[4,7,10]:[1,2,4,7]).includes(data.scale??1)||data.seed!=null&&!Number.isInteger(data.seed))invalid()
  if(data.atlas&&(state.missionId||!validAtlasRecipe(data.atlas)||data.atlas.scale!==data.scale||data.atlas.seed!==data.seed||
     data.atlas.sites!==state.sites?.length||Atlas.layouts[data.atlas.layout].theme!==data.theme))invalid()
  if(state.missionId&&!CAMPAIGN.some(v=>v.id===state.missionId&&v.faction===data.side&&v.enemy===data.enemy&&v.theme===data.theme))invalid()
  if(!Array.isArray(state.troops)||!state.troops.length||!Array.isArray(state.players)||state.players.length!==2
   ||!Array.isArray(state.sites)||![3,5].includes(state.sites.length)||!Array.isArray(state.timers)||state.timers.length<7
   ||!state.stats&&!state.statsByTeam)invalid()
  for(const [i,p] of state.players.entries())if(p?.team!==i||!number(p.credits)||!p.tech||!p.cooldowns)invalid()
  const ids=new Set()
  for(const u of state.troops){
   if(!point(u)||!Number.isInteger(u.id)||ids.has(u.id)||![0,1].includes(u.team)||!number(u.hp)||!number(u.alt)||!number(u.progress)
    ||!Array.isArray(u.queue)||!Array.isArray(u.path)||!u.path.every(point)||u.goal&&!point(u.goal)||u.resume&&!point(u.resume.p))invalid()
   if(u.xp!==undefined&&(!number(u.xp)||u.xp<0||u.xp>UNIT_RANKS.at(-1).xp))invalid()
   if(u.rank!==undefined&&(!Number.isInteger(u.rank)||!UNIT_RANKS[u.rank]))invalid()
   ids.add(u.id)
  }
  for(const site of state.sites)if(![-1,0,1].includes(site?.owner)||!number(site.capture))invalid()
  if(!Array.isArray(data.camera)||data.camera.length!==3||!data.camera.every(number)||data.camera[2]<6)data.camera=null
  data.felled=Array.isArray(data.felled)?data.felled.filter(Number.isInteger):[]
  return data
 }
 function restore(sim,data){
  if(sim.relays.length!==data.state.sites.length||data.state.troops.some(u=>!Object.hasOwn(sim.defs,u.code)
    ||!sim.defs[u.code].hp||u.queue.some(v=>!Object.hasOwn(sim.defs,v?.code))))throw Error('Unknown saved roster or map.')
  if(data.state.players.some(p=>sim.research.some(code=>Object.hasOwn(p.tech,code)&&typeof p.tech[code]!=='boolean')))throw Error('Invalid research progress.')
  sim.restore(data.state)
  const groups={}
  for(const [key,ids] of Object.entries(data.groups||{}))if(/^[1-9]$/.test(key)&&Array.isArray(ids))groups[key]=sim.units.filter(u=>!u.team&&u.hp>0&&ids.includes(u.id))
  return groups
 }
 const tools=createOperationsPanel(ctx,{el,text,button,read,write})
 return {...tools,shortcut,keys,manual,mapLabel,rules,traits,applyWeather,loadMatch,restore,scaleUI}
}

function createOperationsPanel(ctx,{el,text,button,read,write}){
 const {sim,selected,setMode,mode,choose,title,log,jump}=ctx
 const root=el('operations'),body=el('toolBody')
 const open=()=>!root.hidden
 const placing=()=>['waypoint','capture','layout'].includes(mode())
 const letters='ABCD',routeColors=['#bcf778','#7eedff','#ffd378','#c1b0ff']
 const formations={grid:'Auto grid',line:'Line',column:'Column',wedge:'Wedge',screen:'Screen'}
 const stances={auto:'Automatic',hold:'Hold position',passive:'Passive',aggressive:'Aggressive',returnFire:'Stop fire and move'}
 const names={auto:'Return fire while moving. Respond to nearby threats when idle.',hold:'Stay in place and engage in range.',passive:'Only fire at a target you designate.',aggressive:'Seek nearby threats.',returnFire:'When fired on, the whole formation stops to engage the attackers, then resumes its route.'}
 const mobiles=()=>selected().filter(u=>u.hp>0&&!u.team&&!u.building)
 const own=()=>sim().units.filter(u=>u.hp>0&&!u.team)
 const filters={
  Idle:u=>!u.path.length&&!u.moving&&!u.target&&!u.response&&!u.hunt,
  Damaged:u=>u.hp<u.maxHp*.6,
  Ground:u=>!u.air,
  Air:u=>u.air
 }
 const filtered=(label,units=own())=>units.filter(u=>u.hp>0&&!u.building&&filters[label](u))
 const livingGroup=key=>(ctx.groups()[key]||[]).filter(u=>u.hp>0)
 function locate(members,slot=''){
  if(!members.length)return
  choose(members,false,slot);jump(members[0])
 }
 const currentIds=()=>mobiles().map(u=>u.id)
 const emptyDraft=()=>({groups:[],delay:0,relay:-1})
 const layoutKey='riftline.layouts.1'
 const library=read(layoutKey,[])
 const saved=Array.isArray(library)?library.filter(v=>typeof v?.name==='string'&&Array.isArray(v.items)&&v.items.length&&v.items.length<=12&&
  v.items.every(u=>/^B([2-9]|1[0-5])$/.test(u?.code)&&Number.isFinite(u.x)&&Number.isFinite(u.z))).slice(0,10):[]
 const templates=[
  {name:'Supply station',items:[{code:'B12',x:-4,z:0},{code:'B3',x:4,z:0}]},
  {name:'Twin defenses',items:[{code:'B4',x:-3,z:0},{code:'B5',x:3,z:0}]}
 ]
 let tab='orders',draft=emptyDraft(),index=0,advance=true,current=null,turn=0,confirm='',fingerprint='',planKey='',selectionKey=''
 let plans=[],previousMode=''
 function node(tag,value,css){
  const n=document.createElement(tag)
  if(value)n.textContent=value
  if(css)n.className=css
  return n
 }
 const line=(...children)=>{const row=node('div','','duo');row.append(...children);return row}
 function select(id,label,options,value,onchange){
  const wrapper=node('label',label),field=node('select');field.id=id
  for(const [key,name] of Object.entries(options))field.add(new Option(name,key))
  field.value=value
  field.onchange=()=>{onchange(field.value);field.blur()}
  wrapper.append(field);return wrapper
 }
 function action(name,id,fn){const b=button(name,fn);b.className='opAction';b.id=id;return b}
 const caption=value=>node('h4',value)
 const note=value=>node('p',value)
 function close(){
  if(placing())setMode('')
  root.hidden=true
  el('ops').classList.remove('active');el('ops').setAttribute('aria-expanded','false')
 }
 function reset(){
  close();draft=emptyDraft();index=0;advance=true;tab='orders';current=null;turn=0;confirm='';plans=[];body.replaceChildren()
  el('opTabs').querySelector('[data-tool="doctrine"]').hidden=!!sim().rules?.classic
 }
 function show(name){
  ctx.closeCatalog()
  tab=name;setMode('');confirm=''
  root.hidden=false;el('ops').classList.add('active');el('ops').setAttribute('aria-expanded','true')
  render();body.scrollTop=0
 }
 el('ops').onclick=()=>open()?close():show(tab)
 el('closeOps').onclick=close
 const atEnd=()=>body.scrollTop+body.clientHeight>=body.scrollHeight-3
 function scrollIndicator(){
  el('toolMore').hidden=body.scrollHeight<=body.clientHeight+2
  text(el('toolMore'),atEnd()?'Top ↑':'More ↓')
 }
 el('toolMore').onclick=()=>body.scrollTop=atEnd()?0:body.scrollTop+body.clientHeight*.84
 body.onscroll=scrollIndicator
 new ResizeObserver(scrollIndicator).observe(body)
 for(const b of el('opTabs').children)b.onclick=()=>show(b.dataset.tool)
 function render(){
  previousMode=mode()
  root.dataset.tab=tab
  const top=body.scrollTop
  body.replaceChildren()
  for(const b of el('opTabs').children){
   const active=b.dataset.tool===tab
   b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)
  }
  if(tab==='orders')orders()
  if(tab==='plans')editor()
  if(tab==='layouts')layouts()
  if(tab==='doctrine')doctrine()
  body.scrollTop=top
  scrollIndicator()
 }
 function issue(cmd,success){
  const error=sim().orders(cmd)
  if(error){
   if(cmd.action==='layout')ctx.blockedPurchase(error,cmd)
   else log(error,true)
   return false
  }
  if(success)log(success)
  return true
 }
 function append(pt,target){
  const point={x:pt.x,z:pt.z,advance:false}
  if(target?.team)point.target=target.id
  return sim().orders({action:'append',ids:currentIds(),point})
 }
 function orders(){
  const list=mobiles(),units=own()
  const first=list[0]
  body.append(caption(list.length?list.length+' selected':'Select a force'))
  if(first){
   const setting=(key,label,labels,otherwise)=>{
    const value=first[key]||otherwise,mixed=list.some(u=>(u[key]||otherwise)!==value)
    const options=mixed?{'':'Mixed',...labels}:labels
    return select('unit'+key,label,options,mixed?'':value,choice=>{
     if(choice)issue({action:'set',ids:currentIds(),[key]:choice},labels[choice]+' set')
     render()
    })
   }
   body.append(line(setting('formation','Formation',formations,'grid'),setting('stance','Stance',stances,'auto')))
   if(list.length>1)body.append(note((!first.formation||first.formation==='grid'?'Auto grid assigns positions by role. ':'')+'The group keeps pace with its slowest unit.'))
   body.append(note(names[first.stance||'auto']),action('Plan this group','planThis',()=>{show('plans');addGroup()}))
  }else body.append(note('Select units on the field or filter your army below.'))
  body.append(caption('Strike groups'),note('Shift + 1–9 saves or replaces a group. Press its number to select it, twice to center.'))
  const hot=node('div','','chips')
  for(const key of Object.keys(ctx.groups())){
   const count=livingGroup(key).length
   if(!count)continue
   const active=ctx.selectedGroup()===key
   const chip=button(key+' · '+count,()=>locate(livingGroup(key),key),
    'Select and center strike group '+key+' · '+count+' unit'+(count===1?'':'s')+' · Shift + '+key+' replaces it')
   chip.dataset.group=key
   chip.classList.toggle('active',active)
   chip.setAttribute('aria-pressed',String(active))
   chip.setAttribute('aria-keyshortcuts',key)
   hot.append(chip)
  }
  if(hot.childElementCount)body.append(hot)
  const filter=label=>{
   const count=filtered(label,units).length
   const b=button(label+' · '+count,()=>locate(filtered(label)))
   b.disabled=!count;return b
  }
  body.append(caption('Select and locate'),line(filter('Idle'),filter('Damaged')),line(filter('Ground'),filter('Air')))
  if(list.length>1){
   const chips=node('div','','chips')
   const groupKey=u=>u.code+'/'+(u.commander??0)
   for(const code of new Set(list.map(groupKey))){
    const subset=list.filter(u=>groupKey(u)===code)
    const unit=subset[0]
    const ally=sim().rules.allies?.[unit.commander]
    chips.append(button((ally?ally+' · ':'')+title(unit.code,unit)+' ×'+subset.length,e=>choose(subset,e.shiftKey),'Click to isolate · Shift-click to remove'))
   }
   body.append(chips)
  }
  body.append(caption('Production'),node('p','','opQueue'))
  const player=sim().players[0]
  body.append(caption('Economy'),node('p','','opFlow'))
  if(sim().rules?.logistics){
   body.append(note('Link to HQ through completed buildings with gaps of 23 units or less. Disconnected queues run at 55%.'))
   for(const b of units.filter(u=>u.connected===false))body.append(button('Locate '+title(b.code),()=>{jump(b);choose([b])}))
  }
  const faction=sim().rules.allies?.[sim().commander]||player.faction
  if(faction&&!sim().rules?.classic)body.append(caption(STRATEGY.factions[faction].name),note(STRATEGY.factions[faction].desc))
  summaries(units)
 }
 function summaries(units){
  if(!open()||tab!=='orders')return
  const queue=body.querySelector('.opQueue'),flow=body.querySelector('.opFlow')
  if(!queue||!flow)return
  const p=sim().players[0]
  text(queue,units.filter(u=>u.queue?.length).map(u=>title(u.queue[0].code,u)+' '+Math.floor(u.queue[0].progress*100)+'%'+(u.queue.length>1?' +'+(u.queue.length-1):'')).join(' · ')||'Queues empty')
  text(flow,'Earned '+Math.floor(p.earned||0)+' · Spent '+Math.floor(p.spent||0)+' · +'+p.income+'/s.  Depots +'+(p.depotRate??6)+' · Secure relays +'+(p.relayRate??7)+' each.')
 }
 function addGroup(){
  const list=mobiles()
  if(!list.length)return log('Select mobile units on the field first.',true)
  if(draft.groups.length===4)return log('Four groups per plan.',true)
  const ids=list.map(u=>u.id)
  if(draft.groups.some(g=>g.ids.some(id=>ids.includes(id))))return log('Each unit can join one group per plan.',true)
  index=draft.groups.length
  draft.groups.push({ids,formation:list[0].formation||'grid',stance:list[0].stance||'auto',points:[]})
  setMode('waypoint');render()
 }
 function edit(plan){
  draft={id:plan.id,delay:Math.min(300,Math.max(0,Math.ceil(plan.at-sim().time)||0)),relay:plan.active?-1:plan.relay??-1,groups:plan.groups.map(g=>({
   ids:g.ids.slice(),formation:g.formation,stance:g.stance,
   points:g.points.slice(Math.max(0,g.next||0)).map(p=>({x:p.x,z:p.z,advance:!!p.advance,...(p.target?{target:p.target}:{})}))
  }))}
  index=0;setMode('');render();body.scrollTop=0
 }
 function discard(){draft=emptyDraft();index=0;setMode('');render()}
 function editor(){
  const group=draft.groups[index]
  body.append(caption(draft.id?'Edit plan '+draft.id:'New operation'))
  if(!group)body.append(note('Select troops and add a group. Click the field or minimap to chart its route.'))
  if(group){
   const tabs=node('div','','chips')
   draft.groups.forEach((g,i)=>{
    const b=button(letters[i]+' · '+g.ids.length,()=>{index=i;setMode('');render()})
    b.classList.toggle('active',index===i);tabs.append(b)
   })
   body.append(tabs)
   body.append(line(select('planFormation','Formation',formations,group.formation,v=>group.formation=v),
    select('planStance','Stance',stances,group.stance,v=>group.stance=v)))
   const route=group.points.map((p,i)=>button((i+1)+(p.advance?' ↗':' →'),()=>jump(p),'Locate point '+(i+1)))
   if(route.length){const row=node('div','','chips');row.append(...route);body.append(row)}
   const go=button(mode()==='waypoint'?'Done plotting':'Plot points',()=>{setMode(mode()==='waypoint'?'':'waypoint');render()})
   go.classList.toggle('active',mode()==='waypoint')
   const undo=button('Undo',()=>{group.points.pop();render()});undo.disabled=!group.points.length
   body.append(line(go,undo),select('waypointType','Next point',{'1':'Advance and engage','0':'Move'},+advance,v=>advance=v==='1'))
   const relayOptions={'-1':'No relay required'}
   sim().relays.forEach((_,i)=>relayOptions[i]='Relay '+(i+1))
   const delay=node('label','Delay · seconds'),input=node('input')
   input.type='number';input.min=0;input.max=300;input.step=1;input.id='planDelay';input.value=draft.delay
   input.oninput=()=>draft.delay=Math.min(300,Math.max(0,Math.round(input.valueAsNumber||0)))
   input.onchange=()=>input.value=draft.delay;delay.append(input)
   body.append(line(delay,select('planRelay','Require ownership',relayOptions,draft.relay,v=>draft.relay=Number(v))))
   body.append(action(draft.id?'Replace plan '+draft.id:'Issue plan','issuePlan',()=>{
    if(draft.groups.some(g=>!g.points.length))return log('Plot at least one point for each group.',true)
    if(issue({action:'plan',...structuredClone(draft)},'Plan issued'))discard()
   }))
   body.append(line(button('Remove group',()=>{draft.groups.splice(index,1);index=0;setMode('');if(!draft.groups.length)discard();else render()}),button('Discard',discard)))
  }
  if(draft.groups.length<4)body.append(action(group?'Add selected as next group':'Add selected group','addGroup',addGroup))
  if(group)body.append(note('Finish plotting to select more troops. Right-click or Esc ends plotting. Delay and relay apply to every group.'))
  const active=node('div');active.id='planList';body.append(active)
  planKey='';updatePlans()
 }
 function updatePlans(){
  const dest=el('planList')
  if(!dest)return
  const parts=plans.map(p=>[p.id,p.active,p.groups.length,p.relay])
  const key=JSON.stringify(parts)
  if(planKey!==key){
   planKey=key;dest.replaceChildren(caption('Operations · '+plans.length+'/8'))
   for(const plan of plans){
    const row=node('div','','opEntry')
    const name=node('b');name.id='plan'+plan.id
    const manage=line(button('Edit',()=>edit(sim().plans().find(p=>p.id===plan.id)||plan)),button('Cancel',()=>{
     if(issue({action:'cancel',id:plan.id},'Plan cancelled')&&draft.id===plan.id)discard()
    }))
    if(!plan.active)manage.prepend(button('Go now',()=>issue({action:'launch',id:plan.id},'Launch ordered')))
    row.append(name,manage);dest.append(row)
   }
  }
  for(const p of plans){
   const countdown=Math.ceil(p.at-sim().time)
   const status=p.active?'Running':[(countdown>0?countdown+'s':''),p.relay>=0&&p.relay!=null?'Relay '+(p.relay+1):''].filter(Boolean).join(' · ')||'Ready'
   text(el('plan'+p.id),'#'+p.id+'  ·  '+p.groups.length+' group'+(p.groups.length>1?'s':'')+'  ·  '+status)
  }
 }
 function layouts(){
  body.append(caption('Blueprint library'),note('Place a saved cluster in one order. Every structure must fit and be affordable.'))
  body.append(action('Copy a built cluster','copyLayout',()=>{setMode('capture');current=null;render()}))
  if(mode()==='capture')body.append(note('Click the center of your cluster on the map. Completed buildings within 11 units are copied, except HQ.'))
  if(current){
   const group=node('div','','opEntry')
   const total=current.items.reduce((total,item)=>total+sim().defs[item.code].cost,0)
   group.append(note(current.items.map(v=>title(v.code)).join(' · ')),caption('◆ '+total+'   /   '+(turn*90)+'°'))
   if(!templates.includes(current)&&!saved.includes(current)){
    const input=node('input');input.type='text';input.maxLength=30;input.id='layoutName';input.value=current.name;input.setAttribute('aria-label','Layout name')
    input.oninput=()=>current.name=input.value
    group.append(input,button('Save to library',()=>{
     if(saved.length>=10)return log('Remove a layout to make room.',true)
     current.name=input.value.trim()||'Outpost'
     saved.unshift(current)
     log(write(layoutKey,saved)?'Blueprint stored':'Stored for this session only.');render()
    }))
   }
   group.append(line(button('Rotate 90°',()=>{turn=(turn+1)%4;render()}),action(mode()==='layout'?'Cancel':'Deploy','deployLayout',()=>{setMode(mode()==='layout'?'':'layout');render()})))
   body.append(group)
  }
  for(const item of saved.concat(templates)){
   const load=button(item.name+' · '+item.items.length,()=>{current=item;turn=0;setMode('layout');render();body.scrollTop=0})
   load.classList.toggle('active',current===item);load.title=item.items.map(v=>title(v.code)).join(', ')
   const row=line(load)
   if(saved.includes(item))row.append(button('Delete',()=>{
    if(confirm!==item){confirm=item;render();return}
    saved.splice(saved.indexOf(item),1);write(layoutKey,saved)
    if(current===item){current=null;setMode('')}
    confirm='';render()
   }))
   if(confirm===item)row.lastChild.textContent='Confirm'
   body.append(row)
  }
 }
 function doctrine(){
  const state=sim(),player=state.players[0],choices=player.doctrines||[]
  if(state.rules?.classic){body.append(caption('Classic rules'),note('Doctrine choices are available in new skirmishes and multiplayer.'));return}
  const ownDoctrine=STRATEGY.doctrines.filter(d=>choices.includes(d.id))
  const faction=state.rules.allies?.[state.commander]||player.faction
  body.append(caption(STRATEGY.factions[faction].name),note(STRATEGY.factions[faction].desc))
  for(const d of ownDoctrine)body.append(caption('✓ '+d.name),note(d.desc))
  if(choices.length>=2)return
  body.append(caption('Stage '+(choices.length+1)+' of 2'),note('Pick one permanent upgrade per stage.'),node('p','','opPrereq'))
  for(const d of STRATEGY.doctrines.filter(d=>d.stage===choices.length+1)){
   const b=button(d.name+' · ◆ '+d.cost,()=>{
    const err=state.canDoctrine(d.id)
    if(err)return log(err,true)
    if(confirm!==d.id){confirm=d.id;render();return}
    const result=state.chooseDoctrine(d.id)
    if(result)log(result,true)
    confirm='';render()
   })
   b.dataset.doctrine=d.id;b.append(node('span',d.desc))
   if(confirm===d.id){b.classList.add('active');b.append(node('strong','Click again to confirm'))}
   body.append(b)
  }
  prereq()
 }
 function prereq(){
  const status=body.querySelector('.opPrereq'),b=body.querySelector('[data-doctrine]')
  if(status&&b)text(status,sim().canDoctrine(b.dataset.doctrine)||'Ready to adopt')
 }
 function nearby(pt){
  return own().filter(u=>u.building&&u.progress>=1&&u.code!=='B1'&&Math.hypot(u.x-pt.x,u.z-pt.z)<=11)
 }
 function layout(pt){
  return {x:pt.x,z:pt.z,items:current.items.map(item=>{
   let {x,z}=item
   for(let i=0;i<turn;i++)[x,z]=[-z,x]
   return {code:item.code,x,z}
  })}
 }
 function place(pt){
  if(mode()==='waypoint'){
   if(Math.abs(pt.x)>FIELD.halfX||Math.abs(pt.z)>FIELD.halfZ)return log('Outside map',true)
   const group=draft.groups[index]
   if(group.points.length>=16)return log('Sixteen points per route.',true)
   group.points.push({x:pt.x,z:pt.z,advance});render()
  }else if(mode()==='capture'){
   const structures=nearby(pt)
   if(structures.length<1||structures.length>12)return log('Choose 1 to 12 completed buildings.',true)
   current={name:'Outpost '+(saved.length+1),items:structures.map(u=>({x:u.x-pt.x,z:u.z-pt.z,code:u.code}))}
   turn=0;setMode('');render()
  }else if(mode()==='layout'){
   if(issue({action:'layout',...layout(pt)},'Construction ordered')){setMode('');render()}
  }
 }
 function draw(canvas,pt,scale,shrink){
  canvas.save()
  const {pos}=ctx,state=sim(),nav=mode()
  canvas.font='bold 12px Consolas';canvas.textAlign='center'
  const ring=(where,r,color)=>{
   const p=pos(where)
   canvas.beginPath();canvas.ellipse(p.x,p.y,Math.max(4,r*scale),Math.max(3,r*scale*shrink),0,0,Math.PI*2)
   canvas.strokeStyle=color;canvas.lineWidth=2;canvas.stroke()
   canvas.fillStyle=color+'22';canvas.fill()
  }
  if(open()&&tab==='plans'||plans.length&&selected().length){
   const units=new Map(state.units.map(u=>[u.id,u]))
   const plotting=open()&&tab==='plans'
   function route(group,i,preview){
    if(!preview&&!plotting&&!selected().some(u=>group.ids.includes(u.id)))return
    const members=group.ids.map(id=>units.get(id)).filter(Boolean)
    if(!members.length)return
    let start=pos(members[0])
    const color=routeColors[i]
    for(let n=Math.max(0,group.next||0);n<group.points.length;n++){
     const end=pos(group.points[n])
     canvas.setLineDash([5,4]);canvas.lineWidth=preview?2:1
     canvas.beginPath();canvas.moveTo(start.x,start.y);canvas.lineTo(end.x,end.y)
     canvas.strokeStyle=color;canvas.stroke();canvas.setLineDash([])
     canvas.fillStyle='#06151bee';canvas.fillRect(end.x-12,end.y-10,24,19)
     canvas.fillStyle=color;canvas.fillText(letters[i]+(n+1),end.x,end.y+4)
     start=end
    }
   }
   for(const plan of plans)if(!plotting||plan.id!==draft.id)plan.groups.forEach((g,i)=>route(g,i,false))
   if(plotting)draft.groups.forEach((g,i)=>route(g,i,true))
  }
  let prompt=''
  if(nav==='capture'){
   const sites=nearby(pt)
   ring(pt,11,'#85edff')
   for(const u of sites)ring(u,u.r,'#b8ff73')
   prompt='Copy '+sites.length+' structures · Click to capture'
  }else if(nav==='layout'&&current){
   const result=state.previewLayout(layout(pt))
   for(const site of result.items){
    ring(site,state.defs[site.code].r,site.error||result.issue?'#ff764d':'#b8ff73')
    if(scale>4){
     const p=pos(site),name=title(site.code),w=canvas.measureText(name).width+9
     canvas.fillStyle='#07151cdd';canvas.fillRect(p.x-w/2,p.y-10,w,18)
     canvas.fillStyle='#fff';canvas.fillText(name,p.x,p.y+3)
    }
   }
   prompt='◆ '+result.cost+'  ·  '+(result.error||'Click to deploy')
  }else if(nav==='waypoint'){
   prompt='Route '+letters[index]+'  ·  Click to add point  ·  Esc to finish'
  }
  canvas.restore()
  return prompt
 }
 function refresh(units){
  const state=sim(),p=state.players[0],r=state.rules||{},w=state.weather,net=state.netStatus
  plans=state.plans?.()||[]
  const status=[]
  if(r.victory==='control')status.push('Control  '+Math.floor(p.control)+'s vs '+Math.floor(state.players[1].control)+'s / 90')
  if(r.weather||w?.active)status.push(w.name+(w.active?' ends in ':' in ')+w.remaining+'s')
  if(state.environment?.message)status.push(state.environment.message)
  if(r.logistics)status.push(p.disconnected?p.disconnected+' offline links':'Supply linked')
  if(plans.length)status.push(plans.length+' plan'+(plans.length===1?'':'s'))
  if(net)status.push(net.solo?'Partner left · Solo command':net.retrying?'Reconnecting':net.waiting?'Waiting for peer':(net.mode==='coop'?'Co-op':'1 vs 1')+' · '+Math.round(net.rtt||0)+' ms')
  const bar=el('fieldStatus')
  bar.hidden=!status.length;text(bar,status.join('  ·  '))
  bar.classList.toggle('warn',Boolean(w?.active||p.disconnected||net?.retrying))
  bar.title=[r.weather||w?.active?w.desc:'',r.victory==='control'?'Continuous majority required. Losing it resets the clock.':'',net&&!net.solo?'Tick '+net.tick+' · Verified '+net.verified:''].filter(Boolean).join(' ')
  if(!open())return
  let id=tab
  if(tab==='orders'){
   const ids=list=>list.map(u=>u.id).join(',')
   const selection=selected().map(u=>[u.id,u.formation,u.stance].join('/')).join('-')
   const matches=Object.keys(filters).map(label=>ids(filtered(label,units)))
   const groups=Object.keys(ctx.groups()).map(key=>key+' '+ids(livingGroup(key)))
   id=[tab,selection,ctx.selectedGroup(),ids(units.filter(u=>u.connected===false)),...matches,...groups].join('|')
  }else if(tab==='doctrine')id+='|'+p.doctrines?.join()
  if(fingerprint!==id){fingerprint=id;if(tab==='orders'||tab==='doctrine')render()}
  if(tab==='doctrine')prereq()
  if(tab==='orders')summaries(units)
  if(tab==='plans')updatePlans()
  if(previousMode!==mode()&&(tab==='layouts'||tab==='plans'))render()
  scrollIndicator()
 }
 return {open,close,reset,refresh,jump,draw,placing,place,append}
}

