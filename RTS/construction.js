'use strict'

window.createConstruction=function(T,body,size){
  const group=new T.Group(),cut=new T.Plane(new T.Vector3(0,-1,0),0)
  group.name='Mobile fabrication rig'
  const originals=[],copies=new Map()
  function clipping(source){
    if(copies.has(source))return copies.get(source)
    const mat=source.clone()
    mat.clippingPlanes=[cut]
    mat.clipShadows=true
    mat.side=T.DoubleSide
    mat.onBeforeCompile=function(shader,renderer){
      source.onBeforeCompile.call(this,shader,renderer)
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        #if NUM_CLIPPING_PLANES > 0
          float seamDepth = clippingPlanes[0].w - dot(vClipPosition,clippingPlanes[0].xyz);
          totalEmissiveRadiance += vec3(1.65,.47,.054)*(1.-smoothstep(.004,.039,seamDepth))*smoothstep(.001,.018,fwidth(seamDepth));
        #endif
      `)
    }
    mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'-fabrication'
    copies.set(source,mat)
    return mat
  }
  body.traverse(node=>{
    if(!node.isMesh)return
    const material=node.material
    originals.push([node,material])
    node.material=Array.isArray(material)?material.map(clipping):clipping(material)
  })

  const {sin,cos,PI,min,max,floor}=Math
  const clamp=t=>min(1,max(0,t))
  function smooth(t){t=clamp(t);return t*t*(3-2*t)}
  const sides=[-1,1],w=size.x/2+.31,d=size.z/2+.31,h=size.y
  const steel=0x687680,dark=0x242d34,iron=0x414b53,safety=0xef982b,pale=0xb9c4bf
  const box=new T.BoxGeometry(),axis=new T.Vector3(1,0,0),tmp=new T.Object3D()
  const frame=[],hot=[],parts=[]
  function section(){
    const part=new T.Object3D()
    parts.push(part)
    return part
  }
  function block(part,color,x,y,z,sx,sy,sz,angle=0,light=false){
    tmp.position.set(x,y,z);tmp.rotation.set(0,angle,0);tmp.scale.set(sx,sy,sz)
    tmp.updateMatrix()
    ;(light?hot:frame).push({part,color,local:tmp.matrix.clone()})
  }
  function strut(part,color,a,b,r){
    const v=new T.Vector3(...a),end=new T.Vector3(...b)
    tmp.position.lerpVectors(v,end,.5)
    tmp.scale.set(v.distanceTo(end),r,r)
    tmp.quaternion.setFromUnitVectors(axis,end.sub(v).normalize())
    tmp.updateMatrix()
    frame.push({part,color,local:tmp.matrix.clone()})
  }
  const pad=section(),towers=section(),rails=section(),bridge=section()
  const heads=[section(),section()]
  const nx=Math.ceil(w*1.23),nz=Math.ceil(d*1.23)
  const dx=(2*w-.28)/nx,dz=(2*d-.28)/nz
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    block(pad,(i+j)%3?iron:steel,(i+.5-nx*.5)*dx,0,(j+.5-nz*.5)*dz,dx-.04,.1,dz-.04)
  }
  for(const s of sides){
    block(pad,dark,0,.06,s*d,2*w,.15,.2)
    block(pad,dark,s*w,.06,0,.2,.15,2*d)
    block(pad,steel,s*w,.15,0,.09,.055,2*d)
    block(rails,dark,s*w,0,0,.18,.22,2*d+.34)
    block(rails,pale,s*w,.13,0,.075,.045,2*d)
    block(rails,safety,s*(w+.102),.015,0,.044,.122,2*d)
    for(let i=-3;i<=3;i++)block(pad,safety,i*.24,.141,s*d,.125,.016,.183,.48)
    for(const t of sides){
      const x=w*s,z=d*t
      block(pad,dark,x,.1,z,.61,.19,.61)
      block(pad,safety,x,.24,z,.39,.16,.39)
      block(rails,safety,x,.07,z,.43,.43,.43)
      block(rails,dark,x,.302,z,.35,.05,.35)
      block(rails,0xffb448,x,.384,z,.154,.128,.154,0,true)
      for(const edge of sides)block(towers,steel,x+edge*.112,.5,z,.085,1,.155)
      block(towers,dark,x,.5,z+.08*t,.18,1,.08)
      for(let j=0;j<6;j++){
        const hand=j%2?1:-1
        strut(towers,j%3?steel:safety,[x-hand*.12,j/6,z],[x+hand*.12,(j+1)/6,z],.052)
      }
      block(bridge,iron,x,.02,t*.135,.44,.36,.344)
      block(bridge,safety,x,.235,t*.135,.48,.119,.344)
    }
    block(bridge,safety,0,.155,s*.12,2*w,.088,.081)
    block(bridge,steel,0,-.136,s*.12,2*w,.073,.081)
    const bays=Math.ceil(2*w/.46)
    for(let j=0;j<bays;j++){
      const sign=j%2?1:-1
      strut(bridge,iron,[w*(2*j/bays-1),.15*sign,s*.12],[w*(2*(j+1)/bays-1),-.15*sign,s*.12],.044)
    }
    const head=heads[(s+1)/2]
    block(head,dark,0,.036,0,.55,.42,.48)
    block(head,safety,0,.277,0,.49,.12,.418)
    block(head,iron,0,.35,0,.31,.043,.269)
    for(let i=-1;i<=1;i++)block(head,steel,i*.085,.382,0,.035,.025,.197)
    strut(head,steel,[0,-.08,.12],[0,-.46,.46],.17)
    strut(head,safety,[0,-.46,.46],[0,-.76,.46],.127)
    block(head,dark,0,-.772,.46,.19,.125,.19)
    block(head,0x98edff,0,-.892,.46,.064,.14,.064,0,true)
  }
  const sparkCount=32
  const frameMat=new T.MeshStandardMaterial({metalness:.48,roughness:.56})
  const hotMat=new T.MeshBasicMaterial({toneMapped:false})
  function batch(entries,material,extra=0){
    const mesh=new T.InstancedMesh(box,material,entries.length+extra)
    mesh.castShadow=mesh.receiveShadow=material===frameMat
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    const color=new T.Color()
    entries.forEach((item,i)=>mesh.setColorAt(i,color.setHex(item.color)))
    for(let i=0;i<extra;i++)mesh.setColorAt(entries.length+i,color.setHex(i%3?0xffba55:0xfff1b3))
    group.add(mesh)
    return mesh
  }
  const rig=batch(frame,frameMat),lights=batch(hot,hotMat,sparkCount)
  const matrix=new T.Matrix4()
  function stamp(mesh,entries){
    for(let i=0;i<entries.length;i++){
      const item=entries[i]
      mesh.setMatrixAt(i,matrix.multiplyMatrices(item.part.matrix,item.local))
    }
    mesh.instanceMatrix.needsUpdate=true
  }

  const sheet=new T.PlaneGeometry()
  function plume(count,glow){
    const shader=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending,
      vertexShader:`
        varying vec2 radial;
        varying float alpha;
        void main(){
          radial=uv*2.-1.;
          alpha=instanceMatrix[2].z;
          vec4 center=modelViewMatrix*instanceMatrix[3];
          center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        varying vec2 radial;
        varying float alpha;
        void main(){
          float f=max(0.,1.-dot(radial,radial));
          ${glow?
            'gl_FragColor=vec4(.24,.78,1.,alpha*(.65*pow(f,5.)+1.6*pow(f,36.)));':
            'gl_FragColor=vec4(.53,.42,.32,alpha*f*f);'}
          #include <colorspace_fragment>
        }`
    })
    const sprites=new T.InstancedMesh(sheet,shader,count)
    sprites.instanceMatrix.setUsage(T.DynamicDrawUsage)
    sprites.frustumCulled=false
    sprites.renderOrder=glow?6:5
    group.add(sprites)
    return sprites
  }
  const arcs=plume(4,true),dust=plume(20,false)
  function puff(mesh,i,x,y,z,width,height,opacity){
    mesh.setMatrixAt(i,matrix.makeScale(width,height,opacity).setPosition(x,y,z))
  }
  let disposed=false
  function update(progress,time,ground=0){
    if(disposed)return
    const stage=clamp((progress-.045)/.84),height=h*stage
    cut.constant=ground+height+(stage===1?.1:0)
    const travel=smooth((progress-.873)/.057),lower=smooth((progress-.93)/.056)
    const fade=smooth(progress/.038)*(1-travel)
    const lift=(height+1.04)*(1-lower)*(.85+.15*smooth(progress/.055))
    pad.position.y=-.66*smooth((progress-.971)/.029)
    towers.scale.y=max(.001,lift)
    rails.position.y=lift+pad.position.y
    const sweep=sin(time*1.44)*d*.61
    bridge.position.set(0,rails.position.y+.16,sweep*(1-travel)-(d+.246)*travel)
    for(let i=0;i<2;i++){
      const head=heads[i],pulse=.8+.17*sin(time*75+i*9)+.09*cos(time*111+i)
      head.position.copy(bridge.position)
      head.position.x=(2*i-1)*((.44+.32*sin(time*3.82+i*1.72))*(1-travel)+.81*travel)*w
      const x=head.position.x,y=head.position.y-.972,z=head.position.z+.46
      puff(arcs,2*i,x,y,z,2.4,2.4,fade*pulse)
      puff(arcs,2*i+1,x,y,z,2.8,.21,fade*pulse)
      for(let j=i;j<sparkCount;j+=2){
        const t=(time*(2.2+j%4*.21)+j*.618)%1,a=j*2.4+floor(time*2)*.52
        const r=t*(.41+.58*(j%7)/6),length=(1-t)*fade
        tmp.position.set(x+cos(a)*r,y+t*(.83+(j%6)*.18-2*t),z+sin(a)*r)
        tmp.rotation.set(0,-a,.83-2.1*t)
        tmp.scale.set(.21*length,.043*length,.043*length)
        tmp.updateMatrix()
        lights.setMatrixAt(hot.length+j,tmp.matrix)
      }
    }
    for(let j=0;j<dust.count;j++){
      const t=(time*.75+j*.618)%1,a=j*2.4,span=1.1+t*2.9
      const density=.22+.42*(1-smooth(progress/.22))+.31*lower
      puff(dust,j,cos(a)*(w+t*.8),.17+t*.95,sin(a)*(d+t*.8),span,span*.79,sin(t*PI)*density*(1-smooth((progress-.965)/.035)))
    }
    dust.instanceMatrix.needsUpdate=arcs.instanceMatrix.needsUpdate=true
    for(const part of parts)part.updateMatrix()
    stamp(rig,frame);stamp(lights,hot)
    group.visible=progress<1
  }
  function dispose(){
    if(disposed)return
    disposed=true
    for(const [node,material] of originals)node.material=material
    for(const mat of copies.values())mat.dispose()
    for(const mesh of [rig,lights,arcs,dust]){
      mesh.dispose()
      mesh.material.dispose()
    }
    box.dispose();sheet.dispose()
    group.clear()
  }
  update(0,0)
  return {group,update,dispose}
}
