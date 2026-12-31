'use strict'
window.detailUnits=function(T,body,id,mergeGeometries){
 const [faction,role]=id.split('-')
 const alien=faction==='AX',person=role.startsWith('I')
 const air=['07','08','09','10','11'].includes(role)
 const jeep=role.startsWith('05')
 const surfaces=new Set()
 const trim={
  US:0x867657,RU:0x64654e,CN:0x535f4d,JP:0x84888b,AX:0x575466
 }[faction]
 const markings={
  US:0xb7a784,RU:0xa89b74,CN:0xa89d76,JP:0xe2dac9,AX:0xc19660
 }[faction]
 const fieldPattern=`
   vec3 chassis=finishPos*unitFinish.z;
   vec2 printUV=chassis.xz*vec2(.138,.2)+chassis.y*vec2(.074,.12);
   vec4 blotches=texture2D(surfaceField,printUV+vec2(.28,.13));
   float pattern=blotches.g+.23*mottled+.12*runoff;
   float softEdge=.027+.43*fwidth(pattern);
   float mask=smoothstep(.54-softEdge,.54+softEdge,pattern);
   float shadowTone=1.-smoothstep(.42-softEdge,.42+softEdge,pattern);
   float fading=1.-smoothstep(.015,.14,length(fwidth(printUV)));
   float paintMask=unitFinish.x*fading*(1.-marking)*(1.-chips);
   vec3 topcoat=pigment*mix(vec3(1.),vec3(.65,.7,.69),mask);
   topcoat=mix(topcoat,pigment*vec3(1.15,1.13,1.07),shadowTone);
   pigment=mix(pigment,topcoat,paintMask);
   float bevel=smoothstep(.17,.76,wear)*(1.-ao);
   float abrasion=bevel*smoothstep(.28,.65,field.g+.3*micro);
   float rust=smoothstep(.015,.39,runoff+ao*.35)*smoothstep(.14,.5,ao);
   float rivulet=rust*unitFinish.x*(1.-earth);
   pigment*=1.-rivulet*vec3(.23,.38,.46);
   float rub=abrasion*unitFinish.y;
   pigment=mix(pigment,vec3(.45,.414,.375),.46*rub);
   float lower=1.-smoothstep(.11,1.31,groundHeight*unitFinish.w+grain*.8);
   float spots=smoothstep(.03,.29,grain+.43*runoff+.33*abs(micro));
   float splash=coating.w*lower*(.16+.52*spots)*(1.-marking);
   pigment=mix(pigment,soilTint*(.42+.71*field.g)*(1.-ao*.73),splash);
   pigment*=1.-.27*ao;
   roughnessFactor-=.08*unitFinish.y+.135*rub-.16*splash;
   metalnessFactor=mix(metalnessFactor,.64,rub)*(1.-.65*splash);
 `
 const ceramic=`
   float faceted=coating.x*smoothstep(.09,.39,facet+.33*patina);
   float tide=sin(22.*shellUV.x+8.*shellUV.y+13.*abs(shellUV.z)+3.2*patina);
   float sheen=coating.x*(.52+.48*tide)*(1.-dirt)*(1.-cavity);
   paint*=mix(vec3(1.),vec3(.73,.83,.91),faceted);
   paint*=1.-.26*cavity;
   paint+=vec3(.017,.031,.043)*sheen;
   paint=mix(paint,vec3(.38,.347,.299),edge*intact*.28);
   roughnessFactor-=.088*sheen+.035*coating.x;
 `
 body.traverse(node=>{
  if(!node.isMesh)return
  const mat=node.material
  if(surfaces.has(mat))return
  surfaces.add(mat)
  const name=mat.name
  if(/glass/i.test(name)){
   node.geometry.computeBoundingBox()
   const pane=node.geometry.boundingBox
   const span=new T.Vector2(pane.min.y,1/Math.max(.02,pane.max.y-pane.min.y))
   mat.metalness=.23;mat.roughness=.079
   mat.envMapIntensity=1.86
   mat.onBeforeCompile=shader=>{
    shader.uniforms.paneSpan={value:span}
    shader.vertexShader='varying vec3 panePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npanePos=position;')
    shader.fragmentShader='varying vec3 panePos;\nuniform vec2 paneSpan;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     vec3 incident=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     float edgeLight=1.-clamp(dot(normal,incident),0.,1.);
     vec3 skyDir=inverseTransformDirection(reflect(-incident,normal),viewMatrix);
     float paneY=clamp((panePos.y-paneSpan.x)*paneSpan.y,0.,1.);
     float elevation=skyDir.y+.56*(paneY-.61)+.038*panePos.z;
     float horizon=smoothstep(-.07,.09,elevation);
     vec3 laminate=mix(vec3(.015,.011,.008),vec3(.043,.106,.151),horizon)*(.15+1.68*paneY);
     laminate+=vec3(.105,.091,.057)*(1.-smoothstep(.0,.19,abs(elevation-.04)));
     float tint=paneY+.12*panePos.z+.25*skyDir.x;
     float glow=1.-smoothstep(.006,.108,abs(tint-.67));
     laminate+=vec3(.07,.085,.093)*glow*horizon;
     reflectedLight.indirectDiffuse+=laminate*(.72+.56*edgeLight);
     reflectedLight.indirectSpecular*=mix(vec3(.46,.79,.89),vec3(1.,.91,.74),edgeLight);
    `)
   }
   mat.customProgramCacheKey=()=>'coated-glass-1'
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
    shader.fragmentShader='uniform vec4 unitFinish;\n'+shader.fragmentShader.replace('float weave=',fieldPattern+'\n float weave=')
   }
  }
  mat.customProgramCacheKey=()=>key+'-field-1'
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
