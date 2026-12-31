'use strict'
window.terrainSurfaces=function(T,theme,ground,stone,grain,roads,width,height,pixels,wide,breeze,atlasMask=null,paintHabitats=null){
 const desert=theme==='desert',snow=theme==='snow'
 const uniforms={
  terrainSize:{value:new T.Vector2(width/pixels,height/pixels)},
  climate:{value:new T.Vector2(desert?1:0,snow?1:0)},
  gravelNoise:{value:grain},scansReady:{value:false},waveTime:breeze
 }
 const textures=[]
 const loading=new T.LoadingManager(()=>{uniforms.scansReady.value=true})
 const loader=new T.TextureLoader(loading)
 function bind(name,key){
  const maps=window.fieldScans[key]
  for(const [idx,suffix] of ['Color','Bump','Arm'].entries()){
   const texture=loader.load(maps[idx])
   if(!idx)texture.colorSpace=T.SRGBColorSpace
   texture.wrapS=texture.wrapT=T.RepeatWrapping
   texture.anisotropy=2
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
   uniform sampler2D soilColor,soilArm;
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
   float transition=outside+.37*breakup+.15*grain;
   if(transition>1.56)discard;
   vec2 joint=grid*.66;
   vec2 inset=abs(fract(joint+.5)-.5);
   float distanceToSeam=min(inset.x,inset.y);
   float aa=clamp(fwidth(distanceToSeam),.003,.095);
   float seam=1.-smoothstep(.0,.008+aa,distanceToSeam);
   float relief=smoothstep(.006,.021,distanceToSeam)*(1.-smoothstep(.018,.034+aa,distanceToSeam));
   float worn=clamp(.76+breakup*.78+grain*.41+oil,.02,1.33);
   float panels=.8+.23*tileSeed(floor(joint));
   vec3 cement=mix(vec3(.135,.128,.115),vec3(.154,.166,.177),climate.y);
   cement*=panels*(1.-.69*seam+.22*relief)*(.93+oil*.52+breakup*.29+grain*.18);
   float line=abs(outside-.46);
   float stripe=(1.-smoothstep(.022,.046+aa,line))*clamp(1.-aa*4.,.0,1.);
   float corners=smoothstep(-.48,-.32,min(sides.x,sides.y)+.68);
   float guide=step(.61,fract((grid.x+grid.y)*.74));
   cement=mix(cement,vec3(.49,.335,.113),stripe*max(guide,corners)*worn*.84);
   vec3 sill=mix(vec3(.14,.105,.074),vec3(.28,.23,.18),climate.x);
   sill=mix(sill,vec3(.235,.237,.244),climate.y)*clamp(grit*2.85+grain*.83,.36,1.76);
   float shoulder=smoothstep(.6,.82,transition);
   vec3 slab=mix(cement,sill,shoulder)*(.64+.36*smoothstep(-.16,.54,outside));
   diffuseColor=vec4(slab,(1.-smoothstep(.81,1.56,transition))*.97);
  `).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(.84+.12*grain+.37*oil+.08*shoulder,.46,.98);')
 }
 bind('field',theme)
 if(theme==='grass'){
  bind('turf','turf')
  ground.defines={...ground.defines,USE_TURF:1}
 }
 if(stone)bind('basalt','rock')
 const canvas=atlasMask||document.createElement('canvas')
 if(atlasMask)ground.defines={...ground.defines,ATLAS_MASK:1}
 if(!atlasMask){
 canvas.width=width/2;canvas.height=height/2
 const route=canvas.getContext('2d')
 route.fillStyle='#000';route.fillRect(0,0,canvas.width,canvas.height)
 route.translate(canvas.width*.5,canvas.height*.5)
 route.scale(pixels*.5,pixels*.5)
 route.lineJoin=route.lineCap='round'
 for(const [index,points] of roads.entries()){
  const scale=(index<2?1:index>=6?.65:.77)*(wide?1.36:1)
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
 const routes=new T.CanvasTexture(canvas)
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
    uniform sampler2D turfColor,turfBump,turfArm;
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
      vec3 paths=texture2D(traffic,vMapUv).rgb;
      float road=paths.r;
      vec4 basin=scatter(rotateDetail(localBed)*vec2(.031,.048));
      vec4 fold=scatter(localBed*vec2(.093,.164)+basin.rg*1.93);
      vec4 patchwork=scatter(rotateDetail(localBed)*.421+fold.gb*.63);
      vec4 silt=scatter(localBed*vec2(1.2,1.68)+patchwork.ga*.84);
      float footprintSize=max(length(dFdx(localBed)),length(dFdy(localBed)));
      float closeDetail=1.-smoothstep(.007,.053,footprintSize);
      float coarse=texture2D(gravelNoise,localBed*.018).g-.77;
      float fine=texture2D(gravelNoise,localBed*.15).g-.77;
      #ifdef ATLAS_MASK
      float tide=paths.g+patchwork.g*.21+coarse*.39+fine*.14;
      float wet=smoothstep(.29,.66,tide);
      #else
      float tide=paths.b+patchwork.a*.136+coarse*.31+fine*.12+fold.r*.069;
      float channel=grass*smoothstep(.04,.35,paths.b);
      float wet=desert*smoothstep(-.033,.031,chart.g-chart.r)
        +channel*smoothstep(.55,.74,tide)*(1.-.52*smoothstep(.16,.76,road));
      float canopy=smoothstep(.1,.74,paths.g+.42*fold.b+.31*patchwork.g)*smoothstep(0.,.16,paths.g);
      float depth=smoothstep(.51,1.,tide);
      vec3 water=mix(vec3(.094,.134,.094),vec3(.024,.083,.079),depth);
      water*=.92+fold.g*.28+coarse*.28+patchwork.b*.125;
      #endif
      vec2 stretch=localBed+basin.ba*2.73+fold.rg*.92+patchwork.ab*.149+vec2(.033,.026)*coarse;
      vec2 layer=stretch/(grass*7.5+desert*1.65+snow*2.1);
      vec2 rolled=rotateDetail(layer)*.68+vec2(.714,.179);
      float seam=smoothstep(-.17,.17,fold.b+.53*patchwork.a+.49*coarse);
      vec3 field=mix(texture2D(fieldColor,layer).rgb,texture2D(fieldColor,rolled).rgb,seam);
      vec2 arm=mix(texture2D(fieldArm,layer).rg,texture2D(fieldArm,rolled).rg,seam);
      vec2 bias=vec2(.15*snow-.118*desert);
      vec2 bumps=mix(unbias(texture2D(fieldBump,layer).rg)-bias,restoreDetail(unbias(texture2D(fieldBump,rolled).rg)-bias),seam);
      vec2 dirtUV=rotateDetail(stretch*.445)+patchwork.rg*.48+fold.ab*.97;
      vec2 dirtSwirl=restoreDetail(stretch*.703)+patchwork.ab*.51+fold.rg*1.24;
      float scuff=smoothstep(-.36,.36,patchwork.g+fold.a*.45);
      vec3 dirt=mix(texture2D(soilColor,dirtUV).rgb,texture2D(soilColor,dirtSwirl).rgb,scuff);
      vec2 stones=mix(texture2D(soilArm,dirtUV).rg,texture2D(soilArm,dirtSwirl).rg,scuff);
      vec2 grit=mix(restoreDetail(unbias(texture2D(soilBump,dirtUV).rg)-vec2(.034,.012)),
                    rotateDetail(unbias(texture2D(soilBump,dirtSwirl).rg)-vec2(.034,.012)),scuff);
      float soilBreak=coarse*.49+fine*.31+(stones.r-.48)*.38*closeDetail+patchwork.b*.19+fold.g*.08+silt.a*.071;
      float lane=smoothstep(.17,.76,road+soilBreak*1.28);
      float bare=grass*smoothstep(.016,.077,chart.r-chart.g+soilBreak*.069)
                 +desert*smoothstep(.05,.29,.35-brightness+soilBreak)
                 +snow*smoothstep(.13,.32,.53-brightness+soilBreak*.54);
      float trafficWear=lane*(1.-.64*snow-.14*desert);
      float blend=clamp(max(trafficWear,bare*.83),0.,1.);
      vec3 fieldScale=grass*vec3(.185,.132,.056)+snow*vec3(.37,.37,.39)+desert*vec3(.46,.33,.17);
      float tone=luminanceOf(field)/max(.01,luminanceOf(fieldScale));
      vec3 meadow=field/fieldScale;
      meadow=mix(vec3(tone),meadow,.41-grass*.31);
      meadow*=1.+(arm.r-.54-desert*.31)*.81;
      #ifdef USE_TURF
        vec2 turfUV=stretch*.714;
        vec3 bladeColor=texture2D(turfColor,turfUV).rgb;
        vec2 thatch=texture2D(turfArm,turfUV).rg;
        vec2 stalks=unbias(texture2D(turfBump,turfUV).rg);
        float fibers=clamp(luminanceOf(bladeColor)/.126,.43,1.73);
        meadow=mix(vec3(1.),meadow,.68)*mix(1.,fibers,.71)*(.49+thatch.r*.61);
        bumps=.76*bumps+.58*stalks;
        arm.g=mix(arm.g,thatch.g,.55);
      #endif
      vec3 mud=dirt/vec3(.313,.182,.093);
      mud*=1.+(stones.r-.46)*.88;
      vec3 mineral=vec3(.935,.915,.875)+silt.r*.17+fine*.81+coarse*.27+patchwork.a*.18;
      mineral+=vec3(.05,.12,.17)*smoothstep(-.28,.24,fold.g);
      mud=mix(mineral,mud,closeDetail*.76);
      grit=mix(silt.rg*.21,grit,closeDetail);
      vec3 pathTint=grass*vec3(.195,.136,.096)+desert*vec3(.415,.257,.138)+snow*vec3(.232,.225,.22);
      vec3 tint=mix(chart,pathTint*clamp(.4+brightness*(grass*3.2+desert*1.45+snow*.89),.54,1.19),blend*.71);
      vec3 land=tint*clamp(mix(meadow,mud,blend),vec3(.25),vec3(2.2));
      #ifndef ATLAS_MASK
      float tread=clamp((brightness-.135-.19*desert-.18*snow)*2.6,-.33,.22);
      land*=1.+tread*lane;
      #endif
      #ifdef ATLAS_MASK
      land=mix(land,chart*clamp(vec3(.19)+mud*.78+coarse*.4,vec3(.48),vec3(1.56)),.82*road);
      float shallows=(1.-smoothstep(.09,.47,abs(tide-.31)))*smoothstep(.005,.12,paths.g);
      land*=1.-.45*shallows;
      #endif
      float dry=basin.r+.66*fold.g+.39*patchwork.b+soilBreak*.5;
      float pasture=grass*(1.-blend);
      float grassland=smoothstep(-.22,.42,dry);
      vec3 age=mix(vec3(.62,.89,.83),vec3(1.26,1.07,.79),grassland);
      land*=mix(vec3(1.),age,pasture);
      land=mix(land,vec3(.236,.184,.073)*meadow,.54*pasture*smoothstep(.26,.54,dry));
      float localLight=basin.g*.28+fold.r*.235+patchwork.r*.17+coarse*.43+fine*.24;
      land*=clamp(1.+localLight*(1.-.52*snow),.52,1.44);
      #ifndef ATLAS_MASK
      vec3 litter=mix(vec3(.053,.062,.029),vec3(.127,.101,.048),smoothstep(-.34,.38,fold.r+patchwork.g*.51));
      land=mix(land,litter*clamp(mineral,.57,1.42),canopy*(.74*grass+.14*snow)*(1.-lane));
      float bank=smoothstep(.12,.56,tide)*channel;
      vec3 shingle=mix(vec3(.11,.092,.064),vec3(.158,.137,.094),smoothstep(-.36,.22,silt.a+patchwork.a));
      land=mix(land,shingle*clamp(mineral,.43,1.46),bank*(1.-lane*.51));
      float verge=grass*(1.-bank)*smoothstep(.04,.28,paths.b);
      land*=mix(vec3(1.),vec3(.52,.78,.74),verge);
      chart=mix(chart,water,channel);
      #endif
      diffuseColor.rgb=mix(land,chart,wet);
      surfaceSlope=mix(bumps*(grass*1.38+desert*.78+snow*1.24),grit*.86,blend)*(1.-wet);
      groundRoughness=mix(clamp(mix(arm.g,stones.g,blend),.48,.98),.24,wet);
      if(wet>.01){
        vec2 pool=localBed+fold.rg*.6+basin.ab*.93;
        vec2 waveA=scatter(pool*vec2(1.1,4.2)+vec2(.14,.81)*waveTime).rg;
        vec2 waveB=scatter(rotateDetail(pool)*vec2(2.7,6.1)-vec2(.66,.72)*waveTime).rg;
        vec2 ripples=(waveA+waveB*.65)*(1.-.69*smoothstep(.065,.32,footprintSize));
        surfaceSlope+=wet*ripples*vec2(.12,.26);
        float gleam=smoothstep(.38,.74,ripples.y-ripples.x*.51);
        diffuseColor.rgb+=wet*(vec3(.094,.102,.101)*gleam+ripples.y*.027);
        #ifndef ATLAS_MASK
        float glint=(1.-smoothstep(.055,.23,footprintSize))*smoothstep(.1,.43,waveB.x+waveA.y*.51)*channel*(1.-smoothstep(.04,.23,abs(tide-.76)));
        diffuseColor.rgb+=glint*vec3(.075,.091,.082);
        #endif
        #ifdef ATLAS_MASK
        float foam=(1.-smoothstep(.04,.23,abs(tide-.62)))*smoothstep(.06,.60,patchwork.a+ripples.y+.53*fine);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.73,1.14,1.04),wet*(.57+fold.b));
        diffuseColor.rgb+=vec3(.18,.235,.22)*foam;
        groundRoughness=mix(groundRoughness,.29,wet);
        #endif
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
    normal=normalize(normal+terrainSlope);
   `)
 }
 ground.customProgramCacheKey=()=> atlasMask?'rift-atlas-1':'rift-soil-1'
 if(!stone)return
 const oldStone=stone.onBeforeCompile
 stone.onBeforeCompile=shader=>{
  oldStone(shader)
  Object.assign(shader.uniforms,uniforms)
  if(atlasMask){
   const attributes='varying vec3 rockPosition,rockFace;\n'
   shader.vertexShader=attributes+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    rockPosition=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    rockPosition.xz+=mod(instanceMatrix[3].xz,23.);
    rockFace=normal;
   `)
   shader.fragmentShader=attributes+shader.fragmentShader
  }
  shader.fragmentShader=common+`
   uniform sampler2D basaltColor,basaltBump,basaltArm;
   vec3 planes(sampler2D tex, vec3 at, vec3 weights){
    return texture2D(tex,at.zy).rgb*weights.x+texture2D(tex,at.xz).rgb*weights.y+texture2D(tex,at.xy).rgb*weights.z;
   }
  `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec3 relief=vec3(0.);
   if(scansReady){
    vec3 at=rockPosition/2.6;
    vec3 face=rockFace;
    vec3 planesWeight=pow(abs(face),vec3(4.));
    planesWeight/=max(.001,dot(planesWeight,vec3(1.)));
    vec3 melt=planes(basaltColor,at,planesWeight);
    vec3 cavity=planes(basaltArm,at,planesWeight);
    float mineral=luminanceOf(melt)/.16;
    float dust=${atlasMask?'1.':'smoothstep(.07,.57,rockPosition.y)'}*(1.-climate.y*smoothstep(.42,.84,abs(face.y))*.75);
    diffuseColor.rgb*=mix(1.,clamp((.21+mineral*.81)*pow(cavity.r,1.8),.18,2.37),dust);
    roughnessFactor=mix(.86,max(.58,cavity.g),dust);
    vec2 alongX=texture2D(basaltBump,at.zy).rg*2.-1.;
    vec2 alongY=texture2D(basaltBump,at.xz).rg*2.-1.;
    vec2 alongZ=texture2D(basaltBump,at.xy).rg*2.-1.;
    relief=planesWeight.x*vec3(0.,alongX.y,alongX.x)+planesWeight.y*vec3(alongY.x,0.,alongY.y)+planesWeight.z*vec3(alongZ,0.);
    relief*=dust*1.18;
   }
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 detail=mat3(viewMatrix)*relief;
   normal=normalize(normal+detail-normal*dot(normal,detail));
  `)
 }
 stone.customProgramCacheKey=()=> atlasMask?'rift-atlas-stone':'rift-stone-2'
}
