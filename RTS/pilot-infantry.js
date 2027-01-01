'use strict'
window.createPilotInfantry=function({T,code,faction}){
 const frame=new T.Group(),rig=new T.Group()
 const {PI,sin,cos,min,max}=Math
 const point=(...xyz)=>new T.Vector3(...xyz)
 const clamp=value=>min(1,max(0,value))
 const factionColors={
  US:[0x7c8270,0xc3bb98,0x99e5ff],RU:[0x606958,0xa9ae8e,0xffaf60],
  CN:[0x667780,0xb3b9bb,0xffb391],JP:[0x929b9c,0xd6d6c8,0x86f1ef],AX:[0x595979,0x9991bd,0xc3a2ff]
 }
 const [paint,trim,accent]=factionColors[faction]||factionColors.US
 const [designation,signal]={
  I1:['PULSE',accent],I2:['ARC',0xffbd4c],I3:['PRISM',0x74dbff],I4:['VEIL',0xc49bff],I5:['REPAIR',0x77ffb6],
  I6:['MEDIC',0x63ffca],I7:['LUNARA',0xff89c8]
 }[code]
 const black=0x14191c,dark=0x253035,iron=0x414c51,steel=0x859092,rim=0xb8c3c3
 const amber=0xe99b32,leather=0x393b39,cloth=0x55574b
 frame.name=faction+'-'+code+' '+designation
 const ratio=new T.Group()
 ratio.scale.set(.58,1,1)
 frame.add(ratio);ratio.add(rig)
 const tip=new T.Object3D()
 rig.add(tip)
 frame.userData.tip=tip
 function texture(size,weave){
  const surface=document.createElement('canvas')
  surface.width=surface.height=size
  const pen=surface.getContext('2d'),pixels=pen.createImageData(size,size)
  let seed=3050
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let y=0;y<size;y++){
   const grain=weave?0:random()*11
   for(let x=0;x<size;x++){
    const thread=weave?sin((x+y)*1.1)*18+cos((x-y)*1.1)*21:0
    const level=180+grain+thread+random()*60,at=(y*size+x)*4
    pixels.data.set([level,level,level,255],at)
   }
  }
  pen.putImageData(pixels,0,0)
  if(weave){
   for(let i=0;i<104;i++){
    const x=Math.floor(random()*32)*4,y=Math.floor(random()*32)*4
    pen.fillStyle=i%2?'#151d2280':'#575d517a'
    for(let j=0;j<4;j++)pen.fillRect(x+Math.floor(random()*4)*4,y+j*4,4+Math.floor(random()*4)*4,4)
   }
   for(let i=0;i<size;i+=16){
    pen.fillStyle='#19181255';pen.fillRect(i,0,1,size);pen.fillRect(0,i,size,1)
    pen.fillStyle='#ffffff4d';pen.fillRect(i+1,0,1,size);pen.fillRect(0,i+1,size,1)
   }
  }
  if(!weave)for(let i=0;i<680;i++){
   const x=random()*size,y=random()*size,line=random()**5*31
   pen.strokeStyle=i%3?'#faf8e6ab':'#08101791'
   pen.lineWidth=.2+random()**2
   pen.beginPath();pen.moveTo(x,y);pen.lineTo(x+line,y+line*(random()-.5));pen.stroke()
  }
  const map=new T.CanvasTexture(surface)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
  return map
 }
 const brushed=texture(256,false),textile=texture(128,true)
 const finish=(map,metalness,roughness,bumpScale)=>new T.MeshStandardMaterial({
  vertexColors:true,map,metalness,roughness,roughnessMap:map,bumpMap:map,bumpScale,envMapIntensity:.72
 })
 const hard=finish(brushed,.48,.55,.00021),soft=finish(textile,.04,.95,.00038)
 const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.1,metalness:.38,envMapIntensity:1})
 const lights=new T.MeshBasicMaterial({vertexColors:true})
 const powered=new T.MeshBasicMaterial({vertexColors:true})
 const batches=new Map(),primitives=new Map()
 function primitive(key,build){
  if(!primitives.has(key))primitives.set(key,build())
  return primitives.get(key)
 }
 const transform=new T.Matrix4(),normalMatrix=new T.Matrix3()
 const pos=point(),normal=point(),scale=point(),rotation=new T.Quaternion(),angles=new T.Euler(),tint=new T.Color()
 const turn=([x=0,y=0,z=0])=>rotation.setFromEuler(angles.set(x,y,z))
 const axis=point(0,1,0)
 function part(source,color,x,y,z,w,h,d,spin,material=hard){
  if(!batches.has(material))batches.set(material,{xyz:[],normals:[],uv:[],rgb:[],indices:[]})
  const batch=batches.get(material),first=batch.xyz.length/3
  const attributes=source.attributes
  const wrap=material===soft&&source.type==='CylinderGeometry'?
   max(1,Math.round((source.parameters.radiusTop+source.parameters.radiusBottom)*PI*7)):0
  transform.compose(pos.set(x,y,z),spin?.isQuaternion?spin:turn(spin||[]),scale.set(w,h,d))
  normalMatrix.getNormalMatrix(transform)
  tint.setHex(color)
  for(let i=0;i<attributes.position.count;i++){
   pos.fromBufferAttribute(attributes.position,i).applyMatrix4(transform)
   normal.fromBufferAttribute(attributes.normal,i).applyNormalMatrix(normalMatrix)
   batch.xyz.push(pos.x,pos.y,pos.z);batch.normals.push(normal.x,normal.y,normal.z)
   const wear=attributes.wear?.getX(i)??1
   batch.rgb.push(tint.r*wear,tint.g*wear,tint.b*wear)
   if(wrap){
    batch.uv.push(attributes.uv.getX(i)*wrap,attributes.uv.getY(i)*h*7)
   }else{
    const freq=material===soft?8:5
    batch.uv.push((pos.x+.58*pos.z)*freq,(pos.y+.49*pos.z)*freq)
   }
  }
  if(source.index)for(const id of source.index.array)batch.indices.push(id+first)
  else for(let i=0;i<attributes.position.count;i++)batch.indices.push(first+i)
 }
 function bake(){
  for(const [material,batch] of batches){
   const geometry=new T.BufferGeometry()
   for(const [attr,data,width] of [['position',batch.xyz,3],['normal',batch.normals,3],['color',batch.rgb,3],['uv',batch.uv,2]]){
    geometry.setAttribute(attr,new T.Float32BufferAttribute(data,width))
   }
   geometry.setIndex(batch.indices)
   rig.add(new T.Mesh(geometry,material))
  }
  for(const item of primitives.values())item.dispose()
  batches.clear();primitives.clear()
 }
 function panel(color,x,y,z,w,h,d,spin,material=hard){
  const geo=primitive('plate',()=>{
   const mesh=new T.BoxGeometry(1,1,1,3,3,3),{position,normal}=mesh.attributes
   const wear=[]
   for(let i=0;i<position.count;i++){
    const corner=point(),edge=point()
    for(let axis=0;axis<3;axis++){
     const value=position.getComponent(i,axis)
     corner.setComponent(axis,.435*Math.sign(value))
     edge.setComponent(axis,Math.abs(value)>.3?Math.sign(value):0)
    }
    wear.push(edge.lengthSq()>1?1.32:.94)
    edge.normalize();corner.addScaledVector(edge,.065)
    position.setXYZ(i,corner.x,corner.y,corner.z);normal.setXYZ(i,edge.x,edge.y,edge.z)
   }
   mesh.setAttribute('wear',new T.Float32BufferAttribute(wear,1))
   return mesh
  })
  part(geo,color,x,y,z,w,h,d,spin,material)
 }
 function pad(color,x,y,z,rx,ry,rz,spin,material=soft){
  part(primitive('pad',()=>new T.SphereGeometry(1,16,10)),color,x,y,z,rx,ry,rz,spin,material)
 }
 function strut(color,start,end,base,top=base,material=hard,segments=16){
  const a=point(...start),b=point(...end),dir=b.clone().sub(a)
  const origin=a.lerp(b,.5),length=dir.length()
  const geo=primitive([segments,base,top].join('/'),()=>new T.CylinderGeometry(top,base,1,segments))
  part(geo,color,origin.x,origin.y,origin.z,1,length,1,rotation.setFromUnitVectors(axis,dir.normalize()),material)
 }
 function tube(color,x,y,z,length,radius,material=hard,sides=24){
  strut(color,[x,y,z-length/2],[x,y,z+length/2],radius,radius,material,sides)
 }
 function band(color,x,y,z,radius,gauge,material=hard){
  const ring=primitive('ring'+gauge/radius,()=>new T.TorusGeometry(1,gauge/radius,8,32))
  part(ring,color,x,y,z,radius,radius,radius,[],material)
 }
 function cable(color,coords,thickness,material=hard){
  const path=new T.CatmullRomCurve3(coords.map(xyz=>point(...xyz)))
  const shape=new T.TubeGeometry(path,28,thickness,8,false)
  part(shape,color,0,0,0,1,1,1,[],material)
  shape.dispose()
 }
 function rivet(x,y,z){
  strut(black,[x+.001,y,z],[x-.002,y,z],.007,.007,hard,12)
  strut(steel,[x-.002,y,z],[x-.003,y,z],.0049,.005,hard,6)
  panel(dark,x-.004,y,z,.001,.0015,.006,[.55])
 }
 function glove(x,y,z){
  const wrist=point(x-.012,y-.04,z+.036)
  const elbow=point(x-.304,y-.234,z+.251)
  const section=amount=>wrist.clone().lerp(elbow,amount).toArray()
  strut(cloth,section(.14),section(1.15),.059,.094,soft)
  strut(black,section(.02),section(.26),.053,.066,soft)
  for(let i=0;i<5;i++)strut(leather,section(.074+i*.027),section(.094+i*.027),.058+i*.0018,.059+i*.0018,soft)
  strut(dark,section(.22),section(.33),.067,.07)
  strut(trim,section(.269),section(.284),.069,.069)
  for(let i=0;i<3;i++){
   const seam=.36+i*.115
   strut(cloth,section(seam),section(seam+.06),.067+i*.004,.076+i*.004,soft)
  }
  const cuff=point(...section(.264))
  panel(black,cuff.x-.023,cuff.y+.054,cuff.z+.026,.078,.026,.048,[.62,-.29,.52])
  panel(iron,cuff.x-.028,cuff.y+.064,cuff.z+.034,.063,.013,.037,[.62,-.29,.52])
  for(let i=0;i<3;i++)panel(accent,cuff.x-.044+i*.012,cuff.y+.063+i*.006,cuff.z+.035+i*.006,.006,.003,.021,[.62,-.29,.52],lights)
  pad(dark,x-.012,y-.037,z+.04,.056,.046,.059,[-.38,.05,.14])
  pad(leather,x+.01,y-.01,z,.052,.046,.062,[-.38,.05,.14])
  panel(black,x-.036,y-.031,z+.039,.045,.057,.078,[-.52,.11,.72])
  panel(iron,x-.048,y-.024,z+.046,.036,.049,.064,[-.52,.11,.72])
  for(let i=0;i<3;i++)panel(dark,x-.062,y-.025+i*.008,z+.047-i*.006,.027,.006,.039,[-.52,.11,.72])
  for(let i=0;i<4;i++){
   const fingerZ=z-.043+i*.025,fingerY=y+.011-i*.004
   pad(leather,x+.001,fingerY,fingerZ,.023,.029,.017,[.12,0,-.2])
   panel(black,x-.033,fingerY+.005,fingerZ,.029,.036,.021,[.12,0,-.12])
   panel(iron,x-.048,fingerY+.008,fingerZ,.005,.019,.017,[.12,0,-.12])
   strut(leather,[x,fingerY-.01,fingerZ],[x+.087,fingerY-.012,fingerZ],.016,.012,soft,10)
  }
  pad(leather,x-.024,y+.034,z+.04,.025,.035,.065,[.63,.19,-.12])
  panel(black,x-.042,y+.037,z+.043,.028,.041,.079,[.63,.19,-.12])
  panel(iron,x-.053,y+.045,z+.036,.013,.027,.048,[.63,.19,-.12])
  for(let i=0;i<3;i++)panel(dark,x-.062,y+.056-i*.007,z+.021+i*.01,.004,.019,.005,[.63,.19,-.12])
 }
 function gauntlet(x,y,z){
  strut(black,[x,y+.028,z],[x,y-.164,z+.055],.039,.044,soft)
  pad(dark,x+.034,y-.081,z+.024,.067,.091,.079,[-.13,.06,.09])
  for(let i=0;i<4;i++){
   const height=y-.033-i*.026,depth=z-.009+i*.009
   pad(leather,x-.005,height,depth,.056,.017,.033,[.2,0,-.13])
   panel(black,x-.051,height,depth,.029,.023,.046,[.21,0,-.13])
   panel(iron,x-.066,height,depth,.004,.014,.032,[.21,0,-.13])
  }
  pad(leather,x-.011,y-.046,z+.046,.034,.054,.039,[.51,0,.42])
  panel(iron,x-.035,y-.044,z+.068,.027,.062,.018,[.37,-.28,.47])
  strut(cloth,[x+.055,y-.115,z+.038],[x+.193,y-.196,z+.191],.071,.097,soft)
  strut(black,[x+.058,y-.11,z+.052],[x+.096,y-.144,z+.088],.072,.083)
  panel(dark,x,y+.016,z+.041,.114,.083,.042,[-.19])
  panel(iron,x,y+.023,z+.062,.105,.073,.01,[-.19])
  for(let i=-2;i<=2;i++)panel(black,x+i*.017,y+.018,z+.068,.009,.039,.004,[-.19])
 }
 const labelCanvas=document.createElement('canvas')
 labelCanvas.width=384;labelCanvas.height=160
 const pen=labelCanvas.getContext('2d'),screen=new T.CanvasTexture(labelCanvas)
 screen.colorSpace=T.SRGBColorSpace;screen.anisotropy=4
 const display=new T.MeshBasicMaterial({map:screen})
 let lastText=''
 function vitals(ready,patient){
  const status=ready?designation:'CYCLE'
  const health=patient?Math.ceil(patient.hp)+' / '+patient.maxHp:'SCAN'
  if(lastText===status+health)return
  lastText=status+health
  pen.fillStyle='#071a1b';pen.fillRect(0,0,384,160)
  pen.fillStyle='#153436'
  for(let x=10;x<384;x+=18)pen.fillRect(x,0,1,160)
  for(let y=8;y<160;y+=18)pen.fillRect(0,y,384,1)
  pen.fillStyle=ready?'#79ffca':'#ffc06d'
  pen.fillRect(17,24,40,14);pen.fillRect(30,11,14,40)
  pen.font='bold 42px Consolas, monospace';pen.fillText(faction+' / '+status,73,45)
  pen.strokeStyle='#79ffca';pen.lineWidth=5
  pen.beginPath();pen.moveTo(15,94)
  for(const [x,y] of [[42,94],[52,85],[61,95],[74,95],[81,107],[90,64],[99,116],[106,94],[122,94],[133,83],[144,94],[162,94]])pen.lineTo(x,y)
  pen.stroke()
  const ratio=patient?clamp(patient.hp/patient.maxHp):0
  pen.fillStyle=patient&&ratio<.35?'#ffc06d':'#d2fff1'
  pen.font='bold 52px Consolas, monospace';pen.textAlign='right'
  pen.fillText(health,370,107,186);pen.textAlign='left'
  for(let i=0;i<18;i++){
   pen.fillStyle=i>=ratio*18?'#244844':ratio<.35?'#ffc06d':'#6bffbf'
   pen.fillRect(15+i*20,129,16,16)
  }
  screen.needsUpdate=true
 }
 function readout(ready,range){
  const status=ready?designation:'CYCLE'
  if(lastText===status+range)return
  lastText=status+range
  pen.fillStyle='#071016';pen.fillRect(0,0,384,160)
  pen.fillStyle=ready?'#'+signal.toString(16).padStart(6,'0'):'#ffab47'
  pen.font='bold 43px Consolas, monospace';pen.fillText(faction+' / '+code,14,50)
  pen.font='bold 53px Consolas, monospace';pen.fillText(status,12,115,201)
  pen.textAlign='right';pen.fillText(range,374,115);pen.textAlign='left'
  for(let i=0;i<18;i++)if(ready||i<5)pen.fillRect(16+i*20,129,15,14)
  screen.needsUpdate=true
 }
 function digital(x,y,z,width,angle=0){
  const height=width/2.4
  panel(black,x,y,z,width+.016,height+.015,.016,[0,angle])
  const face=new T.Mesh(new T.PlaneGeometry(width,height),display)
  face.rotation.y=angle;face.position.set(x+.0082*sin(angle),y,z+.0082*cos(angle))
  rig.add(face)
 }
 function finStack(x,y,z,width,count,step){
  panel(black,x,y,z,width*.92,.014,count*step+.004)
  for(let i=0;i<count;i++){
   const local=z+step*(i-(count-1)/2)
   panel(iron,x,y+.01,local,width,.013,step*.61)
   panel(steel,x,y+.016,local,width*.85,.001,step*.29)
  }
 }
 function shell(color,width,height,start,end,accentColor){
  const length=end-start,mid=(start+end)/2
  panel(dark,0,0,mid,width,height,length)
  panel(black,0,.006,mid,width+.009,height*.72,length*.96)
  for(const side of [-1,1]){
   const x=side*width*.52
   panel(color,x,-.001,mid,.019,height*.83,length*.935)
   panel(accentColor,x*1.055,height*.29,mid,.017,.009,length*.88)
   panel(black,x*1.065,.001,mid,.016,.028,length*.64)
   panel(iron,x*1.105,.001,mid,.014,.019,length*.57)
   for(let i=0;i<7;i++)panel(i<2?dark:signal,x*1.105-.008,.002,mid+.057-.019*i,.002,.007,.012,[],i<2?hard:powered)
   for(const row of [-1,1])panel(iron,x*.78,row*height*.408,mid,.044,.026,length*.91,[0,0,side*row*-.77])
  }
  for(const z of [start+.047,end-.047])for(const y of [-.024,.018])rivet(-width*.52-.011,y,z)
  for(const z of [end-.028,end-.041])panel(accentColor,-width*.52-.011,-.002,z,.002,.053,.007,[-.28])
 }
 function pulse(){
  shell(paint,.105,.129,-.251,.137,trim)
  panel(iron,0,-.059,.088,.086,.11,.099,[-.37])
  panel(black,-.032,-.086,.092,.016,.095,.075,[-.37])
  tube(black,0,0,-.307,.169,.032)
  tube(iron,0,0,-.405,.087,.043,hard,8)
  for(let i=0;i<4;i++)tube(dark,0,0,-.435+i*.019,.012,.046,hard,8)
  tube(accent,0,0,-.371,.003,.045,lights,8)
  panel(paint,0,.014,-.279,.099,.058,.135)
  for(let i=0;i<5;i++)panel(black,-.051,.019,-.316+i*.019,.007,.021,.011,[.2])
  finStack(0,.067,-.158,.085,11,.018)
  panel(black,0,.071,.009,.096,.032,.112)
  for(const side of [-1,1]){
   panel(dark,side*.041,.113,.002,.015,.072,.058,[0,0,side*.09])
   panel(steel,side*.041,.113,.03,.006,.067,.005,[0,0,side*.09])
  }
  panel(dark,0,.148,.002,.09,.015,.061)
  panel(0x1c4958,0,.117,-.024,.069,.047,.005,[],glass)
  panel(accent,0,.118,-.019,.006,.005,.003,[],lights)
  panel(dark,0,.062,.084,.092,.06,.102)
  digital(-.013,.066,.151,.087,-.28)
  panel(iron,-.048,.063,.111,.008,.039,.043,[0,-.28])
  for(let i=0;i<4;i++)panel(iron,0,.093,.057+i*.021,.072,.005,.009)
  strut(iron,[-.047,.078,0],[-.068,.078,0],.019)
  strut(black,[-.068,.078,0],[-.071,.078,0],.012)
  panel(steel,-.073,.078,0,.004,.004,.018,[.5])
  glove(-.069,-.064,-.162)
  gauntlet(.008,-.082,.075)
  tip.position.z=-.45
 }
 function arc(){
  tube(dark,0,0,-.095,.51,.101,hard,12)
  tube(paint,0,0,-.115,.415,.105,hard,12)
  tube(iron,0,0,-.361,.122,.098,hard,12)
  for(const z of [-.405,-.322,-.248,.033,.115]){
   tube(black,0,0,z,.032,.115,hard,12)
   tube(steel,0,0,z-.009,.007,.116,hard,12)
   tube(iron,0,0,z+.006,.015,.118,hard,12)
  }
  for(const z of [-.388,-.348,.073])tube(amber,0,0,z,.022,.109,hard,12)
  panel(dark,0,.08,-.121,.124,.06,.272)
  for(let i=0;i<9;i++)panel(iron,0,.109,-.208+i*.023,.098,.018,.013)
  panel(black,-.092,.002,-.092,.073,.127,.312)
  panel(paint,-.125,-.026,-.107,.033,.086,.257)
  panel(amber,-.144,-.027,-.093,.006,.051,.127)
  for(let i=0;i<5;i++)panel(black,-.148,-.026,-.141+i*.024,.003,.053,.011,[-.38])
  panel(dark,-.115,.05,-.049,.102,.082,.191)
  panel(trim,-.115,.088,-.047,.098,.013,.183)
  tube(black,-.135,.061,-.177,.093,.043)
  tube(steel,-.135,.061,-.206,.012,.046)
  panel(black,-.149,.054,.054,.145,.105,.045,[0,-.28])
  digital(-.17,.056,.089,.109,-.28)
  for(const side of [-1,1])panel(signal,-.17+side*.043,.015,.09+side*.012,.025,.005,.003,[0,-.28],powered)
  cable(black,[[-.12,-.03,.032],[-.119,-.048,.105],[-.058,-.073,.154],[-.027,-.069,.136]],.012)
  for(const z of [-.218,.004])rivet(-.144,-.026,z)
  glove(-.105,-.126,-.238)
  gauntlet(.015,-.102,.076)
  tube(iron,0,0,.16,.019,.098,hard,12)
  tube(black,0,0,.171,.01,.076)
  band(steel,0,0,.177,.068,.002)
  tube(iron,0,0,.177,.007,.055,hard,8)
  for(let i=-2;i<=2;i++)panel(black,0,.016*i,.182,.068,.009,.003)
  tip.position.z=-.43
 }
 function prism(){
  shell(iron,.103,.105,-.304,.122,trim)
  tube(dark,0,0,-.431,.32,.026)
  for(const side of [-1,1]){
   panel(paint,side*.032,0,-.398,.019,.056,.211)
   panel(signal,side*.043,0,-.398,.003,.006,.193,[],powered)
  }
  tube(black,0,0,-.552,.109,.036,hard,10)
  tube(steel,0,0,-.526,.008,.037,hard,10)
  finStack(0,.056,-.204,.059,9,.019)
  for(const z of [-.115,.025]){
   panel(dark,0,.064,z,.061,.062,.036)
   tube(iron,0,.096,z,.032,.051)
   band(black,0,.096,z+.015,.046,.004)
  }
  tube(black,0,.096,-.041,.355,.043)
  tube(iron,0,.096,-.199,.12,.059)
  for(const z of [-.245,-.175,.069])tube(trim,0,.096,z,.007,.061)
  tube(dark,0,.096,.101,.092,.06)
  for(let i=0;i<7;i++)tube(black,0,.096,.078+.008*i,.005,.062)
  band(steel,0,.096,.146,.054,.005)
  tube(black,0,.096,.149,.006,.052)
  pad(0x185872,0,.096,.152,.045,.045,.006,[],glass)
  tube(0x0b2c3f,0,.096,.158,.002,.035,glass)
  band(0x478baa,0,.096,.159,.033,.0007,lights)
  pad(0x478baa,.022,.12,.16,.002,.009,.002,[0,0,.78],lights)
  pad(0xbfffff,.024,.119,.161,.002,.002,.002,[],lights)
  band(accent,0,.096,.155,.044,.0013,lights)
  strut(iron,[0,.13,-.046],[0,.166,-.046],.028)
  strut(dark,[0,.164,-.046],[0,.173,-.046],.03)
  strut(iron,[-.026,.096,-.05],[-.076,.096,-.05],.026)
  strut(black,[-.07,.096,-.05],[-.08,.096,-.05],.028)
  for(let i=0;i<12;i++){
   const angle=i*PI/6
   panel(i===0?amber:steel,-.081,.096+.022*cos(angle),-.05+.022*sin(angle),.003,.007,.002,[angle])
  }
  panel(black,-.077,-.011,.049,.067,.061,.11)
  digital(-.095,-.008,.112,.079,-.57)
  glove(-.071,-.057,-.208)
  gauntlet(.007,-.064,.084)
  tip.position.z=-.61
 }
 function veil(){
  const spine=[
   [0,.032,-.04,.049],[-.019,.073,-.102,.063],[-.042,.099,-.192,.075],
   [-.078,.153,-.294,.07],[-.094,.236,-.406,.046],[-.074,.399,-.54,.001]
  ]
  const facet=(a,b,c,color,material)=>{
   const plane=new T.BufferGeometry()
   plane.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...b],3))
   plane.computeVertexNormals()
   part(plane,color,0,0,0,1,1,1,[],material)
   plane.dispose()
  }
  const sections=spine.map(([x,y,z,w])=>[
   [x,y+w,z],[x-w*.25,y+w*.3,z],[x-w*.26,y-w*.18,z],[x,y-w*.82,z],[x,y-w,z]
  ])
  for(let i=1;i<sections.length;i++)for(let j=0;j<4;j++){
   const mat=j===3?powered:hard,color=[rim,dark,iron,0xbef7ff][j]
   const a=sections[i-1],b=sections[i]
   facet(a[j],b[j],a[j+1],color,mat);facet(a[j+1],b[j],b[j+1],color,mat)
  }
  cable(signal,sections.map(row=>row[1]),.0027,lights)
  cable(rim,sections.map(row=>row[0]),.0019)
  strut(black,[0,.03,-.043],[.033,-.176,.117],.029,.033,soft)
  panel(dark,0,.021,-.046,.09,.114,.067,[.32])
  panel(paint,-.041,.018,-.045,.017,.095,.049,[.32])
  panel(signal,-.052,.018,-.045,.005,.051,.007,[.32],powered)
  panel(iron,.005,.034,-.011,.112,.047,.048,[.3])
  for(const z of [-.041,-.068])rivet(-.049,.043,z)
  pad(leather,.016,-.097,.057,.062,.084,.073,[.33])
  for(let i=0;i<4;i++){
   const y=-.025-i*.026,z=.013+i*.019
   pad(leather,-.014,y,z,.036,.023,.033,[.24,0,.06])
   panel(black,-.038,y,z,.025,.024,.046,[-.62,0,.19])
   panel(iron,-.052,y,z,.006,.015,.037,[-.62,0,.19])
  }
  pad(leather,-.024,-.05,.082,.03,.069,.034,[-.56,0,.47])
  panel(black,-.029,-.049,.111,.046,.069,.029,[-.56,0,.47])
  panel(iron,-.033,-.044,.121,.038,.052,.018,[-.56,0,.47])
  for(let i=0;i<3;i++)panel(dark,-.041+i*.005,-.034-i*.01,.126+i*.006,.029,.005,.004,[-.56,0,.47])
  panel(dark,.036,-.08,.119,.079,.103,.037,[.32,-.35,.57])
  panel(paint,.032,-.079,.137,.063,.078,.012,[.32,-.35,.57])
  for(let i=0;i<3;i++)panel(black,.02+i*.011,-.06-i*.016,.151-i*.002,.042,.007,.006,[.32,-.35,.57])
  strut(cloth,[.047,-.123,.09],[.147,-.192,.302],.067,.097,soft)
  strut(black,[.048,-.12,.102],[.093,-.167,.185],.069,.088)
  strut(paint,[.07,-.139,.138],[.082,-.148,.161],.082,.086)
  strut(signal,[.076,-.144,.152],[.078,-.145,.155],.088,.089,powered)
  tip.position.set(...spine.at(-1).slice(0,3))
  screen.dispose();display.dispose()
 }
 function repair(){
  shell(0xb77f39,.121,.126,-.197,.127,amber)
  tube(black,0,0,-.202,.116,.073,hard,12)
  tube(steel,0,0,-.209,.063,.077,hard,12)
  tube(signal,0,0,-.257,.016,.063,powered)
  tube(0x354c48,0,0,-.292,.061,.044)
  tube(signal,0,0,-.33,.016,.036,powered)
  for(const side of [-1,1]){
   panel(iron,side*.074,0,-.278,.032,.043,.137)
   panel(amber,side*.083,0,-.273,.022,.054,.113)
   panel(dark,side*.062,0,-.356,.038,.035,.073,[0,-side*.34])
   panel(signal,side*.049,0,-.387,.026,.028,.035,[0,-side*.34],powered)
  }
  for(const side of [-1,1]){
   tube(black,side*.042,.072,-.038,.226,.032)
   tube(0x499d74,side*.042,.072,-.052,.135,.027,glass)
   for(let i=0;i<8;i++)tube(i===2?signal:steel,side*.042,.072,-.108+i*.015,.006,.034,i===2?powered:hard)
   cable(side===1?amber:dark,[[side*.042,.072,-.149],[side*.045,.089,-.21],[side*.053,.026,-.246]],.009)
  }
  panel(paint,0,.078,.056,.166,.094,.072,[-.17])
  panel(black,0,.081,.087,.144,.085,.023,[-.17])
  digital(0,.092,.105,.123)
  panel(signal,-.074,.025,.068,.005,.034,.009,[],lights)
  panel(signal,-.074,.025,.068,.005,.009,.034,[],lights)
  for(const [i,color] of [black,amber,black].entries()){
   const y=.012-.015*i
   cable(color,[[-.071,y,.071],[-.099,y,.115],[-.086,y-.093,.154],[-.024,y-.14,.107]],.0064)
  }
  glove(-.08,-.067,-.119)
  gauntlet(.005,-.072,.082)
  tip.position.z=-.404
 }
 function medic(){
  const ivory=0xe9e8d9,teal=0x087869
  panel(dark,0,-.004,-.048,.202,.132,.302)
  panel(black,0,-.018,-.042,.208,.064,.29)
  panel(paint,0,-.064,-.045,.159,.055,.257)
  for(const side of [-1,1]){
   const x=side*.099
   panel(ivory,x,.012,-.042,.022,.097,.281)
   panel(teal,x,-.026,-.042,.025,.023,.269)
   for(const z of [-.152,.072]){
    panel(iron,x,.006,z,.032,.11,.023)
    if(side<0)rivet(x-.016,.021,z)
   }
   panel(teal,x*1.12,.021,-.043,.008,.062,.064)
   panel(ivory,x*1.17,.021,-.043,.003,.046,.015)
   panel(ivory,x*1.17,.021,-.043,.003,.015,.046)
   const bottle=side*.057
   tube(black,bottle,.069,-.076,.204,.038)
   tube(0x269d91,bottle,.069,-.074,.138,.039,glass)
   for(const z of [-.152,.002]){
    tube(dark,bottle,.069,z,.028,.044)
    tube(ivory,bottle,.069,z,.021,.046)
    tube(signal,bottle,.069,z-.005,.004,.047,powered)
   }
   for(let i=0;i<7;i++)panel(ivory,bottle,.108,-.13+i*.017,i%3?.011:.022,.002,.003)
   cable(teal,[[bottle,.069,-.174],[bottle,.064,-.216],[x*.68,.013,-.256]],.009)
   panel(trim,x*.68,.005,-.223,.057,.077,.092,[0,side*.16])
   panel(signal,x*.60,.011,-.271,.042,.041,.009,[0,side*.16],powered)
  }
  panel(iron,0,.037,-.111,.038,.081,.202)
  panel(teal,0,.077,-.11,.018,.009,.181)
  tube(dark,0,.012,-.225,.093,.047)
  tube(ivory,0,.012,-.265,.03,.05)
  tube(0x10867e,0,.012,-.282,.011,.041,glass)
  band(signal,0,.012,-.288,.035,.003,powered)
  panel(paint,0,.036,.079,.256,.152,.086)
  panel(ivory,0,.04,.114,.251,.138,.045)
  panel(dark,0,.112,.081,.169,.005,.064)
  panel(teal,0,.115,.081,.153,.004,.055)
  panel(ivory,0,.118,.081,.049,.003,.016)
  panel(ivory,0,.118,.081,.016,.003,.044)
  for(const side of [-1,1]){
   panel(black,side*.1,.113,.081,.021,.004,.059)
   for(let i=0;i<4;i++)panel(steel,side*.1,.116,.061+i*.013,.02,.005,.005)
   for(const z of [.059,.103])strut(iron,[side*.065,.115,z],[side*.065,.119,z],.004,.004,hard,6)
  }
  panel(teal,0,.04,.133,.232,.118,.014)
  digital(0,.042,.145,.203)
  for(const side of [-1,1]){
   panel(dark,side*.125,.043,.106,.016,.149,.068)
   panel(signal,side*.125,.084,.141,.008,.026,.003,[],lights)
  }
  cable(black,[[-.107,-.016,.086],[-.138,-.034,.11],[-.128,-.11,.123],[-.046,-.128,.069]],.007)
  glove(-.096,-.09,-.126)
  gauntlet(.005,-.085,.064)
  tip.position.set(0,.012,-.29)
 }
 function moon(){
  const gold=0xe9b457,red=0x801b39
  gauntlet(0,-.122,0)
  strut(red,[.039,-.214,.03],[.19,-.317,.24],.081,.113,soft)
  strut(gold,[.045,-.218,.037],[.055,-.224,.053],.086,.089)
  for(const radius of [.116,.133])band(gold,0,0,0,radius,.004)
  for(let i=0;i<8;i++){
   const theta=i*PI/4
   const x=.127*cos(theta),y=.127*sin(theta)
   panel(gold,x,y,.003,.027,.027,.013,[0,0,theta+PI/4])
   panel(red,x,y,.012,.02,.02,.011,[0,0,theta+PI/4],glass)
  }
  for(let i=0;i<24;i++){
   const theta=i*PI/12
   pad(signal,.1*cos(theta),.1*sin(theta),.003,.002,.002,.002,[],powered)
  }
  const crescent=[]
  for(let i=0;i<=32;i++){
   const theta=(.35+i*.044)*PI
   crescent.push([.060*cos(theta),.060*sin(theta),.014])
  }
  cable(gold,crescent,.009)
  pad(signal,0,0,.019,.024,.031,.024,[],powered)
  tip.position.set(0,0,-.02)
 }
 const [build,x,y,z,tilt,yaw,roll]={
  I1:[pulse,.275,-.236,-.468,.15,.402,-.084],
  I2:[arc,.344,-.24,-.517,.12,.397,-.077],
  I3:[prism,.28,-.243,-.495,.143,.351,-.056],
  I4:[veil,.354,-.136,-.48,.016,-.14,-.34],
  I5:[repair,.299,-.235,-.48,.131,.417,-.095],
  I6:[medic,.257,-.209,-.513,.169,.35,-.051],
  I7:[moon,.285,-.137,-.498,.1,.22,-.15]
 }[code]
 build();bake()
 let cycle=0
 frame.userData.update=({dt=0,focus=0,flash=0,motion=false,reduced=false,walk=0,ready=true,reach=0,patient=null})=>{
  if(code==='I6')vitals(ready,patient)
  else if(code!=='I4'&&code!=='I7')readout(ready,Number(reach.toFixed(1)))
  if(!reduced)cycle+=dt
  const pace=motion&&!reduced?(1-focus):0
  const idle=reduced?0:sin(cycle*2.8)*.0023*(1-focus)
  const pulse=clamp(flash),kick=reduced||code==='I6'?0:pulse*pulse
  const sweep=code==='I4'&&!reduced?sin(pulse*PI):0
  rig.position.set(x+sin(walk*.5)*.008*pace-.29*sweep-.046*focus,y+idle+.005*cos(walk)*pace+.032*sweep-.018*focus,z+kick*.012)
  rig.rotation.set(tilt+kick*.032,yaw+sweep*.63,roll+.013*sin(walk*.5)*pace+sweep*.53)
  powered.color.setScalar((ready?.85:.43)+pulse*.95)
 }
 frame.userData.update({})
 return frame
}
