'use strict'
function contactShadow(T,object,bounds){
 const dim=384,mid=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
 const span=Math.max(size.x,size.z),width=span*1.48,scale=dim/width
 const layer=()=>{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=dim
  return canvas.getContext('2d')
 }
 const layers=[layer(),layer(),layer()],result=layer()
 const point=new T.Vector3()
 object.updateMatrixWorld(true)
 object.traverse(node=>{
  if(!node.isMesh)return
  const {index,attributes}=node.geometry,positions=attributes.position
  const coords=new Float32Array(positions.count*3)
  for(let i=0;i<positions.count;i++){
   point.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld)
   coords[3*i]=dim*.5+scale*(point.x-mid.x)
   coords[3*i+1]=dim*.5+scale*(point.z-mid.z)
   coords[3*i+2]=(point.y-bounds.min.y)/span
  }
  const lookup=i=>3*(index?index.getX(i):i)
  for(let i=0;i<(index?.count||positions.count);i+=3){
   const a=lookup(i),b=lookup(i+1),c=lookup(i+2)
   const h=(coords[a+2]+coords[b+2]+coords[c+2])/3
   if(h>.32)continue
   const layer=layers[h<.036?0:h<.15?1:2]
   layer.beginPath()
   layer.moveTo(coords[a],coords[a+1]);layer.lineTo(coords[b],coords[b+1])
   layer.lineTo(coords[c],coords[c+1]);layer.closePath();layer.fill()
  }
 })
 for(const [idx,blur,strength] of [[2,19,.37],[1,10,.48],[0,3,.81]]){
  result.filter='blur('+blur+'px)'
  result.globalAlpha=strength
  result.drawImage(layers[idx].canvas,0,0)
 }
 const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(result.canvas),transparent:true,
  depthWrite:false,toneMapped:false,color:0x101216,polygonOffset:true,polygonOffsetFactor:-1})
 const plane=new T.Mesh(new T.PlaneGeometry(width,width),mat)
 plane.rotation.x=-Math.PI/2
 plane.position.set(mid.x,.018,mid.z)
 return plane
}
// R = cut paint and pits, G = uneven pigment, B = runoff, A = micrograin.
function createSurfaceFinish(T,soil=new T.Color(.17,.145,.106)){
 const side=1024
 let state=72819
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 function canvas(w,h){
  const image=document.createElement('canvas')
  image.width=w;image.height=h
  return image.getContext('2d',{willReadFrequently:true})
 }
 const packed=new Uint8Array(side*side*4)
 function channel(id,ctx){
  const bytes=ctx.getImageData(0,0,side,side).data
  for(let i=0;i<bytes.length;i+=4)packed[i+id]=bytes[i]
 }
 function grain(layers){
  const ctx=canvas(side,side)
  ctx.fillStyle='#888';ctx.fillRect(0,0,side,side)
  for(const [width,height,weight] of layers){
   const patch=canvas(width,height)
   const data=patch.createImageData(width,height)
   for(let i=0;i<data.data.length;i+=4){
    const level=random()*255
    data.data[i]=data.data[i+1]=data.data[i+2]=level;data.data[i+3]=255
   }
   patch.putImageData(data,0,0)
   ctx.globalAlpha=weight
   ctx.drawImage(patch.canvas,0,0,side,side)
  }
  return ctx
 }
 const wear=canvas(side,side)
 wear.fillStyle='black';wear.fillRect(0,0,side,side)
 for(let i=0;i<4200;i++){
  const x=random()*side,y=random()*side
  const angle=random()*Math.PI*2,length=.7+random()**10*78
  wear.lineWidth=.48+random()**3*1.3;wear.strokeStyle='white'
  wear.globalAlpha=.17+random()*.72
  wear.beginPath();wear.moveTo(x,y)
  wear.lineTo(x+Math.cos(angle)*length,y+Math.sin(angle)*length);wear.stroke()
  wear.fillStyle='white'
  if(i%7===0)for(let k=0;k<18;k++){
   const f=random()
   wear.fillRect(x+random()*19,y+random()*12,.2+f*f*3,.4+random()*2)
  }
 }
 channel(0,wear)
 channel(1,grain([[7,7,1],[19,19,.47],[55,55,.43],[135,135,.39],[340,340,.35]]))
 channel(2,grain([[36,3,1],[136,9,.51],[417,17,.42],[997,53,.29]]))
 channel(3,grain([[490,490,1],[1024,1024,.76]]))
 const texture=new T.DataTexture(packed,side,side)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter
 texture.anisotropy=4;texture.needsUpdate=true
 // Bake the curved overlaps once. R is recess depth, G the lip, B the facet, A pitting.
 let lamellaMap
 function shellTexture(){
  if(lamellaMap)return lamellaMap
  const ctx=canvas(side,side)
  const cols=8,rows=9
  ctx.fillStyle='rgb(0,0,116)'
  ctx.fillRect(0,0,side,side)
  for(let col=cols-1;col>=0;col--)for(let row=0;row<rows;row++){
   const x=side*(col+.27*random())/cols
   const y=side*(row+.5*(col%2)+.13*random())/rows
   const length=59+random()*45,shoulder=25+random()*32,tip=random()*33-16
   const plate=new Path2D()
   plate.moveTo(-153,-82)
   plate.bezierCurveTo(-39,-71,length-shoulder,-56,length-8,tip-12)
   plate.quadraticCurveTo(length+4,tip,length-7,tip+10)
   plate.bezierCurveTo(length-shoulder*.74,44,-76,70,-153,81)
   plate.closePath()
   const value=75+Math.floor(96*random())
   const stain=ctx.createLinearGradient(-80,-54,length,48)
   stain.addColorStop(0,'rgb(0,0,'+(value+31)+')')
   stain.addColorStop(.57,'rgb(0,0,'+value+')')
   stain.addColorStop(1,'rgb(0,0,'+(value-34)+')')
   const cut=1.8+random()*2.1
   for(const offsetX of [-side,0,side])for(const offsetY of [-side,0,side]){
    const px=x+offsetX,py=y+offsetY
    if(px< -116||px>side+168||py< -90||py>side+90)continue
    ctx.save();ctx.translate(px,py)
    ctx.fillStyle='rgb(103,0,68)';ctx.fill(plate)
    ctx.translate(-6,0);ctx.fillStyle='rgb(239,0,58)';ctx.fill(plate)
    ctx.translate(-cut,0);ctx.fillStyle='rgb(0,221,'+value+')';ctx.fill(plate)
    ctx.translate(-3.1,0);ctx.fillStyle=stain;ctx.fill(plate)
    ctx.restore()
   }
  }
  const filtered=canvas(side,side)
  filtered.filter='blur(1.35px)'
  for(const x of [-side,0,side])for(const y of [-side,0,side])filtered.drawImage(ctx.canvas,x,y)
  const data=filtered.getImageData(0,0,side,side).data
  ctx.fillStyle='black';ctx.fillRect(0,0,side,side)
  ctx.fillStyle='white'
  for(let i=0;i<2600;i++){
   const x=random()*side,y=random()*side,diameter=.53+2.9*random()**6
   ctx.globalAlpha=.24+.74*random()
   ctx.beginPath();ctx.ellipse(x,y,diameter,diameter*.57,random()*3,0,2*Math.PI);ctx.fill()
  }
  const pits=ctx.getImageData(0,0,side,side).data
  for(let i=0;i<data.length;i+=4)data[i+3]=pits[i]
  lamellaMap=new T.DataTexture(new Uint8Array(data.buffer),side,side)
  lamellaMap.wrapS=lamellaMap.wrapT=T.RepeatWrapping
  lamellaMap.generateMipmaps=true
  lamellaMap.minFilter=T.LinearMipmapLinearFilter;lamellaMap.magFilter=T.LinearFilter
  lamellaMap.anisotropy=4;lamellaMap.needsUpdate=true
  return lamellaMap
 }
 const typeIds=['01','02','03','04','05A','05B','05C','05D','05F','06','07','08','09','10','11']
 const labels=typeIds.concat(Array.from({length:13},(_,i)=>'B'+String(i+1).padStart(2,'0')))
 const ink=canvas(1024,1024)
 labels.forEach((code,i)=>{
   ink.save()
   ink.translate(i%4*256,Math.floor(i/4)*128)
   ink.fillStyle='#fff'
   ink.font='900 111px Arial'
   ink.textAlign='center'
   ink.fillText(code,128,99,206)
   ink.clearRect(16,59,215,5)
   ink.fillRect(23,27,4,71)
   ink.fillRect(229,27,4,71)
   for(let j=0;j<45;j++)ink.fillRect(23+j*4.71,109,1+random()*2,6)
   ink.restore()
 })
 const stencil=new T.CanvasTexture(ink.canvas)
 stencil.anisotropy=4
 // Mark in original panel coordinates so markings stay attached when a part turns.
 function labelPanels(geometry,pose,code,body){
  const {position,normal}=geometry.attributes
  const marks=new Uint16Array(2*position.count)
  geometry.setAttribute('stencilUV',new T.BufferAttribute(marks,2,true))
  if(code<0)return
  const indices=geometry.index?.array
  if(!indices)return
  const parent=Uint32Array.from({length:position.count},(_,i)=>i)
  function leader(i){
   while(parent[i]!==i)i=parent[i]=parent[parent[i]]
   return i
  }
  for(let i=0;i<indices.length;i+=3){
   const a=leader(indices[i])
   parent[leader(indices[i+1])]=a
   parent[leader(indices[i+2])]=a
  }
  const panels=new Map()
  for(let i=0;i<parent.length;i++){
   const root=leader(i)
   if(!panels.has(root))panels.set(root,[])
   panels.get(root).push(i)
  }
  const center=new T.Vector3(),point=new T.Vector3(),face=new T.Vector3(),tangent=new T.Vector3(),up=new T.Vector3()
  const candidates=[[],[],[]]
  for(const vertices of panels.values()){
   if(vertices.length<4||vertices.length>22)continue
   face.fromBufferAttribute(normal,vertices[0]).transformDirection(pose)
   if(face.y<-.25)continue
   up.set(0,1,0)
   if(face.y>.66)up.set(0,0,-1)
   tangent.crossVectors(up,face).normalize()
   up.crossVectors(face,tangent)
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,flat=true
   center.set(0,0,0)
   for(const i of vertices){
    point.fromBufferAttribute(normal,i).transformDirection(pose)
    if(point.dot(face)<.96){flat=false;break}
    point.fromBufferAttribute(position,i).applyMatrix4(pose)
    center.add(point)
    const x=point.dot(tangent),y=point.dot(up)
    x0=Math.min(x0,x);x1=Math.max(x1,x)
    y0=Math.min(y0,y);y1=Math.max(y1,y)
   }
   if(!flat)continue
   center.divideScalar(vertices.length)
   const width=Math.min(x1-x0,(y1-y0)*2)
   if(width<(code>=14?1.24:.39))continue
   const span=Math.min(code>=14?1.25:.7,width*.74)
   const weight=span*(1+Math.min(3,center.y)*.32)*(1+Math.abs(center.z)*.27)*
     (.15+Math.max(face.y,Math.abs(face.z))**7)*(1+.18*Math.abs(center.x))
   const key=face.y>.66?0:Math.abs(face.z)>.68?(face.z>0?1:2):3
   if(key===3)continue
   const cx=(x1+x0)/2,cy=(y1+y0)/2
   center.addScaledVector(tangent,cx-center.dot(tangent))
   center.addScaledVector(up,cy-center.dot(up))
   candidates[key].push({vertices,weight,u:tangent.clone(),v:up.clone(),cx,cy,span,center:center.clone(),face:face.clone()})
  }
  const ray=new T.Raycaster()
  const hits=[]
  const surfaces=[]
  body.traverse(node=>{
   if(!node.isMesh)return
   if(!node.geometry.boundingBox)node.geometry.computeBoundingBox()
   surfaces.push({node,box:node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld)})
  })
  const selected=candidates.map(group=>group.sort((a,b)=>b.weight-a.weight).slice(0,8).find(panel=>{
   // Skip labels under a hatch or on the inside of another part.
   for(const [x,y] of [[0,0],[.32,0],[-.32,0],[0,.17],[0,-.17]]){
    hits.length=0
    point.copy(panel.center).addScaledVector(panel.face,.003)
    point.addScaledVector(panel.u,panel.span*x).addScaledVector(panel.v,panel.span*y)
    ray.set(point,panel.face)
    for(const {node,box} of surfaces){
     if(!ray.ray.intersectsBox(box))continue
     node.raycast(ray,hits)
     if(hits.length)return false
    }
   }
   return true
  }))
  for(const panel of selected)if(panel){
   const {vertices,u,v,cx,cy,span}=panel
   for(const i of vertices){
    point.fromBufferAttribute(position,i).applyMatrix4(pose)
    marks[i*2]=Math.round((.5+(point.dot(u)-cx)/span*.016)*65535)
    marks[i*2+1]=Math.round((.5+(point.dot(v)-cy)/span*.032)*65535)
   }
  }
 }
 const vertex=`
 varying vec3 finishPos;
 varying vec3 finishNormal;
 varying vec2 weather;
 varying float groundHeight;
 varying vec2 stamp;
 `
 const fragment=vertex+`
 uniform sampler2D surfaceField;
 uniform vec4 coating;
 uniform vec3 soilTint;
 uniform vec2 siding;
 uniform vec4 enamel;
 uniform sampler2D labelMap;
 vec4 grainField(vec3 p,vec3 weights){
  return texture2D(surfaceField,p.zy)*weights.x+
   texture2D(surfaceField,p.xz)*weights.y+
   texture2D(surfaceField,p.xy)*weights.z;
 }
 `
 const finish=`
  vec3 faceN=normalize(finishNormal);
  vec3 weights=pow(abs(faceN),vec3(6.));
  weights/=dot(weights,vec3(1.));
  vec3 local=finishPos*coating.z;
  vec4 field=grainField(local,weights);
  vec4 fine=grainField(local*3.13+vec3(.13,.72,.37),weights);
  vec2 broadUV=finishPos.xz*vec2(.138,.156)+finishPos.y*vec2(.055,.18);
  vec4 broad=texture2D(surfaceField,broadUV);
  float wear=weather.x;
  float ao=weather.y;
  float mottled=field.g-.5;
  float micro=fine.a+field.a-1.;
  float scratches=max(field.r,fine.r*.72);
  float grain=(micro*.27+mottled+fine.g*.49-.245);
  float runoff=(field.b-.5)*(1.-abs(faceN.y));
  float patina=(broad.g-.5)*1.5+mottled*.56;
  float exposed=coating.x;
  float fabric=coating.y;
  float loss=smoothstep(.5,.95,wear*.91+grain*.87+scratches*.92);
  float chips=clamp(loss+scratches*.93,0.,1.)*exposed;
  float powder=clamp(smoothstep(.12,.78,ao+mottled*.37+runoff*.44)*.34+
    max(.0,-grain*.56+runoff*.33)*.7,0.,.46);
  float earth=coating.w*clamp(1.07-groundHeight*1.14+grain*1.43+runoff*1.3+patina*.67,0.,1.);
  float grit=powder+earth*.55;
  vec3 pigment=diffuseColor.rgb;
  float marking=0.;
  if(enamel.x>=0.){
   vec2 pen=(stamp-.5)/.016+.5;
   vec2 origin=vec2(mod(enamel.x,4.),floor(enamel.x/4.));
   vec2 decal=(origin+vec2(pen.x,1.-pen.y))/vec2(4.,8.);
   decal.y=1.-decal.y;
   float label=texture2D(labelMap,decal).a;
   float border=max(abs(pen.x-.5),abs(pen.y-.5));
   float coverage=1.-smoothstep(.43,.49,border);
   float dissolve=smoothstep(.19,.59,grain+abs(patina)+scratches*.79);
   marking=label*coverage*(1.-dissolve)*.87;
   vec3 printColor=mix(vec3(.68,.64,.55),vec3(.036,.038,.042),enamel.y);
   pigment=mix(pigment,printColor,marking);
  }
  float opticalGrain=grain*.43+patina+.58*runoff;
  float flake=smoothstep(.06,.17,opticalGrain+.37*(broad.b-.5));
  float glaze=smoothstep(.15,.21,-opticalGrain+.12*mottled);
  pigment*=1.+enamel.z*(.09*glaze-.34*flake);
  pigment*=1.-smoothstep(.18,.58,runoff+patina*.36)*.38;
  float streaks=smoothstep(.07,.33,runoff+.24*patina);
  pigment*=max(.43,1.+mottled*.57+micro*.22+patina*(.59+siding.x*.53)+(.5-fine.g)*.33);
  pigment*=1.-streaks*(.22+.19*siding.x);
  pigment=mix(pigment,mix(vec3(.12,.093,.063),soilTint,earth*.8)*(.79-ao*.65),min(.68,grit*.58));
  pigment*=1.-ao*.66;
  pigment*=1.+wear*.26;
  vec3 exposedMetal=mix(vec3(.054,.043,.036),vec3(.44,.421,.38),smoothstep(.01,.56,grain+.59*wear));
  pigment=mix(pigment,exposedMetal*(.83+grain*.58),chips);
  pigment*=1.-smoothstep(.58,.88,scratches)*.54;
  float relief=0.;
  if(siding.x>.0){
    vec2 sheetUV=abs(faceN.y)>.68?finishPos.xz:
      (weights.x>weights.z?finishPos.zy:finishPos.xy);
    vec2 cell=(sheetUV+vec2(.187,.079))*vec2(.79,1.42);
    vec2 cellWidth=max(fwidth(cell),vec2(.0001));
    cell.x+=.5*mod(floor(cell.y),2.);
    vec2 rim=.5-abs(fract(cell)-.5);
    vec2 seams=1.-smoothstep(vec2(.001),vec2(.007,.012)+cellWidth*.62,rim);
    float seam=max(seams.x,seams.y);
    float visible=1.-smoothstep(.1,.53,max(cellWidth.x,cellWidth.y));
    float rivet=length((rim-vec2(.041,.072))*vec2(1.,.56));
    float fastener=1.-smoothstep(.006,.013+.42*cellWidth.x,rivet);
    float tint=fract(dot(floor(cell),vec2(.379,.243)))-.5;
    float edgeDirt=1.-smoothstep(.006,.089,min(rim.x,rim.y*.56));
    float thickness=siding.x*visible;
    float notches=seam*.59+fastener*.56+edgeDirt*(.11+.27*grain);
    pigment*=1.+thickness*(tint*.24-notches);
    pigment=mix(pigment,soilTint*.52,thickness*smoothstep(.1,.39,-patina+ao*.13)*.25);
    relief=thickness*(seam*.004-fastener*.003);
  }
  pigment=mix(pigment,vec3(dot(pigment,vec3(.27,.63,.1))),siding.y);
  float weave=.5+.5*sin(local.x*460.+local.z*390.)*sin(local.y*510.);
  float fade=1.-smoothstep(.35,1.,length(fwidth(local))*120.);
  diffuseColor.rgb=pigment*(1.+(weave-.5)*fabric*.19*fade);
  roughnessFactor=clamp(roughnessFactor+grain*.37+patina*.41+runoff*.24+grit*.29-chips*.35+marking*.11,.24,.98);
  metalnessFactor=mix(metalnessFactor, .79,chips)*(1.-grit*.81)*(1.-marking*.85);
 `
 // Registration positions in local panel space, including the rotating blade.
 const registration={
  '01':[-1.985,1.823,.819,-.091],'02':[.154,1.173,.624,.42],
  '03':[1.398,1.515,.584,.702],'04':[-2.012,0,.643,0,'light'],
  '05A':[-1.293,.233,.364,0,'light'],'06':[-.874,.516,.616,0],
  '07':[-.246,.913,.278,.449,'metal'],'08':[1.769,1.055,.589,.457],
  '09':[.806,2.229,.582,.649],'10':[-.692,2.842,.81,-.23],
  '11':[1.471,1.899,.51,.22]
 }
 const chitin=`
  vec3 shellN=normalize(finishNormal);
  vec3 shellWeights=pow(abs(shellN),vec3(5.));
  shellWeights/=max(.00001,dot(shellWeights,vec3(1.)));
  vec3 shellUV=finishPos*coating.z;
  vec4 field=grainField(shellUV*2.11,shellWeights);
  vec4 broad=texture2D(surfaceField,shellUV.xz*.41+shellUV.y*vec2(.17,.37));
  shellUV.x-=.23*sqrt(shellUV.z*shellUV.z+.002)+.13*shellUV.y;
  shellUV+=.019*sin(shellUV.zxy*vec3(9.1,12.3,8.2)+shellUV.yzx*3.19);
  vec4 lamella=texture2D(shellMap,shellUV.zy)*shellWeights.x+
               texture2D(shellMap,shellUV.xz)*shellWeights.y+
               texture2D(shellMap,shellUV.xy)*shellWeights.z;
  float footprint=length(fwidth(shellUV));
  float closeDetail=1.-smoothstep(.003,.024,footprint);
  float plates=coating.x*(1.-smoothstep(.017,.075,footprint));
  float cavity=weather.y;
  float edge=weather.x*(1.-cavity);
  float intact=.35+.65*smoothstep(.28,.57,broad.g+.19*(field.g-.5));
  float recess=lamella.r*plates*intact;
  float lip=lamella.g*plates*intact;
  float facet=(lamella.b-.445)*plates;
  float mottling=field.g-.5;
  float patina=broad.g-.5;
  float pits=lamella.a*closeDetail*coating.y;
  float fine=(field.a-.5)*closeDetail;
  float scoring=field.r*coating.y*closeDetail;
  float runoff=(field.b-.5)*(1.-abs(shellN.y));
  float polish=clamp(edge*.78+lip*.52+scoring*.54,0.,1.);
  float chip=smoothstep(.32,.94,polish*.77+scoring*.8+mottling*.67+patina*.52)*coating.y;
  float dirt=coating.w*smoothstep(.18,.95,.96-groundHeight*enamel.x+
             cavity*.42+patina*.43+mottling*.8+runoff*.54);
  vec3 paint=diffuseColor.rgb;
  float mineral=enamel.y*clamp(.145+enamel.z+.29*polish+.23*patina+.55*mottling,.08,.59);
  float ore=dot(paint,vec3(.27,.63,.1));
  paint=mix(paint,vec3(.87,.89,.94)*ore,mineral);
  metalnessFactor=mix(metalnessFactor,.735,mineral);
  paint*=max(.63,1.+patina*.59+facet*.69+mottling*.51+fine*.17+runoff*.22);
  paint*=1.-.51*recess-.36*pits;
  paint*=1.+polish*.23;
  vec3 bare=mix(vec3(.087,.086,.099),vec3(.327,.349,.379),smoothstep(.07,.65,polish+mottling));
  paint=mix(paint,bare,chip*.64);
  if(enamel.w>=0.){
   vec2 at=finishPos.xz-registration.xy;
   vec2 xy=vec2(dot(at,orientation),dot(at,vec2(-orientation.y,orientation.x)))/registration.z;
   vec2 uv=vec2(.5)+xy*vec2(1.,-2.);
   vec2 origin=vec2(mod(enamel.w,4.),floor(enamel.w/4.));
   vec2 coord=(origin+vec2(uv.x,1.-uv.y))/vec2(4.,8.);
   float glyph=texture2D(labelMap,vec2(coord.x,1.-coord.y)).a;
   float coverage=(1.-smoothstep(.43,.5,max(abs(xy.x),2.*abs(xy.y))))*smoothstep(.3,.71,shellN.y);
   float fade=1.-smoothstep(.048,.17,length(fwidth(xy)));
   float erase=smoothstep(.11,.42,abs(mottling)+scoring+chip*.61+.056);
   vec3 ink=mix(vec3(.41,.427,.419),vec3(.022,.026,.029),smoothstep(.079,.17,ore));
   paint=mix(paint,ink,glyph*coverage*(1.-erase)*fade*.71);
  }
  paint=mix(paint,soilTint*(.51+mottling*.55),dirt*.49);
  diffuseColor.rgb=paint;
  roughnessFactor=clamp(roughnessFactor+patina*.22+facet*.17+mottling*.17+fine*.09+
                      .18*recess+.16*pits+.25*dirt-.087*polish-.045*chip,.315,.965);
  metalnessFactor=mix(metalnessFactor,.81,chip*.65)*(1.-.72*dirt)*(1.-.21*recess);
  float shellHeight=(.0024*lip-.005*recess+.0035*facet-.0014*pits-.001*scoring+
                    (.0011*mottling+.00042*fine)*closeDetail)/max(.1,coating.z*4.);
 `
 function shellMaterial(mat,id,person){
  const name=mat.name
  const film=name==='signal'
  const shell=/^(body|light|accent|shade)$/.test(name)
  const soft=/rubber|suit|fabric|cloth/i.test(name)
  const code=id.slice(3),flying=['07','08','09','10','11'].includes(code)
  const scale=person?.84:code==='07'?.4:code==='11'?.254:.209
  const coating=new T.Vector4(film?.6:shell?1:0,soft?.08:film?.74:1,scale,flying?0:1)
  const kit=code.startsWith('05')
  const plate=registration[code]||(kit?[-1.293,.233,.364,0]:null)
  const useStamp=plate&&name===(plate[4]||'signal')
  const enamel=new T.Vector4(person?1.89:.89,film?1:0,kit?.127:0,useStamp?typeIds.indexOf(code):-1)
  if(shell||film)mat.envMapIntensity*=1.14
  mat.onBeforeCompile=shader=>{
   shader.uniforms.surfaceField={value:texture}
   shader.uniforms.shellMap={value:shellTexture()}
   shader.uniforms.labelMap={value:stencil}
   shader.uniforms.registration={value:plate?new T.Vector3(...plate):new T.Vector3(0,0,1)}
   shader.uniforms.orientation={value:new T.Vector2(Math.cos(plate?.[3]||0),Math.sin(plate?.[3]||0))}
   shader.uniforms.coating={value:coating}
   shader.uniforms.soilTint={value:soil}
   shader.uniforms.enamel={value:enamel}
   shader.vertexShader='attribute float restHeight;\n'+vertex+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nfinishPos=position;finishNormal=normal;weather=uv;groundHeight=restHeight;')
   shader.fragmentShader='uniform sampler2D shellMap; uniform vec3 registration; uniform vec2 orientation;\n'+fragment+shader.fragmentShader
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+chitin)
    .replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec3 shellDx=dFdx(-vViewPosition),shellDy=dFdy(-vViewPosition);
     vec3 along=cross(shellDy,normal),across=cross(normal,shellDx);
     float detShell=dot(shellDx,along);
     vec3 slope=dFdx(shellHeight)*along+dFdy(shellHeight)*across;
     vec3 gradient=sign(detShell)*slope/max(abs(detShell),.0000001);
     gradient*=.16/(.16+length(gradient));
     roughnessFactor+=min(.085,length(gradient)*.69);
     normal=normalize(normal-gradient);
    `)
    .replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     vec3 shellEye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     float grazing=pow(1.-clamp(dot(normal,shellEye),0.,1.),3.);
     float filmStrength=coating.x*grazing*(1.-dirt)*(.92+patina*.52);
     vec3 filmTint=mix(vec3(1.),vec3(1.05,1.12,1.31),filmStrength);
     reflectedLight.directSpecular*=filmTint;
     reflectedLight.indirectSpecular*=filmTint;
     reflectedLight.indirectDiffuse+=paint*(.062+.106*enamel.y)*(1.-cavity);
    `)
  }
  mat.customProgramCacheKey=()=>'riftline-shell-3'
  mat.needsUpdate=true
 }
 return (body,id)=>{
  const materials=new Set(),alien=id.startsWith('AX'),person=id.includes('-I')
  const building=id.startsWith('B')
  const ground=!(alien||['07','08','09','10','11'].includes(id.slice(3)))
  body.updateMatrixWorld(true)
  const frame=new T.Matrix4().copy(body.matrixWorld).invert()
  const point=new T.Vector3()
  body.traverse(node=>{
   if(!node.isMesh)return
   const positions=node.geometry.attributes.position
   const heights=new Float32Array(positions.count)
   const pose=new T.Matrix4().multiplyMatrices(frame,node.matrixWorld)
   for(let i=0;i<positions.count;i++)heights[i]=point.fromBufferAttribute(positions,i).applyMatrix4(pose).y
   node.geometry.setAttribute('restHeight',new T.BufferAttribute(heights,1))
   const mat=node.material
   const code=mat.name==='body'&&!alien&&!person?(building?typeIds.length-1+Number(id.slice(1)):typeIds.indexOf(id.slice(3))):-1
   labelPanels(node.geometry,pose,code,body)
   if(materials.has(mat))return
   materials.add(mat)
   if(/glass/i.test(mat.name)){
    if(alien){mat.envMapIntensity*=1.3;return}
    mat.color.multiplyScalar(.56);mat.metalness=.54;mat.roughness=.115;mat.emissiveIntensity=.01;mat.envMapIntensity=1.52
    return
   }
   if(/glow|gold|red|mint|shield/i.test(mat.name)){
    if(alien){
     mat.envMapIntensity*=1.16
     if(mat.name==='shield')return
     mat.roughness=Math.max(.235,mat.roughness)
     mat.onBeforeCompile=shader=>{
      shader.uniforms.surfaceField={value:texture}
      const lensVaryings='varying vec3 lensPos; varying vec3 lensAxis;\n'
      shader.vertexShader=lensVaryings+shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\nlensPos=position;lensAxis=normal;')
      shader.fragmentShader='uniform sampler2D surfaceField; '+lensVaryings+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
       #include <emissivemap_fragment>
       vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
       float incidence=clamp(dot(eye,normal),0.,1.);
       vec4 optics=texture2D(surfaceField,lensPos.xz*.91+lensPos.y*.68);
       vec3 axis=normalize(lensAxis);
       float radius=length(axis.xz*1.83);
       float softness=max(.035,fwidth(radius)*.64);
       float visible=1.-smoothstep(.14,.43,softness);
       float iris=1.-smoothstep(.28-softness,.31+softness,radius);
       float bezel=1.-smoothstep(.013,.044+softness,abs(radius-.61));
       float field=mix(.76,1.07,smoothstep(.26,.59,radius))-.54*iris-.57*bezel;
       float core=smoothstep(.21,.96,incidence)*mix(1.,field,visible);
       vec3 halfDir=normalize(eye+vec3(-.51,.77,.48));
       float reflection=pow(max(0.,dot(halfDir,normal)),68.);
       float density=clamp(.61+optics.g*.78-optics.r,.31,1.);
       diffuseColor.rgb*=vec3(.06,.11,.13)*density;
       totalEmissiveRadiance*=mix(vec3(.04,.085,.11),vec3(.8,1.,.89),core)*density;
       totalEmissiveRadiance+=vec3(.58,.72,.76)*reflection*visible;
      `)
     }
     mat.customProgramCacheKey=()=>'riftline-ax-lens-2'
     mat.needsUpdate=true
     return
    }
    mat.emissiveIntensity*=building?.27:.37
    mat.roughness=Math.max(.33,mat.roughness)
    mat.color.multiplyScalar(.5)
    if(mat.name!=='shield'){
     mat.onBeforeCompile=shader=>{
      shader.uniforms.surfaceField={value:texture}
      shader.vertexShader='varying vec3 lensPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\nlensPos=position;')
      shader.fragmentShader='uniform sampler2D surfaceField; varying vec3 lensPos;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
       #include <emissivemap_fragment>
       float lensDust=texture2D(surfaceField,lensPos.xz*.35+lensPos.y*.23).g;
       float line=lensPos.y*14.+lensPos.x*5.;
       float bands=(1.-smoothstep(.0,.18,abs(fract(line)-.5)))*(1.-smoothstep(.04,.49,fwidth(line)));
       float cells=fract((lensPos.x+lensPos.z)*28.);
       float lattice=(1.-smoothstep(.01,.14,abs(cells-.5)))*(1.-smoothstep(.18,.66,fwidth(lensPos.x+lensPos.z)*28.));
       totalEmissiveRadiance*=(.3+1.24*lensDust)*(1.-.67*bands)*(1.-.73*lattice);
       diffuseColor.rgb*=.39+.38*lensDust;
      `)
     }
     mat.customProgramCacheKey=()=>'riftline-lens-2'
    }
    return
   }
   if(alien){shellMaterial(mat,id,person);return}
   const soft=/rubber|suit|fabric|cloth|black|undersuit/i.test(mat.name)
   const paint=/body|shade|accent|white|light|safety/i.test(mat.name)
   const coating=new T.Vector4(soft?.035:paint?.97:.53,person&&soft?1:0,person?1.74:.6,ground?1:0)
   const siding=new T.Vector2(building&&/body|shade|metal|light/.test(mat.name)?.88:
    !person&&paint?.42:0,building&&mat.name==='accent'?.38:0)
   const enamel=new T.Vector4(code,/^(JP|US)/.test(id)||building?1:0,person?1.55:paint?1:.45,0)
   const grey=mat.color.r*.27+mat.color.g*.63+mat.color.b*.1
   mat.color.lerp(new T.Color(grey,grey,grey),mat.name==='accent'?.34:.14)
   if(paint){
    mat.metalness=building?.23:.24
    mat.roughness=Math.min(.78,mat.roughness+(building?.12:.11))
    mat.color.multiplyScalar(mat.name==='accent'?.58:mat.name==='white'?.5:building?.78:grey>.4?.64:.84)
   }
   mat.onBeforeCompile=shader=>{
    shader.uniforms.surfaceField={value:texture}
    shader.uniforms.coating={value:coating}
    shader.uniforms.siding={value:siding}
    shader.uniforms.soilTint={value:soil}
    shader.uniforms.enamel={value:enamel}
    shader.uniforms.labelMap={value:stencil}
    shader.vertexShader='attribute float restHeight; attribute vec2 stencilUV;\n'+vertex+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nfinishPos=position;finishNormal=normal;weather=uv;groundHeight=restHeight;stamp=stencilUV;')
    shader.fragmentShader=fragment+shader.fragmentShader.replace('#include <metalnessmap_fragment>',
     '#include <metalnessmap_fragment>\n'+finish).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 tangentX=dFdx(-vViewPosition),tangentY=dFdy(-vViewPosition);
      vec3 sideA=cross(tangentY,normal),sideB=cross(normal,tangentX);
      float determinantScale=dot(tangentX,sideA);
      float height=(field.a*.42+field.g+.24*fine.a-.51*scratches)*.0017+patina*.003-relief;
      vec3 delta=dFdx(height)*sideA+dFdy(height)*sideB;
      normal=normalize(normal-clamp(sign(determinantScale)*delta/max(abs(determinantScale),.0000001),vec3(-.23),vec3(.23)));
     `)
   }
   mat.customProgramCacheKey=()=>'riftline-finish-5'
   mat.needsUpdate=true
  })
 }
}
