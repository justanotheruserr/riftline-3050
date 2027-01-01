'use strict'
const $=id=>document.getElementById(id)
async function boot(){
 const loading=window.riftLoad
 if(loading.failed)return
 loading.phase('Starting graphics engine',27)
 await loading.paint()
 const urls={}
 for(const [key,source] of Object.entries(window.libraries)){
  let code=source
  for(const [dep,id] of [['./three.core.js','three.core'],['three','three.module'],['../utils/BufferGeometryUtils.js','BufferGeometryUtils']]){
   if(urls[id])code=code.replaceAll("from '"+dep+"'","from '"+urls[id]+"'")
  }
  urls[key]=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 }
 const [T,{GLTFLoader},{mergeGeometries}]=await Promise.all(['three.module','GLTFLoader','BufferGeometryUtils'].map(k=>import(urls[k])))
 for(const url of Object.values(urls))URL.revokeObjectURL(url)
 loading.phase('Preparing light and reflections',31)
 await loading.paint()
 const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:true})
 renderer.localClippingEnabled=true
 const photograph=createOptics(T,renderer)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,400),film=new T.PerspectiveCamera(32,1,.15,200)
 const vec=(...a)=>new T.Vector3(...a),loader=new GLTFLoader(),pool={},thumbs={},parts=new Map()
 const lunara=createLunara(T)
 if(window.LUNARA_PORTRAIT)thumbs['JP-I7']=window.LUNARA_PORTRAIT
 const c=$('fx').getContext('2d'),m=$('mini').getContext('2d'),sound=soundEngine()
 const tracers=createTracers(c),plumes=createPlumes(c),orbit=createOrbit(T,scene,c,elevation)
 const vapor=createVapor(T,scene,elevation),volley=[]
 const sun=new T.DirectionalLight(0xffecc6,2.38),sky=new T.HemisphereLight(0xd4e7ff,0xb4afa1,1.12)
 const moonlight=new T.Color(0x98bcff)
 const soil=new T.Color(),finish=createSurfaceFinish(T,soil)
 const citadels=createCitadel(T,scene,c,elevation,finish,footprint)
 const warps=createWarp(T,scene)
 scene.add(sun,sky,sun.target)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-50,right:50,bottom:-50,top:50,near:1,far:205})
 sun.shadow.bias=-.000097;sun.shadow.normalBias=.012
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const daylight=atob(window.daylightRGBE)
 const radiance=new Uint16Array(daylight.length)
 for(let i=0;i<daylight.length;i+=4){
  const gain=Math.min(2**(daylight.charCodeAt(i+3)-136),12/Math.max(1,daylight.charCodeAt(i+1)))
  radiance[i]=T.DataUtils.toHalfFloat(daylight.charCodeAt(i)*gain)
  radiance[i+1]=T.DataUtils.toHalfFloat(daylight.charCodeAt(i+1)*gain)
  radiance[i+2]=T.DataUtils.toHalfFloat(daylight.charCodeAt(i+2)*gain)
  radiance[i+3]=0x3c00
 }
 const fieldLight=new T.DataTexture(radiance,1024,512,T.RGBAFormat,T.HalfFloatType)
 fieldLight.mapping=T.EquirectangularReflectionMapping
 fieldLight.magFilter=fieldLight.minFilter=T.LinearFilter
 fieldLight.colorSpace=T.LinearSRGBColorSpace
 fieldLight.needsUpdate=true
 const pm=new T.PMREMGenerator(renderer),env=pm.fromEquirectangular(fieldLight).texture
 pm.dispose()
 scene.environment=env;scene.environmentIntensity=.36
 const {PI,min,max,hypot,sin,cos,random}=Math,tau=2*PI,clamp=(v,a,b)=>min(b,max(a,v))
 const geo=new T.CylinderGeometry(1,1,1,8)
 const contactPlane=new T.PlaneGeometry(1,1)
 const contactCanvas=document.createElement('canvas')
 contactCanvas.width=contactCanvas.height=128
 const painter=contactCanvas.getContext('2d')
 const gradient=painter.createRadialGradient(64,64,1,64,64,64)
 for(const [point,color] of [[0,'#12110fed'],[.52,'#0d0e10c0'],[.76,'#11100f66'],[1,'#110e0800']])gradient.addColorStop(point,color)
 painter.fillStyle=gradient;painter.fillRect(0,0,128,128)
 const shadeMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(contactCanvas),transparent:true,depthWrite:false,opacity:.82,polygonOffset:true,polygonOffsetFactor:-1})
 function footprint(length,breadth){
  const shadow=new T.Mesh(contactPlane,shadeMaterial)
  shadow.rotation.x=-PI/2
  shadow.scale.set(length,breadth,1);shadow.position.y=.018
  return shadow
 }
 const names={grass:'Verdant Reach',desert:'Saffron Basin',snow:'Polar Divide'}
 const bounds=window.FIELD,largeField={...bounds}
 const previousField={scale:4,halfX:320,halfZ:216,baseX:232,baseZ:84,extraSites:true}
 const mediumField={scale:2,halfX:160,halfZ:108,baseX:116,baseZ:42,extraSites:true}
 const falling=new Set()
 const oldField={scale:1,halfX:80,halfZ:54,baseX:58,baseZ:21,extraSites:false}
 let landscapeKey=''
 const rollSeed=()=>1+Math.floor(random()*2147483646)
 let nextSeed=rollSeed()
 function linkedAtlas(){
  const params=new URLSearchParams(window.location.hash.slice(1))
  const layout=params.get('layout'),seed=params.get('seed'),size=params.get('scale')
  if(params.size!==3||!Object.hasOwn(Atlas.layouts,layout)||!['4','7','10'].includes(size))return null
  if(!/^[1-9]\d{0,9}$/.test(seed)||Number(seed)>2147483647)return null
  const atlas=Atlas.generate({layout,seed:Number(seed),scale:Number(size)})
  return atlas.validation.ok?atlas:null
 }
 let selectedAtlas=linkedAtlas(),testingMap=false
 const regionName=()=>bounds.atlas?.layout.name||names[theme]
 const terrainKey=()=>theme+'-'+bounds.scale+'-'+bounds.extraSites+'-'+bounds.seed+'-'+(bounds.atlas?.signature||'classic-'+bounds.relayVersion)
 function configureField(saved){
  const spec=online?online.rules.atlas:mission?null:saved?saved.atlas:selectedAtlas?.spec
  const atlas=!spec?null:spec===selectedAtlas?.spec?selectedAtlas:Atlas.generate(spec)
  if(atlas&&!atlas.validation.ok)throw Error('Invalid region')
  if(saved&&!mission)selectedAtlas=atlas
  bounds.atlas=atlas
  falling.clear()
  splinters.visible=false
  if(atlas){
   const {halfX,halfZ,baseX,baseZ}=atlas
   Object.assign(bounds,{halfX,halfZ,baseX,baseZ,scale:atlas.spec.scale,seed:atlas.spec.seed,extraSites:atlas.relays.length===5})
   theme=atlas.layout.theme
   climate=atlas.spec.season==='winter'?'snow':theme
   return
  }
  climate=theme
  Object.assign(bounds,!saved||saved.scale===largeField.scale?largeField:saved.scale===4?previousField:saved.scale===2?mediumField:oldField)
  bounds.seed=saved?(saved.seed||0):online?parseInt(online.code,36):nextSeed
  bounds.relayVersion=saved&&saved.relayVersion!==2?1:2
  if(mission&&!online)bounds.extraSites=false
 }
 const roster=Object.fromEntries(ROSTER.map(r=>[r.id,r]))
 function factionOf(owner=0){
  if(typeof owner==='string')return owner
  if(typeof owner==='object'){
   if(owner.ensnared>0&&owner.faction)return owner.faction
   if(online?.coop&&!owner.team)return online.sides[owner.commander??0]
   owner=owner.team
  }
  return owner?$('enemy').value:$('side').value
 }
 const key=(code,owner=0)=>code.startsWith('B')?code:code==='I7'?'JP-I7':factionOf(owner)+'-'+code
 const partner=unit=>online?.coop&&!unit.team&&unit.commander!==undefined&&unit.commander!==online.seat
 const rallySources=new Set(['B8','B9','B10','B11'])
 const canRally=unit=>!unit.team&&unit.hp>0&&rallySources.has(unit.code)
 const inMyArmy=unit=>!unit.team&&!unit.building&&(!partner(unit)||online.solo)
 const unitColor=unit=>partner(unit)?($('palette').checked?'#e6d4ff':'#ba9dff'):clr(unit.team)
 function productionSeat(code){
  if(!online?.coop)return
  const producer=sim.defs[code]?.producer
  if(!producer||producer==='B2')return online.seat
  if(selected.length===1&&selected[0].code===producer&&selected[0].hp>0&&selected[0].progress>=1)return selected[0].commander
  const available=sim.units.filter(u=>!u.team&&u.code===producer&&u.hp>0&&u.progress>=1)
  return available.length&&!available.some(u=>u.commander===online.seat)?available[0].commander:online.seat
 }
 const producerFaction=code=>online?.coop?online.sides[productionSeat(code)]:undefined
 function title(code,team=0){const item=roster[key(code,team)];return item?item.kit||item.name:sim.defs[code].name}
 const colors=['#70faff','#ff604d','#ffdd78'],alternative=['#72cdff','#ff9945','#fff9ce']
 const clr=t=>($('palette').checked?alternative:colors)[t<0?2:t]
 let theme='grass',climate=theme,difficulty='normal',playing=false,paused=false,map,sim,showcase,epoch=0
 let width,height,zoom,scale,dockWidth,rail=0,focusX,focusZ,selected=[],mode='',tab='',hover='',drag,keys={},groups={},mouse={x:0,y:0},fx=[],alerts={},last=0,nextHud=0,clock=0
 let shrink=.858,tilt=Math.sqrt(1-shrink*shrink)
 const quality=()=>$('graphics').value
 const reduced=()=>$('motion').checked
 const ui=createCommandUI({
  sim:()=>sim,selected:()=>selected,groups:()=>groups,selectedGroup:()=>selectedGroup,choose,title,log,closeCatalog,blockedPurchase,
  mode:()=>mode,setMode:value=>{mode=value;drag=null},pos:(...args)=>pos(...args),ground,
  jump:point=>{if(priorCamera){zoom=priorCamera[2];resetOverview()}focusX=point.x;focusZ=point.z;center()},
  applySettings(id){
   if(['mute','score','effects','ambience'].includes(id))sound.level()
   if(['graphics','interfaceSize'].includes(id)){resize();if(playing)center()}
  }
 })
 function resize(){
  ui.scaleUI()
  width=innerWidth;height=innerHeight;dockWidth=playing?document.querySelector('aside').getBoundingClientRect().width:0
  const level=quality(),resolution=level==='fast'?.8:level==='high'?1.45:1.15
  renderer.setPixelRatio(min(devicePixelRatio,resolution));renderer.setSize(width,height)
  const shadowSize=level==='high'?2048:level==='fast'?768:1536
  if(sun.shadow.mapSize.x!==shadowSize){
   sun.shadow.mapSize.set(shadowSize,shadowSize)
   sun.shadow.map?.dispose();sun.shadow.map=null
  }
  renderer.shadowMap.enabled=level!=='fast'
  $('fx').width=width;$('fx').height=height
  film.aspect=width/height;film.updateProjectionMatrix()
 }
 const cx=()=> (width-dockWidth)/2
 const maxZoom=()=>bounds.scale===1?108:Math.max(2*bounds.halfZ,bounds.halfX*height/cx()*1.03)
 function elevation(x,z){return Math.abs(x)>bounds.halfX||Math.abs(z)>bounds.halfZ?0:map?.elevation?.(x,z)||0}
 const groundY=p=>parts.get(p)?.platformY??elevation(p.x,p.z)
 const atmosphere=createAtmosphere(T,scene,elevation)
 const pos=(p,y=0)=>({x:cx()+(p.x-focusX)*scale,y:height/2+((p.z-focusZ)*shrink-(y+groundY(p))*tilt)*scale})
 function ground(x,y){
  const east=focusX+(x-cx())/scale
  const flat=focusZ+(y-height/2)/(scale*shrink)
  let south=flat
  for(let i=0;i<5;i++)south=flat+elevation(east,south)*tilt/shrink
  return {x:east,z:south}
 }
 function shadowExtent(span){
  const camera=sun.shadow.camera
  if(camera.right===span)return
  Object.assign(camera,{left:-span,right:span,bottom:-span,top:span,far:max(205,span*3)})
  camera.updateProjectionMatrix()
 }
 const audioRight=vec()
 function center(){
  scale=height/zoom
  const angle=clamp((zoom-6)/29,0,1)
  shrink=.59+.268*angle*angle*(3-2*angle)
  tilt=Math.sqrt(1-shrink*shrink)
  const halfViewX=cx()/scale,halfViewZ=zoom/(2*shrink)
  const legacy=bounds.scale===oldField.scale
  const limitX=legacy?bounds.halfX-12:max(0,bounds.halfX-halfViewX+min(halfViewX*.24,max(0,bounds.halfX-halfViewX)))
  const limitZ=legacy?bounds.halfZ-9:max(0,bounds.halfZ-halfViewZ+min(halfViewZ*.24,max(0,bounds.halfZ-halfViewZ)))
  focusX=clamp(focusX,-limitX,limitX);focusZ=clamp(focusZ,-limitZ,limitZ)
  Object.assign(cam,{left:-cx()/scale,right:(width-cx())/scale,top:zoom/2,bottom:-zoom/2})
  const distance=max(115,zoom*.72)
  cam.far=max(400,distance+300)
  cam.position.set(focusX,distance*shrink,focusZ+distance*tilt);cam.lookAt(focusX,0,focusZ);cam.updateProjectionMatrix()
  audioRight.set(1,0,0).applyQuaternion(cam.quaternion)
  sound.listener({x:focusX,z:focusZ,zoom,halfWidth:halfViewX,rightX:audioRight.x,rightZ:audioRight.z})
  shadowExtent(Math.ceil(hypot(min(halfViewX,bounds.halfX),min(halfViewZ,bounds.halfZ))+8))
 }
 let online=null,mission=null,freeMap=theme,freeEnemy='AX'
 const atlasUI=createAtlasUI({
  current:()=>selectedAtlas,seed:()=>nextSeed,weather:()=>ui.rules(theme,false).weather,
  chooseRegion(atlas,weather,playtest){
   selectedAtlas=atlas
   theme=atlas.layout.theme
   ui.applyWeather(weather)
   testingMap=playtest
   if(playtest)window.riftUpdates.gate().then(ok=>{if(ok)begin()})
   else preview()
  },
  pos,ground,sight,clr
 })
 const victories=new Set()
 const campaignLinks=createCampaignLinks(CAMPAIGN)
 try{for(const id of JSON.parse(localStorage.getItem('riftline.victories')||'[]'))victories.add(id)}catch{}
 const arcFor=faction=>CAMPAIGN.filter(m=>m.faction===faction)
 function displayMission(item){
  mission=item
  $('solo').classList.toggle('active',!item)
  $('campaign').classList.toggle('active',!!item)
  $('campaignInfo').hidden=!item
  $('skirmish').hidden=!!item
  $('rulesButton').hidden=!!item
  $('factionTrait').hidden=!!item
  $('enemy').disabled=!!item
  $('factionTitle').textContent=item?'CAMPAIGN FORCE':'FACTIONS'
  campaignLinks.briefing(item,$('campaignDirection'))
  if(!item)return
  theme=item.theme
  $('side').value=item.faction;$('enemy').value=item.enemy
  $('arc').textContent=item.arc.toUpperCase()
  $('missionName').textContent=item.name+' · '+names[item.theme]
  $('briefing').textContent=item.briefing
  $('goal').textContent=item.objective
  $('chapters').replaceChildren()
  for(const step of arcFor(item.faction)){
   const b=document.createElement('button')
   b.textContent='Act '+step.chapter+(victories.has(step.id)?' ✓':'')
   b.dataset.mission=step.id
   b.classList.toggle('active',item===step)
   b.onclick=()=>{displayMission(step);preview()}
   $('chapters').append(b)
  }
 }
 function browseCampaign(){
  if(!mission){freeMap=theme;freeEnemy=$('enemy').value}
  const chain=arcFor($('side').value)
  displayMission(chain.find(item=>!victories.has(item.id))||chain[0])
  preview()
 }
 $('campaign').onclick=browseCampaign
 $('solo').onclick=()=>{
  if(!mission)return
  displayMission(null)
  theme=freeMap;$('enemy').value=freeEnemy
  ui.traits()
  preview()
 }
 let priorCamera=null
 const mapToggle=$('mapToggle')
 function resetOverview(){
  priorCamera=null
  mapToggle.setAttribute('aria-pressed','false')
  ui.mapLabel()
 }
 mapToggle.onclick=()=>{
  if(paused||!playing)return
  closeCatalog()
  if(priorCamera){
   ;[focusX,focusZ,zoom]=priorCamera
   resetOverview()
  }else{
   priorCamera=[focusX,focusZ,zoom]
   focusX=focusZ=0;zoom=maxZoom()
   mapToggle.setAttribute('aria-pressed','true')
   ui.mapLabel()
  }
  center()
 }
 function home(){
  resetOverview()
  const sign=online?.team?-1:1
  const origin=online?.coop&&sim?['B1','B10','B9'].map(code=>sim.units.find(u=>!u.team&&u.commander===online.seat&&u.code===code)).find(Boolean):null
  const guestBase=origin&&online.seat===1
  focusX=origin?origin.x+(guestBase?13:6):sign*(7-bounds.baseX)
  focusZ=origin?origin.z-(guestBase?6:0):sign*bounds.baseZ
  zoom=49;center()
 }
 function articulate(body,role){
  const stride={I1:.167,I2:.206,I3:.178,I4:.238,I5:.128,I6:.158}[role]
  if(!stride)return
  for(const side of [-1,1]){
   const hip=body.getObjectByName(side<0?'Leg_L':'Leg_R')
   if(!hip)continue
   const kneeX=-.103+side*stride*.68-hip.position.x,kneeY=.582-hip.position.y
   hip.traverse(part=>{
    if(!part.isMesh)return
    const geometry=part.geometry
    geometry.morphTargetsRelative=true
    for(const attribute of ['position','normal']){
     const source=geometry.attributes[attribute],positions=geometry.attributes.position
     const sine=new Float32Array(source.count*3),cosine=new Float32Array(source.count*3)
     for(let index=0;index<source.count;index++){
      const x=source.getX(index)-(attribute==='position'?kneeX:0)
      const y=source.getY(index)-(attribute==='position'?kneeY:0)
      const blend=clamp((kneeY+.035-positions.getY(index))/.11,0,1)
      const weight=blend*blend*(3-2*blend)
      sine[index*3]=-y*weight;sine[index*3+1]=x*weight
      cosine[index*3]=x*weight;cosine[index*3+1]=y*weight
     }
     geometry.morphAttributes[attribute]=[new T.BufferAttribute(sine,3),new T.BufferAttribute(cosine,3)]
    }
    part.updateMorphTargets()
   })
  }
 }
 const gear=createRunningGear(T)
 const unitBatches=createUnitBatches(T,scene)
 async function model(id){
  if(!pool[id])pool[id]=(async()=>{
   const source=id==='B14'?'B6':id==='B15'?'B3':id
   let data
   if(window.cacheGLB){
    if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(cacheGLB[source]).buffer
    else{
     const bytes=atob(cacheGLB[source]),decoded=new Uint8Array(bytes.length)
     for(let i=0;i<bytes.length;i++)decoded[i]=bytes.charCodeAt(i)
     data=decoded.buffer
    }
   }else{
    const path='GLB/'+source+'.glb'
    const response=await fetch(window.riftAsset?.(path)||path,{signal:AbortSignal.timeout(90000)})
    if(!response.ok)throw Error('Model '+id+' could not load. Check your connection and retry.')
    data=await response.arrayBuffer()
   }
   const obj=(await loader.parseAsync(data,'')).scene
   if(id==='B14')obj.getObjectByName('Dish')?.removeFromParent()
   if(id!=='JP-I7'){
    articulate(obj,id.slice(3))
    finish(obj,id)
    gear.prepare(obj,id)
   }
   const box=new T.Box3().setFromObject(obj,true),size=box.getSize(vec())
   if(id.startsWith('B'))window.detailStructures(T,obj,id,mergeGeometries)
   else if(id!=='JP-I7')window.detailUnits(T,obj,id,mergeGeometries)
   if(id!==source)box.setFromObject(obj,true).getSize(size)
   obj.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true})
   const ground=id.startsWith('B')||/^\w\w-0[1-6]/.test(id)
   return {obj,size,base:box.min.y,mid:box.getCenter(vec()),shadow:ground?contactShadow(T,obj,box):null}
  })().catch(error=>{delete pool[id];throw error})
  return pool[id]
 }
 const studio=new T.Scene(),portrait=new T.OrthographicCamera(-1,1,1,-1,.01,100)
 studio.environment=fieldLight;studio.environmentIntensity=.69
 const lamp=new T.DirectionalLight(0xfff6df,2.45)
 lamp.position.set(-5,6,2);studio.add(lamp,new T.HemisphereLight(0xeaffff,0xb5babb,1.7))
 const photo=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
 photo.setSize(224,116)
 const portraitQueue=[]
 let portraitPending=0
 function schedulePortraits(){
  const limit=window.cacheGLB?1:3
  while(portraitPending<limit&&portraitQueue.length){
   const image=portraitQueue.shift()
   if(!image.isConnected)continue
   portraitPending++
   requestAnimationFrame(()=>nextPortrait(image))
  }
 }
 async function nextPortrait(image){
  try{
   if(image.isConnected)await thumbnail(image.dataset.model,image)
  }finally{
   portraitPending--
   schedulePortraits()
  }
 }
 const pendingPortraits=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries)if(isIntersecting){
   pendingPortraits.unobserve(target)
   if(!target.isConnected)continue
   const cached=thumbs[target.dataset.model]
   if(cached)target.src=cached
   else portraitQueue.push(target)
  }
  schedulePortraits()
 },{root:$('catalog'),rootMargin:'35px'})
 async function thumbnail(id,img){
  if(!thumbs[id]){
   let source
   try{source=await model(id)}catch{
    img.title='Preview unavailable'
    return
   }
   const {obj,size,mid}=source
   if(!img.isConnected)return
   const span=max(size.y*1.05,size.x*.63,size.z*.68)
   portrait.position.copy(mid).add(vec(-6,6,10));portrait.lookAt(mid)
   Object.assign(portrait,{left:-span*1.22,right:span*1.22,top:span*.64,bottom:-span*.64})
   portrait.updateProjectionMatrix()
   studio.add(obj);photo.render(studio,portrait);studio.remove(obj)
   thumbs[id]=photo.domElement.toDataURL()
  }
  img.src=thumbs[id]
 }
 function remove(obj){
  scene.remove(obj)
  const disposed=new Set()
  obj.traverse(n=>{if(n.isMesh){
   if(n.isInstancedMesh)n.dispose()
   if(n.geometry!==geo)n.geometry.dispose()
   for(const mat of [n.material].flat())if(!disposed.has(mat)){
    disposed.add(mat);mat.map?.dispose();if(mat.bumpMap!==mat.map)mat.bumpMap?.dispose();mat.dispose()
   }
  }})
 }
 function lighting(night){
  sun.color.setHex(climate==='snow'?0xfff5e5:climate==='desert'?0xffe6c8:0xffedd0).lerp(moonlight,night)
  sun.intensity=(climate==='snow'?3.14:climate==='desert'?4.51:4.86)*(1-.71*night)
  sky.color.setHex(climate==='desert'?0xc7def3:0xa4caff)
  sky.intensity=(climate==='snow'?.62:.53)+.13*night
  scene.environmentIntensity=(climate==='snow'?.62:playing?.395:.52)-.085*night
 }
 function terrain(prepared){
  if(landscapeKey===terrainKey()){
   for(const node of [...map.group.children])if(node.name==='Relay tower'){
    map.group.remove(node);remove(node)
   }
   for(const tree of map.destructibles)if(tree.age!=null||!tree.group.visible){
    tree.age=null;tree.group.visible=true
    tree.group.quaternion.identity();tree.group.scale.setScalar(1)
    map.dirtyProp?.(tree)
   }
  }else{
   if(map)remove(map.group)
   map=prepared||buildMap(T,theme)
   map.drawTerrain(chart.getContext('2d'))
   const terrainInk=chart.getContext('2d'),ratio=chart.width/(2*bounds.halfX)
   terrainInk.fillStyle='#0a161957'
   for(const obstacle of map.obstacles){
    terrainInk.beginPath()
    terrainInk.arc(chart.width/2+obstacle.x*ratio,chart.height/2+obstacle.z*ratio,obstacle.r*ratio,0,tau)
    terrainInk.fill()
   }
   landscapeKey=terrainKey()
   shade.width=2*(bounds.halfX+10);shade.height=2*(bounds.halfZ+4)
   scene.add(map.group)
  }
  const skyColor={desert:0xffd1a5,grass:0xb2d7e0,snow:0xcbe0f5}[climate]
  soil.setHex({grass:0x665339,desert:0xc69764,snow:0xc1c9d0}[climate])
  scene.background=new T.Color(playing?map.groundColor:skyColor)
  scene.fog=playing?null:new T.Fog(skyColor,18,112)
  lighting(0)
  sky.groundColor.setHex({grass:0x86795f,desert:0xdaac78,snow:0xcbd9ef}[climate])
  scene.environmentRotation.y=playing?-1.98:-2.89
  if(!playing){
   shadowExtent(10)
   map.updateWorld?.(null,clock)
  }
 }
 let frameReady=false
 async function prepareFrame(version,view){
  if(version!==epoch)return
  loading.phase('Preparing shaders and shadows',89)
  await loading.paint()
  if(version!==epoch)return
  if(renderer.extensions.has('KHR_parallel_shader_compile'))await photograph.prepare?.(scene,view,quality())
  if(version!==epoch)return
  loading.phase('Rendering first view',97)
  await loading.paint()
  if(version===epoch)frameReady=true
 }
 async function preview(initial=false){
  try{await preparePreview(initial)}catch(error){launchError(error)}
 }
 async function preparePreview(initial){
  const version=++epoch
  frameReady=false
  if(!initial)loading.start('Preparing battlefield')
  const start=initial?35:2
  loading.phase('Preparing battlefield',start)
  await loading.paint()
  if(version!==epoch)return
  citadels.reset()
  warps.reset()
  trails.reset()
  orbit.reset()
  vapor.reset();volley.length=0
  $('start').disabled=true
  configureField()
  atlasUI.lobby(bounds.atlas,theme)
  if(landscapeKey!==terrainKey()){
   const steps=buildTerrainSteps(T,theme)
   let step=steps.next()
   while(!step.done){
    const {label,fraction}=step.value
    loading.phase(label,start+fraction*(73-start),regionName())
    await loading.paint()
    if(version!==epoch)return
    step=steps.next()
   }
   terrain(step.value)
  }else if(!scene.fog)terrain()
  loading.phase('Loading terrain materials',74,regionName())
  if(await map.materialsReady===false)throw Error('Terrain textures are unavailable. Reload to try again.')
  if(version!==epoch)return
  loading.phase('Loading vehicles',79,'0 / 2')
  await loading.paint()
  const id=key('01'),[{obj,size,mid,base,shadow},jet]=await Promise.all([model(id),model(key('09'))])
  if(version!==epoch)return
  if(showcase)scene.remove(showcase)
  showcase=new T.Group()
  showcase.position.y=bounds.atlas?elevation(-bounds.baseX,bounds.baseZ):0
  const hero=obj.clone()
  const factor=window.UNIT_SPANS['01']/max(size.x,size.z)
  showcase.userData.viewScale=factor
  hero.scale.setScalar(factor)
  hero.position.set(-bounds.baseX-mid.x*factor,-base*factor+.012,bounds.baseZ-mid.z*factor)
  showcase.add(hero)
  for(let i=0;i<3;i++){
   const plane=jet.obj.clone()
   plane.scale.setScalar(window.UNIT_SPANS['09']/max(jet.size.x,jet.size.z));plane.rotation.y=-.68
   showcase.add(plane)
  }
  const contact=shadow.clone()
  contact.scale.setScalar(factor)
  contact.position.set(-bounds.baseX,.02,bounds.baseZ)
  showcase.add(contact)
  scene.add(showcase)
  $('heroName').textContent=roster[id].name
  $('terrainName').textContent=regionName().toUpperCase()+'   /   '+id
  loading.phase('Loading vehicles',85,'2 / 2')
  await prepareFrame(version,film)
  if(version===epoch){
   $('start').textContent=mission?'Launch mission     →':'Launch skirmish     →'
   $('start').disabled=false
  }
 }
 const relayVisuals=new WeakMap()
 function relay(site){
  const root=new T.Group(),beacon=new T.MeshBasicMaterial({color:clr(-1)})
  const tower=createRelayArt(T,root,site.kind,beacon)
  const visual={beacon,...tower,owner:site.owner,changed:-10,hit:null}
  relayVisuals.set(site,visual)
  root.name='Relay tower'
  root.position.set(site.x,elevation(site.x,site.z),site.z);map.group.add(root)
  if(site.bunker){
   const pad=new T.Group(),{x,z}=site.bunker
   pad.position.set(x-site.x,elevation(x,z)-root.position.y,z-site.z)
   root.add(pad)
   visual.bunkerLamp=createBunkerArt(T,pad,mergeGeometries)
  }
 }
 function relayStatus(site){
  const signed=site.capture,amount=Math.abs(signed),claimant=site.claimant??-1
  const team=signed>0?0:signed<0?1:site.owner
  const active=claimant>=0&&!site.contested&&(site.owner!==claimant||amount<1)
  const removing=active&&amount>0&&claimant!==team
  const progress=removing?1-amount:amount
  const color=site.contested?'#ffc155':clr(active?claimant:team)
  const rate=(site.owner<0?site.baseRate:site.rate)??sim.players[site.owner<0?0:site.owner].relayRate??7
  const percent=Math.min(99,Math.floor(progress*100))+'%'
  const status=site.contested?'CONTESTED   0/s':
   active?(removing?'NEUTRALIZING':claimant===1?'ENEMY CAPTURE':site.owner===0?'RESTORING':'CAPTURING')+'   '+percent:
   amount>0&&amount<1?'PAUSED   '+percent:
   (site.owner===0?'HELD':site.owner===1?'ENEMY':'NEUTRAL')+'   +'+Math.round(rate*10)/10+'/s'
  return {color,progress,active,status}
 }
 function relayHit(site,point){
  const hit=relayVisuals.get(site)?.hit
  return hit&&Math.abs(point.x-hit.x)<hit.half&&Math.abs(point.y-hit.y)<14
 }
 function bunkerMark(ctx,site,x,y,dx,dy){
  const small=ctx===m,bunker=site.bunker,visual=relayVisuals.get(site)
  const {color,progress,active}=relayStatus(bunker)
  const distance=hypot(dx,dy)||1
  const offset=max(0,(small?27:36)-distance)
  const mx=x+dx*offset/distance,my=y+dy*offset/distance
  if(small)visual.bunkerMini={x:mx,y:my}
  else visual.bunkerHit={x:mx,y:my}
  ctx.save()
  ctx.translate(mx,my)
  if(offset){
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x-mx,y-my)
   ctx.lineWidth=3;ctx.strokeStyle='#081920b3';ctx.stroke()
   ctx.lineWidth=1;ctx.strokeStyle=color;ctx.stroke()
  }
  const taking=active||bunker.contested||progress>0&&progress<1
  if(taking){
   ctx.beginPath();ctx.arc(0,0,13,0,tau)
   ctx.lineWidth=5;ctx.strokeStyle='#06151e';ctx.stroke()
   ctx.beginPath();ctx.arc(0,0,13,-PI/2,tau*(bunker.contested?1:progress)-PI/2)
   ctx.lineWidth=3;ctx.strokeStyle=color;ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(0,-9);ctx.lineTo(8,-6);ctx.lineTo(8,1)
  ctx.quadraticCurveTo(7,6,0,10);ctx.quadraticCurveTo(-7,6,-8,1)
  ctx.lineTo(-8,-6);ctx.closePath()
  ctx.fillStyle='#06151e';ctx.fill()
  ctx.lineWidth=small?3:2;ctx.strokeStyle=color;ctx.stroke()
  ctx.fillStyle=color;ctx.fillRect(-4,-3,8,2);ctx.fillRect(-4,1,8,2)
  ctx.restore()
  return {mx,my,color,taking,progress}
 }
 function bunkerOverlay(site){
  if(!site.bunker)return
  const visual=relayVisuals.get(site),bunker=site.bunker
  visual.bunkerHit=null
  const point=pos(bunker),radius=scale*window.bunkerRules.radius
  if(point.x<-radius-40||point.x>width-rail+radius+40||point.y<-radius-40||point.y>height+radius+40)return
  const relayPos=pos(site)
  const side=point.y>relayPos.y&&point.y+radius*shrink+46<height-90?1:-1
  const badgeY=point.y+(scale>=5?side*(radius*shrink+15):0)
  const {mx,my,color,taking,progress}=bunkerMark(c,site,point.x,badgeY,point.x-relayPos.x,badgeY-relayPos.y)
  visual.bunkerLamp.color.set(color)
  const hover=hypot(mouse.x-mx,mouse.y-my)<15||hypot(mouse.x-point.x,(mouse.y-point.y)/shrink)<radius
  if(scale>=5||hover){
   c.save()
   c.setLineDash([6,4])
   ring(point,radius,color+'c9',hover)
   c.restore()
   if(taking&&!bunker.contested)ring(point,max(radius-4,1),color,false,progress)
  }
  if(hover||scale>=8||taking&&scale>=5){
   const status=bunker.contested?'Contested':taking?Math.floor(progress*100)+'%':bunker.owner===0?'Held':bunker.owner===1?'Enemy':'Neutral'
   const text='Bunker · '+status+(hover?(bunker.owner===0?' · 45% infantry cover':' · Infantry only'):'')
   c.save();c.font='600 12px Consolas'
   const half=c.measureText(text).width/2+8
   label({x:clamp(mx,half,width-rail-half),y:my+side*27+4},text,color)
   c.restore()
  }
 }
 function hitBunker(point,small=false){
  for(const site of sim.relays){
   if(!site.bunker)continue
   const visual=relayVisuals.get(site)
   const hit=small?visual.bunkerMini:visual.bunkerHit
   if(hit&&hypot(point.x-hit.x,point.y-hit.y)<(small?14:13))return site.bunker
   if(!small&&scale>=5){
    const center=pos(site.bunker)
    if(hypot(point.x-center.x,(point.y-center.y)/shrink)<scale*window.bunkerRules.radius)return site.bunker
   }
  }
  return null
 }
 function maskRelayUnits(center,radius){
  for(const [unit,entry] of parts){
   if(unit.building||!entry.root?.visible||unit.hp<=0)continue
   const point=pos(unit,unit.alt+entry.height*.46)
   const dx=point.x-center.x,dy=point.y-center.y
   const span=(entry.radius+entry.height)*scale
   if(Math.abs(dx)>radius*1.4+span||Math.abs(dy)>radius*1.4*shrink+span)continue
   c.beginPath()
   c.rect(-radius*1.5,-radius*1.5,radius*3,radius*3)
   c.save()
   c.translate(dx,dy)
   c.scale(scale,scale*shrink)
   c.rotate(-entry.root.rotation.y)
   const length=entry.length*.49
   const width=unit.air?min(entry.width*.47,unit.r*.75):entry.width*.48
   c.moveTo(length,0)
   c.ellipse(0,0,length,width+entry.height*tilt*.26/shrink,0,0,tau)
   c.restore()
   c.clip('evenodd')
  }
 }
 function relayOverlay(site,index){
  const visual=relayVisuals.get(site),center=pos(site),radius=6.45*scale
  const still=reduced(),time=sim.time
  const {color,progress,active,status}=relayStatus(site)
  if(visual.owner!==site.owner){
   visual.owner=site.owner
   visual.changed=time
  }
  const flash=still?0:max(0,1-(time-visual.changed)/1.1)
  visual.beacon.color.set(color)
  visual.animate(time,active,site.owner>=0,2*flash,still)
  visual.hit=null
  if(center.x<-radius-24||center.x>width-rail+radius+24||center.y<-radius||center.y>height+radius+64)return
  const compact=scale<5,marker=compact&&radius<14
  const hover=hypot(mouse.x-center.x,(mouse.y-center.y)/shrink)<max(17,radius)
  const ringSize=marker?17:radius
  c.save()
  c.translate(center.x,center.y)
  if(!compact){
   visual.mask(c,scale,shrink,tilt)
   maskRelayUnits(center,radius)
  }
  const arc=(size,start,end,col,weight)=>{
   c.beginPath();c.ellipse(0,0,size,marker?size:size*shrink,0,start,end)
   c.strokeStyle=col;c.lineWidth=weight;c.stroke()
  }
  if(!marker){
   arc(radius,0,tau,'#03152190',3.5)
   c.fillStyle=color+(active||hover?'19':'08');c.fill()
   const sectors=compact?8:16,gap=compact?.13:.045
   for(let sector=0;sector<sectors;sector++){
    const start=sector*tau/sectors
    const tint=site.contested?clr(sector%2):clr(site.owner)
    arc(radius,start+gap,start+tau/sectors-gap,tint+'ce',sector%4===0?3.6:1.55)
   }
  }
  if(active||progress>0&&progress<1||site.contested){
   const start=-PI/2,end=start+tau*progress,size=marker?ringSize:radius-5
   arc(size,0,tau,'#04141ad4',4.5)
   if(progress>0)arc(size,start,end,color,3.2)
   if(active&&!still){
    const pulse=(time*.83)%1
    c.globalAlpha=.58*(1-pulse)
    arc(size*(.88+.12*pulse),0,tau,color,1.3)
    c.globalAlpha=1
    c.shadowBlur=7;c.shadowColor=color;c.fillStyle='#ffffff'
    c.beginPath();c.arc(size*cos(end),size*sin(end)*(marker?1:shrink),3,0,tau);c.fill();c.shadowBlur=0
   }
  }
  if(flash){
   c.globalAlpha=flash
   arc(ringSize*(1.32-.32*flash),0,tau,color,2+flash*3)
   c.globalAlpha=1
  }
  c.restore()
  c.save()
  c.textBaseline='middle';c.textAlign='center';c.font='bold 12px Consolas, monospace'
  const id='R'+(index+1)
  const detail=!compact||hover
  const role=bounds.atlas?' '+atlasUI.siteName(site.kind).toUpperCase():''
  const text=detail?id+role+'   '+status:id+(site.contested?' !':'')
  const half=Math.ceil(c.measureText(text).width/2)+(detail?10:5)
  const clearance=compact?ringSize:Math.max(radius*shrink,bounds.atlas?0:(3.6*shrink+6.18*tilt)*scale)
  const y=marker&&!detail?center.y:center.y-clearance-(compact?18:30)
  const badgeY=y<96&&center.y>=96?min(height-100,center.y+ringSize*shrink+19):y
  let badgeX=detail?clamp(center.x,half+4,width-rail-half-4):center.x
  if(site.bunker&&!compact){
   const pad=pos(site.bunker),clearance=window.bunkerRules.radius*scale+half+7
   if(Math.abs(pad.y-badgeY)<window.bunkerRules.radius*scale*shrink+17&&Math.abs(pad.x-badgeX)<clearance){
    badgeX=clamp(pad.x+(pad.x>center.x?-clearance:clearance),half+4,width-rail-half-4)
   }
  }
  if(center.x>=-12&&center.x<=width-rail+12&&badgeY>=0&&badgeY<height){
   visual.hit={x:badgeX,y:badgeY,half}
   c.translate(Math.round(badgeX),Math.round(badgeY))
   const h=detail?12:9
   c.beginPath();c.roundRect(-half,-h,half*2,h*2,4)
   c.fillStyle='#06151ef2';c.fill();c.strokeStyle=color+'aa';c.lineWidth=1;c.stroke()
   c.fillStyle=color;c.fillText(text,0,0)
   if(active||site.contested||progress>0&&progress<1){
    c.fillStyle=color;c.fillRect(-half+3,h-2,(2*half-6)*progress,2)
   }
  }
  c.restore()
 }
 const mats=new Map()
 const fieldGeometry=new T.SphereGeometry(1,48,30)
 function shieldField(size){
  const material=new T.ShaderMaterial({
   uniforms:{charge:{value:1},pulse:{value:0}},
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
    varying vec3 norm,eye,localPoint;
    void main(){
     vec4 view=modelViewMatrix*vec4(position,1.);
     norm=normalMatrix*normal;eye=-view.xyz;localPoint=position;
     gl_Position=projectionMatrix*view;
    }`,
   fragmentShader:`
    uniform float charge,pulse;
    varying vec3 norm,eye,localPoint;
    void main(){
     float edge=pow(1.-abs(dot(normalize(norm),normalize(eye))),3.);
     float band=pow(.5+.5*cos(localPoint.x*12.+pulse*14.),8.);
     float alpha=(.012+.30*edge)*charge+pulse*(.08+.53*edge+.18*band);
     gl_FragColor=vec4(.21,.78,1.,alpha);
    }`
  })
  const field=new T.Mesh(fieldGeometry,material)
  field.scale.set(size.x*.66,size.y*.98,size.z*.82)
  field.position.y=size.y*.48
  return field
 }
 const slab=new T.BoxGeometry(),footing=new T.CylinderGeometry(1,1.04,1,16)
 const concrete=new T.MeshStandardMaterial({color:0x625d53,roughness:.92})
 const roundBase=code=>['B1','B2','B4','B5','B6','B7','B12','B13','B14'].includes(code)
 function pavedEdge(u,entry){
  const {length,width}=entry
  const cut=roundBase(u.code)?min(length,width)*.19:.2
  const deck=new T.PlaneGeometry(length+3.96,width+3.96,Math.ceil(length*2+10),Math.ceil(width*2+10)).rotateX(-PI/2)
  const points=deck.attributes.position
  const shape=new T.BufferAttribute(new Float32Array(points.count*3),3)
  for(let index=0;index<points.count;index++){
   const height=elevation(u.x+points.getX(index),u.z+points.getZ(index))
   points.setY(index,height-entry.platformY+.009)
   shape.setXYZ(index,length*.5,width*.5,cut)
  }
  deck.setAttribute('perimeter',shape)
  deck.computeVertexNormals()
  const edge=entry.apron=new T.Mesh(deck,map.hardstand)
  edge.receiveShadow=true
  edge.renderOrder=-3
  entry.root.add(edge)
 }
 function foundation(u,entry){
  const {length,width}=entry
  const center=elevation(u.x,u.z)
  let top=center,base=center
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const level=elevation(u.x+i*length*.25,u.z+j*width*.25)
   top=max(top,level);base=min(base,level)
  }
  if(top-base<.035)return center
  const round=roundBase(u.code)
  const pad=new T.Mesh(round?footing:slab,concrete)
  const radius=round?.486:.972
  pad.scale.set(length*radius,top-base+.13,width*radius)
  pad.position.y=.02-pad.scale.y/2
  pad.receiveShadow=pad.castShadow=true
  entry.root.add(pad)
  entry.footing=pad
  return top
 }
 async function mount(u){
  const ent={ports:[],moves:[]};parts.set(u,ent)
  const {obj,size,mid,base,shadow}=await model(key(u.code,u))
  if(!parts.has(u))return
  const body=u.code==='I7'?lunara.mount(obj,ent):obj.clone(),root=new T.Group()
  ent.root=root;ent.body=body;root.add(body)
  ent.stance=!u.air&&!u.building&&!u.code.startsWith('I')?new T.Group().add(root):root
  scene.add(ent.stance)
  const infantry=u.code.startsWith('I')
  const factor=u.building?1:infantry?(u.code==='I7'?1.08:key(u.code,u).startsWith('AX')?1.03:.93)/size.y:
   sim.defs[u.code].span/max(size.x,size.z)
  root.scale.setScalar(factor);ent.height=size.y*factor;body.position.y=-base
  ent.length=size.x*factor;ent.width=size.z*factor
  ent.centerX=u.air?-mid.x:0
  body.position.x=ent.centerX
  ent.radius=infantry?.36:u.building?u.r:max(ent.length,ent.width)*.51
  if(u.building){
   ent.platformY=foundation(u,ent)
   if(map.hardstand)pavedEdge(u,ent)
  }
  gear.attach(ent)
  ent.rest=-base;ent.stride=u.id*2.39996;ent.walk=0
  if(!u.air){
   const contact=shadow?shadow.clone():footprint(1.1,.91)
   root.add(contact)
  }
  root.visible=false
  body.traverse(n=>{
   if(n.name==='Turret'){ent.turret=n;ent.pivot=n.position.clone()}
   if(n.name==='Interceptor'||n.name==='Shield')ent.emitter=n
   if(n.name==='Dish')ent.dish=n
   if(n.name.startsWith('Fire_'))ent.ports.push(n)
   if(n.name==='Leg_L'||n.name==='Leg_R'){
    const muscles=[]
    n.traverse(mesh=>{if(mesh.morphTargetInfluences)muscles.push(mesh.morphTargetInfluences)})
    ent.moves.push([n,n.quaternion.clone(),muscles])
   }else if(/^(Rotor|ForwardRotor|TailRotor)(_|$)|^(Front|Rear)_[LR]$/.test(n.name))ent.moves.push([n,n.quaternion.clone()])
   if(u.building&&n.material&&/accent|glow/i.test(n.material.name)){
    const id=n.material.uuid+(partner(u)?'ally':u.team)
    if(!mats.has(id)){
     const mat=n.material.clone();mat.color.set(u.team?0xb43d29:partner(u)?0x7556bc:0x197795)
     mat.onBeforeCompile=n.material.onBeforeCompile
     mat.customProgramCacheKey=n.material.customProgramCacheKey
     if(mat.emissiveIntensity&&/glow/i.test(mat.name))mat.emissive.set(unitColor(u))
     mats.set(id,mat)
    }
    n.material=mats.get(id)
    if(u.code==='B6'&&/glow/i.test(n.material.name)){
     if(!ent.signal){
      const light=n.material.clone()
      light.onBeforeCompile=n.material.onBeforeCompile
      light.customProgramCacheKey=n.material.customProgramCacheKey
      ent.signal={light,intensity:light.emissiveIntensity,color:light.color.clone()}
      light.emissiveIntensity=0;light.color.multiplyScalar(.1)
     }
     n.material=ent.signal.light
    }
   }
  })
  if(u.maxShield){
   ent.ports.sort((a,b)=>a.name.localeCompare(b.name))
   ent.field=shieldField(size)
   root.add(ent.field)
  }
  if(u.building&&u.progress<1){
   ent.site=createConstruction(T,body,size)
   root.add(ent.site.group)
  }
  if(!u.building&&u.code!=='11'&&!ent.animateLunara)unitBatches.attach(ent,obj)
 }
 function removeRig(entry){
  if(!entry.site)return
  entry.root.remove(entry.site.group)
  entry.site.dispose()
  entry.site=null
 }
 const remembered=new Map(),reconMaterials=new WeakMap()
 const reconTint=new T.Color(0x879aa6)
 function reconMaterial(source){
  if(!reconMaterials.has(source)){
   const material=source.clone()
   material.color?.lerp(reconTint,.55)
   material.emissive?.set(0)
   reconMaterials.set(source,material)
  }
  return reconMaterials.get(source)
 }
 async function rememberModel(contact){
  const entry={code:contact.code}
  remembered.set(contact.id,entry)
  const {obj,size,base}=await model(contact.code)
  if(remembered.get(contact.id)!==entry)return
  const body=obj.clone()
  body.position.y=-base
  body.traverse(node=>{
   if(!node.isMesh)return
   node.castShadow=false
   node.material=Array.isArray(node.material)?node.material.map(reconMaterial):reconMaterial(node.material)
  })
  const root=entry.root=new T.Group().add(body)
  entry.length=size.x;entry.width=size.z
  root.position.set(contact.x,foundation(contact,entry),contact.z)
  scene.add(root)
 }
 function updateRemembered(contacts){
  const active=new Set()
  for(const contact of contacts){
   if(!contact.building||contact.progress<1)continue
   active.add(contact.id)
   const point=pos(contact),pad=scale*(sim.defs[contact.code].r+6)
   const show=scale>=5&&point.x>-pad&&point.x<width-rail+pad&&point.y>-pad&&point.y<height+pad
   const entry=remembered.get(contact.id)
   if(entry?.root)entry.root.visible=show
   if(show&&!entry)rememberModel(contact)
  }
  for(const [id,entry] of remembered)if(!active.has(id)){
   if(entry.root)scene.remove(entry.root)
   remembered.delete(id)
  }
 }
 function clearModels(){
  updateRemembered([])
  for(const entry of parts.values()){
   unitBatches.detach(entry)
   entry.releaseLunara?.()
   removeRig(entry)
   entry.apron?.geometry.dispose()
   entry.signal?.light.dispose()
   entry.field?.material.dispose()
   if(entry.stance)scene.remove(entry.stance)
  }
  parts.clear()
 }
 const axisX=vec(1,0,0),axisY=vec(0,1,0),axisZ=vec(0,0,1)
 const roadNormal=vec()
 function alignToSlope(node,x,z,reach){
  roadNormal.set(elevation(x-reach,z)-elevation(x+reach,z),reach*2,
    elevation(x,z-reach)-elevation(x,z+reach)).normalize()
  node.quaternion.setFromUnitVectors(axisY,roadNormal)
 }
 function trailBatch(){
  const limit=2400,geometry=new T.PlaneGeometry(1,1)
  geometry.rotateX(-PI/2)
  const born=new T.InstancedBufferAttribute(new Float32Array(limit).fill(-100),1)
  geometry.setAttribute('laid',born)
  const water=new T.InstancedBufferAttribute(new Float32Array(limit),1)
  geometry.setAttribute('water',water)
  const uniforms={now:{value:0},soilColor:{value:new T.Color()},pressure:{value:.34}}
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   vertexShader:`attribute float laid,water;
    varying float wake,elapsed;
    uniform float now;
    varying float opacity;
    varying vec2 pathUV;
    void main(){
     elapsed=now-laid;
     wake=water;
     opacity=1.-smoothstep(4.,32.,elapsed);
     pathUV=uv;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
   fragmentShader:`uniform vec3 soilColor;
    varying float wake,elapsed;
    uniform float pressure;
    varying vec2 pathUV;
    varying float opacity;
    void main(){
     float axle=abs(pathUV.y-.5);
     float track=abs(axle-.349);
     float band=1.-smoothstep(.05,.11,track);
     float ridge=cos((pathUV.x*4.+abs(track)*3.)*6.283);
     float grooves=.72+.28*smoothstep(-.18,.13,ridge);
     gl_FragColor=vec4(soilColor,band*grooves*pressure*opacity);
     if(wake>.5){
      float life=smoothstep(.0,1.48,elapsed);
      float longitudinal=pathUV.x-.5;
      float fringe=1.-smoothstep(.28,.5,abs(longitudinal));
      float outward=.133+.29*life-.038*longitudinal;
      float ripple=abs(axle-outward+.022*sin(12.*pathUV.x+21.*pathUV.y+elapsed*9.));
      float foam=1.-smoothstep(.004,.078,ripple);
      float spray=.66+.31*sin(18.*pathUV.x+53.*pathUV.y+elapsed*7.);
      gl_FragColor=vec4(.27,.43,.46,foam*.43*spray*fringe*(1.-life));
     }
     #include <colorspace_fragment>
    }`})
  const tracks=new T.InstancedMesh(geometry,material,limit)
  tracks.frustumCulled=false
  tracks.count=0
  tracks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  tracks.renderOrder=-2
  scene.add(tracks)
  let cursor=0
  const stamp=new T.Object3D()
  return {
   reset(){
    tracks.count=cursor=0
    uniforms.soilColor.value.setHex({grass:0x23190e,snow:0x4d6279,desert:0x744223}[climate])
    uniforms.pressure.value=climate==='snow'?.41:.31
   },
   update(){
    uniforms.now.value=sim.time
   },
   press(unit,entry){
    if(!entry.seen||!unit.moving||unit.pivoting){entry.lastTrack=null;return}
    const last=entry.lastTrack
    if(!last){entry.lastTrack={x:unit.x,z:unit.z};return}
    const dx=unit.x-last.x,dz=unit.z-last.z,len=hypot(dx,dz)
    if(len<unit.r*.48)return
    if(len<unit.r*3){
     const x=last.x+dx*.5,z=last.z+dz*.5
     stamp.position.set(x,elevation(x,z)+.016,z)
     alignToSlope(stamp,x,z,.55)
     stamp.rotateY(-Math.atan2(dz,dx))
     const wet=entry.wet&&(map.atlas?map.atlas.kind(x,z)==='shallow':map.vegetation?.shallows?.(x,z))
     stamp.scale.set(wet?len*1.72:len+.018,1,entry.width*(wet?2.8:1.12))
     stamp.updateMatrix()
     tracks.setMatrixAt(cursor,stamp.matrix)
     born.setX(cursor,sim.time);water.setX(cursor,wet?1:0)
     water.needsUpdate=born.needsUpdate=tracks.instanceMatrix.needsUpdate=true
     tracks.count=min(limit,tracks.count+1)
     cursor=(cursor+1)%limit
    }
    last.x=unit.x;last.z=unit.z
   }
  }
 }
 const trails=trailBatch()
 const scanAngle=u=>tau*((u.scanTime||0)%6)/6
 function sight(u){return sim.sight?.(u)??window.unitSight(u,sim.defs[u.code],sim.players[u.team])}
 function visible(u){return !u.team||sim.visible(u,0,false)}
 function updateBodies(dt){
  for(const [u,e] of parts)if(u.hp<=0&&!(e.until>sim.time)){
   unitBatches.detach(e)
   e.releaseLunara?.()
   removeRig(e)
   e.apron?.geometry.dispose()
   e.signal?.light.dispose()
   e.field?.material.dispose()
   if(e.stance)scene.remove(e.stance)
   parts.delete(u)
  }
  for(const u of sim.units){
   const e=parts.get(u)
   if(!e){mount(u);continue}
   if(!e.root)continue
   const p=pos(u,u.alt)
   e.seen=visible(u)
   if(!u.air&&!u.building&&u.r>=1&&key(u.code,u).slice(0,2)!=='AX'){
    e.wet=u.moving&&!u.pivoting&&e.seen&&(map.atlas?map.atlas.kind(u.x,u.z)==='shallow':map.vegetation?.shallows?.(u.x,u.z))
    if(e.drive||!sim.defs[u.code].turnRate)trails.press(u,e)
   }
   const pad=scale*e.radius+16
   e.root.visible=e.seen&&(pilot.active?hypot(u.x-pilot.unit.x,u.z-pilot.unit.z)<82+e.radius:
    p.x>-pad&&p.x<width-rail+pad&&p.y>-pad&&p.y<height+pad+e.height*tilt*scale)
   if(e.site&&u.progress>=1)removeRig(e)
   if(e.site&&!e.buildSound){
    e.buildSound=true
    if(e.seen&&u.progress<.2)sound.event('construct',u)
   }
   if(e.dish){
    e.dish.rotation.y=u.building?scanAngle(u):sim.time*1.2%tau
    if(e.signal){
     const live=u.progress>=1&&sim.players[u.team].power>=0
     const {light,color,intensity}=e.signal
     light.emissiveIntensity=live?intensity*(1.1+.2*cos(2*e.dish.rotation.y)):0
     light.color.copy(color).multiplyScalar(live?1:.1)
    }
   }
   if(!u.building){
    const dx=u.x-(e.prevX??u.x),dz=u.z-(e.prevZ??u.z)
    const distance=hypot(dx,dz)
    if(e.drive)gear.roll(e,u,dx,dz)
    e.prevX=u.x;e.prevZ=u.z
    e.distance=u.moving&&!u.pivoting?distance:0
    const ratio=e.distance/max(.0001,dt*sim.defs[u.code].speed)
    e.pace=clamp(ratio,0,2.1)
    if(!u.air&&!u.code.startsWith('I')&&factionOf(u)!=='AX'){
     if(e.seen&&u.pivoting&&sim.time>=(e.nextTurn||0)){
      e.nextTurn=sim.time+1.15
      sound.event('turn',u)
     }
     if(e.seen&&e.rolling&&!u.moving)sound.event('brake',u)
     e.rolling=u.moving&&(e.rolling||e.pace>.4)
    }
    const cockpit=pilot.unit===u&&!u.code.startsWith('I')
    if(e.seen&&(e.pace>.15||cockpit)&&sim.time>=(e.nextSound||0)){
     const interval=u.code.startsWith('I')?.28:.21
     e.nextSound=sim.time+clamp(interval/e.pace,.15,.47)+random()*.034
     sound.event('move',u,{pace:e.pace,wet:e.wet,alien:factionOf(u)==='AX',cockpit})
    }
   }
   if(e.root.visible){
    const level=groundY(u)
    e.stance.position.set(u.x,level+u.alt,u.z)
    if(e.stance!==e.root)alignToSlope(e.stance,u.x,u.z,min(1.32,e.length*.34))
    if(e.site)e.site.update(u.progress,sim.time,level)
    const tracked=sim.defs[u.code].turnRate
    let yaw=u.building?0:PI-u.angle
    const infantry=u.code.startsWith('I')
    let twist=0,reverse=false
    if(infantry&&e.aim?.until>clock&&e.aim.target.hp>0){
     const target=e.aim.target
     const facing=PI-Math.atan2(target.z-u.z,target.x-u.x)
     reverse=u.moving&&cos(facing-yaw)<-.25
     if(reverse)yaw+=PI
     twist=u.moving?clamp(Math.atan2(sin(facing-yaw),cos(facing-yaw)),-1.12,1.12):0
     yaw=facing-twist
    }
    if(u.air){
     const change=yaw-e.root.rotation.y
     const bank=u.moving?clamp(Math.atan2(sin(change),cos(change)),-.54,.54)*min(1,u.alt/3):0
     e.body.rotation.x+=(bank-e.body.rotation.x)*(1-Math.exp(-dt*6))
     e.body.position.y=e.rest+sin(clock*2.65+u.id)*.072
    }
    if(tracked){
     const drive=(u.reversing?-1:1)*(u.drive||0)/sim.defs[u.code].speed
     const inertia=e.inertia??drive
     e.inertia=inertia+(drive-inertia)*(1-Math.exp(-dt*8))
     const pitch=clamp(inertia-drive,-1,1)*.043
     e.body.rotation.z=reduced()?0:e.body.rotation.z+(pitch-e.body.rotation.z)*(1-Math.exp(-dt*14))
     e.root.rotation.y=yaw
    }else if((e.turret||u.air||infantry)&&!u.building&&e.oriented){
     const delta=yaw-e.root.rotation.y
     const turn=dt*(infantry?13:u.air?5.2:3.8)
     e.root.rotation.y+=clamp(Math.atan2(sin(delta),cos(delta)),-turn,turn)
    }else e.root.rotation.y=yaw
    e.oriented=true
    if(e.turret&&u.building&&u.progress>=1&&sim.players[u.team].power>=0&&!u.jammed){
     const track=sim.units.find(v=>v.id===u.lastVictim&&v.hp>0)
     if(track&&hypot(track.x-u.x,track.z-u.z)<=window.unitReach(sim.defs[u.code],sim.players[u.team])+track.r){
      aimAt(e,u,track)
     }else if(!e.aim||clock>e.aim.until){
      const rest=PI-Math.atan2(-u.z,-u.x)+.44*sin(sim.time*.61+u.id)
      const delta=rest-e.turret.rotation.y
      e.turret.rotation.y+=clamp(Math.atan2(sin(delta),cos(delta)),-dt*1.4,dt*1.4)
     }
    }
    if(e.turret&&e.aim){
     if(e.aim.until>clock&&e.aim.target.hp>0&&(!u.building||sim.players[u.team].power>=0&&!u.jammed))aimAt(e,u,e.aim.target)
     else if(!u.building){
      const twist=e.turret.rotation.y
      e.turret.rotation.y=Math.atan2(sin(twist),cos(twist))*Math.exp(-dt*4)
      if(Math.abs(e.turret.rotation.y)<.002){e.aim=null;e.turret.rotation.y=0}
     }
    }
    if(!e.field&&u.barrier&&u.shield){
     const factor=e.root.scale.x
     e.field=shieldField(vec(e.length/factor,e.height/factor,e.width/factor))
     e.root.add(e.field)
    }
    if(e.field){
     const remaining=(e.flashUntil||0)-clock
     const pulse=u.maxShield?clamp((u.recharge-window.supportRules.shipRecharge+.5)*2,0,1):remaining>.31?0:clamp(remaining*3,0,1)
     e.field.visible=u.shield>0||pulse>0
     const uniforms=e.field.material.uniforms
     uniforms.charge.value=clamp(u.shield/(u.maxShield||window.supportRules.shieldHP),0,1)
     uniforms.pulse.value=reduced()?0:pulse
    }
    if(u.maxShield){
     for(const port of e.ports){
      const turret=port.parent
      if(clock>turret.userData.beamUntil)turret.rotation.y*=Math.exp(-dt*4)
     }
    }
    if(e.kick){
     const {start,size,duration}=e.kick,t=clamp((clock-start)/duration,0,1)
     const kick=size*(1-Math.exp(-t*35))*cos(t*2.75)*(1-t)**2
     const twist=e.turret?.rotation.y||0,shift=e.turret?kick*.28:kick
     e.body.position.x=e.centerX+shift*cos(twist)
     e.body.position.z=-shift*sin(twist)
     if(e.turret){
      e.turret.position.copy(e.pivot)
      e.turret.position.x+=kick*.72*cos(twist)
      e.turret.position.z-=kick*.72*sin(twist)
     }
     if(t===1)e.kick=null
    }
    if(infantry){
     const amplitude=min(1,Math.sqrt(e.pace))
     e.walk+=(amplitude-e.walk)*(1-Math.exp(-dt*18))
     const speed=sim.defs[u.code].speed
     e.stride+=(reverse?-1:1)*dt*(7+speed*1.27)*min(1.65,e.pace/max(.32,amplitude))
     e.body.position.y=e.rest+e.walk*(.035*cos(e.stride*2)-.039)
     if(e.animateLunara)e.animateLunara(clock,dt,twist,reduced())
     const torso=e.animateLunara?null:(e.torso??=e.body.getObjectByName('Body'))
     if(torso){
      e.twist=(e.twist||0)+(twist-(e.twist||0))*(1-Math.exp(-dt*20))
      torso.rotation.y=e.twist+.091*sin(e.stride)*e.walk
      torso.rotation.z=(u.dash>0?.22:.042)*e.walk+.004*sin(clock*2.8+u.id)
      torso.position.y=.008*sin(clock*3.1+u.id)
     }
    }
    for(const [n,q,muscles] of e.moves){
     if(muscles){
      const side=n.name==='Leg_L'?-1:1
      const phase=e.stride+(side<0?PI:0)
      const flex=e.walk*(.88*max(0,sin(phase+.45))**2-.09)
      const swing=e.walk*(.45*cos(phase)-side*.136)-flex*.46
      n.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(axisZ,swing))
      for(const weights of muscles){weights[0]=sin(flex);weights[1]=cos(flex)-1}
     }
     else if(/^(Front|Rear)_/.test(n.name)){if(e.distance)n.rotateOnAxis(axisZ,(u.reversing?-1:1)*e.distance/(e.root.scale.x*max(.1,n.position.y)))}
     else n.rotateOnAxis(n.name.startsWith('Forward')?axisX:n.name.startsWith('Tail')?axisZ:axisY,dt*(n.name.endsWith('_2')?-23:23))
    }
    if(u.air&&u.moving&&random()<dt*21*e.pace)spawnFx('dust',u,.42,unitColor(u),.29,u.alt)
    if(e.drive&&u.pivoting&&!reduced()&&random()<dt*7){
     const side=e.width*(random()<.5?.39:-.39)
     const end=e.length*(random()<.5?.31:-.31)
     const tread={x:u.x+end*cos(u.angle)-side*sin(u.angle),z:u.z+end*sin(u.angle)+side*cos(u.angle)}
     spawnFx('dust',tread,.46,climate==='snow'?'#e1edf4':climate==='desert'?'#dec29b':'#8e7959',u.r*.29)
    }
    if(u.moving&&!u.air&&u.r>=1&&random()<dt*10*e.pace){
     const offset=u.reversing?-u.r:u.r
     const side=tracked?e.width*(random()<.5?.35:-.35):0
     const trail={x:u.x-offset*cos(u.angle)-side*sin(u.angle),z:u.z-offset*sin(u.angle)+side*cos(u.angle)}
     if(e.wet)spawnFx('dust',trail,.36,'#9ebcbb',u.r*.32)
     else spawnFx('dust',trail,.82,climate==='snow'?'#f3fcff':climate==='desert'?'#eec293':'#998360',u.r*.56)
    }
    if(u.hp<u.maxHp*.34&&u.progress===1&&u.r>.8&&random()<dt*5)spawnFx('smoke',u,1.7,'#34302c',1,u.alt+e.height*.66)
    if(u.progress<1&&random()<dt*7)spawnFx('dust',u,1,'#e2d6bd',u.r*.5)
   }
   if(e.seen&&u.building&&u.progress<1)fell(u,u.r)
  }
 }
 // Online catch-up can advance several times between frames. Follow the
 // authoritative match so foliage does not depend on camera or model loading.
 function followVehicles(match){
  const advance=match.step,starts=new WeakMap()
  const viewer=online?.team??0
  match.step=dt=>{
   for(const unit of match.units){
    if(unit.building||unit.air||unit.code[0]==='I'||unit.hp<=0||unit.warp)continue
    let from=starts.get(unit)
    if(!from){from={};starts.set(unit,from)}
    from.x=unit.x;from.z=unit.z
    from.driving=unit.moving||unit.direct||unit.path.length>0
   }
   advance(dt)
   for(const unit of match.units){
    const from=starts.get(unit)
    if(!from||unit.warp||(!from.driving&&!unit.moving))continue
    const dx=unit.x-from.x,dz=unit.z-from.z
    const distance=hypot(dx,dz),def=match.defs[unit.code]
    if(distance<.00001||distance>dt*def.speed*2.1+.25)continue
    const ux=dx/distance,uz=dz/distance
    const radius=unit.r*.76
    const nose=max(0,def.span*.46-radius),rear=max(0,def.span*.35-radius)
    const x=from.x-ux*rear,z=from.z-uz*rear,length=distance+nose+rear
    map.vegetation?.clearPath?.(x,z,x+ux*length,z+uz*length,radius)
    for(const item of map.nearby(x+ux*length*.5,z+uz*length*.5,radius+length*.5)){
     if(item.age!=null||!item.group.visible)continue
     if(unit.r<1.25&&/Boulder|Rubble/.test(item.group.name))continue
     const px=item.x-x,pz=item.z-z,along=clamp(px*ux+pz*uz,0,length)
     if((px-ux*along)**2+(pz-uz*along)**2>(radius+.34*item.r)**2)continue
     topple(item,ux,uz,unit.team===viewer||match.visible(unit,viewer,false))
    }
   }
  }
 }
 const splinters=new T.InstancedMesh(new T.CylinderGeometry(.48,1,1,5),new T.MeshStandardMaterial({roughness:.92}),192)
 splinters.name='Broken branches';splinters.frustumCulled=false;splinters.visible=false
 splinters.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const chip=new T.Object3D(),chipColor=new T.Color()
 scene.add(splinters)
 function topple(tree,dx,dz,seen=true){
  if(!seen){
   tree.group.visible=false
   map.dirtyProp?.(tree)
   return
  }
  falling.add(tree)
  tree.age=0;tree.axis=vec(dz,0,-dx)
  tree.timber=/Fir|Alder|Pine|[Pp]alm/.test(tree.group.name)
  const dust=climate==='snow'?'#f3fcff':climate==='desert'?'#eec293':'#998360'
  spawnFx('dust',tree,.78,dust,min(.93,tree.r+.15))
  if(tree.timber&&!reduced()){
   const reach=tree.r*3.15
   spawnFx('dust',{x:tree.x+dx*reach,z:tree.z+dz*reach},1.14,dust,min(1.45,tree.r*1.33),.13,null,.5)
  }
 }
 function fell(p,r){
  for(const tree of map.nearby(p.x,p.z,r))if(tree.group.visible&&tree.age==null){
   const angle=Math.atan2(tree.z-p.z,tree.x-p.x)
   topple(tree,cos(angle),sin(angle))
  }
 }
 function log(msg,bad=false,location,cue=bad?'cancel':'confirm'){
  const d=document.createElement('div')
  d.textContent=msg;if(bad)d.style.borderColor='#ff7550'
  if(Number.isFinite(location?.x)&&Number.isFinite(location.z)){
   const point={x:location.x,z:location.z}
   const jump=document.createElement('button')
   jump.textContent='Locate';jump.onclick=()=>ui.jump(point)
   d.append(jump)
  }
  $('log').append(d);trimLog()
  setTimeout(()=>d.remove(),3800)
  if(cue)sound.cue(cue)
  return d
 }
 const producerWarnings={B2:'lab',B9:'barracks',B10:'factory',B11:'advanced',B8:'airstrip'}
 const siteWarnings=new Set(['Invalid site','Outside map','Needs level, buildable terrain','Site occupied','Structures overlap','Choose a layout with 1 to 12 structures and a valid site'])
 function purchaseMessage(issue){
  if(issue.reason==='complete')return 'Already researched'
  if(issue.reason==='queued')return 'Queued · Right-click to cancel'
  return issue.message
 }
 function purchaseHint(code,issue){
  if(!issue)return ''
  return code[0]==='B'&&!sim.canBuy(code,productionSeat(code))?'Queue site · '+issue.message:purchaseMessage(issue)
 }
 function blockedPurchase(error,action,waiting=null){
  const {code,commander,items}=action
  const layout=action.action==='layout'
  if(!layout&&!Object.hasOwn(sim.defs,code))return log(error,true)
  const invalidSite=siteWarnings.has(error)||error==='Build closer to your base'
  const issue=layout?sim.previewLayout(action).issue:invalidSite?null:waiting||sim.purchaseIssue(code,commander??productionSeat(code))
  const reason=issue?.reason||(error==='Build closer to your base'?'closer':siteWarnings.has(error)?'site':'')
  if(!reason||reason==='unavailable')return log(error,true)
  const voice=producerWarnings[reason]||reason
  const name=layout?'Layout':title(code,producerFaction(code))
  const text=waiting?'Queued · '+waiting.message:issue?purchaseMessage(issue):error
  const cues=[voice]
  let hint=''
  if(reason==='credits'&&code!=='B3'&&!items?.some(item=>item.code==='B3')&&
    !sim.units.some(unit=>!unit.team&&unit.code==='B3'&&unit.hp>0)){
   hint='A supply depot adds income.'
   cues.push('depot')
  }else if(reason==='power'&&!items?.some(item=>item.code==='B12')){
   hint='Build a power reactor.'
   cues.push('reactor')
  }
  $('log').querySelector('.purchaseWarning')?.remove()
  const notice=log(name+' · '+text,!waiting,null,null)
  notice.className='purchaseWarning'
  if(hint){
   const help=document.createElement('span')
   help.textContent=hint
   notice.append(help)
  }
  sound.warning(...cues)
 }
 function trimLog(){
  if($('log').children.length>4)$('log').querySelector('div')?.remove()
 }
 const projects=[
  'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7 5l10 6',
  'M2 12h5l2-8 5 16 3-8h5',
  'M12 2 3 6v5q1 7 9 11 8-4 9-11V6zM12 6v12',
  'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  'M1 12q11-15 22 0-11 15-22 0ZM8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0',
  'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  'M2 7h7M2 12h5m-5 5h7M12 5l9 7-9 7 3-7z',
  'M7 6q-6 6 0 12m10 0q6-6 0-12M4 3q-8 9 0 18m16 0q8-9 0-18M9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
  'M3 7h18v13H3zM8 7V4h8v3m-4 4v5m-2.5-2.5h5',
  'M14 2 4 14h7l-1 8 10-13h-7z',
  'M3 10l9-6 9 6m-18 5 9-6 9 6m-18 5 9-6 9 6',
  'M3 6h5v5H3zm13 0h5v5h-5zM3 15h5v5H3zm13 0h5v5h-5zM8 8h8M8 17h8M5 11v4m14-4v4',
  'M2 4l8 8-8 8m8-16 8 8-8 8m8-16q8 8 0 16',
  'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9',
  'M3 6l9-4 9 4v6q0 6-9 10-9-4-9-10zM3 6l9 5 9-5m-9 5v11M4 15l8-4 8 4'
 ]
 function list(ids,group){
  const cat=$('catalog')
  if(group){const h=document.createElement('h4');h.textContent=group;cat.append(h)}
  for(const code of ids){
   if(code==='I7'&&(producerFaction(code)||factionOf())!=='JP')continue
   const b=document.createElement('button'),id=key(code,producerFaction(code)),d=sim.defs[code],r=roster[id]
   b.dataset.code=code
   if(r){
    const img=new Image();img.alt='';img.dataset.model=id;b.append(img);pendingPortraits.observe(img)
   }else{
    b.className='tech'
    const index=sim.research.indexOf(code)
    b.innerHTML='<b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+projects[index]+'"/></svg>'+['I','II','III','IV','V'][Math.floor(index/3)]+'</b>'
   }
   const label=r&&!r.kit&&!code.startsWith('B')&&!code.startsWith('I')?r.role:title(code)
   const name=document.createElement('div')
   name.textContent=label
   b.append(name,document.createElement('span'),document.createElement('em'))
   b.setAttribute('aria-describedby','tip')
   b.onfocus=b.onmouseenter=()=>{hover=code;info()}
   b.onblur=b.onmouseleave=()=>{hover='';info()}
   b.oncontextmenu=event=>{
    event.preventDefault()
    const err=sim.cancel(code,productionSeat(code))
    if(!err){log(title(code,producerFaction(code))+' canceled',false,null,'cancel');hud()}
   }
   b.onclick=()=>{
    const owner=productionSeat(code)
    const error=d.producer?sim.buy(code,owner):sim.canBuy(code,owner)
    if(error)return blockedPurchase(error,{code,commander:owner})
    $('log').querySelector('.purchaseWarning')?.remove()
    if(!d.producer){mode=code;closeCatalog();sound.cue('select')}
    else{mode='';log(title(code,producerFaction(code))+' queued',false,null,'queue')}
    hud()
   }
   cat.append(b)
  }
 }
 const buildingGroups=[
  ['economy','Economy','Power & income',['B12','B3','B15']],
  ['production','Production','Unit production',['B9','B10','B11','B8']],
  ['support','Support','Research & support',['B2','B6','B14','B13','B7']],
  ['defense','Defense','Base defenses',['B4','B5']]
 ]
 const unitGroups=[
  ['B9','Infantry',['I1','I2','I3','I4','I5','I6','I7']],
  ['B10','Vehicles',['02','06','05A','05B','05C','05D','05F']],
  ['B11','Heavy',['01','03','04']],
  ['B8','Air',['07','08','09','10','11']]
 ]
 function setCatalog(next){
  tab=next;hover=''
  cards.hide()
  pendingPortraits.disconnect()
  $('catalogDrawer').hidden=!tab
  $('catalog').replaceChildren()
  $('producers').replaceChildren()
  $('producers').hidden=!tab||tab==='tech'
  for(const button of $('tabs').children){
   const open=tab===button.dataset.id
   button.classList.toggle('active',open)
   button.setAttribute('aria-expanded',String(open))
  }
 }
 function closeCatalog(){
  if(tab)setCatalog('')
 }
 function dismissCatalog(){
  if(!tab)return
  const toggle=$('tabs').querySelector('[aria-expanded=true]')
  closeCatalog()
  toggle?.focus({preventScroll:true})
 }
 $('closeCatalog').onclick=dismissCatalog
 function show(next,building){
  if(ui.open())ui.close()
  mode='';drag=null
  setCatalog(next)
  $('catalogHeading').textContent={build:'Buildings',train:'Unit production',tech:'Research tree'}[tab]
  const catalog=$('catalog'),filters=$('producers')
  catalog.dataset.tab=tab
  if(tab==='tech'){
   for(const lane of ['Engineering','Fire control','Protection']){
    const heading=document.createElement('h4')
    heading.textContent=lane
    catalog.append(heading)
   }
   list(sim.research)
  }else{
   const build=tab==='build',key=build?'category':'producer'
   filters.setAttribute('aria-label',build?'Filter buildings by category':'Filter units by producer')
   const groups=build?buildingGroups:unitGroups.map(([code,label,units])=>[code,label,title(code),units])
   for(const [id,label,heading,codes] of groups){
    const first=catalog.childElementCount
    list(codes,heading)
    for(const item of Array.from(catalog.children).slice(first))item.dataset[key]=id
    const button=document.createElement('button')
    button.dataset[key]=id
    button.textContent=label
    button.title=heading+' · Click again to show all'
    button.onclick=()=>filter(button.classList.contains('active')?null:id)
    filters.append(button)
   }
   function filter(id){
    for(const item of catalog.children)item.hidden=!!id&&item.dataset[key]!==id
    for(const button of filters.children){
     const active=button.dataset[key]===id
     button.classList.toggle('active',active)
     button.setAttribute('aria-pressed',String(active))
    }
    catalog.scrollTop=0
    hover=''
    info()
   }
   filter(building)
  }
  catalog.scrollTop=0
  hud()
 }
 function catalogTip(){
  const issue=hover?sim.purchaseIssue(hover,productionSeat(hover)):null
  const error=purchaseHint(hover,issue)
  if(tab!=='tech'){
   if(tab==='build'&&sim.players[0].buildQueue.some(site=>site.code===hover))return 'Right-click to cancel the latest site'
   if(error)return '<strong>'+error+'</strong>'
   if(tab==='build'&&sim.defs[hover]?.unique)return sim.defs[hover].desc
   if(tab==='train'&&hover)return 'Click to queue · Right-click to cancel'
   return 'Scroll or filter by '+(tab==='build'?'category':'unit type')
  }
  const player=sim.players[0]
  if(hover){
   const done=player.tech[hover]
   const status=done?'Researched':error
   const note=status?'<br><strong class="'+(done?'done':'')+'">'+status+'</strong>':''
   return '<b>'+title(hover)+'</b> · '+sim.defs[hover].seconds+'s<br>'+sim.defs[hover].desc+note
  }
  const lab=sim.units.some(unit=>!unit.team&&unit.code==='B2'&&unit.progress===1)
  const count=sim.research.filter(code=>player.tech[code]).length
  return '<b>Research</b> · '+count+' / '+sim.research.length+' complete<br>'+
   (lab?'Advance down each column. Hover to inspect upgrades.':'<strong>Build a research lab to begin.</strong> Unlock upgrades from top to bottom.')
 }
 function info(){
  if(!tab)return
  const tip=catalogTip()
  if(tip!==lastTip){$('tip').innerHTML=tip;lastTip=tip}
 }
 let lastTip=''
 function time(sec){return Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0')}
 function coverPercent(unit){
  return !unit.team&&unit.hp>0&&!unit.air&&!unit.building?Math.round(sim.cover(unit)*100):0
 }
 function selectionPanel(player){
  const panel=$('selection'),unit=selected[0],one=selected.length===1
  const id=one?key(unit.code,unit):''
  let portrait=$('selectedModel')
  if(id&&portrait.dataset.model!==id){
   const image=new Image()
   image.id='selectedModel';image.alt='';image.dataset.model=id
   portrait.replaceWith(image)
   portrait=image
   thumbnail(id,image)
  }
  portrait.hidden=!id
  let name='Command ready',status='Drag to select · Right-click to order',extra='',hint='',badge='',bonus=''
  const ranks=window.UNIT_RANKS
  if(one){
   name=title(unit.code,unit)
   badge=Math.ceil(unit.hp)+' HP'
   const victim=!unit.team&&unit.hp>0&&unit.lastVictim&&sim.time-unit.lastShot<2.5&&
    sim.units.find(enemy=>enemy.id===unit.lastVictim&&enemy.team&&enemy.hp>0&&sim.visible(enemy))
   const head=unit.queue[0]
   if(unit.progress<1)status='Building '+Math.floor(unit.progress*100)+'%'
   else if(unit.connected===false&&sim.rules?.logistics)status='Supply link lost'
   else if(unit.jammed)status='Jammed'
   else if(unit.building&&(sim.defs[unit.code].damage||sim.defs[unit.code].unique)&&player.power<0)status='Offline · Needs power'
   else if(unit.code==='B14')status=player.sweep?'Sector visible · '+Math.ceil(player.sweep.until-sim.time)+'s':'Next scan · '+Math.ceil(unit.scanIn||0)+'s'
   else if(unit.code==='B15')status='Online · +'+sim.defs.B15.income+' credits/s'
   else if(unit.ensnared>0)status='Ensnared · '+Math.ceil(unit.ensnared)+'s left'
   else if(unit.code==='I7')status=unit.ensnareCooldown>0?'Ensnare in '+Math.ceil(unit.ensnareCooldown)+'s':'Auto-ensnare ready'
   else if(head)status=title(head.code,unit)+' '+Math.floor(head.progress*100)+'%'
   else if(unit.fieldTime>0)status='Field active · '+Math.ceil(unit.fieldTime)+'s'
   else if(unit.code==='I6'&&unit.ability>0)status='Healing infantry'
   else if(unit.code==='05B'||unit.code==='05D'){
    const mode=unit.code==='05D'?'Generator':'Interceptor'
    status=mode+(unit.ability>0?' ready in '+Math.ceil(unit.ability)+'s':' ready')
   }
   else if(unit.response?.label==='Taking cover')status=unit.response.label
   else if(unit.pivoting)status='Turning'
   else if(unit.reversing)status='Reversing'
   else if(unit.response)status=unit.response.label
   else if(unit.code==='I6')status=unit.holdPosition?'Holding · Heal in place':unit.moving?'Moving · Auto-heal':'Ready · Auto-heal'
   else if(unit.code==='I4')status=unit.dash>0?'Dashing':unit.hunt?'Pursuing sniper':unit.ability>0?'Dash ready in '+Math.ceil(unit.ability)+'s':'Dash ready'
   else if(unit.code==='B1')status='Build radius · '+window.buildRadius(unit)
   else status=unit.building?'Online':unit.holdPosition?'Holding':unit.moving?'Moving':victim?'Engaging':unit.air?'Airborne':'Standing by'
   if(online?.coop)status=(partner(unit)?'Ally ':'')+factionOf(unit)+' · '+status
   if(unit.maxShield||unit.shield>0)status+=' · '+Math.ceil(unit.shield)+' shield'
   if(canRally(unit)){
    extra='<div class="experience"><strong>'+(unit.rally?'Rally set':'Default exit')+'</strong></div>'
    hint='Right-click the battlefield or minimap to set the rally point for new units.'
   }
   if(!unit.building){
    const rank=ranks[unit.rank],next=ranks[unit.rank+1],xp=Math.floor(unit.xp)
    const progress=next?(xp-rank.xp)/(next.xp-rank.xp):1
    extra='<div class="experience"><strong>'+rank.abbr+'</strong><div class="xpTrack"><div style="width:'+progress*100+'%"></div></div>'+xp+(next?' / '+next.xp:'')+' XP</div>'
    hint=rank.name+' · '+(next?next.name+' at '+next.xp+' XP':'Maximum rank')+(unit.rank?' · +'+Math.round(rank.bonus*100)+'% damage and support · '+Math.round(rank.reduction*100)+'% less damage taken':'')
    const cover=coverPercent(unit)
    if(cover){
     bonus='<span class="coverBonus">Cover '+cover+'%</span>'
     hint+='\nCover reduces incoming damage by '+cover+'%.'
    }
   }
   if(victim)hint=('Last attack · '+title(victim.code,victim)+'\n'+hint).trim()
  }else if(unit?.building){
   const count=selected.filter(canRally).length
   name=selected.length+' buildings'
   status=count?count+' producers · Set rally':'Structures selected'
   if(count)hint='Right-click the battlefield or minimap to set a shared rally point.'
  }else if(unit){
   const air=selected.filter(member=>member.air).length
   name=selected.length+' units selected'
   status=(selected.length-air)+' ground · '+air+' air'
   if(unit.march&&selected.every(member=>member.march?.id===unit.march.id)){
    const regroup=selected.some(member=>member.march.waiting)
    const label=selected.some(member=>member.engage&&!member.moving)?'Engaging':regroup?'Regrouping':'In formation'
    status+=' · '+label
   }
   const promoted=selected.filter(member=>member.rank>0).length
   const covered=selected.filter(coverPercent).length
   if(covered)badge=covered+' covered'
   const total=selected.reduce((sum,member)=>sum+(member.xp||0),0)
   extra='<div class="experience"><strong>'+promoted+' promoted</strong> '+Math.floor(total)+' XP total</div>'
   const totals=Array(ranks.length).fill(0)
   for(const member of selected)totals[member.rank||0]++
   hint=totals.flatMap((count,index)=>count?[ranks[index].abbr+' '+count]:[]).join(' · ')
  }
  const incoming=selected.filter(u=>u.underAttackUntil>sim.time).length
  const engaged=selected.filter(u=>u.engagedUntil>sim.time).length
  if(incoming||engaged){
   const active=incoming||engaged
   const message=incoming?'Under fire':'Engaged'
   const prefix=one?message:active+' '+message.toLowerCase()
   status=/^(Standing by|Engaging|Online)$/.test(status)?prefix:prefix+' · '+status
  }
  const content='<b>'+name+(badge?'<span>'+badge+'</span>':'')+'</b><div class="unitStatus"><span class="unitState"></span>'+bonus+'</div>'+extra
  if(panel.dataset.content!==content){
   panel.dataset.content=content
   panel.innerHTML=content
  }
  const state=panel.querySelector('.unitState')
  state.style.color=incoming?'#ff967f':engaged?'#ffd38d':''
  if(state.textContent!==status)state.textContent=status
  cards.selection(one?unit:null)
  if(one){
   panel.removeAttribute('title')
   panel.setAttribute('aria-description',hint)
   portrait.alt=name
  }else{
   panel.removeAttribute('aria-description')
   if(panel.title!==hint)panel.title=hint
  }
 }
 const assets={
  orbital:{button:$('strike'),name:'Orbital strike',color:'#ffbf6b',radius:window.orbitalRules.radius,use:point=>sim.strike(point.x,point.z)},
  citadel:{button:$('citadel'),name:'Citadel shield',color:'#6fe4ff',radius:window.citadelRules.radius,use:point=>sim.citadel(point.x,point.z)},
  warp:{button:$('warp'),name:'Warp',color:'#ceb0ff',radius:5,use:point=>sim.warp(selected,point.x,point.z)}
 }
 const mapHint=$('mini').title
 function assetStatus(key,status,reason,help){
  const {button}=assets[key]
  if(mode===key&&reason)mode=''
  const active=mode===key,label=button.querySelector('small'),text=active?'Targeting':status
  const hint=(reason?reason+'. ':'')+help+' Left-click the battlefield or minimap. Right-click or press Esc to cancel.'
  if(button.disabled!==!!reason)button.disabled=!!reason
  if(button.getAttribute('aria-pressed')!==String(active))button.setAttribute('aria-pressed',active)
  if(label.textContent!==text)label.textContent=text
  if(button.title!==hint)button.title=hint
 }
 function updateAssets(p,units){
  const uplink=units.find(u=>u.code==='B7'&&u.progress>=1&&u.hp>0)
  const cooldown=Math.ceil(p.cooldowns.orbital)
  const lock=!uplink?'Build an orbital uplink':uplink.jammed?'Uplink jammed':p.power<0?'Restore grid power':cooldown?'Charging for '+cooldown+'s':''
  assetStatus('orbital',!uplink?'Needs uplink':uplink.jammed?'Jammed':p.power<0?'Low power':cooldown?cooldown+'s':'Ready',lock,
   'After '+window.orbitalRules.warning+'s, the strike bypasses all shields and destroys every mobile unit inside or touching the ring, including allies. Only enemy buildings take damage. Recharges in '+window.orbitalRules.cooldown+' powered seconds.')
  const rules=window.citadelRules,cost=rules.cost.toLocaleString('en-US'),dome=p.citadel
  const charging=Math.ceil(p.cooldowns.citadel),reason=sim.canCitadel(0,0)
  let status=charging?charging+'s':reason?'Need '+cost:'Ready · '+cost
  if(dome)status=dome.arrives>sim.time?'Inbound '+Math.ceil(dome.arrives-sim.time)+'s':'Active '+Math.ceil(dome.expires-sim.time)+'s'
  assetStatus('citadel',status,reason,'Spend '+cost+' credits to protect an area for '+rules.duration+'s after a '+rules.descent+'s descent. Recharges in '+rules.cooldown+'s.')
  const ships=selected.filter(u=>!u.team&&u.code==='11'&&u.hp>0)
  if(assets.warp.button.hidden!==!ships.length)assets.warp.button.hidden=!ships.length
  if(ships.length){
   const onlineShips=ships.filter(u=>!u.jammed)
   const available=onlineShips.filter(u=>!u.warp&&sim.time+1e-8>=(u.warpReadyAt||0))
   const delay=Math.ceil(min(...onlineShips.map(u=>u.warpReadyAt||0))-sim.time)
   const issue=sim.canWarp(selected,0,0)
   const label=!p.tech.warp?'Tier V':available.length?available.length+' ready':!onlineShips.length?'Jammed':ships.some(u=>u.warp)?'In transit':delay+'s'
   assetStatus('warp',label,issue,'Jump ready Sky Dreadnoughts to any map location. Each ship recharges in 60–120s. Longer jumps take longer to recharge.')
  }else if(mode==='warp')mode=''
  const target=assets[mode]
  const hint=target?'Left-click to target '+target.name+'. Right-click to cancel.':mapHint
  if($('mini').title!==hint)$('mini').title=hint
  $('mini').style.cursor=target?'crosshair':''
 }
 let focusedSite=0
 function constructionStatus(sites){
  $('buildQueue').hidden=!sites.length
  if(!sites.length){focusedSite=0;return}
  const index=Math.max(0,sites.findIndex(site=>site.id===focusedSite))
  const site=sites[index],name=title(site.code),def=sim.defs[site.code]
  const wait=sim.buildWait(site.id)||'Ready to start'
  const button=$('showSite')
  button.querySelector('b').textContent='Site '+(index+1)+'/'+sites.length+' · '+(partner(site)?'Ally · ':'')+name
  button.querySelector('small').textContent=wait
  button.title='Locate '+name+' · '+def.cost+' credits'+(def.power>0?' · '+def.power+' power':'')+' · '+wait
  button.onclick=()=>ui.jump(site)
  $('nextSite').hidden=sites.length===1
  $('nextSite').onclick=()=>{
   const next=sites[(index+1)%sites.length]
   focusedSite=next.id
   ui.jump(next)
   constructionStatus(sites)
  }
  const cancel=$('cancelSite')
  cancel.title='Cancel '+name+' · Site '+(index+1)
  cancel.setAttribute('aria-label',cancel.title)
  cancel.onclick=()=>{
   const error=sim.cancelBuild(site.id)
   if(error)return log(error,true)
   log(name+' canceled',false,null,'cancel')
   hud()
  }
 }
 function queueStatus(units,queue){
  const button=$('queueStatus')
  button.hidden=!queue.length
  if(!queue.length)return
  const producer=units.find(unit=>unit.queue.length)
  const head=producer.queue[0],progress=Math.floor(head.progress*100)+'%'
  const name=title(head.code,producer)
  button.querySelector('b').textContent='Queue · '+queue.length
  button.querySelector('span').textContent=(partner(producer)?'Ally · ':'')+name
  button.querySelector('small').textContent=progress
  button.style.setProperty('--progress',progress)
  button.title='Select '+title(producer.code,producer)+' · '+name+' '+progress
  button.onclick=()=>{
   if(!producer.hp)return
   ui.close()
   choose([producer])
  }
 }
 function hud(){
  if(sim.mission)$('progress').textContent=sim.objective
  const p=sim.players[0],units=sim.units.filter(u=>!u.team),queue=units.flatMap(u=>u.queue)
  $('time').textContent=time(sim.time)
  $('money').textContent='◆ '+Math.floor(p.credits).toLocaleString('en-US')+'  +'+p.income+'/s'
  $('energy').textContent=p.power+' free'
  $('energy').style.color=p.power<0?'#ff8468':''
  const mobile=sim.units.filter(u=>!(u.originalTeam??u.team)&&!u.building).length,queued=queue.filter(q=>sim.defs[q.code].r).length
  $('forces').textContent=(mobile+queued)+' / 65'
  $('forces').title=(mobile-p.airUsed)+' ground · '+p.airUsed+' air · '+queued+' queued'
  $('relayCount').textContent=sim.relays.filter(r=>r.owner===0).length+'/'+sim.relays.length+' RELAYS'
  $('intel').textContent=p.sweep?'SPY SCAN · '+Math.ceil(p.sweep.until-sim.time)+'s':p.radar?'RADAR ONLINE':'LOCAL INTEL'
  selectionPanel(p)
  const rally=selected.some(canRally),button=$('attack')
  $('actions').classList.toggle('hasTroops',selected.some(unit=>!unit.building&&unit.hp>0))
  if(rally!==button.classList.contains('rally')){
   button.classList.toggle('rally',rally)
   button.querySelector('svg path').setAttribute('d',rally?'M5 21V3m0 1h15l-4 5 4 5H5':'M4 5l7 7-7 7m8-14 7 7-7 7')
   button.querySelector('svg').nextSibling.textContent=rally?'Rally ':'Attack-move '
   button.title=(rally?'Set rally on the battlefield or minimap':'Click a destination and engage enemies along the way')+' ['+button.getAttribute('aria-keyshortcuts')+']'
  }
  if(mode==='rally'&&!rally)mode=''
  button.classList.toggle('active',mode==='advance'||mode==='rally')
  button.setAttribute('aria-pressed',String(button.classList.contains('active')))
  const holding=selected.length>0&&selected.every(unit=>!unit.building&&unit.stance==='hold')
  $('hold').classList.toggle('active',holding)
  $('hold').setAttribute('aria-pressed',String(holding))
  ui.refresh(units,queue)
  queueStatus(units,queue)
  constructionStatus(p.buildQueue)
  sound.weather(!!sim.weather?.active)
  for(const b of $('catalog').querySelectorAll('button')){
   const k=b.dataset.code,owner=productionSeat(k),err=sim.canBuy(k,owner)
   const train=tab==='train'&&online?.coop
   const orders=tab==='build'?p.buildQueue:train?units.filter(u=>u.commander===owner).flatMap(u=>u.queue):queue
   const q=orders.filter(v=>v.code===k)
   if(train){
    const image=b.querySelector('img'),modelId=key(k,online.sides[owner])
    if(image&&image.dataset.model!==modelId){
     pendingPortraits.unobserve(image)
     const photo=new Image()
     photo.alt='';photo.dataset.model=modelId
     image.replaceWith(photo);pendingPortraits.observe(photo)
     const item=roster[modelId]
     b.querySelector('div').textContent=item&&!item.kit&&!k.startsWith('I')?item.role:title(k,online.sides[owner])
    }
    b.setAttribute('aria-label',b.querySelector('div').textContent+' · '+online.sides[owner]+(owner===online.seat?' · Your production':' · Allied production'))
   }
   b.classList.toggle('lock',!!err&&!p.tech[k]&&!q.length);b.classList.toggle('active',!!p.tech[k]||mode===k)
   b.classList.toggle('queued',!!q.length)
   b.setAttribute('aria-disabled',String(!!err&&(!q.length||k==='I7')))
   const limit=sim.defs[k].limit
   const count=limit?' · '+(sim.units.filter(unit=>unit.code===k&&unit.hp>0&&!(unit.originalTeam??unit.team)).length+queue.filter(v=>v.code===k).length)+'/'+limit:''
   const cost=b.querySelector('span'),value=p.tech[k]?'✓ Done':'◆ '+sim.defs[k].cost+count
   if(cost.textContent!==value)cost.textContent=value
   const badge=b.querySelector('em')
   badge.hidden=!q.length
   if(q.length&&tab==='build'){
    badge.textContent=q.length+' queued'
    b.style.setProperty('--progress','0%')
   }else if(q.length){
    const progress=Math.floor(q[0].progress*100)+'%'
    badge.textContent=(q.length>1?q.length+' × ':'')+progress
    b.style.setProperty('--progress',progress)
   }
  }
  updateAssets(p,units)
  pilot.configure(selected)
  info()
 }
 function spawnFx(kind,p,life,color,r=1,y=0,other=null,delay=0){
  if(fx.length>440)fx.splice(max(0,fx.findIndex(f=>f.kind!=='orbital')),1)
  fx.push({kind,x:p.x,z:p.z,life,t:-delay,color,r,y,other,seed:random()*19})
 }
 const profiles=new Map()
 function effectFor(unit,kind='fire'){
  const id=key(unit.code,unit),cacheKey=id+'-'+kind
  if(!profiles.has(cacheKey))profiles.set(cacheKey,tracers.profile(id,kind))
  return profiles.get(cacheKey)
 }
 const flightTime=unit=>unit.code==='B7'?0:effectFor(unit).life
 function aimAt(entry,unit,target){
  entry.turret.rotation.y=PI-Math.atan2(target.z-unit.z,target.x-unit.x)-entry.root.rotation.y
 }
 function stopTracer(guard,origin,target,dest,life,index){
  const length=max(.01,hypot(origin.x-target.x,origin.z-target.z))
  const reach=min(.48,(target.r+.95)/length)
  dest.x+=(origin.x-dest.x)*reach
  dest.z+=(origin.z-dest.z)*reach
  dest.y=max(.8,groundY(target)+dest.y+(origin.y-groundY(target)-dest.y)*reach+.42-groundY(dest))
  if(index)return
  const delay=life*.6
  const emitter=parts.get(guard)
  if(emitter?.root?.visible){
   const start=emitter.emitter?.getWorldPosition(vec())||guard
   const profile=effectFor(guard,'block')
   const high=emitter.emitter?start.y-groundY(start)+emitter.height*.28:emitter.height*.78
   spawnFx('block',start,clamp(delay*2,.18,.44),profile.tint,profile.size,high,{...dest,profile},max(0,delay-.2))
  }
  if(!target.team||visible(target)||guard&&!guard.team){
   spawnFx('sparks',dest,.34,'#a4eeff',1.12,dest.y,null,delay)
   orbit.flash(dest,groundY(dest)+dest.y,0x87e6ff,25,4,.23,delay)
   sound.event('intercept',dest,{delay})
  }
 }
 function fireFrame({a,b,kind,profile,y,heavy,small,index,bank=0,guardId,citadelHit}){
  const entry=parts.get(a),capital=a.code==='11'
  if(a.team&&!entry?.seen)return
  if((index||bank)&&(!entry?.root||a.hp<=0||(!capital&&!citadelHit&&b.hp<=0)))return
  if(entry?.turret){
   aimAt(entry,a,b)
   entry.aim={target:b,until:clock+1.25}
  }else if(entry?.root&&a.code.startsWith('I')){
   entry.aim={target:b,until:clock+.9}
   const facing=PI-Math.atan2(b.z-a.z,b.x-a.x)
   const offset=facing-entry.root.rotation.y
   entry.twist=clamp(Math.atan2(sin(offset),cos(offset)),-1.12,1.12)
   entry.root.rotation.y=facing-entry.twist
   if(entry.torso)entry.torso.rotation.y=entry.twist
  }
  let port
  if(entry?.ports.length){
   if(capital){
    port=entry.ports[bank*2+index]
    if(port){
     const turret=port.parent,turn=PI-Math.atan2(b.z-a.z,b.x-a.x)-entry.root.rotation.y
     turret.rotation.y=clamp(Math.atan2(sin(turn),cos(turn)),-PI*.5,PI*.5)
     turret.userData.beamUntil=clock+.52
    }
   }else{
    port=entry.ports[entry.nextPort||0]
    entry.nextPort=((entry.nextPort||0)+1)%entry.ports.length
   }
  }
  const origin=port?.getWorldPosition(vec())||vec(a.x,groundY(a)+(a.alt||0)+(entry?.height||1)*.65,a.z)
  const {size,life,tint:color,arc,rise}=profile
  const jitter=index&&!citadelHit?min(.28,b.r*.38):0
  const dest={x:b.x+jitter*sin(index*4.2),z:b.z+jitter*cos(index*4.2),y,heavy,small,profile,alien:profile.faction==='AX',sourceId:a.id}
  if(citadelHit)Object.assign(dest,{x:citadelHit.x,z:citadelHit.z,y:1.42})
  else if(guardId!=null)stopTracer(sim.units.find(unit=>unit.id===guardId),origin,b,dest,life,index)
  dest.lift=min(arc,hypot(dest.x-origin.x,dest.z-origin.z)*rise)*tilt
  spawnFx(kind,origin,life,color,size,origin.y-groundY(origin),dest)
  vapor.emit(kind,origin,{...dest,y:dest.y+groundY(dest)},life,size,climate,effectDetail())
  if(entry&&!a.building&&!capital)entry.kick={start:clock,size:heavy?.32:a.air?.038:small?.046:.083,duration:heavy?.41:small?.105:.25}
  orbit.flash(origin,origin.y,color,heavy?43:small?5:11,heavy?7:small?2.8:4,small?.068:.14)
  if(index&&(index===1||effectDetail()===1)){
   spawnFx('sparks',dest,.21,citadelHit?'#97efff':'#ffe39d',.38,dest.y,null,life*.6)
  }
 }
 function dispatchSound(type,source,target,delay,bank,absorbed){
  if(type==='charge'||type==='orbital'){
   sound.event(type,target)
   return
  }
  const known=unit=>!unit.team||(parts.get(unit)?.seen??visible(unit))
  if(type==='fire'||type==='repair'||type==='heal'){
   if(!known(source))return
   const {count,gap}=effectFor(source,type)
   sound.event(type,source,{alien:factionOf(source)==='AX',bank,count,gap})
  }else if(type==='shield'&&known(source)){
   sound.event(type,source)
  }else if(type==='explode'&&known(target)){
   sound.event(type,target,{alien:factionOf(target)==='AX',delay})
  }else if(type==='hit'&&target.hp>0&&known(target)){
   const identified=known(source)
   sound.event(type,target,{code:identified?source.code:'unknown',alien:identified&&factionOf(source)==='AX',delay:identified?delay:0,absorbed})
  }
 }
 function citadelEffect(type,source,point){
  sound.event(type,point)
  if(reduced()||type==='citadelDrop')return
  const tint=source.team?'#ff8966':'#7deaff'
  if(type==='citadelHit'){
   citadels.hit(source.team,point,sim.time)
   spawnFx('sparks',point,.33,tint,.88,1.42,null,.07)
   orbit.flash(point,groundY(point)+1.42,tint,22,4,.21,.07)
  }else if(type==='citadelReady'){
   orbit.flash(point,groundY(point)+3,tint,238,15,.76)
   spawnFx('field',point,.83,tint,window.citadelRules.radius)
   for(let i=0;i<12;i++){
    const angle=i*tau/12,radius=1.6+random()*1.65
    const edge={x:point.x+radius*cos(angle),z:point.z+radius*sin(angle)}
    spawnFx('dust',edge,.84+random()*.48,climate==='snow'?'#e4f1ff':'#d6bc96',1.15,.12)
   }
  }else if(type==='citadelDown'){
   spawnFx('sparks',point,.56,tint,1.45,2.5)
   orbit.flash(point,groundY(point)+2.5,tint,64,7,.36)
  }
 }
 let denseVolley=false
 function effectDetail(){
  if(pilot.active||!denseVolley)return 1
  return clamp(scale/36,.4,1)
 }
 function processEvents(){
  let incomingStrike=null
  denseVolley=fx.length+volley.length+sim.events.length>=72
  let warnedBase=false,warnedArmy=false
  for(let i=volley.length-1;i>=0;i--)if(volley[i].at<=clock)fireFrame(volley[i])
  let pending=0
  for(const event of volley)if(event.at>clock)volley[pending++]=event
  volley.length=pending
  const events=sim.events.splice(0)
  for(const {type,from:a,to:b,text,bank=0,guardId,absorbed=0,citadelHit} of events){
   pilot.event(type,a,b)
   if(type==='charge'&&a.team)sound.warning('incoming')
   if(type==='warpCharge'&&!a.team)sound.warning('jumping')
   if(type==='citadelReady'&&!a.team)sound.warning('shieldReady')
   if((type==='hit'||type==='shield')&&b.team===0&&a.team===1){
    if(b.building&&!warnedBase){sound.warning('baseAlert');warnedBase=true}
    if(!b.building&&!warnedArmy){sound.warning('engaged');warnedArmy=true}
   }
   if(type==='resist'){
    if(!a.team)log('Ensnare resisted · Retrying in '+window.ensnareRules.retry+'s',false,a,null)
    continue
   }
   if(type==='ensnare'){
    if(a.team&&!visible(a)&&!visible(b)&&b.originalTeam!==0)continue
    const targets=[b],height=(b.alt||0)+(parts.get(b)?.height||1)*.6
    const source=parts.get(a)
    if(source)source.castUntil=clock+1.4
    const point=visible(a)?a:b
    sound.event(type,point,{})
    const lost=events.find(event=>event.type==='ensnared'&&event.from===a&&event.to.originalTeam===0&&
     (!online?.coop||event.to.originalCommander===online.seat))?.to
    if(lost)log('Your units are gooning! · Enemy control for '+window.ensnareRules.duration+'s',true,lost,null)
    else log((a.team?'Enemy Lunara':'Lunara')+' · Ensnare active for '+window.ensnareRules.duration+'s',!!a.team,b,null)
    spawnFx('moon',b,3.8,'#ffaadb',1.4,height,{targets,caster:a,known:b.originalTeam===0})
    if(!reduced())orbit.flash(b,groundY(b)+height+3,0xff83b9,99,9,1.1)
    continue
   }
   if(type==='ensnared'){
    const moon=fx.findLast(item=>item.kind==='moon'&&item.other.caster===a)
    if(moon&&!moon.other.targets.includes(b)){
     const count=moon.other.targets.push(b)
     moon.x+=(b.x-moon.x)/count
     moon.z+=(b.z-moon.z)/count
     moon.y=max(moon.y,(b.alt||0)+(parts.get(b)?.height||1)*.6)
    }
    continue
   }
   if(type==='jam'||type==='dash'){
    if(visible(a))sound.event(type,a)
    continue
   }
   if(type.startsWith('warp')){
    if(visible(a)){
     sound.event(type,b)
     if(!reduced()&&type!=='warpReady')orbit.flash(b,groundY(b)+a.alt,0x7cdcff,type==='warpCharge'?115:248,13,.49)
    }
    continue
   }
   if(type.startsWith('citadel')){citadelEffect(type,a,b);continue}
   if(type==='intercept')continue
   if(type==='notice'){
    const ready=text.startsWith('Ready · '),bad=text.includes('Enemy')
    const cue=a.owner!==undefined?(a.owner<0?'neutral':a.owner?'lost':'capture'):
     ready?'ready':text==='Construction complete'?'built':text.endsWith(' complete')||text.endsWith(' adopted')?'research':bad?'cancel':'confirm'
    if(cue==='built'||ready)sound.event(cue,a)
    if(cue==='capture')sound.warning(text.startsWith('Bunker')?'post':'secured')
    if(cue==='lost'&&!text.includes('bunker'))sound.warning('relayLost')
    if(cue==='research')sound.warning('techReady')
    if(ready)sound.warning('unitReady')
    log(ready?title(text.slice(8),a)+' ready':text,bad,a,cue);continue
   }
   if(type==='promotion'){
    if(!a.team&&a.hp>0){
     const entry=parts.get(a)
     if(entry)entry.promotion={at:clock,name:text}
     if(clock>=(alerts.promotion||0)){
      log(title(a.code,a)+' promoted to '+text,false,a,'promote')
      alerts.promotion=clock+.5
     }
    }
    continue
   }
   const supportAction=type==='repair'||type==='heal'
   const atSource=(type==='fire'||supportAction)&&parts.get(a)?.root?.visible
   if(type==='heal'&&a.team&&!visible(a))continue
   const point=atSource?pos(a,(a.alt||0)+parts.get(a).height*.65):pos(b,b.alt||0)
   const pan=(point.x-cx())/cx(),volume=clamp(1.42-hypot(pan,(point.y-height/2)/height*2),0,1)
   const code=a.code
   const delay=.6*flightTime(a)
   dispatchSound(type,a,b,delay,bank,absorbed)
   if(type==='hit'&&!b.team&&b.building&&(!alerts.base||sim.time>alerts.base)){
    alerts.base=sim.time+11;log(title(b.code)+' under attack!',true,b)
   }
   if(type==='charge'){
    sound.cue(a.team?'cancel':'confirm')
    continue
   }
   if(b.team&&b.building&&!parts.get(b)?.seen)continue
   if(type!=='orbital'&&((!volume&&!atSource&&!(pilot.active&&parts.get(b)?.root?.visible))||b.team===1&&a.team&&!(parts.get(b)?.seen??visible(b)))){
    if(type==='explode')fell(b,b.r+1)
    continue
   }
   const targetEntry=parts.get(b)
   const platform=targetEntry?.platformY
   const y=(platform==null?0:platform-elevation(b.x,b.z))+(b.alt||0)+(targetEntry?.height||1)*.42
   if(type==='orbital'){
    if(a.team&&b.result)incomingStrike=b.result
    if(!a.team&&b.result?.friendlyLost){
     const lost=b.result.friendlyLost
     log('Allied orbital strike · '+lost+' friendly unit'+(lost===1?'':'s')+' lost',true,null,null)
    }
    spawnFx('orbital',b,3.85,'#c6f8ff',window.orbitalRules.radius)
    orbit.mark(b,8.9,102)
    orbit.flash(b,groundY(b)+6,0x72ddff,1380,35,1.18)
    orbit.flash(b,groundY(b)+3,0xff8738,480,27,1.52,.31)
    fell(b,window.orbitalRules.radius)
   }else if(type==='shield'){
    if(!reduced())spawnFx('field',a,.6,'#80dbff',window.supportRules.radius)
   }else if(type==='fire'||supportAction){
    const e=parts.get(a),ports=e?.ports
    const round=['I2','04','03','B4','10','08','09'].includes(code),heavy=['01','02','03'].includes(code)
    const kind=supportAction?type:round?'rocket':code==='B5'||code==='I3'||code==='I7'||code==='11'?'beam':code==='I4'?'slash':'shot'
    const profile=effectFor(a,kind)
    if(supportAction){
     if(type==='heal'&&e)e.aim={target:b,until:clock+.85}
     const tip=ports?.[0]?.getWorldPosition(vec())
     const dest={x:b.x,z:b.z,y,profile,sourceId:a.id}
     if(type==='heal')Object.assign(dest,{medic:a,patient:b,reduced:reduced()})
     spawnFx(kind,tip||a,profile.life,profile.tint,profile.size,tip?tip.y-groundY(tip):((a.alt||0)+(e?.height||1)*.65),dest)
    }else{
     const small=['I1','05A','06','07'].includes(code)
     const event={a,b,kind,profile,y,heavy,small,index:0,bank,guardId,citadelHit}
     if(bank)volley.push({...event,at:clock+bank*.108})
     else fireFrame(event)
     if(volley.length<120){
      for(let index=profile.count-1;index>0;index--)volley.push({...event,index,at:clock+bank*.108+index*profile.gap})
     }
    }
   }else if(type==='hit'){
    if(absorbed&&targetEntry)targetEntry.flashUntil=clock+delay+.31
    if(targetEntry&&effectDetail()<1){
     const impact=clock+delay
     const signature=absorbed?'shield':code
     if(Math.abs(impact-targetEntry.lastImpact)<.045&&targetEntry.lastSignature===signature)continue
     targetEntry.lastImpact=impact
     targetEntry.lastSignature=signature
    }
    spawnFx('sparks',b,.45,absorbed?'#7cfaff':'#ffe39d',.88,y,null,delay)
    if(code==='11')orbit.flash(b,elevation(b.x,b.z)+y+.6,0x79dcff,26,5,.28,delay)
    if(!absorbed&&['01','02','03','04','B4','10','I2'].includes(code)){
     spawnFx('burst',b,.83,'#ff9f40',1.32,y,{},delay)
     orbit.flash(b,elevation(b.x,b.z)+y+1,0xff9632,45,7,.38,delay)
    }
   }else if(type==='explode'){
    spawnFx('burst',b,3,'#ff923c',max(1,b.r*1.45),y,{major:true,building:b.building,air:b.air,size:b.r},delay)
    orbit.flash(b,elevation(b.x,b.z)+y+1.2,0xff9d3b,b.building?345:125,b.building?16:10,.74,delay)
   }
  }
  if(incomingStrike){
   const {lost,buildings,buildingDamage}=incomingStrike
   const report=['Enemy orbital strike']
   if(lost)report.push(lost+' unit'+(lost===1?'':'s')+' lost')
   if(buildings)report.push(buildings+' building'+(buildings===1?'':'s')+' lost '+Math.ceil(buildingDamage)+' HP')
   if(!lost&&!buildings)report.push('No allied targets in the ring')
   log(report.join(' · '),lost>0||buildingDamage>0,null,null)
  }
 }
 function ring(p,r,color,fill=false,amount=1){
  c.beginPath();c.ellipse(p.x,p.y,r,r*shrink,0,-PI/2,tau*amount-PI/2)
  c.strokeStyle=color;c.lineWidth=2;c.stroke()
  if(fill){c.globalAlpha=.14;c.fillStyle=color;c.fill();c.globalAlpha=1}
 }
 function ray(a,b,color,w){
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 function strikeNotice(incoming,site){
  const notice=document.createElement('section')
  notice.className='strikeWarning'
  const timer=document.createElement('strong'),message=document.createElement('span'),jump=document.createElement('button')
  timer.setAttribute('aria-live','off')
  message.textContent=incoming?'Incoming orbital strike':'Allied orbital strike'
  const action=document.createElement('span')
  action.textContent='Move clear! All mobile units inside will be destroyed, even under shields.'
  message.append(action)
  jump.textContent='Locate'
  jump.onclick=()=>{
   ui.jump(site)
   if(zoom<32||zoom>90){zoom=49;center()}
  }
  notice.append(timer,message,jump)
  if(incoming)$('log').prepend(notice)
  else $('log').insertBefore(notice,$('log').querySelector('div'))
  trimLog()
  return {notice,timer,jump}
 }
 function strikeColor(incoming){
  return incoming?($('palette').checked?'#ffbf53':'#ff805d'):'#82f2ff'
 }
 function drawCharge(){
  for(const [team,player] of sim.players.entries()){
   const site=player.descent,key='strike'+team
   if(!site){
    if(alerts[key]){alerts[key].notice.remove();delete alerts[key]}
    continue
   }
   const {notice,timer,jump}=alerts[key]??=strikeNotice(team,site)
   const left=max(0,site.arrives-sim.time),point=pos(site),color=strikeColor(team)
   const value=(Math.ceil(left*10)/10).toFixed(1)+'s'
   if(timer.textContent!==value){
    timer.textContent=value
    notice.style.setProperty('--remaining',clamp(left/window.orbitalRules.warning,0,1))
   }
   notice.style.setProperty('--strike-color',color)
   const outside=point.x<0||point.x>width-rail||point.y<0||point.y>height
   jump.classList.toggle('offscreen',outside)
   if(outside)jump.style.setProperty('--bearing',Math.atan2(point.y-height/2,point.x-cx())+'rad')
   if(!pilot.active)orbit.warning(site,pos,scale,shrink,left,color,team,reduced())
  }
 }
 function particles(dt){
  let count=0
  for(const tree of falling){
   tree.age+=dt
   const t=min(1,tree.age/.54),impact=max(0,tree.age-.54)
   const bend=1.52*t*(.3+.7*t)-.13*sin(min(PI,impact*15))
   tree.group.quaternion.setFromAxisAngle(tree.axis,bend)
   const remaining=clamp(1-(impact-.43)*.83,0,1)
   if(remaining<1)tree.group.scale.setScalar(remaining)
   if(remaining>0&&tree.timber&&!reduced()){
    for(let i=0;i<7&&count<splinters.instanceMatrix.count;i++){
     const phase=tree.x+tree.z*.76+i*2.4
     const flight=min(1,tree.age/(.46+.035*i)),travel=flight*tree.r
     const x=tree.x+(cos(phase)*1.58-tree.axis.z*.72)*travel
     const z=tree.z+(sin(phase)*1.58+tree.axis.x*.72)*travel
     const lift=(.42+flight*(1.9+.37*i))*(1-flight)
     chip.position.set(x,elevation(x,z)+.027+lift,z)
     chip.rotation.set(0,phase,PI*(1.5+2*flight))
     const size=(.7+.35*tree.r)*remaining
     chip.scale.set(.044*size,(.15+.044*i)*size,.025*size)
     chip.updateMatrix()
     splinters.setMatrixAt(count,chip.matrix)
     splinters.setColorAt(count++,chipColor.setHex(i%3===0?0xb18353:i%3===1?0x523c28:0x686239))
    }
   }
   if(!remaining){tree.group.visible=false;falling.delete(tree)}
   map.dirtyProp?.(tree)
  }
  splinters.visible=count>0
  splinters.count=count
  if(count)splinters.instanceMatrix.needsUpdate=splinters.instanceColor.needsUpdate=true
  c.save()
  const detail=effectDetail()
  for(const f of fx){
   if(f.t<0){
    f.t+=dt
    if(f.t<0)continue
    f.t=0
   }
   if(f.kind==='heal'){
    const {medic,patient}=f.other
    if(medic.hp<=0||patient.hp<=0||medic.team&&(!visible(medic)||!visible(patient))){f.t=f.life;continue}
    const tip=parts.get(medic)?.ports?.[0]?.getWorldPosition(vec())
    f.x=tip?.x??medic.x;f.z=tip?.z??medic.z
    if(tip)f.y=tip.y-groundY(tip)
    f.other.x=patient.x;f.other.z=patient.z
   }
   const t=min(1,f.t/f.life),p=pos(f,f.y),r=f.r*scale,k=f.kind
   if(k==='moon'){
    lunara.moon(c,f,t,pilot.active?pilot.project:pos,scale,reduced(),visible)
    f.t+=dt;continue
   }
   if(pilot.active&&k!=='burst'){
    pilot.effect(f,t);f.t+=dt;continue
   }
   if(k==='order'){
    c.globalAlpha=1-t;ring(p,r*(2-t),f.color);c.globalAlpha=1
   }else if(k==='field'){
    c.globalAlpha=(1-t)*.82;ring(p,r*(1-(1-t)**2),f.color);c.globalAlpha=1
   }else if(k==='burst'||k==='orbital'||k==='sparks'||k==='dust'||k==='smoke'){
    if(k==='burst'&&!f.began){
     f.began=true
     const {major,air,size}=f.other
     if(major){
      if(!air&&size>.8)orbit.mark(f,size*1.32,44)
      fell(f,size+1)
     }
    }
    if(pilot.active)pilot.effect(f,t)
    else if(k!=='orbital')plumes.draw(f,p,r,t,detail)
   }else if(f.other){
    tracers.draw(f,p,r,t,pos(f.other,f.other.y),scale,detail)
   }
   f.t+=dt
  }
  for(const f of fx)if(!pilot.active&&f.kind==='orbital'){
   const age=max(0,f.t-dt)
   plumes.draw(f,pos(f),f.r*scale*.63,age/f.life)
   orbit.draw(pos(f),f.r*scale,age,shrink)
  }
  c.restore()
  let live=0
  for(const f of fx)if(f.t<f.life)fx[live++]=f
  fx.length=live
 }
 function weather(){
  const storm=playing&&sim.weather?.active
  if(storm){
   c.fillStyle=climate==='snow'?'#d0e6f435':climate==='desert'?'#ce894c30':'#14213435'
   c.fillRect(0,0,width-rail,height)
  }
  if(reduced()||climate==='grass'&&!storm)return
  c.save()
  const snow=climate==='snow',rain=climate==='grass'
  c.fillStyle=snow?'#f2f9ff':'#ffe1aa'
  const count=(storm?410*(bounds.atlas?.spec.intensity||1):160)*(quality()==='fast'?.38:1)
  const gust=sin(clock*.71)+.36*sin(clock*1.8)
  for(let i=0;i<count;i++){
   const layer=.32+.68*((i*37)%101)/101
   const down=snow?86:rain?639:7
   const speed=layer*(storm?2.45:1)
   const x=(i*113.4+clock*speed*(snow?46:rain?94:127)+width+gust*layer*19+sin(i+clock)*6)%width
   const y=(i*421.61+height+clock*down*layer+cos(i+clock*1.32)*(rain?0:9))%height
   c.globalAlpha=(snow?.59:rain?.34:storm?.42:.25)*layer
   if(rain)ray({x,y},{x:x+layer*(3.4+gust),y:y+layer*11},'#badbf2',1)
   else{
    c.beginPath()
    c.ellipse(x,y,layer*(snow?1.6:storm?4.2:1.7),layer*(snow?1.18:.61),snow?1.14:-.12,0,tau)
    c.fill()
   }
  }
  c.restore()
 }
 function label(p,str,col){
  c.font='600 12px Consolas';c.textAlign='center'
  const w=c.measureText(str).width+12
  c.fillStyle='#07141ce6';c.fillRect(p.x-w/2,p.y-14,w,20)
  c.fillStyle=col;c.fillText(str,p.x,p.y)
 }
 const chart=document.createElement('canvas')
 chart.width=m.canvas.width;chart.height=m.canvas.height
 const memoryColor='#ffcf87'
 function intelSquare(ctx,x,y,radius,objective=false){
  const size=2*radius
  ctx.save()
  ctx.setLineDash([])
  ctx.strokeStyle='#06151bcc';ctx.lineWidth=radius<4?3:4
  ctx.strokeRect(x-radius,y-radius,size,size)
  ctx.strokeStyle=objective?clr(1):memoryColor;ctx.lineWidth=2
  ctx.strokeRect(x-radius,y-radius,size,size)
  if(objective){
   const center=min(3,radius*.32)
   ctx.fillStyle=clr(1)
   ctx.fillRect(x-center,y-center,center*2,center*2)
  }
  ctx.restore()
 }
 function aimCircle(ctx,x,y,radius,aspect,color,aim){
  ctx.save()
  ctx.beginPath();ctx.ellipse(x,y,radius,radius*aspect,0,0,tau)
  ctx.fillStyle=color+'24';ctx.fill()
  ctx.lineWidth=4;ctx.strokeStyle='#04131abf';ctx.stroke()
  ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke()
  if(aim){
   ctx.translate(x,y)
   ctx.beginPath()
   for(let i=0;i<4;i++){ctx.moveTo(0,4);ctx.lineTo(0,13);ctx.rotate(PI/2)}
   ctx.lineWidth=5;ctx.strokeStyle='#06131bc9';ctx.stroke()
   ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke()
  }
  ctx.restore()
 }
 function combatMark(ctx,u,x,y,radius,flat=1){
  const hit=u.underAttackUntil>sim.time
  if(!hit&&!(u.engagedUntil>sim.time))return
  const mini=ctx===m
  const color=hit?($('palette').checked?'#ff80bc':'#ff6642'):'#ffca52'
  const phase=reduced()?.5:(sim.time*1.35)%1
  const size=radius+(mini?7:5)*phase
  ctx.save()
  ctx.beginPath()
  for(let i=0;i<4;i++){
   const middle=(i+.5)*PI/2
   ctx.moveTo(x+size*cos(middle-.47),y+size*flat*sin(middle-.47))
   ctx.ellipse(x,y,size,size*flat,0,middle-.47,middle+.47)
  }
  ctx.lineWidth=mini?6:4;ctx.strokeStyle='#140c09ba';ctx.stroke()
  ctx.lineWidth=mini?3.6:2.4;ctx.strokeStyle=color;ctx.stroke()
  ctx.restore()
 }
 function minimap(rallies,contacts,objective,targets){
  const midX=mini.width/2,midZ=mini.height/2,ratio=midX/bounds.halfX
  m.drawImage(chart,0,0)
  atlasUI.minimap(m)
  const sweep=sim.players[0].sweep
  if(sweep)aimCircle(m,midX+ratio*sweep.x,midZ+ratio*sweep.z,ratio*sim.defs.B14.scanRadius,1,'#8cf5ff',false)
  if(sim.players[0].radar){
   for(const station of sim.units)if(!station.team&&station.code==='B6'&&station.progress>=1&&station.hp>0&&!station.jammed){
    const heading=PI-scanAngle(station)
    m.save()
    m.translate(midX+ratio*station.x,midZ+ratio*station.z)
    const radius=ratio*sight(station)
    m.beginPath();m.arc(0,0,radius,0,tau)
    m.strokeStyle='#8defdc77';m.lineWidth=1.5;m.stroke();m.clip()
    m.rotate(heading)
    const sweep=m.createConicGradient(0,0,0)
    sweep.addColorStop(0,'#73eddb35');sweep.addColorStop(.075,'#73eddb00')
    sweep.addColorStop(1,'#73eddb00')
    m.fillStyle=sweep;m.fillRect(-mini.width*2,-mini.width*2,4*mini.width,4*mini.width)
    m.fillStyle='#91ffe475';m.fillRect(0,-.9,mini.width*2,1.8)
    m.restore()
   }
  }
  m.save();m.strokeStyle='#ffc97c';m.lineWidth=2;m.setLineDash([3,3])
  for(const u of contacts){
   const x=midX+ratio*u.x,y=midZ+ratio*u.z
   if(u.building)intelSquare(m,Math.round(x),Math.round(y),Math.round(clamp(ratio*4,3,6)))
   else m.strokeRect(x-5,y-5,10,10)
  }
  m.restore()
  if(objective)intelSquare(m,Math.round(midX+ratio*objective.x),Math.round(midZ+ratio*objective.z),Math.round(clamp(ratio*6,3,10)),true)
  for(const site of sim.relays){
   const {color,progress,active}=relayStatus(site)
   m.save();m.translate(midX+site.x*ratio,midZ+site.z*ratio)
   m.rotate(PI/4);m.lineWidth=4;m.strokeStyle=clr(site.owner)
   m.fillStyle='#071821b3';m.fillRect(-9,-9,18,18);m.strokeRect(-9,-9,18,18)
   m.rotate(-PI/4)
   if(active||site.contested||progress>0&&progress<1){
    m.beginPath();m.arc(0,0,17,0,tau);m.strokeStyle='#071821c9';m.lineWidth=5;m.stroke()
    if(site.contested)m.setLineDash([7,4])
    m.beginPath();m.arc(0,0,17,-PI/2,tau*(site.contested?1:progress)-PI/2);m.strokeStyle=color;m.lineWidth=3.5;m.stroke()
   }
   m.restore()
   if(site.bunker){
    const {x,z}=site.bunker
    bunkerMark(m,site,midX+x*ratio,midZ+z*ratio,(x-site.x)*ratio,(z-site.z)*ratio)
   }
  }
  for(const u of sim.units)if(parts.get(u)?.seen){
   const r=u.code==='B1'?10:u.building?6:3.8
   m.fillStyle=selected.includes(u)?'#fff':unitColor(u)
   m.fillRect(midX+ratio*u.x-r,midZ+ratio*u.z-r,2*r,2*r)
  }
  m.strokeStyle='#ffffffbf';m.lineWidth=2
  const left=max(1,midX+(focusX-cx()/scale)*ratio),top=max(1,midZ+(focusZ-zoom/2/shrink)*ratio)
  const right=min(mini.width-1,midX+(focusX+(width-rail-cx())/scale)*ratio),bottom=min(mini.height-1,midZ+(focusZ+zoom/2/shrink)*ratio)
  m.strokeRect(left,top,right-left,bottom-top)
  for(const unit of sim.units)if(parts.get(unit)?.seen&&(unit.underAttackUntil>sim.time||unit.engagedUntil>sim.time)){
   combatMark(m,unit,midX+ratio*unit.x,midZ+ratio*unit.z,unit.building?16:10)
  }
  drawRallies(m,rallies,p=>({x:midX+p.x*ratio,y:midZ+p.z*ratio}),true)
  for(const [team,player] of sim.players.entries())if(player.citadel){
   const {x,z}=player.citadel
   aimCircle(m,midX+x*ratio,midZ+z*ratio,assets.citadel.radius*ratio,1,team?'#ff826d':assets.citadel.color,false)
  }
  for(const {x,z} of targets)aimCircle(m,midX+x*ratio,midZ+z*ratio,assets[mode].radius*ratio,1,assets[mode].color,true)
  for(const [team,player] of sim.players.entries())if(player.descent){
   const {x,z,arrives}=player.descent
   orbit.marker(m,midX+x*ratio,midZ+z*ratio,window.orbitalRules.radius*ratio,arrives-sim.time,strikeColor(team))
  }
 }
 const exits=new WeakMap()
 function rallyPoints(){
  const routes=[]
  for(const source of selected){
   if(!canRally(source))continue
   const queued=source.queue[0]?.code
   let target=source.rally
   if(!target){
    let exit=exits.get(source)
    if(!exit||exit.refresh<=clock||exit.queued!==queued){
     exit={refresh:clock+.23,queued,point:sim.exitPoint(source)}
     exits.set(source,exit)
    }
    target=exit.point
   }
   routes.push({source,target:target||source,blocked:!target,custom:!!source.rally})
  }
  return routes
 }
 function drawRallies(ctx,routes,project,small=false){
  if(!routes.length)return
  const w=small?mini.width:width-rail,h=small?mini.height:height
  const base='#071921',labels=[],flags=[]
  ctx.save()
  ctx.lineJoin=ctx.lineCap='round'
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
  function stroke(color,size){
   ctx.lineWidth=size+3;ctx.strokeStyle=base;ctx.stroke()
   ctx.lineWidth=size;ctx.strokeStyle=color;ctx.stroke()
  }
  for(const {source,target,custom,blocked} of routes){
   const from=project(source),to=project(target)
   const tint=blocked?'#ffbe73':custom?'#d3ff70':'#83eeff'
   const inView=from.x>40&&from.x<w-40&&from.y>100&&from.y<h-136
   const center=inView?from:{x:w/2,y:h/2}
   const x=to.x-center.x,y=to.y-center.y
   const clip=small?1:min(1,max(1,(x<0?center.x:w-center.x)-38)/max(.001,Math.abs(x)),
    max(1,y<0?center.y-99:h-center.y-135)/max(.001,Math.abs(y)))
   const flag={x:center.x+x*clip,y:center.y+y*clip,tint,off:clip<1,
    angle:Math.atan2(y,x),text:blocked?'EXIT BLOCKED':custom||small?'RALLY':'RALLY · EXIT'}
   const end=inView?flag:to
   const dx=end.x-from.x,dy=end.y-from.y,length=hypot(dx,dy)
   const start=small?5:min(length*.42,max(5,source.r*scale*.76))
   if(length>start+10){
    ctx.save();ctx.translate(from.x,from.y);ctx.rotate(Math.atan2(dy,dx))
    ctx.setLineDash(small?[7,5]:[9,7])
    ctx.beginPath();ctx.moveTo(start,0);ctx.lineTo(length-7,0);stroke(tint,small?2.6:1.6)
    ctx.setLineDash([])
    const spacing=small?61:67,size=small?7:5
    const arrows=clamp(Math.floor((length-start)/spacing),1,40)
    ctx.beginPath()
    for(let i=1;i<=arrows;i++){
     const x=start+(length-start)*i/(arrows+1)
     if(length-start<22)break
     ctx.moveTo(x-size,-size);ctx.lineTo(x+1,0);ctx.lineTo(x-size,size)
    }
    stroke(tint,small?3:2.3)
    ctx.restore()
   }
   if(!flags.some(p=>hypot(p.x-flag.x,p.y-flag.y)<10))flags.push(flag)
  }
  ctx.font=small?'bold 21px Consolas':'bold 12px Consolas'
  ctx.textAlign='center';ctx.textBaseline='middle'
  for(const flag of flags){
   const {x,y,tint,text,off,angle}=flag
   ctx.save();ctx.translate(x,y)
   if(off){
    ctx.rotate(angle)
    ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-6,9);ctx.lineTo(-2,0);ctx.lineTo(-6,-9);ctx.closePath()
    ctx.lineWidth=4;ctx.strokeStyle=base;ctx.stroke();ctx.fillStyle=tint;ctx.fill()
   }else{
    ctx.beginPath();ctx.ellipse(0,0,small?6:12,small?6:8,0,0,tau)
    ctx.fillStyle='#081920aa';ctx.fill();stroke(tint,small?3:2)
    if(small)ctx.scale(x>w-30?-1.24:1.24,y<44?-1.24:1.24)
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-29);stroke('#ffffff',small?3:2)
    ctx.beginPath();ctx.moveTo(0,-29);ctx.lineTo(20,-29);ctx.lineTo(15,-22);ctx.lineTo(20,-15);ctx.lineTo(0,-15);ctx.closePath()
    ctx.lineWidth=small?3:2;ctx.strokeStyle=base;ctx.stroke();ctx.fillStyle=tint;ctx.fill()
   }
   ctx.restore()
   const span=ctx.measureText(text).width+14,size=small?26:20
   const side=x+span+33<w?1:-1
   const tx=clamp(x+(small?side*(span*.5+(side>0||x>w-30?30:8)):0),span/2+4,w-span/2-4)
   const ty=clamp(y+(small?y<44?26:-27:off&&y<h*.5?25:off?-25:-45),size/2+4,h-size/2-4)
   if(labels.some(p=>Math.abs(p.x-tx)<span&&Math.abs(p.y-ty)<size+2))continue
   labels.push({x:tx,y:ty})
   ctx.beginPath();ctx.roundRect(tx-span/2,ty-size/2,span,size,3)
   ctx.fillStyle=base;ctx.fill();ctx.strokeStyle=tint;ctx.lineWidth=small?2:1;ctx.stroke()
   ctx.fillStyle=tint;ctx.fillText(text,tx,ty+1)
  }
  ctx.restore()
 }
 const shade=document.createElement('canvas'),mask=shade.getContext('2d')
 function fog(){
  mask.globalCompositeOperation='source-over'
  mask.clearRect(0,0,shade.width,shade.height)
  mask.fillStyle='#091b30a6';mask.fillRect(0,0,shade.width,shade.height)
  mask.globalCompositeOperation='destination-out'
  function reveal(u,r){
   const x=shade.width/2+u.x,y=shade.height/2+u.z,g=mask.createRadialGradient(x,y,.77*r,x,y,r)
   g.addColorStop(0,'#000');g.addColorStop(1,'#0000')
   mask.fillStyle=g;mask.fillRect(x-r,y-r,2*r,2*r)
  }
  for(const u of sim.units)if(!u.team)reveal(u,sight(u)+3)
  if(sim.players[0].sweep)reveal(sim.players[0].sweep,sim.defs.B14.scanRadius+3)
  const p=pos({x:-shade.width/2,z:-shade.height/2})
  c.fillStyle='#07151cbb'
  const w=shade.width*scale,h=shade.height*shrink*scale
  c.drawImage(shade,p.x,p.y,w,h)
  c.beginPath();c.rect(0,0,width,height);c.rect(p.x,p.y,w,h);c.fill('evenodd')
 }
 let buildBoundary={key:''}
 function showBuildBoundary(){
  const placing=mode==='layout'||mode.startsWith('B')
  if(!placing&&!selected.some(u=>u.code==='B1'))return
  const anchors=(placing?sim.units:selected).filter(u=>!u.team&&u.building&&u.hp>0&&u.progress>=1&&(placing||u.code==='B1'))
  if(!anchors.length)return
  const key=epoch+'|'+anchors.map(u=>u.id).join(',')
  if(buildBoundary.key!==key){
   const rings=anchors.map(anchor=>{
    const radius=window.buildRadius(anchor),points=[]
    const neighbors=anchors.filter(u=>u!==anchor&&hypot(anchor.x-u.x,anchor.z-u.z)<radius+window.buildRadius(u))
    const sample=angle=>{
     const x=anchor.x+radius*cos(angle),z=anchor.z+radius*sin(angle)
     const exposed=!neighbors.some(u=>(u.x-x)**2+(u.z-z)**2<window.buildRadius(u)**2)
     return {x,z,y:elevation(x,z),exposed}
    }
    let previous=sample(0)
    for(let i=1;i<=128;i++){
     const point=sample(tau*i/128)
     if(point.exposed!==previous.exposed){
      let low=tau*(i-1)/128,high=tau*i/128
      for(let pass=0;pass<6;pass++){
       const halfway=(low+high)/2
       if(sample(halfway).exposed===previous.exposed)low=halfway
       else high=halfway
      }
      points.push(sample(low),sample(high))
     }
     points.push(point)
     previous=point
    }
    return points
   })
   buildBoundary={key,rings}
  }
  c.save()
  c.translate(cx()-focusX*scale,height/2-focusZ*scale*shrink)
  const outline=new Path2D(),area=new Path2D()
  for(const points of buildBoundary.rings){
   const last=points.at(-1)
   const startX=last.x*scale,startY=(last.z*shrink-last.y*tilt)*scale
   outline.moveTo(startX,startY);area.moveTo(startX,startY)
   let visible=last.exposed
   for(const point of points){
    const x=point.x*scale,y=(point.z*shrink-point.y*tilt)*scale
    area.lineTo(x,y)
    if(visible&&point.exposed)outline.lineTo(x,y)
    else outline.moveTo(x,y)
    visible=point.exposed
   }
  }
  c.fillStyle='#b9ff740e';c.fill(area)
  c.lineWidth=4;c.strokeStyle='#08190880';c.stroke(outline)
  c.setLineDash([11,5]);c.lineWidth=2;c.strokeStyle='#c7ff82';c.stroke(outline)
  c.restore()
 }
 function showReach(site,code,active){
  const support=code==='05B'||code==='05D'
  const radius=support?window.supportRules.radius:window.unitReach(sim.defs[code],sim.players[0])
  c.save()
  c.beginPath()
  for(let i=0;i<=128;i++){
   const angle=i*tau/128
   const p=pos({x:site.x+radius*cos(angle),z:site.z+radius*sin(angle)})
   c.lineTo(p.x,p.y)
  }
  c.setLineDash(site.fieldTime>0?[]:[7,5])
  c.strokeStyle=active?(support?'#7cdeffd9':'#bffe93ce'):'#ffc994a6'
  c.fillStyle=active?(support?'#62d5ff0d':'#bcff900a'):'#ffc29008'
  c.lineWidth=1.5;c.fill();c.stroke()
  c.restore()
 }
 function overviewMark(u,point,selected,color){
  const hq=u.code==='B1',size=hq?6:u.code==='11'?5:u.building?3:u.code[0]==='I'?1.7:2.8
  const x=Math.round(point.x),y=Math.round(point.y)
  c.beginPath()
  if(u.building)c.rect(x-size,y-size,2*size,2*size)
  else if(u.air){
   c.moveTo(x,y-size*1.6);c.lineTo(x-size*1.25,y+size)
   c.lineTo(x,y+size*.55);c.lineTo(x+size*1.25,y+size);c.closePath()
  }else c.arc(x,y,size,0,tau)
  c.fillStyle=selected?'#d4ff7b':color;c.fill()
  c.strokeStyle=u.hp<u.maxHp*.26?'#ffad51':'#07151c';c.lineWidth=hq?2:1;c.stroke()
  if(hq){
   c.fillStyle='#07151c';c.fillRect(x-2,y-2,4,4)
   label({x,y:y-22},u.team?'ENEMY HQ':'YOUR HQ',color)
  }
 }
 function routeOverlay(overview){
  const orders=new Map()
  for(const unit of selected){
   if(!unit.goal||!unit.path?.length||!(unit.moving||unit.march))continue
   const id=unit.march?.id??unit
   if(!orders.has(id))orders.set(id,[])
   orders.get(id).push(unit)
  }
  if(!orders.size)return
  c.save()
  c.lineJoin='round'
  c.lineCap='round'
  c.lineWidth=overview?1:1.45
  c.strokeStyle=overview?'#dcfb977d':'#dcfb97b3'
  c.fillStyle='#dcfb97ad'
  for(const members of orders.values()){
   const group=members.length>1
   const start={x:0,z:0},end={x:0,z:0}
   let guide,score=Infinity
   for(const unit of members){
    const slot=unit.march
    start.x+=unit.x;start.z+=unit.z
    end.x+=unit.goal.x;end.z+=unit.goal.z
    const weight=(unit.air?10000:0)+(slot?hypot(slot.x,slot.z):0)
    if(weight<score){guide=unit;score=weight}
    if(group&&!overview&&!slot.focus){
     const point=pos(unit.goal)
     c.beginPath();c.arc(point.x,point.y,clamp(scale*.14,1.65,3.4),0,tau);c.fill()
    }
   }
   for(const point of [start,end]){point.x/=members.length;point.z/=members.length}
   const first=pos(start),finish=pos(end)
   const shiftX=end.x-guide.goal.x,shiftZ=end.z-guide.goal.z
   c.setLineDash(overview?[3,6]:[6,8])
   c.beginPath();c.moveTo(first.x,first.y)
   let previous=first
   for(let index=0;index<guide.path.length-1;index++){
    const waypoint=guide.path[index]
    const point=pos({x:waypoint.x+shiftX,z:waypoint.z+shiftZ})
    if(hypot(point.x-previous.x,point.y-previous.y)<4)continue
    c.lineTo(point.x,point.y);previous=point
   }
   c.lineTo(finish.x,finish.y);c.stroke()
   c.setLineDash([])
   if(!overview&&!guide.target){
    const yaw=Math.atan2(finish.y-previous.y,finish.x-previous.x)
    c.save();c.translate(finish.x,finish.y);c.rotate(yaw)
    c.beginPath();c.moveTo(-6,-5);c.lineTo(1,0);c.lineTo(-6,5);c.stroke();c.restore()
   }
  }
  c.restore()
 }
 function overlay(dt){
  if(pilot.active){
   pilot.draw(dt)
   if(pilot.active){particles(dt);drawCharge();return}
  }
  const contacts=sim.contacts()
  const objective=sim.units.find(unit=>unit.team&&unit.code==='B1'&&!parts.get(unit)?.seen)
  updateRemembered(contacts)
  fog()
  if(bounds.atlas)atlasUI.overlay(c,sim,{width:width-rail,height,scale,shrink,mouse,inspect:!mode&&!drag})
  c.save();c.strokeStyle='#ffd08a';c.setLineDash([4,4]);c.lineWidth=2
  let hovered=null
  for(const contact of contacts){
   const p=pos(contact)
   if(contact.building){
    const overview=scale<5
    const radius=overview?clamp(scale*3,2.5,4):max(10,sim.defs[contact.code].r*scale)
    if(p.x<-radius||p.x>width-rail+radius||p.y<-radius||p.y>height+radius)continue
    if(overview)intelSquare(c,p.x,p.y,radius)
    else{
     c.save();c.translate(p.x,p.y);c.scale(1,shrink)
     c.strokeStyle=memoryColor;c.lineWidth=2
     c.setLineDash([radius*.32,radius*1.36,radius*.32,0])
     c.strokeRect(-radius,-radius,radius*2,radius*2)
     c.restore()
     if(contact.progress<1)label(p,'SITE  '+Math.floor(contact.progress*100)+'%',memoryColor)
    }
    if(hypot(mouse.x-p.x,(mouse.y-p.y)/shrink)<max(8,radius))hovered=contact
    continue
   }
   if(p.x<0||p.x>width-rail||p.y<0||p.y>height)continue
   c.strokeRect(p.x-8,p.y-8,16,16)
   if(scale>5)label({x:p.x,y:p.y-15},'Last seen '+Math.floor(sim.time-contact.time)+'s','#ffd08a')
  }
  if(objective){
   const p=pos(objective)
   intelSquare(c,p.x,p.y,clamp(scale*5,5,9),true)
   label({x:p.x,y:p.y-20},'ENEMY HQ',clr(1))
  }
  c.restore()
  showBuildBoundary()
  sim.players[0].buildQueue.forEach((site,index)=>{
   const point=pos(site),radius=max(9,sim.defs[site.code].r*scale)
   if(point.x<-radius||point.y<-radius||point.x>width-rail+radius||point.y>height+radius)return
   const color=partner(site)?'#d7bfff':'#ffcc79'
   c.save()
   c.setLineDash([5,4])
   ring(point,radius,color,true)
   c.setLineDash([])
   label(point,String(index+1),color)
   c.restore()
  })
  if((mode==='B4'||mode==='B5')&&mouse.x<width-rail)showReach(ground(mouse.x,mouse.y),mode,true)
  else if(selected.length===1){
   const tower=selected[0]
   if(tower.code==='B4'||tower.code==='B5')showReach(tower,tower.code,tower.progress>=1&&!tower.jammed&&sim.players[0].power>=0)
   if(tower.code==='05B'||tower.code==='05D')showReach(tower,tower.code,!tower.jammed&&(!tower.ability||tower.fieldTime>0))
   if(tower.code==='I6'||tower.code==='I7')showReach(tower,tower.code,!tower.jammed&&!tower.ensnareCooldown)
  }
  const edge=pos({x:-bounds.halfX,z:-bounds.halfZ})
  c.strokeStyle='#ffe8a791';c.lineWidth=2;c.setLineDash([12,7])
  c.strokeRect(edge.x,edge.y,2*bounds.halfX*scale,2*bounds.halfZ*scale*shrink);c.setLineDash([])
  const overview=scale<5
  routeOverlay(overview)
  sim.relays.forEach(relayOverlay)
  sim.relays.forEach(bunkerOverlay)
  for(const u of sim.units){
   const e=parts.get(u)
   if(!e?.root?.visible)continue
   const p=pos(u),q=pos(u,u.alt+e.height*u.progress),sel=selected.includes(u),col=unitColor(u)
   if(u.underAttackUntil>sim.time||u.engagedUntil>sim.time){
    const point=u.air?pos(u,u.alt):p
    combatMark(c,u,point.x,point.y,overview?9:max(10,e.radius*scale*1.13)+4,overview?1:shrink)
   }
   if(overview){
    overviewMark(u,u.air?pos(u,u.alt):p,sel,col)
    if(!sel||selected.length>1)continue
   }
   if(!u.building){
    const yaw=e.root.rotation.y
    const reach=hypot(e.length*sin(yaw),e.width*cos(yaw))*.5*shrink
    q.y-=scale*(reach-u.r*.54)
   }
   if(sel){
    if(u.air){
     const flight=pos(u,u.alt)
     ray(p,flight,'#dbff836e',1.3)
     ring(flight,max(10,e.radius*scale*1.09),'#d4ff7b')
    }else ring(p,max(10,e.radius*scale*1.13),'#d4ff7b')
   }
   if(u.jammed)label({x:q.x,y:q.y-22},'JAM','#ffa461')
   if(!u.team&&u.connected===false&&sim.rules?.logistics)label({x:q.x,y:q.y-22},'LINK LOST','#ffd08a')
   const vitalsTop=drawVitals(c,u,q,scale,sel,col)
   if(u.ensnared>0&&!overview){
    const at=u.air?pos(u,u.alt):p
    ring(at,max(12,e.radius*scale*1.16)+2,'#ff9bd76b',false,min(1,u.ensnared/window.ensnareRules.duration))
    if(scale>=12||sel){
     c.save()
     c.globalAlpha=sel ? .92 : .76
     label({x:q.x,y:vitalsTop-9},Math.ceil(u.ensnared)+'s','#f5c2de')
     c.restore()
    }
   }
   if(e.promotion&&!overview){
    const age=clock-e.promotion.at
    if(age<2){
     const rise=reduced()?0:14*(1-Math.exp(-3*age))
     c.save()
     c.globalAlpha=clamp((2-age)*3,0,1)
     const y=q.y-max(22,scale*u.r*.54+18)-rise
     label({x:q.x,y:max(23,y)},e.promotion.name.toUpperCase(),'#ffdc84')
     c.restore()
    }else e.promotion=null
   }
  }
  particles(dt);weather()
  const rallies=rallyPoints()
  drawRallies(c,rallies,pos)
  drawCharge()
  citadels.draw(sim,pos,scale,shrink,width-rail,height)
  const inspecting=!mode&&!drag&&mouse.x<width-rail&&field.matches(':hover')
  const unit=inspecting?pick(mouse):null
  const expanded=cards.update(unit)
  if(inspecting&&!expanded){
   if(unit)label({x:mouse.x,y:mouse.y-24},(unit.team?'Enemy · ':partner(unit)?'Ally '+factionOf(unit)+' · ':'')+title(unit.code,unit)+'  '+Math.ceil(unit.hp)+' HP',unitColor(unit))
   else if(hovered)label({x:mouse.x,y:mouse.y-24},title(hovered.code,1)+' · Last seen '+time(sim.time-hovered.time)+' ago',memoryColor)
  }
  $('mode').hidden=!mode
  const prompt=ui.draw(c,ground(mouse.x,mouse.y),scale,shrink)
  const asset=assets[mode]
  let targets=[]
  if(ui.placing())$('mode').textContent=prompt
  else if(mode==='rally')$('mode').textContent='Rally · Click the battlefield or minimap · Esc cancels'
  else if(mode==='advance')$('mode').textContent='Attack-move · Click the battlefield or minimap · Esc cancels'
  else if(asset){
   const pt=mapAim||(field.matches(':hover')?ground(mouse.x,mouse.y):null)
   const outside=pt&&(Math.abs(pt.x)>bounds.halfX||Math.abs(pt.z)>bounds.halfZ)
   $('mode').textContent=asset.name+' · '+(outside?'Outside map':'Click battlefield or minimap')+' · Esc cancels'
   if(pt&&!outside){
    targets=mode==='warp'?sim.warpPoints(selected,pt.x,pt.z):[pt]
    for(const target of targets){
     const screen=pos(target)
     aimCircle(c,screen.x,screen.y,asset.radius*scale,shrink,asset.color,true)
    }
   }
  }
  else if(mode){
   const pt=ground(mouse.x,mouse.y),error=sim.checkBuild(mode,pt.x,pt.z)
   const waiting=!error&&sim.purchaseIssue(mode,productionSeat(mode))
   const hint=sim.defs[mode].unique?'':' · Shift-click to repeat'
   const action=waiting?'Click to queue · '+waiting.message:'Click to build'
   $('mode').textContent=title(mode)+' · '+(error||action)+hint+' · Esc cancels'
   if(mouse.x<width-rail)ring(mouse,sim.defs[mode].r*scale,error?'#ff6242':waiting?'#ffcc79':'#b8ff73',true)
  }
  if(drag?.button===0){
   const w=mouse.x-drag.x,h=mouse.y-drag.y
   c.fillStyle='#c4f97928';c.fillRect(drag.x,drag.y,w,h);c.strokeStyle='#d2ff80';c.strokeRect(drag.x,drag.y,w,h)
  }
  minimap(rallies,contacts,objective,targets)
 }
 function pick(point,team=null){
  let result=null,best=Infinity
  for(const u of sim.units){
   const ent=parts.get(u)
   if(!ent?.seen||team!==null&&team!==u.team)continue
   const at=pos(u,u.alt+ent.height*.42*u.progress)
   const dx=point.x-at.x,dz=(point.y-at.y)/shrink
   const yaw=ent.root.rotation.y,along=cos(yaw),across=sin(yaw)
   const vertical=ent.height*.42*tilt/shrink
   const halfLength=max(11,scale*(ent.length*.54+vertical*Math.abs(across)))
   const halfWidth=max(12,scale*(ent.width*.54+vertical*Math.abs(along)))
   const distance=hypot((dx*along-dz*across)/halfLength,(dx*across+dz*along)/halfWidth)
   const score=distance+(u.building?1.5:0)
   if(distance<(u.building?1.18:1.07)&&score<best){best=score;result=u}
  }
  return result
 }
 function choose(list,add=false,slot=''){
  selectedGroup=slot
  selected=add?selected.filter(u=>!list.includes(u)).concat(list.filter(u=>!selected.includes(u))):list
  if(selected.some(u=>!u.building))selected=selected.filter(u=>!u.building)
  if(selected.length)sound.cue('select',selected[0])
  const u=selected[0]
  if(u?.building&&!ui.open()){
   if(u.code==='B2')return show('tech')
   if(canRally(u))return show('train',u.code)
  }
  closeCatalog()
  hud()
 }
 function relayOrder(point){
  const bunker=hitBunker(point)
  if(bunker)return {x:bunker.x,z:bunker.z}
  for(const site of sim.relays){
   const center=pos(site),dx=point.x-center.x,dy=point.y-center.y
   const dish=relayVisuals.get(site)?.hitDish(dx/scale,dy/scale,shrink,tilt)
   if(dish||relayHit(site,point)||scale<5&&hypot(dx,dy/shrink)<max(17,6.45*scale))return {x:site.x,z:site.z}
  }
  return ground(point.x,point.y)
 }
 function setRally(pt){
  mode=''
  const buildings=selected.filter(canRally)
  if(!buildings.length)return
  const target={x:clamp(pt.x,-bounds.halfX,bounds.halfX),z:clamp(pt.z,-bounds.halfZ,bounds.halfZ)}
  if(online){
   const error=sim.rally(buildings,target)
   if(error)return log(error,true)
  }else for(const u of buildings)u.rally=target
  spawnFx('order',target,.57,'#d3ff70',1.3)
  log('Rally point set',false,target);hud()
 }
 function command(pt,target,append=false){
  if(mode){mode='';hud();return}
  if(selected.some(canRally))return setRally(pt)
  if(target&&!target.team&&!selected.some(u=>u.code==='I5'||u.code==='I6'))target=null
  const err=append?ui.append(pt,target):sim.order(selected,pt.x,pt.z,target)
  if(err)return log(err,true)
  spawnFx('order',target||pt,.57,target?.team?clr(1):'#e0ff89',1.3)
  sound.cue(append?'queue':target?.team?'attack':'move',selected[0])
 }
 function place(pt,repeat=false){
  if(mode==='rally')return setRally(pt)
  if(ui.placing())return ui.place(pt)
  if(mode==='advance'){
   const reset=selected.filter(u=>u.stance==='hold'||u.stance==='passive')
   const error=(reset.length&&sim.orders({action:'set',ids:reset.map(u=>u.id),stance:'auto'}))||sim.order(selected,pt.x,pt.z,null,true)
   if(error)log(error,true)
   else{sound.cue('attack',selected[0]);spawnFx('order',pt,.6,'#ffbf67',1.6)}
   mode='';hud();return
  }
  const waiting=!assets[mode]&&sim.purchaseIssue(mode,productionSeat(mode))
  const err=assets[mode]?assets[mode].use(pt):sim.build(mode,pt.x,pt.z)
  if(err)return assets[mode]?log(err,true):blockedPurchase(err,{code:mode})
  $('log').querySelector('.purchaseWarning')?.remove()
  if(waiting)blockedPurchase(waiting.message,{code:mode},waiting)
  if(!repeat||assets[mode]||sim.defs[mode].unique)mode=''
  sound.cue(waiting?'queue':'place');hud()
 }
 const field=$('field'),mini=$('mini')
 const pilot=createFirstPerson({
  T,scene,c,parts,groundY,sound,title,visible,reduced,log,plumes,tracers,mergeGeometries,sim:()=>sim,climate:()=>climate,
  faction:factionOf,color:unitColor,selected:()=>selected,playing:()=>playing&&!paused&&sim.winner===null,
  begin(){
   closeCatalog()
   mode='';drag=null;keys={};mapAim=null;mapPan=false;cards.hide()
   updateRemembered([]);shadowExtent(34)
  },
  restore(){keys={};drag=null;selected=selected.filter(u=>u.hp>0&&!u.team);center();hud()}
 })
 const cards=createUnitCard({
  thumbnail,
  enabled:()=>playing&&!paused&&!pilot.active&&!drag&&!mode&&!ui.open()&&sim.winner===null,
  inspect(code,unit){
   if(!code||unit?.hp<=0)return null
   const faction=unit?factionOf(unit):producerFaction(code)||factionOf()
   const data=sim.unitInfo(code,faction,unit)
   if(!data)return null
   const model=key(code,faction),item=roster[model],enemy=!!unit?.team
   const ally=unit?partner(unit):online?.coop&&productionSeat(code)!==online.seat
   const issue=unit?null:sim.purchaseIssue(code,productionSeat(code))
   return {...data,model,enemy,faction,requirement:purchaseHint(code,issue),
    relation:enemy?'Enemy':ally?'Ally':unit?'Friendly':code.startsWith('B')?'Build':'Production',
    name:item.kit||item.name,role:item.kit?item.name+' · '+item.role:item.role,
    power:-sim.defs[code].power+(code==='B12'&&!enemy&&sim.players[0].tech.reactors?8:0),
    veterancy:!!unit&&!unit.building,progress:unit?.progress}
  }
 })
 const routeMode=()=>mode==='rally'||mode==='advance'||mode==='waypoint'
 field.oncontextmenu=mini.oncontextmenu=e=>e.preventDefault()
 field.onpointerdown=e=>{
  if(!playing||paused)return
  closeCatalog()
  if(document.activeElement!==document.body)document.activeElement.blur()
  mouse={x:e.clientX,y:e.clientY}
  if(e.button===2){
   const target=pick(mouse)||sim.units.find(u=>{
    if(!u.team||u.code!=='B1')return false
    const point=pos(u)
    return hypot(point.x-mouse.x,point.y-mouse.y)<13
   })
   return command(relayOrder(mouse),target,e.shiftKey)
  }
  if(mode&&e.button===0)return place(routeMode()?relayOrder(mouse):ground(mouse.x,mouse.y),e.shiftKey)
  drag={...mouse,button:e.button,focusX,focusZ}
  field.setPointerCapture(e.pointerId)
 }
 field.onpointermove=e=>{
  mouse={x:e.clientX,y:e.clientY}
  if(drag?.button===1){
   focusX=drag.focusX+(drag.x-mouse.x)/scale;focusZ=drag.focusZ+(drag.y-mouse.y)/scale/shrink;center()
  }
 }
 field.onpointercancel=()=>drag=null
 field.onpointerup=e=>{
  if(!drag)return
  const {x,y,button}=drag;drag=null
  if(button!==0)return
  if(hypot(x-mouse.x,y-mouse.y)<6){
   const u=pick(mouse,0)
   choose(u?[u]:[],e.shiftKey)
  }else choose(sim.units.filter(u=>{
   const p=pos(u,u.alt)
   return !u.team&&!u.building&&(p.x-x)*(p.x-mouse.x)<=0&&(p.y-y)*(p.y-mouse.y)<=0
  }),e.shiftKey)
 }
 field.ondblclick=()=>{const unit=pick(mouse,0);if(unit&&!unit.building)choose(sim.units.filter(u=>!u.team&&u.code===unit.code&&(!online?.coop||u.commander===unit.commander)))}
 field.onwheel=e=>{
  if(!playing||paused)return
  if(priorCamera)resetOverview()
  const before=ground(e.clientX,e.clientY)
  zoom=clamp(zoom*Math.exp(e.deltaY*.001),6,maxZoom());center()
  const after=ground(e.clientX,e.clientY)
  focusX+=before.x-after.x;focusZ+=before.z-after.z;center()
 }
 let mapAim=null,mapPan=false
 function mapPoint(e,b=mini.getBoundingClientRect()){
  return {x:(2*(e.clientX-b.left)/b.width-1)*bounds.halfX,z:(2*(e.clientY-b.top)/b.height-1)*bounds.halfZ}
 }
 function mapClick(e){
  if(!playing||paused)return
  const b=mini.getBoundingClientRect()
  let {x,z}=mapPoint(e,b)
  if(assets[mode]){
   if(e.button===2){mode='';hud()}
   else if(e.button===0)place({x,z})
   return
  }
  if(e.button===2||routeMode()){
   const site=hitBunker({x:(e.clientX-b.left)*mini.width/b.width,y:(e.clientY-b.top)*mini.height/b.height},true)||
    sim.relays.find(s=>hypot((x-s.x)*b.width/(2*bounds.halfX),(z-s.z)*b.height/(2*bounds.halfZ))<10)
   if(site){x=site.x;z=site.z}
  }
  if(routeMode()&&e.button===0)place({x,z})
  else if(e.button===2){
   const enemy=sim.units.find(u=>u.team&&(u.code==='B1'||parts.get(u)?.seen)&&hypot(x-u.x,z-u.z)<u.r+1)
   command({x,z},enemy,e.shiftKey)
  }else{
   if(priorCamera){zoom=priorCamera[2];resetOverview()}
   else if(zoom>=maxZoom()-.01)zoom=49
   focusX=x;focusZ=z;center()
  }
 }
 mini.onpointerdown=e=>{closeCatalog();mapPan=e.button===0&&!assets[mode]&&!routeMode();mapClick(e)}
 mini.onpointermove=e=>{mapAim=mapPoint(e);if(mapPan&&e.buttons===1)mapClick(e)}
 mini.onpointerleave=()=>{mapAim=null;mapPan=false}
 mini.onpointerup=mini.onpointercancel=()=>{mapPan=false}
 $('army').onclick=()=>choose(sim.units.filter(inMyArmy))
 $('attack').onclick=()=>{
  closeCatalog()
  if(selected.some(canRally)){mode=mode==='rally'?'':'rally';sound.cue('select');hud();return}
  if(!selected.some(u=>!u.building))return log('Select mobile units',true)
  mode=mode==='advance'?'':'advance'
  sound.cue(mode?'select':'cancel');hud()
 }
 function stopSelection(toggleHold){
  closeCatalog();mode=''
  const units=selected.filter(u=>!u.building&&u.hp>0)
  if(!units.length){hud();return log('Select mobile units',true)}
  const release=toggleHold&&units.every(u=>u.stance==='hold')
  const stance=toggleHold&&!release?'hold':'auto'
  const error=(!release&&sim.stop(units))||sim.orders({action:'set',ids:units.map(u=>u.id),stance})
  if(error)log(error,true)
  else log(release?'Automatic response restored':toggleHold?'Holding position':'Orders canceled',false,null,toggleHold?'select':'cancel')
  hud()
 }
 $('halt').onclick=()=>stopSelection(false)
 $('hold').onclick=()=>stopSelection(true)
 $('home').onclick=()=>{closeCatalog();home()}
 for(const [key,asset] of Object.entries(assets))asset.button.onclick=()=>{
  if(!playing||paused)return
  closeCatalog()
  drag=null;mode=mode===key?'':key
  sound.cue(mode?'select':'cancel');hud()
 }
 function pause(){
  if(paused)return
  pilot.exit()
  paused=true;keys={};drag=null;cards.hide()
  sound.pause(true)
  const end=playing&&sim.winner!==null
  const draw=end&&sim.winner===-1
  $('heading').textContent=!playing?'Field manual':end?(draw?'Draw':sim.winner?'Defeat':'Victory'):'Paused'
  ui.manual(playing?'overview':'manual',end)
  const reason=end&&(sim.reason||(draw?'Both command centers were lost.':sim.winner?'Your command center was lost.':'Enemy command center destroyed.'))
  $('stats').textContent=end?reason+'  '+regionName()+' · '+time(sim.time)+' · '+difficulty:''
  if(end){
   const s=sim.stats
   const summary=document.createElement('p')
   summary.append(s.trained+' trained · '+s.lost+' lost · '+s.destroyed+' enemies destroyed',document.createElement('br'),s.constructed+' structures built · '+s.captures+' relays captured')
   $('stats').append(summary)
  }
  $('nextMission').hidden=true
  $('restart').hidden=!!online
  $('quit').textContent=online?(end?'Return to lobby':'Leave match'):testingMap?'Back to Map Studio':'New skirmish'
  if(playing&&sim.mission){
   const chapter=sim.mission
   $('quit').textContent='Campaign menu'
   $('heading').textContent=end?(draw?'Draw':sim.winner?'Mission failed':'Mission complete'):chapter.name
   const stats=$('stats').querySelector('p')
   $('stats').textContent=end?sim.reason:chapter.objective
   if(stats)$('stats').append(stats)
   if(end&&!sim.winner){
    const held=campaignLinks.record(sim)
    if(held.length)$('stats').append(document.createElement('br'),'Relay links for the next act · '+held.join(' / '))
    victories.add(chapter.id)
    try{localStorage.setItem('riftline.victories',JSON.stringify([...victories]))}catch{}
    const next=arcFor(chapter.faction)[chapter.chapter]
    if(next){
     $('nextMission').hidden=false
     $('nextMission').textContent='Briefing · '+next.name+' →'
     $('nextMission').onclick=()=>{displayMission(next);$('quit').click()}
    }else $('stats').append('Final act of '+chapter.arc+' completed.')
   }
  }
  if(online){
   if(!end)$('heading').textContent='Match in progress'
   if(!end)$('stats').textContent=online.coop?(online.solo?'Your partner left. You now control both armies.':'Co-op · '+online.sides[online.seat]+' in cyan, partner '+online.sides[1-online.seat]+' in violet. The match continues while this menu is open.'):'Live multiplayer · Opening this menu does not pause the match.'
   if(sim.ended){
    $('heading').textContent=draw?'Draw':sim.winner===0?'Victory':'Match ended'
    $('stats').textContent=sim.ended
   }
  }
  if(end)window.mountReview?.(sim,$('stats'),chart)
  $('save').hidden=!playing||end||!!online
  $('save').textContent='Save match on this device'
  $('reset').hidden=!playing
  $('resume').textContent=playing?'Resume':'Back'
  $('resume').hidden=end
  if(!$('panel').open)$('panel').showModal()
  if(!end)$('resume').focus({preventScroll:true})
  $('panel').scrollTop=0
 }
 function resume(){
  if(playing&&sim.winner!==null)return
  paused=false;$('panel').close();if(playing){sound.pause(false);last=performance.now()}
 }
 $('resume').onclick=resume;$('guide').onclick=$('pause').onclick=pause
 $('panel').oncancel=e=>{e.preventDefault();resume()}
 let selectedGroup='',lastGroup='',lastTap=0
 window.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&playing&&!paused&&tab){
   event.preventDefault()
   dismissCatalog()
  }
 },true)
 onkeydown=e=>{
  if(loading.active||!playing||e.defaultPrevented)return
  if(e.target.closest?.('select,input,textarea,[contenteditable]')){keys={};return}
  if(e.code==='Space'&&e.target.closest?.('#hud aside button:focus-visible,#pilot:focus-visible'))return
  if(e.code==='Space'&&e.target.closest?.('button:focus-visible')&&paused&&e.target.id!=='resume')return
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)paused?resume():pause();return}
  if(paused)return
  const k=e.key.toLowerCase()
  const slot=/^Digit([1-9])$/.exec(e.code)?.[1]||(/^[1-9]$/.test(k)?k:'')
  if(e.metaKey||e.altKey||e.ctrlKey&&!slot)return
  if(slot){
   e.preventDefault()
   if(e.repeat)return
   if(e.shiftKey||e.ctrlKey){
    lastGroup='';lastTap=0
    if(!selected.length&&e.shiftKey)return log('Select units to save a strike group',true)
    groups[slot]=selected.slice()
    selectedGroup=slot
    log('Strike group '+slot+(selected.length?' saved':' cleared'))
    hud()
   }else if(groups[slot]){
    const now=performance.now()
    choose(groups[slot].filter(u=>u.hp>0&&!u.team),false,slot)
    if(slot===lastGroup&&now-lastTap<380&&selected[0])ui.jump(selected[0])
    lastTap=now;lastGroup=slot
   }
   return
  }
  keys[k]=true
  if(e.repeat)return
  if(k==='escape'){e.preventDefault();if(mode){mode='';hud()}else if(ui.open())ui.close();else if(selected.length)choose([]);else pause()}
  const action=ui.shortcut(k)
  if(action){e.preventDefault();$(action).click()}
 }
 onkeyup=e=>delete keys[e.key.toLowerCase()]
 onblur=()=>{keys={};drag=null;if(playing&&!paused&&!online&&!loading.active)pause()}
 onresize=()=>{resize();if(playing){if(priorCamera)zoom=maxZoom();center()}}
 async function prepareArmy(version,audio){
  const initial=sim.units.slice()
  const ids=[...new Set(initial.map(unit=>key(unit.code,unit)))]
  let next=0,done=0
  const showProgress=()=>loading.phase('Loading units and structures',22+53*done/max(1,ids.length),done+' / '+ids.length)
  showProgress()
  await loading.paint()
  if(version!==epoch)return
  async function loadModel(){
   while(next<ids.length&&version===epoch){
    await model(ids[next++])
    if(version!==epoch)return
    done++
    showProgress()
    if(next<ids.length)await loading.paint()
   }
  }
  const loaded=await Promise.all([map.materialsReady,audio,loadModel(),loadModel(),loadModel()])
  if(loaded[0]===false)throw Error('Terrain textures are unavailable. Reload to try again.')
  if(version!==epoch)return
  loading.phase('Deploying forces',80,regionName())
  await loading.paint()
  if(version!==epoch)return
  for(let offset=0;offset<initial.length;offset+=16){
   await Promise.all(initial.slice(offset,offset+16).filter(u=>u.hp>0).map(mount))
   if(offset+16<initial.length)await loading.paint()
   if(version!==epoch)return
  }
  await prepareFrame(version,cam)
 }
 function begin(saved=null,restartRules=null){
  frameReady=false
  loading.start(saved?'Restoring match':online?'Joining match':mission?'Launching mission':'Launching skirmish')
  pilot.exit()
  ++epoch
  citadels.reset()
  warps.reset()
  $('panel').close()
  if(showcase)scene.remove(showcase)
  clearModels()
  $('log').replaceChildren()
  $('lobby').hidden=true;$('hud').hidden=false
  playing=true;paused=false
  fx=[];keys={};groups={};selected=[];alerts={};mode='';nextHud=0;drag=null
  vapor.reset();volley.length=0
  configureField(saved||(restartRules&&!bounds.atlas?{...bounds}:null))
  trails.reset()
  orbit.reset()
  terrain()
  const rules=saved?(saved.state.rules||{...ui.rules(theme,true),classic:true}):restartRules||ui.rules(theme,mission)
  const profile=!online&&!saved&&!mission&&difficulty==='hard'?window.hardMemory.read('solo'):rules.profile
  sim=online?network.connect(map,online):createMatch(map,difficulty,mission,{...rules,profile})
  followVehicles(online?.base||sim)
  map.vegetation?.resetPaths?.(saved?.paths)
  ui.reset()
  selectedGroup='';lastGroup='';lastTap=0
  $('liveObjective').hidden=!sim.mission
  if(sim.mission)$('liveTitle').textContent=sim.mission.name+' / Act '+sim.mission.chapter
  if(saved){
   groups=ui.restore(sim,saved)
   for(const index of saved.felled){
    const tree=map.destructibles[index]
    if(!tree)continue
    tree.group.visible=false
    map.dirtyProp?.(tree)
   }
  }
  for(const s of sim.relays)relay(s)
  atlasUI.match(bounds.atlas,sim)
  $('sector').textContent=regionName().toUpperCase()+' / '+$('side').value
  if(online)$('sector').textContent=online.coop?'CO-OP / '+$('side').value+' + '+online.sides[1-online.seat]+' vs '+$('enemy').value:(bounds.atlas?regionName():'LIVE')+' / '+$('side').value+' vs '+$('enemy').value
  closeCatalog();resize();home();hud()
  if(saved?.camera){[focusX,focusZ,zoom]=saved.camera;zoom=min(zoom,maxZoom());center()}
  const audio=sound.start(climate)
  prepareArmy(epoch,audio).catch(launchError)
  log(online?.coop?'Co-op · Your army is cyan, your partner is violet':sim.mission?sim.mission.objective:'Command online · '+$('army').getAttribute('aria-keyshortcuts')+' selects your army')
  if(sim.mission&&!online&&!saved){
   const name=$('campaignDirection').value
   const site=campaignLinks.activate(sim,name)
   if(site)log(name+' link reopened · Finish capturing the neutral relay from 35%.',false,site)
  }
  last=performance.now()
 }
 const slot='riftline.match.1'
 function saveError(){
  $('load').hidden=true
  $('saveNotice').textContent='Cannot resume this save. Start a new match or check browser storage.'
  $('saveNotice').hidden=false
 }
 function checkSlot(){
  try{
   const data=ui.loadMatch(slot)
   if(!data)return
   $('saveNotice').hidden=true
   $('load').hidden=false
   $('load').textContent='Resume · '+(CAMPAIGN.find(item=>item.id===data.state.missionId)?.name||Atlas.layouts[data.atlas?.layout]?.name||names[data.theme])+' · '+time(data.state.time)
  }catch{saveError()}
 }
 checkSlot()
 $('save').onclick=()=>{
  try{
   const felled=map.destructibles.flatMap((tree,i)=>tree.age!=null||!tree.group.visible?[i]:[])
   const data={scale:bounds.scale,seed:bounds.seed,state:sim.snapshot(),side:$('side').value,enemy:$('enemy').value,theme,difficulty,felled,camera:[focusX,focusZ,zoom]}
   data.paths=map.vegetation?.snapshotPaths?.()
   if(bounds.atlas)data.atlas=bounds.atlas.spec
   else data.relayVersion=bounds.relayVersion
   data.groups=Object.fromEntries(Object.entries(groups).map(([k,group])=>[k,group.filter(u=>u.hp>0).map(u=>u.id)]))
   localStorage.setItem(slot,JSON.stringify(data))
   $('save').textContent='Saved · '+time(sim.time);checkSlot()
  }catch{$('save').textContent='Save unavailable in this browser'}
 }
 $('load').onclick=async()=>{
  if(!await window.riftUpdates.gate())return
  const original={theme,difficulty,side:$('side').value,enemy:$('enemy').value,mission,selectedAtlas}
  try{
   const data=ui.loadMatch(slot)
   if(!data)return saveError()
   $('side').value=data.side;$('enemy').value=data.enemy
   theme=data.theme;difficulty=data.difficulty
   displayMission(CAMPAIGN.find(item=>item.id===data.state.missionId)||null)
   begin(data)
   for(const b of $('levels').children)b.classList.toggle('active',difficulty===b.dataset.id)
  }catch{
   saveError()
   loading.finish()
   if(playing){
    playing=paused=false;theme=original.theme;difficulty=original.difficulty;selectedAtlas=original.selectedAtlas
    $('side').value=original.side;$('enemy').value=original.enemy;displayMission(original.mission)
    clearModels();$('lobby').hidden=false;$('hud').hidden=true;resize();preview()
   }
  }
 }
 $('start').onclick=async()=>{if(await window.riftUpdates.gate()&&!playing)begin()}
 $('restart').onclick=async()=>{
  if(!await window.riftUpdates.gate()||!paused)return
  if(bounds.seed)nextSeed=bounds.seed
  begin(null,sim.rules)
 }
 $('quit').onclick=()=>{
  if(online){
   network.leave()
   difficulty=online.previous.difficulty
   theme=online.previous.theme
   $('side').value=online.previous.side
   $('enemy').value=online.previous.enemy
   online=null
  }
  $('panel').close()
  sound.stop()
  playing=paused=false
  nextSeed=rollSeed()
  clearModels();$('lobby').hidden=false;$('hud').hidden=true
  if(mission)displayMission(mission)
  ui.traits();resize();preview()
  if(testingMap){testingMap=false;atlasUI.open()}
 }
 for(const [id,name] of Object.entries({US:'US',RU:'Russia',CN:'China',JP:'Japan',AX:'Alien'})){
  for(const el of [$('side'),$('enemy')])el.add(new Option(name,id))
 }
 $('enemy').value='AX'
 $('side').onchange=()=>{ui.traits();mission?browseCampaign():preview()}
 ui.traits()
 const network=setupNetwork({log,blockedPurchase,options:()=>({...ui.rules(theme,false),difficulty,atlas:mission?null:selectedAtlas?.spec||null}),paused:()=>paused,launch(room,data){
  online=room
  room.previous={theme,difficulty,side:$('side').value,enemy:$('enemy').value}
  theme=data.theme;difficulty=room.coop?room.rules.difficulty:'pvp'
  $('side').value=data.sides[room.seat]
  $('enemy').value=room.coop?room.rules.enemy:data.sides[1-room.team]
  begin()
 }})
 for(const bar of ['levels','theater','tabs'])for(const btn of $(bar).children)btn.onclick=()=>{
  for(const b of $(bar).children)b.classList.toggle('active',b===btn)
  const id=btn.dataset.id
  if(bar==='levels')difficulty=id
  else if(bar==='theater'){selectedAtlas=null;theme=id;preview()}
  else if(tab===id)dismissCatalog()
  else show(id)
 }
 resize()
 await preview(true)
 if(loading.failed)return
 if(!window.riftUpdates.required)network.openInvite()
 let lastMapView='',nextMapPaint=0
 function draw(now){
  if(loading.failed)return
  if(loading.active&&!frameReady){requestAnimationFrame(draw);return}
  rail=playing&&(tab||ui.open())?dockWidth:0
  if(frameReady)last=now
  const dt=clamp((now-last)/1000,0,.16);last=now
  if(!playing&&$('atlasStudio').open){requestAnimationFrame(draw);return}
  if(paused&&online&&sim.winner!==null&&!$('resume').hidden){paused=false;pause()}
  if(paused&&online&&sim.winner===null)sim.events.length=0
  if(paused){requestAnimationFrame(draw);return}
  clock+=dt
  c.clearRect(0,0,width,height)
  if(!playing){
   const offset=reduced()?0:sin(clock*.17)
   const unit=showcase.userData.viewScale,distance=max(1.06,1.8/film.aspect)*unit
   film.position.set(-bounds.baseX+(-10+offset)*distance,1.35*unit+(3.4+(reduced()?0:cos(clock*.19)*.6))*distance,bounds.baseZ+(12+offset)*distance)
   film.position.y+=showcase.position.y
   film.lookAt(-bounds.baseX,1.35*unit+showcase.position.y,bounds.baseZ)
   film.setViewOffset(width,height,-width*.205,0,width,height)
   for(let i=1;i<=3;i++){
    const offset=i===1?0:i===2?1:-1
    const advance=(reduced()?0:((clock+1)%13)*8-27)-Math.abs(offset)*3.2
    showcase.children[i].position.set(-bounds.baseX+14-advance*.78+offset*2,6+offset*.26,bounds.baseZ-14-advance*.63-offset*2)
   }
   sun.target.position.set(-bounds.baseX,0,bounds.baseZ)
   weather()
  }else{
   if(pilot.active)pilot.input(dt)
   if(!pilot.active){
    const axis=(a,b)=>keys[a]||keys[b]?1:0
    focusX+=(axis('d','arrowright')-axis('a','arrowleft'))*dt*zoom*.82
    focusZ+=(axis('s','arrowdown')-axis('w','arrowup'))*dt*zoom*.82
    center()
   }
   if(!frameReady)sim.step(dt)
   trails.update()
   selected=selected.filter(u=>u.hp>0&&!u.team)
   for(const slot in groups)if(groups[slot].some(u=>u.team))groups[slot]=groups[slot].filter(u=>!u.team)
   processEventsAfterMovement(dt)
   if(sim.time>=nextHud){hud();nextHud=sim.time+.2}
  }
  // In the strategic view, render moving units as live markers over a slower terrain layer.
  const strategic=playing&&!pilot.active&&scale<2&&quality()!=='high'
  const view=pilot.active?pilot.camera:playing?cam:film
  const viewX=pilot.unit?.x??focusX,viewZ=pilot.unit?.z??focusZ,span=pilot.active?27:zoom
  if(playing)sun.target.position.set(viewX,0,viewZ)
  const mapView=strategic?[epoch,width,height,rail,focusX,focusZ,zoom,quality()].join('/'):''
  if(!strategic||mapView!==lastMapView||clock>=nextMapPaint){
   const lightOffset=playing?vec(-63,46,48).multiplyScalar(max(1,sun.shadow.camera.right/64)):vec(-56,42,-32)
   sun.position.copy(sun.target.position).add(lightOffset)
   if(playing&&bounds.atlas){
    lighting(sim.environment?.night||0)
    map.updateWorld?.(sim,reduced()?0:clock)
   }
   const wind=reduced()?0:clock
   map.breeze.value=wind
   atmosphere.update(view,viewX,viewZ,span,wind,climate,bounds,playing&&sim.weather?.active,playing?sim.environment?.night||0:0,quality(),map.destructibles)
   if(playing)map.vegetation?.(viewX,viewZ,span,sim.units,unit=>!!parts.get(unit)?.seen,clock)
   else map.vegetation?.(-bounds.baseX,bounds.baseZ,15,[{x:-bounds.baseX,z:bounds.baseZ,r:2.9,building:true}])
   const hidden=[]
   if(strategic)for(const e of parts.values())if(e.root?.visible){hidden.push(e.root);e.root.visible=false}
   const ownRoot=parts.get(pilot.unit)?.root
   if(ownRoot)ownRoot.visible=false
   photograph(scene,view,reduced()?0:clock,climate,quality())
   if(pilot.active)pilot.renderInterior(renderer)
   for(const root of hidden)root.visible=true
   nextMapPaint=clock+.125
  }
  lastMapView=mapView
  if(frameReady){
   frameReady=false
   last=performance.now()
   loading.finish()
  }
  if(playing&&sim.winner!==null){
   if(!alerts.end){
    alerts.end=clock+1.35
    if(!online)window.hardMemory.record('solo',sim)
    else if(online.coop&&online.seat===0&&online.base.winner!==null)window.hardMemory.record('coop',online.base)
    sound.cue(sim.winner?'defeat':'victory')
   }
   if(clock>=alerts.end)pause()
  }
  requestAnimationFrame(draw)
 }
 function processEventsAfterMovement(dt){
  for(const event of sim.events)if(event.type==='explode'){
   const entry=parts.get(event.to)
   if(entry)entry.until=sim.time+.6*flightTime(event.from)
  }
  citadels.update(sim,reduced())
  updateBodies(dt);warps.update(sim,parts,reduced());processEvents();orbit.update(dt);vapor.update(dt);overlay(dt)
 }
 requestAnimationFrame(draw)
}
function launchError(error){
 $('start').textContent='Launch error · '+error.message
 const graphics=/WebGL|graphics context/i.test(error.message)
 const message=graphics?'Enable hardware acceleration and WebGL 2, then retry.':
  /^Model |^Terrain textures/.test(error.message)?error.message:'Could not finish loading. Check the game files or connection and retry.'
 window.riftLoad.fail(message)
 console.error(error)
}
boot().catch(launchError)
