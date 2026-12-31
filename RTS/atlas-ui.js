'use strict'
function validAtlasRecipe(spec){
 if(!spec||spec.version!==1||!Object.hasOwn(Atlas.layouts,spec.layout)||!Number.isInteger(spec.seed)
    ||!Array.isArray(spec.edits)||!Array.isArray(spec.triggers)||spec.edits.length>256||spec.triggers.length>8)return false
 const clean=Atlas.normalize(spec)
 if(Object.hasOwn(spec,'custom')&&!clean.custom)return false
 for(const key of Object.keys(clean)){
  if(key==='custom'){
   if(!spec.custom||Object.keys(spec.custom).length!==4||Object.keys(clean.custom).some(field=>clean.custom[field]!==spec.custom[field]))return false
  }else if(['edits','triggers'].includes(key)){
   if(spec[key].length!==clean[key].length||clean[key].some((entry,i)=>Object.keys(entry).some(field=>entry[field]!==spec[key][i]?.[field])))return false
  }else if(clean[key]!==spec[key])return false
 }
 return true
}

function createAtlasUI({current,seed,weather,chooseRegion,pos,ground,sight,clr}){
 const el=id=>document.getElementById(id)
 const dialog=el('atlasStudio'),preview=el('studioPreview'),ink=el('studioInk')
 const layer=el('mapLayer'),legend=el('mapKey'),tooltip=el('groundIntel')
 const studioLayer=el('studioLayer'),gallery=el('studioGallery'),siteSelect=el('studioSite')
 const brushList=el('studioBrushes'),radius=el('studioRadius'),status=el('studioSaveState')
 const ready=el('studioValidation'),past=[],future=[]
 const defaults={funds:2500,reserve:180,deposits:0,damage:true}
 const economyFields=[...dialog.querySelectorAll('[data-custom]')]
 const draftKey='riftline.atlas.draft.1',libraryKey='riftline.atlas.library.1'
 const siteName=kind=>({power:'Power',repair:'Workshop',exchange:'Exchange'})[kind]||'Relay'
 const benefits={exchange:'Exchange · +2 base income',power:'Grid · +6 power',repair:'Workshop · repairs vehicles within 24'}
 const guides={
  terrain:'Terrain colors · hover to inspect cover and movement',
  heights:'Low  /  blue   →   teal   →   ochre   →   white  /  high',
  access:'Green · fast   /   Amber · slow   /   Coral · blocked for ground units',
  build:'Green · level terrain for a 3.5 radius foundation. Check range and occupancy when placing.',
  economy:'Gold · credit income   /   Cyan · power   /   Green · vehicle repair   /   Pink · salvage in sight   /   $ · discovered deposit',
  territory:'Nearest relay by distance · team color shows control, amber is neutral, white is contested',
  recon:'Friendly sight radii, including terrain and weather',
  supply:'Green · connected structures   /   Coral · disconnected',
  routes:'Active routes for your units',
  traffic:'Brighter amber shows more of your units moving together',
  climate:'Amber · susceptible to the active front   /   Red · damaged terrain',
  sites:'Exchange · higher income    /    Power · +6    /    Workshop · repairs'
 }
 const layerTitles={off:'Layers',terrain:'Terrain',heights:'Elevation',access:'Movement',build:'Buildable',economy:'Resources',territory:'Territory',recon:'Recon',supply:'Supply',routes:'Routes',traffic:'Traffic',climate:'Weather',sites:'Objectives'}
 const appendText=(tag,label)=>{const node=document.createElement(tag);node.textContent=label;return node}
 function button(label,action){
  const node=appendText('button',label)
  node.onclick=action
  return node
 }
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
 const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
 const canvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height})
 const raster=canvas(160,108)
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
 const percent=value=>Math.round(value*100)+'%'
 const colorRamp=['#2d5b83','#3c8290','#599a87','#8aa971','#c4a865','#d9b382','#efc998','#ffdca4','#fff4d8']
 const swatches=new Map()
 function relief(atlas,mode,target){
  const ctx=target.getContext('2d')
  const image=ctx.createImageData(atlas.cols,atlas.rows)
  for(let index=0;index<atlas.cols*atlas.rows;index++){
   const {x,z}=atlas.pos(index),type=atlas.at(x,z),height=atlas.height(x,z)
   let color=type.color
   if(mode==='heights')color=colorRamp[clamp(Math.floor(height*1.4),0,colorRamp.length-1)]
   if(mode==='access')color=!type.pass?'#bf524c':type.vehicle<1?'#d4a044':'#5bab7a'
   if(mode==='build')color=atlas.canBuild(x,z,3.5)?'#5bd582':'#403845'
   const shade=mode==='terrain'?clamp(.95+.13*(height-atlas.height(x-atlas.cell,z-atlas.cell)),.56,1.32):1
   if(!swatches.has(color))swatches.set(color,parseInt(color.slice(1),16))
   const rgb=swatches.get(color),offset=index*4
   image.data[offset]=(rgb>>16)*shade
   image.data[offset+1]=(rgb>>8&255)*shade
   image.data[offset+2]=(rgb&255)*shade
   image.data[offset+3]=255
  }
  ctx.putImageData(image,0,0)
 }
 function project(atlas,surface,point){
  return [(1+point.x/atlas.halfX)*surface.width/2,(1+point.z/atlas.halfZ)*surface.height/2]
 }
 function marker(ctx,x,y,text,color,diamond){
  ctx.save();ctx.translate(x,y)
  if(diamond)ctx.rotate(Math.PI/4)
  ctx.fillStyle='#0a1621';ctx.strokeStyle=color;ctx.lineWidth=3
  ctx.fillRect(-14,-14,28,28);ctx.strokeRect(-14,-14,28,28)
  if(diamond)ctx.rotate(-Math.PI/4)
  ctx.fillStyle=color;ctx.font='bold 19px Consolas, monospace';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(text,0,1);ctx.restore()
 }
 function depositMarker(ctx,x,y,radius){
  ctx.save()
  ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2)
  ctx.fillStyle='#132114';ctx.strokeStyle='#d0fa78';ctx.lineWidth=radius*.18;ctx.fill();ctx.stroke()
  ctx.fillStyle='#e6ff96';ctx.font='bold '+Math.round(radius*1.6)+'px Consolas, monospace'
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('$',x,y+1);ctx.restore()
 }
 function depositLabel(atlas,surface,item,draw=false){
  const [x,y]=project(atlas,surface,item)
  const small=surface!==preview
  const gap=small?26:42
  let distance=gap,dx=0,dy=0
  for(const site of atlas.relays){
   const [sx,sy]=project(atlas,surface,site),delta=Math.hypot(x-sx,y-sy)
   if(delta<distance){distance=delta;dx=x-sx;dy=y-sy}
  }
  const offset=gap/distance-1,margin=small?9:15
  const left=clamp(x+dx*offset,margin,surface.width-margin)
  const top=clamp(y+dy*offset,margin,surface.height-margin)
  if(draw){
   const ctx=surface.getContext('2d')
   if(offset>0){
    ctx.save();ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(left,top)
    ctx.lineWidth=small?4:6;ctx.strokeStyle='#122318';ctx.stroke()
    ctx.lineWidth=small?2:3;ctx.strokeStyle='#e6ff96';ctx.stroke();ctx.restore()
   }
   depositMarker(ctx,left,top,margin-1)
  }
  return {x:(left*2/surface.width-1)*atlas.halfX,z:(top*2/surface.height-1)*atlas.halfZ}
 }
 function drawPreview(){
  const ctx=preview.getContext('2d')
  relief(draft,studioLayer.value,raster)
  ctx.imageSmoothingEnabled=studioLayer.value==='terrain'
  ctx.drawImage(raster,0,0,preview.width,preview.height)
  ctx.strokeStyle='#0a161f35';ctx.lineWidth=1;ctx.beginPath()
  for(let col=1;col<16;col++){ctx.moveTo(col*60,0);ctx.lineTo(col*60,648)}
  for(let row=1;row<11;row++){ctx.moveTo(0,row*60);ctx.lineTo(960,row*60)}
  ctx.stroke()
  marker(ctx,...project(draft,preview,{x:-draft.baseX,z:draft.baseZ}),'A','#a6fbff',false)
  marker(ctx,...project(draft,preview,{x:draft.baseX,z:-draft.baseZ}),'B','#ff8476',false)
  draft.relays.forEach((site,i)=>marker(ctx,...project(draft,preview,site),i+1,'#ffe48d',true))
  for(const deposit of draft.deposits||[])depositLabel(draft,preview,deposit,true)
  el('studioLegend').textContent=studioLayer.value==='terrain'?'A / B   Bases     ·     1   Exchange     ·     2–3   Power'+(draft.relays.length===5?'     ·     4–5   Workshops':''):guides[studioLayer.value]
  if(draft.deposits?.length)el('studioLegend').textContent+=' · $  Rare deposits'
 }
 function describe(atlas,point){
  const {x,z}=point,cell=atlas.at(x,z)
  const groundInfo=cell.pass?'Foot '+percent(cell.infantry)+' · Vehicle '+percent(cell.vehicle):'Ground route blocked'
  return cell.name+' · Elev. '+atlas.height(x,z).toFixed(1)+' · '+(cell.build?'Buildable type':'No building')+'\n'+groundInfo+'\nSight '+percent(cell.sight)+' · Cover '+percent(cell.cover||0)
 }
 let draft,pane='world',brush='forest',stroke=null,cursor=null,lastWeather
 let thumbnailTimer=0
 function thumbnails(){
  clearTimeout(thumbnailTimer)
  const pending=[...gallery.querySelectorAll('canvas:not([data-ready])')]
  function next(){
   if(!dialog.open||!pending.length)return
   const sample=pending.shift()
   const atlas=Atlas.generate({layout:sample.parentElement.dataset.layout,seed:3050})
   relief(atlas,'terrain',sample)
   sample.dataset.ready='1'
   thumbnailTimer=setTimeout(next,45)
  }
  thumbnailTimer=setTimeout(next,60)
 }
 function snapshot(){return {spec:draft.spec,weather:el('studioWeather').checked}}
 function autosave(){status.textContent=write(draftKey,snapshot())?'Draft saved':'Draft storage unavailable'}
 function validation(){
  const {ok,errors,warnings,starts,imbalance}=draft.validation
  const local=draft.spec.custom||draft.spec.sandbox||draft.spec.edits.length||draft.spec.triggers.length
  ready.classList.toggle('warn',!ok||!!warnings.length)
  ready.textContent=ok?(local?'Skirmish only':'Symmetric')+' · Routes checked'+(warnings.length?' · '+warnings.join(' '):''):errors.join(' ')
  ready.title=errors.concat(warnings).join('\n')
  if(ok&&starts?.length===2){
   const score=Number.isFinite(imbalance)?' · Travel gap '+imbalance.toFixed(1)+'%':''
   ready.append(appendText('span','Build samples A / B   '+starts.map(start=>start.buildable).join(' / ')+score))
  }
  el('studioApply').disabled=el('studioTest').disabled=!ok
 }
 function syncBrush(){
  const site=siteSelect.value!==''
  for(const item of brushList.children)item.classList.toggle('active',!site&&item.dataset.brush===brush)
  radius.disabled=site
  el('brushSize').value=radius.value+' units'
  el('brushHint').textContent=(site?'Click to move the selected relay.':'Drag on the map or use arrows and Enter.')+' '+(draft.spec.sandbox?'Single brush.':'Mirrored across the center.')+' '+draft.spec.edits.length+' / 256 stamps.'
  el('studioClear').disabled=!draft.spec.edits.length
 }
 function resetReadout(){
  const text=pane==='paint'?'Drag to draw · Ctrl+Z undoes a stroke.':'Hover over terrain for movement and visibility. Select Brush to edit.'
  el('studioReadout').textContent=text
 }
 function refresh(){
  const {spec,layout}=draft
  for(const item of gallery.children)item.classList.toggle('active',item.dataset.layout===spec.layout)
  for(const input of dialog.querySelectorAll('[data-param]')){
   input.value=spec[input.dataset.param]
   if(input.type==='range')input.previousElementSibling.value=percent(+input.value)
  }
  el('studioMirror').checked=!spec.sandbox
  for(const input of economyFields){
   const value=(spec.custom||defaults)[input.dataset.custom]
   if(input.type==='checkbox')input.checked=value
   else input.value=value
  }
  el('studioEconomyReset').disabled=!spec.custom
  el('studioSeason').hidden=!['heartland','delta','canopy'].includes(spec.layout)
  el('studioUndo').disabled=!past.length
  el('studioRedo').disabled=!future.length
  el('regionTitle').textContent=layout.name
  el('regionMeta').textContent=(2*draft.halfX)+' × '+(2*draft.halfZ)+'   /   SEED '+spec.seed
  el('regionBrief').textContent=layout.description
  const old=siteSelect.value
  siteSelect.replaceChildren(new Option('Paint terrain',''))
  draft.relays.forEach((site,i)=>{
   if(i===0&&!spec.sandbox)return
   siteSelect.add(new Option('R'+(i+1)+' · '+siteName(site.kind),i))
  })
  if([...siteSelect.options].some(item=>item.value===old))siteSelect.value=old
  syncBrush();drawPreview();validation();events();resetReadout()
 }
 function change(record,remember=true){
  const next=Atlas.generate(record.spec)
  if(remember&&draft){
   past.push(snapshot())
   if(past.length>48)past.shift()
   future.length=0
  }
  draft=next
  el('studioWeather').checked=record.weather
  refresh();autosave()
 }
 const update=patch=>change({spec:{...draft.spec,...patch},weather:el('studioWeather').checked})
 function history(from,to){
  if(!from.length||stroke)return
  to.push(snapshot())
  change(from.pop(),false)
 }
 el('studioUndo').onclick=()=>history(past,future)
 el('studioRedo').onclick=()=>history(future,past)
 dialog.addEventListener('keydown',event=>{
  if(!event.ctrlKey&&!event.metaKey||event.target.matches('input,textarea'))return
  const key=event.key.toLowerCase()
  if(!['z','y'].includes(key))return
  event.preventDefault()
  el(key==='y'||event.shiftKey?'studioRedo':'studioUndo').click()
 })
 for(const [id,layout] of Object.entries(Atlas.layouts)){
  const item=button(layout.name,()=>update({layout:id}))
  item.dataset.layout=id;item.title=layout.description
  const sample=canvas(160,108)
  sample.setAttribute('aria-hidden','true')
  item.prepend(sample);gallery.append(item)
 }
 for(const [id,title] of Object.entries({roughness:'Relief',density:'Vegetation',water:'Water',resources:'Relay income'})){
  const label=appendText('label',title),output=document.createElement('output')
  const slider=Object.assign(document.createElement('input'),{type:'range',min:'.5',max:'1.5',step:'.05'})
  slider.dataset.param=id
  slider.oninput=()=>output.value=percent(+slider.value)
  label.className='slider'
  label.append(output,slider);el('studioSliders').append(label)
 }
 for(const input of dialog.querySelectorAll('[data-param]'))input.onchange=()=>{
  const key=input.dataset.param
  const value=['volatility','day','season'].includes(key)?input.value:+input.value
  const patch={[key]:value}
  if(key==='scale'&&draft.spec.edits.length){
   const factor=value/draft.spec.scale
   patch.edits=draft.spec.edits.map(stamp=>({...stamp,x:stamp.x*factor,z:stamp.z*factor,r:stamp.r*factor}))
  }
  update(patch)
 }
 el('rollAtlas').onclick=()=>update({seed:1+Math.floor(Math.random()*2147483646)})
 for(const input of economyFields)input.onchange=()=>{
  const value=input.type==='checkbox'?input.checked:+input.value
  update({custom:{...(draft.spec.custom||defaults),[input.dataset.custom]:value}})
 }
 el('studioEconomyReset').onclick=()=>update({custom:undefined})
 el('studioWeather').onchange=autosave
 studioLayer.onchange=drawPreview
 function tab(name){
  pane=name
  dialog.querySelectorAll('[data-pane]').forEach(item=>item.classList.toggle('active',name===item.dataset.pane))
  dialog.querySelectorAll('[data-page]').forEach(item=>item.hidden=name!==item.dataset.page)
  el('studioInspector').scrollTop=0
  if(name==='files')showFiles()
  resetReadout()
 }
 for(const item of el('studioTabs').children)item.onclick=()=>tab(item.dataset.pane)
 function open(){
  const chosen=current()
  const enabled=weather()
  if(!draft||chosen&&draft.signature!==chosen.signature){
   draft=chosen||Atlas.generate({layout:'heartland',seed:seed()})
   past.length=future.length=0
   el('studioWeather').checked=enabled
   status.textContent=''
  }else if(enabled!==lastWeather){
   el('studioWeather').checked=enabled
   autosave()
  }
  lastWeather=enabled
  refresh();tab(pane)
  dialog.showModal()
  thumbnails()
 }
 function lobby(atlas,theme){
  if(active)match(null)
  for(const item of el('theater').children)item.classList.toggle('active',!atlas&&theme===item.dataset.id)
  el('mapSize').textContent=atlas?2*atlas.halfX+' × '+2*atlas.halfZ+' · '+atlas.relays.length+' relays':'1120 × 756 · 5 relays'
  el('openAtlas').classList.toggle('active',!!atlas)
  el('atlasPick').textContent=atlas?atlas.layout.name:'Map Studio'
  el('atlasSummary').textContent=atlas?'Map Studio':'12 maps & editor'
 }
 el('openAtlas').disabled=false
 el('openAtlas').onclick=open
 el('studioClose').onclick=()=>dialog.close()
 for(const id of ['studioApply','studioTest'])el(id).onclick=()=>{
  if(!draft.validation.ok)return
  dialog.close()
  lastWeather=el('studioWeather').checked
  chooseRegion(draft,lastWeather,id==='studioTest')
 }

 for(const [id,info] of Object.entries({...Atlas.types,raise:{name:'Raise'},lower:{name:'Lower'},smooth:{name:'Smooth'},flatten:{name:'Flatten'}})){
  const item=button(info.name,()=>{
   brush=id;siteSelect.value='';syncBrush()
  })
  item.dataset.brush=id
  if(info.color){
   const swatch=document.createElement('b')
   swatch.style.backgroundColor=info.color;item.prepend(swatch)
   item.title=info.pass?'Foot '+percent(info.infantry)+' · Vehicle '+percent(info.vehicle)+' · Sight '+percent(info.sight):'Blocks ground units'
  }
  brushList.append(item)
 }
 el('studioMirror').onchange=()=>update({sandbox:!el('studioMirror').checked})
 siteSelect.onchange=radius.oninput=syncBrush
 el('studioClear').onclick=()=>update({edits:[]})
 function pointAt(event){
  const rect=preview.getBoundingClientRect()
  const units=el('studioSnap').checked?draft.cell:1
  const axis=(fraction,limit)=>clamp((Math.floor((fraction*2-1)*limit/units)+.5)*units,-limit+units/2,limit-units/2)
  return {x:axis((event.clientX-rect.left)/rect.width,draft.halfX),z:axis((event.clientY-rect.top)/rect.height,draft.halfZ)}
 }
 function outline(point,color,fill=false){
  const ctx=ink.getContext('2d')
  const [x,y]=project(draft,ink,point)
  const r=(siteSelect.value===''?+radius.value:8)*ink.width/(2*draft.halfX)
  ctx.beginPath();ctx.arc(x,y,Math.max(3,r),0,Math.PI*2)
  if(fill){ctx.fillStyle=color;ctx.fill();return}
  ctx.lineWidth=5;ctx.strokeStyle='#10202a';ctx.stroke()
  ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke()
 }
 function clearInk(){
  ink.getContext('2d').clearRect(0,0,ink.width,ink.height)
 }
 function inspect(point){
  cursor=point
  clearInk()
  const near=draft.relays.findIndex(site=>Math.hypot(site.x-point.x,site.z-point.z)<draft.cell*4)
  if(draft.deposits?.some(deposit=>{
   const label=depositLabel(draft,preview,deposit)
   return Math.hypot(label.x-point.x,label.z-point.z)<draft.cell*3
  })){
   el('studioReadout').textContent='Rare deposit · 150 credits · Claim within 5 units using uncontested ground troops.'
  }else if(near>=0){
   const cost=draft.validation.starts.map(start=>Number.isFinite(start.vehicle[near])?Math.round(start.vehicle[near]):'—')
   el('studioReadout').textContent=benefits[draft.relays[near].kind]+' · Vehicle travel cost A / B  '+cost.join(' / ')
  }else{
   el('studioReadout').textContent=describe(draft,point).replaceAll('\n','  ·  ')
  }
  if(pane!=='paint')return
  const site=siteSelect.value!==''
  if(stroke){
   const last=stroke.at(-1)
   if(site)stroke[0]={...point,r:8,kind:'site',index:+siteSelect.value}
   else if(!last||Math.hypot(last.x-point.x,last.z-point.z)>Math.max(+radius.value*.4,1)){
    const count=last?Math.ceil(Math.hypot(last.x-point.x,last.z-point.z)/Math.max(draft.cell,+radius.value*.75)):1
    for(let i=1;i<=count&&stroke.length+draft.spec.edits.length<256;i++){
     const start=last||point
     const x=start.x+(point.x-start.x)*i/count,z=start.z+(point.z-start.z)*i/count
     const snapped=el('studioSnap').checked?draft.pos(draft.index(x,z)):{x,z}
     stroke.push({...snapped,r:+radius.value,kind:brush})
    }
   }
   const color=(Atlas.types[brush]?.color||'#b7ebff')+'b0'
   for(const stamp of stroke){
    outline(stamp,color,true)
    if(!draft.spec.sandbox)outline({x:-stamp.x,z:-stamp.z},color,true)
   }
  }
  outline(point,'#fff')
  if(!draft.spec.sandbox)outline({x:-point.x,z:-point.z},'#d0fa78')
 }
 function commit(){
  if(!stroke)return
  const edits=stroke;stroke=null
  if(edits.length)update({edits:draft.spec.edits.concat(edits)})
  if(draft.spec.edits.length===256)status.textContent='Stamp limit reached · undo or clear edits'
  clearInk()
 }
 preview.onpointerdown=event=>{
  if(event.button!==0||pane!=='paint'||stroke)return
  preview.setPointerCapture(event.pointerId)
  stroke=[];inspect(pointAt(event))
 }
 preview.onpointermove=event=>inspect(pointAt(event))
 preview.onpointerup=commit
 preview.onpointercancel=()=>{stroke=null;clearInk()}
 preview.onpointerleave=()=>{if(!stroke){clearInk();resetReadout()}}
 preview.onkeydown=event=>{
  const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}
  const point=cursor||{x:0,z:0}
  if(Object.hasOwn(directions,event.key)){
   const [dx,dz]=directions[event.key],step=(event.shiftKey?5:1)*draft.cell
   inspect({x:clamp(point.x+step*dx,-draft.halfX,draft.halfX),z:clamp(point.z+step*dz,-draft.halfZ,draft.halfZ)})
  }else if(event.key==='Enter'&&pane==='paint'){
   stroke=[];inspect(point);commit();inspect(point)
  }else return
  event.preventDefault()
 }
 dialog.onclose=()=>{stroke=null;cursor=null;clearInk();clearTimeout(thumbnailTimer)}

 function row(main,remove,label){
  const item=document.createElement('div'),del=button('×',remove)
  del.setAttribute('aria-label',label);del.title=label
  item.className='studioItem'
  item.append(main,del)
  return item
 }
 function events(){
  const list=el('eventList')
  list.replaceChildren()
  for(const [index,trigger] of draft.spec.triggers.entries()){
   const description=trigger.action==='message'?trigger.text:trigger.action==='storm'?'25 s front':'+200 each'
   const main=appendText('span',trigger.at+' s · '+description)
   list.append(row(main,()=>update({triggers:draft.spec.triggers.filter((_,i)=>i!==index)}),'Remove event at '+trigger.at+' seconds'))
  }
  el('eventAdd').disabled=draft.spec.triggers.length>=8
 }
 el('eventAction').onchange=()=>el('eventLabel').hidden=el('eventAction').value!=='message'
 el('eventAdd').onclick=()=>{
  const at=+el('eventTime').value,action=el('eventAction').value,text=el('eventText').value.trim()
  if(!Number.isInteger(at)||at<5||at>1800){status.textContent='Choose 5–1800 seconds';return}
  if(action==='message'&&!text){status.textContent='Enter a message';el('eventText').focus();return}
  const triggers=[...draft.spec.triggers,{at,action,text:action==='message'?text:''}].sort((a,b)=>a.at-b.at)
  change({spec:{...draft.spec,triggers},weather:action==='storm'||el('studioWeather').checked})
  el('eventText').value=''
 }
 const validRecord=entry=>validAtlasRecipe(entry?.spec)&&typeof entry.weather==='boolean'
 function library(){
  const saved=read(libraryKey,[])
  return Array.isArray(saved)?saved.filter(entry=>validRecord(entry)&&typeof entry.name==='string').slice(0,12):[]
 }
 function showFiles(){
  const list=el('studioFiles'),saved=library()
  list.replaceChildren()
  el('studioRecover').disabled=!validRecord(read(draftKey))
  if(!saved.length)list.append(appendText('p','No saved versions yet.'))
  for(const [index,entry] of saved.entries()){
   const load=button(entry.name,()=>{change(entry);el('studioName').value=entry.name;tab('world')})
   load.append(appendText('small',Atlas.layouts[entry.spec.layout].name+' · '+entry.spec.seed))
   list.append(row(load,()=>{
    if(!write(libraryKey,saved.filter((_,i)=>index!==i)))status.textContent='Storage unavailable'
    showFiles()
   },'Remove '+entry.name))
  }
 }
 el('studioSave').onclick=()=>{
  const saved=library()
  if(saved.length>=12){status.textContent='Library full · export or remove one version';return}
  const name=el('studioName').value.trim()||draft.layout.name+' #'+(saved.length+1)
  saved.unshift({...snapshot(),name})
  status.textContent=write(libraryKey,saved)?'Version saved':'Storage full · export a file'
  showFiles()
 }
 el('studioRecover').onclick=()=>{
  const record=read(draftKey)
  if(validRecord(record))change(record)
 }
 el('studioExport').onclick=()=>{
  const blob=new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download=draft.spec.layout+'-'+draft.spec.seed+'.json'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000)
 }
 el('studioImport').onclick=()=>el('studioFile').click()
 el('studioFile').onchange=async event=>{
  const file=event.target.files[0]
  if(!file)return
  event.target.value=''
  try{
   if(file.size>131072)throw Error()
   const incoming=JSON.parse(await file.text())
   const record=incoming?.spec?incoming:{spec:incoming,weather:false}
   if(!validRecord(record))throw Error()
   change(record);tab('world')
  }catch{
   status.textContent='Choose a valid Map Studio JSON file under 128 KB'
  }
 }

 const tactical=canvas(960,648),tac=tactical.getContext('2d')
 let active=null,nextPaint=0,hover=null,lastInspect=0,live=null
 const discovered=deposit=>deposit.amount>0&&deposit.seen?.[0]===true
 for(const [id,title] of Object.entries(layerTitles))layer.add(new Option(title,id))
 function setLayer(){
  nextPaint=lastInspect=0
  legend.hidden=!active||layer.value==='off'
  tooltip.hidden=true
  legend.textContent=guides[layer.value]||''
 }
 layer.onchange=()=>{setLayer();layer.blur()}
 function match(atlas,sim){
  active=atlas
  live=sim
  layer.hidden=!active;layer.value='off'
  layer.querySelector('[value=supply]').disabled=!sim?.rules?.logistics
  hover=null;setLayer()
 }
 for(const id of ['mini','field']){
  const element=el(id)
  element.addEventListener('pointermove',event=>{
   hover={id,x:event.clientX,y:event.clientY,alt:event.altKey}
  })
  element.addEventListener('pointerleave',()=>{hover=null;tooltip.hidden=true})
 }
 for(const event of ['keydown','keyup'])window.addEventListener(event,input=>{
  if(hover&&input.key==='Alt')hover.alt=input.altKey
 })
 function inView(scar,units){
  return units.some(unit=>!unit.team&&unit.hp>0&&(scar.x-unit.x)**2+(scar.z-unit.z)**2<=sight(unit)**2)
 }
 function hoverInfo(sim,view){
  if(!hover||!view.inspect||layer.value==='off'&&hover.id!=='mini'&&!hover.alt){
   tooltip.hidden=true;return
  }
  const now=performance.now()
  if(now<lastInspect)return
  lastInspect=now+70
  const {x,y,id}=hover
  let point
  if(id==='mini'){
   const rect=el('mini').getBoundingClientRect()
   point={x:((x-rect.left)*2/rect.width-1)*active.halfX,z:((y-rect.top)*2/rect.height-1)*active.halfZ}
  }else point=ground(x,y)
  if(Math.abs(point.x)>active.halfX||Math.abs(point.z)>active.halfZ){tooltip.hidden=true;return}
  const range=id==='mini'?active.cell*6:Math.max(7,12/view.scale)
  const site=sim.relays.find(s=>Math.hypot(s.x-point.x,s.z-point.z)<range)
  const distanceTo=item=>Math.hypot(item.x-point.x,item.z-point.z)
  const depositDistance=item=>id==='mini'?Math.min(distanceTo(item),distanceTo(depositLabel(active,el('mini'),item))):distanceTo(item)
  const deposit=sim.environment?.deposits?.find(item=>discovered(item)&&depositDistance(item)<range)
  const info=describe(active,point)
  if(deposit&&(!site||depositDistance(deposit)<distanceTo(site))){
   tooltip.textContent='Rare deposit · '+deposit.amount+' credits\nMove a ground unit within 5 units while uncontested.'
  }else if(site){
   const rate=site.contested?0:site.owner<0?site.baseRate:site.rate
   tooltip.textContent=(benefits[site.kind]||'Relay')+'\n'+(site.contested?'Contested':site.owner<0?'Available':site.owner===0?'Yours':'Enemy')+' · '+Math.round((rate??7)*10)/10+' credits/s'+(Number.isFinite(site.reserve)?' · Reserve '+Math.ceil(site.reserve):'')
  }else tooltip.textContent=info
  let damage=null
  for(const scar of sim.environment?.scars||[]){
   if((point.x-scar.x)**2+(point.z-scar.z)**2>scar.r**2||scar.level<=(damage?.level||0))continue
   if(inView(scar,sim.units))damage=scar
  }
  if(damage){
   const progress=Math.floor(damage.work*100/5)
   tooltip.textContent+='\nDamage '+damage.level+'/3 · Salvage '+damage.salvage+' credits\nEngineer repair '+progress+'% of tier'
  }
  tooltip.hidden=false
  tooltip.style.left=Math.max(5,Math.min(view.width-257,x+17))+'px'
  tooltip.style.top=Math.max(5,y+18+tooltip.offsetHeight>view.height?y-12-tooltip.offsetHeight:y+18)+'px'
 }
 function paint(sim){
  const mode=layer.value
  const ratio=tactical.width/(2*active.halfX)
  const point=object=>project(active,tactical,object)
  const units=sim.units.filter(unit=>!unit.team&&unit.hp>0)
  const disk=(obj,radius,color,stroke=false)=>{
   const [x,y]=point(obj)
   tac.beginPath();tac.arc(x,y,Math.max(radius*ratio,2),0,Math.PI*2)
   if(stroke){tac.strokeStyle=color;tac.stroke()}
   else{tac.fillStyle=color;tac.fill()}
  }
  const line=(from,path,color)=>{
   tac.strokeStyle=color;tac.beginPath();tac.moveTo(...point(from))
   for(const target of path)tac.lineTo(...point(target))
   tac.stroke()
  }
  tac.clearRect(0,0,tactical.width,tactical.height)
  tac.lineWidth=2
  nextPaint=sim.time+.2
  legend.textContent=guides[mode]
  if(['terrain','heights','access','build'].includes(mode)){
   relief(active,mode,raster)
   tac.imageSmoothingEnabled=false
   tac.drawImage(raster,0,0,tactical.width,tactical.height)
   nextPaint=Infinity
  }else if(mode==='territory'){
   const sites=sim.relays
   for(let row=0;row<108;row++)for(let col=0;col<160;col++){
    const loc=active.pos(row*160+col)
    let nearest,minimum=Infinity
    for(const site of sites){
     const distance=(site.x-loc.x)**2+(site.z-loc.z)**2
     if(distance<minimum){minimum=distance;nearest=site}
    }
    tac.fillStyle=nearest.contested?'#fefefe':clr(nearest.owner)
    tac.fillRect(col*6,row*6,6,6)
   }
   nextPaint=sim.time+.6
  }else if(mode==='economy'||mode==='sites'){
   for(const site of sim.relays){
    const rate=site.contested?0:(site.owner<0?site.baseRate:site.rate)??7
    const color={exchange:'#f8b641',power:'#70edff',repair:'#a8ff86'}[site.kind]||'#f8b641'
    const radius=mode==='sites'?site.kind==='repair'?24:6.45:Math.max(8,rate*5)
    disk(site,radius,color+'8a')
    disk(site,radius,color,true)
    if(mode==='economy')disk(site,radius*.55,'#ffd158')
   }
   if(mode==='economy')for(const scar of sim.environment?.scars||[]){
    if(!scar.salvage||!inView(scar,units))continue
    const [x,y]=point(scar)
    const half=Math.max(4,scar.r*ratio*.74)
    tac.fillStyle='#ff91d9';tac.strokeStyle='#35142b'
    tac.fillRect(x-half,y-half,2*half,2*half)
    tac.strokeRect(x-half,y-half,2*half,2*half)
   }
  }else if(mode==='recon'){
   for(const unit of units){
    disk(unit,sight(unit),'#54c4cf')
    disk(unit,sight(unit),'#cbffff',true)
   }
  }else if(mode==='routes'){
   for(const unit of units){
    if(unit.path?.length)line(unit,unit.path,'#cbff89')
    if(unit.rally)line(unit,[unit.rally],'#85eaff')
   }
  }else if(mode==='supply'){
   const buildings=units.filter(unit=>unit.building)
   for(const node of buildings){
    if(node.progress>=1&&node.connected){
     disk(node,23+node.r,'#b4fb6e40')
     for(const other of buildings)if(other!==node&&other.connected&&Math.hypot(node.x-other.x,node.z-other.z)<=23+node.r+other.r)line(node,[other],'#b9ff69')
    }
    disk(node,node.r+1,node.connected?'#b9ff69':'#ff7048')
   }
  }else if(mode==='traffic'){
   for(const unit of units)if(unit.moving)disk(unit,8,'#ffad4170')
  }else if(mode==='climate'){
   const weather=sim.weather
   legend.textContent=(weather.active||sim.rules?.weather?weather.name+(weather.active?' ends in ':' in ')+weather.remaining+' s · Amber marks slower crossings during storms':'Clear skies')+' · Red marks damaged ground'
   if(weather.active||sim.rules?.weather){
    tac.fillStyle=weather.active?'#ffad38e0':'#ffbc5d93'
    const {nav,cols,rows}=active
    const width=tactical.width/cols,height=tactical.height/rows
    for(let index=0;index<nav.wet.length;index++)if(nav.wet[index]){
     tac.fillRect(index%cols*width,Math.floor(index/cols)*height,width,height)
    }
   }
   for(const scar of sim.environment?.scars||[])disk(scar,scar.r,'#fa583f')
  }
 }
 function drawLayer(ctx,x,y,w,h){
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.globalAlpha=['territory','terrain','recon'].includes(layer.value)?.38:['access','build','heights'].includes(layer.value)?.58:.84
  ctx.drawImage(tactical,x,y,w,h)
  ctx.restore()
 }
 function minimap(ctx){
  if(active&&layer.value!=='off')drawLayer(ctx,0,0,ctx.canvas.width,ctx.canvas.height)
  if(active&&live?.environment?.deposits)for(const deposit of live.environment.deposits){
   if(discovered(deposit))depositLabel(active,ctx.canvas,deposit,true)
  }
 }
 function overlay(ctx,sim,view){
  hoverInfo(sim,view)
  if(layer.value==='off')return
  if(sim.time>=nextPaint)paint(sim)
  const origin=pos({x:-active.halfX,z:-active.halfZ},-active.height(-active.halfX,-active.halfZ))
  drawLayer(ctx,origin.x,origin.y,2*active.halfX*view.scale,2*active.halfZ*view.scale*view.shrink)
  if(layer.value==='economy')for(const deposit of sim.environment?.deposits||[]){
   if(!discovered(deposit))continue
   const {x,y}=pos(deposit)
   depositMarker(ctx,x,y,10)
  }
 }
 return {lobby,match,overlay,minimap,siteName,open}
}
