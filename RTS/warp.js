'use strict'
function createWarp(T,scene){
 const active=new Map(),wakes=new Set()
 const {sin,cos,PI}=Math
 const clamp=value=>Math.min(1,Math.max(0,value))
 const smooth=value=>clamp(value)**2*(3-2*clamp(value))
 const disk=new T.PlaneGeometry(2,2)
 const flowVertex=`
  varying vec2 local;
  void main(){
   local=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
 const flowFragment=`
  uniform float phase, direction, energy, radius, flare;
  varying vec2 local;
  void main(){
   float r=length(local);
   if(r>1.)discard;
   float angle=atan(local.y,local.x+.00001);
   float spin=direction*phase;
   float spiral=angle+spin*2.-r*4.;
   float eddy=sin(spiral*5.+r*9.)*.55+sin(spiral*11.+spin*3.)*.3+sin(29.*angle+spin*7.-r*45.)*.15;
   float delta=r-radius+.031*eddy;
   float band=exp(-abs(delta)*35.);
   float core=exp(-abs(delta)*145.);
   float orbit=exp(-abs(delta-.073+.023*sin(spiral*3.))*120.)*(.45+.42*sin(spiral*4.));
   float fibers=pow(max(0.,.5+.5*sin(r*92.+eddy*6.+angle*4.+spin*16.)),5.);
   float halo=exp(-abs(delta)*7.);
   float pool=1.-smoothstep(.0,radius+.002,r);
   vec3 color=vec3(.24,.067,.88)*halo*(.68+.23*eddy);
   color+=vec3(.08,.55,1.)*(band+orbit+fibers*halo*.78);
   color+=vec3(.74,.98,1.)*core*1.55;
   color+=vec3(.04,.22,.58)*pool*fibers;
   color+=vec3(.44,.78,1.)*exp(-6.*r)*flare*3.;
   gl_FragColor=vec4(color,energy*(1.-smoothstep(.85,1.,r)));
  }`
 const flareFragment=`
  uniform float energy,flare;
  varying vec2 local;
  void main(){
   float r=length(local);
   float streak=exp(-abs(local.y)*62.)*pow(max(0.,1.-abs(local.x)),2.);
   float core=exp(-18.*r);
   vec3 tint=mix(vec3(.26,.43,1.),vec3(.6,1.,1.),flare);
   gl_FragColor=vec4(tint*(core*4.+streak*1.7+exp(-6.*r)*.48),energy*(.27+.73*flare));
  }`
 function panel(uniforms,fragmentShader){
  const material=new T.ShaderMaterial({uniforms,vertexShader:flowVertex,fragmentShader,
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false})
  material.forceSinglePass=true
  const mesh=new T.Mesh(disk,material)
  mesh.renderOrder=7
  return mesh
 }
 function createGate(entry){
  const uniforms={phase:{value:0},direction:{value:1},energy:{value:0},radius:{value:0},flare:{value:0}}
  const group=new T.Group(),ring=panel(uniforms,flowFragment),flash=panel(uniforms,flareFragment)
  const size=Math.max(entry.length,entry.width)
  ring.rotation.x=-PI/2
  ring.scale.setScalar(size*.98)
  flash.onBeforeRender=(_,__,camera)=>flash.quaternion.copy(camera.quaternion)
  const dots=new T.BufferGeometry(),count=66
  const coords=new T.BufferAttribute(new Float32Array(count*6),3)
  dots.setAttribute('position',coords)
  const streaks=new T.LineSegments(dots,new T.LineBasicMaterial({transparent:true,blending:T.AdditiveBlending,
   color:0x84dfff,depthWrite:false}))
  streaks.frustumCulled=false
  streaks.renderOrder=8
  group.add(ring,flash,streaks)
  scene.add(group)
  return {group,uniforms,flash,coords,count,streaks,size,dispose(){
   scene.remove(group)
   dots.dispose()
   for(const child of group.children)child.material.dispose()
  }}
 }
 function illuminate(gate,phase,direction,radius,energy,flare){
  const {uniforms,flash,coords,streaks,count,size}=gate
  uniforms.phase.value=phase
  uniforms.direction.value=direction
  uniforms.energy.value=energy
  uniforms.radius.value=radius
  uniforms.flare.value=flare
  flash.scale.set(size*(.6+.76*flare),size*.32,size)
  streaks.material.opacity=energy*(.35+.46*flare)
  for(let index=0;index<count;index++){
   const t=(index*.618034+phase*(.79+.11*(index%5)))%1
   const spread=direction<0?1-t:t
   const distance=.04+spread*.91
   const angle=index*2.4+direction*spread*.31
   const vertical=sin(index*81.91)*.34
   const length=sin(t*PI)*(.026+flare*.14)
   for(let end=0;end<2;end++){
    const width=(distance+end*length)*size
    coords.setXYZ(index*2+end,cos(angle)*width,vertical*width,sin(angle)*width)
   }
  }
  coords.needsUpdate=true
 }
 function phaseHull(entry){
  const plane=new T.Plane(),edge={value:new T.Vector4()},materials=new Map(),meshes=[]
  function wrap(original){
   if(materials.has(original))return materials.get(original)
   const special=original.clone()
   special.clippingPlanes=[plane]
   special.clipShadows=true
   special.customProgramCacheKey=()=>original.customProgramCacheKey()+'-warp'
   special.onBeforeCompile=(shader,renderer)=>{
    original.onBeforeCompile.call(special,shader,renderer)
    shader.uniforms.warpPlane=edge
    shader.vertexShader='uniform vec4 warpPlane; varying float rimDistance;\n'+shader.vertexShader.replace('#include <project_vertex>',
     '#include <project_vertex>\nrimDistance=dot(warpPlane,modelMatrix*vec4(transformed,1.));')
    shader.fragmentShader='varying float rimDistance;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     outgoingLight+=vec3(.14,.85,1.8)*exp(-abs(rimDistance)*3.5)+vec3(2.)*exp(-abs(rimDistance)*14.);
     #include <opaque_fragment>`)
   }
   materials.set(original,special)
   return special
  }
  entry.body.traverse(mesh=>{
   if(!mesh.isMesh)return
   const {material}=mesh
   meshes.push({mesh,material})
   mesh.material=Array.isArray(material)?material.map(wrap):wrap(material)
  })
  return {
   slice(normal,offset){
    plane.normal.copy(normal)
    plane.constant=offset-normal.dot(entry.root.position)
    edge.value.set(normal.x,normal.y,normal.z,plane.constant)
   },
   dispose(){
    for(const {mesh,material} of meshes)mesh.material=material
    for(const material of materials.values())material.dispose()
   }
  }
 }
 const normal=new T.Vector3()
 function finish(unit,wake=false){
  const state=active.get(unit)
  if(!state)return
  active.delete(unit)
  const {gate,entry,hull}=state
  hull.dispose()
  if(entry.field)entry.field.visible=unit.shield>0
  if(wake){
   gate.flash.position.set(0,0,0)
   gate.arrives=state.arrives
   wakes.add(gate)
  }else gate.dispose()
 }
 function update(sim,parts,reduced){
  const time=sim.time
  for(const [unit,state] of active){
   const departed=state.departing&&time+1e-8>=state.arrives
   if(departed||!unit.warp||!parts.has(unit)||!state.entry.root.visible||unit.hp<=0||reduced)
    finish(unit,departed&&!reduced&&unit.hp>0)
  }
  for(const gate of wakes){
   const t=clamp((time-gate.arrives)/.65)
   if(t>=1||reduced){wakes.delete(gate);gate.dispose()}
   else illuminate(gate,t,1,.08+.78*Math.sqrt(t),1-smooth(t),1-smooth(t*1.85))
  }
  if(reduced)return
  for(const unit of sim.units){
   if(!unit.warp||unit.hp<=0)continue
   const entry=parts.get(unit)
   if(!entry?.root?.visible)continue
   const {arrives}=unit.warp
   const departing=time+1e-8<arrives
   if(!active.has(unit))active.set(unit,{entry,arrives,departing,gate:createGate(entry),hull:phaseHull(entry)})
   const {gate,hull}=active.get(unit)
   const t=clamp(departing?1+(time-arrives)/window.warpRules.charge:(time-arrives)/window.warpRules.recovery)
   const sweep=departing?smooth((t-.34)/.64):1-smooth(t/.81)
   const offset=(.5-sweep)*gate.size*1.1
   normal.set(departing?1:-1,0,0).applyQuaternion(entry.root.quaternion)
   hull.slice(normal,offset)
   if(entry.field)entry.field.visible=false
   gate.group.position.copy(entry.root.position)
   gate.group.position.y+=entry.height*.45
   gate.flash.position.copy(normal).multiplyScalar(-offset)
   gate.flash.position.y+=entry.height*.38
   const radius=departing?.64-.53*smooth((t-.32)/.68):.11+.64*Math.sqrt(t)
   const flare=departing?smooth((t-.6)/.39):1-smooth(t/.73)
   illuminate(gate,t,departing?-1:1,radius,departing?smooth(t*3):1-smooth((t-.43)/.57),flare)
  }
 }
 function reset(){
  for(const unit of active.keys())finish(unit)
  for(const gate of wakes)gate.dispose()
  wakes.clear()
 }
 return {update,reset,get count(){return active.size+wakes.size}}
}
