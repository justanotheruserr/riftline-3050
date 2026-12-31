'use strict'
window.createPilotCockpit=function({T,code,faction,mergeGeometries}){
 const {sin,cos,PI,atan2,hypot,min,max}=Math
 const frame=new T.Group(),batches=new Map()
 const alien=faction==='AX'
 const [enamel,trim,light,marking]={
  US:[0x566657,0x9ca38d,'#86efe2',0xde9d45],
  RU:[0x515d62,0x99a396,'#ffd27b',0xbd6a39],
  CN:[0x5a6350,0xada995,'#9ce8bf',0xe29844],
  JP:[0x485968,0xbfc9cc,'#90dcff',0xda5e42],
  AX:[0x343755,0x9496bc,'#97f9ff',0x8466e4]
 }[faction]
 const systems={
  '01':['VANGUARD','TRACKS','VECTOR'],'02':['LANCER','DRIVE','HULL'],
  '03':['SIEGE','VECTOR','CYCLE'],'04':['SENTINEL','CYCLE','VECTOR'],
  '05A':['SCOUT','DRIVE','CYCLE'],'05B':['SENTRY','GUARD','HULL'],
  '05C':['SPECTRUM','SIGNAL','VECTOR'],'05D':['AEGIS','SHIELD','HULL'],
  '05F':['SERVICE','SERVICE','HULL'],'06':['CARRIER','HULL','TRACKS'],
  '07':['REMOTE','VECTOR','FLIGHT'],'08':['ROTOR','FLIGHT','CYCLE'],
  '09':['INTERCEPT','DRIVE','FLIGHT'],'10':['STRIKE','FLIGHT','VECTOR'],
  '11':['BRIDGE','SHIELD','FLIGHT']
 }
 const [station,left,right]=systems[code]
 const air=['07','08','09','10','11'].includes(code)
 const sides=[-1,1]
 let seed=3601
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 function texture(size){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d'),data=ctx.createImageData(size,size)
  for(let y=0;y<size;y++){
   const band=192+random()*16
   for(let x=0;x<size;x++){
    const index=(y*size+x)*4,value=band+random()*52
    data.data.fill(value,index,index+3)
    data.data[index+3]=255
   }
  }
  ctx.putImageData(data,0,0)
  for(let i=0;i<800;i++){
   const x=random()*size,y=random()*size,length=random()**5*48
   ctx.strokeStyle=i%2?'#06080664':'#ffffffce'
   ctx.lineWidth=.2+random()*.9;ctx.beginPath();ctx.moveTo(x,y)
   ctx.lineTo(x+length,y+(random()-.44)*length)
   ctx.stroke()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.wrapT=tex.wrapS=T.RepeatWrapping;tex.anisotropy=4
  return tex
 }
 const wear=texture(256)
 const metal=(color,roughness=.58,metalness=.53)=>new T.MeshStandardMaterial({
  color,metalness,roughness,map:wear,roughnessMap:wear,bumpMap:wear,bumpScale:.00024
 })
 const lit=color=>new T.MeshBasicMaterial({color})
 const seal=metal(0x131b20,.96,.02),panel=metal(0x263038,.7),casework=metal(enamel,alien?.32:.57)
 const rail=metal(0x495558,.43,.75),alloy=metal(trim,.46,.74),paint=metal(marking,.6,.25)
 const led=lit(light),amber=lit('#ffb34c'),dark=lit('#060e12')
 function place(geometry,material){
  const flat=geometry.index?geometry.toNonIndexed():geometry
  const {position,normal,uv}=flat.attributes
  if(material.isMeshStandardMaterial){
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    uv.setXY(i,7*(x+z*Math.abs(normal.getX(i))),5*(y+z*Math.abs(normal.getY(i))))
   }
  }
  if(!batches.has(material))batches.set(material,[])
  batches.get(material).push(flat)
 }
 function slab(surface,outline,depth=.6,thickness=.015,bevel=.002){
  const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x*depth,y*depth)))
  const geo=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:bevel>0,bevelThickness:bevel,
   bevelSize:bevel,bevelSegments:2,curveSegments:3})
  place(geo.translate(0,0,-depth-thickness),surface)
 }
 function plate(surface,x,y,w,h,depth,bevel=.0015,cut=0){
  const dx=w/2,dy=h/2
  if(cut){
   slab(surface,[[x-dx+cut,y+dy],[x+dx-cut,y+dy],[x+dx,y+dy-cut],[x+dx,y-dy+cut],
    [x+dx-cut,y-dy],[x-dx+cut,y-dy],[x-dx,y-dy+cut],[x-dx,y+dy-cut]],depth,.011,bevel)
  }else slab(surface,[[x-dx,y+dy],[x+dx,y+dy],[x+dx,y-dy],[x-dx,y-dy]],depth,.007,bevel)
 }
 function spar(surface,x,y,x2,y2,width,depth,bevel=.0016){
  const length=hypot(x2-x,y2-y),dx=(y2-y)*width/(2*length),dy=(x-x2)*width/(2*length)
  slab(surface,[[x+dx,y+dy],[x2+dx,y2+dy],[x2-dx,y2-dy],[x-dx,y-dy]],depth,.018,bevel)
 }
 function pipe(surface,points,radius,depth){
  const path=new T.CatmullRomCurve3(points.map(([x,y,d=depth])=>new T.Vector3(x*d,y*d,-d)))
  place(new T.TubeGeometry(path,points.length*6,radius*depth,10,false),surface)
 }
 function stud(x,y,r=.009,d=.53){
  for(const [surface,size,z] of [[seal,1.32,d+.004],[alloy,1,d],[panel,.52,d-.003]]){
   const face=new T.CylinderGeometry(size*r*z,size*r*z,.003,alien?12:6)
   face.rotateX(PI/2);face.scale(1,1.67,1);face.translate(x*z,y*z,-z)
   place(face,surface)
  }
 }
 function vent(x,y,w,h,d=.54,count=7){
  plate(rail,x,y,w+.025,h+.024,d+.014,.002,.012)
  plate(dark,x,y,w,h,d+.006,0)
  for(let i=1;i<count;i++)plate(panel,x,y+h*(i/count-.5),w*.98,h/count*.42,d,.0008)
 }
 function pad(x,y,cols,rows,d=.48){
  const w=.028,h=.042
  plate(seal,x,y,w*cols+.018,h*rows+.02,d+.008,.002,.009)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
   const px=x+(i-(cols-1)/2)*w,py=y+(j-(rows-1)/2)*h
   const state=random()
   plate(state>.92?paint:rail,px,py,w*.71,h*.68,d,.0015)
   plate(state>.84?amber:state>.62?led:panel,px,py+.004,w*.34,.005,d-.006,0)
  }
 }
 function strut(side,profile,w=.063){
  for(let i=1;i<profile.length;i++){
   const [x,y]=profile[i-1],[x2,y2]=profile[i]
   for(const [surface,width,d] of [[seal,w+.028,.715],[rail,w+.011,.682],[casework,w,.65],[panel,w*.48,.625]]){
    spar(surface,side*x,y,side*x2,y2,width,d,.003)
   }
   const inn=x>x2?-.35:-.33
   spar(alien?led:alloy,side*(x+w*inn),y,side*(x2+w*inn),y2,.004,.603,.00045)
   for(const factor of [.12,.5,.88]){
    stud(side*(x+(x2-x)*factor),y+(y2-y)*factor,.0058,.591)
   }
  }
  const [lastX,lastY]=profile[profile.length-1]
  if(lastY<.7)plate(rail,side*lastX,lastY,w*1.4,.062,.57,.002,.01)
 }
 function cage(side,knuckle,height,thickness=.037){
  const path=[[1.08,-.85],[1,-.48],[.93,-.15],[knuckle,height],[knuckle-.05,height+.11],[knuckle-.29,1.09]]
  pipe(seal,path.map(([x,y])=>[x*side,y]),thickness+.014,.69)
  pipe(rail,path.map(([x,y])=>[x*side,y]),thickness,.626)
  pipe(alien?led:alloy,path.map(([x,y])=>[(x-.02)*side,y]),.004,.586)
  plate(panel,side*knuckle,height,.097,.064,.562,.003,.012)
  stud(side*knuckle,height,.009,.535)
 }
 function header(edge,depth=.68){
  const build=(surface,offset,z)=>slab(surface,[[-1.18,1.24],[1.18,1.24],
   ...edge.map(([x,y])=>[x,y+offset]),...edge.slice().reverse().map(([x,y])=>[-x,y+offset])],z,.02,.003)
  build(seal,0,depth);build(rail,.019,depth-.04);build(casework,.041,depth-.08)
 }
 function ledStrip(x,y,count,width,surface=led,d=.48){
  for(let i=0;i<count;i++)plate(i===count-1?amber:surface,x+width*((i+.5)/count-.5),y,width/count*.72,.009,d,0)
 }
 function canopy(strength){
  const panelGlass=document.createElement('canvas')
  panelGlass.width=1024;panelGlass.height=512
  const tint=panelGlass.getContext('2d')
  const border=tint.createRadialGradient(512,256,110,512,256,537)
  border.addColorStop(0,'#95dbe000')
  border.addColorStop(.68,'#5cabbb0c')
  border.addColorStop(1,'#0a1e3a5b')
  tint.fillStyle=border;tint.fillRect(0,0,1024,512)
  for(let i=0;i<2300;i++){
   const x=random()*1024,y=random()*512
   const edge=Math.max(Math.abs(x/512-1),Math.abs(y/256-1))
   if(random()>.95*edge*edge)continue
   tint.fillStyle=random()>.4?'#e9f1e332':'#18100829'
   tint.beginPath();tint.arc(x,y,.4+random()**5*1.7,0,2*PI);tint.fill()
  }
  for(const side of sides){
   tint.strokeStyle='#aad6ce18';tint.lineWidth=1
   for(let j=0;j<16;j++){
    tint.beginPath();tint.arc(512+side*227,470,225+random()*144,-2.24,-1.13);tint.stroke()
   }
  }
  const texture=new T.CanvasTexture(panelGlass)
  texture.colorSpace=T.SRGBColorSpace
  const glass=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.82+strength})
  const pane=new T.PlaneGeometry(2.4,2.4)
  place(pane.translate(0,0,-.98),glass)
  for(const s of sides){
   const sheen=new T.MeshBasicMaterial({color:0xbfe4ff,transparent:true,opacity:.048,depthWrite:false})
   slab(sheen,[[s*.69,.85],[s*.82,.84],[s*1.12,-.24],[s*1.11,-.28]],.88,.001,0)
   spar(sheen,s*.655,.85,s*1.08,-.44,.009,.88,0)
  }
 }
 const atlas=document.createElement('canvas')
 atlas.width=1024;atlas.height=512
 const brush=atlas.getContext('2d'),screen=new T.CanvasTexture(atlas)
 screen.colorSpace=T.SRGBColorSpace
 screen.anisotropy=4
 const display=new T.MeshBasicMaterial({map:screen,toneMapped:false})
 const pages=[]
 function displayFace(x,y,w,h,d,slot){
  const geo=new T.PlaneGeometry(w*d,h*d)
  const uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++){
   uv.setXY(i,((slot%2)+.008+uv.getX(i)*.984)*.5,(1-Math.floor(slot/2)+.01+uv.getY(i)*.98)*.5)
  }
  place(geo.translate(x*d,y*d,-d),display)
 }
 function consolePanel(x,y,page,w=.235,h=.19){
  const direction=Math.sign(x)
  plate(seal,x,y,w+.095,h+.114,.528,.005,.036)
  plate(casework,x,y,w+.076,h+.091,.502,.004,.021)
  plate(rail,x,y,w+.046,h+.05,.48,.002,.013)
  plate(dark,x,y,w+.023,h+.026,.46,.001,.01)
  displayFace(x,y,w,h,.452,pages.length)
  pages.push(page)
  for(const s of sides){
   for(const end of sides)stud(x+s*(w/2+.022),y+end*(h/2+.021),.005,.433)
  }
  for(let i=0;i<6;i++){
   const px=x+(i-2.5)*w/6
   plate(panel,px,y-h/2-.039,w/7,.019,.417,.001)
   if(i===1||i===4)plate(i===1?led:amber,px,y-h/2-.039,.014,.004,.414,0)
  }
  if(direction)ledStrip(x+direction*w*.22,y+h/2+.028,5,.083,led,.43)
 }
 function dial(x,y,mode,r=.065){
  for(const [material,factor,z] of [[seal,1.25,.515],[alloy,1.13,.492],[panel,1.08,.478],[dark,1,.456]]){
   const bezel=new T.CylinderGeometry(r*z*factor,r*z*(factor+.04),.011,48)
   bezel.rotateX(PI/2);bezel.scale(1,1.76,1);bezel.translate(x*z,y*z,-z)
   place(bezel,material)
  }
  const geo=new T.CircleGeometry(1,48),uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(pages.length%2+.26+.48*uv.getX(i))*.5,(1-Math.floor(pages.length/2)+.02+.96*uv.getY(i))*.5)
  place(geo.scale(r*.44,r*.44*1.76,1).translate(x*.44,y*.44,-.44),display)
  pages.push(mode)
 }
 function dashboard(edge){
  const outline=[[-1.17,-1.31],[1.17,-1.31],...edge,...edge.slice().reverse().map(([x,y])=>[-x,y])]
  for(const [surface,offset,z] of [[seal,.035,.76],[alloy,.021,.727],[casework,0,.68],[panel,-.055,.617]]){
   slab(surface,outline.map(([x,y])=>[x,y+offset]),z,.02,.005)
  }
  for(const side of sides){
   for(let i=1;i<edge.length;i++){
    const [x,y]=edge[i-1],[xx,yy]=edge[i]
    spar(seal,x*side,y-.065,xx*side,yy-.065,.009,.579,.0007)
    if(hypot(x-xx,y-yy)>.11)stud((x+xx)*side/2,(y+yy)/2-.029,.005,.575)
   }
  }
 }
 function cable(side,y,color=seal){
  const path=[[.78,y-.2],[.72,y],[.66,y+.045],[.58,y],[.52,y-.23]]
  pipe(color,path.map(([x,py])=>[x*side,py]),.013,.46)
  for(const [x,py] of [[.74,y-.052],[.56,y-.035]])plate(rail,x*side,py,.043,.026,.422,.002)
 }
 function arch(width,top,depth,rad){
  const points=[[width,-.79]]
  for(let i=0;i<=16;i++){
   const angle=PI*i/16
   points.push([width*cos(angle),-.38+(top+.38)*sin(angle)])
  }
  points.push([-width,-.79])
  pipe(seal,points,rad+.022,depth+.093)
  pipe(casework,points,rad,depth)
  pipe(alloy,points.map(([x,y])=>[x*.983,y*.975]),.006,depth-rad)
  for(let i=3;i<=15;i+=2)stud(...points[i],.006,depth-rad-.025)
 }
 function combiner(w,h){
  const material=new T.MeshBasicMaterial({color:light,transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide})
  slab(material,[[-w,-.64],[-w*.8,-h-.035],[-w*.67,-h],[w*.67,-h],[w*.8,-h-.035],[w,-.64]],.56,.002,0)
  for(const s of sides){
   spar(rail,w*s,-.69,w*.87*s,-h-.18,.02,.525)
   spar(led,w*.8*s,-h-.035,w*.67*s,-h,.003,.518,0)
  }
  plate(seal,0,-.631,2*w+.04,.051,.51,.003,.012)
 }
 const rig={
  '01'(){
   header([[1.12,.38],[.82,.56],[.69,.735],[.32,.735],[.23,.815]])
   dashboard([[1.2,-.255],[.76,-.418],[.56,-.46],[.51,-.55],[.26,-.58],[.17,-.708]])
   for(const s of sides){
    strut(s,[[.81,.68],[.89,.45],[.89,-.38],[.69,-.59]],.089)
    vent(s*.48,.859,.28,.11)
    pad(s*.649,-.637,4,3)
    dial(s*.705,-.429,s===1?'rpm':'bearing',.048)
    plate(paint,s*.878,.25,.054,.017,.556,0)
    plate(rail,s*.884,-.198,.073,.134,.572,.004,.021)
    consolePanel(s*.392,-.662,s<0?left:right,.222,.174)
   }
   vent(0,-.769,.36,.086)
  },
  '02'(){
   dashboard([[1.2,-.44],[.705,-.49],[.47,-.624],[.18,-.65]])
   for(const side of sides){
    cage(side,.796,.672)
    strut(side,[[1.08,.046],[.858,-.484],[.71,-.55]],.052)
    ledStrip(side*.63,-.607,8,.145)
   }
   dial(.34,-.668,'rpm',.085)
   dial(.525,-.691,'bearing',.058)
   consolePanel(-.398,-.673,left,.262,.198)
   pad(-.676,-.728,5,3)
   pipe(seal,[[-.212,-1.12],[-.18,-.83],[0,-.74],[.18,-.83],[.212,-1.12]],.036,.38)
  },
  '03'(){
   header([[1.16,.25],[.72,.713],[.39,.79],[.13,.79]])
   dashboard([[1.2,-.19],[.91,-.24],[.73,-.41],[.59,-.424],[.45,-.645],[.11,-.692]])
   strut(-1,[[.61,.86],[.73,.427],[.835,-.52]],.104)
   strut(1,[[.682,.84],[.98,.42],[.91,-.49]],.071)
   for(const s of sides){
    vent(s*.51,.893,.248,.136)
    cable(s,-.485,s===-1?paint:seal)
   }
   plate(casework,-.876,.457,.348,.563,.558,.012,.054)
   dial(-.829,.426,'bearing',.095)
   pad(-.822,.244,5,1)
   consolePanel(.425,-.596,right,.238,.176)
   consolePanel(-.447,-.665,left,.25,.196)
   pad(.733,-.51,5,4)
   dial(.223,-.671,'rpm',.05)
  },
  '04'(){
   header([[1.16,.605],[.54,.721],[.33,.83]])
   dashboard([[1.2,-.18],[.86,-.315],[.49,-.401],[.35,-.522],[.178,-.675]])
   for(const s of sides){
    strut(s,[[.506,.791],[.763,.538],[1.088,-.277]],.051)
    consolePanel(s*.443,-.579,s===1?left:right,.231,.188)
    pad(s*.678,-.498,4,4)
    vent(s*.409,-.858,.22,.144)
    for(let n=0;n<4;n++)plate(n===3?amber:led,s*(.385+n*.032),.861,.022,.036,.55,0)
   }
   combiner(.188,.319)
  },
  '06'(){
   header([[1.08,.617],[.74,.733],[.22,.733]])
   dashboard([[1.2,-.315],[.79,-.418],[.29,-.57],[.15,-.71]])
   for(const s of sides){
    strut(s,[[.52,.79],[.714,-.598]],.048)
    strut(s,[[1.05,.73],[.89,-.456]],.064)
    pad(s*.679,-.624,3,4)
    pipe(seal,[[.708*s,.726],[.691*s,.599],[.52*s,.583],[.48*s,.647],[.49*s,.764]],.017,.53)
    vent(s*.41,.862,.226,.114)
   }
   consolePanel(.388,-.624,left)
   dial(-.388,-.61,'rpm',.069)
   dial(-.55,-.576,'bearing',.059)
   pad(-.449,-.85,8,2)
  },
  '07'(){
   header([[1.21,.2],[.875,.39],[.647,.774],[.274,.89]])
   dashboard([[1.17,-.138],[.869,-.312],[.645,-.648],[.21,-.865]])
   for(const s of sides){
    strut(s,[[.782,.561],[.891,.22],[.891,-.258],[.646,-.636]],.042)
    for(let i=0;i<8;i++){
     spar(i===0?amber:i<5?led:rail,s*.885,.181-i*.05,s*.909,.181-i*.05,.014,.557,0)
    }
    consolePanel(s*.506,-.763,s<0?left:right,.205,.152)
    vent(s*.743,-.685,.151,.149)
   }
   ledStrip(0,-.779,21,.462)
  },
  '08'(){
   header([[1.1,.43],[.68,.843],[.346,.923]])
   dashboard([[1.1,-.387],[.816,-.702],[.624,-.813],[.484,-.57],[.194,-.514]])
   for(const s of sides){
    strut(s,[[.35,.98],[.481,.666],[.754,-.79]],.044)
    strut(s,[[.991,.692],[.958,-.73]],.039)
    consolePanel(s*.359,-.646,s<0?left:right,.227,.193)
    pad(s*.326,.828,4,3)
    cable(s,-.797)
    spar(rail,s*.711,-.636,s*.537,-.396,.019,.64)
    spar(seal,s*.737,-.425,s*.237,-.383,.012,.646)
   }
   dial(-.157,-.62,'rpm',.05)
   dial(.157,-.62,'bearing',.05)
  },
  '09'(){
   arch(.971,.914,.68,.028)
   dashboard([[1.1,-.38],[.771,-.734],[.588,-.822],[.417,-.544],[.239,-.455],[.169,-.538]])
   combiner(.193,.228)
   for(const s of sides){
    consolePanel(s*.352,-.668,s<0?left:right,.208,.193)
    pad(s*.55,-.789,3,3)
    spar(rail,s*.449,-.522,s*.739,-.812,.041,.548)
    ledStrip(s*.233,-.486,4,.077)
   }
   dial(0,-.64,'bearing',.046)
  },
  '10'(){
   arch(1.038,1.047,.714,.053)
   dashboard([[1.11,-.22],[.77,-.594],[.568,-.488],[.33,-.487],[.155,-.704]])
   for(const s of sides){
    strut(s,[[.402,1.06],[.657,.56],[.855,-.655]],.027)
    spar(rail,s*.87,-.631,s*.635,-.432,.053,.53)
    consolePanel(s*.425,-.599,s<0?left:right,.248,.183)
    dial(s*.635,-.717,s===1?'rpm':'bearing',.056)
    pad(s*.402,-.822,6,2)
   }
   combiner(.169,.332)
  },
  '11'(){
   header([[1.2,.46],[.682,.595],[.417,.757],[.203,.688]])
   dashboard([[1.21,-.20],[.819,-.338],[.62,-.421],[.284,-.52],[.166,-.567]])
   for(const s of sides){
    strut(s,[[.682,.753],[.583,.43],[.771,-.53]],.061)
    strut(s,[[.992,.67],[.92,.26],[1.019,-.574]],.047)
    spar(led,s*.56,.512,s*.608,.65,.005,.509,0)
    consolePanel(s*.453,-.606,s<0?left:right,.26,.215)
    vent(s*.37,.875,.21,.101)
    pad(s*.71,-.565,5,5)
    ledStrip(s*.393,.743,8,.156)
   }
   consolePanel(0,-.62,'VECTOR',.207,.141)
  }
 }
 function roadster(){
  const truck=code==='05F',shield=code==='05D',intercept=code==='05B'
  const open=code==='05A'||truck
  dashboard([[1.13,-.386],[.846,-.528],[.586,-.54],[.309,-.65],[.107,-.714]])
  for(const s of sides){
   cage(s,truck?.71:shield?.812:.776,truck?.55:.705,intercept?.048:.033)
   pipe(panel,[[1.07*s,-.41],[.831*s,-.527],[.77*s,-.542],[.621*s,-.549]],.026,.524)
   plate(rail,s*.881,-.451,.066,.132,.479,.003,.007)
   stud(s*.882,-.44,.006,.451)
   if(!open)strut(s,[[.586,.94],[.751,.716],[.991,-.441]],.032)
   if(shield){
    pipe(alloy,[[s*.783,.797],[s*.66,.744],[s*.655,.677],[s*.711,.579],[s*.79,.61]],.016,.505)
    spar(led,s*.696,.653,s*.731,.718,.01,.452,0)
   }
  }
  if(!open)header([[1.12,.61],[.795,.76],[.46,.891]])
  if(code==='05A'){
   pipe(rail,[[-.79,.73],[0,.937],[.79,.73]],.032,.729)
   for(const s of sides){
    spar(seal,s*.91,-.421,s*.75,-.351,.025,.566)
    plate(panel,s*.775,-.338,.12,.102,.503,.003,.024)
    plate(rail,s*.775,-.338,.098,.083,.485,.002,.021)
    pad(s*.58,-.694,4,2)
   }
   dial(-.286,-.658,'rpm',.079)
   dial(-.443,-.671,'bearing',.046)
   consolePanel(.342,-.688,right,.197,.156)
   const wheel=[]
   for(let i=0;i<15;i++)wheel.push([-.29+.236*cos(PI*i/14),-1.09+.65*sin(PI*i/14)])
   pipe(seal,wheel,.021,.345)
   pipe(paint,[[-.321,-.443],[-.29,-.437],[-.259,-.443]],.022,.344)
  }else if(intercept){
   combiner(.191,.361)
   for(const s of sides){
    consolePanel(.428*s,-.676,s<0?left:right,.196,.173)
    plate(rail,.484*s,.822,.25,.109,.511,.003,.016)
    for(let i=0;i<5;i++)plate(i===0?amber:led,s*(.399+.04*i),.82,.029,.061,.498,.001)
    vent(.65*s,-.694,.164,.15)
   }
  }else if(code==='05C'){
   for(const s of sides){
    for(let i=0;i<3;i++)pipe(i===1?paint:seal,[[s*.42,.99],[s*(.5+i*.03),.68],[s*.732,.65]],.012,.482)
    pad(s*.423,.824,5,3)
   }
   consolePanel(-.427,-.586,left,.302,.243)
   consolePanel(.377,-.67,right,.202,.155)
   cable(1,-.514,paint)
  }else if(shield){
   arch(1.053,.761,.659,.027)
   ledStrip(0,.749,12,.33)
   consolePanel(-.368,-.647,left,.215,.217)
   consolePanel(.368,-.647,right,.215,.217)
   for(const s of sides)dial(s*.59,-.59,s>0?'rpm':'bearing',.055)
  }else{
   strut(-1,[[.42,1.14],[.735,.538],[.94,-.538]],.04)
   pipe(paint,[[-.772,.573],[-.84,.137],[-.921,-.346],[-1.086,-.489]],.018,.534)
   consolePanel(.417,-.582,left,.292,.256)
   dial(-.321,-.677,'rpm',.072)
   vent(-.544,-.66,.184,.117)
   for(const s of sides)cable(s,-.725,s===1?paint:seal)
   pad(-.626,-.833,6,2)
  }
 }
 if(code.startsWith('05'))roadster()
 else rig[code]()
 for(const s of sides){
  plate(seal,s*.441,-.925,.363,.176,.567,.005,.027)
  plate(rail,s*.441,-.928,.341,.15,.549,.003,.018)
  vent(s*.414,-.924,.155,.101,.527,5)
  for(let i=0;i<3;i++)stud(s*(.516+.031*i),-.926,.011,.52)
  for(let i=0;i<4;i++)plate(i===0?amber:led,s*(.536+.015*i),-.883,.009,.008,.513,0)
 }
 if(!['05A','05F'].includes(code))canopy(alien?.046:.021)
 if(alien){
  for(const s of sides){
   for(let i=0;i<3;i++){
    const curve=[[1.03*s,-.69],[(.925-.037*i)*s,-.324],[(.847-.031*i)*s,.243],[.639*s,.842],[.27*s,1.11]]
    pipe(i===1?led:casework,curve,i===1?.006:.023,.383)
   }
   for(let j=0;j<5;j++)spar(j===1?led:alloy,s*(.723+j*.041),-.35+j*.036,s*(.83+j*.041),-.561+j*.036,.012,.396)
  }
 }else if(faction==='JP'){
  for(const s of sides){
   spar(casework,s*.796,-.802,s*1.091,-.134,.041,.399)
   spar(alloy,s*.791,-.802,s*1.085,-.134,.008,.377)
   spar(led,s*.856,-.637,s*.933,-.454,.006,.366,0)
  }
 }else if(faction==='RU'){
  for(const s of sides){
   pipe(seal,[[s*.73,-1.09],[s*.79,-.621],[s*.891,-.391],[s*1.087,-.212]],.031,.371)
   for(let i=0;i<5;i++)spar(rail,s*(.746+i*.014),-.586+i*.033,s*(.814+i*.014),-.633+i*.033,.013,.328)
  }
 }else if(faction==='CN'){
  for(const s of sides){
   slab(casework,[[s*.795,-.952],[s*.815,-.476],[s*1.072,-.25],[s*1.134,-1.09]],.389,.041,.009)
   for(let i=0;i<4;i++)spar(i===1?paint:seal,s*.847,-.54-i*.043,s*.989,-.414-i*.043,.024,.363)
  }
 }else{
  for(const s of sides){
   plate(rail,s*.934,-.56,.162,.102,.412,.002,.017)
   plate(seal,s*.934,-.56,.143,.08,.401,.002,.012)
   for(let i=0;i<4;i++)spar(paint,s*(.91+i*.025),-.534,s*(.89+i*.025),-.587,.011,.39,0)
  }
 }
 for(const [surface,shapes] of batches){
  const mesh=new T.Mesh(mergeGeometries(shapes),surface)
  mesh.frustumCulled=false
  frame.add(mesh)
  for(const shape of shapes)shape.dispose()
 }
 batches.clear()
 let previousTime=-1
 frame.userData.update=state=>{
  const {time,unit,heading,speed,ready,reach,reduced}=state
  if(time>=previousTime&&time-previousTime<.095)return
  previousTime=time
  const bearing=(heading*180/PI+450)%360
  function label(text,x,y,size,color,align='left'){
   brush.fillStyle=color
   brush.font='bold '+size+'px Consolas, monospace'
   brush.textAlign=align;brush.fillText(text,x,y)
  }
  function line(x,y,x2,y2,color,width=3){
   brush.strokeStyle=color;brush.lineWidth=width
   brush.beginPath();brush.moveTo(x,y);brush.lineTo(x2,y2);brush.stroke()
  }
  function gauge(mode){
   const ratio=mode==='rpm'?min(1,speed/(air?18:9)):bearing/360
   const start=mode==='rpm'?.74*PI:-.5*PI,length=mode==='rpm'?1.52*PI:2*PI
   for(let j=0;j<=40;j++){
    const a=start+j*length/40,r=j%5?95:81
    line(256+r*cos(a),128+r*sin(a),256+111*cos(a),128+111*sin(a),j>35&&mode==='rpm'?'#ffb43d':light,j%5?3:6)
   }
   const a=start+ratio*length
   line(256,128,256+91*cos(a),128+91*sin(a),'#ffb43d',7)
   brush.fillStyle='#516776';brush.beginPath();brush.arc(256,128,13,0,2*PI);brush.fill()
   label(mode==='rpm'?speed.toFixed(1):Math.round(bearing)%360,256,191,35,'white','center')
  }
  function readout(page,index){
   const hp=unit.hp/unit.maxHp,off=unit.jammed>0
   const phase=unit.ability||0
   const value=({
    HULL:[Math.ceil(hp*100)+'%',hp],VECTOR:[String(Math.round(bearing)%360).padStart(3,'0')+'°',bearing/360],
    DRIVE:[speed.toFixed(1),speed/(air?18:9)],TRACKS:[unit.pivoting?'TURN':unit.reversing?'REV':speed.toFixed(1),speed/6],
    CYCLE:[ready?'RDY':unit.cooldown.toFixed(1)+'s',ready?1:0],
    FLIGHT:['ALT '+unit.alt.toFixed(1),unit.alt/12],
    SHIELD:unit.maxShield?[Math.ceil(unit.shield),unit.shield/unit.maxShield]:[unit.fieldTime?'ON':phase?Math.ceil(phase)+'s':'RDY',1-phase/window.supportRules.shieldCooldown],
    GUARD:[phase?phase.toFixed(1)+'s':'RDY',1-phase/window.supportRules.interceptCooldown],
    SERVICE:[phase?'LINK':'RDY',1-phase/.95],SIGNAL:[phase?phase.toFixed(1)+'s':'RDY',1-phase/7]
   })[page]
   const ink=off||hp<.25?'#ff9c67':light
   label(page,26,48,39,ink)
   label(faction+'-'+code,485,48,36,ink,'right')
   line(23,65,489,65,ink)
   label(off?'OFFLINE':value[0],22,158,90,'#ecfffb')
   if(page==='SIGNAL'||page==='SHIELD'){
    for(let i=0;i<15;i++){
     const power=off?0:.5+.5*cos(i*.79+(reduced?0:time*4))
     line(344+i*10,120-power*39,344+i*10,120+power*39,ink,5)
    }
   }else{
    label(index===0?'SPD':'RNG',478,106,31,ink,'right')
    label((index===0?speed:reach).toFixed(1),478,154,43,'white','right')
   }
   for(let i=0;i<28;i++){
    brush.fillStyle=i<value[1]*28?ink:'#263a45'
    brush.fillRect(25+i*16.6,178,13.8,16)
   }
   label(station,24,235,30,'#abc3c5')
   label(off?'JAM':ready?'ONLINE':'CYCLE',486,235,30,ready?ink:'#ffb352','right')
  }
  pages.forEach((page,index)=>{
   brush.save()
   brush.translate(index%2*512,Math.floor(index/2)*256)
   brush.fillStyle='#031419';brush.fillRect(0,0,512,256)
   if(page==='bearing'||page==='rpm')gauge(page)
   else readout(page,index)
   brush.fillStyle='#03091036'
   for(let y=0;y<256;y+=5)brush.fillRect(0,y,512,1)
   const glare=brush.createLinearGradient(0,0,210,259)
   glare.addColorStop(0,'#93cddd32');glare.addColorStop(.55,'#b4dbe109')
   glare.addColorStop(.56,'#ffffff00')
   brush.fillStyle=glare;brush.fillRect(0,0,512,256)
   brush.restore()
  })
  screen.needsUpdate=true
 }
 return frame
}
