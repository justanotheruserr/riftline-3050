'use strict'
window.createOptics=function(T,renderer){
 const size=new T.Vector2(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const scene=new T.Scene()
 const enabled=renderer.extensions.has('EXT_color_buffer_float')&&renderer.capabilities.maxSamples>=4
 if(!enabled)return (world,view)=>renderer.render(world,view)
 const frame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 const soft=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,count:2,depthBuffer:false})
 const layer=new Uint8Array(256*256)
 let state=3050
 for(let i=0;i<layer.length;i++){
  state=(Math.imul(state,1664525)+1013904223)>>>0
  layer[i]=state>>>24
 }
 const weather=new T.DataTexture(layer,256,256,T.RedFormat)
 weather.magFilter=weather.minFilter=T.LinearFilter
 weather.wrapS=weather.wrapT=T.RepeatWrapping;weather.needsUpdate=true
 const uniforms={
  skyNoise:{value:weather},unproject:{value:new T.Matrix4()},drift:{value:new T.Vector3()},
  source:{value:frame.texture},depth:{value:frame.depthTexture},pixel:{value:new T.Vector2()},
  projection:{value:new T.Vector4()},lobby:{value:false},pilot:{value:false},
  distant:{value:soft.textures[0]},highlights:{value:soft.textures[1]}
 }
 const vertexShader=`varying vec2 screen;
   void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}`
 const filters=`
  uniform sampler2D source, depth;
  uniform vec4 projection;
  uniform bool lobby,pilot;
  float eyeDepth(float d){
    return lobby?projection.x*projection.y/mix(projection.y,projection.x,d):mix(projection.x,projection.y,d);
  }
  float peak(vec3 rgb){return max(rgb.r,max(rgb.g,rgb.b));}
  bool validColor(vec3 rgb){
   return all(lessThan(floatBitsToUint(abs(rgb)),uvec3(0x7f800000u)));
  }
  vec3 cleanColor(ivec2 at){
   vec3 color=texelFetch(source,at,0).rgb;
   bool finite=validColor(color);
   if(finite&&peak(color)<=2.)return max(color,vec3(0.));
   ivec2 limit=textureSize(source,0)-1;
   vec3 sum=vec3(0.);
   float count=0.,support=0.;
   ivec2 stepXY=ivec2(1,0);
   for(int i=0;i<4;i++){
    ivec2 q=at+stepXY;
    if(all(greaterThanEqual(q,ivec2(0)))&&all(lessThanEqual(q,limit))){
     vec3 neighbor=texelFetch(source,q,0).rgb;
     if(validColor(neighbor)){
      neighbor=max(neighbor,vec3(0.));
      support=max(support,peak(neighbor));
      sum+=neighbor;
      count+=1.;
     }
    }
    stepXY=ivec2(-stepXY.y,stepXY.x);
   }
   vec3 mean=sum/max(count,1.);
   if(!finite)return mean;
   float knee=max(2.,support*4.);
   return mix(max(color,vec3(0.)),mean,smoothstep(knee,knee*3.,peak(color)));
  }`
 const prefilter=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,uniforms,vertexShader,glslVersion:T.GLSL3,
  fragmentShader:filters+`
  layout(location=0) out vec4 distant;
  layout(location=1) out vec4 highlights;
  void main(){
   ivec2 corner=2*ivec2(gl_FragCoord.xy);
   ivec2 limit=textureSize(source,0)-1;
   vec4 field=vec4(0.);
   vec3 glow=vec3(0.);
   for(int i=0;i<4;i++){
    ivec2 at=min(corner+ivec2(i%2,i/2),limit);
    vec3 color=cleanColor(at);
    float weight=lobby?smoothstep(11.,16.,eyeDepth(texelFetch(depth,at,0).r)):1.;
    field+=vec4(color,1.)*weight;
    glow+=color*smoothstep(.87,1.72,peak(color));
   }
   distant=field*.25;
   highlights=vec4(glow*.25,1.);
  }`
 })
 const material=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,uniforms,vertexShader,
  fragmentShader:filters+`
  uniform sampler2D skyNoise, distant, highlights;
  uniform mat4 unproject;
  uniform vec3 drift;
  uniform vec2 pixel;
  varying vec2 screen;
  float cover(vec2 p){
   vec2 f=fract(p);
   return texture2D(skyNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
  }
  float distanceToEye(vec2 uv){
    return eyeDepth(texture2D(depth,uv).r);
  }
  float horizon(vec2 delta,float z,float reach){
    float rise=z-distanceToEye(screen+delta);
    return clamp(rise/reach-.13,-1.,1.)*(1.-smoothstep(.28,1.55,abs(rise)));
  }
  void main(){
   vec3 base=cleanColor(ivec2(gl_FragCoord.xy));
   vec2 softUV=gl_FragCoord.xy/(2.*vec2(textureSize(distant,0)));
   float z=distanceToEye(screen);
   float spacing=projection.z*(lobby?z:1.);
   float pixels=clamp(.62/spacing,2.1,36.);
   float shade=0.;
   vec3 glare=texture2D(highlights,softUV).rgb*2.;
   vec2 direction=vec2(.8660254,.5);
   for(int i=0;i<7;i++){
     float span=(float(i)+.73)/7.;
     float radius=1.+pixels*span*span;
     vec2 offset=direction*pixel*radius;
     float reach=radius*spacing;
     float a=horizon(offset,z,reach);
     float b=horizon(-offset,z,reach);
     shade+=max(0.,a+b);
     glare+=texture2D(highlights,softUV+direction*pixel*(1.7+float(i)*.72)).rgb;
     direction=mat2(-.737369,.67549,-.67549,-.737369)*direction;
   }
   float haze=lobby?smoothstep(18.,62.,z):0.;
   vec4 world=unproject*vec4(2.*screen-1.,texture2D(depth,screen).r*2.-1.,1.);
   vec3 surface=world.xyz/world.w;
   vec2 uv=(surface.xz+vec2(-1.31,.77)*surface.y-drift.xy)*.027;
   float clouds=.58*cover(uv)+.27*cover(mat2(1.7,1.1,-1.1,1.7)*uv)+.15*cover(uv*4.75);
   float shadow=smoothstep(.43,.78,clouds)*drift.z*(1.-haze);
   if(lobby&&!pilot&&z>13.){
    float defocus=smoothstep(13.,38.,z);
    vec4 blur=texture2D(distant,softUV)*4.;
    vec2 shift=vec2(defocus*3.,0.);
    for(int i=0;i<4;i++){
     blur+=texture2D(distant,softUV+pixel*vec2(shift.x-shift.y,shift.y+shift.x))*1.5;
     blur+=texture2D(distant,softUV+pixel*shift)*2.5;
     shift=vec2(-shift.y,shift.x);
    }
    if(blur.a>.001)base=mix(base,blur.rgb/blur.a,smoothstep(0.,.55,defocus));
   }
   base*=1.041-shadow*vec3(.46,.37,.27);
   base*=max(.47,1.-shade*.088*(1.-haze));
   base+=glare*.018;
   float luma=dot(base,vec3(.213,.715,.072));
   base=mix(vec3(luma),base,.95)*(.89+.2*smoothstep(.008,.25,luma));
   float brightness=peak(base);
   float light=max(brightness-.49,0.);
   float shoulder=.49+.51*light/(light+.51);
   base*=min(1.,shoulder/max(brightness,.0001));
   base=mix(base,vec3(shoulder),.35*smoothstep(.29,2.4,light));
   vec2 off=screen-vec2(lobby?.67:.45,.5);
   base*=1.045-.26*dot(off,off);
   gl_FragColor=vec4(max(vec3(.0),base),1.);
   #include <colorspace_fragment>
  }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 scene.add(quad)
 function usesTarget(view,quality){
  renderer.getDrawingBufferSize(size)
  const overview=view.isOrthographicCamera&&view.top>85
  return !(quality==='fast'||size.x*size.y>5400000||size.x<1||size.y<1||overview&&quality==='balanced')
 }
 function photograph(world,view,time,theme,quality='high'){
  if(!usesTarget(view,quality)){
   if(frame.width>1&&quality==='fast'){frame.setSize(1,1);soft.setSize(1,1)}
   return renderer.render(world,view)
  }
  const samples=quality==='high'?4:0
  if(frame.samples!==samples){frame.dispose();frame.samples=samples}
  frame.setSize(size.x,size.y)
  soft.setSize(Math.ceil(size.x/2),Math.ceil(size.y/2))
  uniforms.pixel.value.set(1/size.x,1/size.y)
  uniforms.lobby.value=!!view.isPerspectiveCamera
  uniforms.pilot.value=!!view.userData.pilot
  view.updateMatrixWorld()
  uniforms.unproject.value.multiplyMatrices(view.matrixWorld,view.projectionMatrixInverse)
  uniforms.drift.value.set(time*1.4,-time*.51,theme==='desert'?.32:theme==='snow'?.72:1)
  uniforms.projection.value.set(view.near,view.far,2/(view.projectionMatrix.elements[5]*size.y),0)
  renderer.setRenderTarget(frame)
  renderer.render(world,view)
  renderer.setRenderTarget(soft)
  quad.material=prefilter
  renderer.render(scene,camera)
  renderer.setRenderTarget(null)
  quad.material=material
  renderer.render(scene,camera)
 }
 // Three creates distinct programs for direct rendering and the linear color pass.
 photograph.prepare=(world,view,quality)=>{
  const target=renderer.getRenderTarget()
  try{
   if(usesTarget(view,quality))renderer.setRenderTarget(frame)
   return renderer.compileAsync(world,view)
  }finally{renderer.setRenderTarget(target)}
 }
 return photograph
}
