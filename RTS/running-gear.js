'use strict'
window.createRunningGear=function(T){
 const {sin,cos,abs,hypot,atan2,round,PI}=Math
 function design(id){
  const [faction,role]=id.split('-')
  if(faction==='AX')return
  const wheels=[],plates=new Map()
  let gauge,rollingRadius,pitch
  function axle(x,y,r){wheels.push({x,y,r})}
  function belt(center,path,interval,offsets){
   const chain=[]
   for(let i=0;i<path.length;i++){
    const [x,y]=path[i],[ex,ey]=path[(i+1)%path.length]
    const span=hypot(ex-x,ey-y),count=Math.max(1,round(span/interval))
    const angle=atan2(ey-y,ex-x)
    for(let index=0;index<count;index++){
     const fraction=(index+.5)/count
     chain.push({x:center+x+(ex-x)*fraction,y:y+(ey-y)*fraction,angle})
    }
   }
   pitch=interval
   for(let i=0;i<chain.length;i++){
    const at=chain[i],next=chain[(i+1)%chain.length]
    for(const inset of offsets){
     const x=at.x+inset*sin(at.angle),y=at.y-inset*cos(at.angle)
     plates.set(round(x*1000)*4096+round(y*1000),{at,next})
    }
   }
  }
  if(id==='US-01'){
   gauge=1.516
   rollingRadius=.192
   for(const [center,width] of [[-2.684,1.319],[-1.271,1.435],[1.229,1.453],[2.676,1.36]]){
    const edge=width*.5-.069
    for(let i=-1;i<=1;i++)axle(center+i*edge*.63,.295+.052*abs(i),edge*.306)
    belt(center,[[-edge+.286,.066],[edge-.286,.066],[edge-.127,.128],[edge,.322],[edge,.686],[edge-.168,.874],[-edge+.168,.874],[-edge,.686],[-edge,.322],[-edge+.127,.128]],.194,[0,.051,.061])
   }
  }else if(id==='US-02'){
   gauge=.99
   rollingRadius=.225
   const edge=2.367*.5-.08
   for(const center of [-1.445,1.445]){
    for(let i=-1;i<=1;i++)axle(center+i*.7315,.37,.225)
    belt(center,[[-edge+.26,.077],[edge-.26,.077],[edge,.34],[edge-.05,.592],[.21,.979],[-.21,.979],[-edge+.05,.592],[-edge,.34]],.22,[0,.052,.064])
   }
  }else if(role==='03'||['RU-01','RU-02','CN-01','RU-06'].includes(id)){
   const [span,width,count]=({'RU-01':[6.8,1.86,8],'RU-02':[5.19,1.39,6],'CN-01':[6.44,1.815,8],'RU-06':[7.404,1.444,8]})[id]||[7.18,1.785,8]
   const length=span-.055,edge=length*.5-.08
   gauge=width-.423
   rollingRadius=Math.min(.317,(length-1.3)/(count-1)*.483)
   for(let i=0;i<count;i++)axle((i/(count-1)-.5)*(length-1.32),.145+rollingRadius,rollingRadius)
   belt(0,[[-edge+.44,.077],[edge-.44,.077],[edge-.063,.371],[edge,.626],[edge-.088,.824],[edge-.27,.936],[-edge+.27,.936],[-edge+.09,.824],[-edge,.617],[-edge+.068,.361]],.22,[0,.052,.064])
  }else if((role==='04'||role==='06')&&id!=='CN-04'){
   gauge=faction==='JP'?1.334:1.242
   rollingRadius=.687
   const centers=faction==='JP'?[-2.156,.257,1.962]:id==='US-04'?[-2.139,.464,2.366]:[-2.459,-.899,1.036,2.569]
   for(const x of centers)axle(x,.687,.704)
  }else return
  return {wheels,plates,gauge,rollingRadius,pitch}
 }

 function islands(geometry){
  const pos=geometry.attributes.position,index=geometry.index
  const count=pos.count,links=new Int32Array(count)
  const weld=new Map()
  for(let i=0;i<count;i++){
   const x=round(pos.getX(i)*10000),y=round(pos.getY(i)*10000),z=round(pos.getZ(i)*10000)
   const key=(x*65536+y)*65536+z
   links[i]=weld.get(key)??i
   weld.set(key,links[i])
  }
  function root(i){
   while(i!==links[i])i=links[i]=links[links[i]]
   return i
  }
  const elements=index?.array
  for(let i=0;i<(elements?.length??count);i+=3){
   const first=root(elements?elements[i]:i)
   links[root(elements?elements[i+1]:i+1)]=first
   links[root(elements?elements[i+2]:i+2)]=first
  }
  const pieces=new Map()
  for(let i=0;i<count;i++){
   const key=root(i)
   if(!pieces.has(key))pieces.set(key,[])
   pieces.get(key).push(i)
  }
  return pieces.values()
 }



 function bind(mesh,rig){
  const geo=mesh.geometry,pos=geo.attributes.position,normal=geo.attributes.normal
  const channels=new Map()
  function channel(name){
   if(!channels.has(name))channels.set(name,{position:new Float32Array(pos.count*3),normal:new Float32Array(pos.count*3)})
   return channels.get(name)
  }
  for(const indices of islands(geo)){
   let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
   for(const i of indices){
    const x=pos.getX(i),y=pos.getY(i)
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.max(top,y);bottom=Math.min(bottom,y)
   }
   const z=pos.getZ(indices[0]),x=(left+right)/2,y=(bottom+top)/2
   if(bottom>1.4||abs(z)<.42)continue
   const side=z<0?'left':'right'
   const plate=rig.plates.get(round(x*1000)*4096+round(y*1000))
   if(plate){
    const target=channel(side+'Belt')
    const {at,next}=plate
    const angle=next.angle-at.angle
    const a=cos(angle)-1,b=sin(angle)
    for(const attr of ['position','normal']){
     const source=geo.attributes[attr],delta=target[attr],point=attr==='position'
     for(const i of indices){
      const dx=source.getX(i)-(point?at.x:0),dy=source.getY(i)-(point?at.y:0)
      delta[i*3]=a*dx-b*dy+(point?next.x-at.x:0)
      delta[i*3+1]=b*dx+a*dy+(point?next.y-at.y:0)
     }
    }
    continue
   }
   const wheel=rig.wheels.find(candidate=>{
    if(abs(candidate.x-x)>candidate.r||abs(candidate.y-y)>candidate.r)return false
    if(rig.pitch&&abs(z)<rig.gauge+.13)return false
    return indices.every(i=>hypot(pos.getX(i)-candidate.x,pos.getY(i)-candidate.y)<candidate.r+.001)
   })
   if(!wheel)continue
   const sine=channel(side+'Sin'),cosine=channel(side+'Cos')
   for(const attr of ['position','normal']){
    const source=geo.attributes[attr],point=attr==='position'
    for(const i of indices){
     const dx=source.getX(i)-(point?wheel.x:0),dy=source.getY(i)-(point?wheel.y:0)
     sine[attr][i*3]=-dy;sine[attr][i*3+1]=dx
     cosine[attr][i*3]=dx;cosine[attr][i*3+1]=dy
    }
   }
  }
  if(!channels.size)return
  geo.morphTargetsRelative=true
  for(const attr of ['position','normal']){
   geo.morphAttributes[attr]=Array.from(channels,([name,channel])=>{
    const attribute=new T.BufferAttribute(channel[attr],3)
    attribute.name=name
    return attribute
   })
  }
  mesh.updateMorphTargets()
  mesh.userData.runningGear=true
 }

 function prepare(model,id){
  const rig=design(id)
  if(!rig)return
  const body=model.getObjectByName('Body')
  if(!body)return
  body.traverse(mesh=>{
   if(mesh.isMesh&&!/glow|glass|red|white|accent/.test(mesh.material.name))bind(mesh,rig)
  })
  const {gauge,rollingRadius,pitch}=rig
  model.userData.drive={gauge,rollingRadius,pitch}
 }
 function attach(entry){
  const spec=entry.body.userData.drive
  if(!spec)return
  const meshes=[]
  entry.body.traverse(mesh=>{if(mesh.userData.runningGear)meshes.push(mesh)})
  entry.drive={...spec,meshes,left:0,right:0}
 }
 function roll(entry,unit,dx,dz){
  const drive=entry.drive
  if(!drive)return
  const delta=unit.angle-(drive.heading??unit.angle)
  drive.heading=unit.angle
  const distance=(cos(unit.angle)*dx+sin(unit.angle)*dz)/entry.root.scale.x
  const corner=atan2(sin(delta),cos(delta))*drive.gauge
  if(abs(distance)+abs(corner)<1e-7)return
  drive.left+=distance-corner
  drive.right+=distance+corner
  if(!entry.root.visible)return
  for(const side of ['left','right']){
   const phase=drive[side]/drive.rollingRadius
   const belt=drive.pitch?drive[side]/drive.pitch:0
   const sine=sin(phase),cosine=cos(phase)-1
   for(const mesh of drive.meshes){
    const keys=mesh.morphTargetDictionary,weights=mesh.morphTargetInfluences
    if(keys[side+'Sin']!==undefined){
     weights[keys[side+'Sin']]=sine
     weights[keys[side+'Cos']]=cosine
    }
    if(keys[side+'Belt']!==undefined)weights[keys[side+'Belt']]=belt-Math.floor(belt)
   }
  }
 }
 return {prepare,attach,roll}
}

