function classicRelayLayout(theme,scale,expanded,baseX,baseZ,rand){
  const anchors=expanded?
    {grass:[[6,-41],[-37,-7]],desert:[[-34,-30],[27,-24]],snow:[[-9,-42],[-40,-17]]}:
    {grass:[[-38,-26]],desert:[[29,-32]],snow:[[-42,-20]]}
  const hubDepth=expanded?0:(theme==='desert'?-1:1)*scale*rand(13,16)
  const result=[{x:hubDepth*baseZ/baseX,z:hubDepth}]
  for(const [east,south] of anchors[theme]){
    const x=scale*(east+rand(-2.5,2.5)),z=scale*(south+rand(-2,2))
    result.push({x,z},{x:-x,z:-z})
  }
  return result
}

// Seeded battlefields. Unversioned saves retain the original layout.
window.buildMap = function (T,theme) {
  const steps=window.buildTerrainSteps(T,theme)
  let step
  do{step=steps.next()}while(!step.done)
  return step.value
}
window.buildTerrainSteps = function* (T,theme) {
  if(window.FIELD?.atlas)return window.makeAtlasWorld(T,theme,window.FIELD.atlas)
  const field=window.FIELD||{},scale=field.scale??4,legacy=scale===1,wide=scale>=4
  const halfX=field.halfX??80*scale,halfZ=field.halfZ??54*scale
  const baseX=field.baseX??58*scale,baseZ=field.baseZ??21*scale
  const expanded=!legacy&&(field.extraSites??wide)
  const mapSeed=wide?(field.seed>0?field.seed:field.relayVersion===2?1:0):0
  const desert=theme==='desert', snow=theme==='snow'
  const group=new T.Group()
  group.name=theme+' landscape'
  const terrain=desert ? ['#bf946d','#784e37','#f5d4a1','#987453','#d1a878']
    : snow ? ['#b7c9d6','#687887','#f2f9fc','#768590','#a2b2b8']
    : ['#697043','#273f2c','#b5ac61','#897457','#ab8d64']
  const groundColor=parseInt(terrain[0].slice(1),16)
  let seed=desert?73123:snow?54931:13862
  if(mapSeed)seed^=Math.imul(mapSeed,0x9e3779b1)
  function rng() { seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296 }
  const rand=(a,b)=>a+(b-a)*rng()
  const pick=a=>a[Math.floor(a.length*rng())]
  const {cos,sin,PI,hypot}=Math, tau=PI*2
  const layout=desert?
    [[-19,-32],[-68,-15,6],[-53,-39,6],[-41,-13,6],[-35,-9,4],[-14,-13,5],[-6,-16,4],[-28,25,6],[-22,27,3],[-51,47,5],[-5,43,5],[-76,40,4]]:
    snow? [[9,-33],[-70,-26,6],[-58,-38,5],[-46,-40,4],[-39,1,6],[-37,-6,4],[-22,-19,6],[-16,-15,4],[-19,14,5],[-26,17,4],[-39,41,6],[-4,48,4],[-72,42,5]]:
    [[-30,-30],[-70,-21,6],[-59,-24,5],[-52,-28,4],[-34,-4,6],[-29,-8,5],[-11,-29,6],[-3,-25,4],[-24,29,5],[-17,30,4],[-4,14,4],[-44,47,5],[-74,44,5]]
  const [rx,rz]=layout.shift()
  const modern=mapSeed>0&&field.relayVersion!==1
  const relays=modern?classicRelayLayout(theme,scale,expanded,baseX,baseZ,rand):[{x:0,z:0}]
  if(!modern&&mapSeed){
    const outer=halfZ*(scale>=7?rand(.81,.86):rand(.73,.8))
    for(const depth of expanded?[outer,outer*rand(.47,.53)]:[outer]){
      const offset=depth*baseZ/baseX
      relays.push({x:-offset,z:-depth},{x:offset,z:depth})
    }
  }else if(!modern){
    relays.push({x:rx*scale,z:rz*scale},{x:-rx*scale,z:-rz*scale})
    if(expanded)relays.push({x:-46*scale,z:-2*scale},{x:46*scale,z:2*scale})
  }
  const homes=[{x:-baseX,z:baseZ},{x:baseX,z:-baseZ}]
  const nearHome=(x,z,r)=>homes.some(p=>hypot(p.x-x,p.z-z)<(legacy?17:(wide?32:22)+r))
  const clearings=modern&&!expanded?[...relays,{x:-relays[0].x,z:-relays[0].z}]:relays
  const approaches=homes.flatMap(start=>clearings.map(end=>{
    const dx=end.x-start.x,dz=end.z-start.z
    return {start,dx,dz,length2:dx*dx+dz*dz}
  }))
  function inApproach(x,z,r){
    if(!mapSeed)return false
    for(const {start,dx,dz,length2} of approaches){
      const qx=x-start.x,qz=z-start.z,t=clamp((qx*dx+qz*dz)/length2)
      if((qx-dx*t)**2+(qz-dz*t)**2<(r+6)**2)return true
    }
    return false
  }
  if(!legacy)layout.push(...(desert?
    [[-66,1,5],[-33,38,6],[-63,-32,6],[-10,17,5],[-45,29,4],[-44,-43,4],[-23,-46,4],[-52,6,4]]:
    snow?[[-55,-13,6],[-69,3,6],[-29,34,6],[-11,32,6],[-61,46,5],[-27,-46,4],[-35,-20,4],[-6,9,4]]:
    [[-63,-7,6],[-70,8,5],[-29,39,6],[-44,31,6],[-14,19,5],[-40,-41,6],[-28,-47,5],[-3,-12,4]]))
  const obstacles=[]
  if(!mapSeed)layout.forEach(([u,v,r])=>{
    const x=u*scale,z=v*scale
    if(!legacy){
      r*=wide?2.34:1+(scale-1)*.37
      if(nearHome(x,z,r*1.35)||relays.some(p=>hypot(p.x-x,p.z-z)<r+7))return
    }
    obstacles.push({x,z,r},{x:-x,z:-z,r})
  })
  const canvas=document.createElement('canvas')
  const width=legacy?3584:4096,height=legacy?2560:2944,pixels=legacy?16:width/(2*halfX+80)
  canvas.width=width;canvas.height=height
  const g=canvas.getContext('2d',{willReadFrequently:desert})
  const raw=g.createImageData?.(width,height)
  const data=raw?.data
  const {min,max,abs,floor,sqrt}=Math
  function oval(x,z,w,h,color,a=1,rot=0){
    g.globalAlpha=a;g.fillStyle=color;g.beginPath();g.ellipse(x,z,w,h,rot,0,tau);g.fill()
  }
  function shadow(x,z,r,alpha=.72,tint='#171c13'){
    if(!data)return
    const stop=g.createRadialGradient(x,z,0,x,z,r)
    stop.addColorStop(0,tint);stop.addColorStop(.44,tint+'b8');stop.addColorStop(.78,tint+'44');stop.addColorStop(1,tint+'00')
    oval(x,z,r,r,stop,alpha)
  }
  // Octaves of periodic value noise, shared by soil, shallow water and stone.
  const lattice=new Float32Array(65536)
  let salt=snow?13601:desert?44502:51984
  if(mapSeed)salt^=Math.imul(mapSeed,0x85ebca6b)
  function sample(){salt=(Math.imul(1664525,salt)+1013904223)>>>0;return salt/4294967296}
  for(let i=0;i<65536;i++)lattice[i]=sample()*2-1
  function nois(x,z){
    const a=floor(x),b=floor(z)
    let u=x-a,v=z-b
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    const i=a&255,j=(a+1)&255,k=(b&255)<<8,l=((b+1)&255)<<8
    return (1-v)*((1-u)*lattice[i+k]+u*lattice[j+k])+v*((1-u)*lattice[i+l]+u*lattice[j+l])
  }
  const clamp=v=>max(0,min(1,v))
  if(data){
    for(let j=0;j<height;j++){
     if(j%96===0)yield {label:'Painting terrain',fraction:.48*j/height}
     for(let i=0;i<width;i++){
      const x=i*(wide?.024:.015625),z=j*(wide?.024:.015625)
      const under=nois(x*.24,z*.24),hill=nois(x*.57+under*.6,z*.57),band=nois(x*1.85,z*1.85+hill*.4),moss=nois(x*4.1,z*5.4),mud=nois(x*11.6,z*12.6),rock=nois(x*24,z*23),dust=sample()-.5
      const N=hill*.52+band*.29+moss*.20+mud*.16+rock*.11+dust*.23
      const index=(j*width+i)*4
      if(desert){
        const dune=z*16+x*7+under*4+hill*1.8+band*.5
        const floorColor=under*23+N*36+mud*4+rock*4+dust*14+(sin(dune)+cos(dune*2)*.42)*(3+4*hill)
        const gravel=clamp(-under*.76-hill*.5-N*.49+dust*.52-.24)
        data[index]=195+floorColor-gravel*23;data[index+1]=152+floorColor-gravel*12;data[index+2]=106+floorColor-gravel*2
      }else if(snow){
        const drift=nois(x*2+under,z*1.3+band*.32)
        const glint=under*8+drift*9+N*21+rock*4+dust*10
        const scrape=clamp(N*1.8+under*.72+mud*.16+dust*.27-1.23)
        data[index]=186+glint-95*scrape;data[index+1]=201+glint-107*scrape;data[index+2]=214+glint-120*scrape
      }else{
        const hue=nois(x*.42+32,z*.47+10)+moss*.36
        const pebble=rock*7+mud*9+dust*28
        const bare=clamp(-N*1.5+under*.76+pebble*.012-.33)
        const shade=under*25+N*39+pebble
        data[index]=97+shade+hue*23+bare*38;data[index+1]=107+shade+hue*10+bare*10;data[index+2]=65+shade*.75-hue*3+bare*24
      }
      data[index+3]=255
     }
    }
    g.putImageData(raw,0,0)
  }else{g.fillStyle=terrain[0];g.fillRect(0,0,width,height)}
  yield {label:'Laying roads and crossings',fraction:.49}
  g.translate(width/2,height/2);g.scale(pixels,pixels)
  function seededRoads(){
    const start=[-baseX/scale,baseZ/scale]
    const sites=relays.map(p=>[p.x/scale,p.z/scale])
    const routes=[]
    function trail(origin,[x,z]){
      const dx=x-origin[0],dz=z-origin[1],span=hypot(dx,dz)
      const route=[origin],phase=rand(0,tau),swing=rand(1.8,4.3)
      for(let j=1;j<6;j++){
        const t=j/6,offset=sin(PI*t)*(swing*sin(phase+t*tau)+rand(-1.3,1.3))
        route.push([origin[0]+t*dx-offset*dz/span,origin[1]+t*dz+offset*dx/span])
      }
      route.push([x,z])
      routes.push(route)
    }
    const bend=(x,z)=>[x+rand(-3,3),z+rand(-2,2)]
    if(modern){
      const [hub,north,south,flank,opposite]=sites
      const near=([x,z])=>x*start[0]+z*start[1]>0
      const front=near(north)?north:south
      const back=near(north)?south:north
      trail(start,hub)
      trail(start,front)
      if(expanded){
        const side=near(flank)?flank:opposite
        trail(start,side)
        trail(hub,side)
        trail(hub,front)
        trail(front,side)
        trail(side,back)
      }else{
        trail(start,hub.map(value=>-value))
        trail(hub,north)
        trail(hub,south)
      }
      routes.push([start,bend(-70,8),bend(-69,-18),bend(-53,-39),north])
      return routes
    }
    for(const site of sites)trail(start,site)
    routes.push([start,bend(-72,13),bend(-73,-12),bend(-59,-36),bend(-35,-44),sites[1]])
    routes.push([start,bend(-48,37),bend(-26,45),bend(-6,41),sites[2]])
    routes.push([sites[0],bend(-10,-12),...(expanded?[sites[3]]:[]),bend(-9,-33),sites[1]])
    return routes
  }
  const roads=mapSeed?seededRoads():desert ?
    [[[-58,21],[-38,11],[-20,7],[0,0]],[[-58,21],[-56,-6],[-46,-24],[rx,rz],[2,-34],[18,-23],[39,-22],[58,-21]],[[rx,rz],[-24,-17],[-18,-2],[0,0]]]:
    snow? [[[-58,21],[-44,16],[-33,7],[-17,2],[0,0]],[[-58,21],[-56,0],[-44,-22],[-30,-32],[rx,rz],[34,-30],[58,-21]],[[rx,rz],[-1,-20],[0,0]]]:
    [[[-58,21],[-34,15],[-18,6],[0,0]],[[-58,21],[-50,-2],[-43,-18],[rx,rz],[-19,-42],[11,-41],[33,-26],[58,-21]],[[rx,rz],[-16,-14],[0,0]]]
  if(!legacy&&!mapSeed){
    if(desert)roads[1].splice(5,2,[18,-23],[29,-17],[39,-20])
    else if(snow)roads[1].splice(5,1,[35,-32],[46,-26])
    else roads[1].splice(6,1,[26,-39],[36,-26])
    roads.push(desert?
      [[-58,21],[-69,24],[-76,11],[-76,-12],[-73,-21],[-62,-23],[-46,-24]]:
      snow?[[-58,21],[-70,20],[-76,10],[-75,-8],[-66,-17],[-54,-21],[-44,-22]]:
      [[-58,21],[-72,22],[-76,10],[-74,-6],[-58,-14],[-43,-18]])
    roads.push(desert?
      [[-46,-24],[-38,-33],[-31,-41],[-16,-40],[2,-34]]:
      snow?[[-30,-32],[-19,-40],[1,-44],[9,-33]]:
      [[-43,-18],[-47,-33],[-34,-40],[-30,-30]])
    if(expanded)roads.push(desert?[[-56,-6],[-46,-2],[-38,11]]:
      snow?[[-56,0],[-46,-2],[-43,7],[-33,7]]:[[-50,-2],[-46,-2],[-40,7],[-34,15]])
  }
  if(wide&&!mapSeed){
    roads.push(...(desert?[
      [[-58,21],[-61,38],[-45,42],[-29,45],[-17,32]],
      [[-56,-6],[-42,-2],[-30,-7],[-23,-13]],[[0,0],[5,-14],[2,-34]]
    ]:snow?[
      [[-58,21],[-54,36],[-41,32],[-29,25],[-12,26]],
      [[-66,-17],[-62,-29],[-41,-31],[-30,-32]],[[0,0],[-11,-6],[-24,-10],[-44,-22]]
    ]:[
      [[-58,21],[-55,33],[-42,38],[-23,42],[-11,41]],
      [[-50,-2],[-43,-12],[-31,-16],[-16,-14]],[[0,0],[7,-16],[14,-29],[11,-41]]
    ]))
  }
  const lines=[]
  for(const route of roads)for(const s of [-1,1]){
    const curve=new T.CatmullRomCurve3(route.map(([x,z])=>new T.Vector3(x*s*scale,0,z*s*scale)))
    lines.push(curve.getSpacedPoints(Math.ceil(curve.getLength()/.8)))
  }
  const trailCells=new Map(),cellId=(x,z)=>floor(x/4)+512*floor(z/4)
  for(const pts of lines)for(const p of pts){
    const id=cellId(p.x,p.z)
    if(!trailCells.has(id))trailCells.set(id,[])
    trailCells.get(id).push(p)
  }
  function byTrail(x,z,threshold){
    const id=cellId(x,z),range=Math.ceil(sqrt(threshold)/4)
    for(let a=-range;a<=range;a++)for(let b=-range;b<=range;b++){
      const pts=trailCells.get(id+a+b*512)
      if(pts&&pts.some(p=>(p.x-x)**2+(p.z-z)**2<threshold))return true
    }
    return false
  }
  if(wide){
    const sites=obstacles.splice(0)
    const vacant=(x,z,r)=>abs(x)+r<halfX-3&&abs(z)+r<halfZ-3&&
      !nearHome(x,z,r)&&!clearings.some(p=>hypot(p.x-x,p.z-z)<r+13)&&
      !inApproach(x,z,r*1.22)&&!byTrail(x,z,(r+4.5)**2)
    const mirror=(x,z,r,kind)=>obstacles.push({x,z,r,kind},{x:-x,z:-z,r,kind})
    for(let i=0;i<sites.length;i+=2){
      const {x,z,r}=sites[i]
      if(!vacant(x,z,r))continue
      const lake=desert&&(i===4||i===12)
      mirror(x,z,r,lake?'oasis':!desert&&i%6!==2?'forest':'ridge')
    }
    // Mirror each whole ridge or stand, keeping passes clear between ranges.
    const passes=obstacles.slice()
    const regions=scale>=7?102:mapSeed?51:34
    for(let attempt=0,count=0;attempt<(mapSeed?1800:640)&&count<regions;attempt++){
      const x=rand(-halfX+17,-16),z=rand(-halfZ+15,halfZ-15)
      const kind=desert?(count%9===3?'oasis':'ridge'):count%(snow?2:3)?'forest':'ridge'
      const r=rand(7,kind==='oasis'?12:15)
      if(!vacant(x,z,r)||passes.some(p=>hypot(p.x-x,p.z-z)<p.r+r+17))continue
      passes.push({x,z,r,kind});count++
      mirror(x,z,r,kind)
    }
    for(const p of passes){
      const {x,z,r}=p
      if(x>0||p.kind==='oasis')continue
      const angle=rand(0,PI),kind=p.kind
      for(const sign of [-1,1]){
        const reach=rand(.94,1.37)*r*sign,u=x+cos(angle)*reach,v=z+sin(angle)*reach
        const radius=r*rand(.5,.8)
        if(!vacant(u,v,radius)||obstacles.some(q=>q.x!==x&&hypot(q.x-u,q.z-v)<q.r+radius+8))continue
        mirror(u,v,radius,kind==='ridge'&&(desert||rng()<.47)?'spur':'thicket')
      }
    }
  }
  g.lineJoin=g.lineCap='round'
  for(let row=0;row<lines.length;row++){
    const pts=lines[row], road=(row<2?1:row>=6?.65:.77)*(wide?1.36:1)
    for(let i=0;i<pts.length;i++){
      const {x,z}=pts[i],p=pts[max(i-1,0)],q=pts[min(i+1,pts.length-1)],a=Math.atan2(q.z-p.z,q.x-p.x)
      const baseWidth=road*(2.04+.27*nois(x*.54,z*.54)+rand(-.18,.18))
      oval(x,z,1.9*road,baseWidth*1.56,terrain[3],.063,a)
      oval(x,z,1.58*road,baseWidth,terrain[4],.17,a)
      if(!legacy&&desert)oval(x,z,1.54*road,baseWidth*.84,terrain[1],.083,a)
      for(let k=0;k<(legacy?70:wide?13:27);k++){
        const dx=rand(-.62,.62),dz=rand(-3.2,3.2)*road
        oval(x+dx*cos(a)-dz*sin(a),z+dz*cos(a)+dx*sin(a),rand(.035,.456),rand(.025,.135),pick([terrain[1],terrain[3],terrain[4],terrain[2]]),rand(.032,.29),a)
      }
    }
    for(const side of [-1,1])for(let lane=0;lane<2;lane++){
      const strip=side*(.71+lane*.35)*road
      const runs=pts.map(({x,z},i)=>{
        const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],rot=Math.atan2(b.z-a.z,b.x-a.x)
        const offset=strip+.45*nois(x*.11+lane*8,z*.11)+.064*nois(x,z)
        return [x-offset*sin(rot),z+offset*cos(rot),rot]
      })
      for(const [off,w,col,a] of [[0,.69,3,.33],[0,.39,1,.34],[.19,.098,2,.4],[-.163,.094,1,.42]]){
        g.beginPath()
        for(const [x,z,t] of runs)g.lineTo(x-off*sin(t),z+off*cos(t))
        g.strokeStyle=terrain[col];g.globalAlpha=a;g.lineWidth=w*road;g.stroke()
      }
      for(let i=1;i<runs.length;i++){
        const [x,z,t]=runs[i],prev=runs[i-1]
        for(let j=0;j<4;j++){
          if(rng()<.19)continue
          const u=j*.25
          oval(x+(prev[0]-x)*u,z+(prev[1]-z)*u,.154*road,.045,terrain[1],rand(.042,.245),t+side*1.21)
        }
      }
    }
  }
  for(const {x,z} of [...relays,...homes]){
    const r=abs(x)===baseX?9:4.75
    shadow(x,z,r*1.36,.72,terrain[4])
    for(let i=0;i<210;i++){
      const a=rand(0,tau),d=r*rand(.32,1.37)
      oval(x+d*cos(a),z+d*sin(a),rand(.13,1.05),rand(.044,.27),pick(terrain),rand(.06,.246),a+PI/2)
    }
  }
  for(let i=0;i<(legacy?1600:2750);i++){
    const x=rand(-halfX-20,halfX+20),z=rand(-halfZ-13,halfZ+13),k=pick([terrain[2],terrain[3],terrain[1]])
    const offset=rand(-1,1)
    for(let j=0;j<16;j++){
      const radius=rand(.041,.167),u=x+rand(-1.42,1.42),v=z+rand(-.8,.8)
      oval(u+.036,v-.031,radius,radius*.65,terrain[1],.53,offset)
      oval(u,v,radius*.73,radius*.58,k,rand(.2,.58),offset)
    }
  }
  const cache=new Map(),tiles=new Map(),blades=new Map(),template={vertex:[],color:[],uv:[]}
  let drawingProp=false
  function tri(a,b,c,col,light=1,coords=null,batches=tiles){
    const tile=floor(a[0]/42)+512*floor(a[2]/42)
    if(!drawingProp&&!batches.has(tile))batches.set(tile,{vertex:[],color:[],uv:[]})
    const {vertex,color,uv}=drawingProp?template:batches.get(tile)
    if(!cache.has(col))cache.set(col,new T.Color(col))
    const {r,g,b:blue}=cache.get(col)
    vertex.push(...a,...b,...c)
    const base=snow?-.7:.68
    for(const p of [a,b,c]){
      const y=p[1],f=light*min(1,.6+y*1.4)
      color.push(f*r,f*g,f*blue)
      if(!coords&&batches===tiles)uv.push((p[0]+y*.74)*.32,(p[2]+base*y)*.32)
    }
    if(coords)uv.push(...coords)
  }
  function crag(x,z,rows,colors,n=7,noise=.2,squash=1,isRock=false){
    const phase=rand(0,tau),rim=[]
    const span=rows[0][0],relief=isRock&&span>.56&&abs(x)<halfX&&abs(z)<halfZ
    function erode(point){
      const [a,h,b]=point
      const u=a+.41*h,v=b-.75*h
      const fault=abs(nois(u*.46,v*.46))-.29
      const wrinkle=nois(u*1.26,v*1.26)*.28+nois(a*2.65,h+b*2.65)*.09
      const ledge=sin((h+.56*nois(a*.27,b*.27))*(desert?4.8:2.1))
      const strength=min(1.27,span*.23)*clamp(h*2.3)
      const shelf=.37*nois(u*.29,v*.09+h*.14)
      const fissure=max(0,1-6.5*abs(nois(u*.57+.32*h,v*.51)))
      const offset=(.83*fault+wrinkle+.31*ledge+shelf)*strength
      const cut=fissure*.29*strength/span
      return [a+offset+.39*nois(a,h-b)*strength-(a-x)*cut,
        h+(.87*fault+wrinkle+.25*ledge+shelf-.31*fissure)*strength,b-.7*offset-(b-z)*cut]
    }
    const cuts=(span>5&&wide)||(drawingProp&&isRock)?1:0
    function surfaceFace(a,b,c,tint,lum=1,depth=cuts){
      if(!relief){tri(a,b,c,tint,lum);return}
      if(depth>0){
        const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2]
        const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a)
        surfaceFace(a,ab,ca,tint,lum,depth-1)
        surfaceFace(ab,b,bc,tint,lum,depth-1)
        surfaceFace(ca,bc,c,tint,lum,depth-1)
        surfaceFace(ab,bc,ca,tint,lum,depth-1)
        return
      }
      tri(erode(a),erode(b),erode(c),tint,lum)
    }
    for(let j=0;j<n;j++){
      const t=phase+j*tau/n,r=rand(1-noise,1+noise)
      rim.push([cos(t)*r,sin(t)*r*squash])
    }
    let last
    const tilt=rand(-.24,.24)
    rows.forEach(([r,y,dx=0,dz=0],i)=>{
      const row=rim.map(([u,v])=>{
        const amp=isRock?rand(.963,1.054):1
        const height=y+(isRock?r*(tilt*u+v*.136+rand(-.095,.095)):0)
        const base=mapSeed&&isRock&&!i&&y<0?min(height,-max(.06,r*.085)):height
        return [x+dx+u*r*amp,base,z+dz+v*r*amp]
      })
      if(last)for(let j=0;j<n;j++){
        const k=(j+1)%n,m=colors[i-1],f=rand(.91,1.057)
        surfaceFace(last[j],row[j],row[k],m,f)
        surfaceFace(last[j],row[k],last[k],m,f)
      }
      last=row
    })
    const cap=rows.at(-1)
    const center=[x+(cap[2]||0),cap[1]+cap[0]*.074,z+(cap[3]||0)]
    for(let j=0;j<n;j++)surfaceFace(center,last[(j+1)%n],last[j],colors.at(-1))
  }
  function stone(x,z,r,h){
    const n=r>1.25?15:r>.5?9:6
    if(desert)crag(x,z,[[r,-.13],[.91*r,h*.31],[.83*r,h*.4],[.89*r,h*.46],[.74*r,h*.84],[.62*r,h]],['#774632','#966142','#6d4638','#9d6141','#ba835a','#d0a479'],n,.24,.9,true)
    else if(snow)crag(x,z,[[r,-.11],[.93*r,.33*h],[.76*r,.63*h,.04*r],[.72*r,.78*h,.06*r],[.46*r,h,.08*r]],['#3c4551','#505967','#687783','#b2c2d0','#cedee3'],n,.26,.93,true)
    else crag(x,z,[[r,-.139],[.94*r,.41*h],[.7*r,.82*h,.092*r],[.51*r,h,.091*r]],['#4d4941','#67645c','#918c75','#a09a80'],n,.24,.86,true)
  }
  const breeze={value:0}
  const crowns=window.treeCanopy(T,snow,breeze)
  function tree(kind){
    // Classic saves index destroyed trees by position. Preserve the original
    // generator's draws for the trunk and each tier before advancing the layout.
    const tiers=desert?3:wide?6:8,branches=desert||wide?7:8
    const samples=14+tiers*(1+branches*(desert?5:6))
    for(let i=0;i<samples;i++)rng()
    const variant=Number(kind.slice(-1))||0
    return crowns.model(desert?2:!snow&&variant===2?1:0,variant)
  }
  function cactus(x,z,h){
    const c=pick(['#417c55','#477c57','#668445'])
    crag(x,z,[[h*.136,-.03],[h*.118,h*.91],[h*.069,h]], [c,'#799a4c'],7,.04)
    for(const side of [-1,1]){
      const dx=h*.244*side, y=side===1?h*.68:h*.83
      crag(x,z,[[h*.074,y*.36],[h*.092,y*.56,dx],[h*.067,y,dx],[h*.033,y+.086,dx]],[c,c,'#95b954'],6,.07)
    }
  }
  const destructibles=[],types=new Map()
  function prop(x,z,r,h,kind,draw){
    let batch=types.get(kind)
    if(!batch){
      let geometry
      if(draw===tree)geometry=tree(kind)
      else{
        const {vertex,color,uv}=template
        const at=vertex.length,startUV=uv.length
        drawingProp=true
        draw(0,0,3)
        drawingProp=false
        geometry=new T.BufferGeometry()
        geometry.setAttribute('position',new T.Float32BufferAttribute(vertex.splice(at),3))
        geometry.setAttribute('color',new T.Float32BufferAttribute(color.splice(at),3))
        geometry.setAttribute('uv',new T.Float32BufferAttribute(uv.splice(startUV),2))
        geometry.computeVertexNormals()
      }
      batch={geometry,items:[]};types.set(kind,batch)
    }
    const pivot=new T.Group()
    pivot.position.set(x,0,z);pivot.name=kind
    batch.items.push({pivot,base:new T.Matrix4().makeRotationY(rand(0,tau)).scale(new T.Vector3().setScalar(draw===tree?h:h/3))})
    destructibles.push({x,z,r,group:pivot})
  }
  const woodland=[]
  function grove(x,z,h){
    if(!legacy&&(nearHome(x,z,h*.17)||byTrail(x,z,8)||inApproach(x,z,h*.17)))return
    shadow(x,z,h*.51,.57,snow?'#374854':'#302e19')
    prop(x,z,.166*h,h,desert?'Palm':'Pine '+Math.floor(rand(1,wide?3:5)),tree)
  }
  const levelPads=[...homes.map(p=>({...p,r:38})),...clearings.map(p=>({...p,r:10}))]
  const pools=[]
  function oasis(x,z,r){
    levelPads.push({x,z,r:r*1.36})
    pools.push({x,z,r})
    if(data){
      const xx=Math.round(x*pixels+width/2),zz=Math.round(z*pixels+height/2),radius=Math.ceil(r*1.5*pixels)
      const patch=g.getImageData(xx-radius,zz-radius,2*radius,2*radius),px=patch.data
      for(let i=-radius;i<radius;i++)for(let j=-radius;j<radius;j++){
        const u=i/(r*pixels),v=j/(r*pixels),index=4*((j+radius)*2*radius+i+radius)
        const wave=nois(u*6,v*37),ripple=nois(u*16,v*62)
        const d=hypot(u,v*1.17)+.13*nois(u*3,v*3)+.045*nois(12*u,12*v)+.021*ripple
        const mix=clamp((1.12-d)*3.4),shallows=clamp((d-.42)*1.98)
        const sheen=wave*4+ripple*4+sample()*3
        const water=[39+shallows*96+sheen,91+shallows*53+sheen,89+shallows*15+sheen]
        for(let k=0;k<3;k++)px[index+k]=px[index+k]*(1-mix)+water[k]*mix
      }
      g.putImageData(patch,xx-radius,zz-radius)
    }
    for(const t of [.15,.93,3.257,4.11,4.6])grove(x+cos(t)*r*.987,z+sin(t)*r*.95,rand(3,5))
    for(let i=0;i<55;i++){
      const angle=rand(0,tau),reach=r*rand(.9,1.2)
      stone(x+cos(angle)*reach,z+sin(angle)*reach*.86,rand(.06,.4),rand(.07,.27))
    }
  }
  yield {label:'Planting forests and outcrops',fraction:.57}
  obstacles.splice(0).forEach(({x,z,r,kind},i)=>{
    if(wide?kind==='oasis':desert&&[4,5,12,13].includes(i)){
      obstacles.push({x,z,r:r*.767,kind:'oasis'});oasis(x,z,r);return
    }
    const forest=wide?kind==='forest'||kind==='thicket':!desert&&Math.floor(i/2)%3!==1
    if(wide&&forest){
      woodland.push({x,z,r})
      const count=Math.ceil(r*r*(snow?.21:.29))
      shadow(x,z,r*1.33,.48,snow?'#486174':'#28381c')
      for(let j=0;j<count;j++){
        const angle=2.4*j,reach=r*sqrt((j+.23)/count)*rand(.76,1.14)
        const u=x+reach*cos(angle),v=z+reach*sin(angle)
        const canopy=rand(2.5,7.35)*(1.17-.36*reach/r)
        grove(u,v,canopy)
        if(j%7===0)stone(u+1,v+.3,rand(.3,.9),rand(.21,.74))
      }
      return
    }
    if(!forest){
      shadow(x,z,r*1.61,legacy?.72:.6);obstacles.push({x,z,r})
      const apex=r*(wide?rand(.86,snow?1.86:desert?1.1:1.54):rand(.51,.74))
      if(wide){
        const crest=rand(0,tau)
        const stoneColor=desert?['#795039','#995b3a','#b07046','#db9f68']:
          snow?['#414756','#626e83','#a7bed4','#e9f1fe']:['#474639','#615f52','#857e6d','#a8a18a']
        const point=(desert?.34:.13)+nois(x*.15,z*.15)*.08
        crag(x,z,[[r*.95,-.47],[r*.72,apex*.36],[r*.45,apex*.72],[r*point,apex,.15*r*cos(crest),.15*r*sin(crest)]],stoneColor,18,.32,.89,true)
        // Keep the visual scree independent of the layout and save-game sequence.
        const savedSeed=seed
        for(let t=0;t<22;t++){
          const direction=crest+t*2.4,reach=r*rand(.81,1.08)
          const a=x+cos(direction)*reach,b=z+sin(direction)*reach
          const size=rand(.18,.75)*min(1,r*.13)
          shadow(a,b,size*2.7,.35,snow?'#565962':terrain[1])
          crag(a,b,[[size*1.28,-.075],[size*.49,rand(.27,.92)*size]],stoneColor,5,.46,.74,true)
        }
        seed=savedSeed
        for(let j=0;j<7;j++){
          const t=crest+2.4*j,reach=r*rand(.39,.68)
          stone(x+reach*cos(t),z+reach*sin(t),r*rand(.28,.47),apex*rand(.32,.86))
        }
        for(let j=0;j<9;j++){
          const t=2.4*j,u=x+r*.91*cos(t),v=z+r*.91*sin(t)
          stone(u,v,r*rand(.082,.21),rand(.5,2.7))
          if(!desert&&j%3===0)grove(u+cos(t),v+sin(t),rand(2.3,4.2))
        }
        return
      }
      stone(x,z,r*.61,apex)
      for(let j=0;j<8;j++){
        const angle=j*2.4,reach=r*(legacy?rand(.37,.67):rand(.31,.78))
        stone(x+cos(angle)*reach,z+sin(angle)*reach,r*(legacy?rand(.27,.45):rand(.23,.51)),apex*rand(.49,1.07))
      }
    }
    for(let j=0;j<(forest?16:12);j++){
      const t=2.4*j,u=r*rand(forest?.02:.554,.893),a=x+u*cos(t),b=z+u*sin(t)
      if(forest&&j<10)grove(a,b,rand(2.448,5.444))
      else if(forest)stone(a,b,.3,.18)
      else stone(a,b,r*rand(.096,.311),rand(.394,1.913))
    }
  })
  yield {label:'Placing rocks and scrub',fraction:.68}
  const placementBins=new Map()
  function registerProp(item){
    const column=floor(item.x/12),row=floor(item.z/12)
    const id=column+512*row
    if(!placementBins.has(id))placementBins.set(id,[])
    placementBins.get(id).push(item)
  }
  for(const item of destructibles)registerProp(item)
  function overlapsProp(x,z){
    const column=floor(x/12),row=floor(z/12)
    for(let i=column-1;i<=column+1;i++)for(let j=row-1;j<=row+1;j++){
      const bin=placementBins.get(i+512*j)
      if(bin&&bin.some(p=>hypot(p.x-x,p.z-z)<p.r+1.6))return true
    }
    return false
  }
  for(let i=0;i<(desert?107:47)*(legacy?1:scale>=7?16:wide?7:3.6);i++){
    const x=rand(-halfX+2,halfX-2),z=rand(-halfZ+2,halfZ-2)
    if(obstacles.some(p=>hypot(p.x-x,p.z-z)<p.r+1.6)||overlapsProp(x,z))continue
    if(relays.some(p=>hypot(p.x-x,p.z-z)<7)||nearHome(x,z,1))continue
    if(byTrail(x,z,14)||inApproach(x,z,1))continue
    if(desert&&i%3)prop(x,z,.51,rand(1.59,2.88),'Cactus',cactus)
    else prop(x,z,.742,rand(.89,1.73),'Boulder',(u,v,h)=>stone(u,v,h*.57,h*.672))
    registerProp(destructibles.at(-1))
  }
  placementBins.clear()
  const outerX=width/(2*pixels),outerZ=height/(2*pixels)
  for(let i=0;i<(legacy?375:wide?2100:850);i++){
    const x=rand(-outerX,outerX),z=rand(-outerZ,outerZ)
    if(abs(x)<halfX+6&&abs(z)<halfZ+6)continue
    const r=legacy?rand(2,9):Math.min(rand(2,13),.73*max(abs(x)-halfX,abs(z)-halfZ))
    stone(x,z,r,rand(1.7,1.32*r))
  }
  // Grass blades grow in loose clumps interrupted by vehicle traffic.
  for(let i=0;i<(desert?660:snow?770:1840)*(legacy?1:wide?3.25:2.14);i++){
    const x=rand(-halfX-4,halfX+4),z=rand(-halfZ-3,halfZ+3)
    if(byTrail(x,z,11))continue
    const m=desert?pick(['#745934','#a58245','#bba36c']):snow?pick(['#908674','#62655e','#9b8e64']):pick(['#5a6431','#88863e','#a59955','#606c32'])
    if(i%5===0){
      for(let j=0;j<3;j++)stone(x+rand(-.79,.79),z+rand(-.5,.5),rand(.09,.34),rand(.08,.25))
    }else {
      shadow(x,z,.89,snow?.095:.27)
      const len=rand(.16,.51)
      for(let j=0;j<(snow?14:31);j++){
        const a=x+rand(-.58,.58),b=z+rand(-.57,.57),w=rand(.009,.029),h=rand(.23,1.08)*len
        const u=cos(j*2.4)*w*.47,v=sin(j*2.4)*w*.47
        tri([a-u,-.012,b-v],[a+rand(-.23,.15),h*.77,b+rand(-.17,.24)],[a+u,-.012,b+v],m,rand(.79,1.21),null,blades)
      }
    }
  }
  yield {label:'Shaping hills and valleys',fraction:.77}
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const floorMat=new T.MeshStandardMaterial({map:tex,roughness:.94})
  const cols=legacy?1:scale>=7?416:mapSeed?256:192,rows=legacy?1:scale>=7?300:mapSeed?184:144
  const bed=new T.PlaneGeometry(width/pixels,height/pixels,cols,rows)
  const stepX=width/(pixels*cols),stepZ=height/(pixels*rows),stride=cols+1
  const positions=bed.attributes.position
  function terrainHeight(x,z){
    const u=x/stepX+cols*.5,v=z/stepZ+rows*.5
    if(u<0||v<0||u>=cols||v>=rows)return 0
    const i=floor(u),j=floor(v),k=i+j*stride,dx=u-i,dz=v-j
    const b=positions.getZ(k+stride),c=positions.getZ(k+1)
    return dx+dz<1?positions.getZ(k)*(1-dx-dz)+b*dz+c*dx:
      positions.getZ(k+stride+1)*(dx+dz-1)+b*(1-dx)+c*(1-dz)
  }
  const elevation=mapSeed?terrainHeight:()=>0
  const channels=[]
  if(mapSeed&&!desert&&!snow&&scale>=4){
    for(const fraction of (scale>=7?[.147,.56]:[.24])){
      const phase=nois(31.3,fraction*19)*4
      const channel=[]
      const deflections=[]
      for(const pad of levelPads){
        const delta=fraction*halfX-.125*pad.z-pad.x
        if(abs(delta)>pad.r+43)continue
        deflections.push({...pad,delta:Math.sign(delta||1)*(pad.r+39)-delta})
      }
      for(let z=-outerZ-1;z<=outerZ+1;z+=.75){
        const turn=sin(z*.024+phase)
        let x=fraction*halfX-.125*z+16*turn+14*nois(z*.036,13+phase)+5*nois(z*.081,phase)+1.38*nois(z*.172,19)
        for(const pad of deflections){
          const distance=(z-pad.z)/(pad.r+47)
          x+=pad.delta*Math.exp(-distance*distance*2.2)
        }
        let flow=1
        for(const pad of levelPads){
          if(abs(z-pad.z)>pad.r+25)continue
          flow=min(flow,clamp((hypot(x-pad.x,z-pad.z)-pad.r-5)/18))
        }
        const breadth=flow*(3.62+1.42*nois(z*.064,phase+7)+.65*turn)
        channel.push({x,z,breadth,flow})
      }
      channels.push(channel)
    }
  }
  function paintHabitats(context){
    context.save()
    context.globalCompositeOperation='lighten'
    for(const {x,z,r} of woodland){
      const reach=r*2.43
      const shade=context.createRadialGradient(x,z,0,x,z,reach)
      shade.addColorStop(0,'#00ff00')
      shade.addColorStop(.4,'#00d000')
      shade.addColorStop(1,'#000000')
      context.fillStyle=shade
      context.fillRect(x-reach,z-reach,2*reach,2*reach)
    }
    function water(x,z,r,flow){
      const reach=r*3.6
      const depth=context.createRadialGradient(x,z,0,x,z,reach)
      for(const [span,value] of [[0,255],[.42,253],[.88,217],[1.22,157],[1.67,97],[2.34,50],[3.6,0]]){
        depth.addColorStop(span/3.6,'rgb(0,0,'+Math.round(value*flow)+')')
      }
      context.fillStyle=depth
      context.fillRect(x-reach,z-reach,2*reach,2*reach)
    }
    for(const {x,z,r} of pools){
      context.save()
      context.translate(x,z)
      context.scale(1,1/1.17)
      water(0,0,r*.78,1)
      context.restore()
    }
    for(const line of channels)for(const side of [-1,1]){
      for(const point of line){
        if(point.flow<.01)continue
        const {x,z,breadth,flow}=point
        water(x*side,z*side,breadth,flow)
      }
    }
    if(channels.length){
      context.globalCompositeOperation='darken'
      context.fillStyle='#ffff00'
      for(const tree of destructibles){
        if(!tree.group.name.startsWith('Pine'))continue
        context.beginPath()
        context.arc(tree.x,tree.z,tree.r*.69+.52,0,tau)
        context.fill()
      }
    }
    context.restore()
  }
  function rollingField(){
    const high=new Float32Array(positions.count)
    const margin=hypot(stepX,stepZ)+.01
    function rise(x,z){
      const basin=nois(x*.018+14.7,z*.019+53.2)
      const u=x+.26*z+6.4*basin,v=z-.22*x
      const swell=nois(u*.037+51,v*.031)
      const seam=abs(nois(u*.049+21,swell*.33+v*.062))
      const drift=nois(u*.086,v*.079+11.5)
      return 1.16*basin+.52*swell+.31*(seam-.36)+.079*drift
    }
    for(let i=0;i<=floor(high.length/2);i++){
      const x=positions.getX(i),z=-positions.getY(i)
      let clearance=min(halfX-abs(x),halfZ-abs(z))-margin
      for(const pad of levelPads){
        const dx=pad.x-x,dz=pad.z-z
        if(abs(dx)>pad.r+35||abs(dz)>pad.r+35)continue
        clearance=min(clearance,sqrt(dx*dx+dz*dz)-pad.r-margin)
      }
      if(clearance<=0)continue
      const t=min(1,clearance/30)
      const level=(rise(x,z)+rise(-x,-z))*.89
      high[i]=high[high.length-1-i]=1.75*Math.tanh(level*.79)*t*t*(3-2*t)
    }
    // Average two slope-limited envelopes. The per-axis limit also bounds each triangle's steepest ascent.
    const low=high.slice()
    function bound(at,adjacent,limit){
      high[at]=max(high[at],high[adjacent]-limit)
      low[at]=min(low[at],low[adjacent]+limit)
    }
    for(let j=0;j<=rows;j++){
      const start=j*stride
      for(let i=start+1;i<start+stride;i++)bound(i,i-1,stepX*.086)
      for(let i=start+cols-1;i>=start;i--)bound(i,i+1,stepX*.086)
    }
    for(let i=stride;i<high.length;i++)bound(i,i-stride,stepZ*.086)
    for(let i=high.length-1-stride;i>=0;i--)bound(i,i+stride,stepZ*.086)
    for(let i=0;i<high.length;i++)positions.setZ(i,(high[i]+low[i])*.5)
  }
  if(!legacy){
    if(mapSeed){
      rollingField()
      const low=snow?[.83,.89,.96]:desert?[.85,.8,.77]:[.74,.89,.89]
      const high=snow?[1.08,1.06,1.04]:desert?[1.09,1.12,1.15]:[1.22,1.09,.99]
      const tone=new Float32Array(positions.count*3)
      for(let i=0;i<positions.count;i++){
        const rise=positions.getZ(i),palette=rise>0?high:low
        for(let k=0;k<3;k++)tone[i*3+k]=1+abs(rise)*(palette[k]-1)*.63
      }
      bed.setAttribute('color',new T.BufferAttribute(tone,3))
      floorMat.vertexColors=true
    }
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),z=-positions.getY(i)
      const edge=clamp((max(abs(x)-halfX,abs(z)-halfZ)-(mapSeed?4:2))/27)
      if(mapSeed&&!edge)continue
      const relief=nois(x*.038,z*.038)+.36*nois(x*.079,z*.084)
      const shelf=(snow?16:desert?8:10)*edge*edge*(1+.55*relief)
      positions.setZ(i,mapSeed?shelf:shelf-.018+.022*relief)
    }
    bed.computeVertexNormals()
    if(mapSeed)for(const item of destructibles)item.group.position.y=terrainHeight(item.x,item.z)
  }
  const floorMesh=new T.Mesh(bed,floorMat)
  floorMesh.rotation.x=-PI/2;floorMesh.receiveShadow=true;floorMesh.name='Trails and ground'
  const grain=document.createElement('canvas')
  grain.width=grain.height=512
  const surface=grain.getContext('2d'),heightMap=surface.createImageData?.(512,512)
  if(data){
    for(let j=0;j<512;j++)for(let i=0;i<512;i++){
      const x=i/2,y=j/2
      const strata=nois(x*.25,y*.25)*.6+nois(x*.5,y*.5)*.4
      const marble=abs(nois(x/16+strata*.41,y/16))
      const c=198+strata*59+nois(x,y)*27+(sample()-.5)*65-72*max(0,1-18*marble)
      const off=(j*512+i)*4
      heightMap.data[off]=heightMap.data[off+1]=heightMap.data[off+2]=c
      heightMap.data[off+3]=255
    }
    surface.putImageData(heightMap,0,0)
  }
  const rockTex=new T.CanvasTexture(grain)
  rockTex.wrapS=rockTex.wrapT=T.RepeatWrapping;rockTex.anisotropy=4
  const stoneMaterial=new T.MeshStandardMaterial({map:rockTex,bumpMap:rockTex,bumpScale:.083,vertexColors:true,roughness:.93,side:T.DoubleSide})
  const useScans=window.terrainSurfaces&&window.fieldScans&&data
  if(!useScans)stoneMaterial.onBeforeCompile=shader=>{
    shader.uniforms.geology={value:new T.Vector2(desert?1:0,snow?1:0)}
    shader.vertexShader=`varying vec3 rockPosition, rockFace;
      #ifndef USE_INSTANCING
        attribute float rockHeight;
      #endif
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rockPosition=position;
      rockFace=normal;
      #ifndef USE_INSTANCING
        rockPosition.y=rockHeight;
      #endif
    `)
    shader.fragmentShader='varying vec3 rockPosition, rockFace; uniform vec2 geology;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=rockPosition;
      vec2 seamUV=vec2(p.x+p.z*.78,p.y+.098*p.x+.065*p.z);
      float strata=texture2D(map,seamUV*vec2(.042,.174)).r;
      float silt=texture2D(map,p.xz*.033+p.y*.021).r;
      float grit=texture2D(map,seamUV*vec2(.47,1.2)).r;
      float band=seamUV.y*mix(1.6,3.7,geology.x)+silt*2.+strata*.56;
      float crack=1.-smoothstep(.01,.08+min(.2,fwidth(band)),abs(fract(band)-.5));
      float cover=smoothstep(.12,1.12,p.y);
      float rough=clamp(.94+(strata-.76)*1.32+(grit-.76)*.62+.47*(silt-.76)-crack*.34,.33,1.62);
      float shelf=abs(rockFace.y);
      vec3 stone=diffuseColor.rgb*rough;
      float cap=smoothstep(.45,.83,shelf+(silt-.76)*.63+(grit-.76)*.5);
      stone=mix(stone,vec3(.64,.72,.81)*(.64+silt*.49),cap*geology.y);
      stone=mix(stone,stone*vec3(.69,.88,.42),cap*(1.-geology.y-geology.x)*smoothstep(.68,.93,silt));
      diffuseColor.rgb=mix(diffuseColor.rgb,stone,cover);
    `)
  }
  group.add(floorMesh)
  const grassMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  grassMat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal*=faceDirection;')
  }
  for(const {vertex,color} of blades.values()){
    const geom=new T.BufferGeometry()
    const normal=new Float32Array(vertex.length)
    for(let k=0;k<vertex.length;k+=3){
      const x=vertex[k],z=vertex[k+2]
      if(mapSeed)vertex[k+1]+=terrainHeight(x,z)
      normal[k]=.24*sin(21*x)
      normal[k+1]=.95
      normal[k+2]=.24*cos(17*z)
    }
    geom.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
    geom.setAttribute('normal',new T.BufferAttribute(normal,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(color,3))
    const stems=new T.Mesh(geom,grassMat)
    stems.name='Field grass';stems.receiveShadow=true
    group.add(stems)
  }
  blades.clear()
  for(const {vertex,color,uv} of tiles.values()){
    const geom=new T.BufferGeometry()
    const heights=new Float32Array(vertex.length/3)
    for(let k=0;k<vertex.length;k+=3){
      heights[k/3]=vertex[k+1]
      if(mapSeed&&abs(vertex[k])<halfX&&abs(vertex[k+2])<halfZ)
        vertex[k+1]+=terrainHeight(vertex[k],vertex[k+2])
    }
    geom.setAttribute('rockHeight',new T.BufferAttribute(heights,1))
    geom.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(color,3))
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geom.computeVertexNormals()
    const terrainMesh=new T.Mesh(geom,stoneMaterial)
    terrainMesh.castShadow=terrainMesh.receiveShadow=true;terrainMesh.name='Outcrops and foliage'
    group.add(terrainMesh)
  }
  tiles.clear()
  const leaves=crowns.material
  const forests=[]
  leaves.addEventListener('dispose',()=>{
    for(const cluster of forests){
      cluster.geometry.dispose()
      cluster.far?.dispose()
    }
  })
  yield {label:'Preparing terrain materials',fraction:.86}
  if(useScans){
    window.terrainSurfaces(T,theme,floorMat,stoneMaterial,rockTex,lines,width,height,pixels,wide,breeze,null,paintHabitats)
  }
  yield {label:'Preparing forest detail',fraction:.95}
  // Keep static pivots outside the scene graph. Only moving or restored props need matrix uploads.
  const transforms=new WeakMap(),hidden=new T.Matrix4().makeScale(0,0,0),tmp=new T.Matrix4()
  function dirtyProp(prop){
    const pivot=prop.group,{batch,index,base}=transforms.get(pivot)
    pivot.updateMatrix()
    batch.setMatrixAt(index,pivot.visible?tmp.multiplyMatrices(pivot.matrix,base):hidden)
    batch.instanceMatrix.addUpdateRange(index*16,16)
    batch.instanceMatrix.needsUpdate=true
  }
  for(const [kind,{geometry,items:all}] of types){
    const material=/Pine|Palm/.test(kind)?leaves:kind==='Cactus'?stoneMaterial.clone():stoneMaterial
    const cluster=material===leaves?{kind,geometry,meshes:[]}:null
    if(cluster)forests.push(cluster)
    const sectors=new Map()
    for(const item of all){
      const pos=item.pivot.position
      const sector=wide?floor(pos.x/92)+512*floor(pos.z/92):0
      if(!sectors.has(sector))sectors.set(sector,[])
      sectors.get(sector).push(item)
    }
    for(const items of sectors.values()){
    const batch=new T.InstancedMesh(geometry,material,items.length)
    batch.name=kind+' instances'
    if(batch.material===leaves){
      cluster.meshes.push(batch)
      batch.customDepthMaterial=crowns.depth
      const shade=new T.Color()
      for(let i=0;i<items.length;i++){
        const {x,z}=items[i].pivot.position
        const light=1.11+.32*nois(x*.86,z*.79),warm=nois(z*.32,x*.28)
        batch.setColorAt(i,shade.setRGB(light+.22*warm,light,light-.28*warm))
      }
    }
    batch.castShadow=batch.receiveShadow=true
    batch.frustumCulled=wide
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for(let index=0;index<items.length;index++){
      const {pivot,base}=items[index]
      transforms.set(pivot,{batch,index,base})
      pivot.updateMatrix()
      batch.setMatrixAt(index,tmp.multiplyMatrices(pivot.matrix,base))
    }
    group.add(batch)
    }
  }
  group.updateMatrixWorld(true)
  function drawTerrain(context){
    const w=context.canvas.width,h=context.canvas.height
    context.save()
    context.imageSmoothingQuality='high'
    context.drawImage(canvas,width/2-halfX*pixels,height/2-halfZ*pixels,2*halfX*pixels,2*halfZ*pixels,0,0,w,h)
    context.fillStyle=snow?'#051e31b8':desert?'#241913a8':'#061f21a1'
    context.fillRect(0,0,w,h)
    context.strokeStyle='#438e9499'
    context.lineWidth=max(1,w*2.6/halfX)
    for(const line of channels)for(const sign of [-1,1]){
      context.beginPath()
      for(const point of line)context.lineTo((1+sign*point.x/halfX)*w*.5,(1+sign*point.z/halfZ)*h*.5)
      context.stroke()
    }
    context.restore()
  }
  const bins=new Map(),binSize=16
  let largest=0
  for(const item of destructibles){
    const id=floor(item.x/binSize)+512*floor(item.z/binSize)
    if(!bins.has(id))bins.set(id,[])
    bins.get(id).push(item)
    largest=max(largest,item.r)
  }
  function nearby(x,z,r){
    const reach=r+largest,hits=[]
    const left=floor((x-reach)/binSize),right=floor((x+reach)/binSize)
    const top=floor((z-reach)/binSize),bottom=floor((z+reach)/binSize)
    for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
      const bin=bins.get(i+j*512)
      if(bin)for(const item of bin){
        if((item.x-x)**2+(item.z-z)**2<(r+item.r)**2)hits.push(item)
      }
    }
    return hits
  }
  const cover=window.makeGroundCover?.(T,{group,theme,terrainHeight,breeze,nois,mapSeed,halfX,halfZ,crowns,homes,
    width,height,pixels,relays:relays.map(site=>({...site,r:6.4})),canvas,traffic:floorMat.userData.trafficCanvas,
    detailStone:floorMat.userData.detailStone})
  let distant=false
  function vegetation(x,z,zoom,units,visible,elapsed){
    const strategic=zoom>(distant?127:146)
    if(strategic!==distant){
      distant=strategic
      for(const cluster of forests){
        const variant=Number(cluster.kind.slice(-1))||0
        cluster.far??=crowns.model(desert?2:!snow&&variant===2?1:0,variant,true)
        for(const mesh of cluster.meshes)mesh.geometry=distant?cluster.far:cluster.geometry
      }
    }
    cover?.(x,z,zoom,units,visible,elapsed)
  }
  if(cover)Object.assign(vegetation,cover)
  if(channels.length&&vegetation?.shallows){
    for(const batch of group.children)if(batch.name==='Field grass'){
      const points=batch.geometry.attributes.position
      for(let vertex=0;vertex<points.count;vertex+=3){
        if(!vegetation.shallows(points.getX(vertex),points.getZ(vertex)))continue
        for(let corner=0;corner<3;corner++)points.setY(vertex+corner,-8)
      }
    }
  }
  return {group,obstacles,relays,groundColor,destructibles,drawTerrain,nearby,breeze,vegetation,elevation,dirtyProp,hardstand:floorMat.userData.hardstand,materialsReady:floorMat.userData.materialsReady}
}

// Leaf sprays share a bark and foliage atlas, so each sector only draws once.
window.treeCanopy=function(T,winter,breeze){
  const {sin,cos,PI,max,min}=Math,tau=PI*2
  let seed=79039
  const rand=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const atlas=document.createElement('canvas')
  atlas.width=atlas.height=1024
  const pen=atlas.getContext('2d')
  const stroke=(x,y,u,v,w,ink)=>{
    pen.strokeStyle=ink;pen.lineWidth=w
    pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v);pen.stroke()
  }
  pen.lineCap='round'
  const pine=['#122a22','#1e392c','#31503b','#476845','#6c8754','#a1ad69']
  const alder=['#253927','#314c2a','#496532','#66813f','#87a052','#b7be75']
  const palm=['#383e21','#50602b','#6b7d35','#7d903a','#98a351','#bcca79']
  function tone(hues,light){
    return hues[min(5,max(0,Math.floor(light*4+rand(-1.2,1.9))))]
  }
  function leaflet(x,y,angle,size,light){
    const dx=cos(angle)*size,dy=sin(angle)*size
    const curl=rand(.32,.63)
    pen.fillStyle=tone(alder,light)
    pen.beginPath();pen.moveTo(x,y)
    pen.quadraticCurveTo(x+.32*dx-curl*dy,y+.32*dy+curl*dx,x+dx,y+dy)
    pen.quadraticCurveTo(x+.41*dx+.53*dy,y+.41*dy-.53*dx,x,y)
    pen.fill()
    pen.beginPath();pen.moveTo(x,y)
    pen.quadraticCurveTo(x+.41*dx+.53*dy,y+.41*dy-.53*dx,x+dx,y+dy)
    pen.fillStyle='#101c1547';pen.fill()
    stroke(x,y,x+dx*.85,y+dy*.85,1.1,'#d9df8061')
  }
  function firTip(x,y,angle,len,light,snow){
    const dx=cos(angle)*len,dy=sin(angle)*len
    stroke(x,y,x+dx,y+dy,3,tone(pine,light-.16))
    for(let i=0;i<27;i++){
      const t=i/27,needle=rand(6,14)*(1-.38*t)
      const dir=angle+(i%2?-1:1)*rand(.29,1.37)*(1-.54*t)
      const tipX=x+dx*t,tipY=y+dy*t
      const ink=snow&&i%3?rand()<.43?'#becfd6':'#8d9fa9':tone(pine,light+.22*t)
      stroke(tipX,tipY,tipX+cos(dir)*needle,tipY+sin(dir)*needle,rand(1.2,3.2),ink)
    }
    if(snow){
      const thickness=rand(3,10)
      stroke(x+dx*.24,y+dy*.24,x+dx*.97,y+dy*.97,thickness+4,'#81969db2')
      stroke(x+dx*.28,y+dy*.28-3,x+dx,y+dy-3,thickness,'#f0f7f8e8')
    }
  }
  function leafCluster(){
    pen.save()
    pen.scale(1,2)
    for(let i=0;i<27;i++){
      const angle=i*2.4+rand(-.18,.18)
      const radius=rand(70,100)*Math.sqrt((i+1)/27)
      const x=128+cos(angle)*radius,y=128+sin(angle)*radius
      stroke(128,128,x,y,rand(1.15,2.6),'#4a3e2b')
      for(let j=0;j<4;j++){
        const side=angle+j*1.58+rand(-.6,.6)
        const tx=x+cos(side)*9,ty=y+sin(side)*9
        const light=.14+.42*radius/96+rand(-.29,.26)
        for(let k=0;k<7;k++){
          const direction=side+k*2.4
          leaflet(tx,ty,direction,rand(7,16),light+.23*k/7)
        }
      }
    }
    pen.restore()
  }
  function spray(kind,variant){
    const fir=kind===0,fan=kind===2
    pen.save()
    pen.translate(kind*256,variant*512)
    pen.beginPath();pen.rect(3,3,250,506);pen.clip()
    if(kind===1){
      leafCluster()
      pen.restore()
      return
    }
    const count=fan?39:10
    const stem=y=>128+5*sin(y*.018+variant)+6*sin(y*.009+variant*3)
    for(let i=0;i<count;i++){
      const y=506-i*458/count,v=y-458/count
      stroke(stem(y),y,stem(v),v,1.5+7*(1-i/count),fan?'#ae9e5a':'#605039')
    }
    for(const sign of [-1,1])for(let i=0;i<count;i++){
      if(i>0&&i<count-1&&rand()<(fan?.09:.07))continue
      const t=(i+rand(.08,.94))/count
      const y=484-t*424,x=stem(y)
      const dx=sign*rand(fan?77:58,fan?110:92)*sin((fan?.06:.68)+t*(fan?2.97:2.4))**.58
      const dy=-min(y-(fan?9:54),rand(.36,1.02)*Math.abs(dx)+26)
      if(fan){
        const width=rand(2.8,8)
        pen.fillStyle=tone(palm,.27+t*.5)
        pen.beginPath();pen.moveTo(x,y)
        pen.quadraticCurveTo(x+.57*dx,y+dy*.91-width,x+dx,y+dy)
        pen.quadraticCurveTo(x+.57*dx,y+dy*.91+width,x,y+width)
        pen.fill()
        stroke(x,y,x+dx*.61,y+dy*.77,1.35,'#d8d69799')
        continue
      }
      stroke(x,y,x+dx,y+dy,2.5,'#665136')
      const snow=winter&&rand()>.26
      const lateral=Math.atan2(dy,dx)
      for(let j=0;j<9;j++){
        const q=(j+rand(.1,.95))/9,u=x+q*dx,v=y+q*dy
        const light=.09+q*.51+t*.22
        const direction=lateral+(j%2?-1:1)*rand(.35,1.1)
        firTip(u,v,direction,rand(17,37)*(1-.24*q),light,snow&&rand()>.16)
      }
      firTip(x+dx,y+dy,lateral,rand(13,23),.75,snow)
    }
    if(fir)firTip(stem(50),50,-1.55,35,.78,winter)
    pen.restore()
  }
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)spray(i,j)
  pen.fillStyle='#73604c';pen.fillRect(776,0,248,1024)
  for(let i=0;i<1300;i++){
    const x=rand(780,1015),y=rand(-41,1024),dx=rand(-7,7),dy=rand(12,72)
    const width=rand(.75,7.5)
    stroke(x,y,x+dx,y+dy,width,'#201c167a')
    stroke(x+width*.8,y+2,x+dx+width*.82,y+dy,width*.56,'#d6b88a77')
  }
  for(let i=0;i<1700;i++){
    const x=rand(776,1016),y=rand(0,1024)
    stroke(x,y,x+rand(-5,5),y+rand(-2,10),rand(.7,4),i%3?'#32261562':'#b6b58c7a')
  }
  for(let i=0;i<41;i++){
    const y=i*25+rand(0,8)
    stroke(934,y,1017,y-4,rand(3.5,8),'#28190eac')
    stroke(934,y+4,1017,y-1,3,'#e6d2a3a5')
  }
  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,vertexColors:true,alphaTest:.24,roughness:.91})
  const depth=new T.MeshDepthMaterial({map,depthPacking:T.RGBADepthPacking,side:T.DoubleSide,alphaTest:material.alphaTest})
  material.addEventListener('dispose',()=>depth.dispose())
  const wind=shader=>{
    shader.uniforms.windTime=breeze
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 origin=instanceMatrix[3].xyz;
        float age=sin(origin.x*1.837+origin.z*3.1);
        float crown=smoothstep(.16,.94,position.y);
        vec2 lean=vec2(age,cos(.713*origin.x+.914*origin.z));
        transformed.xz*=1.+.13*age+.055*lean.y;
        transformed.xz+=.042*crown*crown*lean;
        transformed.y+=.065*crown*lean.y+.075*crown*dot(lean,position.xz);
        float phase=windTime*1.51-.21*origin.x+.07*origin.z;
        float strength=.82+.4*sin(phase*.39+.1*origin.z);
        float bend=.017*sin(phase)+.006*sin(phase*2.6+position.y*5.);
        vec3 wind=vec3(.93,0.,-.34);
        transformed.xz+=strength*bend*position.y*position.y*
          vec2(dot(wind,instanceMatrix[0].xyz),dot(wind,instanceMatrix[2].xyz))/max(.05,length(instanceMatrix[0].xyz));
      #endif
    `)
  }
  depth.onBeforeCompile=wind
  material.onBeforeCompile=shader=>{
    wind(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb/=max(.59,diffuseColor.a);
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      if(vMapUv.x<.75)normal*=faceDirection;
    `).replace('#include <opaque_fragment>',`
      if(vMapUv.x<.75){
        vec3 transmission=.11*reflectedLight.indirectDiffuse;
        #if NUM_DIR_LIGHTS > 0
          vec3 sunDirection=directionalLights[0].direction;
          float backlit=max(0.,-dot(normal,sunDirection));
          vec3 eyeRay=isOrthographic?vec3(0.,0.,-1.):normalize(-vViewPosition);
          float forwardLight=pow(max(0.,dot(eyeRay,sunDirection)),4.);
          float rim=(.46+.54*(1.-diffuseColor.a))*(.046+.16*backlit+.21*forwardLight);
          transmission+=directionalLights[0].color*rim*diffuseColor.rgb*vec3(.86,1.,.53);
        #endif
        outgoingLight+=transmission;
      }
      #include <opaque_fragment>
    `)
  }
  function model(kind,variant=0,distant=false,sapling=false){
    seed=79039+kind*13471+variant*7517
    const fir=kind===0,fan=kind===2
    const points=[],normals=[],uv=[],colors=[],indices=[]
    function add(x,y,z,nx,ny,nz,u,v,shade,warm=0){
      points.push(x,y,z)
      const weight=1/max(.001,Math.hypot(nx,ny,nz))
      normals.push(nx*weight,ny*weight,nz*weight)
      colors.push(shade*(1+warm),shade,shade*(1-warm))
      uv.push(u,v)
    }
    const lean=fan?.12:rand(-.04,.04)
    function trunk(y){
      if(fan)return y*lean*(1.68-.68*y)
      if(kind!==1||sapling||distant)return y*lean
      const kink=y<.246?.024*(y-.087)/.159:y<.49?.024-.037*(y-.246)/.244:-.013+.019*(y-.49)/.319
      return y*lean+(y<.087?0:kink)
    }
    function limb(start,end,r1,r2,sides){
      const axis=end.clone().sub(start).normalize()
      const across=new T.Vector3(0,0,1).cross(axis).normalize()
      const along=axis.clone().cross(across)
      const base=points.length/3
      for(let i=0;i<=sides;i++){
        const t=i/sides,dir=across.clone().multiplyScalar(cos(t*tau)).addScaledVector(along,sin(t*tau))
        for(const [point,r] of [[start,r1],[end,r2]]){
          const flare=point.y<0&&!fan?1+.49*cos(t*tau*4):1
          const p=point.clone().addScaledVector(dir,r*flare)
          add(p.x,p.y,p.z,dir.x,dir.y,dir.z,fan?.917+.072*t:.761+.143*t,.1+.83*point.y,.34+min(.54,.98*point.y))
        }
        const a=base+i*2
        if(i<sides)indices.push(a,a+2,a+1,a+1,a+2,a+3)
      }
    }
    const root=h=>new T.Vector3(trunk(h),h,0)
    const height=fan?.824:fir?.986:.809
    if(!distant){
      limb(root(-.08),root(.087),.048,.024,8)
      if(kind===1&&!sapling){
        limb(root(.087),root(.246),.024,.021,8)
        limb(root(.246),root(.49),.021,.017,8)
      }else limb(root(.087),root(.49),.024,fan?.02:.017,8)
      limb(root(.49),root(height),fan?.02:.017,fan?.031:.004,7)
    }else limb(root(-.08),root(height),.026,.011,4)
    const variantWidth=variant%2?.86:1
    function bough(center,radius,turn,light,warm){
      const count=sapling?2:3
      for(let i=0;i<count;i++){
        const angle=turn+i*2.4+rand(-.27,.27)
        const dx=cos(angle),dz=sin(angle)
        const tilt=i===0?rand(.14,.53):rand(.86,1.71)
        const rise=sin(tilt),flat=cos(tilt)
        const rowOffset=rand()<.5?0:.5
        const offset=rand(-.22,.22)
        const start=points.length/3
        const clockwise=rand(-.8,.8)
        for(let point=0;point<5;point++){
          const u=point?cos(point*PI*.5+clockwise)*1.41:0
          const v=point?sin(point*PI*.5+clockwise)*1.41:0
          const toward=(point?-.22:.28)+offset
          const across=v*flat+toward*rise
          const height=toward*flat-v*rise
          const x=dx*across+dz*u,z=dz*across-dx*u
          const shade=light*(1+.32*height+.17*across)
          const textureU=!point?0:point<3?1:-1
          const textureV=!point?0:point===1||point===4?-1:1
          add(center.x+x*radius,center.y+height*radius*.88,center.z+z*radius,
            center.x*2.3+x,.46+height+.66*center.y,center.z*2.3+z,.375+textureU*.119,
            rowOffset+.25+textureV*.239,shade,warm)
        }
        for(let j=1;j<=4;j++)indices.push(start,start+j,start+(j%4+1))
      }
    }
    function frond(base,angle,length,rise,width,lift,tilt,exposure,warm,folded){
      const dx=cos(angle),dz=sin(angle)
      const start=points.length/3
      const bands=distant?1:fan?4:2,cols=folded&&!distant?2:1
      const rowOffset=rand()<.5?0:.5
      const twist=rand(-.51,.51),bend=rand(-.14,.14)*length
      const curl=fan?.36:fir?.48:.58
      for(let row=0;row<=bands;row++){
        const fraction=row/bands,bulge=4*fraction*(1-fraction)
        const y=base.y+rise*fraction+lift*bulge
        for(let col=0;col<=cols;col++){
          const side=2*col/cols-1
          const spread=width*side*(.75+.25*bulge)
          const cross=spread+bend*bulge
          const fold=folded?Math.abs(spread)*curl:0
          const py=y+spread*(tilt*(1-.74*fraction)+twist*fraction)-fold
          const x=base.x+dx*length*fraction+dz*cross,z=base.z+dz*length*fraction-dx*cross
          const slope=fan?.24-rise-.46*(1-2*fraction):fir?.65+.28*py:.26+1.61*(py-.36)
          const lateral=fan?.5:fir?.87:.39
          const normalX=lateral*dx+dz*side*.36+x,normalZ=lateral*dz-dx*side*.36+z
          const light=exposure*(.43+.74*fraction)*(1+.15*side*tilt)*(fan?.77:1)
          add(x,py,z,normalX,slope,normalZ,(kind+.5+side*.475)*.25,rowOffset+.009+.482*fraction,light,warm)
          if(row&&col){
            const a=start+row*(cols+1)+col,b=a-cols-1
            indices.push(b-1,a-1,a,b-1,a,b)
          }
        }
      }
    }
    if(fan){
      const count=distant?8:18
      for(let i=0;i<count;i++){
        const tier=(i+rand(.13,.88))/count
        const radius=rand(.85,1.15)*(.505-.173*tier)
        const rise=-.45+.73*tier+rand(-.041,.041)
        const spread=rand(.083,.127)*(distant?1.51:1)
        frond(root(.79+.042*tier),i*2.4+rand(-.23,.23),radius,rise,spread,
          rand(.117,.172),rand(-.72,.72),rand(.91,1.17)*(.64+.62*tier),tier<.18?.49:rand(-.04,.16),true)
      }
    }else if(fir){
      const count=distant?14:sapling?21:41
      const low=rand(.163,.232)
      for(let i=0;i<count;i++){
        const tier=(i+rand(.09,.91))/count
        const height=low+(.977-low)*tier
        const angle=i*2.4+rand(-.46,.46)
        const length=rand(.77,1.22)*(.024+.273*(1-tier)**.79)*variantWidth
        const spread=(.029+length*.41)*(distant?1.55:1)
        const rise=-length*rand(.09,.41)+.054*tier-(winter?.09*length:0)
        const lift=rand(-.008,.029)*(1-tier)
        const light=rand(.76,1.22)*(.67+.57*tier)
        const warm=rand(-.11,.13)
        frond(root(height),angle,length,rise,spread,lift,rand(-.53,.53),light,warm,true)
        if(!distant&&i%10){
          const fork=rand(.16,.56)
          const base=root(height)
          base.x+=cos(angle)*length*fork;base.z+=sin(angle)*length*fork
          base.y+=fork*rise+lift*4*fork*(1-fork)
          frond(base,angle+(i%2?1:-1)*rand(.12,1.07),length*rand(.41,.74),rand(.058,.117)*(1-.25*tier),
            spread*.86,rand(.001,.026),rand(-.69,.69),light,warm,false)
        }
      }
    }else if(distant){
      for(let i=0;i<11;i++){
        const tier=i/11
        frond(root(.31+tier*.36),i*2.4,(.41-.24*tier*tier)*variantWidth,.24,.255,.036,
          rand(-.59,.59),.73+.42*tier,rand(-.11,.16),false)
      }
    }else{
      const leaders=sapling?6:10
      for(let i=0;i<leaders;i++){
        const tier=(i+rand(.1,.9))/leaders,angle=i*2.4+rand(-.3,.3)
        const base=root(.204+.343*tier)
        const length=variantWidth*rand(.132,.185)*(1-.72*tier*tier)
        const fork=base.clone()
        fork.x+=length*cos(angle);fork.z+=length*sin(angle)
        fork.y+=rand(.15,.25)
        limb(base,fork,.014,.006,3)
        const warm=rand(-.07,.19)
        const sprays=sapling?3:4
        for(let j=0;j<sprays;j++){
          const bearing=angle+j*2.4+rand(-.39,.39)
          const out=variantWidth*rand(.081,.133)
          const tip=fork.clone()
          tip.x+=out*cos(bearing);tip.z+=out*sin(bearing)
          tip.y+=rand(-.026,.091)+.023*tier
          if(!j&&!sapling&&out>.104)limb(fork,tip,.009,.003,3)
          const light=rand(.78,1.37)*(.67+.55*tier)
          bough(tip,rand(.107,.156)*(1-.08*tier),bearing,light,warm)
        }
      }
    }
    const geometry=new T.BufferGeometry()
    for(const [name,values,width] of [['position',points,3],['normal',normals,3],['color',colors,3],['uv',uv,2]])
      geometry.setAttribute(name,new T.Float32BufferAttribute(values,width))
    geometry.setIndex(indices)
    return geometry
  }
  return {material,depth,model}
}
