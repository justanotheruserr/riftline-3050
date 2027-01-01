'use strict'
window.createVapor=function(T,scene,elevation=()=>0){
 const {abs,cos,sin,PI,min,max,ceil,hypot,exp,sqrt}=Math
 let seed=31761
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 function noiseAtlas(){
  const side=256,rgba=new Uint8Array(side*side*4)
  const fade=t=>t*t*(3-2*t)
  for(let channel=0;channel<4;channel++){
   const field=new Float32Array(side*side)
   for(let cells=4;cells<=128;cells*=2){
    const values=Float32Array.from({length:cells*cells},()=>random()-.5)
    const weight=(4/cells)**(channel===3?.38:.69)
    for(let y=0;y<side;y++){
     const v=y*cells/side,top=(v|0)*cells,bottom=(top+cells)%values.length
     const fy=fade(v-(v|0))
     for(let x=0;x<side;x++){
      const u=x*cells/side,left=u|0,right=(left+1)%cells,fx=fade(u-left)
      const a=values[top+left]*(1-fx)+values[top+right]*fx
      const b=values[bottom+left]*(1-fx)+values[bottom+right]*fx
      field[y*side+x]+=weight*((a*(1-fy)+b*fy))
     }
    }
   }
   for(let i=0;i<field.length;i++)rgba[4*i+channel]=min(255,max(0,128+field[i]*(channel===3?123:184)))
  }
  const map=new T.DataTexture(rgba,side,side)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
 }
 const capacity=2048,geometry=new T.InstancedBufferGeometry()
 geometry.setIndex([0,1,2,2,3,0])
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 function attribute(name){
  const data=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  data.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute(name,data)
  return data
 }
 const center=attribute('centerRadius'),params=attribute('flow'),light=attribute('pigment')
 const material=new T.ShaderMaterial({
  transparent:true,depthTest:true,depthWrite:false,
  uniforms:{clouds:{value:noiseAtlas()}},
  vertexShader:`
   attribute vec4 centerRadius, flow, pigment;
   varying vec2 local;
   varying vec4 current, tint;
   void main(){
    local=position.xy;
    current=flow;
    tint=pigment;
    vec4 p=modelViewMatrix*vec4(centerRadius.xyz,1.);
    p.xy+=local*centerRadius.w;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform sampler2D clouds;
   varying vec2 local;
   varying vec4 current, tint;
   void main(){
    float time=current.z;
    vec2 base=current.xy;
    vec2 uv=base+local*.36;
    vec2 wind=vec2(-.095,.069)*time;
    vec2 swirl=texture2D(clouds,uv+wind).rg-.5;
    vec2 plume=local+swirl*.53;
    vec2 p=base+plume*.32+wind;
    vec4 folds=texture2D(clouds,p);
    vec4 fine=texture2D(clouds,p*2.75-wind*2.+folds.rg*.14);
    float edge=1.-smoothstep(.56,1.,dot(local,local));
    float body=.60-dot(plume,plume)+.52*(folds.b-.5)+.32*(fine.a-.5);
    float alpha=current.w*edge*smoothstep(-.16,.65,body)*(.43+.58*folds.b+.38*fine.b);
    float scatter=texture2D(clouds,p+vec2(-.058,.032)).b;
    float shading=clamp(.48+dot(plume,vec2(-.23,.17))+.64*(folds.b-scatter)+.31*(fine.b-.5),0.,1.);
    vec3 color=tint.rgb*mix(.32,1.48,shading);
    color+=tint.w*vec3(1.16,.38,.08)*max(0.,body+.16);
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
   }`
 })
 const batch=new T.Mesh(geometry,material)
 batch.name='Windblown vapor';batch.frustumCulled=false;batch.visible=false
 batch.renderOrder=3
 scene.add(batch)
 const pool=Array.from({length:capacity},()=>({})),active=[]
 let cursor=0
 function add(x,y,z,delay,duration,radius,strength,dx,dy,dz,angle,heat,tint){
  const particle=pool[cursor]
  cursor=(cursor+1)%capacity
  if(!particle.active){particle.active=true;active.push(particle)}
  Object.assign(particle,{x,y,z,age:-delay,duration,radius,strength,dx,dy,dz,angle,heat,tint,u:random(),v:random()})
 }
 const colors={grass:[.56,.54,.50],snow:[.55,.60,.65],desert:[.66,.56,.44]}
 const exhaust=[.74,.73,.71]
 function emit(kind,origin,destination,life,size=1,theme='grass',detail=1){
  if(kind!=='rocket'&&kind!=='shot')return
  const rocket=kind==='rocket',lightShot=!rocket&&size<.8
  const {x,y,z}=origin,dx=destination.x-x,dy=destination.y-y,dz=destination.z-z
  const distance=hypot(dx,dz),lift=rocket?min(destination.profile?.arc??3.95,distance*(destination.profile?.rise??.30)):0
  const length=max(.001,hypot(distance,dy+lift*PI)),dirX=dx/length,dirY=(dy+lift*PI)/length,dirZ=dz/length
  const count=Math.ceil((lightShot?2:rocket?7:size>1.2?10:4)*detail)
  const phase=random()*PI*2
  for(let i=0;i<count;i++){
   const angle=phase+i*2.4
   const reach=size*(.21+random()*.85),side=size*cos(angle)*(.25+random()*.29)
   const duration=(lightShot?.46:rocket?1.38:min(1.78,size*1.05))*(.68+.42*random())
   const opacity=(lightShot?.14:rocket?.30:size>1.2?.32:.23)*(.72+random()*.42)/sqrt(detail)
   add(x,y,z,.036*i/count,duration,size*(.56+random()*.44),opacity,
    dirX*reach-dirZ*side,dirY*reach+size*(.2+.23*sin(angle)),dirZ*reach+dirX*side,
    angle,.56,colors[theme]||colors.grass)
  }
  if(!rocket)return
  const density=max(.56,detail)
  const steps=max(4,ceil(min(104,hypot(distance,dy,lift*2)/.34)*density))
  for(let i=0;i<steps;i++){
   const u=(i+.12*random())/steps
   const angle=phase+u*16+random()*.85
   const radius=(.52+.18*random())*(.86+.14*size)/sqrt(density)
   const duration=1.44+random()*.47
   add(x+dx*u,y+dy*u+sin(PI*u)*lift,z+dz*u,u*life*.6,duration,radius,.52+random()*.21,
    .11*cos(angle),.08+.06*cos(angle*1.2),.11*sin(angle),angle,.86,exhaust)
  }
 }
 function update(dt){
  let drawn=0,live=0
  for(const particle of active){
   const a=particle.age
   if(a>=particle.duration){particle.active=false;continue}
   active[live++]=particle
   particle.age+=dt
   if(a<0)continue
   const t=a/particle.duration
   const opacity=particle.strength*(1-t)**1.62
   if(opacity<.012)continue
   const radius=particle.radius*(.39+sqrt(t)*1.47)
   const swell=1-exp(-a*9),angle=particle.angle+1.79*a
   const eddy=t*particle.radius*.72
   const drift=a*(1-.79*exp(-a*2.25))
   const x=particle.x+particle.dx*swell+drift*.93+cos(angle)*eddy
   const y=particle.y+particle.dy*swell+a*.52+sin(angle*1.2)*eddy*.6
   const z=particle.z+particle.dz*swell-drift*.34+sin(angle)*eddy
   center.setXYZW(drawn,x,max(elevation(x,z)+radius*.31,y),z,radius)
   params.setXYZW(drawn,particle.u,particle.v,a,opacity)
   const rgb=particle.tint
   light.setXYZW(drawn,rgb[0],rgb[1],rgb[2],particle.heat*exp(-a*22))
   drawn++
  }
  active.length=live;geometry.instanceCount=drawn;batch.visible=drawn>0
  if(drawn)for(const data of [center,params,light]){
   data.clearUpdateRanges();data.addUpdateRange(0,drawn*4);data.needsUpdate=true
  }
 }
 function reset(){
  for(const particle of active)particle.active=false
  active.length=cursor=geometry.instanceCount=0;batch.visible=false
 }
 return {emit,update,reset}
}
