'use strict'
function createRelayArt(T,root,kind,beacon){
 const {PI,sin,cos}=Math,turn=2*PI
 const paint={positions:[],colors:[]},trim={positions:[],colors:[]},lamps={positions:[],colors:[]}
 const tint=new T.Color()
 const dark=0x202d37,deck=0x485562,steel=0x829294,alloy=0xc3ccca,ivory=0xebe3c8
 const accent=kind==='power'?0xe8a321:kind==='repair'?0x28958b:0xd85e24
 let datum=kind ? .94 : -2.84
 let turret,reflector
 function part(shape,color,x,y,z,yaw=0,roll=0){
  const layer=color===beacon?lamps:color===steel||color===alloy?trim:paint
  shape.rotateZ(roll).rotateY(yaw).translate(x,y,z+datum)
  const {position}=shape.attributes,index=shape.index
  tint.set(layer===lamps?0xffffff:color)
  for(let i=0;i<(index?.count??position.count);i++){
   const vertex=index?index.getX(i):i
   layer.positions.push(position.getX(vertex),position.getY(vertex),position.getZ(vertex))
   layer.colors.push(tint.r,tint.g,tint.b)
  }
  shape.dispose()
 }
 function box(color,x,y,z,width,height,depth,yaw,roll){
  part(new T.BoxGeometry(width,height,depth),color,x,y,z,yaw,roll)
 }
 function disc(color,y,r,h,top=r,x=0,z=0,sides=12){
  part(new T.CylinderGeometry(top,r,h,sides),color,x,y,z,PI/sides)
 }
 function arc(color,y,r,w,from=0,length=turn){
  const band=new T.RingGeometry(r-w,r,Math.ceil(64*length/turn),1,from,length)
  part(band.rotateX(-PI/2),color,0,y,0)
 }
 function brace(color,from,to,radius){
  const a=new T.Vector3(...from),b=new T.Vector3(...to),direction=b.clone().sub(a)
  const cylinder=new T.CylinderGeometry(radius,radius,direction.length(),6)
  cylinder.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()))
  const mid=a.lerp(b,.5)
  part(cylinder,color,mid.x,mid.y,mid.z)
 }
 if(!kind){
  disc(0x605e56,-.23,2.26,.67,2.16,0,0,8)
  disc(0xaaa697,.106,2.15,.12,2.11,0,0,8)
  disc(dark,.19,2.04,.11,2,0,0,8)
  disc(deck,.257,1.95,.043,1.95,0,0,8)
  disc(dark,.325,1.41,.145,1.35)
  disc(steel,.43,1.22,.106,1.17)
  for(let step=0;step<8;step++){
   const angle=step*PI/4
   const radial=(color,radius,y,w,h,d)=>box(color,sin(angle)*radius,y,cos(angle)*radius,w,h,d,angle)
   radial(steel,1.8,.297,1.32,.046,.056)
   radial(dark,1.64,.29,.98,.04,.22)
   radial(step%2?beacon:ivory,1.655,.319,.75,.023,.086)
   radial(0x77746b,1.995,.014,.82,.18,.044)
   for(const side of [-1,1]){
    const x=1.78*sin(angle)+side*.56*cos(angle),z=1.78*cos(angle)-side*.56*sin(angle)
    disc(dark,.312,.089,.052,.089,x,z,6)
    disc(alloy,.35,.052,.035,.052,x,z,6)
   }
  }
  for(let level=0;level<3;level++){
   box(steel,0,.08+level*.09,2.42-level*.215,1.16,.106,.222)
   box(0xc49b54,0,.137+level*.09,2.505-level*.215,1.16,.016,.042)
  }
  disc(dark,.995,.95,1.19,.77,0,0,8)
  disc(0x222d32,2.27,.52,1.88,.35)
  for(let face=0;face<4;face++){
   const angle=face*PI/2
   const local=(x,y,z)=>[x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle)]
   const panel=(color,y,z,w,h,d)=>box(color,...local(0,y,z),w,h,d,angle)
   panel(deck,.96,.842,.684,.93,.186)
   panel(0xa8aa9d,1.21,.951,.61,.314,.029)
   panel(dark,.837,.951,.57,.372,.03)
   for(let vent=0;vent<5;vent++)panel(steel,.702+vent*.065,.981,.52,.023,.034)
   panel(beacon,1.214,.975,.43,.051,.014)
   brace(steel,local(-.791,.368,.791),local(-.373,3.8,.373),.119)
   for(let level=0;level<2;level++){
    const bottom=.622-level*.123,top=bottom-.123,base=1.61+level*.982
    for(const side of [-1,1])brace(level?steel:deck,local(side*bottom,base,bottom),local(-side*top,base+.982,top),.051)
   }
   panel(beacon,2.55,.45,.144,1.68,.13)
   panel(accent,1.511,.913,.86,.119,.085)
   panel(dark,3.65,.59,1.19,.246,.305)
   panel(0xd9a33d,3.643,.751,.83,.101,.024)
  }
  disc(dark,1.47,1.11,.14,1.07)
  disc(alloy,1.588,1.08,.108,.92)
  disc(accent,2.57,.846,.091,.843)
  disc(dark,3.782,.9,.154,.88)
  disc(beacon,3.914,.708,.141,.708)
  disc(alloy,4.002,.828,.073,.808)
  disc(deck,4.12,.706,.19,.592)
  for(const side of [-1,1]){
   box(dark,side*1.332,.615,-.14,.742,.68,1.174)
   box(0xadaea0,side*1.332,.846,-.14,.762,.28,1.204)
   box(dark,side*1.332,.989,-.14,.649,.027,1.11)
   for(let vent=0;vent<9;vent++)box(steel,side*1.332,1.011,-.56+vent*.108,.615,.047,.053)
   box(accent,side*1.332,.659,.474,.639,.376,.074)
   box(ivory,side*1.332,.686,.52,.35,.083,.017)
   disc(steel,1.612,.055,1.38,.055,side*1.476,-.754,8)
   disc(dark,2.457,.075,.475,.073,side*1.476,-.754,8)
   disc(beacon,2.747,.069,.105,.068,side*1.476,-.754,8)
  }
  flush(root)
  turret=new T.Group()
  turret.position.set(0,4.198,datum)
  root.add(turret)
  datum=0
  disc(dark,.07,.543,.19,.394)
  for(const side of [-1,1]){
   box(deck,side*.389,.305,0,.17,.53,.385)
   part(new T.CylinderGeometry(.229,.229,.19,12),steel,side*.408,.531,0,0,PI/2)
   part(new T.CylinderGeometry(.124,.124,.044,12),accent,side*.518,.531,0,0,PI/2)
  }
  flush(turret)
  reflector=new T.Group()
  reflector.position.y=.53
  reflector.rotation.x=.765
  turret.add(reflector)
  disc(deck,.142,.34,.328,.49)
  disc(accent,.291,.479,.122,.561)
  const surface=radius=>.347+.188*radius*radius
  for(let rib=0;rib<16;rib++){
   const angle=rib*turn/16
   const radial=(r,y)=>[r*sin(angle),y,r*cos(angle)]
   const profile=[]
   for(let step=0;step<=7;step++){
    const radius=1.64*step/7
    profile.push(new T.Vector2(radius,surface(radius)))
   }
   const panel=new T.LatheGeometry(profile.reverse(),4,angle+.006,turn/16-.012)
   part(panel,rib%2?0xd9d5c6:0xcacbc1,0,0,0)
   const backing=new T.LatheGeometry(profile.reverse(),4,angle,turn/16)
   part(backing,deck,0,-.038,0)
   brace(steel,radial(.387,.227),radial(1.64,.82),.043)
   if(rib%4===0){
    brace(dark,radial(1.381,surface(1.381)),radial(.067,1.878),.04)
    disc(steel,surface(1.381),.089,.122,.089,1.381*sin(angle),1.381*cos(angle),8)
   }
  }
  part(new T.TorusGeometry(1.642,.057,6,64).rotateX(PI/2),steel,0,.833,0)
  arc(dark,.867,1.611,.049)
  for(let rib=0;rib<4;rib++)arc(accent,.885,1.658,.102,rib*PI/2-.18,.36)
  disc(dark,.403,.357,.098,.306)
  disc(beacon,.465,.237,.037)
  disc(steel,1.799,.166,.213,.089)
  disc(dark,1.955,.147,.164,.142)
  disc(beacon,2.07,.127,.077,.109)
  flush(reflector)
 }else{
 disc(dark,-.08,1.84,.42,1.82)
 disc(steel,.16,1.82,.1,1.72)
 disc(deck,.22,1.72,.045)
 arc(dark,.246,1.64,.22)
 for(let i=0;i<8;i++){
  const angle=i*PI/4
  arc(i%2?ivory:beacon,.254,1.59,i%2?.038:.1,angle+.06,.66)
  box(alloy,1.34*sin(angle),.267,1.34*cos(angle),.12,.05,.1,angle)
 }
 for(const side of [-1,1]){
  box(dark,side*1.11,.46,0,.39,.44,1.06)
  box(steel,side*1.11,.68,0,.42,.06,1.1)
  box(dark,side*1.11,.717,0,.34,.021,.91)
  for(let i=-3;i<=3;i++)box(deck,side*1.11,.744,i*.12,.31,.05,.062)
  box(accent,side*1.11,.51,.54,.31,.27,.04)
  box(beacon,side*1.11,.54,.566,.2,.054,.016)
  for(let i=0;i<4;i++)box(ivory,side*(.32+i*.159),.254,1.07-i*.055,.069,.013,.235,-side*.51)
 }
 if(kind==='exchange'){
  disc(dark,.42,1.08,.35,.93)
  disc(accent,.64,.92,.12,.79)
  disc(steel,1.18,.68,1.02,.57)
  for(let i=0;i<8;i++){
   const a=i*PI/4
   box(dark,.61*sin(a),1.19,.61*cos(a),.32,.96,.16,a)
   box(i%2?ivory:accent,.68*sin(a),1.16,.68*cos(a),.19,.69,.075,a)
  }
  disc(dark,1.77,.82,.24,.97)
  disc(beacon,1.98,.87,.18)
  disc(alloy,2.1,.95,.08,.9)
  disc(deck,2.21,.89,.16,.78)
  arc(accent,2.3,.74,.13)
  disc(dark,2.33,.53,.12,.47)
  for(const side of [-1,1]){
   box(beacon,side*.06,2.403,side*.126,.49,.027,.089)
   for(const edge of [-1,1])box(beacon,side*.292,2.403,side*.126+edge*.05,.19,.027,.083,side*edge*.69)
  }
 }else if(kind==='repair'){
  box(dark,0,.4,0,1.7,.31,1.38)
  box(steel,0,.56,0,1.74,.08,1.42)
  for(const side of [-1,1]){
   box(deck,side*.665,1.06,0,.39,1.01,1.18)
   box(accent,side*.665,1.18,.59,.34,.77,.08)
   box(alloy,side*.665,1.1,.64,.09,.56,.044)
   box(dark,side*.665,1.64,0,.46,.16,1.24)
   box(beacon,side*.665,1.737,0,.11,.04,1)
   box(ivory,side*.665,1.64,.625,.35,.067,.02)
  }
  box(accent,0,1.51,-.46,1.1,.19,.19)
  box(deck,0,.87,.09,.94,.54,1.08)
  box(accent,0,1.17,.09,.94,.08,1.08)
  box(beacon,0,1.225,.09,.73,.03,.239)
  for(const end of [-1,1])box(beacon,0,1.225,.09+end*.24,.24,.03,.24)
 }else{
  disc(dark,.43,1.09,.37,.94)
  for(const side of [-1,1]){
   const x=side*.495
   disc(steel,.72,.45,.24,.36,x)
   disc(accent,1.22,.307,.86,.307,x)
   for(let i=0;i<5;i++)disc(i===3?beacon:dark,.89+i*.16,.403,.073,.39,x)
   disc(ivory,1.65,.37,.13,.28,x)
   disc(beacon,1.835,.23,.25,.23,x)
   disc(steel,2.01,.29,.12,.218,x)
   disc(beacon,2.09,.132,.046,.12,x)
  }
  box(steel,0,.89,.673,1.37,.65,.27)
  box(dark,0,.93,.823,1.18,.48,.06)
  for(const side of [-1,1]){
   box(accent,side*.411,.93,.86,.228,.28,.03)
   box(beacon,0,.93+side*.089,.88,.063,.294,.038,0,-.92)
  }
  box(beacon,0,.93,.886,.27,.05,.039)
 }
 flush(root)
 }
 const phase={value:new T.Vector3()}
 beacon.onBeforeCompile=shader=>{
  shader.uniforms.relayTime=phase
  shader.vertexShader='uniform vec3 relayTime;\n'+shader.vertexShader.replace('#include <color_vertex>',
   '#include <color_vertex>\nvColor.rgb *= 1.05 + relayTime.z + relayTime.y * (0.52 + 0.48*sin(6.0*relayTime.x - 2.5*position.y));')
 }
 function flush(target){
  finish(target,paint,new T.MeshStandardMaterial({metalness:.25,roughness:.62}))
  finish(target,trim,new T.MeshStandardMaterial({metalness:.71,roughness:.39}))
  finish(target,lamps,beacon)
 }
 function finish(target,layer,material){
  if(!layer.positions.length)return
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(layer.positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(layer.colors,3))
  layer.positions.length=layer.colors.length=0
  geometry.computeVertexNormals()
  material.vertexColors=true
  const mesh=new T.Mesh(geometry,material)
  mesh.castShadow=mesh.receiveShadow=material!==beacon
  target.add(mesh)
 }
 let tracking=0,lastTime=0
 function animate(time,active,owned,flash,still){
  phase.value.set(still?0:time,still?0:active?1.8:.24,flash+(owned ? .36 : 0))
  if(!turret)return
  const dt=Math.max(0,time-lastTime)
  lastTime=time
  tracking=still?0:tracking+((active?1:0)-tracking)*(1-Math.exp(-dt*2.3))
  turret.rotation.y=.34+(still?0:(.86-.58*tracking)*sin(time*.32))
  reflector.rotation.x=.765-.455*tracking
  turret.updateMatrix()
  reflector.updateMatrix()
 }
 const vertex=new T.Vector3()
 function hitDish(x,y,shrink,tilt){
  if(!reflector)return false
  vertex.set(0,.834,0).applyMatrix4(reflector.matrix).applyMatrix4(turret.matrix)
  return Math.hypot(x-vertex.x,y-vertex.z*shrink+vertex.y*tilt)<1.72
 }
 function mask(ctx,scale,shrink,tilt){
  if(!reflector)return
  const size=scale*12
  ctx.beginPath()
  ctx.rect(-size,-size,size*2,size*2)
  for(let step=0;step<40;step++){
   const angle=step*turn/40
   vertex.set(1.68*sin(angle),.834,1.68*cos(angle)).applyMatrix4(reflector.matrix).applyMatrix4(turret.matrix)
   const x=vertex.x*scale,y=(vertex.z*shrink-vertex.y*tilt)*scale
   if(step===0)ctx.moveTo(x,y)
   else ctx.lineTo(x,y)
  }
  ctx.closePath()
  ctx.clip('evenodd')
  ctx.beginPath()
  ctx.rect(-size,-size,size*2,size*2)
  ctx.rect(-.69*scale,(turret.position.z*shrink-4.81*tilt)*scale,1.38*scale,4.3*tilt*scale)
  ctx.clip('evenodd')
 }
 return {animate,mask,hitDish}
}

function createBunkerArt(T,parent,mergeGeometries){
 const parts=[],lights=[]
 const concrete=0x817f70,stone=0x595c59,steel=0x3c4a4c,trim=0xa2a594,black=0x192126
 const beacon=new T.MeshBasicMaterial({color:0xffffff})
 function block(color,x,y,z,w,h,d,angle=0){
  const geometry=new T.BoxGeometry(w,h,d).translate(x,y,z).rotateY(angle)
  if(color===beacon){lights.push(geometry);return}
  const tint=new T.Color(color),count=geometry.attributes.position.count
  const colors=new Float32Array(count*3)
  for(let i=0;i<count;i++)tint.toArray(colors,i*3)
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  parts.push(geometry)
 }
 // Leave four open entrances and a clear sightline to the infantry inside.
 block(stone,0,-.19,0,5.6,.43,5.6)
 for(let i=0;i<4;i++){
  const yaw=i*Math.PI/2
  block(steel,0,.033,2.43,2,.016,.78,yaw)
  for(let strip=0;strip<5;strip++)block(trim,0,.044,2.1+.16*strip,1.86,.018,.045,yaw)
  for(const side of [-1,1]){
   const x=side*1.72
   block(stone,x,.08,2.57,1.51,.78,.98,yaw)
   block(concrete,x,.68,2.59,1.44,.58,.83,yaw)
   block(steel,x,.99,2.6,1.49,.085,.88,yaw)
   block(black,x,.68,3.013,1.1,.23,.04,yaw)
   block(trim,x,.78,3.07,1.19,.06,.13,yaw)
   block(steel,side*1.11,.51,2.59,.23,1.09,.97,yaw)
   block(0xd69c3d,side*1.11,1.08,2.59,.24,.08,.92,yaw)
   block(steel,side*1.66,.22,1.89,.86,.4,.47,yaw)
   block(trim,side*1.66,.435,1.89,.86,.05,.52,yaw)
  }
  block(stone,2.69,.35,2.69,.82,1.53,.82,yaw)
  block(steel,2.69,1.1,2.69,.9,.2,.9,yaw)
  block(black,2.69,1.21,2.69,.61,.12,.61,yaw)
  block(beacon,2.69,1.3,2.69,.46,.11,.46,yaw)
  block(beacon,0,.051,1.69,.68,.025,.085,yaw)
 }
 const frame=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.13}))
 frame.name='Infantry bunker'
 frame.castShadow=true;frame.receiveShadow=true
 parent.add(frame,new T.Mesh(mergeGeometries(lights),beacon))
 for(const geometry of [...parts,...lights])geometry.dispose()
 return beacon
}
