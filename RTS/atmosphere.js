'use strict'
window.createAtmosphere=function(T,scene,elevation){
 const {sin,cos,abs,floor,min,max,PI}=Math
 const tau=2*PI
 function noise(index){
  let number=Math.imul(index^(index>>>16),0x45d9f3b)
  number=Math.imul(number^(number>>>16),0x45d9f3b)
  return ((number^(number>>>16))>>>0)/4294967296
 }
 const wind={value:0},season={value:new T.Vector2()},offset={value:0}
 const uniforms={wind,season,offset,piloting:{value:false},horizon:{value:new T.Color()}}
 const backdrop=new T.CylinderGeometry(81,81,82,96,1,true),dome=new T.SphereGeometry(155,80,48)
 const ridge=new T.Mesh(backdrop,new T.ShaderMaterial({
  uniforms,side:T.BackSide,
  vertexShader:`
   uniform bool piloting;
   varying vec3 direction;
   void main(){
    direction=piloting?position:position+vec3(0.,31.,0.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform float wind,offset;
   uniform bool piloting;
   uniform vec3 horizon;
   uniform vec2 season;
   varying vec3 direction;
   float hash(vec2 point){
    vec3 p=fract(vec3(point.xyx)*vec3(.1031,.103,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
   }
   float noiseAt(vec2 point){
    vec2 cell=floor(point),weight=fract(point);
    weight=weight*weight*(3.-2.*weight);
    return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),weight.x),
               mix(hash(cell+vec2(0.,1.)),hash(cell+1.),weight.x),weight.y);
   }
   float detail(vec2 p){
    return noiseAt(p)*.51+noiseAt(p*2.14)*.26+noiseAt(p*4.53)*.14+noiseAt(p*9.36)*.09;
   }
   void main(){
    vec3 dir=normalize(direction);
    float altitude=dir.y,angle=atan(dir.x,-dir.z);
    float desert=season.x,snow=season.y;
    vec3 mist=mix(vec3(.62,.76,.81),vec3(1.,.66,.41),desert);
    mist=mix(mist,vec3(.76,.86,.97),snow);
    vec3 sky=mix(mist,vec3(.105,.32,.54),smoothstep(.005,.16,altitude));
    vec2 cloudUV=vec2(angle*8.-wind*.017,altitude*32.);
    if(piloting)cloudUV=dir.xz*3.9/max(.22,.28+altitude)-vec2(wind*.025,0.);
    float cloud=detail(cloudUV+offset);
    sky=mix(sky,vec3(1.23,1.12,.98),smoothstep(.43,.82,cloud)*.82);
    sky+=vec3(1.,.83,.54)*.38*exp(-abs(angle-.84)*8.-abs(altitude-.09)*10.);
    vec3 bed=mix(vec3(.072,.15,.146),vec3(.36,.18,.11),desert);
    bed=mix(bed,vec3(.19,.29,.39),snow);
    for(int i=0;i<3;i++){
     float layer=float(i);
     vec2 p=vec2(angle*(6.+layer*2.)+offset,12.+layer*7.);
     float profile=detail(p)+noiseAt(p*23.)*.045+noiseAt(p*57.)*.019;
     float height=.052-.024*layer+(profile-.54)*(.097-layer*.019);
     height+=snow*.018-desert*.015;
     float ravine=detail(p*vec2(6.,1.)+vec2(altitude*8.,altitude*34.));
     vec3 slope=mix(bed,mist,.52-.18*layer+ravine*.21);
     float ice=smoothstep(.059,.084,altitude+.018*ravine)*(.29+.67*snow)*(1.-desert);
     slope=mix(slope,vec3(.96,1.,1.04),ice);
     slope=mix(slope,mist,smoothstep(.006,.068,height-altitude)*.76);
     sky=mix(sky,slope,smoothstep(-.001,.001,height-altitude));
    }
    sky=mix(mist,sky,smoothstep(-.078,-.018,altitude));
    if(piloting)sky=mix(horizon,sky,smoothstep(-.045,.008,altitude));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
 }))
 ridge.name='Distant ranges'
 scene.add(ridge)

 const vertices=new T.BufferAttribute(new Float32Array(64*14*9),3).setUsage(T.DynamicDrawUsage)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',vertices)
 const birds=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x302f28,side:T.DoubleSide}))
 birds.name='Migrating birds'
 birds.castShadow=true;birds.frustumCulled=false
 scene.add(birds)
 let vertex=0
 function bird(x,y,z,yaw,flap,size,bank){
  const dx=cos(yaw)*size,dz=sin(yaw)*size
  function point(forward,up,across){
   vertices.setXYZ(vertex++,x+forward*dx-across*dz,y+size*(up+bank*across),z+forward*dz+across*dx)
  }
  for(const side of [-1,1]){
   point(.29,0,0);point(0,.077,0);point(-.06,0,side*.077)
   point(0,.077,0);point(-.06,0,side*.077);point(-.34,.025,0)
   point(-.17,0,0);point(-.36,.018,side*.104);point(-.32,.03,0)
   const lift=.14*flap+.055,reach=side*(.7-.12*flap*flap)
   point(.1,.025,side*.034);point(.115,lift,side*.345);point(-.156,.016,side*.047)
   point(-.156,.016,side*.047);point(.115,lift,side*.345);point(-.068,lift-.016,side*.36)
   point(.115,lift,side*.345);point(-.068,lift-.016,side*.36);point(-.164,.33*flap,reach)
   point(-.068,lift-.016,side*.36);point(-.164,.33*flap,reach);point(-.185,.245*flap,reach*.82)
  }
 }
 function flight(focusX,focusZ,span,time,theme,bounds){
  vertex=0
  const east=focusX+bounds.baseX-time*5.1,step=154
  const north=focusZ-bounds.baseZ+time*1.9
  for(let row=Math.round(north/step)-1;row<=Math.round(north/step)+1;row++){
   for(let column=Math.round(east/step)-1;column<=Math.round(east/step)+1;column++){
    const key=(row*3971+column*5091)^bounds.seed
    const phase=noise(key)*tau
    const angle=time*.46+phase
    const local=column===0&&row===0
    const x=column*step-bounds.baseX+time*5.1+sin(angle)*1.8+(local?-18:(noise(key+8)-.5)*88)
    const z=row*step+bounds.baseZ-time*1.9+cos(angle)*3+(local?11:(noise(key+2)-.5)*98)
    if(abs(focusX-x)>span*1.8+16||abs(focusZ-z)>span+21||abs(x)>bounds.halfX||abs(z)>bounds.halfZ)continue
    const yaw=Math.atan2(-1.9-sin(angle)*1.38,5.1+cos(angle)*.828)
    const count=theme==='desert'?2:4+floor(noise(key+5)*5)
    for(let index=0;index<count;index++){
     const seed=key+index*67,rank=Math.ceil(index*.5)
     const side=(index%2===0?-1:1)*rank
     const bx=x-rank*1.45+side*.78+sin(time*.84+seed)*.52
     const bz=z+side*1.84+rank*.49+cos(time*.98+seed)*.34
     if(abs(bx)>bounds.halfX||abs(bz)>bounds.halfZ||vertex>=vertices.count)continue
     const beat=time*13+phase+index*2.5
     const flap=.21+sin(beat)*min(1,max(0,2.3*cos(time*1.23+seed)+1))
     const by=9.6+sin(time*.8+seed)*.39-cos(beat)*.038+rank*.08
     bird(bx,by,bz,yaw+.064*cos(time+index),flap,.59+.225*noise(seed+6),-.25*cos(angle))
    }
   }
  }
  geometry.setDrawRange(0,vertex)
  birds.visible=vertex>0
  if(vertex){
   vertices.clearUpdateRanges();vertices.addUpdateRange(0,vertex*3);vertices.needsUpdate=true
  }
 }

 const mist=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  uniforms:{wind,season,offset,density:{value:0},extent:{value:new T.Vector2()}},
  transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 field;
   void main(){
    vec4 point=modelMatrix*vec4(position,1.);
    field=point.xz;
    gl_Position=projectionMatrix*viewMatrix*point;
   }`,
  fragmentShader:`
   uniform float wind,offset,density;
   uniform vec2 extent,season;
   varying vec2 field;
   float hash(vec2 point){
    vec3 value=fract(vec3(point.xyx)*vec3(.1031,.103,.0973));
    value+=dot(value,value.yzx+33.33);
    return fract((value.x+value.y)*value.z);
   }
   float vapor(vec2 point){
    vec2 cell=floor(point),weight=fract(point);
    weight=weight*weight*(3.-2.*weight);
    return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),weight.x),
               mix(hash(cell+vec2(0.,1.)),hash(cell+1.),weight.x),weight.y);
   }
   void main(){
    vec2 point=(field-vec2(1.38,-.51)*wind)*.038+offset;
    float cover=vapor(point);
    float billow=vapor(point*2.43+wind*.023);
    float wisp=vapor(vec2(4.8*point.x,10.*point.y+point.x*3.3)+billow+wind*.08);
    float alpha=smoothstep(.48,.86,cover*.54+billow*.29+wisp*.17);
    vec2 fade=smoothstep(vec2(0.),vec2(9.),extent-abs(field));
    vec3 color=mix(vec3(.52,.64,.66),vec3(.89,.59,.28),season.x);
    color=mix(color,vec3(.76,.87,1.),season.y);
    gl_FragColor=vec4(color,alpha*density*fade.x*fade.y);
    #include <colorspace_fragment>
   }`
 }))
 mist.name='Wind and ground haze'
 mist.rotation.x=-PI/2
 mist.renderOrder=1
 scene.add(mist)
 const leaves=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffffff}),156)
 leaves.name='Falling leaves'
 leaves.frustumCulled=false
 scene.add(leaves)
 const matrix=new T.Object3D(),tint=new T.Color()
 function tumble(x,z,span,time,seed,trees){
  let count=0
  for(const tree of trees){
   if(tree.age!=null||tree.group?.visible===false||abs(tree.x-x)>span*1.7+6||abs(tree.z-z)>span+5)continue
   const hash=(floor(tree.x*373)^floor(tree.z*9137)^seed)>>>0
   const cycle=time*(.14+.13*noise(hash+7))+noise(hash+3)
   const phase=cycle-floor(cycle)
   if(phase>.68)continue
   const turn=cycle*27
   const left=tree.x+sin(turn)*.47+phase*3.5
   const north=tree.z+.57*cos(turn*.67)-phase
   const radius=(.034+.05*noise(hash+9))*min(1,phase*13,(.68-phase)*9)
   matrix.position.set(left,elevation(left,north)+(.68-phase)*5.1,north)
   matrix.rotation.set(turn,cos(turn*.65),turn*.67)
   matrix.scale.set(radius,.12*radius,.53*radius)
   matrix.updateMatrix()
   leaves.setMatrixAt(count,matrix.matrix)
   leaves.setColorAt(count++,tint.setHex(hash%3===0?0xa28641:0x787532))
   if(count===leaves.instanceMatrix.count)break
  }
  leaves.count=count
  if(count){leaves.instanceMatrix.needsUpdate=true;leaves.instanceColor.needsUpdate=true}
 }
 return {update(camera,x,z,span,time,theme,bounds,storm,night,quality,trees){
  const lobby=camera.isPerspectiveCamera===true
  season.value.set(theme==='desert'?1:0,theme==='snow'?1:0)
  wind.value=time
  offset.value=noise(bounds.seed||3050)*83
  ridge.visible=lobby
  if(lobby){
   const pilot=!!camera.userData.pilot
   uniforms.piloting.value=pilot
   if(pilot)uniforms.horizon.value.copy(scene.fog.color)
   ridge.geometry=pilot?dome:backdrop
   ridge.position.set(camera.position.x,camera.position.y+(pilot?0:31),camera.position.z)
  }
  birds.visible=!lobby&&time>0&&span<97&&!storm&&night<.46
  if(birds.visible)flight(x,z,span,time,theme,bounds)
  leaves.visible=!lobby&&time>0&&span<38&&theme==='grass'&&quality!=='fast'
  if(leaves.visible)tumble(x,z,span,time,bounds.seed,trees)
  mist.visible=!lobby&&span<145&&quality!=='fast'
  if(mist.visible){
   mist.position.set(x,2.4,z)
   mist.scale.set(span*2*camera.right/camera.top+18,span*2+18,1)
   const values=mist.material.uniforms
   values.extent.value.set(bounds.halfX,bounds.halfZ)
   values.density.value=(storm?.19:theme==='desert'?.091:theme==='snow'?.076:.048)*(1-.74*night)*min(1,(145-span)/42)
  }
 }}
}

