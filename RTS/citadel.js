'use strict'
window.createCitadel=function(T,scene,ctx,elevation,finish,footprint){
 const {PI,sin,cos,min,max,hypot}=Math,tau=2*PI
 const {radius,descent}=window.citadelRules
 const clamp=value=>min(1,max(0,value))
 const smooth=value=>clamp(value)**2*(3-2*clamp(value))
 const domes=new Map()
 const beamVertex=`
  varying vec2 vUv;
  void main(){
   vUv=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
 const beamFragment=`
  varying vec2 vUv;
  uniform float gain;
  void main(){
   float pulse=.7+.3*sin(vUv.y*23.+vUv.x*37.);
   float intensity=pow(1.-vUv.y,1.8);
   gl_FragColor=vec4(mix(vec3(.14,.44,.67),vec3(1.8,2.7,3.),intensity),gain*pulse*intensity);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 const shellVertex=`
  attribute float floorY;
  uniform float opening;
  varying vec3 surface;
  varying float lift;
  void main(){
   surface=position;
   lift=position.y-floorY;
   surface.y=floorY+lift*opening;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
  }`
 const shellFragment=`
  uniform vec3 tint;
  uniform float elapsed,opening,strength,opacity,radius;
  uniform vec4 impacts[4];
  varying vec3 surface;
  varying float lift;
  float honeycomb(vec2 point){
   vec2 size=vec2(1.732051,1.);
   vec2 a=mod(point,size)-size*.5;
   vec2 b=mod(point+size*.5,size)-size*.5;
   vec2 p=abs(dot(a,a)<dot(b,b)?a:b);
   float d=.5-max(dot(p,vec2(.866025,.5)),p.y);
   float width=max(.009,fwidth(d));
   return (1.-smoothstep(.0,width+.008,d))*(1.-smoothstep(.065,.2,width));
  }
  void main(){
   float radial=length(surface.xz)/radius;
   if(radial>opening+.005)discard;
   float sweep=exp(-abs(radial-opening)*85.);
   float rim=exp(-max(lift,0.)*.82);
   float angle=atan(surface.z,surface.x);
   float notches=smoothstep(.35,.7,cos(angle*72.));
   float fringe=exp(-abs(lift-1.45)*12.)*(.22+.78*notches);
   float cells=honeycomb(surface.xz/2.45);
   float wave=.5+.5*cos(elapsed*1.65-lift*.86);
   float glow=0.;
   for(int i=0;i<4;i++){
    float age=elapsed-impacts[i].w;
    if(age<0.||age>.94)continue;
    float delta=distance(surface,impacts[i].xyz);
    float ring=exp(-abs(delta-age*12.)*2.3);
    float flare=exp(-delta*.57-age*4.);
    glow+=(ring*.65+flare*3.)*(1.+cells*1.5)*(1.-age/.94);
   }
   float edge=clamp(rim*.5+fringe*.8+sweep*.78,0.,1.);
   float body=.037+.052*radial*radial+.011*wave;
   float wire=cells*(.085+.09*radial+.023*wave);
   float alpha=clamp((body+wire+edge+glow)*opacity,0.,.86);
   vec3 base=mix(tint,vec3(1.,.34,.11),max(0.,.28-strength)*1.55);
   vec3 light=base*(.56+edge*1.45+glow)+vec3(.4,.66,.71)*(glow+edge*.24);
   gl_FragColor=vec4(light,alpha);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 function shell(site,tint){
  const geometry=new T.SphereGeometry(radius,112,32,0,tau,0,PI*.5)
  const points=geometry.attributes.position,ground=new Float32Array(points.count)
  const base=elevation(site.x,site.z)
  for(let i=0;i<points.count;i++){
   const x=points.getX(i),z=points.getZ(i),y=points.getY(i)
   ground[i]=elevation(site.x+x,site.z+z)-base
   points.setY(i,ground[i]+(y<.01?-.85:y*.51+.24))
  }
  geometry.setAttribute('floorY',new T.BufferAttribute(ground,1))
  geometry.computeBoundingSphere()
  const uniforms={radius:{value:radius},tint:{value:new T.Color(tint)},elapsed:{value:0},
   opening:{value:0},strength:{value:1},opacity:{value:1},
   impacts:{value:Array.from({length:4},()=>new T.Vector4(0,0,0,-100))}}
  const material=new T.ShaderMaterial({uniforms,vertexShader:shellVertex,fragmentShader:shellFragment,
   depthWrite:false,transparent:true,side:T.DoubleSide})
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.renderOrder=4
  return mesh
 }
 function projector(tint){
  const frame=new T.Group(),legs=[],mounts=[],nozzles=[]
  const steel=new T.MeshStandardMaterial({name:'metal',color:0x94a5ac,metalness:.76,roughness:.32})
  const armor=new T.MeshStandardMaterial({name:'shade',color:0x394852,metalness:.63,roughness:.44})
  const copper=new T.MeshStandardMaterial({name:'accent',color:0xcf904b,metalness:.73,roughness:.34})
  const blue=new T.MeshStandardMaterial({name:'glow',color:0x153c40,emissive:tint,emissiveIntensity:6.5})
  function add(parent,geometry,material,x,y,z){
   const mesh=new T.Mesh(geometry,material)
   mesh.position.set(x,y,z)
   mesh.castShadow=mesh.receiveShadow=material.isMeshStandardMaterial===true
   parent.add(mesh)
   return mesh
  }
  const cylinder=(parent,material,lower,upper,h,y,x=0)=>add(parent,new T.CylinderGeometry(upper,lower,h,12),material,x,y,0)
  cylinder(frame,armor,.9,1.12,.45,.26)
  cylinder(frame,steel,1.12,.83,.18,.58)
  cylinder(frame,armor,.84,.82,1.78,1.5)
  for(const y of [.83,1.06,2.08,2.26])cylinder(frame,steel,.9,.9,.095,y)
  for(const y of [1.27,1.83,2.46])cylinder(frame,blue,.85,.85,.085,y)
  cylinder(frame,copper,.83,.68,.28,2.63)
  cylinder(frame,steel,.69,.52,.26,2.9)
  cylinder(frame,armor,.44,.41,.1,3.07)
  cylinder(frame,blue,.34,.25,.12,3.15)
  cylinder(frame,steel,.225,.2,.05,3.2)
  cylinder(frame,blue,.13,.115,.055,3.25)
  for(let i=0;i<4;i++){
   const mount=new T.Group(),leg=new T.Group()
   mount.rotation.y=i*PI*.5+PI*.25
   frame.add(mount);mount.add(leg);mounts.push(mount);legs.push(leg)
   leg.position.set(.9,.81,0)
   add(leg,new T.BoxGeometry(1.47,.32,.38),steel,.69,0,0)
   add(leg,new T.BoxGeometry(.66,.37,.42),copper,.68,0,0)
   cylinder(leg,armor,.37,.21,.35,-.15,1.47)
   cylinder(leg,blue,.27,.27,.08,.06,1.47)
   cylinder(leg,steel,.21,.15,.14,.16,1.47)
   cylinder(leg,armor,.09,.08,.05,.25,1.47)
   cylinder(mount,steel,.235,.26,1.4,1.79,.98)
   cylinder(mount,armor,.34,.285,.19,1.06,.98)
   cylinder(mount,blue,.26,.26,.09,1.25,.98)
   cylinder(mount,copper,.29,.19,.24,2.58,.98)
   cylinder(mount,armor,.17,.14,.08,2.73,.98)
   cylinder(mount,steel,.29,.275,.12,2.28,.98)
   cylinder(mount,armor,.255,.255,.48,1.79,.98)
   add(mount,new T.BoxGeometry(.09,.34,.11),blue,1.2,1.79,0)
  }
  finish(frame,'BCitadel')
  const plume=new T.ShaderMaterial({uniforms:{gain:{value:1}},vertexShader:beamVertex,fragmentShader:beamFragment,
   transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  const trail=add(frame,new T.CylinderGeometry(1.35,.48,24,12,1,true),plume,0,15,0)
  const jet=plume.clone()
  for(const mount of mounts){
   const cone=add(mount,new T.CylinderGeometry(.05,.235,1,8,1,true),jet,.98,.5,0)
   cone.rotation.z=PI;nozzles.push(cone)
  }
  function pose(age,still){
   const drop=clamp(-age/descent),brake=still?0:smooth((1-drop)*3)*smooth(drop*14)
   frame.position.y=(still?0:drop**1.47*63)
   frame.rotation.y=still?0:drop*.8
   const fold=still?0:1-smooth((.52+age)/.98)
   for(const leg of legs)leg.rotation.z=-.37+fold*1.64
   trail.visible=brake>0
   plume.uniforms.gain.value=brake*.48
   jet.uniforms.gain.value=brake*.92
   const length=1.8+2.8*brake+.4*sin(age*45)
   for(const nozzle of nozzles){
    nozzle.visible=brake>0
    nozzle.scale.y=length
    nozzle.position.y=.99-length*.5
   }
  }
  return {frame,pose}
 }
 function create(site,team){
  const tint=team?'#ff775a':'#56e6ff'
  const root=new T.Group(),pod=projector(tint),dome=shell(site,tint)
  root.position.set(site.x,elevation(site.x,site.z),site.z)
  const shadow=footprint(6.3,6.3)
  root.add(pod.frame,dome,shadow);scene.add(root)
  domes.set(team,{site,team,tint,root,pod,dome,shadow,nextHit:0})
 }
 function dispose(entry){
  entry.root.remove(entry.shadow)
  const materials=new Set()
  entry.root.traverse(mesh=>{
   if(!mesh.isMesh)return
   mesh.geometry.dispose()
   materials.add(mesh.material)
  })
  for(const material of materials)material.dispose()
  scene.remove(entry.root);domes.delete(entry.team)
 }
 function reset(){for(const entry of domes.values())dispose(entry)}
 function update(sim,still){
  for(const [team,player] of sim.players.entries()){
   const site=player.citadel,current=domes.get(team)
   if(site&&current&&current.site.arrives!==site.arrives)dispose(current)
   if(site&&!domes.has(team))create(site,team)
   const entry=domes.get(team)
   if(!entry)continue
   if(site)entry.site=site
   else entry.down??=sim.time
   const fade=!site?1-smooth((sim.time-entry.down)/.56):1
   if(!site&&(still||fade<=0)){dispose(entry);continue}
   const age=sim.time-entry.site.arrives
   const uniforms=entry.dome.material.uniforms
   uniforms.elapsed.value=still?0:age
   uniforms.opening.value=still?1:1-(1-clamp(age/.82))**2
   uniforms.strength.value=entry.site.hp/entry.site.maxHp
   uniforms.opacity.value=fade*(still?1:.59+.41*smooth((entry.site.expires-sim.time)/1.2))
   entry.dome.visible=age>=0
   entry.shadow.visible=age>=0&&fade>.5
   entry.pod.frame.scale.setScalar(fade)
   entry.pod.pose(age,still)
  }
 }
 function hit(team,point,now){
  const entry=domes.get(team)
  if(!entry)return
  const x=point.x-entry.site.x,z=point.z-entry.site.z
  const y=elevation(point.x,point.z)-entry.root.position.y+(hypot(x,z)<1?radius*.51:1.42)
  entry.dome.material.uniforms.impacts.value[entry.nextHit++%4].set(x,y,z,now-entry.site.arrives+.07)
 }
 function draw(sim,pos,scale,shrink,width,height){
  const displayed=[]
  for(const {site,team,tint,down} of domes.values()){
   if(down!==undefined)continue
   const center=pos(site),footprint=scale*radius,eta=site.arrives-sim.time
   const overview=scale<5
   if(center.x+footprint<0||center.y+footprint<0||center.x-footprint>width||center.y-footprint>height)continue
   ctx.save()
   if(eta>0||overview){
    ctx.beginPath();ctx.ellipse(center.x,center.y,footprint,footprint*shrink,0,0,tau)
    ctx.strokeStyle=tint;ctx.lineWidth=1.6
    if(eta>0)ctx.setLineDash([8,6])
    ctx.stroke();ctx.setLineDash([])
   }
   const name=team?'HOSTILE CITADEL':'CITADEL'
   const seconds=eta>0?'DROP '+eta.toFixed(1)+'s':Math.ceil(site.expires-sim.time)+'s'
   const health=Math.ceil(site.hp).toLocaleString('en-US')+' / '+site.maxHp.toLocaleString('en-US')+' HP'
   const label=name+'   '+seconds
   ctx.font='600 12px Consolas,monospace';ctx.textAlign='center'
   const size=Math.max(ctx.measureText(label).width,ctx.measureText(health).width)+22
   const offset=eta>0&&!overview?(center.x+size+50>width?-1:1)*(size/2+44):0
   const x=Math.round(max(10+size/2,min(width-10-size/2,center.x+offset)))
   let y=Math.round(max(83,min(height-145,center.y-(overview?footprint+53:min(footprint*.78,180)))))
   if(displayed.some(other=>Math.abs(other.x-x)<size&&Math.abs(other.y-y)<50))y+=54
   displayed.push({x,y})
   ctx.translate(x,y)
   ctx.fillStyle='#061518e8';ctx.fillRect(-size/2,0,size,48)
   ctx.fillStyle=tint;ctx.fillText(label,0,14)
   ctx.fillStyle='#f2ffff';ctx.fillText(health,0,29)
   const length=size-16
   ctx.fillStyle='#42545b';ctx.fillRect(-length/2,36,length,5)
   ctx.fillStyle=tint;ctx.fillRect(-length/2,36,length*clamp(site.hp/site.maxHp),5)
   ctx.fillStyle='#08161b'
   for(let i=1;i<12;i++)ctx.fillRect(Math.floor(length*(i/12-.5)),36,1,5)
   ctx.restore()
  }
 }
 return {update,reset,draw,hit}
}
