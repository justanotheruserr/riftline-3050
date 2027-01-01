'use strict'
window.createLunara=function(T){
 const {PI,cos,sin,max,min}=Math
 const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
 function mount(template,entry){
  const body=template.clone(),copies=new Map(),skeletons=new Map(),bones={}
  function index(source,copy){
   copies.set(source,copy)
   for(let i=0;i<source.children.length;i++)index(source.children[i],copy.children[i])
  }
  index(template,body)
  body.updateMatrixWorld(true)
  for(const [source,node] of copies){
   if(node.isSkinnedMesh){
    const skin=source.skeleton
    if(!skeletons.has(skin))skeletons.set(skin,new T.Skeleton(skin.bones.map(bone=>copies.get(bone)),skin.boneInverses))
    node.bind(skeletons.get(skin),source.bindMatrix)
    node.frustumCulled=false
   }else if(node.isBone){
    const inverse=node.parent.getWorldQuaternion(new T.Quaternion()).invert()
    bones[node.name]={node,rest:node.quaternion.clone(),x:axisX.clone().applyQuaternion(inverse),
     y:axisY.clone().applyQuaternion(inverse),z:axisZ.clone().applyQuaternion(inverse)}
   }
  }
  body.rotation.y=-PI/2
  const hand=bones.RightHand?.node
  if(hand){
   const tip=new T.Object3D()
   tip.name='Fire_Moon'
   tip.position.y=.085
   hand.add(tip)
  }
  const turn=new T.Quaternion()
  function rotate(name,x=0,y=0,z=0){
   const joint=bones[name]
   if(!joint)return
   const q=joint.node.quaternion.copy(joint.rest)
   if(x)q.premultiply(turn.setFromAxisAngle(joint.x,x))
   if(y)q.premultiply(turn.setFromAxisAngle(joint.y,y))
   if(z)q.premultiply(turn.setFromAxisAngle(joint.z,z))
  }
  let cast=0
  entry.animateLunara=(time,dt,twist,reduced)=>{
   const walk=entry.walk,stride=entry.stride
   const active=entry.aim?.until>time||entry.castUntil>time
   cast+=((active?1:0)-cast)*(1-Math.exp(-dt*13))
   const idle=reduced?0:sin(time*2.7)*.027
   rotate('Spine1',walk*.079+idle*.37,twist*.64+walk*.067*sin(stride))
   rotate('Head',idle*.4,twist*.36,-idle*.5)
   for(const side of ['Left','Right']){
    const sign=side==='Left'?1:-1
    const step=sign*walk*cos(stride),bend=max(0,sign*sin(stride))*walk
    const reach=side==='Right'?cast:cast*.28
    rotate(side+'UpLeg',-.43*step-.25*bend)
    rotate(side+'Leg',.64*bend)
    rotate(side+'Foot',-.27*bend)
    rotate(side+'Arm',(.28*step+idle)*(1-reach)-1.13*reach,0,-.09*sign)
    rotate(side+'ForeArm',-.17-.23*reach)
    rotate(side+'Skirt1',-.28*step+.14*walk)
    rotate(side+'Skirt2',.14*bend+idle)
   }
   for(let index=1;index<=8;index++){
    const wave=reduced?0:sin(time*2.2-index*.45)
    rotate('Tail'+index,walk*.034+.018*wave,.042*wave)
    rotate('Braid'+index,walk*.018,.023*wave,.013*wave)
   }
  }
  entry.releaseLunara=()=>{for(const skin of skeletons.values())skin.dispose()}
  return body
 }
 function cast(c,start,end,t,r){
  const dx=end.x-start.x,dy=end.y-start.y
  const arc=min(78,Math.hypot(dx,dy)*.18)
  const head=min(1,t*2.9),fade=min(1,(1-t)*2.5)
  c.save()
  c.lineCap='round'
  c.globalCompositeOperation='lighter'
  for(const direction of [-1,1]){
   c.beginPath()
   for(let index=0;index<=32;index++){
    const u=head*index/32
    const offset=sin(u*PI)*(arc+direction*9*cos(u*PI*3-t*7))
    c.lineTo(start.x+dx*u,start.y+dy*u-offset)
   }
   c.strokeStyle=direction>0?'#ff74b6':'#ffce73'
   c.globalAlpha=.07*fade;c.lineWidth=3;c.stroke()
   c.globalAlpha=.36*fade;c.lineWidth=1;c.stroke()
  }
  if(head===1){
   c.translate(end.x,end.y)
   c.rotate(t*2)
   const radius=max(11,r)*(1.28-.54*t)
   c.globalAlpha=.32*fade
   for(let i=0;i<6;i++){
    c.rotate(PI/3)
    c.beginPath()
    c.ellipse(0,-radius*.5,radius*.16,radius*.5,0,0,2*PI)
    c.strokeStyle='#ff93c6';c.lineWidth=1;c.stroke()
   }
  }
  c.restore()
 }
 const lunarDisc=document.createElement('canvas')
 function surface(){
  if(lunarDisc.width===512)return lunarDisc
  lunarDisc.width=lunarDisc.height=512
  const pen=lunarDisc.getContext('2d')
  pen.beginPath();pen.arc(256,256,255,0,PI*2);pen.clip()
  const glow=pen.createRadialGradient(141,132,7,256,256,270)
  glow.addColorStop(0,'#fffdee');glow.addColorStop(.6,'#ffe7c5');glow.addColorStop(1,'#df97ac')
  pen.fillStyle=glow;pen.fillRect(0,0,512,512)
  let seed=67243
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<1200;i++){
   const x=512*random(),y=512*random(),radius=1+random()**4*(i<60?57:11)
   const band=pen.createRadialGradient(x,y,0,x,y,radius)
   band.addColorStop(0,'#49305824');band.addColorStop(.62,'#50264019')
   band.addColorStop(.86,'#fff9de40');band.addColorStop(1,'#ffc9dc00')
   pen.fillStyle=band;pen.fillRect(x-radius,y-radius,radius*2,radius*2)
  }
  return lunarDisc
 }
 function moon(c,f,t,project,scale,reduced,visible){
  const {targets}=f.other
  if(!f.other.known&&!targets.some(unit=>unit.hp>0&&visible(unit)))return
  const rise=reduced?1:1-(1-min(1,t*3))**3
  const center=project(f,f.y+rise*5.5)
  if(!center)return
  const radius=min(80,max(18,(center.scale||scale)*1.33))
  const fade=min(1,t*10,(1-t)*5)
  if(!center.scale)center.y-=max(0,radius*1.7-scale*2.8)
  if(!reduced){
   for(const victim of targets){
    if(victim.hp<=0||!visible(victim))continue
    const end=project(victim,(victim.alt||0)+.6)
    if(end)cast(c,center,end,max(0,(t-.12)/.88),min(55,max(12,victim.r*(end.scale||scale))))
   }
  }
  c.save()
  c.translate(center.x,center.y)
  const size=radius*(reduced?1:.18+rise*.82+.04*sin(t*18))
  c.scale(size,size)
  c.globalAlpha=fade
  const aura=c.createRadialGradient(0,0,.85,0,0,2.6)
  aura.addColorStop(0,'#ffcd8fef');aura.addColorStop(.24,'#ff69b975');aura.addColorStop(1,'#9a64ff00')
  c.fillStyle=aura;c.fillRect(-3,-3,6,6)
  c.drawImage(surface(),-1,-1,2,2)
  c.save()
  c.beginPath();c.arc(0,0,1,0,2*PI);c.clip()
  const phase=reduced?1.09:.38+1.78*sin(PI*t)**2
  c.beginPath();c.arc(phase*.83,-phase*.55,1.03,0,2*PI)
  c.fillStyle='#3c2158d9';c.fill()
  c.restore()
  c.lineWidth=1.4/radius
  c.strokeStyle='#fff5bf'
  c.beginPath();c.arc(0,0,1,0,2*PI);c.stroke()
  if(!reduced){
   c.rotate(t*2.5)
   for(let i=0;i<12;i++){
    c.rotate(PI/6)
    c.beginPath();c.arc(0,0,1.21,0,.39);c.stroke()
    const extension=i%3===0?.49:.16
    c.beginPath();c.moveTo(1.13,0);c.lineTo(1.26,.048);c.lineTo(1.26+extension,0);c.lineTo(1.26,-.048)
    c.fillStyle='#fff1ba';c.fill()
   }
   for(let i=0;i<38;i++){
    const age=(t+i*.61)%1,dist=1.15+age*1.5
    c.rotate(2.4)
    c.globalAlpha=fade*sin(age*PI)
    c.fillStyle=i%2?'#ffcc88':'#ff77bf'
    c.fillRect(dist,0,.056,.038)
   }
  }
  c.restore()
 }
 return {mount,moon}
}
