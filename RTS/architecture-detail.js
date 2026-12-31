'use strict'

;(()=>{
 let fittings,marks
 function serviceMaterial(T){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const pen=canvas.getContext('2d')
  pen.fillStyle='#ffffff';pen.fillRect(0,0,1024,512)
  const tags=['HQ  01','LAB  02','DOCK  3','R  04','L  05','RX  06','OS  07','A1','A2','01','02','FAB  10','FAB  11','PWR','BAY  13']
  for(const [i,label] of tags.entries()){
   pen.save()
   pen.translate(i%4*256,Math.floor(i/4)*128)
   pen.fillStyle='#233039';pen.fillRect(0,0,256,128)
   pen.fillStyle='#cc922f';pen.fillRect(0,0,16,128)
   pen.fillStyle='#dae0d6';pen.fillRect(32,18,209,4)
   pen.font='bold 78px Arial';pen.textAlign='center'
   pen.fillText(label,136,94,199)
   pen.fillStyle='#929c96'
   for(let j=0;j<25;j++)pen.fillRect(32+8*j,107,Math.sin(j*17)>0?2:5,j%4?8:4)
   pen.restore()
  }
  let seed=123
  const roll=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  for(let i=0;i<12500;i++){
   pen.fillStyle=i%2?'#b59d7f47':'#1e1e1c44'
   pen.fillRect(roll()*994,roll()*512,roll()**4*7+1,roll()*3)
  }
  for(let i=0;i<360;i++){
   pen.fillStyle='#92847222'
   pen.fillRect(roll()*990,roll()*512,roll()*22,roll()*81)
  }
  marks=new T.CanvasTexture(canvas)
  marks.colorSpace=T.SRGBColorSpace;marks.anisotropy=4
  return new T.MeshStandardMaterial({map:marks,vertexColors:true,roughness:.65,metalness:.35})
 }

 function glazing(mat){
  mat.color.setHex(0x2b4148)
  mat.roughness=.17
  mat.metalness=.47
  mat.envMapIntensity=1.28
  mat.onBeforeCompile=shader=>{
   const glass='varying vec3 facadePos,facadeN;\n'
   shader.vertexShader=glass+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nfacadePos=position;facadeN=normal;')
   shader.fragmentShader=glass+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    vec3 incident=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
    vec3 wallN=normalize(facadeN);
    float projection=max(.27,dot(incident,normal));
    vec2 across=abs(wallN.x)>abs(wallN.z)?vec2(0.,1.):vec2(1.,0.);
    vec2 pane=vec2(dot(facadePos.xz,across),facadePos.y)*vec2(2.18,2.65);
    vec2 footprint=fwidth(pane);
    float resolved=1.-smoothstep(.16,.66,max(footprint.x,footprint.y));
    vec2 bay=floor(pane);
    float room=fract(dot(bay,vec2(.75488,.56984)));
    vec2 inner=fract(pane)-.5;
    vec3 screenRight=normalize((viewMatrix*vec4(across.x,0.,across.y,0.)).xyz);
    vec3 screenUp=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
    vec2 wall=inner-.167*vec2(dot(incident,screenRight),dot(incident,screenUp))/projection;
    float mullion=smoothstep(.401,.49,abs(inner.x));
    float inside=1.-smoothstep(.33,.52,max(abs(wall.x),abs(wall.y)));
    float band=(1.-smoothstep(.005,.062,abs(wall.y-.265)))*(1.-smoothstep(.21,.37,abs(wall.x)));
    float lit=smoothstep(.22,.71,room);
    vec3 light=mix(vec3(.29,.5,.61),vec3(.87,.58,.29),step(.716,room));
    float blinds=smoothstep(.21,.78,fract(pane.y*6.))*(1.-smoothstep(.04,.14,footprint.y));
    float backlight=(.024+.27*lit)*mix(.43,inside*(.41+band*2.1)+.21*blinds,resolved);
    totalEmissiveRadiance+=light*backlight*(1.-mullion*resolved)*(1.-abs(wallN.y));
    diffuseColor.rgb*=mix(.69,1.35,room)*(1.-mullion*.76*resolved);
   `)
  }
  mat.customProgramCacheKey=()=>'riftline-glazing-1'
 }

 function facade(mat,apron){
  const compile=mat.onBeforeCompile
  const previous=mat.customProgramCacheKey()
  mat.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer)
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    float rainLine=texture2D(surfaceField,vec2(finishPos.x+finishPos.z,finishPos.y*.076)*.93).b-.5;
    float risingDamp=1.-smoothstep(.13,.91,groundHeight+patina*.5+mottled*.41);
    float sediment=clamp(ao*.52+rainLine*.91+.26*patina,0.,.39)*(1.-abs(faceN.y));
    float oxidized=smoothstep(.06,.47,sediment+max(0.,rainLine)*.34);
    vec3 chalk=mix(vec3(.18,.14,.089),soilTint,.44);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.156,.065,.023),oxidized*.21);
    diffuseColor.rgb=mix(diffuseColor.rgb,chalk*.44,risingDamp*.18)*(1.-sediment*.62-risingDamp*.27);
    roughnessFactor=clamp(roughnessFactor+risingDamp*.25+sediment*.46,.31,1.);
    ${apron?`
     vec2 ramp=finishPos.xz;
     float radius=length(vec2(abs(ramp.x)-3.4,ramp.y));
     float scorch=1.-smoothstep(.51,2.35,radius+patina*.77+grain*.68);
     float tyre=abs(abs(ramp.y-.115*sin(.77*ramp.x))-.62);
     float rubber=1.-smoothstep(.05,.19,tyre+mottled*.131);
     float track=rubber*(.57+.32*sin(ramp.x*1.82)+.14*grain);
     float pitch=clamp(scorch*.48+track*.31,0.,.72)*(1.-smoothstep(.195,.25,groundHeight));
     diffuseColor.rgb*=1.-pitch;
     roughnessFactor=mix(roughnessFactor,.87,pitch);`:''}
    #include <normal_fragment_maps>
   `)
  }
  mat.customProgramCacheKey=()=>previous+'-patina-'+Number(apron)
 }

 window.detailStructures=function(T,obj,id,mergeGeometries){
  const number=Number(id.slice(1))
  if(!/^B(?:[1-9]|1[0-3])$/.test(id))return
  const visited=new Set()
  obj.traverse(node=>{
   if(!node.isMesh||visited.has(node.material))return
   const mat=node.material
   visited.add(mat)
   if(mat.name==='glass')glazing(mat)
   else if(/^(metal|body|concrete|aggregate|iron|shade|light|dark|tread)$/.test(mat.name))facade(mat,number===8)
  })
  fittings??=serviceMaterial(T)
  const {cos,sin,PI}=Math,sides=[-1,1],pieces=[]
  const charcoal=0x242a29,rubber=0x131817,iron=0x475051,bright=0x9eaaac,amber=0xe0a043,
   brass=0x945735,concrete=0x868376,white=0xedeada
  const up=new T.Vector3(0,1,0)
  const point=(x,y,h)=>new T.Vector3(x,h,-y)
  function add(geometry,paint,label=-1){
   const {position,normal,uv}=geometry.attributes
   const colors=new Float32Array(position.count*3)
   const pigment=new T.Color(paint)
   for(let j=0;j<position.count;j++){
    const factor=.79+.21*normal.getY(j)
    colors[j*3]=pigment.r*factor
    colors[j*3+1]=pigment.g*factor
    colors[j*3+2]=pigment.b*factor
    if(label<0)uv.setXY(j,.885+.1*uv.getX(j),.04+.16*uv.getY(j))
    else uv.setXY(j,(label%4+.025+uv.getX(j)*.95)/4,1-(Math.floor(label/4)+.04+(1-uv.getY(j))*.92)/4)
   }
   geometry.setAttribute('color',new T.BufferAttribute(colors,3))
   pieces.push(geometry)
  }
  function block(x,y,h,w,d,t,paint,angle=0){
   add(new T.BoxGeometry(w,t,d).rotateY(angle).translate(x,h,-y),paint)
  }
  function tube(from,to,r,paint){
   const start=point(...from),end=point(...to),mid=start.clone().lerp(end,.5)
   const shape=new T.CylinderGeometry(r,r,start.distanceTo(end),7)
   shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,end.sub(start).normalize()))
   add(shape.translate(mid.x,mid.y,mid.z),paint)
  }
  function conduit(path,r=.025,paint=brass){
   for(let i=1;i<path.length;i++)tube(path[i-1],path[i],r,paint)
  }
  function placard(index,x,y,h,w,d,angle=-PI/2,flat=false){
   const panel=new T.PlaneGeometry(w,d)
   if(flat)panel.rotateX(-PI/2)
   panel.rotateY(angle).translate(x,h,-y)
   add(panel,0xffffff,index)
  }
  function door(x,y,h,width,index){
   block(x,y,h,.101,width,.224,charcoal)
   placard(index,x-.054,y,h,width*.89,.202)
   for(const sign of sides){
    const edge=y+sign*(width*.5+.085)
    block(x+.06,edge,h+.035,.205,.135,.139,iron)
    block(x-.048,edge,h+.025,.019,.116,.085,white)
    block(x-.025,edge,h+.114,.21,.168,.024,bright)
   }
  }
  function housing(x,y,h,span=.65){
   block(x,y,h+.035,span+.074,.434,.067,rubber)
   block(x,y,h+.196,span,.39,.277,concrete)
   block(x,y,h+.336,span+.025,.411,.041,iron)
   block(x,y,h+.358,span*.87,.326,.037,charcoal)
   for(let i=-3;i<=3;i++)block(x+span*i*.112,y,h+.381,span*.053,.312,.025,bright)
   for(const sign of sides){
    block(x,y+sign*.194,h+.205,span*.89,.032,.18,charcoal)
    for(let k=-1;k<=1;k++)block(x,y+sign*.214,h+.204+k*.057,span*.85,.032,.014,iron)
   }
  }
  function post(x,y,h,r=.054){
   tube([x,y,h],[x,y,h+.08],r*1.65,iron)
   for(let i=0;i<5;i++)tube([x,y,h+.075+.066*i],[x,y,h+.141+.066*i],r,i%2?charcoal:amber)
   tube([x,y,h+.405],[x,y,h+.429],r,bright)
  }
  function stack(x,y,h,len,r){
   tube([x,y,h],[x,y,h+len],r,iron)
   for(const offset of [.09,.71,.94]){
    const top=h+len*offset
    tube([x,y,top-.031],[x,y,top+.016],r*1.16,bright)
   }
   tube([x,y,h+len],[x,y,h+len+.005],r*.82,rubber)
  }
  function guard(x,y,h,width,angle){
   for(const sign of [-1,0,1]){
    const a=x+cos(angle)*sign*width/2,b=y+sin(angle)*sign*width/2
    tube([a,b,h],[a,b,h+.32],.02,iron)
   }
   for(const rise of [.14,.309])tube([x-width*.5*cos(angle),y-width*.5*sin(angle),h+rise],
    [x+width*.5*cos(angle),y+width*.5*sin(angle),h+rise],.018,rise>.18?amber:iron)
  }
  if(number===1){
   door(-3.806,0,1.48,1.22,0)
   tube([.096,.39,6.251],[.096,.39,7.414],.036,iron)
   for(let i=0;i<4;i++){
    const z=6.801+i*.184
    tube([.096,.234,z],[.096,.614,z],.018,bright)
    tube([.028,.614,z],[.164,.614,z],.019,iron)
   }
   for(const sign of sides){
    tube([-.269,sign*.732,6.251],[.096,.39,6.954],.009,iron)
    housing(-.044,sign*2.88,2.598,.758)
    for(let i=0;i<2;i++){
     const y=sign*(3.223+.073*i)
     conduit([[-.52,y,2.528],[-.52,y,2.678],[-.21,y,2.678],[-.21,sign*3.03,2.678]],.03,i?iron:brass)
    }
    guard(-2.156,sign*1.27,3.85,.685,PI/2)
    post(-3.966,sign*1.413,.39,.072)
    const y=sign*3.652
    for(const side of sides){
     block(side*1.612,y,2.517,.08,.19,.246,iron)
     block(side*1.612,sign*3.758,2.517,.068,.067,.146,bright)
    }
    block(-1.924,sign*3.721,1.025,.391,.321,1.217,iron)
    for(let j=0;j<6;j++)block(-1.924,sign*3.887,.78+.112*j,.337,.037,.049,concrete)
    conduit([[-1.927,sign*3.814,1.451],[-1.927,sign*3.814,1.629],[-1.678,sign*3.792,1.686],[-1.503,sign*3.621,1.686]],.027,brass)
    for(let j=0;j<4;j++){
     const x=.53+.386*(j-1.5)
     block(x,sign*1.444,5.698,.353,.128,.041,iron)
     block(x,sign*1.498,5.657,.026,.048,.121,bright)
    }
   }
  }else if(number===2){
   door(-2.702,0,1.162,1.011,1)
   for(const sign of sides){
    post(-2.739,sign*1.016,.384)
    for(let k=0;k<2;k++){
     const y=sign*(2.368+.104*k)
     conduit([[-.934,y,1.854],[-.732,y,1.736],[-.695,y,1.507],[.695,y,1.507],[.732,y,1.736],[.934,y,1.854]],.038,k?iron:brass)
    }
   }
   for(let j=0;j<12;j++){
    const angle=j*PI/6
    const curve=Array.from({length:6},(_,k)=>{
     const a=PI*(.02+.076*k)
     return [1.75*cos(angle)*cos(a),1.75*sin(angle)*cos(a),1.897+1.84*sin(a)]
    })
    conduit(curve,.021,bright)
   }
  }else if(number===3){
   for(const sign of sides){
    for(let j=-1;j<=1;j++){
     const y=j*1.105
     const upper=j===1||(!j&&sign>0)
     const top=upper?2.349:1.386
     for(let k=0;k<=(upper?1:0);k++){
      const z=.418+.96*k
      placard(2,sign*2.009,y,z+.417,.438,.211,sign*PI/2)
      block(1.96*sign,y,z+.232,.13,.342,.04,amber)
     }
     block(1.421*sign,y,top,.391,.497,.048,iron)
     for(let k=0;k<3;k++)block(1.421*sign,y+(k-1)*.139,top+.027,.308,.066,.012,k===1?amber:bright)
    }
    post(sign*2.348,-1.817,.42)
    post(sign*2.348,1.817,.42)
   }
   for(let i=0;i<3;i++){
    const x=-1.676+.338*i
    block(x,-1.938,.489,.305,.425,.121,iron)
    block(x,-1.938,.652,.268,.365,.23,amber)
    block(x,-1.938,.762,.311,.409,.042,concrete)
    block(x,-1.938,.796,.106,.41,.038,iron)
   }
  }else if(number===4||number===5){
   for(let j=0;j<4;j++){
    const angle=PI*.5*j
    const nx=cos(angle),ny=sin(angle)
    const radial=(r,s,h)=>[nx*r-ny*s,ny*r+nx*s,h]
    block(...radial(1.345,0,1.118),.2,.724,.088,charcoal,angle)
    placard(number-1,...radial(1.337,0,1.165),.573,.166,angle-PI/2,true)
    for(const sign of sides){
     conduit([radial(1.399,sign*.458,.635),radial(1.347,sign*.458,.808),
      radial(1.331,sign*.458,1.083),radial(1.258,sign*.458,1.161),radial(1.036,sign*.418,1.21)],.032,number===4?brass:bright)
     block(...radial(1.375,sign*.46,.656),.157,.112,.119,iron,angle)
     block(...radial(1.338,sign*.46,.975),.127,.112,.059,iron,angle)
    }
   }
  }else if(number===6){
   door(-2.201,0,.956,.832,5)
   for(const sign of sides){
    post(-2.184,sign*.927,.388)
    const x=-1.156
    block(x,sign*1.597,.605,.65,.726,.452,iron)
    housing(x,sign*1.679,.821,.524)
    conduit([[x,sign*1.939,.647],[-.846,sign*1.929,.663],[-.728,sign*1.914,.663]],.042,brass)
   }
  }else if(number===7||number===12){
   const reactor=number===12
   const radius=reactor?2.302:2.54
   for(let i=0;i<4;i++){
    const angle=i*PI/2
    const point=(t,y,z)=>[t*cos(angle)-y*sin(angle),t*sin(angle)+y*cos(angle),z]
    block(...point(radius+.049,0,.934),.417,1.085,.11,iron,angle)
    placard(reactor?13:6,...point(radius+.047,0,.992),.761,.285,angle-PI/2,true)
    for(const sign of sides){
     const lateral=sign*.524
     conduit([point(radius+.25,lateral,.387),point(radius+.25,lateral,.784),
      point(radius+.18,lateral,.923),point(radius+.008,lateral,.967)],.041,brass)
    }
   }
   if(reactor){
    for(let j=0;j<3;j++){
     const a=2*PI*j/3+PI/3
     const pos=(r,t,z)=>[r*cos(a)-t*sin(a),r*sin(a)+t*cos(a),z]
     for(const sign of sides){
      stack(...pos(1.37,.336*sign,1.183),1.852+.419*sign,.104)
      conduit([pos(1.37,.336*sign,2.46),pos(1.19,.317*sign,2.46),pos(.968,.493*sign,2.659)],.063,brass)
     }
    }
   }else{
    for(let j=0;j<4;j++){
     const a=j*PI/2
     const pos=(r,t,z)=>[r*cos(a)-t*sin(a),r*sin(a)+t*cos(a),z]
     for(const sign of sides)conduit([pos(1.698,.413*sign,1.515),pos(1.698,.413*sign,1.894),
      pos(1.479,.413*sign,2.108),pos(1.053,.413*sign,2.108)],.047,bright)
    }
   }
  }else if(number===8){
   for(const sign of sides){
    for(const edge of sides){
     const x=sign*5.849,y=edge*2.531
     block(x,y,.187,1.201,.533,.021,charcoal)
     placard(sign<0?7:8,x,y,.203,1.157,.492,edge>0?PI:0,true)
    }
    const x=sign*2.061
    housing(x,3.391,.181,.733)
    conduit([[x-sign*.334,3.417,.317],[sign*1.519,3.417,.317],[sign*1.416,3.467,.236],[sign*.459,3.467,.236]],.031,iron)
    for(let j=0;j<4;j++){
     const x=sign*(.629+1.75*j)
     tube([x,-3.41,.15],[x,-3.41,.257],.094,iron)
     tube([x,-3.41,.253],[x,-3.41,.309],.051,amber)
    }
   }
   for(const sign of sides)guard(sign*6.571,3.304,.169,.54,0)
  }else if(number===9){
   for(const sign of sides){
    door(-2.342,sign*1.058,1.224,.729,sign>0?9:10)
    const y=sign*1.84
    block(-1.728,y,.573,.503,.242,.541,iron)
    block(-1.728,y,.856,.517,.259,.038,concrete)
    for(let k=0;k<4;k++)block(-1.975,y,.411+.074*k,.049,.171,.041,bright)
    block(-.932,sign*.998,2.235,.668,.559,.074,iron)
    placard(sign>0?9:10,-.932,sign*.998,2.275,.617,.473,-PI/2,true)
    conduit([[1.626,sign*1.281,1.958],[1.626,sign*1.281,2.229],[1.431,sign*1.281,2.345],
     [1.431,sign*.802,2.345],[1.323,sign*.433,2.478]],.058,brass)
   }
  }else if(number===10||number===11){
   const high=number===11
   for(const sign of sides){
    const y=sign*(high?2.461:2.134)
    post(-2.821,sign*1.867,.301,.074)
    housing(.034,y,2.511,.689)
    for(let k=0;k<2;k++){
     const x=-.684+.097*k
     conduit([[x,y,2.347],[x,y,2.573],[x+.148,y,2.697],[-.148,y,2.697]],.033,k?iron:brass)
    }
    block(-2.533,y,2.06,.083,.794,.316,iron)
    placard(high?11:10,-2.578,y,2.06,.718,.276)
    const band=high?1.93:1.226
    const x=high?2.702:2.77
    stack(x,sign*band,high?2.2:2.373,high?2.018:1.091,.137)
    stack(x-.245,sign*band,high?2.19:2.372,high?1.68:.836,.088)
    for(const z of [2.718,3.082])block(x-.13,sign*band,z,.544,.145,.039,iron)
   }
  }else if(number===13){
   for(const sign of sides){
    housing(.029,sign*2.422,1.241,.553)
    guard(.002,sign*3.019,.371,1.03,0)
    block(sign*2.334,0,.513,.547,1.11,.03,iron)
    placard(14,sign*2.334,0,.532,1.04,.46,sign*PI/2,true)
    for(const edge of sides){
     const x=sign*1.985,y=edge*1.844
     post(x,y,.379,.068)
     conduit([[x,y,.424],[sign*2.122,edge*1.481,.447],[sign*2.028,edge*1.312,.517],[sign*1.843,edge*1.303,.537]],.029,rubber)
    }
   }
  }
  if(!pieces.length)return
  const detail=new T.Mesh(mergeGeometries(pieces),fittings)
  detail.name='Site infrastructure'
  obj.add(detail)
  for(const geometry of pieces)geometry.dispose()
 }
})()
