'use strict'
window.makeGroundCover=function(T,field){
  const {group,theme,terrainHeight,breeze,nois,mapSeed,halfX,halfZ,width,height,pixels,relays,canvas}=field
  const dry=theme==='desert',frost=theme==='snow'
  const {cos,sin,floor,min,max,sqrt}=Math
  const clamp=v=>min(1,max(0,v))
  const source=document.createElement('canvas')
  source.width=width/2;source.height=height/2
  const context=source.getContext('2d',{willReadFrequently:true})
  context.drawImage(canvas,0,0,width/2,height/2)
  const mask=context.getImageData(0,0,width/2,height/2).data
  let habitats,waterMask
  if(field.traffic){
    context.drawImage(field.traffic,0,0,width/2,height/2)
    const road=context.getImageData(0,0,width/2,height/2).data
    waterMask=road
    if(!field.atlas)habitats=road
    for(let i=0;i<road.length;i+=4){
      mask[i+3]=field.atlas?max(road[i],road[i+1],road[i+2]):max(road[i],road[i+2]>126?255:0)
    }
  }else{
    for(let i=3;i<mask.length;i+=4)mask[i]=0
  }
  const atlas=field.atlas
  let shoulders
  if(atlas?.roads&&!['city','works'].includes(atlas.spec.layout)&&!atlas.spec.edits?.length){
    context.fillStyle='#000'
    context.fillRect(0,0,source.width,source.height)
    context.translate(width*.25,height*.25)
    context.scale(pixels*.5,pixels*.5)
    context.lineJoin=context.lineCap='round'
    context.beginPath()
    for(const line of atlas.roads){
      context.moveTo(line[0].x,line[0].z)
      for(const point of line)context.lineTo(point.x,point.z)
    }
    for(const [size,shade] of [[13,'#444'],[9,'#999'],[7,'#fff']]){
      context.lineWidth=size;context.strokeStyle=shade;context.stroke()
    }
    shoulders=context.getImageData(0,0,source.width,source.height).data
  }
  source.width=source.height=1
  let seed=51521
  function roll(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  function tussock(){
    const position=[],hue=[],normals=[]
    const indices=[]
    for(let i=0;i<15;i++){
      const azimuth=i*2.4+roll()*.91,dx=cos(azimuth),dz=sin(azimuth)
      const s=sqrt(roll()),width=.028+roll()*.037
      const length=(.67+roll()*.57)*(1.21-.49*s)
      const curl=(.16+.73*s*s)*(.54+roll()*.54)
      const base=.31*s
      const bright=.85+roll()*.41
      const blade=new T.Color(roll()<.13?0xf5d49b:i%3?0xf6ffed:0xd9efda)
      const drift=.22*sin(i*4.783)
      function point(offset,y,w,lum){
        const cross=w*width+drift*y*y
        position.push((base+offset)*dx+dz*cross,y*length,(base+offset)*dz-dx*cross)
        hue.push(bright*lum*blade.r,bright*lum*blade.g,bright*lum*blade.b)
        normals.push(dx*.58,.81,dz*.58)
      }
      const start=position.length/3
      for(const sign of [-1,1])point(0,-.11,sign,.56)
      for(const sign of [-1,1])point(curl*.23,.57,.54*sign,.97)
      point(curl,1-.18*curl,0,1.12)
      indices.push(start,start+2,start+1,start+2,start+3,start+1,start+2,start+4,start+3)
    }
    const mesh=new T.BufferGeometry()
    mesh.setIndex(indices)
    mesh.setAttribute('position',new T.Float32BufferAttribute(position,3))
    mesh.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    mesh.setAttribute('color',new T.Float32BufferAttribute(hue,3))
    return mesh
  }
  const view={value:new T.Vector3()}
  const clearance=new Uint8Array(128*128)
  const occupancy=new T.DataTexture(clearance,128,128,T.RedFormat)
  occupancy.magFilter=occupancy.minFilter=T.LinearFilter
  const center=new T.Vector2()
  function trackUnits(x,z,units,visible){
    center.set(x,z)
    clearance.fill(0)
    for(const unit of units){
      if(unit.building||unit.air||unit.hp<=0||!(visible?visible(unit):!unit.team))continue
      const u=unit.x-x+63.5,v=unit.z-z+63.5
      if(u<0||v<0||u>127||v>127)continue
      const radius=(unit.r||.45)+.85
      for(let j=floor(v-radius);j<=v+radius;j++){
        for(let i=floor(u-radius);i<=u+radius;i++){
          if(i<0||j<0||i>127||j>127)continue
          const cover=clamp((radius-sqrt((i-u)**2+(j-v)**2))*.72)
          const idx=j*128+i
          clearance[idx]=max(clearance[idx],cover*255)
        }
      }
    }
    occupancy.needsUpdate=true
  }
  function makeBatch(geometry,capacity,distant,grass,shadow=false,large=false,map=null){
    const material=shadow?new T.MeshBasicMaterial({transparent:true,color:0x18170c,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1}):
      new T.MeshLambertMaterial({vertexColors:!!geometry.attributes.color,side:grass?T.DoubleSide:T.FrontSide,
        map,alphaTest:grass&&map?.32:0})
    material.onBeforeCompile=shader=>{
      shader.uniforms.understoryTime=breeze
      shader.uniforms.understoryView=view
      shader.uniforms.coverOccupancy={value:occupancy}
      shader.uniforms.coverOrigin={value:center}
      shader.vertexShader='uniform float understoryTime; uniform vec3 understoryView; uniform sampler2D coverOccupancy; uniform vec2 coverOrigin;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 center=instanceMatrix[3].xyz;
        float reach=distance(center.xz,understoryView.xy);
        float amount=1.-smoothstep(${large?'43.,53.':distant?'19.,26.':'8.,12.'},reach);
        amount*=1.-smoothstep(${large?'90.,128.':distant?'48.,78.':'19.,32.'},understoryView.z);
        ${grass&&!large?`transformed.y*=1.-.48*texture2D(coverOccupancy,.5+(center.xz-coverOrigin)/128.).r;`:''}
        ${grass?`
          float gust=understoryTime*1.7-.29*center.x+.09*center.z;
          float bend=max(position.y,0.);
          vec3 wind=vec3(.93,0.,-.34);
          transformed.xz+=(.08+.084*sin(gust)+.038*sin(gust*2.9))*bend*bend*${large?'.32':'1.'}*
             vec2(dot(wind,instanceMatrix[0].xyz),dot(wind,instanceMatrix[2].xyz))/max(.01,length(instanceMatrix[0].xyz));
        `:''}
        transformed*=amount;
        `)
      if(grass)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal*=faceDirection;')
        .replace('#include <opaque_fragment>',`
          outgoingLight+=diffuseColor.rgb*${map?'.26':'.19'};
          ${map?'outgoingLight/=max(.55,diffuseColor.a);':''}
          #include <opaque_fragment>`)
      if(shadow){
        shader.vertexShader='varying vec2 patchUV;\n'+shader.vertexShader.replace('#include <uv_vertex>',
          '#include <uv_vertex>\npatchUV=uv-.5;')
        shader.fragmentShader='varying vec2 patchUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',
          'diffuseColor.a='+(large?'.38':'.13')+'*(1.-smoothstep(.02,.5,length(patchUV)));')
      }
    }
    material.customProgramCacheKey=()=>'ground-cover-'+grass+'-'+distant+'-'+shadow+'-'+large
    const batch=new T.InstancedMesh(geometry,material,capacity)
    batch.name=shadow?'Ground contact':grass?'Meadow stems':'Scree'
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.frustumCulled=false;batch.receiveShadow=!shadow
    if(large&&!shadow){
      batch.castShadow=true
      const depth=batch.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,
        alphaTest:material.alphaTest,side:material.side})
      depth.onBeforeCompile=material.onBeforeCompile
      depth.customProgramCacheKey=material.customProgramCacheKey
      material.addEventListener('dispose',()=>depth.dispose())
    }
    batch.count=0
    group.add(batch)
    return batch
  }
  function leafSheets(){
    const sheet=document.createElement('canvas')
    sheet.width=sheet.height=512
    const brush=sheet.getContext('2d')
    brush.lineCap='round'
    function stem(x,z,u,v,w,color){
      brush.beginPath();brush.moveTo(x,z);brush.lineTo(u,v)
      brush.lineWidth=w;brush.strokeStyle=color;brush.stroke()
    }
    function leaf(x,z,angle,len,span,color){
      brush.beginPath()
      brush.ellipse(x,z,len,span,angle,0,6.284)
      brush.fillStyle=color;brush.fill()
    }
    for(let quadrant=0;quadrant<3;quadrant++){
      brush.save()
      brush.translate((quadrant%2)*256,floor(quadrant/2)*256)
      brush.beginPath();brush.rect(4,4,248,248);brush.clip()
      const fern=quadrant===1,flower=quadrant===2
      for(let i=0;i<(fern?1:8);i++){
        const x=fern?128:34+roll()*188
        const z=fern?14:20+Math.abs(x-128)*.72+roll()*59
        stem(128,256,x,z,fern?3:2.7,'#9a906e')
        for(let step=0;step<(fern?14:7);step++){
          const t=.12+(fern?.061:.136)*step
          const len=fern?11+39*sin(t*3.15):8+roll()*13
          const alongX=128+(x-128)*t,alongZ=256+(z-256)*t
          for(const sign of [-1,1]){
            const angle=.29+roll()*.59
            const bright=151+46*t+58*roll()
            const tone='rgb('+bright+','+(bright*1.025)+','+(bright*.89)+')'
            const a=alongX+sign*len*cos(angle),b=alongZ-len*sin(angle)
            const half=fern?3.9:len*(dry?.19:.41)
            leaf(a,b,-angle*sign,len,half,tone)
            stem(alongX,alongZ,a,b,1.3,'#eff9bd54')
          }
        }
        if(flower){
          for(let j=0;j<6;j++)leaf(x+cos(j*1.047)*10,z+sin(j*1.047)*10,j*1.047,11,7,'#ffdb81')
          leaf(x,z,0,7,7,'#e78537')
        }
      }
      brush.restore()
    }
    const texture=new T.CanvasTexture(sheet)
    texture.colorSpace=T.SRGBColorSpace
    return texture
  }
  function shrub(type){
    const vertices=[],normals=[],colors=[],uv=[],indices=[]
    const fern=type===1
    function card(angle,radius,y,width,span,rise,light){
      const dx=cos(angle),dz=sin(angle)
      const start=vertices.length/3
      const tilt=.54
      const curl=span*(.11+.15*cos(7*angle))
      const sweep=span*.17*sin(5*angle)
      const rows=2
      for(let row=0;row<=rows;row++){
        const t=row/rows
        const along=radius+t*span
        const shade=light*(.49+.77*t)
        for(const sign of [-1,1]){
          const side=sign*width+sweep*t*t
          const height=y+t*rise+4*curl*t*(1-t)+sign*width*sin(5*angle)*.44
          vertices.push(dx*along-dz*side,height,dz*along+dx*side)
          normals.push(dx*tilt-.25*dz*sign,.86,dz*tilt+.25*dx*sign)
          colors.push(shade,shade,shade)
          uv.push((type%2)*.5+.25+.245*sign,.5-floor(type/2)*.5+.49*t)
        }
        const a=start+row*2
        if(row<rows)indices.push(a,a+1,a+2,a+1,a+3,a+2)
      }
    }
    const count=fern?11:16
    for(let i=0;i<count;i++){
      const t=i/count,angle=i*2.4+roll()*.6
      const length=(.75+.49*roll())*(1-t*.52)
      const width=length*(fern?.24:.35+.13*roll())
      const rise=.24+t*.54+roll()*.36
      card(angle,.01,-.027,width,length*(1-t*.72),rise,(.7+.49*roll())*(.8+t*.38))
    }
    const geometry=new T.BufferGeometry()
    geometry.setIndex(indices)
    for(const [name,data,n] of [['position',vertices,3],['normal',normals,3],['color',colors,3],['uv',uv,2]])
      geometry.setAttribute(name,new T.Float32BufferAttribute(data,n))
    return geometry
  }
  function boulder(){
    const geometry=new T.IcosahedronGeometry(1,1)
    const points=geometry.attributes.position,colors=[],smooth=geometry.attributes.normal.clone()
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
      const cut=max(0,1-4.8*Math.abs(x+.42*z+.22*y-.18))
      const scale=1+.09*sin(13*x+11*z-5*y)+.065*cos(x*4+10*y)-.15*cut
      points.setXYZ(i,x*scale+y*.17,min(.78,y*scale)+.19*x+.12*z-.14*cut,z*scale)
      geometry.attributes.uv.setXY(i,.5+x*.33-y*.16,.5+z*.34+y*.15)
      const light=(.46+.73*clamp(y+.15))*(.72+.27*scale-.23*cut)
      colors.push(light,light,light)
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.computeVertexNormals()
    const surface=new T.Vector3(),round=new T.Vector3()
    for(let i=0;i<points.count;i++){
      surface.fromBufferAttribute(geometry.attributes.normal,i)
      round.fromBufferAttribute(smooth,i)
      surface.lerp(round,.65*clamp(surface.dot(round))).normalize()
      geometry.attributes.normal.setXYZ(i,surface.x,surface.y,surface.z)
    }
    return geometry
  }
  function stoneSurface(){
    const material=new Uint8Array(256*256*4)
    for(let j=0;j<256;j++)for(let i=0;i<256;i++){
      const index=(j*256+i)*4
      const veins=nois(i*.043,j*.032)*.5+nois(i*.096,j*.12)*.21
      const grain=nois(i*.32,j*.42)*22+roll()*49
      const light=177+veins*62+grain-41*max(0,1-Math.abs(veins)*18)
      const patina=clamp(veins*3-.45)*(frost?0:1)
      material[index]=min(255,light*(1-.24*patina))
      material[index+1]=min(255,light*(1-.16*patina))
      material[index+2]=min(255,light*(1-.37*patina))
      material[index+3]=255
    }
    const texture=new T.DataTexture(material,256,256)
    texture.colorSpace=T.SRGBColorSpace
    texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
    texture.generateMipmaps=true;texture.needsUpdate=true
    return texture
  }
  const tufts=tussock(),stone=new T.IcosahedronGeometry(1,0)
  const points=stone.attributes.position,profile=new T.Vector3()
  for(let i=0;i<points.count;i++){
    profile.fromBufferAttribute(points,i)
    const factor=1+.28*sin(7*profile.x+11*profile.z+3*profile.y)
    points.setXYZ(i,profile.x*factor,profile.y*factor+.06,profile.z*factor)
  }
  stone.computeVertexNormals()
  const meadow=makeBatch(tufts,dry||frost?4400:12000,true,true)
  const lawn=makeBatch(tufts,dry||frost?5200:13300,false,true)
  const gravel=makeBatch(stone,6600,true,false)
  const contactPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const longContact=makeBatch(contactPlane,18600,true,false,true)
  const shortContact=makeBatch(contactPlane,13300,false,false,true)
  const sheet=leafSheets()
  const plants=['Bramble','Bracken','Yarrow'].map((name,index)=>{
    const batch=makeBatch(shrub(index),3300,true,true,false,true,sheet)
    batch.name=name
    return batch
  })
  const sapling=field.crowns.model(frost?0:1,4,false,true)
  sapling.scale(1.85,1.24,1.85)
  const young=makeBatch(sapling,500,true,true,false,true,field.crowns.material.map)
  young.name='Saplings'
  plants.push(young)
  const rushes=makeBatch(tufts,2600,true,true,false,true)
  rushes.name='Bank sedges'
  const ledges=makeBatch(boulder(),2400,true,false,false,true,stoneSurface())
  ledges.name='Weathered stone'
  field.detailStone?.(ledges.material)
  const shadePatch=makeBatch(contactPlane,15400,true,false,true,true)
  shadePatch.material.addEventListener('dispose',()=>occupancy.dispose())
  const broad=[...plants,ledges,rushes,shadePatch]
  const batches=[meadow,lawn,gravel,...broad]
  const moss=new T.Color(dry?0x907649:frost?0x857b60:0x627541)
  const straw=new T.Color(dry?0xad905f:frost?0xb1a890:0xa0925d)
  const rock=new T.Color(dry?0x896345:frost?0x6a717c:0x655e51)
  const brightRock=new T.Color(dry?0xcdab7d:frost?0xe1edfa:0xaca18a)
  const matrix=new T.Matrix4(),tint=new T.Color(),scales=new T.Vector3()
  // Plants stream in around the camera. Record the swept ground in half-metre
  // cells, including off-screen paths, and index just the currently drawn stems.
  const cols=Math.ceil(4*halfX)+1,rows=Math.ceil(4*halfZ)+1
  const paths=new Uint32Array(Math.ceil(cols*rows/32))
  const stems=new Map()
  function hidePlant(batch,index,contact){
    for(const [mesh,slot] of [[batch,index],[shadePatch,contact]]){
      const offset=slot*16+13
      mesh.instanceMatrix.array[offset]=-8192
      mesh.instanceMatrix.addUpdateRange(offset,1)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  function registerStem(x,z,batch,index,contact){
    const id=floor((z+halfZ)*2)*cols+floor((x+halfX)*2)
    if(paths[id>>>5]&(1<<(id&31))){
      hidePlant(batch,index,contact)
      return
    }
    stems.set(id,{batch,index,contact,next:stems.get(id)})
  }
  function clearPath(fromX,fromZ,toX,toZ,radius){
    const dx=toX-fromX,dz=toZ-fromZ,lengthSq=dx*dx+dz*dz
    if(!(lengthSq>0&&radius>0))return
    const reach=radius+Math.SQRT1_2*.5
    const left=max(0,floor((min(fromX,toX)-reach+halfX)*2))
    const right=min(cols-1,floor((max(fromX,toX)+reach+halfX)*2))
    const top=max(0,floor((min(fromZ,toZ)-reach+halfZ)*2))
    const bottom=min(rows-1,floor((max(fromZ,toZ)+reach+halfZ)*2))
    for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
      const id=row*cols+col,word=id>>>5,bit=1<<(id&31)
      if(paths[word]&bit)continue
      const x=col*.5+.25-halfX-fromX,z=row*.5+.25-halfZ-fromZ
      const t=clamp((dx*x+dz*z)/lengthSq)
      if((x-dx*t)**2+(z-dz*t)**2>reach*reach)continue
      paths[word]|=bit
      let stem=stems.get(id)
      if(!stem)continue
      stems.delete(id)
      for(;stem;stem=stem.next)hidePlant(stem.batch,stem.index,stem.contact)
    }
  }
  function place(batch,x,z,w,h,d,hue,large=false){
    if(batch.count===batch.instanceMatrix.count)return
    if(large&&field.homes){
      for(const home of field.homes){
        const margin=clamp((Math.hypot(x-home.x,z-home.z)-23)/10)
        const size=(batch===young||batch===ledges)?.13+.87*margin:.49+.51*margin
        w*=size;d*=size;h*=size*size
      }
    }
    const idx=batch.count++
    const y=terrainHeight(x,z)
    matrix.makeRotationY(roll()*6.283).scale(scales.set(w,h,d))
    matrix.setPosition(x,y-.001,z)
    batch.setMatrixAt(idx,matrix)
    batch.setColorAt(idx,hue)
    const shade=large?shadePatch:batch===lawn?shortContact:longContact
    const breadth=large?w*3.75:batch===gravel?w*3.2:h*2.1
    const centerX=x+.14*h,centerZ=z-.1*h,depth=breadth*.87
    matrix.makeScale(breadth,1,depth).setPosition(centerX,y+.003,centerZ)
    if(mapSeed){
      matrix.elements[13]=terrainHeight(centerX,centerZ)+.003
      matrix.elements[1]=terrainHeight(centerX+breadth*.5,centerZ)-terrainHeight(centerX-breadth*.5,centerZ)
      matrix.elements[9]=terrainHeight(centerX,centerZ+depth*.5)-terrainHeight(centerX,centerZ-depth*.5)
    }
    shade.setMatrixAt(shade.count++,matrix)
    if(large&&batch!==ledges)registerStem(x,z,batch,idx,shade.count-1)
  }
  const foliage=(dry?[0x887a45,0x958957,0x706b3e,0xb8a560]:
    frost?[0x626d56,0x809081,0x808b7a,0xa69970]:
    [0x657e53,0x6a8755,0x84935b,0x537854,0x849550,0x84985d,0x9a915e,0x9a8858,0x627d56]).map(hex=>new T.Color(hex))
  const youngTips=new T.Color(0xf4ffe7)
  const blossom=new T.Color(0x9c9955)
  const palette=()=>foliage[floor(roll()*foliage.length)]
  const rushRoot=new T.Color(dry?0x746225:0x607433),rushTip=new T.Color(0xc7ad5d)
  const indexAt=(u,v)=>4*(floor(u*pixels*.5+width*.25)+floor(v*pixels*.5+height*.25)*(width/2))
  function waterline(x,z,active){
    const moisture=atlas?1:2,index=indexAt(x,z)
    const saturation=waterMask[index+moisture]
    if(saturation<68||saturation>210||waterMask[index]>102)return
    const angle=roll()*6.283
    const gravelBar=frost||roll()+nois(x*.22,z*.194)*.53<.41
    const count=gravelBar?5:9
    const size=.55+.66*roll(),bleaching=roll()*.52
    for(let n=0;n<count;n++){
      const across=(roll()-.5)*.94,along=(roll()-.5)*2.48
      const u=x+along*cos(angle)-across*sin(angle),v=z+across*cos(angle)+along*sin(angle)
      const at=indexAt(u,v),water=waterMask[at+moisture]
      if(water<69||water>(gravelBar?208:169)||waterMask[at]>96||Math.abs(u)>=halfX||Math.abs(v)>=halfZ)continue
      if(atlas&&(waterMask[at+2]>20||atlas.kind(u,v)==='bridge'))continue
      if(active.some(p=>(u-p.x)**2+(v-p.z)**2<p.limit))continue
      if(gravelBar){
        const w=(.068+.315*roll()**2)*size
        tint.copy(rock).lerp(brightRock,roll()*.91).multiplyScalar(.86+.51*roll())
        place(ledges,u,v,w,w*(.3+.54*roll()),w*(.5+.4*roll()),tint,true)
      }else{
        const h=(.26+.51*roll())*size*(1.-.49*Math.abs(along))
        tint.copy(rushRoot).lerp(rushTip,bleaching+.21*roll()).multiplyScalar(.72+.65*roll())
        place(rushes,u,v,h*.52,h,h*.62,tint,true)
      }
    }
  }
  function grow(x,z,active,backdrop){
    const damp=.61*nois(x*.136,z*.136)+.39*nois(x*.38+18,z*.48)
    const index=4*(floor(x*pixels*.5+width*.25)+floor(z*pixels*.5+height*.25)*(width/2))
    const shore=habitats&&habitats[index+2]>24
    const wooded=atlas?.kind(x,z)==='forest'||habitats&&habitats[index+1]>34||shore
    const chance=clamp((backdrop?.9:wooded?.72:.43)+damp*.98)*(dry?.51:frost?.49:1)
    if(roll()>chance)return
    const scatter=roll()<(shore?.39:.19),flowers=!dry&&!frost&&roll()<.2
    const size=(.64+.76*roll())*(backdrop&&!dry?backdrop:1)
    const angle=roll()*6.283
    const leafy=palette()
    const count=3+floor(roll()*6)
    for(let i=0;i<count;i++){
      const radius=i===0?0:size*(.45+1.84*sqrt(i/count)*roll())
      const phi=i*2.4+.8*roll(),dx=radius*cos(phi),dz=radius*sin(phi)*.64
      const u=x+dx*cos(angle)-dz*sin(angle),v=z+dz*cos(angle)+dx*sin(angle)
      if(Math.abs(u)>halfX||Math.abs(v)>halfZ)continue
      const kind=atlas?.kind(u,v)
      if(atlas&&(!atlas.at(u,v).pass||['ice','bridge','shallow','ruins'].includes(kind)))continue
      const index=4*(floor(u*pixels*.5+width*.25)+floor(v*pixels*.5+height*.25)*(width/2))
      const shoulder=kind==='road'&&shoulders
      if((shoulder?shoulders[index]:mask[index+3])>90)continue
      if(dry&&mask[index+1]>mask[index]-8&&mask[index+2]>mask[index+1]-35)continue
      const roadside=shoulder||mask[index+3]>32||kind==='sand'&&!dry
      if(roadside&&roll()<.21)continue
      if(active.some(p=>(u-p.x)**2+(v-p.z)**2<p.limit))continue
      const spread=size*(1-i/count*.65)*(roadside?.81:1)
      if(scatter&&i<count*.7){
        const w=spread*(.41+roll()*.51)
        tint.copy(rock).lerp(brightRock,.32+roll()*.53).multiplyScalar(1.3)
        place(ledges,u,v,w,w*(.37+roll()*.58),w*(.54+roll()*.39),tint,true)
      }else{
        const tree=!dry&&!roadside&&(backdrop?i<3:i===0&&roll()<(wooded?.58:.28))
        const species=tree?3:flowers&&i%2?2:roll()<.42?1:0
        const w=spread*(tree?1.23:.59+.36*roll())
        const h=tree?size*(1.73+roll()*.93):w*(species===1?.54:.7+roll()*.37)
        tint.copy(species===2?blossom:leafy).lerp(palette(),roll()*.46).multiplyScalar(.9+roll()*.46)
        if(tree)tint.lerp(youngTips,.84)
        place(plants[species],u,v,w,h,w*(.71+roll()*.44),tint,true)
      }
    }
  }
  function patch(batch,x,z,active){
    const isRock=batch===gravel,near=batch===lawn
    if(field.atlas){
      const kind=field.atlas.kind(x,z)
      if(!field.atlas.at(x,z).pass||['ice','bridge','road','shallow','ruins'].includes(kind))return
      if(!isRock&&(kind==='sand'||kind==='snow')&&!dry&&!frost)return
    }
    const center=floor(x*pixels*.5+width*.25)+floor(z*pixels*.5+height*.25)*(width/2)
    const r=mask[center*4],g=mask[center*4+1],b=mask[center*4+2]
    const traffic=mask[center*4+3]
    if(!isRock&&traffic>135)return
    if(dry&&g>r-8&&b>g-35)return
    const coarse=nois(x*.19,z*.19),fine=nois(x*.87,z*.87)
    const habitat=coarse*.48+fine*.5+.37*nois(x*2.1,z*2.1)
    let supply
    if(isRock){
      supply=.1+.82*clamp(.29-habitat*1.48)**2
      if(frost)supply*=.1+.9*clamp((202-g)/42)
    }else if(dry||frost){
      const margin=dry?clamp((r-134)/55):clamp((202-g)/40)
      supply=(dry?.31:.23)*clamp(habitat*1.6-.03)*(.15+.85*margin)
      if(near)supply*=.47
    }else{
      const green=clamp((g-r+10)/21)
      supply=(near?.72:.55)*green*clamp(.54+habitat*1.47)
    }
    if(roll()>supply*(1-traffic*(isRock?.0032:.006)))return
    for(const p of active)if((x-p.x)**2+(z-p.z)**2<p.limit)return
    const count=isRock?1+floor(roll()**2*7):1+floor(roll()*(near?6:9))
    const life=(.45+roll()*.63)*(.85+.43*habitat)
    const shade=clamp(.25-.57*coarse+.29*roll())
    const spread=.66+roll()*.65
    for(let i=0;i<count;i++){
      const d=spread*(near?.18:isRock?.34:.37)*sqrt(i/count)
      const angle=i*2.4+roll()*.8
      const u=x+d*cos(angle),v=z+d*sin(angle)
      if(isRock){
        const size=(.014+.091*roll()**3)*(1-i/count*.54)
        tint.copy(rock).lerp(brightRock,roll()**1.5).multiplyScalar(.53+roll()*.68)
        place(batch,u,v,size,size*(.28+.39*roll()),size*(.38+.48*roll()),tint)
      }else{
        const h=(near?.116:.258)*life*(.56+.83*roll())
        tint.copy(moss).lerp(straw,clamp(shade+.26*roll()-.13)).multiplyScalar(.78+.53*roll())
        place(batch,u,v,h*spread,h,h*.81*spread,tint)
      }
    }
  }
  let oldX,oldZ,foundationKey,detail,span,mid,lastUpdate=-Infinity
  function vegetation(x,z,zoom,units,visible,elapsed=breeze.value){
    view.value.set(x,z,zoom)
    const close=zoom<32
    longContact.visible=gravel.visible=meadow.visible=zoom<78
    shortContact.visible=lawn.visible=close
    for(const batch of broad)batch.visible=zoom<128
    if(zoom>=128)return
    const medium=zoom<78
    const buildings=units.filter(u=>u.building&&u.hp!==0)
    const key=buildings.map(b=>b.x+','+b.z+','+b.r).join('/')
    const tileX=Math.round(x/4),tileZ=Math.round(z/4)
    const lobby=units.length===1&&units[0].building&&units[0].hp===undefined
    const extent=lobby?14:min(14,Math.ceil((zoom*.64+6)/4))
    const stable=tileX===oldX&&tileZ===oldZ&&foundationKey===key&&detail===close&&span===extent&&medium===mid
    if(!stable||elapsed-lastUpdate>.08||elapsed<lastUpdate){
      trackUnits(tileX*4,tileZ*4,units,visible)
      lastUpdate=elapsed
    }
    if(stable)return
    oldX=tileX;oldZ=tileZ;foundationKey=key;detail=close;span=extent;mid=medium
    stems.clear()
    const active=[...buildings,...relays].map(u=>({x:u.x,z:u.z,limit:((u.r||1.65)+(u.building?1.24:.26))**2}))
    longContact.count=shortContact.count=0
    for(const batch of batches)batch.count=0
    for(let a=-14;a<=14;a++)for(let b=-span;b<=span;b++){
      const dist=a*a+b*b
      if(dist>207)continue
      const i=tileX+a,j=tileZ+b
      const nearby=active.filter(p=>(4*i-p.x)**2+(4*j-p.z)**2<(sqrt(p.limit)+6)**2)
      const groupSeed=Math.imul(i,1597334677)^Math.imul(j,3812015801)^Math.imul(4,2246822519)^mapSeed
      for(let k=0;k<2;k++){
        seed=(groupSeed^Math.imul(k,3266489917))>>>0
        const right=a*1.2+b>0
        const backdrop=lobby&&dist>(right?35:14)&&dist<113&&a-b>4?(right?1.6:2.08):0
        grow(4*i+(roll()-.5)*4,4*j+(roll()-.5)*4,nearby,backdrop)
      }
      if(waterMask&&(!frost||atlas)&&Math.abs(a)<=min(14,2*span)){
        seed=(groupSeed^0x70b2a49d)>>>0
        for(let n=0;n<6;n++)waterline(4*i+((n%3)-1.5+roll())*1.33,4*j+(floor(n/3)-1+roll())*2,nearby)
      }
      if(dist>60||!medium)continue
      for(let layer=0;layer<3;layer++){
        if(layer===1&&(!close||dist>18))continue
        const batch=batches[layer],count=layer===0?23:layer===1?140:14
        const tileSeed=Math.imul(i,1597334677)^Math.imul(j,3812015801)^Math.imul(layer+1,2246822519)^mapSeed
        for(let k=0;k<count;k++){
          seed=(tileSeed^Math.imul(k,3266489917))>>>0
          const u=4*i+(roll()-.5)*4,v=4*j+(roll()-.5)*4
          if(Math.abs(u)>halfX||Math.abs(v)>halfZ)continue
          patch(batch,u,v,nearby)
        }
      }
    }
    function refresh(attribute,count){
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0,count*attribute.itemSize)
      attribute.needsUpdate=true
    }
    for(const batch of [...batches,shortContact,longContact])if(batch.count){
      refresh(batch.instanceMatrix,batch.count)
      if(batch.instanceColor)refresh(batch.instanceColor,batch.count)
    }
  }
  vegetation.clearPath=clearPath
  vegetation.snapshotPaths=()=>{
    const saved=[]
    for(let i=0;i<paths.length;i++)if(paths[i])saved.push(i,paths[i])
    return saved
  }
  vegetation.resetPaths=saved=>{
    paths.fill(0)
    if(Array.isArray(saved))for(let i=0;i+1<saved.length;i+=2){
      const word=saved[i]
      if(Number.isInteger(word)&&word>=0&&word<paths.length)paths[word]=saved[i+1]
    }
    stems.clear()
    oldX=undefined
  }
  if(habitats)vegetation.shallows=(x,z)=>{
    const index=floor(x*pixels*.5+width*.25)+floor(z*pixels*.5+height*.25)*(width/2)
    return habitats[index*4+2]>=160
  }
  return vegetation
}

