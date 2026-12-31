'use strict'
window.detailUnits=function(T,body,id,mergeGeometries){
 const [faction,role]=id.split('-')
 const alien=faction==='AX',person=role.startsWith('I')
 const air=['07','08','09','10','11'].includes(role)
 const jeep=role.startsWith('05')
 const truck=!alien&&(role==='06'||role==='04')
 const surfaces=new Set()
 const trim={
  US:0x867657,RU:0x64654e,CN:0x535f4d,JP:0x84888b,AX:0x575466
 }[faction]
 const markings={
  US:0xb7a784,RU:0xa89b74,CN:0xa89d76,JP:0xe2dac9,AX:0xc19660
 }[faction]
 // The exported flat panels have split normals, so each quad owns its four
 // vertices. Distances to its four edges interpolate across both triangles.
 function panelEdges(geometry){
  const {position,normal}=geometry.attributes,indices=geometry.index?.array
  const distances=new Uint16Array(position.count*4)
  geometry.setAttribute('edgeDistance',new T.BufferAttribute(distances,4,true))
  if(!indices)return
  const edges=new Int32Array(position.count).fill(-1)
  const counts=new Uint16Array(position.count)
  const first=new Int32Array(position.count)
  for(let i=0;i<indices.length;i+=3){
   for(let j=0;j<3;j++){
    const index=indices[i+j]
    if(!counts[index]++)first[index]=i
    else edges[index]=i
   }
  }
  const corners=Array.from({length:4},()=>new T.Vector3())
  const edge=new T.Vector3(),inset=new T.Vector3(),face=new T.Vector3()
  const order=new Uint32Array(4)
  for(let i=0;i<indices.length;i+=3){
   const start=indices[i]
   const pivot=counts[start]===1?0:counts[indices[i+1]]===1?1:2
   const corner=indices[i+pivot],a=indices[i+(pivot+1)%3],b=indices[i+(pivot+2)%3]
   if(counts[corner]!==1||counts[a]!==2||counts[b]!==2||first[a]!==i||edges[a]!==edges[b])continue
   const next=edges[a]
   const far=indices[next]+indices[next+1]+indices[next+2]-a-b
   if(counts[far]!==1)continue
   order[0]=corner;order[1]=a;order[2]=far;order[3]=b
   for(let j=0;j<4;j++)corners[j].fromBufferAttribute(position,order[j])
   const length=corners[0].distanceTo(corners[1]),width=corners[0].distanceTo(corners[3])
   if(Math.min(length,width)<.142||Math.max(length,width)<.325)continue
   face.fromBufferAttribute(normal,corner)
   const offset=length>=width?0:1
   for(let j=0;j<4;j++){
    const index=(j+offset)%4,origin=corners[index]
    edge.subVectors(corners[(index+1)%4],origin).normalize()
    inset.crossVectors(face,edge)
    for(let k=2;k<=3;k++){
     const opposite=(index+k)%4
     const distance=Math.abs(inset.dot(corners[opposite])-inset.dot(origin))
     distances[4*order[opposite]+j]=Math.min(65535,Math.round(distance*8191))
    }
   }
  }
 }
 function fitPanels(shader){
  shader.vertexShader='attribute vec4 edgeDistance; varying vec4 panel;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\npanel=edgeDistance*8.;')
  shader.fragmentShader='varying vec4 panel;\n'+shader.fragmentShader
 }
 function tireCoordinates(node){
  const geometry=node.geometry,positions=geometry.attributes.position
  const coords=new T.BufferAttribute(new Float32Array(positions.count*2),2)
  geometry.setAttribute('wheelXY',coords)
  if(jeep){
   if(!/^(Front|Rear)_[LR]$/.test(node.parent.name))return
   geometry.computeBoundingBox()
   const radius=geometry.boundingBox.max.y
   for(let i=0;i<positions.count;i++)coords.setXY(i,positions.getX(i)/radius,positions.getY(i)/radius)
   return
  }
  // The lowest tread blocks on wheeled transports come in pairs per axle.
  const soles=[]
  for(let i=0;i<positions.count;i++)if(positions.getY(i)<.001)soles.push(positions.getX(i))
  soles.sort((left,right)=>left-right)
  const centers=[]
  for(let i=0;i<soles.length;){
   const first=soles[i]
   while(i<soles.length&&soles[i]-first<.4)i++
   centers.push((first+soles[i-1])*.5)
  }
  if(centers.length<3||centers.length>4)return
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i)
   const axle=centers.find(cx=>Math.abs(cx-x)<.73)
   if(axle!==undefined)coords.setXY(i,(x-axle)/.687,positions.getY(i)/.687-1)
  }
 }
 const sidewallFinish=`
   float radius=length(tirePos);
   float treadAA=length(fwidth(tirePos));
   float sidewall=smoothstep(.67,.72,radius)*(1.-smoothstep(.909,.96,radius))*
    smoothstep(.5,.84,abs(faceN.z))*(1.-smoothstep(.03,.12,treadAA));
   float bead=1.-smoothstep(.003,.014+treadAA,min(abs(radius-.735),abs(radius-.882)));
   float spokes=sin(72.*atan(tirePos.y,tirePos.x+.0001));
   float ribs=smoothstep(.13,.6,spokes)*(1.-smoothstep(.014,.036,treadAA));
   float chevron=ribs*smoothstep(.805,.863,radius);
   pigment*=1.+sidewall*(.46*bead+.31*chevron-.27);
   roughnessFactor-=sidewall*(.21*bead+.08*chevron);
   relief-=sidewall*(.008*bead+.004*chevron);
 `
 const cottonFinish=`
   float thread=(chassis.x+chassis.z)*135.+71.*chassis.y+12.*mottled;
   float twill=sin(thread)*sin(thread*.64-chassis.y*139.);
   float weaveFade=1.-smoothstep(.009,.03,length(fwidth(chassis)));
   float fleck=smoothstep(.56,.68,field.g+.15*micro);
   vec3 dye=mix(vec3(.61,.72,.68),vec3(1.14,1.08,.95),mask);
   pigment*=mix(dye,vec3(.33,.35,.29),fleck*fading*.82)*(1.+.23*twill*weaveFade);
   relief+=.00034*twill*weaveFade;
 `
 const panelFinish=`
   vec2 span=panel.xy+panel.zw;
   vec2 margin=min(panel.xy,panel.zw);
   float rim=min(margin.x,margin.y);
   float px=max(.0005,length(fwidth(finishPos))*.42);
   float surface=smoothstep(.11,.22,min(span.x,span.y))*(1.-smoothstep(.017,.065,px));
   float pocket=length(margin-vec2(.049,.056));
   float seat=1.-smoothstep(.018-px,.023+px,pocket);
   float stud=1.-smoothstep(.009-px,.013+px,pocket);
   float edgeBead=1.-smoothstep(.001,.006+px,abs(rim-.018));
   float seamGrime=1.-smoothstep(.003,.072+px,rim);
   pigment*=1.-surface*(seat*.79+seamGrime*(.31+.32*runoff));
   float polish=surface*(stud*.67+edgeBead*(.06+.22*abrasion));
   pigment=mix(pigment,vec3(.26,.245,.222)*(1.-ao*.95),polish);
   relief+=surface*(.006*seat-.009*stud-.002*edgeBead);
   roughnessFactor-=polish*.22;
   metalnessFactor=mix(metalnessFactor,.74,polish);
 `
 const fieldPattern=`
   vec3 chassis=finishPos*unitFinish.z;
   vec2 printUV=chassis.xz*vec2(.138,.2)+chassis.y*vec2(.074,.12);
   vec4 blotches=texture2D(surfaceField,printUV+vec2(.28,.13));
   float pattern=blotches.g+.11*mottled+.07*runoff;
   float softEdge=.027+.43*fwidth(pattern);
   float mask=smoothstep(.54-softEdge,.54+softEdge,pattern);
   float shadowTone=1.-smoothstep(.42-softEdge,.42+softEdge,pattern);
   float fading=1.-smoothstep(.015,.14,length(fwidth(printUV)));
   float paintMask=unitFinish.x*fading*(1.-marking)*(1.-chips);
   vec3 topcoat=pigment*mix(vec3(1.),vec3(.49,.59,.58),mask);
   topcoat=mix(topcoat,pigment*vec3(1.23,1.19,1.12),shadowTone);
   pigment=mix(pigment,topcoat,paintMask);
   float bevel=smoothstep(.17,.76,wear)*(1.-ao);
   float abrasion=bevel*smoothstep(.28,.65,field.g+.3*micro);
   float rust=smoothstep(.015,.39,runoff+ao*.35)*smoothstep(.14,.5,ao);
   float rivulet=rust*unitFinish.x*(1.-earth);
   pigment*=1.-rivulet*vec3(.23,.38,.46);
   float rub=abrasion*max(0.,unitFinish.y);
   pigment=mix(pigment,vec3(.45,.414,.375),.46*rub);
   float lower=1.-smoothstep(.11,1.31,groundHeight*unitFinish.w+grain*.8);
   float spots=smoothstep(.03,.29,grain+.43*runoff+.33*abs(micro));
   float splash=coating.w*lower*(.06+.48*spots)*(1.-marking);
   pigment=mix(pigment,soilTint*(.42+.71*field.g)*(1.-ao*.73),splash);
   pigment*=1.-.22*ao;
   roughnessFactor-=.08*unitFinish.y+.135*rub-.16*splash;
   metalnessFactor=mix(metalnessFactor,.64,rub)*(1.-.65*splash);
 `
 const ceramic=`
   float faceted=coating.x*smoothstep(.09,.39,facet+.33*patina);
   float tide=sin(22.*shellUV.x+8.*shellUV.y+13.*abs(shellUV.z)+3.2*patina);
   float sheen=coating.x*(.52+.48*tide)*(1.-dirt)*(1.-cavity);
   float cut=clamp(1.52*recess+.68*pits,0.,1.);
   float ridge=lip*(.72+.28*intact);
   paint*=mix(vec3(1.),vec3(.57,.75,.83),faceted);
   paint*=(1.-.24*cavity)*(1.-.68*cut);
   paint+=vec3(.012,.024,.038)*sheen+vec3(.09,.08,.059)*ridge;
   paint=mix(paint,vec3(.38,.347,.299),edge*intact*.28);
   roughnessFactor-=.088*sheen+.035*coating.x+.103*ridge-.10*cut;
   metalnessFactor=mix(metalnessFactor,.76,ridge);
 `
 body.traverse(node=>{
  if(!node.isMesh)return
  const mat=node.material
  const name=mat.name
  const paneMaterial=/glass/i.test(name)
  const sheet=!person&&!alien&&/^(body|light|shade|accent)$/.test(name)
  const wheel=(truck||jeep&&!alien)&&name==='rubber'
  if(wheel)tireCoordinates(node)
  if(sheet||paneMaterial)panelEdges(node.geometry)
  if(surfaces.has(mat))return
  surfaces.add(mat)
  if(paneMaterial){
   node.geometry.computeBoundingBox()
   const pane=node.geometry.boundingBox
   const span=new T.Vector2(pane.min.y,1/Math.max(.02,pane.max.y-pane.min.y))
   mat.metalness=.48;mat.roughness=.145
   mat.envMapIntensity=2.15
   mat.onBeforeCompile=shader=>{
    fitPanels(shader)
    shader.uniforms.paneSpan={value:span}
    const varyings='varying vec3 panePos; varying vec3 paneEye;\n'
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     panePos=position;
     paneEye=(isOrthographic?vec3(0.,0.,1.):-(modelViewMatrix*vec4(position,1.)).xyz)*mat3(modelViewMatrix);
    `)
    shader.fragmentShader=varyings+'uniform vec2 paneSpan;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     vec2 span=panel.xy+panel.zw;
     float paneMask=smoothstep(.11,.31,min(span.x,span.y));
     float px=max(.001,length(fwidth(panePos))*.44);
     float periphery=min(min(panel.x,panel.z),min(panel.y,panel.w));
     float seal=paneMask*(1.-smoothstep(.024-px,.035+px,periphery));
     float trace=paneMask*(1.-smoothstep(.001,.007+px,abs(periphery-.053)));
     roughnessFactor+=.47*seal+.08*trace;
    `).replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     vec3 incident=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     float edgeLight=1.-clamp(dot(normal,incident),0.,1.);
     vec3 skyDir=inverseTransformDirection(reflect(-incident,normal),viewMatrix);
     float paneY=clamp((panePos.y-paneSpan.x)*paneSpan.y,0.,1.);
     float elevation=skyDir.y+.49*(paneY-.61)+.026*panePos.z;
     float horizon=smoothstep(-.014,.068,elevation);
     vec3 laminate=mix(vec3(.006,.004,.002),vec3(.021,.062,.076),horizon)*(.14+1.51*paneY);
     laminate+=vec3(.12,.093,.059)*(1.-smoothstep(.0,.096,abs(elevation-.013)));
     vec3 localEye=normalize(paneEye);
     float tint=paneY+.08*panePos.z+.28*localEye.x-.09*localEye.y;
     float band=smoothstep(.58,.599,tint)-smoothstep(.615,.763,tint);
     float shade=1.-smoothstep(.014,.079,abs(tint-.3));
     laminate*=1.-.56*shade;
     laminate+=vec3(.042,.054,.062)*band*horizon;
     float fresnel=pow(edgeLight,3.);
     float reflected=mix(.68,1.75,fresnel);
     reflectedLight.indirectDiffuse+=laminate*(.46+.63*edgeLight);
     reflectedLight.indirectSpecular*=mix(vec3(.49,.84,.91),vec3(1.,.86,.62),edgeLight)*reflected;
     reflectedLight.indirectDiffuse+=trace*vec3(.04,.036,.026);
     reflectedLight.indirectSpecular*=1.-.87*seal;
     reflectedLight.indirectDiffuse*=1.-.83*seal;
     reflectedLight.directSpecular*=1.-.73*seal;
     reflectedLight.directSpecular/=1.+reflectedLight.directSpecular*1.3;
     reflectedLight.indirectSpecular/=1.+reflectedLight.indirectSpecular*.7;
    `)
   }
   mat.customProgramCacheKey=()=>'coated-glass-2'
   mat.needsUpdate=true
   return
  }
  const key=mat.customProgramCacheKey()
  if(!key.startsWith('riftline-finish-')&&!key.startsWith('riftline-shell-'))return
  const prior=mat.onBeforeCompile
  const fabric=/fabric|suit|webbing|cloth/.test(name)
  const painted=/^(body|light|shade)$/.test(name)
  const exposed=/^(metal|clasp|tread|iron|runner|dark|silver)$/.test(name)
  const amount=painted||fabric?person?1:air?.47:.82:0
  const params=new T.Vector4(amount,painted?.68:exposed?1:0,person?5:air?.64:1,person?2.56:1)
  if(fabric){mat.metalness=.025;mat.roughness=.92}
  if(name==='rubber'){mat.metalness=.015;mat.roughness=.82}
  if(exposed&&!alien)mat.metalness=Math.max(mat.metalness,.54)
  mat.onBeforeCompile=(shader,renderer)=>{
   prior(shader,renderer)
   if(alien){
    shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb=paint;',ceramic+'\n diffuseColor.rgb=paint;')
   }else{
    shader.uniforms.unitFinish={value:params}
    if(sheet)fitPanels(shader)
    if(wheel){
     shader.vertexShader='attribute vec2 wheelXY; varying vec2 tirePos;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntirePos=wheelXY;')
     shader.fragmentShader='varying vec2 tirePos;\n'+shader.fragmentShader
    }
    const extra=sheet?panelFinish:wheel?sidewallFinish:fabric?cottonFinish:''
    shader.fragmentShader='uniform vec4 unitFinish;\n'+shader.fragmentShader.replace('float weave=',fieldPattern+extra+'\n float weave=')
    if(fabric)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     vec3 clothEye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     float grazing=pow(1.-clamp(dot(normal,clothEye),0.,1.),3.);
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*grazing*.28*(1.-ao);
    `)
   }
  }
  mat.customProgramCacheKey=()=>key+(sheet?'-panel-2':wheel?'-tire-2':fabric&&!alien?'-cloth-2':'-field-2')
  mat.needsUpdate=true
 })
 const hull=body.getObjectByName('Body')
 if(!hull)return
 const items=[]
 const point=(x,y,z)=>new T.Vector3(x,y,z)
 const up=point(0,1,0)
 function add(geometry,color){
  const count=geometry.attributes.position.count
  const values=new Float32Array(count*3),tint=new T.Color(color)
  for(let i=0;i<count;i++)tint.toArray(values,i*3)
  geometry.setAttribute('color',new T.BufferAttribute(values,3))
  items.push(geometry)
 }
 function block(color,x,y,z,w,h,d){
  add(new T.BoxGeometry(w,h,d).translate(x,y,z),color)
 }
 function rod(color,a,b,radius,end=radius){
  const dir=b.clone().sub(a)
  const geo=new T.CylinderGeometry(end,radius,dir.length(),7)
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  add(geo.translate((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5),color)
 }
 function line(color,points,radius){
  const curve=new T.CatmullRomCurve3(points.map(xyz=>point(...xyz)))
  add(new T.TubeGeometry(curve,points.length*3,radius,5,false),color)
 }
 const dark=0x24272a,metal=0x6e6c61,seal=0x151719
 if(truck){
  const rise=role==='06'?1.051:.562
  const pane=(along,across,lift=0)=>point(-3.646+1.364*along,1.464+rise*along+lift,across)
  rod(seal,pane(.003,0),pane(.993,0),.041)
  rod(dark,pane(.006,0,.031),pane(.991,0,.031),.018)
  for(const side of [-1,1]){
   const mount=pane(.053,.61*side,.018),hinge=pane(.165,.25*side,.042)
   rod(dark,mount,pane(.053,.61*side,.071),.045,.031)
   rod(metal,pane(.053,.61*side,.052),hinge,.014)
   rod(seal,pane(.143,.052*side,.022),pane(.19,.524*side,.022),.017)
   rod(dark,pane(.149,.114*side,.039),pane(.184,.458*side,.039),.012)
   const top=role==='06'?2.337:1.849
   const offset=side*(faction==='JP'?1.619:1.527)
   const front=point(-2.286,1.618,offset),back=point(-1.542,1.621,offset)
   const rearPost=point(-1.304,top-.007,offset),frontPost=point(-2.084,top,offset)
   rod(dark,front,frontPost,.03)
   rod(dark,frontPost,rearPost,.03)
   rod(dark,rearPost,back,.03)
   rod(dark,back,front,.03)
  }
 }
 if(person){
  for(const side of [-1,1]){
   if(alien){
    line(metal,[[-.22,1.933,side*.105],[-.142,1.858,side*.131],[-.106,1.788,side*.148],[-.102,1.703,side*.191]],.012)
    line(markings,[[-.255,1.99,side*.102],[-.183,2.024,side*.131],[-.096,2.043,side*.15]],.005)
   }else{
    line(seal,[[-.161,1.926,side*.149],[-.119,1.876,side*.143],[-.032,1.834,side*.111],[-.013,1.727,side*.122]],.009)
    line(trim,[[-.239,1.684,side*.135],[-.136,1.734,side*.158],[.003,1.737,side*.15],[.132,1.642,side*.116]],.018)
    for(let i=0;i<5;i++)block(markings,-.081+.067*side+.019*i-.038,1.675,-side*.383,.009,.006,.004)
   }
  }
  if(!alien){
   line(dark,[[-.184,1.948,.165],[-.293,1.902,.145],[-.352,1.883,.08],[-.356,1.885,.032]],.0058)
   block(seal,-.354,1.885,.027,.023,.021,.037)
   block(metal,-.354,1.89,.036,.025,.007,.009)
   if(role!=='I4'){
    block(dark,.198,1.677,-.09,.078,.119,.072)
    rod(dark,point(.198,1.733,-.09),point(.269,2.032,-.09),.009,.004)
    rod(metal,point(.198,1.733,-.09),point(.207,1.77,-.09),.014,.013)
   }
  }
 }
 // A shallow top projection locates clear deck space on each distinct hull.
 function deck(){
  const bounds=new T.Box3().setFromObject(hull,true),size=bounds.getSize(point(0,0,0))
  const cell=Math.max(size.x,size.z)/104
  const height=new Float32Array(104*104).fill(-Infinity)
  const blocked=new Uint8Array(height.length)
  const x0=bounds.min.x,z0=-size.z*.5
  const a=point(0,0,0),b=a.clone(),c=a.clone()
  hull.traverse(mesh=>{
   if(!mesh.isMesh)return
   const {index,attributes}=mesh.geometry
   const get=(out,i)=>{
    out.fromBufferAttribute(attributes.position,index?index.getX(i):i)
    out.x=(out.x-x0)/cell;out.z=(out.z-z0)/cell
   }
   const restricted=/glass|glow|red|shield|gold|white|accent|signal|rubber|black/.test(mesh.material.name)
   for(let i=0,n=index?.count||attributes.position.count;i<n;i+=3){
    get(a,i);get(b,i+1);get(c,i+2)
    const x=b.x-a.x,z=b.z-a.z,u=c.x-a.x,v=c.z-a.z
    const det=x*v-z*u
    if(det>=-.00001)continue
    const minX=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)))
    const minZ=Math.max(0,Math.ceil(Math.min(a.z,b.z,c.z)))
    const maxX=Math.min(103,Math.floor(Math.max(a.x,b.x,c.x)))
    const maxZ=Math.min(103,Math.floor(Math.max(a.z,b.z,c.z)))
    for(let row=minZ;row<=maxZ;row++)for(let col=minX;col<=maxX;col++){
     const bx=((col-a.x)*v-(row-a.z)*u)/det
     const cx=((row-a.z)*x-(col-a.x)*z)/det
     if(bx<0||cx<0||bx+cx>1)continue
     const elevation=a.y+bx*(b.y-a.y)+cx*(c.y-a.y),at=row*104+col
     if(elevation<=height[at])continue
     height[at]=elevation;blocked[at]=+restricted
    }
   }
  })
  const pads=[]
  for(const side of [-1,1]){
   let best=Infinity,location
   for(let row=4;row<100;row++)for(let col=7;col<97;col++){
    const x=x0+col*cell,z=z0+row*cell,at=row*104+col
    if(z*side<size.z*.12||height[at]<bounds.min.y+.31*size.y||blocked[at])continue
    const rear=air?.54:jeep?.83:.84
    const lateral=air?.236:.328
    const rank=Math.abs(col*cell/size.x-rear)+Math.abs(z*side/size.z-lateral)
    if(rank>=best||!air&&col*cell/size.x<(jeep?.71:.60))continue
    let lo=Infinity,hi=-Infinity,guard=0
    for(let i=-3;i<=3;i++)for(let j=-6;j<=6;j++){
     const n=at+i*104+j
     lo=Math.min(lo,height[n]);hi=Math.max(hi,height[n])
     guard+=blocked[n]
    }
    if(hi-lo>cell*1.16||guard>7)continue
    const score=rank+(hi-lo)/cell*.174+guard*.024
    if(score<best){best=score;location={x,z,hi,lo,side,cell}}
   }
   if(location)pads.push(location)
  }
  return pads
 }
 if(!person&&!alien)for(const {x,z,side,hi,lo,cell} of deck()){
  const length=cell*11,width=cell*5.3
  const tall=!air&&faction!=='JP'&&side<0&&role!=='06'&&role!=='03'
  const h=cell*(tall?2.7:.46)
  const base=hi+h
  const margin=.25*cell
  block(seal,x,(lo+hi)*.5,z,length*.96,hi-lo+.22*cell,width*.96)
  block(dark,x,hi+h*.45,z,length,h,width)
  block(metal,x,base,z,length+margin,.17*cell,width+margin)
  block(tall?trim:dark,x,base+.14*cell,z,length*.95,cell*.21,width*.88)
  if(tall){
   for(const dir of [-1,1]){
    const cx=x+dir*.29*length
    block(seal,cx,base+.29*cell,z,.61*cell,cell*.15,width)
    block(seal,cx,hi+h*.5,z-width*.51,.61*cell,h,.18*cell)
    block(metal,cx,base-.41*cell,z-width*.53,.91*cell,.69*cell,.23*cell)
   }
   block(markings,x,base+.255*cell,z,cell*2.17,.052*cell,.74*cell)
   for(const sign of [-1,1]){
    const rx=x+sign*length*.455,rz=z+side*width*.49
    block(dark,rx,hi+h*.5,rz,.41*cell,h+.49*cell,.38*cell)
    block(metal,rx,base+.19*cell,rz,.52*cell,.25*cell,.46*cell)
   }
   const grab=z+side*width*.306
   rod(dark,point(x-length*.135,base+.58*cell,grab),point(x+length*.135,base+.58*cell,grab),cell*.16)
   for(const dir of [-1,1])block(seal,x+dir*length*.122,base+.386*cell,grab,cell*.47,cell*.57,cell*.48)
  }else{
   for(let i=0;i<7;i++)block(metal,x+(i-3)*cell,base+.27*cell,z,.48*cell,.29*cell,.655*width)
   for(const dir of [-1,1])block(dir===side?markings:trim,x+dir*.416*length,base+.23*cell,z,.65*cell,.25*cell,width*.709)
  }
 }
 if(!items.length)return
 const geometry=mergeGeometries(items)
 for(const item of items)item.dispose()
 const detail=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:person?.69:.53,metalness:person?.16:.38}))
 detail.name=person?'Field harness':'Deck fittings'
 hull.add(detail)
}
