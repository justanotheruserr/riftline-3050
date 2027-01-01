'use strict'
window.createFirstPerson=function(ctx){
 const {T,scene,parts,groundY,sound,title,visible,c,reduced}=ctx
 const el=id=>document.getElementById(id),field=el('field'),hud=el('pilotHud')
 const {PI,sin,cos,min,max,hypot,atan2}=Math,tau=2*PI
 const clamp=(value,low,high)=>min(high,max(low,value))
 const text=(id,value)=>{const node=el(id);if(node.textContent!==value)node.textContent=value}
 const camera=new T.PerspectiveCamera(67,1,.045,185)
 camera.userData.pilot=true
 const point=new T.Vector3(),look=new T.Vector3(),keys=new Set()
 const frames=new Map(),airColor=new T.Color()
 const interior=new T.Scene()
 interior.environment=scene.environment
 interior.environmentIntensity=.52
 const fill=new T.HemisphereLight(0xd6e7fa,0x877b75,.98)
 const keyLight=new T.DirectionalLight(0xffedce,2.4)
 const rim=new T.DirectionalLight(0xb6e2ff,1.65)
 const pulse=new T.PointLight(0xffae5c,0,1.25)
 keyLight.position.set(-3,5,1)
 rim.position.set(2,2,-4)
 pulse.position.set(.06,.02,-.55)
 camera.add(pulse)
 interior.add(keyLight,rim,fill)
 let yawDrift=0,tiltDrift=0,oldYaw=0,oldPitch=0
 let unit=null,target=null,issue='',heading=0,pitch=0,focused=false,trigger=false,tapUntil=0
 let elapsed=0,lastInput=null,flash=0,damage=0,walk=0,gear,locked=false,ignoreEsc=0
 let lockAttempt=0,requesting=false
 let guideUntil=0,healedUntil=0
 let previousSky,previousFog
 const engineer=()=>unit.code==='I5'
 const medic=()=>unit.code==='I6'
 const support=()=>engineer()||medic()
 const wounded=other=>other!==unit&&other.team===unit.team&&other.code.startsWith('I')&&other.hp>0&&other.hp<other.maxHp
 const onFoot=()=>unit.code.startsWith('I')
 const pilotKey=()=>el('pilot').getAttribute('aria-keyshortcuts')||'V'
 const movement=(plus,minus)=>Number(keys.has(plus))-Number(keys.has(minus))
 const firing=()=>trigger||keys.has('Space')||tapUntil>ctx.sim().time

 function configure(selected){
  const button=el('pilot'),subject=selected.length===1?selected[0]:null
  button.hidden=!subject||subject.building||subject.hp<=0
  if(button.hidden)return
  const error=ctx.sim().canDirect(subject)
  button.disabled=!!error
  const help=error||'Take first-person control of '+title(subject.code,subject)+' ['+pilotKey()+']'
  if(button.title!==help)button.title=help
 }
 function enter(){
  if(unit||!ctx.playing())return
  const subject=ctx.selected().length===1?ctx.selected()[0]:null,sim=ctx.sim()
  if(!subject||sim.canDirect(subject))return
  document.activeElement?.blur()
  unit=subject;heading=unit.angle||0;pitch=unit.air?-.27:-.024
  target=lastInput=null;elapsed=flash=walk=damage=0;issue=''
  clearButtons();keys.clear()
  const error=sim.direct(unit,{x:0,z:0,heading,pitch,target:null,fire:false})
  if(error){unit=null;ctx.log(error,true);return}
  ctx.begin()
  previousSky=scene.background;previousFog=scene.fog
  airColor.set({grass:0xb2d7e0,snow:0xcbe0f5,desert:0xffd1a5}[ctx.climate()]||0xb2d7e0)
  scene.background=airColor
  scene.fog=new T.Fog(airColor,20,112)
  const faction=ctx.faction(unit),code=unit.code,model=faction+'-'+code
  gear=interiorModel(model,faction,code)
  camera.add(gear);interior.add(camera)
  oldYaw=heading;oldPitch=pitch;yawDrift=tiltDrift=0
  hud.dataset.type=onFoot()?'foot':'cockpit'
  guideUntil=ctx.sim().time+5;healedUntil=0
  pulse.color.set(support()?0x78ffe5:faction==='AX'?0xacaaff:0xffba76)
  camera.fov=67
  camera.updateProjectionMatrix()
  orient(0)
  text('pilotName',title(unit.code,unit))
  text('pilotClass',ctx.faction(unit)+' / '+(onFoot()?'Infantry':unit.air?'Flight deck':'Vehicle'))
  text('pilotVerb',medic()?'heal':engineer()?'repair':'fire')
  text('pilotExitKey',pilotKey()+' or Esc')
  document.body.classList.add('pilotActive')
  el('hud').classList.add('piloting')
  hud.hidden=false
  sound.cue('pilot',unit)
  captureMouse()
 }
 function clearButtons(){
  focused=trigger=false
  tapUntil=0
 }
 function captureMouse(){
  if(!unit||requesting||document.pointerLockElement===field)return
  const attempt=++lockAttempt
  function fallback(){
   if(!unit||attempt!==lockAttempt||document.pointerLockElement===field)return
   requesting=false
   text('pilotLook',field.requestPointerLock?'Click to capture mouse or use arrows':'Mouse or arrows to look')
  }
  text('pilotLook','Mouse or arrows to look')
  if(!field.requestPointerLock)return fallback()
  requesting=true
  try{field.requestPointerLock()?.catch(fallback)}catch{fallback()}
 }
 function exit(message){
  if(!unit)return
  const leaving=unit
  unit=target=null;keys.clear();clearButtons()
  ++lockAttempt;requesting=false
  ctx.sim().direct(leaving,null)
  if(document.pointerLockElement===field)document.exitPointerLock()
  locked=false
  camera.remove(gear);interior.remove(camera)
  scene.background=previousSky;scene.fog=previousFog
  hud.hidden=true;el('hud').classList.remove('piloting')
  document.body.classList.remove('pilotActive')
  const root=parts.get(leaving)?.root
  if(root)root.visible=leaving.hp>0
  sound.cue('release',leaving)
  ctx.restore()
  if(message)ctx.log(message,true)
 }
 el('pilot').onclick=enter
 el('leavePilot').onclick=()=>exit()
 document.addEventListener('pointerlockerror',()=>{
  if(!unit||document.pointerLockElement===field)return
  requesting=false;text('pilotLook','Click to capture mouse or use arrows')
 })
 document.addEventListener('pointerlockchange',()=>{
  requesting=false
  if(document.pointerLockElement===field){
   if(!unit){document.exitPointerLock();return}
   locked=true;text('pilotLook','Mouse to look')
  }else if(locked){
   locked=false;ignoreEsc=performance.now()+180
   exit()
  }
 })
 function rotate(dx,dy){
  const next=heading+dx
  heading=atan2(sin(next),cos(next))
  pitch=clamp(pitch+dy,-1.53,1.4)
 }
 function readButtons(event){
  if(!unit||!event.isPrimary)return
  if(!(event.buttons&1))trigger=false
  else if(event.button===0&&!trigger){
   trigger=true;tapUntil=ctx.sim().time+.11
  }
  if(!(event.buttons&2))focused=false
  else if(event.button===2)focused=true
 }
 field.addEventListener('pointerdown',event=>{
  if(!unit)return
  event.stopImmediatePropagation();event.preventDefault()
  if(event.button===0||event.button===2)captureMouse()
  readButtons(event)
 },true)
 field.addEventListener('pointermove',event=>{
  if(!unit||!event.isPrimary)return
  event.stopImmediatePropagation()
  readButtons(event)
  const speed=focused?.0012:.00265
  rotate(event.movementX*speed,-event.movementY*speed)
 },true)
 window.addEventListener('pointerup',readButtons,true)
 window.addEventListener('pointercancel',clearButtons,true)
 field.addEventListener('pointerleave',()=>{
  if(unit&&!document.pointerLockElement)clearButtons()
 })
 for(const event of ['dblclick','wheel'])field.addEventListener(event,e=>{
  if(unit){e.preventDefault();e.stopImmediatePropagation()}
 },{capture:true,passive:false})
 window.addEventListener('keydown',event=>{
  if(!unit){
   if(event.code==='Escape'&&performance.now()<ignoreEsc){event.preventDefault();event.stopImmediatePropagation()}
   return
  }
  if(event.altKey||event.ctrlKey||event.metaKey)return
  event.preventDefault();event.stopImmediatePropagation()
  if(event.repeat)return
  if(event.code==='Escape'||event.key.toUpperCase()===pilotKey())return exit()
  if(event.code==='Space')tapUntil=ctx.sim().time+.11
  keys.add(event.code)
 },true)
 window.addEventListener('keyup',event=>keys.delete(event.code),true)
 window.addEventListener('blur',()=>exit())
 document.addEventListener('visibilitychange',()=>{if(document.hidden)exit()})

 function orient(dt){
  const entry=parts.get(unit)
  const eye=onFoot()?.89:unit.air?.54:.83
  const head=max(onFoot()?.78:.65,(entry?.height||1)*eye)
  const motion=!reduced()&&unit.moving&&!focused
  if(motion)walk+=dt*(onFoot()?12:unit.air?2.1:5)
  const offset=motion?sin(walk)*(onFoot()?.018:unit.air?.025:.01):0
  camera.position.set(unit.x,groundY(unit)+(unit.alt||0)+head+offset,unit.z)
  look.set(cos(heading)*cos(pitch),sin(pitch),sin(heading)*cos(pitch))
  camera.lookAt(point.copy(camera.position).add(look))
  const fov=camera.fov+((focused?32:67)-camera.fov)*(reduced()?1:1-Math.exp(-dt*17))
  const aspect=innerWidth/innerHeight
  if(camera.aspect!==aspect||camera.fov!==fov){
   camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix()
  }
  camera.updateMatrixWorld()
  const half=Math.tan(camera.fov*PI/360)
  gear.scale.set(half*(onFoot()?min(1.9,aspect):aspect),half,1)
  if(dt>0){
   const decay=reduced()?0:Math.exp(-dt*10)
   yawDrift=decay*clamp(yawDrift+sin(heading-oldYaw),-.22,.22)
   tiltDrift=decay*clamp(tiltDrift+pitch-oldPitch,-.16,.16)
   oldYaw=heading;oldPitch=pitch
  }
  const focus=clamp((67-camera.fov)/35,0,1)
  const sway=onFoot()?.053:.026
  gear.position.set(-yawDrift*sway,offset*.26-tiltDrift*sway-(onFoot()?0:focus*.012),reduced()||medic()?0:flash*(onFoot()?.012:.002))
  gear.rotation.z=yawDrift*(unit.air?.17:onFoot()?.1:.032)
  sound.listener({x:unit.x,z:unit.z,zoom:0,halfWidth:10,rightX:-sin(heading),rightZ:cos(heading)})
 }
 function findTarget(){
  const sim=ctx.sim()
  let best=Infinity
  target=null
  for(const other of sim.units){
   if(other===unit||other.hp<=0)continue
   if(medic()){
    if(!wounded(other))continue
   }else if(engineer()?other.team!==unit.team||other.code.startsWith('I')||other.hp>=other.maxHp:other.team===unit.team)continue
   const dx=other.x-unit.x,dz=other.z-unit.z,range=hypot(dx,dz)
   if(range>78||!visible(other))continue
   const height=parts.get(other)?.height||1
   const middle=groundY(other)+(other.alt||0)+height*.52
   const deviation=atan2(dz,dx)-heading
   const yaw=Math.abs(atan2(sin(deviation),cos(deviation)))
   const horizontal=atan2(other.r,max(.01,range))+.026
   if(yaw>horizontal)continue
   const rise=middle-camera.position.y
   const vertical=atan2(height*.5,hypot(range,rise))+.028
   const score=hypot(yaw/horizontal,(atan2(rise,range)-pitch)/vertical)
   if(score>1.05)continue
   const reason=sim.directTarget(unit,other)
   const priority=score+range*.004+(reason?2:0)
   if(priority>=best)continue
   best=priority;target=other;issue=reason
  }
  if(!target)issue=''
 }
 function check(){
  if(!unit)return false
  const sim=ctx.sim()
  if(unit.hp<=0||!sim.units.includes(unit)){exit('Unit lost');return false}
  if(unit.team){exit('Unit switched sides');return false}
  const reason=sim.canDirect(unit)
  if(reason||sim.winner!==null){exit(reason);return false}
  return true
 }
 function input(dt){
  if(!check())return
  const turn=dt*(focused?.83:1.89)
  rotate(movement('ArrowRight','ArrowLeft')*turn,movement('ArrowUp','ArrowDown')*turn*.7)
  orient(dt);findTarget()
  const advance=movement('KeyW','KeyS'),side=movement('KeyD','KeyA')
  const norm=max(1,hypot(advance,side))
  const next={x:(advance*cos(heading)-side*sin(heading))/norm,z:(advance*sin(heading)+side*cos(heading))/norm,
   heading,pitch,target:target&&!issue?target.id:null,fire:firing()}
  elapsed+=dt
  const instant=!lastInput||next.fire!==lastInput.fire||next.target!==lastInput.target||advance!==lastInput.advance||side!==lastInput.side
  if(!instant&&elapsed<.09&&(elapsed<.035||next.heading===lastInput.heading&&next.pitch===lastInput.pitch))return
  const error=ctx.sim().direct(unit,next)
  if(error)return exit(error)
  elapsed=0;lastInput={...next,advance,side}
 }
 function draw(dt){
  if(!check())return
  orient(0);findTarget()
  const sim=ctx.sim(),cycle=el('pilotCycle')
  const def=sim.defs[unit.code],reach=window.unitReach(def,sim.players[unit.team])
  const cooldown=support()?unit.ability:unit.cooldown
  const ready=cooldown<=0
  el('pilotKeys').classList.toggle('compact',locked&&sim.time>=guideUntil)
  pulse.intensity=reduced()?0:flash*(onFoot()?.045:.017)
  const daylight=1-(sim.environment?.night||0)*.65
  keyLight.intensity=2.4*daylight
  interior.environmentIntensity=.52*daylight
  gear.userData.update?.({dt,time:sim.time,unit,focus:clamp((67-camera.fov)/35,0,1),flash,
   motion:!!unit.moving&&!focused&&!reduced(),walk,reduced:reduced(),heading,pitch,reach,
   speed:(parts.get(unit)?.pace||0)*def.speed,ready,patient:medic()?target:null})
  gear.updateWorldMatrix(true,true)
  const remaining=clamp(1-cooldown/max(.05,support()?.95:def.interval),0,1)
  cycle.style.strokeDasharray=remaining+' 1'
  cycle.style.opacity=ready?0:1
  const tint=target?issue?'#ffcc78':support()?'#84ffc0':'#ff9070':'#dcffff'
  el('pilotAim').style.color=tint
  const name=target?title(target.code,target)+' · '+Math.ceil(target.hp)+(medic()?' / '+target.maxHp:'')+' HP':''
  text('pilotTarget',name+(issue?'\n'+issue:''))
  const distance=target?max(0,hypot(target.x-unit.x,target.z-unit.z)-target.r).toFixed(1)+' / ':''
  text('pilotRange',(medic()?'Healing range ':engineer()?'Repair range ':'Range ')+distance+Number(reach.toFixed(2)))
  text('pilotAction',!ready?'Recovery · '+(Math.ceil(cooldown*10)/10).toFixed(1)+'s':
   medic()?(!target?'Aim at wounded infantry':issue?'Patient located':firing()?'Healing':'Ready to heal'):
   engineer()?'Repair link':!target?'Aim at a contact':issue?'Hold fire':firing()?'Firing':'Ready')
  text('pilotHealth',Math.ceil(unit.hp)+' / '+unit.maxHp+' HP')
  el('pilotLife').style.width=clamp(unit.hp/unit.maxHp*100,0,100)+'%'
  el('pilotLife').style.background=unit.hp<unit.maxHp*.3?'#ff8262':''
  el('pilotGuard').hidden=!unit.shield
  el('pilotShield').style.width=clamp(unit.shield/(unit.maxShield||window.supportRules.shieldHP)*100,0,100)+'%'
  const condition=unit.jammed?'Systems jammed':unit.shield?Math.ceil(unit.shield)+' shield':unit.pivoting?'Turning':
   unit.reversing?'Reversing':unit.air?'Airborne':unit.moving?'Moving':'Stationary'
  const skill=unit.ensnared>0?'Ensnared · '+Math.ceil(unit.ensnared)+'s':unit.code==='I7'?
   (unit.ensnareCooldown>0?'Ensnare in '+Math.ceil(unit.ensnareCooldown)+'s':'Auto-ensnare ready'):condition
  text('pilotCondition',sim.time<healedUntil?skill+' · + HP':skill)
  const strike=sim.players[1].descent
  const alarm=strike&&hypot(unit.x-strike.x,unit.z-strike.z)<=window.orbitalRules.radius+unit.r+4
  el('pilotWarning').hidden=!alarm
  if(alarm)text('pilotWarning','Evade orbital strike · '+max(0,strike.arrives-sim.time).toFixed(1)+'s')
  c.save()
  instruments()
  navigatorPanel(sim)
  c.restore()
  c.save()
  if(!reduced()&&damage){
   const edge=c.createRadialGradient(innerWidth/2,innerHeight/2,0,innerWidth/2,innerHeight/2,hypot(innerWidth,innerHeight)/2)
   edge.addColorStop(.4,'#ff3e2400');edge.addColorStop(1,'#ff502b')
   c.globalAlpha=damage*.65;c.fillStyle=edge;c.fillRect(0,0,innerWidth,innerHeight)
  }
  c.restore()
  damage=max(0,damage-dt*2.5);flash=max(0,flash-dt*6)
 }
 function event(type,from,to){
  if(!unit)return
  if(from===unit&&(type==='fire'||type==='repair'||type==='heal'))flash=1
  if(type==='heal'&&to===unit)healedUntil=ctx.sim().time+.86
  if(type==='hit'&&to===unit)damage=1
 }
 function instruments(){
  c.save()
  c.fillStyle='#dbfffb';c.strokeStyle='#c5f9fa';c.shadowColor='#04151d';c.shadowBlur=4
  c.font='600 12px Consolas,monospace';c.textAlign='center'
  const bearing=(heading*180/PI+450)%360
  const half=innerWidth*.5,wide=min(158,innerWidth*.13)
  if(innerWidth>740){
   c.save();c.translate(half,23)
   const backdrop=c.createLinearGradient(-wide,0,wide,0)
   backdrop.addColorStop(0,'#03151b00');backdrop.addColorStop(.28,'#03151b94')
   backdrop.addColorStop(.72,'#03151b94');backdrop.addColorStop(1,'#03151b00')
   c.fillStyle=backdrop;c.fillRect(-wide,-16,2*wide,35)
   c.fillStyle='#defafa'
   const cardinals=['N','NE','E','SE','S','SW','W','NW']
   for(let i=Math.ceil(bearing/5-8);i<=bearing/5+8;i++){
    const x=(i-bearing/5)*wide/8
    c.globalAlpha=min(1,2-2*Math.abs(x)/wide)
    c.fillRect(Math.round(x),6,1,i%3?4:9)
    if(i%9===0)c.fillText(cardinals[(i/9+8)%8],x,1)
   }
   c.globalAlpha=1
   c.fillStyle='#c6fb8a';c.beginPath();c.moveTo(0,11);c.lineTo(-4,18);c.lineTo(4,18);c.fill()
   c.fillStyle='#061720d9';c.fillRect(-21,20,42,19)
   c.fillStyle='#eaffff';c.fillText(String(Math.round(bearing)%360).padStart(3,'0')+'°',0,34)
   c.restore()
  }
  if(!onFoot()&&innerWidth>620&&innerHeight>450){
   const def=ctx.sim().defs[unit.code],speed=(parts.get(unit)?.pace||0)*def.speed
   const hull=(unit.angle*180/PI+450)%360
   const rail=(x,side,label,value,ticks)=>{
    c.save();c.translate(x,innerHeight*.46)
    c.fillStyle='#0210157d';c.fillRect(-25,-77,50,155)
    c.fillStyle='#cff9fd';c.fillText(label,0,-58)
    for(let i=Math.ceil(ticks-6);i<=ticks+6;i++){
     const width=i%3?5:11
     c.fillRect(side*24,Math.round((ticks-i)*9)+9,-side*width,1)
    }
    c.fillStyle='#05191fd6';c.fillRect(-25,-2,50,22)
    c.strokeRect(-25,-2,50,22)
    c.fillStyle='#dcfcff';c.fillText(value,0,13)
    c.restore()
   }
   const offset=max(62,innerWidth*.079)
   rail(offset,1,'SPD',speed.toFixed(1),speed)
   rail(innerWidth-offset,-1,unit.air?'ALT':'HULL',unit.air?unit.alt.toFixed(1):Math.round(hull)%360+'°',unit.air?unit.alt:hull/5)
  }
  c.restore()
 }
 function navigatorPanel(sim){
  const radius=clamp(innerHeight*.1,45,95)
  c.translate(innerWidth-radius-22,innerHeight-radius-22)
  c.fillStyle='#071c23cc';c.strokeStyle='#d9ffff77';c.lineWidth=1
  c.beginPath();c.arc(0,0,radius,0,tau);c.fill();c.stroke()
  c.beginPath();c.arc(0,0,radius*.52,0,tau);c.stroke()
  c.beginPath();c.moveTo(0,0);c.arc(0,0,radius,-PI/2-.74,-PI/2+.74);c.fillStyle='#8afffe28';c.fill()
  c.fillStyle='#d3ff95';c.beginPath();c.moveTo(0,-7);c.lineTo(5,6);c.lineTo(0,3);c.lineTo(-5,6);c.fill()
  c.rotate(-heading-PI/2)
  const scale=radius/36
  for(const other of sim.units){
   if(other===unit||other.hp<=0)continue
   const x=(other.x-unit.x)*scale,z=(other.z-unit.z)*scale
   if(hypot(x,z)>radius-4||!visible(other))continue
   if(medic()&&wounded(other)){
    c.fillStyle=other.hp<other.maxHp*.35?'#ffbf79':'#76ffca'
    c.fillRect(x-4.5,z-1.5,9,3)
    c.fillRect(x-1.5,z-4.5,3,9)
    continue
   }
   c.fillStyle=ctx.color(other);const size=other.building?5:3
   c.fillRect(x-size/2,z-size/2,size,size)
  }
  for(const site of sim.relays){
   const dx=site.x-unit.x,dz=site.z-unit.z,k=min(scale,(radius-6)/max(1,hypot(dx,dz)))
   c.strokeStyle=site.owner<0?'#ffd884':ctx.color({team:site.owner})
   c.strokeRect(dx*k-3,dz*k-3,6,6)
  }
  const strike=sim.players[1].descent
  if(strike){
   c.strokeStyle='#ff8463';c.lineWidth=2
   c.beginPath();c.arc(0,0,radius,0,tau);c.clip()
   c.beginPath();c.arc((strike.x-unit.x)*scale,(strike.z-unit.z)*scale,window.orbitalRules.radius*scale,0,tau)
   c.fillStyle='#ff764338';c.fill();c.stroke()
  }
 }
 function interiorModel(model,faction,code){
  let view=frames.get(model)
  if(view)frames.delete(model)
  else{
   const create=onFoot()?window.createPilotInfantry:window.createPilotCockpit
   view=create({T,code,faction,mergeGeometries:ctx.mergeGeometries})
   view.name=model
  }
  frames.set(model,view)
  if(frames.size>5){
   const [old,object]=frames.entries().next().value
   const resources=new Set()
   object.traverse(mesh=>{
    if(mesh.geometry)resources.add(mesh.geometry)
    for(const material of [].concat(mesh.material||[])){
     resources.add(material)
     for(const value of Object.values(material))if(value?.isTexture)resources.add(value)
    }
   })
   for(const resource of resources)resource.dispose()
   frames.delete(old)
  }
  return view
 }
 function renderInterior(renderer){
  const clear=renderer.autoClear
  renderer.autoClear=false
  renderer.clearDepth()
  renderer.render(interior,camera)
  renderer.autoClear=clear
 }
 function project(position,height){
  point.set(position.x,groundY(position)+(height||0),position.z).sub(camera.position)
  const distance=point.dot(look)
  if(distance<.08||distance>74)return null
  point.add(camera.position).project(camera)
  return {x:(1+point.x)*innerWidth*.5,y:(1-point.y)*innerHeight*.5,scale:camera.projectionMatrix.elements[5]*innerHeight*.5/distance}
 }
 function effect(f,t){
  if(reduced()&&f.kind==='sparks')return
  const start=project(f,f.y)
  if(f.kind==='orbital'||f.kind==='burst'||f.kind==='sparks'||f.kind==='smoke'||f.kind==='dust'){
   if(!start)return
   const size=f.r*start.scale
   if(size>1&&size<innerHeight*1.8)ctx.plumes.draw(f,start,size,t)
   return
  }
  if(!f.other?.profile)return
  const end=project(f.other,f.other.y)
  if(!end)return
  const tip=gear.userData.tip
  let source=start
  if(f.other.sourceId===unit.id&&tip){
   tip.getWorldPosition(point).project(camera)
   source={x:(1+point.x)*innerWidth*.5,y:(1-point.y)*innerHeight*.5}
  }else if(!start||start.scale>innerHeight*.5){
   if(f.other.sourceId!==unit.id)return
   source={x:innerWidth*.5,y:innerHeight*.75}
  }
  if(f.kind==='heal'){
   const scale=clamp(end.scale,16,44)
   ctx.tracers.draw(f,source,f.r*scale,t,end,scale)
   return
  }
  const beam=f.kind==='beam'||f.kind==='repair'
  const front=beam?1:min(1,t*1.32),back=beam?0:max(0,front-.22)
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=1-t
  c.strokeStyle=f.color;c.shadowColor=f.color;c.shadowBlur=7;c.lineWidth=beam?2.5:1.8
  c.beginPath()
  c.moveTo(source.x+(end.x-source.x)*back,source.y+(end.y-source.y)*back)
  c.lineTo(source.x+(end.x-source.x)*front,source.y+(end.y-source.y)*front);c.stroke();c.restore()
 }
 return {configure,enter,exit,input,draw,event,effect,project,camera,renderInterior,get active(){return !!unit},get unit(){return unit},
  get heading(){return heading},get pitch(){return pitch},get target(){return target}}
}
