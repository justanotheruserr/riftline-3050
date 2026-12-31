'use strict'
function createWarp(T,scene){
 const active=new Map(),wakes=new Set()
 const {sin,cos,PI}=Math
 const clamp=value=>Math.min(1,Math.max(0,value))
 const smooth=value=>clamp(value)**2*(3-2*clamp(value))
 const disk=new T.PlaneGeometry(2,2)
 const rimGeometry=new T.TorusGeometry(1,.021,8,96)
 const flowVertex=`
  varying vec2 local;
  void main(){
   local=position.xy*1.52;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
 const flowFragment=`
  uniform float phase,direction,energy,flare;
  varying vec2 local;
  void main(){
   float r=length(local);
   if(r>1.52)discard;
   float angle=atan(local.y,local.x+.00001);
   float spin=phase*direction;
   float spiral=angle+spin*.93+2.4*(1.-r);
   float eddy=.56*sin(spiral*5.+spin)+.29*sin(spiral*13.-3.*spin)+.15*sin(37.*spiral+7.*spin);
   float edge=r-1.+.018*eddy;
   float width=max(.012,.65*fwidth(r));
   float rim=exp(-abs(edge)/width);
   float glow=exp(-abs(edge)*10.);
   float wave=sin(angle*3.+spin*4.)*.5+.5;
   float arc=exp(-abs(edge-.082-.046*eddy)/width)*wave;
   float arc2=exp(-abs(edge+.11+.064*sin(spiral*4.))/width)*(1.-wave);
   float depth=log(max(.045,r));
   float lane=floor((angle/6.2831853+.5)*136.);
   float seed=fract(sin(lane*45.23)*1256.2);
   float run=fract(depth*.58-spin*(.73+seed)+seed*14.);
   float stars=pow(run,15.-flare*9.)*smoothstep(.48,.97,seed);
   float swirls=.5+.5*sin(depth*33.-spin*15.+eddy*4.+5.*angle);
   float inside=(1.-smoothstep(.94,1.,r))*smoothstep(.05,.55,r);
   vec3 color=vec3(.003,.006,.031);
   color+=inside*(vec3(.083,.029,.24)*swirls*swirls+vec3(.22,.73,1.)*stars*(.75+.6*flare));
   color+=vec3(.17,.071,.85)*glow*(.84+.45*eddy);
   color+=vec3(.04,.7,1.3)*(exp(-abs(edge)*27.)+arc+arc2*.55);
   color+=vec3(1.32,1.85,2.)*rim+vec3(.27,.6,1.)*flare*exp(-r*4.);
   float veil=gl_FrontFacing?.96:.34;
   float opacity=max(veil*(1.-smoothstep(.91,1.04,r)),max(glow*2.,arc));
   gl_FragColor=vec4(color,energy*min(1.,opacity));
   #include <colorspace_fragment>
  }`
 const rays=new T.BufferGeometry()
 const seeds=[]
 for(let index=0;index<84;index++){
  const angle=index*2.399963
  for(let end=0;end<2;end++)seeds.push(cos(angle),sin(angle),end)
 }
 rays.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
 const rayVertex=`
  uniform float phase,direction,radius,energy,flare;
  varying float brightness;
  void main(){
   float seed=fract(position.x*17.57+position.y*23.04);
   float age=fract(phase*(1.35+seed*1.6)+seed*14.);
   float path=direction>0.?age:1.-age;
   float reach=.11+.26*seed+flare*(1.03+seed);
   float tail=.04+flare*(.13+.21*seed);
   float distanceFromGate=mix(path*(1.-tail),path*(1.-tail)+tail,position.z);
   float width=radius*(.74+.32*seed+.13*distanceFromGate);
   vec3 point=vec3(position.xy*width,distanceFromGate*reach);
   brightness=energy*(.22+.78*flare)*sin(age*3.14159)*mix(.04,1.,direction>0.?position.z:1.-position.z);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
  }`
 const rayFragment=`
  varying float brightness;
  void main(){
   gl_FragColor=vec4(.24+.55*brightness,.72,1.,brightness);
  }`
 function createGate(entry){
  const uniforms={phase:{value:0},direction:{value:1},energy:{value:0},radius:{value:0},flare:{value:0}}
  const group=new T.Group(),size=entry.length
  group.name='WarpGate'
  const aperture=Math.max(entry.width*.66,entry.height*.88,size*.32)
  const mouth=new T.Mesh(disk,new T.ShaderMaterial({uniforms,vertexShader:flowVertex,fragmentShader:flowFragment,
   side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false}))
  mouth.material.forceSinglePass=true
  mouth.renderOrder=7
  const rim=new T.Mesh(rimGeometry,new T.MeshBasicMaterial({color:0x87efff,transparent:true,
   depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
  rim.renderOrder=8
  const streaks=new T.LineSegments(rays,new T.ShaderMaterial({uniforms,vertexShader:rayVertex,fragmentShader:rayFragment,
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
  streaks.scale.set(aperture,aperture,size*.5)
  streaks.frustumCulled=false
  streaks.renderOrder=9
  group.add(mouth,rim,streaks)
  scene.add(group)
  return {group,uniforms,mouth,rim,aperture,size,dispose(){
   scene.remove(group)
   for(const child of group.children)child.material.dispose()
  }}
 }
 function illuminate(gate,phase,direction,radius,energy,flare){
  const {uniforms,mouth,rim,aperture}=gate
  uniforms.phase.value=phase
  uniforms.direction.value=direction
  uniforms.energy.value=energy
  uniforms.radius.value=radius
  uniforms.flare.value=flare
  gate.group.visible=radius>.001&&energy>.001
  mouth.scale.setScalar(aperture*radius*1.52)
  rim.scale.setScalar(aperture*radius)
  rim.material.opacity=energy*(.72+.28*flare)
 }
 const blueprintVaryings='varying vec4 warpPoint; varying vec3 warpNormal;\n'
 const blueprintVertex=blueprintVaryings+`
  uniform mat4 warpFrame;
  uniform vec4 warpPlane;
  void warpSurface(vec3 localPosition,vec3 localNormal){
   vec4 world=modelMatrix*vec4(localPosition,1.);
   warpPoint=vec4((warpFrame*world).xyz,dot(warpPlane,world));
   warpNormal=normalMatrix*localNormal;
  }`
 const blueprintFragment=blueprintVaryings+`
  uniform vec2 warpScan;
  float draftingLines(vec3 coord){
   vec3 pixelWidth=max(fwidth(coord),vec3(.0001));
   vec3 edge=abs(fract(coord+.5)-.5)/pixelWidth;
   vec3 lines=(1.-smoothstep(vec3(.1),vec3(.98),edge))*smoothstep(vec3(.001),vec3(.02),pixelWidth);
   lines*=1.-smoothstep(vec3(.44),vec3(.95),pixelWidth);
   return max(lines.x,max(lines.y,lines.z));
  }
  vec3 schematic(){
   vec3 point=warpPoint.xyz;
   vec3 facing=normalize(warpNormal);
   float fresnel=pow(1.-min(1.,abs(facing.z)),2.);
   float lambert=.5+.5*dot(facing,vec3(.3,.8,.51));
   float traces=draftingLines(point*22.)*.57+draftingLines(point*5.5)*.69;
   float pulse=exp(-abs(point.x-warpScan.y)*34.);
   vec3 base=vec3(.003,.039,.125)+vec3(.009,.14,.27)*lambert;
   return base+vec3(.07,.62,1.)*(traces+.95*fresnel)+vec3(.75,1.2,1.55)*pulse;
  }`
 function phaseHull(entry,departing){
  const plane=new T.Plane(),materials=new Map(),meshes=[]
  const uniforms={warpPlane:{value:new T.Vector4()},warpFrame:{value:new T.Matrix4()},warpScan:{value:new T.Vector2()}}
  const scale=new T.Vector3().setScalar(entry.length)
  const origin=new T.Vector3()
  const projection=departing?null:entry.body.clone()
  let hologram
  if(projection){
   hologram=new T.ShaderMaterial({uniforms,transparent:true,toneMapped:false,
    vertexShader:blueprintVertex+`
     void main(){
      warpSurface(position,normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader:blueprintFragment+`
     void main(){
      gl_FragColor=vec4(schematic(),warpScan.x);
      #include <colorspace_fragment>
     }`})
   projection.name='WarpBlueprint'
   projection.traverse(mesh=>{
    if(!mesh.isMesh)return
    mesh.castShadow=mesh.receiveShadow=false
    mesh.material=hologram
    mesh.renderOrder=6
   })
   entry.root.add(projection)
  }
  function wrap(original){
   if(materials.has(original))return materials.get(original)
   const special=original.clone()
   special.clippingPlanes=[plane]
   special.clipShadows=true
   special.customProgramCacheKey=()=>original.customProgramCacheKey()+'-warp-'+departing
   special.onBeforeCompile=(shader,renderer)=>{
    original.onBeforeCompile.call(special,shader,renderer)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=blueprintVertex+'\n'+shader.vertexShader.replace('#include <project_vertex>',
     '#include <project_vertex>\nwarpSurface(transformed,normal);')
    const imprint=departing?'outgoingLight=mix(outgoingLight,schematic(),warpScan.x);':''
    shader.fragmentShader=blueprintFragment+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     ${imprint}
     outgoingLight+=vec3(.14,.85,1.8)*exp(-abs(warpPoint.w)*3.5)+vec3(2.)*exp(-abs(warpPoint.w)*14.);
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
   transit(normal,gatePosition,shift,level,sweep){
    const {root,body,centerX}=entry
    plane.setFromNormalAndCoplanarPoint(normal,gatePosition)
    uniforms.warpPlane.value.set(normal.x,normal.y,normal.z,plane.constant)
    origin.set(departing?shift:0,0,0).applyQuaternion(root.quaternion).add(root.position)
    uniforms.warpFrame.value.compose(origin,root.quaternion,scale).invert()
    uniforms.warpScan.value.set(level,sweep)
    body.position.x=centerX+shift/root.scale.x
    if(projection){
     projection.visible=level>.005
     projection.position.set(centerX,body.position.y,body.position.z)
     projection.quaternion.copy(body.quaternion)
    }
   },
   dispose(){
    entry.body.position.x=entry.centerX
    if(projection){
     entry.root.remove(projection)
     hologram.dispose()
    }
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
   gate.arrives=state.arrives
   wakes.add(gate)
  }else gate.dispose()
 }
 function update(sim,parts,reduced){
  const time=sim.time
  for(const [unit,state] of active){
   const departed=state.departing&&time+1e-8>=state.arrives
   if(departed||!unit.warp||parts.get(unit)!==state.entry||!state.entry.root.visible||unit.hp<=0||reduced)
    finish(unit,departed&&!reduced&&unit.hp>0)
  }
  for(const gate of wakes){
   const elapsed=time-gate.arrives
   if(elapsed>=.5||reduced){wakes.delete(gate);gate.dispose()}
   else illuminate(gate,window.warpRules.charge+elapsed,-1,1-smooth(elapsed/.5),1-smooth(elapsed/.46),1-smooth(elapsed/.29))
  }
  if(reduced)return
  for(const unit of sim.units){
   if(!unit.warp||unit.hp<=0)continue
   const entry=parts.get(unit)
   if(!entry?.root?.visible)continue
   const {arrives}=unit.warp
   const departing=time+1e-8<arrives
   if(!active.has(unit))active.set(unit,{entry,arrives,departing,gate:createGate(entry),hull:phaseHull(entry,departing)})
   const {gate,hull}=active.get(unit)
   const {root,length,height}=entry
   normal.set(departing?1:-1,0,0).applyQuaternion(root.quaternion)
   gate.group.rotation.y=root.rotation.y+(departing?PI/2:-PI/2)
   gate.group.position.copy(root.position).addScaledVector(normal,-.64*length)
   gate.group.position.y+=height*.5
   if(entry.field)entry.field.visible=false
   if(departing){
    const elapsed=window.warpRules.charge+time-arrives
    const jump=clamp((elapsed-1.12)/.46)
    const blueprint=smooth((elapsed-.32)/.45)
    hull.transit(normal,gate.group.position,-1.21*length*jump*jump,blueprint,1.22*clamp((elapsed-.4)/.87)-.61)
    illuminate(gate,elapsed,-1,smooth(elapsed/.55),smooth(elapsed/.26),smooth(jump*1.65))
   }else{
    const elapsed=time-arrives
    const jump=smooth((elapsed-.22)/.42)
    const blueprint=.92*smooth((elapsed-.055)/.11)*(1-smooth((elapsed-.29)/.29))
    hull.transit(normal,gate.group.position,1.21*length*(1-jump),blueprint,.6-1.2*clamp((elapsed-.025)/.35))
    const aperture=smooth(elapsed/.14)*(1-smooth((elapsed-.59)/.31))
    const flare=smooth(elapsed/.24)*(1-smooth((elapsed-.38)/.28))
    illuminate(gate,elapsed,1,aperture,1-smooth((elapsed-.64)/.26),flare)
   }
  }
 }
 function reset(){
  for(const unit of active.keys())finish(unit)
  for(const gate of wakes)gate.dispose()
  wakes.clear()
 }
 return {update,reset,get count(){return active.size+wakes.size}}
}
