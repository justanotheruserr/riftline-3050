'use strict'
window.terrainSurfaces=function(T,theme,ground,stone,grain,roads,width,height,pixels,wide,breeze,atlasMask=null,paintHabitats=null){
 const desert=theme==='desert',snow=theme==='snow'
 const uniforms={
  terrainSize:{value:new T.Vector2(width/pixels,height/pixels)},
  climate:{value:new T.Vector2(desert?1:0,snow?1:0)},
  gravelNoise:{value:grain},scansReady:{value:false},waveTime:breeze
 }
 const textures=[]
 const loading=new T.LoadingManager()
 ground.userData.materialsReady=new Promise(resolve=>{
  let failed=false
  loading.onError=()=>{failed=true}
  loading.onLoad=()=>{uniforms.scansReady.value=!failed;resolve(!failed)}
 })
 const loader=new T.TextureLoader(loading)
 function bind(name,key){
  const maps=window.fieldScans[key]
  for(const [idx,suffix] of ['Color','Bump','Arm'].entries()){
   const texture=loader.load(maps[idx])
   if(!idx)texture.colorSpace=T.SRGBColorSpace
   texture.wrapS=texture.wrapT=T.RepeatWrapping
   texture.anisotropy=4
   textures.push(texture)
   uniforms[name+suffix]={value:texture}
  }
 }
 bind('soil','soil')
 const fieldNoise=new Uint8Array(256*256*4)
 let seed=17253
 for(let i=0;i<fieldNoise.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  fieldNoise[i]=seed>>>24
 }
 const heath=new T.DataTexture(fieldNoise,256,256)
 heath.wrapS=heath.wrapT=T.RepeatWrapping
 heath.magFilter=heath.minFilter=T.LinearFilter
 heath.needsUpdate=true
 textures.push(heath)
 uniforms.heath={value:heath}
 const hardstand=ground.userData.hardstand=new T.MeshStandardMaterial({
  roughness:.86,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
 })
 ground.addEventListener('dispose',()=>hardstand.dispose())
 hardstand.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='attribute vec3 perimeter; varying vec3 edgeData; varying vec2 pavement; varying vec2 grid;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    edgeData=perimeter;
    pavement=position.xz;
    grid=(modelMatrix*vec4(position,1.)).xz;
   `)
  shader.fragmentShader=`
   varying vec3 edgeData;
   varying vec2 pavement,grid;
   uniform sampler2D soilColor,soilArm,soilBump,gravelNoise;
   uniform vec2 climate;
   float tileSeed(vec2 cell){return fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));}
  `+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 sides=abs(pavement)-edgeData.xy;
   float corner=dot(sides,vec2(.7071))+edgeData.z;
   float outside=max(max(sides.x,sides.y),corner);
   float breakup=texture2D(soilArm,grid*.18).r-.5;
   float grain=texture2D(soilArm,grid*.63).r-.5;
   float oil=texture2D(soilColor,grid*.092).r-.28;
   float grit=texture2D(soilColor,grid*.35).r;
   float dust=texture2D(gravelNoise,grid*.096).r-.74;
   vec2 aggregate=texture2D(soilBump,grid*.38).xy*2.-1.;
   float transition=outside+.52*breakup+.23*grain+.45*dust;
   vec2 joint=grid*.66;
   vec2 inset=abs(fract(joint+.5)-.5);
   float distanceToSeam=min(inset.x,inset.y);
   float aa=clamp(fwidth(distanceToSeam),.003,.095);
   float seam=1.-smoothstep(.0,.008+aa,distanceToSeam);
   float relief=smoothstep(.006,.021,distanceToSeam)*(1.-smoothstep(.018,.034+aa,distanceToSeam));
   float worn=clamp(.76+breakup*1.3+grain*1.9+oil+dust,.02,1.);
   float panels=.81+.31*tileSeed(floor(joint));
   vec3 cement=mix(vec3(.166,.163,.154),vec3(.184,.203,.226),climate.y);
   float stain=smoothstep(.08,.32,.73*breakup-grit*.24+.17-oil+dust*.52);
   cement*=panels*(1.-.65*seam+.21*relief)*(.98+oil*.87+breakup*.43+grain*.31+dust*.39);
   cement*=1.-stain*.29;
   float line=abs(outside-.46);
   float stripe=(1.-smoothstep(.022,.046+aa,line))*clamp(1.-aa*4.,.0,1.);
   float corners=smoothstep(-.48,-.32,min(sides.x,sides.y)+.68);
   float guide=step(.61,fract((grid.x+grid.y)*.74));
   cement=mix(cement,vec3(.55,.35,.092),stripe*max(guide,corners)*worn*.86);
   float along=sides.x>sides.y?pavement.y:pavement.x;
   float straight=1.-smoothstep(-.27,-.075,corner-max(sides.x,sides.y));
   float sideWidth=fwidth(along);
   float drainEdge=abs(outside-.16);
   float drain=straight*(1.-smoothstep(.056,.085+aa,drainEdge))*
     (1.-smoothstep(.4,.44+aa,abs(fract(along*.61+.5)-.5)))*(1.-smoothstep(.045,.126,sideWidth));
   float vane=smoothstep(.14,.32,abs(fract(along*13.42)-.5))*(1.-smoothstep(.018,.046,sideWidth));
   float rail=smoothstep(.04,.061,drainEdge);
   cement=mix(cement,vec3(.024,.029,.03)+vec3(.108,.116,.12)*max(rail,vane),drain);
   float curb=1.-smoothstep(.043,.068+aa,abs(outside-.667));
   float bevel=1.-smoothstep(.009,.021+aa,abs(outside-.725));
   cement*=1.+.26*curb-.52*bevel;
   vec3 sill=mix(vec3(.14,.105,.074),vec3(.28,.23,.18),climate.x);
   sill=mix(sill,vec3(.235,.237,.244),climate.y)*clamp(grit*2.85+grain*.83,.36,1.76);
   float shoulder=smoothstep(.665,.824,mix(transition,outside,.74));
   vec3 slab=mix(cement,sill,shoulder)*(.48+.52*smoothstep(-.13,.53,outside));
   if(transition>1.61)discard;
   diffuseColor=vec4(slab,(1.-smoothstep(.86,1.61,transition))*.98);
  `).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(.84+.12*grain+.37*oil+.08*shoulder-.26*drain-.31*stain,.34,.98);')
    .replace('#include <normal_fragment_maps>',`
      vec3 chip=mat3(viewMatrix)*vec3(aggregate.x,0.,aggregate.y)*(.28+.43*shoulder);
      normal=normalize(normal+chip-normal*dot(normal,chip));
    `)
 }
 bind('field',theme)
 function forestFloor(){
  const size=768,data=new Uint8Array(size*size*4)
  let state=114795
  const roll=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)>>>8)/16777216
  for(let i=0;i<data.length;i+=4){
   data[i]=127
   data[i+3]=255
  }
  function stroke(x,y,angle,length,width,leaf,level){
   const dx=Math.cos(angle),dy=Math.sin(angle),arc=(roll()-.5)*length*.36
   for(let j=0;j<length;j++){
    const t=j/length,curve=4*t*(1-t)
    const span=width*(leaf?curve:.98-.68*t)
    const midX=x+dx*j+dy*arc*curve,midY=y+dy*j-dx*arc*curve
    for(let across=-span;across<=span;across+=.86){
     const col=Math.floor(midX-dy*across+size)%size,row=Math.floor(midY+dx*across+size)%size
     const offset=4*(col+size*row)
     const occlusion=4*((col+2)%size+size*((row+size-1)%size))
     if(leaf){
      data[offset+1]=level*(across<0?.71:1)*(.59+.41*curve)
      data[offset+2]=235
      if(!data[occlusion+2])data[occlusion+2]=127
     }else{
      data[occlusion]=Math.min(87,data[occlusion])
      data[offset]=level*(.53+.47*t)
     }
    }
   }
  }
  for(let tuft=0;tuft<4200;tuft++){
   const x=roll()*size,y=roll()*size
   const gust=1.8*Math.sin(x*12.566/size)+1.1*Math.cos(y*18.85/size)
   for(let j=0;j<5;j++)stroke(x+roll()*6,y+roll()*6,gust+2.8*roll(),4+roll()*17,.68+roll()*.94,false,143+roll()*111)
  }
  for(let patch=0;patch<184;patch++){
   const x=roll()*size,y=roll()*size
   for(let j=0;j<14;j++){
    const angle=roll()*6.283,reach=roll()*69
    const twig=j===0
    stroke(x+reach*Math.sin(angle),y+reach*Math.cos(angle),roll()*6.283,twig?28+roll()*44:5+roll()*15,
      twig?1.3:1.1+roll()*3.9,true,twig?68:43+roll()*195)
   }
  }
  const field=new T.DataTexture(data,size,size)
  field.wrapS=field.wrapT=T.RepeatWrapping
  field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter
  field.generateMipmaps=true;field.anisotropy=4;field.needsUpdate=true
  textures.push(field)
  return field
 }
 if(theme==='grass'){
  uniforms.fallenLeaves={value:forestFloor()}
  bind('turf','turf')
  ground.defines={...ground.defines,USE_TURF:1}
 }
 if(stone)bind('basalt','rock')
 const canvas=atlasMask||document.createElement('canvas')
 const roadScale=index=>atlasMask?1.29:(index<2?1:index>=6?.65:.77)*(wide?1.36:1)
 if(atlasMask)ground.defines={...ground.defines,ATLAS_MASK:1}
 if(!atlasMask){
 canvas.width=width/2;canvas.height=height/2
 const route=canvas.getContext('2d')
 route.fillStyle='#000';route.fillRect(0,0,canvas.width,canvas.height)
 route.translate(canvas.width*.5,canvas.height*.5)
 route.scale(pixels*.5,pixels*.5)
 route.lineJoin=route.lineCap='round'
 for(const [index,points] of roads.entries()){
  const scale=roadScale(index)
  route.beginPath()
  for(const point of points)route.lineTo(point.x,point.z)
  route.globalCompositeOperation='lighten'
  for(const [span,value] of [[5.6,36],[4.5,83],[3.65,157],[3.05,207],[2.37,250]]){
   route.strokeStyle='rgb('+value+',0,0)'
   route.lineWidth=scale*span;route.stroke()
  }
 }
 paintHabitats?.(route)
 }
 function roadField(){
  const w=canvas.width,h=canvas.height,scale=pixels*.5
  const rgb=canvas.getContext('2d').getImageData(0,0,w,h).data
  const rgba=new Uint8Array(rgb.length)
  for(let row=0;row<h;row++)rgba.set(rgb.subarray(row*w*4,(row+1)*w*4),(h-1-row)*w*4)
  for(let offset=3;offset<rgba.length;offset+=4)rgba[offset]=0
  for(const [index,line] of roads.entries()){
   const span=3.15*roadScale(index)*scale
   for(let n=1;n<line.length;n++){
    const start=line[n-1],end=line[n]
    const x0=w*.5+start.x*scale-.5,y0=h*.5-start.z*scale-.5
    const dx=(end.x-start.x)*scale,dy=(start.z-end.z)*scale
    const lengthSq=dx*dx+dy*dy
    if(lengthSq<.00001)continue
    const left=Math.max(0,Math.floor(x0+Math.min(0,dx)-span)),right=Math.min(w-1,x0+Math.max(0,dx)+span)
    const top=Math.max(0,Math.floor(y0+Math.min(0,dy)-span)),bottom=Math.min(h-1,y0+Math.max(0,dy)+span)
    for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
     const x=col-x0,y=row-y0
     const t=Math.max(0,Math.min(1,(x*dx+y*dy)/lengthSq))
     const distance=Math.sqrt((x-t*dx)**2+(y-t*dy)**2)
     const offset=(row*w+col)*4+3
     if(distance<span)rgba[offset]=Math.max(rgba[offset],Math.round(255*(1-distance/span)))
    }
   }
  }
  const mask=new T.DataTexture(rgba,w,h)
  mask.generateMipmaps=true
  mask.minFilter=T.LinearMipmapLinearFilter
  mask.magFilter=T.LinearFilter
  mask.needsUpdate=true
  return mask
 }
 const tracks=roads.length>0&&!!canvas.getContext('2d').getImageData
 if(tracks)ground.defines={...ground.defines,ROAD_FIELD:1}
 const routes=tracks?roadField():new T.CanvasTexture(canvas)
 routes.anisotropy=4
 ground.userData.trafficCanvas=canvas
 textures.push(routes)
 uniforms.traffic={value:routes}
 ground.addEventListener('dispose',()=>{for(const texture of textures)texture.dispose()})
 const common=`
 uniform vec2 climate;
 uniform bool scansReady;
 uniform sampler2D gravelNoise;
 float luminanceOf(vec3 c){return dot(c,vec3(.22,.68,.1));}
 `
 ground.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=common+`
    uniform vec2 terrainSize;
    uniform float waveTime;
    uniform sampler2D fieldColor,fieldBump,fieldArm,soilColor,soilBump,soilArm,traffic,heath;
    #ifdef USE_TURF
    uniform sampler2D turfColor,turfBump,turfArm,fallenLeaves;
    #endif
    vec2 rotateDetail(vec2 p){return vec2(.8*p.x+.6*p.y,-.6*p.x+.8*p.y);}
    vec2 restoreDetail(vec2 p){return vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y);}
    vec2 unbias(vec2 n){return n*2.-1.;}
    vec4 scatter(vec2 p){
      vec2 t=fract(p);
      return texture2D(heath,(floor(p)+t*t*(3.-2.*t)+.5)/256.)-.5;
    }
  `+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 localBed=(vMapUv-.5)*terrainSize;
    vec2 surfaceSlope=vec2(0.);
    float groundRoughness=.89;
    if(scansReady){
      vec3 chart=diffuseColor.rgb;
      float brightness=luminanceOf(chart);
      float desert=climate.x,snow=climate.y,grass=1.-desert-snow;
      vec4 corridors=texture2D(traffic,vMapUv);
      vec3 paths=corridors.rgb;
      float road=paths.r;
      vec4 basin=scatter(rotateDetail(localBed)*vec2(.031,.048));
      vec4 fold=scatter(localBed*vec2(.093,.164)+basin.rg*1.93);
      vec4 patchwork=scatter(rotateDetail(localBed)*.421+fold.gb*.63);
      vec4 silt=scatter(localBed*vec2(1.2,1.68)+patchwork.ga*.84);
      float footprintSize=max(length(dFdx(localBed)),length(dFdy(localBed)));
      float closeDetail=1.-smoothstep(.03,.16,footprintSize);
      float coarse=texture2D(gravelNoise,localBed*.018).g-.77;
      float fine=texture2D(gravelNoise,localBed*.15).g-.77;
      #ifdef ATLAS_MASK
      float tide=paths.g+fold.b*.21+patchwork.g*.31+coarse*.39+fine*.21+silt.r*.14;
      float wet=smoothstep(.391,.538,tide)*smoothstep(.02,.27,paths.g);
      float ford=0.;
      float canopy=(1.-smoothstep(.016,.086,chart.r))*smoothstep(.004,.049,chart.g-chart.r);
      #else
      float tide=paths.b+patchwork.a*.143+coarse*.31+fine*.21+fold.r*.13+silt.g*.086;
      float channel=(grass+desert)*smoothstep(.16,.45,paths.b);
      float ford=grass*smoothstep(.025,.79,road);
      float wet=channel*smoothstep(.56,.647,tide);
      float canopy=smoothstep(.1,.74,paths.g+.42*fold.b+.31*patchwork.g)*smoothstep(0.,.16,paths.g);
      #endif
      vec2 stretch=localBed+basin.ba*1.88+fold.rg*.52+patchwork.ab*.078;
      vec2 layer=stretch/(grass*10.3+desert*4.6+snow*5.8);
      vec2 rolled=rotateDetail(layer)*.68+vec2(.714,.179);
      float seam=smoothstep(-.17,.17,fold.b+.53*patchwork.a+.49*coarse);
      vec3 field=mix(texture2D(fieldColor,layer).rgb,texture2D(fieldColor,rolled).rgb,seam);
      vec2 arm=mix(texture2D(fieldArm,layer).rg,texture2D(fieldArm,rolled).rg,seam);
      vec2 bias=vec2(.15*snow-.118*desert);
      vec2 bumps=mix(unbias(texture2D(fieldBump,layer).rg)-bias,restoreDetail(unbias(texture2D(fieldBump,rolled).rg)-bias),seam);
      vec2 dirtUV=rotateDetail(stretch*.145)+fold.ab*.047;
      vec2 dirtSwirl=restoreDetail(stretch*.317)+basin.rg*.46;
      float scuff=smoothstep(-.36,.36,patchwork.g+fold.a*.45);
      vec3 dirt=mix(texture2D(soilColor,dirtUV).rgb,texture2D(soilColor,dirtSwirl).rgb,scuff);
      vec2 stones=mix(texture2D(soilArm,dirtUV).rg,texture2D(soilArm,dirtSwirl).rg,scuff);
      vec2 grit=mix(restoreDetail(unbias(texture2D(soilBump,dirtUV).rg)-vec2(.034,.012)),
                    rotateDetail(unbias(texture2D(soilBump,dirtSwirl).rg)-vec2(.034,.012)),scuff);
      float soilBreak=coarse*.49+fine*.31+(stones.r-.48)*.38*closeDetail+patchwork.b*.19+fold.g*.08+silt.a*.071;
      float lane=smoothstep(.17,.76,road+soilBreak*1.14);
      float rut=0.,ridge=0.,crown=0.;
      #ifdef ROAD_FIELD
      float track=3.15*(1.-corridors.a);
      float distanceToRut=abs(track-.88+fold.r*.24+patchwork.a*.084+coarse*.15+fine*.055);
      float footprint=min(.25,footprintSize*.72);
      float trace=(1.-smoothstep(.13,.38,footprintSize))*smoothstep(.13,.68,road);
      float broken=clamp(.86+fold.a*.72+patchwork.b*.69+silt.g*.29+coarse*.42,.17,1.);
      rut=(1.-smoothstep(.056,.175+footprint,distanceToRut))*trace*broken;
      ridge=(1.-smoothstep(.013,.092+footprint,abs(distanceToRut-.216)))*trace*broken;
      crown=(1.-smoothstep(.12,.68,track+soilBreak*.43))*smoothstep(-.32,.44,fold.b+patchwork.g*.6);
      float raked=(1.-smoothstep(1.36,2.53,track-soilBreak*1.8-fold.a*.35))*smoothstep(.01,.28,road);
      #ifdef ATLAS_MASK
      lane=max(raked,.58*lane);
      #else
      lane=max(rut,raked);
      #endif
      #endif
      float bare=grass*smoothstep(.016,.077,chart.r-chart.g+soilBreak*.069)
                 +desert*smoothstep(.05,.29,.35-brightness+soilBreak)
                 +snow*smoothstep(.13,.32,.53-brightness+soilBreak*.54);
      float trafficWear=lane*(1.-.52*snow-.12*desert)*(1.-.33*crown);
      float blend=clamp(max(trafficWear,bare*.83),0.,1.);
      vec3 fieldScale=grass*vec3(.185,.132,.056)+snow*vec3(.37,.37,.39)+desert*vec3(.46,.33,.17);
      float tone=luminanceOf(field)/max(.01,luminanceOf(fieldScale));
      vec3 meadow=field/fieldScale;
      meadow=mix(vec3(tone),meadow,.41-grass*.31);
      meadow*=1.+(arm.r-.54-desert*.31)*.81;
      #ifdef USE_TURF
        vec2 turfUV=stretch*.252;
        vec3 bladeColor=texture2D(turfColor,turfUV).rgb;
        vec2 thatch=texture2D(turfArm,turfUV).rg;
        vec2 stalks=unbias(texture2D(turfBump,turfUV).rg);
        float fibers=clamp(luminanceOf(bladeColor)/.126,.43,1.73);
        float mats=smoothstep(-.26,.31,fold.r+.73*patchwork.g+silt.a*.37);
        meadow=mix(vec3(1.),meadow,.68)*mix(1.,fibers,.58+.37*mats)*(.43+thatch.r*.75);
        bumps=.84*bumps+(.61+.46*mats)*stalks;
        arm.g=mix(arm.g,thatch.g,.55);
      #endif
      vec3 mud=dirt/vec3(.313,.182,.093);
      mud*=1.+(stones.r-.46)*.88;
      vec3 mineral=vec3(.935,.915,.875)+silt.r*.17+fine*.81+coarse*.27+patchwork.a*.18;
      mineral+=vec3(.05,.12,.17)*smoothstep(-.28,.24,fold.g);
      mud=mix(mineral,mud,.43+closeDetail*.41);
      grit=mix(silt.rg*.12,grit,.39+.61*closeDetail);
      vec3 pathTint=grass*vec3(.195,.136,.096)+desert*vec3(.415,.257,.138)+snow*vec3(.232,.225,.22);
      vec3 tint=mix(chart,pathTint*clamp(.4+brightness*(grass*3.2+desert*1.45+snow*.89),.54,1.19),blend*.71);
      vec3 land=tint*clamp(mix(meadow,mud,blend),vec3(.25),vec3(2.2));
      #ifndef ATLAS_MASK
      float tread=clamp((brightness-.135-.19*desert-.18*snow)*1.52,-.26,.16);
      land*=1.+tread*lane-.31*rut+.17*ridge;
      land=mix(land,land*vec3(.76,.97,.56),crown*grass*.74);
      #endif
      #ifdef ATLAS_MASK
      land=mix(land,chart*clamp(vec3(.19)+mud*.78+coarse*.4,vec3(.48),vec3(1.56)),.82*road);
      float shallows=(1.-smoothstep(.09,.47,abs(tide-.31)))*smoothstep(.005,.12,paths.g);
      land=mix(land,vec3(.111,.092,.059)*clamp(mud,.31,1.82),.78*shallows);
      land*=1.-.27*shallows-.29*rut+.15*ridge;
      #endif
      vec2 sweep=vec2(.87,.493);
      vec2 crossWind=vec2(dot(localBed,sweep),dot(localBed,vec2(-sweep.y,sweep.x)));
      vec2 swale=crossWind*vec2(.021,.129)+basin.bg*.92+fold.ga*.23;
      vec4 driftField=scatter(swale+patchwork.br*.041);
      vec4 furze=scatter(swale*3.98+patchwork.br*.36+silt.ag*.083);
      float dry=basin.r*.64+.41*fold.g+.27*patchwork.b+soilBreak*.55+driftField.r*.79+furze.g*.29;
      float pasture=grass*(1.-blend);
      float grassland=smoothstep(-.27,.48,dry);
      vec3 age=mix(vec3(.57,.84,.61),vec3(1.13,1.01,.61),grassland);
      land*=mix(vec3(1.),age,pasture);
      float hay=smoothstep(.23,.55,dry)*pasture;
      land=mix(land,vec3(.237,.178,.067)*clamp(meadow,.32,1.94),.68*hay);
      float exposed=smoothstep(.34,.56,driftField.a*.78+furze.a*.45+fold.a*.43+.55*patchwork.g+silt.b*.41+soilBreak);
      land=mix(land,vec3(.133,.093,.053)*mud,pasture*exposed*.84);
      float localLight=basin.g*.19+fold.r*.16+patchwork.r*.14+coarse*.28+fine*.21+driftField.g*.33+furze.b*.17;
      land*=clamp(1.+localLight*(1.-.57*snow),.54,1.43);
      #ifndef ATLAS_MASK
      vec3 litter=mix(vec3(.042,.051,.018),vec3(.124,.084,.041),smoothstep(-.34,.38,fold.r+patchwork.g*.51));
      vec3 duff=mix(mud,meadow,smoothstep(-.14,.43,patchwork.b+fold.a*.6+silt.a*.4));
      land=mix(land,litter*clamp(duff,.31,1.85),canopy*(.81*grass+.23*snow)*(1.-lane));
      float bank=smoothstep(.21,.54,tide)*channel;
      vec3 shingle=mix(vec3(.087,.073,.051),vec3(.195,.172,.119),smoothstep(-.36,.22,silt.a+patchwork.a));
      shingle=mix(shingle,vec3(.32,.215,.115),desert*.75);
      land=mix(land,shingle*clamp(mud,.33,1.88),bank*(1.-lane*.51));
      float verge=grass*(1.-bank)*smoothstep(.04,.28,paths.b);
      land*=mix(vec3(1.),vec3(.52,.78,.68),verge);
      land*=1.-.43*smoothstep(.42,.61,tide)*channel;
      blend=max(blend,bank);
      #endif
      #ifdef USE_TURF
      vec3 cover=texture2D(fallenLeaves,stretch*.176).rgb;
      vec3 crossCover=texture2D(fallenLeaves,rotateDetail(stretch)*.118+vec2(.57,.19)).rgb;
      cover=mix(cover,crossCover,smoothstep(-.27,.25,patchwork.g+fold.a*.29));
      float straw=cover.r-.49;
      float blades=closeDetail*pasture*(1.-.69*canopy);
      land*=1.+straw*.94*blades;
      land+=vec3(.105,.076,.019)*max(0.,straw)*blades;
      float density=clamp(canopy*1.49+.34*hay+.35*exposed+.15*lane,0.,1.);
      float debris=density*closeDetail*cover.b;
      float amber=cover.g/max(.12,cover.b);
      vec3 husk=mix(vec3(.009,.007,.004),vec3(.32,.172,.044),amber);
      land=mix(land,husk,debris*.83);
      #endif
      vec2 windAxis=vec2(.57,.822);
      float drift=dot(localBed,windAxis)+basin.a*4.+fold.g*1.13+patchwork.b*.095;
      float form=drift*(snow*4.6+desert*13.1);
      float windward=(desert+snow)*(1.-blend)*smoothstep(-.41,.25,basin.b+fold.r*.72+patchwork.g*.34);
      windward*=1.-smoothstep(.045,.205,footprintSize);
      float fluting=sin(form)+.33*sin(2.*form+.8);
      float lee=smoothstep(-.09,.34,driftField.b+.36*furze.b+.22*fold.g+.16*silt.b);
      float driftCover=(1.-blend)*lee*(1.-wet);
      float crust=driftCover*snow;
      land=mix(land,vec3(.48,.292,.143)*(.98+fine*.33+patchwork.b*.17+coarse*.29),desert*driftCover*.64);
      land=mix(land,vec3(.583,.644,.719)*(.97+fine*.21+patchwork.b*.1),.67*crust);
      land*=1.+windward*fluting*(.074*desert+.028*snow);
      vec2 slope=mix(bumps*(grass*1.14+desert*.71+snow*.84),grit*.83,blend);
      slope*=1.-.52*driftCover*(snow+desert);
      slope+=windAxis*windward*(cos(form)+.62*cos(2.*form+.8))*(.14*desert+.084*snow);
      #ifdef ROAD_FIELD
      vec2 axisX=dFdx(localBed),axisY=dFdy(localBed);
      float area=axisX.x*axisY.y-axisY.x*axisX.y;
      float raised=.016*ridge-.044*rut;
      raised+=.054*driftField.g+.032*furze.b+.024*patchwork.r+.008*silt.b+
              (.105*desert+.073*snow)*smoothstep(-.2,.36,driftField.b+fold.g*.19);
      vec2 delta=vec2(dFdx(raised),dFdy(raised));
      vec2 furrow=vec2(dot(delta,vec2(axisY.y,-axisX.y)),dot(delta,vec2(-axisY.x,axisX.x)));
      slope-=clamp(furrow*sign(area)/max(.000001,abs(area)),-.28,.28);
      #endif
      float compacted=clamp(lane*.38+rut*.76,0.,1.);
      float dampSoil=compacted*smoothstep(-.13,.32,driftField.a+patchwork.g*.55+silt.g*.32);
      groundRoughness=clamp(mix(arm.g,stones.g,blend)-.19*rut-.35*dampSoil*(1.-desert),.33,.98);
      land*=1.-dampSoil*(.23*grass+.13*snow+.088*desert);
      surfaceSlope=slope;
      diffuseColor.rgb=max(vec3(.002),land);
      if(wet>.001){
        #ifdef ATLAS_MASK
        float depth=smoothstep(.445,1.06,tide);
        vec3 deepColor=mix(vec3(.009,.043,.043),chart*vec3(.42,.73,.83),.5);
        #else
        float depth=smoothstep(.575,1.035,tide)*(1.-ford*.89);
        vec3 deepColor=mix(vec3(.008,.046,.047),vec3(.012,.093,.078),desert);
        #endif
        vec2 pool=localBed+fold.rg*.55+basin.ab*1.34;
        float current=waveTime*(.43+.69*ford-.24*desert);
        vec2 waveA=scatter(pool*vec2(.73,3.74)+vec2(.14,.91)*current).rg;
        vec2 waveB=scatter(rotateDetail(pool)*vec2(2.8,10.6)+vec2(-.61,1.38)*current+waveA*.81).rg;
        vec2 waveC=scatter(pool*vec2(4.8,19.)+vec2(.35,2.31)*current+waveB*.72).ba;
        float smallWaves=1.-smoothstep(.034,.19,footprintSize);
        vec2 ripples=waveA*.71+waveB*(.35+.65*smallWaves)+waveC*.71*(1.-smoothstep(.023,.096,footprintSize));
        vec2 flow=ripples*vec2(.11,.18)*(.93+.41*ford);
        vec3 skyNormal=mat3(viewMatrix)*normalize(vec3(flow.x,1.,-flow.y));
        vec3 viewDir=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
        float facing=clamp(dot(skyNormal,viewDir),0.,1.);
        float fresnel=.027+.81*pow(1.-facing,3.6);
        vec3 bedColor=mix(vec3(.136,.108,.063),vec3(.223,.164,.093),desert)*clamp(mud,.39,1.61);
        bedColor=mix(bedColor,land*1.38,ford*.86);
        vec3 transmittance=exp(-depth*vec3(4.6,2.4,2.1));
        vec3 poolColor=mix(deepColor,bedColor,transmittance);
        poolColor*=1.+fold.g*.46+patchwork.b*.22+coarse*.24+waveA.x*.31+waveB.r*.22*smallWaves;
        poolColor+=vec3(.002,.033,.029)*4.*depth*(1.-depth);
        vec2 reflected=pool*.091+ripples*.32-waveTime*vec2(.023,.006);
        float cloud=smoothstep(-.04,.41,scatter(reflected).r+.41*scatter(reflected*2.73).g);
        vec3 skyColor=mix(vec3(.165,.32,.47),vec3(.73,.82,.87),cloud);
        poolColor=mix(poolColor,skyColor,fresnel);
        float shoal=1.-smoothstep(.015,.37,depth);
        float lace=abs(waveA.g+.38*waveB.r+.21*waveC.y);
        float foam=(1.-smoothstep(.016,.083,lace))*smoothstep(.18,.47,waveB.g+waveC.r*.58+silt.b*.41);
        float glint=smoothstep(.55,.88,waveB.x-.64*waveC.y+.57*waveA.g);
        poolColor+=vec3(.31,.39,.36)*(foam*shoal*(.55+.45*ford)+glint*.21)*smallWaves;
        diffuseColor.rgb=mix(diffuseColor.rgb,poolColor,wet);
        surfaceSlope=mix(slope,flow+grit*shoal*.16,wet);
        groundRoughness=mix(groundRoughness,.32-.105*depth+.05*waveA.y,wet);
      }
      #ifdef ATLAS_MASK
      if(paths.b>.05){
        vec2 crust=localBed*.11+vec2(.005,.013)*waveTime;
        float glow=texture2D(gravelNoise,crust).r+fine*.18;
        float magma=1.-smoothstep(.025,.133,abs(glow-.68));
        float heat=paths.b*(.16+.84*magma);
        totalEmissiveRadiance+=vec3(1.35,.20,.014)*heat*(.86+.14*sin(waveTime+coarse*41.));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.063,.031,.029),paths.b*.77);
      }
      #endif
    }
  `).replace('#include <roughnessmap_fragment>','float roughnessFactor=groundRoughness;')
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 terrainSlope=mat3(viewMatrix)*vec3(surfaceSlope.x,0.,-surfaceSlope.y);
    normal=normalize(normal+terrainSlope-normal*dot(normal,terrainSlope));
   `)
 }
 ground.customProgramCacheKey=()=> atlasMask?'rift-atlas-2':'rift-soil-2'
 if(!stone)return
 // All outcrops share the field scans. Project in world axes so that a bed
 // continues across the rotated, nonuniformly scaled pieces of a cliff.
 function detailStone(material){
  const cover=material!==stone
  const prepare=material.onBeforeCompile
  material.onBeforeCompile=(shader,renderer)=>{
   prepare.call(material,shader,renderer)
   Object.assign(shader.uniforms,uniforms)
   const attributes='varying vec4 outcrop;\n'
   shader.vertexShader=attributes+`
    #ifndef USE_INSTANCING
     attribute float rockHeight;
    #endif
   `+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    #ifdef USE_INSTANCING
     vec3 localRock=mat3(instanceMatrix)*transformed;
     outcrop=vec4(localRock+instanceMatrix[3].xyz,localRock.y);
    #else
     outcrop=vec4(transformed,rockHeight);
    #endif
   `)
   shader.fragmentShader=common+attributes+`
    uniform sampler2D basaltColor,basaltBump,basaltArm,heath;
    vec3 planes(sampler2D tex,vec3 at,vec3 weights){
     return texture2D(tex,at.zy).rgb*weights.x+texture2D(tex,at.xz).rgb*weights.y+texture2D(tex,at.xy).rgb*weights.z;
    }
    vec4 mineralNoise(vec2 p){
     vec2 f=fract(p);
     return texture2D(heath,(floor(p)+f*f*(3.-2.*f)+.5)/256.)-.5;
    }
   `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    // The old grain and leaf-layer map supply a fallback until scans arrive.
    if(scansReady){
     vec3 p=outcrop.xyz;
     vec3 face=normalize(normal*mat3(viewMatrix));
     vec3 weights=face*face;
     weights*=weights;
     weights/=max(.001,dot(weights,vec3(1.)));
     float apron=smoothstep(-.035,${cover?'.25':'.69'},outcrop.w);
     float arid=climate.x,ice=climate.y;
     float footprint=max(length(dFdx(p)),length(dFdy(p)));
     float closeUp=1.-smoothstep(.055,.24,footprint);
     vec2 slope=p.xz+p.y*vec2(.55,-.67);
     vec4 bed=mineralNoise(slope*.83);
     vec4 flake=mineralNoise(slope*3.6+bed.rg*.8);
     vec3 at=p/${cover?'1.48':'3.16'}+bed.rgb*.055;
     vec3 melt=planes(basaltColor,at,weights);
     vec3 cavity=planes(basaltArm,at,weights);
     float mineral=clamp(luminanceOf(melt)*6.54,.18,1.96);
     float grain=texture2D(gravelNoise,slope*.24).r-.76;
     float graining=flake.r*.13+grain*.39;
     float layer=dot(p,vec3(.21,1.,-.15))*mix(1.22,2.01,arid)+bed.b*.48+graining;
     float width=fwidth(layer);
     float spacing=abs(fract(layer)-.5);
     float lines=(1.-smoothstep(.017,.081+.64*width,spacing))*(1.-smoothstep(.09,.44,width));
     float joint=bed.g+.24*flake.a+grain*.18;
     float split=(1.-smoothstep(.0,.048+.45*fwidth(joint),abs(joint)))*smoothstep(-.24,.12,bed.a);
     float fracture=split*(.27+.73*closeUp);
     float fissure=clamp(fracture*.76+lines*(.66+arid*.24)*(.66+bed.r),0.,1.);
     float edge=smoothstep(.018,.061,abs(joint))*(1.-smoothstep(.06,.121,abs(joint)))*closeUp;
     float stain=clamp((.24+mineral*.93)*cavity.r*cavity.r,.18,1.85);
     flake*=closeUp;
     float shelf=smoothstep(.32,.91,face.y+.25*bed.g+.36*flake.g+.24*grain);
     float lichen=smoothstep(.05,.34,bed.r+flake.g*.33+grain*.52)*(1.-arid-ice)*(.31+.69*shelf);
     vec3 patina=mix(vec3(.75,.86,.54),vec3(1.17,1.09,.7),smoothstep(-.32,.33,bed.b));
     vec3 rock=diffuseColor.rgb*mix(vec3(1.),patina,lichen);
     rock*=stain*(1.+.48*bed.a+.28*flake.b+.35*grain+.26*edge);
     rock*=mix(vec3(.78,.87,1.03),vec3(1.21,1.02,.83),clamp(.58+bed.b+.32*arid,0.,1.));
     float cap=ice*smoothstep(.28,.84,shelf+bed.r*.23+.17*flake.b)*(.57+.43*apron);
     rock=mix(rock,vec3(.61,.71,.8)*(.84+grain*.64+.18*mineral),cap);
     rock*=mix(.56,1.,apron)*(1.-fissure*(.72-.37*cap));
     diffuseColor.rgb=rock;
     #ifndef LAMBERT
      roughnessFactor=clamp(.91*cavity.g+.07+lichen*.07+.18*cap+.09*grain,.61,.99);
     #endif
     vec2 alongX=texture2D(basaltBump,at.zy).rg*2.-1.;
     vec2 alongY=texture2D(basaltBump,at.xz).rg*2.-1.;
     vec2 alongZ=texture2D(basaltBump,at.xy).rg*2.-1.;
     vec3 relief=weights.x*vec3(0.,alongX.y,alongX.x)+weights.y*vec3(alongY.x,0.,alongY.y)+weights.z*vec3(alongZ,0.);
     relief*=1.41-.83*cap;
     // Derive slopes from unfiltered cuts. The color mask already uses fwidth,
     // so differentiating it here would take undefined second derivatives.
     vec3 across=cross(dFdy(p),face),down=cross(face,dFdx(p));
     float area=dot(dFdx(p),across);
     float cut=(1.-smoothstep(.0,.071,abs(joint)))*smoothstep(-.24,.12,bed.a);
     float depth=.86*cut+.41*(1.-smoothstep(.02,.11,spacing))-.34*bed.b;
     vec3 ridges=(across*dFdx(depth)+down*dFdy(depth))*sign(area)/max(.000001,abs(area));
     relief+=clamp(.018*ridges,vec3(-.43),vec3(.43))*(1.-.62*cap)*closeUp;
     vec3 detail=mat3(viewMatrix)*relief;
     normal=normalize(normal+detail-normal*dot(normal,detail));
    }
   `)
  }
  material.customProgramCacheKey=()=>cover?'rift-ledge-1':'rift-stone-3'
 }
 detailStone(stone)
 ground.userData.detailStone=detailStone
}
