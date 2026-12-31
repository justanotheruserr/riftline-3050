const {chromium}=require('playwright-core')
const path=require('node:path')

const {pathToFileURL}=require('node:url')
async function probe(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  page.on('console',msg=>console.error(msg.text().slice(0,2000)))
  const root=path.resolve(__dirname,'..')
  const url=pathToFileURL(path.join(root,'Play.html')).href
  await page.route('**/Play.html',route=>route.fulfill({contentType:'text/html',body:'<script src="vendor/three-r180.js"></script><script src="RTS/optics.js"></script>'}))
  await page.goto(url)

  const results=await page.evaluate(async()=>{
   const core=URL.createObjectURL(new Blob([libraries['three.core']],{type:'text/javascript'}))
   const T=await import(URL.createObjectURL(new Blob([libraries['three.module'].replaceAll('./three.core.js',core)],{type:'text/javascript'})))
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
   const width=127,height=77
   renderer.setSize(width,height)
   const gl=renderer.getContext()
   if(!renderer.extensions.has('EXT_color_buffer_float')||renderer.capabilities.maxSamples<4)throw Error('Optics unavailable')
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,width/height,.15,200)
   const uniforms={inject:{value:false},distanceZ:{value:44}}
   const material=new T.ShaderMaterial({uniforms,
    vertexShader:`uniform float distanceZ;
      void main(){gl_Position=projectionMatrix*vec4(position.xy*distanceZ,-distanceZ,1.);}`,
    fragmentShader:`uniform bool inject;
      void main(){
       ivec2 p=ivec2(gl_FragCoord.xy);
       vec3 rgb=vec3(.105,.18,.14);
       if(inject&&p==ivec2(20,32))rgb.r=uintBitsToFloat(0x7fc00000u);
       if(inject&&p==ivec2(48,32))rgb.g=uintBitsToFloat(0x7f800000u);
       if(inject&&p==ivec2(72,32))rgb.b=uintBitsToFloat(0xff800000u);
       if(inject&&p==ivec2(96,32))rgb=vec3(5000.);
       if(p.x>=104&&p.x<119&&p.y>52&&p.y<68)rgb=vec3(5.);
       gl_FragColor=vec4(rgb,1.);
      }`})
   scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
   const results=[]
   const render=createOptics(T,renderer)
   {
    for(const quality of ['balanced','high'])for(const distance of [44,8]){
     uniforms.distanceZ.value=distance
     const draw=inject=>{
      uniforms.inject.value=inject
      render(scene,camera,0,'grass',quality)
      const pixels=new Uint8Array(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      return pixels
     }
     const base=draw(false),test=draw(true)
     let maxError=0,corruptPixels=0
     for(let i=0;i<test.length;i+=4){
      const error=Math.max(...[0,1,2].map(c=>Math.abs(test[i+c]-base[i+c])))
      if(error>1){
       if(corruptPixels===0)console.log('bad',i/4%width,Math.floor(i/4/width),[...base.slice(i,i+4)],[...test.slice(i,i+4)])
       corruptPixels++
      }
      maxError=Math.max(error,maxError)
     }
     results.push({quality,distance,maxError,corruptPixels,highlight:test[(width*60+111)*4],glError:gl.getError()})
    }
   }
   return results
  })
  console.table(results)
  if(results.length!==4||results.some(r=>r.maxError>1||r.corruptPixels||r.highlight<240||r.glError))process.exitCode=1
 }finally{await browser.close()}
}
probe().catch(err=>{console.error(err);process.exitCode=1})
