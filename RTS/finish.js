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
  if(enamel.w>.5){
   vec2 ridgeUV=vec2(local.x-local.z*.5,local.y*.79+local.z);
   float bias=sin(12.*ridgeUV.x+8.*ridgeUV.y)*.7;
   float band=(ridgeUV.y+.29*ridgeUV.x)*53.+bias+patina*.8;
   float stripe=sin(band)*(1.-smoothstep(.5,3.14,fwidth(band)));
   pigment*=1.+stripe*.18+flake*.15;
   pigment*=mix(vec3(.68,.74,.91),vec3(1.,.93,.74),glaze);
  }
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
    mat.color.multiplyScalar(.56);mat.metalness=.54;mat.roughness=.115;mat.emissiveIntensity=.01;mat.envMapIntensity=1.52
    return
   }
   if(/glow|gold|red|mint|shield/i.test(mat.name)){
    mat.emissiveIntensity*=building?.27:alien?.18:.37
    mat.roughness=Math.max(.33,mat.roughness)
    if(alien){
     mat.emissive.lerp(new T.Color(.41,.68,.34),.43)
     mat.color.lerp(new T.Color(.42,.55,.25),.39).multiplyScalar(.25)
    }else mat.color.multiplyScalar(.5)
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
   const soft=/rubber|suit|fabric|cloth|black|undersuit/i.test(mat.name)
   const paint=/body|shade|accent|white|light|safety/i.test(mat.name)
   const coating=new T.Vector4(soft?.035:alien?.16:paint?.97:.53,person&&soft?1:0,person?1.74:alien?.47:.6,ground?1:0)
   const siding=new T.Vector2(building&&/body|shade|metal|light/.test(mat.name)?.88:
    !person&&!alien&&paint?.42:0,alien?.48:building&&mat.name==='accent'?.38:0)
   const enamel=new T.Vector4(code,/^(JP|US)/.test(id)||building?1:0,person?1.55:paint?1:.45,alien?1:0)
   if(!alien){
    const grey=mat.color.r*.27+mat.color.g*.63+mat.color.b*.1
    mat.color.lerp(new T.Color(grey,grey,grey),mat.name==='accent'?.34:.14)
    if(paint){
     mat.metalness=building?.23:.24
     mat.roughness=Math.min(.78,mat.roughness+(building?.12:.11))
     mat.color.multiplyScalar(mat.name==='accent'?.58:mat.name==='white'?.5:building?.78:grey>.4?.64:.84)
    }
   }else{
    mat.roughness=Math.max(.41,mat.roughness*.95)
    mat.metalness=Math.max(.31,mat.metalness)
    mat.color.multiplyScalar(.78)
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
