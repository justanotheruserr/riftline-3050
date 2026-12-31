'use strict'
window.makeAtlasWorld = function(T,theme,atlas){
  const {halfX,halfZ,baseX,baseZ,cell,relays,obstacles,spec}=atlas
  const group=new T.Group(),breeze={value:0}
  const elevation=(x,z)=>atlas.height(x,z)
  const {PI,abs,min,max,cos,sin,floor,sqrt}=Math,turn=PI*2
  const clamp=value=>min(1,max(0,value))
  if(spec.season==='winter')theme='snow'
  const id=spec.layout,polar=theme==='snow',arid=theme==='desert'
  const urban=id==='city'||id==='works'
  const palettes={
    heartland:[0x809252,0x455e33,0xbca47b,0x4d7882],
    divide:[0x85865d,0x425440,0xc3b398,0x377785],
    delta:[0x79874d,0x345a3a,0xbaa277,0x2b6c75],
    isles:[0x719652,0x306441,0xdbbc85,0x16687d],
    city:[0x77796d,0x495e46,0x454e53,0x356671],
    works:[0x8b7057,0x635c35,0x575451,0x345c59],
    frost:[0xc6d6db,0x8099a1,0x97a6a6,0x255675],
    caldera:[0x664f47,0x474739,0xa58b6b,0x355567],
    oasis:[0xc9a471,0x758144,0x98704e,0x216973],
    canopy:[0x799448,0x375833,0x998058,0x26575e],
    coast:[0x888655,0x4c6c3e,0x9b906e,0x235e7c],
    continent:[0x81905a,0x3f623a,0xbca87f,0x2b6573]
  }
  const [groundColor,woodland,asphalt,lagoon]=spec.season==='winter'?palettes.frost:palettes[id]||palettes.heartland
  const palette={
    plain:groundColor,forest:woodland,road:asphalt,mud:0x756550,sand:0xd0a876,
    snow:0xc5d6e0,ice:0x7ab6c7,water:lagoon,shallow:0x5aa599,bridge:0x766c5e,
    highland:polar?0xc1c5c9:arid?0xa87e5c:0x9d9a69,
    ruins:0x857568,cliff:polar?0x707f8f:arid?0x935d43:0x686252,lava:0xcf5628
  }
  group.name=atlas.layout.name
  let state=spec.seed
  function random(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
  const rand=(low,high)=>low+(high-low)*random()
  const lattice=Float32Array.from({length:65536},()=>2*random()-1)
  function nois(x,z){
    const i=floor(x),j=floor(z),left=i&255,right=(i+1)&255,top=(j&255)<<8,bottom=((j+1)&255)<<8
    let u=x-i,v=z-j
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    return ((1-u)*lattice[left+top]+u*lattice[right+top])*(1-v)+((1-u)*lattice[left+bottom]+u*lattice[right+bottom])*v
  }
  const cols=2*halfX/cell,rows=2*halfZ/cell,margin=6
  const totalX=cols+2*margin,totalZ=rows+2*margin
  const stride=14,width=totalX*stride,height=totalZ*stride,pixels=stride/cell
  const canvas=document.createElement('canvas'),mask=document.createElement('canvas')
  canvas.width=width;canvas.height=height;mask.width=width/2;mask.height=height/2
  const paint=canvas.getContext('2d'),traffic=mask.getContext('2d')
  const raw=paint.createImageData?.(width,height),access=traffic.createImageData?.(mask.width,mask.height)
  const rgb=key=>[key>>16,(key>>8)&255,key&255]
  const grid=[]
  const tile=(col,row)=>grid[max(0,min(totalX-1,col))+max(0,min(totalZ-1,row))*totalX]
  const wet=kind=>kind==='water'||kind==='shallow'
  const paved=kind=>kind==='road'||kind==='bridge'
  for(let row=0;row<totalZ;row++)for(let col=0;col<totalX;col++){
    const x=(col-totalX/2+.5)*cell,z=(row-totalZ/2+.5)*cell
    const border=abs(x)>halfX||abs(z)>halfZ
    const lookup=atlas.kind(max(-halfX+.1,min(x,halfX-.1)),max(-halfZ+.1,min(z,halfZ-.1)))
    const kind=border&&!wet(lookup)?'cliff':lookup
    const color=rgb(palette[kind]??groundColor)
    const offset=(nois(x*.011,z*.011)+.4*nois(x*.036,z*.037))*20
    const tint=color.map(channel=>channel+offset)
    grid.push({x,z,kind,border,tint,road:paved(kind),water:wet(kind),lava:kind==='lava'})
  }
  function raster(){
    const data=raw.data,labels=access.data
    let shoulders
    if(!urban&&!arid&&!polar){
      traffic.save()
      traffic.translate(mask.width/2,mask.height/2);traffic.scale(pixels*.5,pixels*.5)
      traffic.lineCap=traffic.lineJoin='round'
      traffic.beginPath()
      for(const route of atlas.roads||[]){
        if(!route.length)continue
        traffic.moveTo(route[0].x,route[0].z)
        for(const {x,z} of route)traffic.lineTo(x,z)
      }
      for(const size of [23,19,16,14,12,10]){
        traffic.lineWidth=size
        traffic.strokeStyle=size===10?'#000':'#0004'
        traffic.stroke()
      }
      traffic.restore()
      shoulders=traffic.getImageData(0,0,mask.width,mask.height).data
    }
    const verge=rgb(groundColor)
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const grain=nois(i*.071,j*.071),mottle=nois(i*.21+37,j*.21)
      const u=(i+.5)/stride+.11*grain+.04*mottle
      const v=(j+.5)/stride+.11*nois(i*.068+72,j*.058)+.05*mottle
      const col=floor(u),row=floor(v),dx=u-col-.5,dz=v-row-.5
      const sx=dx>0?1:-1,sz=dz>0?1:-1
      const a=tile(col,row),b=tile(col+sx,row),c=tile(col,row+sz),d=tile(col+sx,row+sz)
      const bank=a.water||b.water||c.water||d.water
      const spread=bank?1:a.lava||a.kind==='cliff'||urban&&a.road?2.8:.96
      const wx=max(0,.5-(.5-abs(dx))*spread),wz=max(0,.5-(.5-abs(dz))*spread)
      const weightA=(1-wx)*(1-wz),weightB=wx*(1-wz),weightC=wz*(1-wx),weightD=wx*wz
      const at=(j*width+i)*4
      let shade=grain*12+mottle*8+rand(-5,5)
      if(a.water)shade=4*nois(i*.13,j*.51)+6*grain
      if(a.kind==='sand')shade+=4*sin(i*.42+j*.68+grain*4)
      if(a.kind==='ice')shade+=25*max(0,1-20*abs(grain+.18*mottle))
      if(a.kind==='bridge')shade+=i%6===0||j%8===0?-11:3
      if(a.border)shade-=48
      for(let k=0;k<3;k++)data[at+k]=a.tint[k]*weightA+b.tint[k]*weightB+c.tint[k]*weightC+d.tint[k]*weightD+shade
      const trail=a.road*weightA+b.road*weightB+c.road*weightC+d.road*weightD
      if(shoulders&&trail>0&&!bank&&a.kind!=='bridge'){
        const unused=1-shoulders[(j>>1)*width*2+(i>>1)*4+3]/255
        const amount=clamp(unused*(.73+grain*.45+mottle*.22+.31*nois(i*.031,j*.029)))*trail
        for(let k=0;k<3;k++)data[at+k]+=(verge[k]+shade-data[at+k])*amount
      }
      data[at+3]=255
      if((i&1)||(j&1))continue
      const mark=j*width+i*2
      labels[mark]=255*trail
      const moisture=a.water*weightA+b.water*weightB+c.water*weightC+d.water*weightD
      labels[mark+1]=255*clamp((moisture-.5)*3.4+.5)
      labels[mark+2]=255*(a.lava*weightA+b.lava*weightB+c.lava*weightC+d.lava*weightD)
      labels[mark+3]=255
    }
    paint.putImageData(raw,0,0);traffic.putImageData(access,0,0)
    paint.save()
    paint.translate(width/2,height/2);paint.scale(pixels,pixels)
    paint.lineCap=paint.lineJoin='round'
    if(spec.edits?.length){
      paint.beginPath()
      for(const item of grid)if(item.road)paint.rect(item.x-cell*.5,item.z-cell*.5,cell,cell)
      paint.clip()
    }
    for(const line of atlas.roads||[]){
      if(!line.length)continue
      paint.beginPath()
      for(const {x,z} of line)paint.lineTo(x,z)
      for(const [thickness,color] of urban?[[5.4,'#28232466'],[4.9,'#49484af1'],[3.6,'#312f2e58']]:
         [[7.1,'#57422b24'],[5.2,'#bd956147'],[3.8,'#d6b48664'],[2.67,'#47352861'],[1.55,'#d5b2857d']]){
        paint.lineWidth=thickness;paint.strokeStyle=color;paint.stroke()
      }
      if(urban){
        paint.strokeStyle='#d4a66cb5';paint.lineWidth=.27
        paint.setLineDash([2.7,2.1]);paint.stroke();paint.setLineDash([])
      }
    }
    paint.restore()
  }
  if(raw&&access)raster()
  state=spec.seed^0x4512e6f
  const diffuse=new T.CanvasTexture(canvas)
  diffuse.colorSpace=T.SRGBColorSpace;diffuse.anisotropy=4
  const floorMat=new T.MeshStandardMaterial({map:diffuse,roughness:.91})
  const mountain=new T.MeshStandardMaterial({vertexColors:true,roughness:.87})
  floorMat.addEventListener('dispose',()=>mountain.dispose())
  if(window.terrainSurfaces&&window.fieldScans&&raw){
    const grit=new Uint8Array(256*256*4)
    for(let i=0;i<grit.length;i+=4){
      const x=i/4%256,z=floor(i/1024)
      const grain=195+31*nois(x*.25,z*.25)+18*nois(x,z)+rand(-24,24)
      grit[i]=grit[i+1]=grit[i+2]=max(0,min(255,grain));grit[i+3]=255
    }
    const grain=new T.DataTexture(grit,256,256)
    grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true
    grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true
    floorMat.addEventListener('dispose',()=>grain.dispose())
    window.terrainSurfaces(T,theme,floorMat,mountain,grain,[],width,height,pixels,true,breeze,mask)
  }
  function bedHeight(x,z){
    const edge=max(abs(x)-halfX,abs(z)-halfZ)
    if(edge<=0)return elevation(x,z)
    const u=max(-halfX+.01,min(halfX-.01,x)),v=max(-halfZ+.01,min(halfZ-.01,z))
    return elevation(u,v)+(wet(atlas.kind(u,v))?0:clamp(edge/(cell*4))**2*(10+6*nois(x*.09,z*.08)))
  }
  const resolution=4,step=cell/resolution,nx=totalX*resolution,nz=totalZ*resolution
  const levels=new Float32Array((nx+1)*(nz+1))
  for(let row=0;row<=nz;row++)for(let col=0;col<=nx;col++)
    levels[row*(nx+1)+col]=bedHeight((col-nx/2)*step,(row-nz/2)*step)
  const normal=new T.Vector3()
  for(let startZ=0;startZ<nz;startZ+=80)for(let startX=0;startX<nx;startX+=80){
    const countX=min(80,nx-startX),countZ=min(80,nz-startZ)
    const patch=new T.PlaneGeometry(countX*step,countZ*step,countX,countZ).rotateX(-PI/2)
    const attrs=patch.attributes
    for(let j=0;j<=countZ;j++)for(let i=0;i<=countX;i++){
      const u=startX+i,v=startZ+j,k=v*(nx+1)+u,index=j*(countX+1)+i
      attrs.position.setXYZ(index,(u-nx/2)*step,levels[k],(v-nz/2)*step)
      normal.set(u&&u<nx?levels[k-1]-levels[k+1]:0,step*2,v&&v<nz?levels[k-nx-1]-levels[k+nx+1]:0).normalize()
      attrs.normal.setXYZ(index,normal.x,normal.y,normal.z)
      attrs.uv.setXY(index,u/nx,1-v/nz)
    }
    const ground=new T.Mesh(patch,floorMat)
    ground.name='Terrain sector';ground.receiveShadow=true;group.add(ground)
  }

  state=spec.seed^0x6f5ad
  const templates=new Map(),solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.86})
  const local=new T.Matrix4(),point=new T.Vector3(),orientation=new T.Quaternion(),spin=new T.Euler()
  const cube=new T.BoxGeometry(),boulder=new T.IcosahedronGeometry(1,0)
  const shapes=new Map()
  function cylinder(taper,sides){
    const tag=taper+'-'+sides
    if(!shapes.has(tag))shapes.set(tag,new T.CylinderGeometry(taper,1,1,sides))
    return shapes.get(tag)
  }
  function template(name,model){
    const position=[],color=[]
    function part(geometry,tone,x,y,z,w,h,d,rz=0,ry=0,rx=0){
      const tint=new T.Color(tone)
      local.compose(new T.Vector3(x,y,z),orientation.setFromEuler(spin.set(rx,ry,rz)),new T.Vector3(w,h,d))
      const attr=geometry.attributes.position,index=geometry.index
      for(let i=0;i<(index||attr).count;i++){
        point.fromBufferAttribute(attr,index?index.getX(i):i).applyMatrix4(local)
        position.push(point.x,point.y,point.z);color.push(tint.r,tint.g,tint.b)
      }
    }
    const box=(...args)=>part(cube,...args)
    const rock=(...args)=>part(boulder,...args)
    const post=(tone,x,y,z,r,h,taper=1,sides=8,...angles)=>part(cylinder(taper,sides),tone,x,y,z,r,h,r,...angles)
    model(box,rock,post)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
    geometry.computeVertexNormals()
    templates.set(name,geometry)
  }
  const branchSheet=document.createElement('canvas')
  branchSheet.width=768;branchSheet.height=384
  const fronds=branchSheet.getContext('2d')
  function twig(x,y,u,v,size,tone){
    fronds.strokeStyle=tone;fronds.lineWidth=size
    fronds.beginPath();fronds.moveTo(x,y);fronds.lineTo(u,v);fronds.stroke()
  }
  const crowns=['Fir','Alder','Fan palm']
  for(const [idx,name] of crowns.entries()){
    const evergreen=idx===0,palm=idx===2
    const hues=evergreen?(polar?['#476265','#89a5b0','#b7ccd5','#e0ebee']:['#234333','#385d42','#4b7446','#618348']):
      palm?['#365c39','#48723d','#5c8a43','#88a852']:['#385733','#567832','#688638','#8f9f4c']
    fronds.save();fronds.translate(256*idx,0)
    fronds.lineCap='round'
    twig(128,380,128,12,6,palm?'#83834a':'#715138')
    const stems=evergreen?39:palm?53:18
    for(let j=0;j<stems;j++)for(const side of [-1,1]){
      const t=(j+random())/stems,root=364-t*329
      const reach=sin(.28+2.74*t)**.56*rand(.68,1)*(palm?115:91)
      const drop=min(root-10,reach*rand(.23,palm?.53:.91))
      const leaf=()=>hues[min(3,floor(t*1.5+random()*2.7))]
      twig(128,root,128+side*reach,root-drop,palm?rand(4.1,7.1):3.3,leaf())
      if(palm)continue
      for(let n=0;n<(evergreen?19:10);n++){
        const along=random(),x=128+side*reach*along,y=root-drop*along
        if(evergreen){
          twig(x,y,x+side*rand(-9,18),max(3,y-rand(5,21)),rand(2,5.8),leaf())
        }else{
          fronds.fillStyle=leaf()
          fronds.beginPath()
          fronds.ellipse(x,max(18,y+rand(-15,15)),rand(8,17),rand(10,19),rand(-1,1),0,turn)
          fronds.fill()
        }
      }
    }
    fronds.restore()
    template(name,(box,rock,post)=>{
      post(palm?0x907351:0x6b5542,0,.395,0,palm?.038:.035,.91,palm?.56:.41,6,palm?-.11:.025)
    })
    const geometry=templates.get(name),position=[...geometry.attributes.position.array],color=[...geometry.attributes.color.array]
    const uv=Array(position.length/3*2).fill(.006)
    const count=evergreen?33:palm?16:26
    for(let j=0;j<count;j++){
      const t=j/count,angle=j*2.4+rand(-.18,.18),dx=cos(angle),dz=sin(angle)
      const height=palm?.79+.045*t:evergreen?.32+.595*t:.41+.431*t
      const length=rand(.77,1.16)*(palm?.58-.18*t:evergreen?.37-.275*t:.49-.23*t*t)
      const arch=palm?.138:evergreen?.058:.092
      const slope=rand(-.051,.051)+(palm?-.31+.57*t:evergreen?-.115+.151*t:.023+.11*t)
      const breadth=rand(.85,1.11)*(palm?.112:evergreen?.159-.101*t:.219-.068*t)
      const shade=rand(.74,1.09)*(.62+.65*t)
      function vertex(d,s){
        const side=s*breadth*(d===.5?1:.74)
        position.push((palm?.043:-.012)+dx*d*length+dz*side,height+slope*d+4*arch*d*(1-d)-abs(side)*.51,dz*d*length-dx*side)
        const light=shade*(.48+.73*d)
        color.push(light,light,light)
        uv.push((idx+.5+s*.49)/3,.01+.98*d)
      }
      for(const d of [0,.5])for(const s of [-1,0]){
        vertex(d,s);vertex(d+.5,s);vertex(d+.5,s+1)
        vertex(d,s);vertex(d+.5,s+1);vertex(d,s+1)
      }
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.deleteAttribute('normal')
    geometry.computeVertexNormals()
    const normals=geometry.attributes.normal
    for(let i=0;i<normals.count;i++){
      if(uv[2*i]===.006)continue
      const target=normal.set(position[i*3],palm?.34:.22,position[i*3+2]).normalize()
      point.fromBufferAttribute(normals,i)
      if(point.y<0)target.negate()
      point.lerp(target,palm?.39:.73).normalize()
      normals.setXYZ(i,point.x,point.y,point.z)
    }
  }
  fronds.fillStyle='#ffffff';fronds.fillRect(0,376,12,8)
  const spray=new T.CanvasTexture(branchSheet)
  spray.colorSpace=T.SRGBColorSpace;spray.anisotropy=2
  const foliage=new T.MeshStandardMaterial({map:spray,vertexColors:true,alphaTest:.26,side:T.DoubleSide,roughness:.92})
  foliage.onBeforeCompile=shader=>{
    shader.uniforms.windTime=breeze
    shader.vertexShader='uniform float windTime; varying vec3 barkPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbarkPoint=position; float gust=windTime*1.8+dot(instanceMatrix[3].xz,vec2(.25,-.08));'+
      'transformed.x+=.018*position.y*position.y*(sin(gust)+.35*sin(gust*2.3+position.z*5.));')
    shader.fragmentShader='varying vec3 barkPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      if(vMapUv.x<.009&&vMapUv.y<.009){
        float cut=barkPoint.y*17.+barkPoint.z*4.+barkPoint.x*2.;
        float scar=1.-smoothstep(.015,.17,abs(fract(cut)-.5));
        float grain=sin(barkPoint.x*217.+barkPoint.z*132.+sin(cut*1.9));
        float light=.47+.53*smoothstep(.01,.51,barkPoint.y);
        diffuseColor=vec4(vec3(light*(.92+.15*grain-.34*scar)),1.);
      }
    `)
  }
  for(const name of crowns){
    const pine=name==='Fir',palm=name==='Fan palm'
    template('Distant '+name,(box,rock,post)=>{
      const low=polar?0x4c6361:pine?0x244435:palm?0x315630:0x354e26
      const high=polar?0xc0d2d4:pine?0x547740:palm?0x709947:0x739143
      if(pine){
        post(low,0,.42,0,.37,.55,.27,7)
        post(high,0,.72,0,.26,.54,.026,7)
      }else{
        rock(low,0,.52,0,.385,.25,.37,.04,.15)
        for(let i=0;i<3;i++){
          const angle=i*2.4
          rock(i===2?low:high,cos(angle)*.223,.71+.051*i,sin(angle)*.216,palm?.352:.316,palm?.127:.208,.233,.16,angle)
        }
      }
    })
  }
  template('Rushes',(box,rock,post)=>{
    for(let i=0;i<8;i++)box(i%3?0x7a8b44:0xb8a453,cos(i*2.4)*.23,.37,sin(i*2.4)*.23,.06,.6+i*.05,.045,.25*sin(i),i)
  })
  template('Saguaro',(box,rock,post)=>{
    post(0x6d863f,0,.43,0,.083,.96,.86,7)
    for(const side of [-1,1]){
      box(0x4c773e,.093*side,.38,0,.2,.11,.12)
      post(0x618445,.18*side,.53+.067*side,0,.059,.41+.13*side,.77,6)
    }
  })
  const stone=id==='caldera'?0x49403e:arid?0x986348:polar?0x646e7f:0x766c5c
  template('Escarpment',(box,rock,post)=>{
    const cap=polar?0xd5e3e6:id==='caldera'?0x68605b:arid?0xc48f65:0x908971
    for(let i=0;i<6;i++){
      const t=i*2.4,r=i?.32:0,h=i?.35+.18*cos(i):.82,w=i?.21:.325,x=cos(t)*r,z=sin(t)*r
      post(stone,x,h*.5-.28,z,w,h+.64,.76,7,.15*sin(i),t)
      rock(cap,x+.026,h-.03,z,w*.97,.185,w*.83,.24*sin(i),t)
      rock(stone,x-.074,h*.54,z+.04,w*.98,h*.57,w*.9,.19*cos(i),t)
      rock(i%2?stone:cap,x*1.25,.02,z*1.21,w*.91,.116,w*.74,.27,t)
    }
  })
  const wall=templates.get('Escarpment')
  const wallPositions=wall.attributes.position,wallColors=wall.attributes.color
  for(let i=0;i<wallPositions.count;i++){
    const x=wallPositions.getX(i),y=wallPositions.getY(i),z=wallPositions.getZ(i)
    const fault=nois(x*5.4+y*2.9,z*5.4-y*3.2),split=nois(x*11+y*2,z*9)
    wallPositions.setXYZ(i,x+.052*fault,y+.073*split-.06*abs(fault),z+.056*split)
    const light=(.56+.54*clamp(y*2.7))*(1+.18*fault)
    wallColors.setXYZ(i,wallColors.getX(i)*light,wallColors.getY(i)*light,wallColors.getZ(i)*light)
  }
  wall.computeVertexNormals()
  template('Rubble',(box,rock)=>{
    for(let i=0;i<7;i++)rock(i%2?stone:0x978677,cos(i*2.4)*.36,.09,sin(i*2.4)*.31,.17,.11+.033*i,.19,.45,i)
    box(0xbbad92,-.17,.245,0,.58,.62,.16)
    box(0x715346,.18,.074,.17,.25,.16,.46,.18,.6)
  })
  template('Ice needle',(box,rock,post)=>{
    for(let i=0;i<3;i++)post(i%2?0x91c1d5:0xb5dfeb,.19*i,.36-i*.1,0,.23,.94-i*.2,.03,5,.3-i*.42)
  })
  const rust=0xb45c31,cream=0xc9c0ac,steel=0x465362,dark=0x263842,gold=0xe69a38,glass=0x436372
  template('Arcade',(box,rock,post)=>{
    box(steel,0,.08,0,.84,.58,.83)
    box(glass,0,.92,0,.72,1.38,.64)
    for(const side of [-1,1]){
      box(cream,.327*side,.95,0,.08,1.48,.689)
      box(cream,.222*side,.95,0,.027,1.4,.67)
    }
    for(let i=0;i<8;i++)box(i===7?cream:steel,0,.36+i*.18,0,.76,.045,.67)
    box(dark,.014,1.677,0,.47,.139,.414)
    box(gold,.013,1.747,.18,.45,.029,.056)
    post(steel,-.11,1.85,0,.01,.37,.64,5)
  })
  template('Atrium',(box,rock,post)=>{
    box(dark,0,.09,0,.92,.48,.83)
    for(const side of [-1,1]){
      box(0x957565,side*.33,.63,.02,.222,.84,.78)
      box(cream,side*.33,1.072,.02,.259,.047,.83)
      for(let i=0;i<3;i++)box(0x373b43,side*.33,.45+.22*i,.42,.172,.084,.032)
      box(0x6b8f9b,side*.116,.86,0,.263,.048,.73,0,0,-.32*side)
    }
    box(steel,0,.45,0,.434,.62,.762)
    for(let i=0;i<5;i++)box(dark,0,.909,-.33+i*.16,.422,.017,.032)
    post(0x737874,-.33,1.13,.21,.086,.104)
    post(dark,-.33,1.186,.21,.064,.015)
  })
  template('Observatory',(box,rock,post)=>{
    box(steel,0,.08,0,.88,.55,.86)
    post(0x3a585c,0,.97,0,.357,1.4,1,10)
    for(let i=0;i<6;i++)post(i===5?cream:0x817f77,0,.48+.244*i,0,.371,.054,1,10)
    box(0x877568,.26,.72,.13,.17,1.12,.4)
    post(steel,0,1.75,0,.245,.098,.91)
    post(0x7e9a9b,0,1.86,0,.204,.147,.57)
  })
  template('Tank farm',(box,rock,post)=>{
    box(steel,0,.06,0,.87,.48,.89)
    for(const side of [-1,1]){
      post(cream,side*.202,.56,0,.19,.69)
      post(rust,side*.202,.81,0,.195,.094)
      post(steel,side*.202,.94,0,.2,.11,.43)
      box(gold,side*.202,.59,.2,.039,.59,.035)
    }
    box(dark,0,.43,-.29,.74,.13,.083)
    post(rust,-.31,.88,-.27,.08,1.38,.65)
    post(cream,-.31,1.42,-.27,.065,.08)
    post(dark,-.31,1.57,-.27,.062,.06)
  })
  template('Quayside',(box,rock,post)=>{
    box(steel,0,.012,0,.86,.32,.91)
    for(let i=0;i<3;i++){
      box([rust,cream,glass][i],-.26+i*.26,.27,.14,.24,.21,.49)
      for(let j=0;j<6;j++)box(steel,-.26+i*.26,.38,-.08+j*.075,.23,.012,.015)
    }
    for(const side of [-1,1])box(gold,side*.27,.51,-.2,.059,.91,.06,.1*side)
    box(gold,0,.92,-.2,.63,.069,.1)
    box(steel,0,.96,0,.055,.055,.91)
    box(dark,0,.84,.4,.018,.24,.018)
  })
  template('Mill',(box,rock,post)=>{
    box(cream,0,.12,.03,.85,.62,.57)
    for(const side of [-1,1])box(rust,0,.52,.03+.15*side,.91,.048,.38,0,0,.56*side)
    box(dark,0,.2,.326,.28,.38,.021)
    post(steel,-.32,.47,-.32,.137,1.07)
    post(cream,-.32,1.03,-.32,.15,.128,.14)
  })
  template('Beacon',(box,rock,post)=>{
    post(steel,0,.22,0,.294,.63,.78)
    post(cream,0,.69,0,.17,1.09,.69)
    post(rust,0,.83,0,.154,.19)
    post(steel,0,1.22,0,.21,.093)
    post(gold,0,1.36,0,.118,.18)
    post(rust,0,1.52,0,.17,.156,.2)
  })
  template('Span',(box,rock,post)=>{
    box(steel,0,.12,0,.96,.21,.088)
    for(const side of [-1,1]){
      box(cream,side*.46,.04,0,.082,.49,.16)
      box(gold,side*.46,.297,0,.091,.055,.17)
    }
    box(0x9b8660,0,.23,0,.902,.031,.092)
  })
  template('Substation',(box,rock,post)=>{
    box(steel,0,.13,0,.98,.46,.82)
    for(const side of [-1,1]){
      post(cream,.28*side,.63,0,.159,.68)
      for(let i=0;i<3;i++)post(gold,.28*side,.58+i*.12,0,.18,.036)
    }
    box(dark,0,.98,0,.79,.065,.06)
  })
  template('Service bay',(box,rock)=>{
    box(steel,0,.13,0,.98,.48,.79)
    for(const side of [-1,1])box(cream,.37*side,.59,0,.15,.56,.72)
    box(0x429d91,0,.87,0,1,.139,.85)
    box(cream,0,.95,0,.46,.03,.13)
    box(cream,0,.95,0,.13,.03,.46)
  })
  const sectors=new Map(),bins=new Map(),destructibles=[],changes=new Set(),treeBatches=[]
  const props=new WeakMap()
  function dirtyProp(prop){
    const entry=props.get(prop)
    if(entry)changes.add(entry)
  }
  const bin=(x,z)=>floor(x/16)+512*floor(z/16)
  let largest=0
  function place(name,x,z,width,height=width,rotation=0,felled=false){
    const span=cell*(id==='canopy'?14:28)
    const sector=name+':'+(floor(x/span)+512*floor(z/span))
    if(!sectors.has(sector))sectors.set(sector,{name,items:[]})
    const items=sectors.get(sector).items
    const entry={x,z,y:bedHeight(x,z),width,height,rotation,brightness:rand(.73,1.18),index:items.length}
    items.push(entry)
    if(!felled)return
    const pivot=new T.Object3D()
    pivot.name=name
    pivot.position.set(x,entry.y,z)
    const prop={x,z,r:min(1.6,width*.19),group:pivot,age:null}
    largest=max(largest,prop.r)
    destructibles.push(prop)
    if(!bins.has(bin(x,z)))bins.set(bin(x,z),[])
    bins.get(bin(x,z)).push(prop)
    entry.prop=prop
    entry.visible=true;entry.angle=0;entry.scale=1
    props.set(prop,entry)
  }
  function nearby(x,z,r){
    const reach=r+largest,hits=[]
    for(let u=floor((x-reach)/16);u<=floor((x+reach)/16);u++)
      for(let v=floor((z-reach)/16);v<=floor((z+reach)/16);v++)
        for(const item of bins.get(u+512*v)||[])if((item.x-x)**2+(item.z-z)**2<(r+item.r)**2)hits.push(item)
    return hits
  }
  const bases=[{x:-baseX,z:baseZ},{x:baseX,z:-baseZ}]
  const reserved=(x,z)=>bases.some(p=>(p.x-x)**2+(p.z-z)**2<41**2)||relays.some(p=>(p.x-x)**2+(p.z-z)**2<9**2)
  const tropical=!polar&&['canopy','oasis','isles','coast'].includes(id)
  state=spec.seed^0x2e9032c
  for(let row=margin;row<rows+margin;row++)for(let col=margin;col<cols+margin;col++){
    const {x,z,kind}=tile(col,row)
    if(kind==='bridge'){
      for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
        const edge=tile(col+dx,row+dz)
        if(!edge.water&&!edge.lava&&edge.kind!=='ice')continue
        const linked=[[dx,dz],[dz,dx],[-dz,-dx]].some(([u,v])=>{
          const bank=tile(col+dx+u,row+dz+v)
          return bank.water||bank.lava||bank.kind==='ice'
        })
        if(linked){
          place('Span',x+dx*.46*cell,z+dz*.46*cell,cell,min(3,cell*.42),dx?PI/2:0)
        }else{
          // Keep later prop indices stable when omitting a railing's brightness sample.
          random()
        }
      }
      continue
    }
    if(kind==='road'||reserved(x,z))continue
    if(kind==='cliff'){
      const district=urban||(id==='continent'&&x*x+z*z<(18*cell)**2)
      const shore=id==='coast'
      if(district||shore){
        const building=shore?(random()<.12?'Beacon':'Quayside'):id==='works'?'Tank farm':
          random()<.22?'Atrium':random()<.16?'Observatory':'Arcade'
        const core=[[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dz])=>tile(col+dx,row+dz).kind==='cliff')
        const high=rand(.45,.83)*(core?1.42:.75)
        place(building,x,z,cell*rand(.71,1),min(10,cell*high),floor(rand(0,4))*PI/2)
      }else{
        const mill=id==='heartland'&&random()<.09
        const glacier=polar&&random()<.15
        place(mill?'Mill':glacier?'Ice needle':'Escarpment',x,z,cell*rand(.79,1.1),cell*rand(.39,.87),rand(0,turn))
      }
      continue
    }
    if(kind==='forest'){
      const count=max(1,floor(cell*.4*rand(.6,1.45)))
      for(let i=0;i<count;i++){
        const angle=i*2.4+random(),radius=cell*(count===1?.17:.33)
        const u=x+cos(angle)*radius,v=z+sin(angle)*radius
        const tree=tropical?(random()<.68?'Fan palm':'Alder'):(polar||id==='continent'&&x*z<0||random()<.34?'Fir':'Alder')
        const size=rand(.49,.91)*min(7,cell)
        place(tree,u,v,size,size,rand(0,turn),true)
      }
    }else if(kind==='mud'&&random()<.42){
      place('Rushes',x,z,1.8,1.35,rand(0,turn),true)
    }else if(kind==='ruins'&&random()<.34){
      place('Rubble',x,z,min(4,cell*.68),rand(1.3,2.6),rand(0,turn),true)
    }else if(kind==='sand'&&arid&&id!=='caldera'&&random()<.061){
      place('Saguaro',x,z,rand(1.5,2.8),2.5,rand(0,turn),true)
    }else if(kind==='water'&&polar&&random()<.09){
      place('Ice needle',x,z,2.2,rand(1.3,4.5),rand(0,turn))
    }
  }
  for(const site of relays){
    const building=site.kind==='power'?'Substation':site.kind==='repair'?'Service bay':'Quayside'
    place(building,site.x,site.z-2.15,2.65,2.25)
  }
  const shade=new T.Color(),size=new T.Vector3(),base=new T.Vector3()
  function transform(item){
    const {x,y,z,width,height,rotation,index,batch}=item
    const factor=item.prop?(item.visible?item.scale:0):1
    orientation.setFromEuler(spin.set(0,rotation,item.angle||0,'ZXY'))
    local.compose(base.set(x,y,z),orientation,size.set(width*factor,height*factor,width*factor))
    batch.setMatrixAt(index,local)
  }
  for(const {name,items} of sectors.values()){
    const mesh=new T.InstancedMesh(templates.get(name),name==='Escarpment'?mountain:solid,items.length)
    if(crowns.includes(name)){treeBatches.push(mesh);mesh.material=foliage}
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true
    if(items[0].prop)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for(const item of items){
      item.batch=mesh
      transform(item)
      shade.setScalar(item.brightness)
      if(crowns.includes(name)){
        const age=nois(item.x*.043,item.z*.043)+.67*nois(item.x*.61,item.z*.78)
        const tone=clamp(.51+.43*age)
        shade.r*=.68+.62*tone
        shade.g*=.84+.21*tone
        shade.b*=1.12-.38*tone
      }
      mesh.setColorAt(item.index,shade)
    }
    group.add(mesh)
  }
  sectors.clear()
  const scarsMaterial=new T.MeshBasicMaterial({transparent:true,opacity:.81,vertexColors:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  const scars=new T.Mesh(new T.BufferGeometry(),scarsMaterial)
  scars.name='Ground scars';scars.visible=false;group.add(scars)
  let priorScars=''
  function drawScars(history){
    const key=history.map(p=>[p.x,p.z,p.r,p.level].join(',')).join('/')
    if(priorScars===key)return
    priorScars=key
    scars.visible=!!history.length
    const coords=[],colors=[],indices=[]
    for(const scar of history){
      if(wet(atlas.kind(scar.x,scar.z)))continue
      const start=coords.length/3
      for(let band=0;band<4;band++)for(let i=0;i<14;i++){
        const angle=i*turn/14,reach=scar.r*[0,.48,.8,1][band]*(1+.14*sin(17*i+scar.x))
        const x=scar.x+cos(angle)*reach,z=scar.z+sin(angle)*reach
        const light=[.042,.079,.14,.17][band]
        coords.push(x,elevation(x,z)+.038+(band===2?.053:0),z)
        colors.push(light,light*.77,light*.56,[.4+.19*scar.level,.65,.57,0][band])
        if(band){
          const a=start+14*band+i,b=start+14*band+(i+1)%14
          indices.push(a-14,b,a,a-14,b-14,b)
        }
      }
    }
    scars.geometry.dispose()
    const geo=scars.geometry=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,4))
    geo.setIndex(indices)
  }
  function updateWorld(sim,clock){
    breeze.value=clock
    drawScars(sim?.environment?.scars||[])
    for(const item of changes){
      const pivot=item.prop.group
      if(item.visible===pivot.visible&&item.angle===pivot.rotation.z&&item.scale===pivot.scale.x)continue
      item.visible=pivot.visible;item.angle=pivot.rotation.z;item.scale=pivot.scale.x
      transform(item)
      item.batch.instanceMatrix.needsUpdate=true
    }
    changes.clear()
  }
  function drawTerrain(context){
    const w=context.canvas.width,h=context.canvas.height
    context.save()
    context.drawImage(canvas,margin*stride,margin*stride,cols*stride,rows*stride,0,0,w,h)
    context.fillStyle='#0817226e';context.fillRect(0,0,w,h)
    context.restore()
  }
  const groundCover=raw&&window.makeGroundCover?.(T,{group,theme,terrainHeight:elevation,breeze,nois,mapSeed:spec.seed,
    halfX,halfZ,width,height,pixels,relays,canvas,traffic:mask,atlas})
  solid.addEventListener('dispose',()=>{
    for(const geometry of templates.values())geometry.dispose()
    spray.dispose();foliage.dispose()
  })
  let distant=false
  function vegetation(x,z,zoom,units,visible,elapsed){
    if(distant!==(zoom>140)){
      distant=zoom>140
      for(const mesh of treeBatches){
        mesh.geometry=templates.get(distant?'Distant '+mesh.name:mesh.name)
        mesh.material=distant?solid:foliage
      }
    }
    groundCover?.(x,z,zoom,units,visible,elapsed)
  }
  return {atlas,group,obstacles,relays,groundColor,destructibles,drawTerrain,nearby,breeze,vegetation,
    elevation,hardstand:floorMat.userData.hardstand,updateWorld,dirtyProp}
}
