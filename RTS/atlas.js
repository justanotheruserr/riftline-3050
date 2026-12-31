// Deterministic playfield shared by the match, editor, renderer and headless checks.
;(function() {
  'use strict'
  const {min,max,round,floor,abs,sin,cos,hypot,sqrt}=Math
  const cols=160,rows=108,size=cols*rows
  const clamp=(value,lo,hi)=>max(lo,min(hi,value))
  const bounded=(value,lo,hi,fallback)=>Number.isFinite(value)?clamp(value,lo,hi):fallback
  const layouts={}
  function layout(id,name,theme,description,axis,flank,waypoints){
    layouts[id]={name,theme,description,axis,flank,waypoints}
  }
  layout('heartland','Vesper Commons','grass','Race for the exchange on open farmland or secure the wooded approaches to the outer ridges.',[-8,-35],[-36,-10],[[-41,12],[-22,2]])
  layout('divide','Split Crown','snow','Climb through three granite passes. High ground widens sight while the valley roads carry vehicles.',[5,-37],[-32,-16],[[-34,18],[-19,8],[-8,4]])
  layout('delta','Braided Reach','grass','Three meandering channels divide the plain. Bridges carry traffic and shallow banks slow heavy columns.',[-16,-38],[-38,-12],[[-39,22],[-25,9],[-12,8]])
  layout('isles','Kestrel Keys','grass','Hold a chain of island crossings. The long outer causeways avoid the exposed central island.',[3,-36],[-38,-17],[[-42,20],[-29,10],[-17,12]])
  layout('city','Glass Quarter','grass','Thread the gaps between towers. Fast connected avenues cross blocks of broken ground and narrow alleys.',[-16,-33],[-32,-14],[[-48,21],[-48,1],[-18,1]])
  layout('works','Copper Exchange','desert','Industrial yards split the railway corridor. Rubble offers cover along the loading docks.',[15,-35],[-39,-8],[[-36,21],[-36,7],[-9,7]])
  layout('frost','Mirror Sound','snow','Cross a frozen sound on slick ice or take the longer road around its fractured edges.',[-5,-39],[-33,-7],[[-39,10],[-15,3]])
  layout('caldera','Ember Ring','desert','Follow the outer rim around a molten crater or cross its narrow basalt shelves to claim the central prize.',[14,-35],[-39,-11],[[-41,23],[-22,16],[-11,8]])
  layout('oasis','Saffron Wells','desert','A dry canyon winds around spring pools. Sand slows the open approaches between the wells.',[-20,-36],[-33,-9],[[-44,13],[-32,16],[-14,6]])
  layout('canopy','Orchid Maze','grass','Use forest clearings for cover and raised tracks to bypass the marshes beneath the canopy.',[12,-37],[-40,-13],[[-49,12],[-30,14],[-20,-2]])
  layout('coast','Tideglass Ports','grass','Two port towns overlook tidal inlets. Take the inland ridge or follow the waterfront across the straits.',[16,-35],[-34,-9],[[-46,9],[-23,8],[-9,1]])
  layout('continent','The Long Meridian','grass','Travel from cold peaks to coastal ports through forests, arid basins and a central trading district.',[-9,-40],[-40,-16],[[-42,15],[-29,19],[-13,4]])
  const types={},keys=[],ids={}
  function type(key,name,color,infantry,vehicle,sight,build=false,cover=0){
    ids[key]=keys.length
    keys.push(key)
    types[key]={name,color,infantry,vehicle,sight,build,cover,pass:infantry>0&&vehicle>0}
  }
  type('plain','Grassland','#77975b',1,1,1,true)
  type('road','Road','#c5ac83',1.12,1.32,1,true)
  type('forest','Forest','#315d42',.87,.56,.78,false,.17)
  type('mud','Marsh','#776d4d',.75,.53,.95)
  type('sand','Dunes','#d8ad65',.89,.81,1.06,true)
  type('snow','Snowpack','#c7dbe6',.9,.82,1,true)
  type('ice','Ice','#82c6df',.8,.94,1.03)
  type('shallow','Ford','#4998a3',.74,.44,1)
  type('water','Deep water','#1c536e',0,0,1)
  type('cliff','Steep ground','#55545b',0,0,1)
  type('ruins','Rubble','#997867',.91,.64,.9,false,.12)
  type('highland','High ground','#99965c',.94,.86,1.2,true)
  type('lava','Lava','#ec5b29',0,0,1)
  type('bridge','Causeway','#f0d595',1.09,1.18,1)
  const table=keys.map(key=>types[key])
  const brush=new Set([...keys,'raise','lower','smooth','flatten','site'])
  function normalize(input){
    const src=input&&typeof input==='object'?input:{}
    const scale=[4,7,10].includes(src.scale)?src.scale:7
    const sites=src.sites===3?3:5
    const edits=[],triggers=[]
    for(const obj of Array.isArray(src.edits)?src.edits.slice(0,256):[]){
      if(!brush.has(obj?.kind)||!Number.isFinite(obj.x)||!Number.isFinite(obj.z))continue
      const stamp={kind:obj.kind,x:clamp(obj.x,-80*scale,80*scale),z:clamp(obj.z,-54*scale,54*scale),r:bounded(obj.r,4,80,12)}
      if(obj.kind==='site'){
        if(!Number.isInteger(obj.index)||obj.index<0||obj.index>=sites)continue
        stamp.index=obj.index
      }
      edits.push(stamp)
    }
    for(const obj of Array.isArray(src.triggers)?src.triggers.slice(0,8):[]){
      if(['message','storm','grant'].includes(obj?.action))triggers.push({
        at:round(bounded(obj.at,5,1800,30)),action:obj.action,text:typeof obj.text==='string'?obj.text.slice(0,90):''})
    }
    const spec={version:1,layout:typeof src.layout==='string'&&Object.hasOwn(layouts,src.layout)?src.layout:'heartland',
      seed:floor(bounded(src.seed,1,2147483647,1)),scale,sites,
      roughness:bounded(src.roughness,.5,1.5,1),density:bounded(src.density,.5,1.5,1),
      water:bounded(src.water,.5,1.5,1),resources:bounded(src.resources,.5,1.5,1),
      day:['dusk','cycle'].includes(src.day)?src.day:'day',
      season:['heartland','delta','canopy'].includes(src.layout)&&['winter','wet'].includes(src.season)?src.season:'native',
      intensity:[.5,1.5].includes(src.intensity)?src.intensity:1,
      volatility:src.volatility==='seeded'?'seeded':'fixed',sandbox:src.sandbox===true,edits,triggers}
    const custom=src.custom
    if(custom){
      const funds=[1500,4000].includes(custom.funds)?custom.funds:2500
      const reserve=[90,360].includes(custom.reserve)?custom.reserve:180
      const deposits=[2,4].includes(custom.deposits)?custom.deposits:0
      const damage=custom.damage!==false
      if(funds!==2500||reserve!==180||deposits||!damage)spec.custom={funds,reserve,deposits,damage}
    }
    return spec
  }
  function generate(input,retry=0){
    const spec=normalize(input),layout=layouts[spec.layout],style=spec.layout
    const {roughness,density,water,scale:cell}=spec
    const halfX=80*cell,halfZ=54*cell,baseX=58*cell,baseZ=21*cell
    const land=new Uint8Array(size),heights=new Float32Array(size)
    const index=(x,z)=>clamp(floor(x/cell+80),0,cols-1)+clamp(floor(z/cell+54),0,rows-1)*cols
    const kind=(x,z)=>keys[land[index(x,z)]]
    const at=(x,z)=>table[land[index(x,z)]]
    const pos=i=>({x:(i%cols-79.5)*cell,z:(floor(i/cols)-53.5)*cell})
    let seed=(spec.seed^Math.imul(retry+1,0x9e3779b1))>>>0
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const jitter=amount=>amount*(random()*2-1)
    const lattice=Float32Array.from({length:4096},()=>jitter(1))
    const blend=(a,b,t)=>a+(b-a)*t
    function noise(x,z){
      const a=floor(x),b=floor(z),u=x-a,v=z-b
      const left=a&63,right=(a+1)&63,top=(b&63)<<6,bot=((b+1)&63)<<6
      const t=u*u*(3-2*u)
      return blend(blend(lattice[top+left],lattice[top+right],t),blend(lattice[bot+left],lattice[bot+right],t),v*v*(3-2*v))
    }
    const homes=[{x:-baseX,z:baseZ},{x:baseX,z:-baseZ}]
    const relays=[{x:0,z:0,kind:'exchange'}]
    function pair([x,z],kind){
      x=round(x+jitter(3))*cell
      z=round(z+jitter(2))*cell
      relays.push({x,z,kind},{x:-x,z:-z,kind})
    }
    pair(layout.axis,'power')
    if(spec.sites===5)pair(layout.flank,'repair')
    const roads=[]
    const tile=({x,z})=>[x/cell,z/cell]
    const start=tile(homes[0]),north=tile(relays[1]),south=tile(relays[2])
    const flank=tile(relays[3]||{x:layout.flank[0]*cell,z:layout.flank[1]*cell})
    const urban=style==='city'||style==='works'
    function road(points,swing=0){
      const line=points.map(([x,z],i)=>{
        const bend=i&&i<points.length-1&&!urban?swing:0
        return {x:cell*(x+jitter(bend)),z:cell*(z+jitter(bend))}
      })
      roads.push(line,line.map(({x,z})=>({x:-x,z:-z})))
    }
    road([start,...layout.waypoints,[0,0]],3)
    road([start,[-56,-4],flank],2.5)
    road([flank,[-29,-31],north],3)
    road([start,[-46,36],[-27,41],south],3)
    if(style==='caldera')road([north,[-12,-31],[-31,-12],[-30,12],[-17,28],south],2)
    else if(style==='city')road([flank,[flank[0],0],[0,0],[0,north[1]],north])
    else if(style==='isles')road([north,[-7,-24],[-11,-9],[0,0]],1)
    else road([north,[north[0]*.64,-22],[-8,-12],[0,0]],4)
    if(cell>=7||urban)road([flank,[-23,-11],[0,0]],3)
    if(cell>=10)road([start,[-69,4],[-62,-25],[-44,-42],north],3)
    const riverShift=jitter(4),riverTurn=.075+jitter(.022)
    const boulder=.78-.12*roughness,wet=.82-.21*water,trees=.76-.36*density
    const grass=layout.theme==='snow'||spec.season==='winter'?'snow':layout.theme==='desert'?'sand':'plain'
    function classify(x,z,n,w,d){
      const river=x-(7+riverShift)*sin(z*riverTurn)-3.7*sin(z*.21)
      const stream=abs(river),ax=abs(x),az=abs(z),radius=sqrt(x*x+z*z)
      const stand=n*.6+d*.4>trees,stone=w>boulder
      switch(style){
        case 'divide':{
          const distance=abs(x+6*sin(z*.115)+n*4)
          if(distance<5*roughness+4||stone&&distance<33)return 'cliff'
          if(distance<19+4*w)return 'highland'
          if(n< -wet)return 'ice'
          return stand?'forest':'snow'
        }
        case 'delta':{
          const channel=min(stream,abs(stream-23-7*sin(z*.09+1.2)-n*5))
          if(channel<3*water)return 'water'
          if(channel<4.3*water)return 'shallow'
          if(channel<6.5*water)return 'mud'
          return stand?'forest':stone?'highland':'plain'
        }
        case 'isles':{
          const edge=min(radius-14,hypot((ax-60)*.73,az-22)-19,
            hypot(x+38,z+17)-13,hypot(x-38,z-17)-13,hypot(ax-4,az-36)-12,
            hypot(ax-29,az-13)-8,hypot(ax-29,az-41)-8)
          const shore=edge+3.6*n+1.4*w+4*(water-1)
          if(shore>1.6)return 'water'
          if(shore>0)return 'shallow'
          if(shore> -3)return 'sand'
          return stone?'cliff':stand?'forest':'plain'
        }
        case 'city':{
          const lane=min(abs((ax+8)%16-8),abs((az+6)%12-6))
          if(lane<1.7)return 'road'
          if(abs(ax-57)<2.2*water&&az<35)return 'water'
          if(lane>3&&w>-.5*roughness)return 'cliff'
          return n< -trees?'forest':w<-.45?'plain':'ruins'
        }
        case 'works':{
          const bay=abs(ax-34)+.25*az
          if(az>31&&bay<13*water)return 'water'
          if(abs(az-7)<1.8||abs(ax-36)<1.7)return 'road'
          if(az<30&&ax<51){
            if((ax+3)%18<9*roughness&&(az+5)%13<6)return 'cliff'
            return w< -trees?'mud':'ruins'
          }
          return stone?'highland':n>trees?'ruins':'sand'
        }
        case 'frost':{
          const channel=abs(x+11*sin(z*.072)+w*5)
          if(channel<16*water)return n<-.46||channel<2&&az>18?'water':'ice'
          return stone?'cliff':stand?'forest':n< -wet?'highland':'snow'
        }
        case 'caldera':{
          const ring=radius+3*n+2*d
          if(abs(ring-21)<4.6*water||w>.7&&radius<43)return 'lava'
          if(abs(ring-24)<6.5*roughness)return 'cliff'
          if(abs(ring-22)<11)return 'highland'
          return n>trees?'ruins':stone?'cliff':'sand'
        }
        case 'oasis':{
          const lake=min(hypot(ax-24,az-29),hypot(x+43,z-1),hypot(x-43,z+1),hypot(ax-5,az-15))+w*3
          if(lake<6*water)return 'water'
          if(lake<8*water)return 'shallow'
          if(lake<13*water)return stand?'forest':'plain'
          if(abs(az-23-9*sin(ax*.102)+n*4)<2*roughness)return 'cliff'
          return stone?'highland':'sand'
        }
        case 'canopy':
          if(w< -wet)return 'water'
          if(w< -.34/water)return 'mud'
          if(n*.68+d*.32>trees-.6)return 'forest'
          return stone?'cliff':'plain'
        case 'coast':{
          const shore=az-(39+10*sin(x*.091)+5*n+4*w-8*(water-1))
          if(shore>1)return 'water'
          if(shore> -1)return 'shallow'
          if(shore> -6)return 'sand'
          if(shore> -14)return stand?'ruins':'road'
          if(abs(z+6*sin(x*.16))<4.7*roughness)return w>.1?'cliff':'highland'
          return stand?'forest':'plain'
        }
        case 'continent':
          if(stream<3.4*water)return az>32?'ice':'water'
          if(az>36&&ax>48-5*w)return 'water'
          if(az>25&&x*z<0)return stone?'cliff':stand?'forest':'snow'
          if(ax>35&&x*z>0)return n< -wet?'shallow':stone?'highland':'sand'
          if(radius<17)return w>.36?'cliff':'ruins'
          return stand?'forest':stone?'highland':d< -wet?'mud':'plain'
        default:
          if(w< -wet&&radius>21)return 'water'
          if(abs(radius-24+n*5)<2*roughness&&ax>7)return 'cliff'
          return stand?'forest':stone?'highland':w<-.45?'mud':'plain'
      }
    }
    function surface(key,base){
      switch(key){
        case 'cliff':return urban?1.8:3.1+2.45*base
        case 'water':return -.48
        case 'shallow':return -.1
        case 'bridge':return .12
        case 'ice':return .01
        case 'lava':return -.3
        case 'highland':return 1.55+base
        default:return base
      }
    }
    for(let i=0;i<size/2;i++){
      const x=i%cols-79.5,z=floor(i/cols)-53.5
      // Pair large-scale noise samples so the equator has no sudden texture seam.
      const n=.68*(noise(x*.088,z*.088)+noise(-x*.088,-z*.088))
      const w=.69*(noise(27+x*.13,z*.136)+noise(27-x*.13,-z*.136))
      const d=.65*(noise(14+x*.24,z*.24)+noise(14-x*.24,-z*.24))
      let key=classify(x,z,n,w,d)
      if(spec.season==='winter'){
        if(key==='plain'||key==='mud')key='snow'
        if(key==='shallow'||key==='water'&&n>-.22)key='ice'
      }else if(spec.season==='wet'){
        if(key==='mud'&&n<.1)key='shallow'
        if(key==='plain'&&w<-.08)key='mud'
      }
      const base=.16+roughness*max(0,.67+.72*n+.31*w+.14*d)
      land[i]=land[size-1-i]=ids[key]
      heights[i]=heights[size-1-i]=surface(key,base)
    }
    function paintSegment(a,b,r){
      const dx=b.x-a.x,dz=b.z-a.z,length=dx*dx+dz*dz||1
      const left=max(0,floor((min(a.x,b.x)-r)/cell)+80),right=min(159,floor((max(a.x,b.x)+r)/cell)+80)
      const top=max(0,floor((min(a.z,b.z)-r)/cell)+54),bottom=min(107,floor((max(a.z,b.z)+r)/cell)+54)
      for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
        const x=(col-79.5)*cell-a.x,z=(row-53.5)*cell-a.z
        const t=clamp((x*dx+z*dz)/length,0,1)
        if((x-t*dx)**2+(z-t*dz)**2>r*r)continue
        const i=row*cols+col,key=keys[land[i]]
        const bridge=['water','shallow','ice','lava','bridge'].includes(key)
        land[i]=ids[bridge?'bridge':'road']
        heights[i]=bridge?.12:clamp(heights[i]*.48,.24,.88)
      }
    }
    for(const [route,line] of roads.entries()){
      const width=(route<2?1.96:1.45)+retry*.6
      for(let j=1;j<line.length;j++)paintSegment(line[j-1],line[j],width*cell)
    }
    function stamp(x,z,r,fn){
      const minX=max(0,floor((x-r)/cell)+80),maxX=min(cols-1,floor((x+r)/cell)+80)
      const minZ=max(0,floor((z-r)/cell)+54),maxZ=min(rows-1,floor((z+r)/cell)+54)
      for(let row=minZ;row<=maxZ;row++)for(let col=minX;col<=maxX;col++){
        const gap=hypot((col-79.5)*cell-x,(row-53.5)*cell-z)
        if(gap<=r)fn(row*cols+col,gap/r)
      }
    }
    for(const point of homes.concat(relays)){
      const home=!point.kind
      const radius=home?max(46,cell*6.2):max(14,cell*2.9)
      stamp(point.x,point.z,radius,i=>{
        const crossing=land[i]===ids.bridge
        land[i]=land[i]===ids.road||crossing?ids.road:ids[grass]
        heights[i]=.54
      })
    }
    for(const edit of spec.edits){
      const {kind:key,x,z,r}=edit
      if(key==='site'){
        const i=edit.index
        if(i===0&&!spec.sandbox)continue
        Object.assign(relays[i],{x,z})
        if(!spec.sandbox)Object.assign(relays[i%2?i+1:i-1],{x:-x,z:-z})
        continue
      }
      const source=key==='smooth'?heights.slice():heights
      const target=heights[index(x,z)]
      const apply=(i,t)=>{
        if(Object.hasOwn(ids,key)){
          land[i]=ids[key]
          heights[i]=surface(key,clamp(heights[i],.35,1.25))
          return
        }
        if(!table[land[i]].pass||[ids.bridge,ids.shallow,ids.ice].includes(land[i]))return
        const delta=(1-.75*t)*cell*.18
        if(key==='raise'||key==='lower')heights[i]=clamp(heights[i]+(key==='raise'?delta:-delta),.12,9)
        if(key==='flatten')heights[i]=clamp(target,.12,9)
        if(key==='smooth'){
          const top=i>=cols?i-cols:i,bot=i<size-cols?i+cols:i
          const left=i%cols?i-1:i,right=i%cols<cols-1?i+1:i
          heights[i]=clamp((source[top]+source[bot]+source[left]+source[right]+source[i]*2)/6,.12,9)
        }
      }
      stamp(x,z,max(r,cell*.72),(i,t)=>{
        apply(i,t)
        if(!spec.sandbox)apply(size-1-i,t)
      })
    }
    // Bound walkable grades at banks and raised pads. Cliff cells stay impassable.
    for(let pass=0;pass<4;pass++){
      for(let j=0;j<size;j++){
        const i=pass%2?size-1-j:j
        if(!table[land[i]].pass)continue
        let edge=heights[i]
        if(i>=cols)edge=min(edge,heights[i-cols])
        if(i<size-cols)edge=min(edge,heights[i+cols])
        if(i%cols)edge=min(edge,heights[i-1])
        if(i%cols<cols-1)edge=min(edge,heights[i+1])
        heights[i]=min(heights[i],edge+cell*.26)
      }
    }
    function height(x,z){
      const u=clamp(x/cell+79.5,0,cols-1.00001),v=clamp(z/cell+53.5,0,rows-1.00001)
      const col=floor(u),row=floor(v),i=row*cols+col
      return blend(blend(heights[i],heights[i+1],u-col),blend(heights[i+cols],heights[i+cols+1],u-col),v-row)
    }
    function fits(x,z,r,build){
      if(abs(x)+r>halfX||abs(z)+r>halfZ)return false
      if(!r)return build?at(x,z).build:at(x,z).pass
      const left=max(0,floor((x-r)/cell+80)),right=min(cols-1,floor((x+r)/cell+80))
      const top=max(0,floor((z-r)/cell+54)),bottom=min(rows-1,floor((z+r)/cell+54))
      let low=Infinity,high=-Infinity
      for(let j=top;j<=bottom;j++)for(let k=left;k<=right;k++){
        const dx=max(0,abs((k-79.5)*cell-x)-cell*.5),dz=max(0,abs((j-53.5)*cell-z)-cell*.5)
        if(dx*dx+dz*dz>=r*r)continue
        const i=j*cols+k
        if(build){
          if(!table[land[i]].build)return false
          low=min(low,heights[i])
          high=max(high,heights[i])
        }else if(!table[land[i]].pass)return false
      }
      return !build||high-low<=.64+.11*r
    }
    const passable=(x,z,r=0)=>fits(x,z,r,false)
    const canBuild=(x,z,r=0)=>fits(x,z,r,true)
    function resolve(unit){
      const {x,z,r}=unit
      if(passable(x,z,r))return
      const center=index(x,z),col=center%cols,row=floor(center/cols)
      let best=Infinity
      for(let ring=1;ring<=max(cols,rows);ring++){
        for(let j=max(row-ring,0);j<=min(row+ring,rows-1);j++)for(let k=max(col-ring,0);k<=min(col+ring,cols-1);k++){
          if(ring>1&&max(abs(j-row),abs(k-col))!==ring||!table[land[j*cols+k]].pass)continue
          const cx=(k-79.5)*cell,cz=(j-53.5)*cell,margin=cell*.5-r-.005
          const px=clamp(x,cx-margin,cx+margin),pz=clamp(z,cz-margin,cz+margin)
          const dist=(x-px)**2+(z-pz)**2
          if(dist<best){unit.x=px;unit.z=pz;best=dist}
        }
        if(best<Infinity)return
      }
    }
    const nav=makeGraph(land,heights,cell)
    const atlas={spec,layout,cell,cols,rows,halfX,halfZ,baseX,baseZ,relays,roads,obstacles:[],kind,at,height,
      canBuild,passable,resolve,nav,index,pos}
    atlas.validation=validate(atlas,homes)
    atlas.deposits=[]
    if(spec.custom?.deposits&&atlas.validation.ok){
      // Every validated relay is reachable from both starts. Limit both halves
      // of each pair to a short walk from a relay, including on edited maps.
      const nearby=relays.map(site=>{
        const reachable=new Set([index(site.x,site.z)])
        let edge=Array.from(reachable)
        for(let distance=cell;distance<=48&&edge.length;distance+=cell){
          const next=[]
          for(const node of edge)for(let dir=0;dir<4;dir++){
            if(!(nav.edges[node]&(1<<dir)))continue
            const neighbor=node+nav.offsets[dir]
            if(reachable.has(neighbor))continue
            reachable.add(neighbor)
            next.push(neighbor)
          }
          edge=next
        }
        return reachable
      })
      const clear=point=>{
        const gap=other=>hypot(other.x-point.x,other.z-point.z)
        return passable(point.x,point.z,5)&&hypot(point.x,point.z)>=10&&
          homes.every(home=>gap(home)>60)&&relays.every(site=>gap(site)>=12)&&
          atlas.deposits.every(other=>gap(other)>=18)
      }
      for(let pair=0;pair<spec.custom.deposits/2;pair++){
        const preferred=pair===1&&relays.length===5?3:1
        const direction=random()*2*Math.PI
        let best=Infinity,selected
        for(const [siteIndex,candidates] of nearby.entries()){
          const origin=relays[siteIndex]
          for(const node of candidates){
            if(!nearby.some(set=>set.has(size-1-node)))continue
            const point=pos(node),mirror={x:-point.x,z:-point.z}
            if(!clear(point)||!clear(mirror))continue
            const score=(siteIndex===preferred?0:60)+hypot(point.x-origin.x-17*cos(direction),point.z-origin.z-17*sin(direction))
            if(score<best){best=score;selected=[point,mirror]}
          }
        }
        if(!selected){
          atlas.validation.ok=false
          atlas.validation.errors.push('Clear more open land near the relays or reduce the number of deposits.')
          break
        }
        atlas.deposits.push(...selected)
      }
    }
    if(!atlas.validation.ok&&!spec.edits.length&&retry<2)return generate(spec,retry+1)
    atlas.validation.retries=retry
    let hash=2166136261
    const feed=number=>{hash=Math.imul(hash^number,16777619)}
    const recipe=JSON.stringify(spec)
    for(let i=0;i<recipe.length;i++)feed(recipe.charCodeAt(i))
    for(let i=0;i<size;i++){
      feed(land[i])
      feed(round(heights[i]*1000))
    }
    for(const point of relays){feed(round(point.x*100));feed(round(point.z*100))}
    for(const point of atlas.deposits){feed(round(point.x*100));feed(round(point.z*100))}
    atlas.signature='A1-'+(hash>>>0).toString(16).padStart(8,'0')
    return atlas
  }
  // Neighbours are tile centres. At the smallest scale, even a heavy unit
  // clears the edge of its tile. Diagonal edges require both flanks open.
  function makeGraph(land,heights,cell){
    const edges=new Uint8Array(size)
    const wet=new Uint8Array(size)
    const infantry=new Float32Array(size),vehicle=new Float32Array(size)
    const offsets=[1,-1,cols,-cols,cols+1,cols-1,1-cols,-1-cols]
    for(let i=0;i<size;i++){
      const type=table[land[i]]
      if(!type.pass)continue
      if(land[i]===ids.mud||land[i]===ids.shallow||land[i]===ids.ice)wet[i]=1
      infantry[i]=1/type.infantry
      vehicle[i]=1/type.vehicle
      let mask=0
      if(i%cols<cols-1&&table[land[i+1]].pass)mask|=1
      if(i%cols&&table[land[i-1]].pass)mask|=2
      if(i<size-cols&&table[land[i+cols]].pass)mask|=4
      if(i>=cols&&table[land[i-cols]].pass)mask|=8
      if((mask&5)===5&&table[land[i+cols+1]].pass)mask|=16
      if((mask&6)===6&&table[land[i+cols-1]].pass)mask|=32
      if((mask&9)===9&&table[land[i-cols+1]].pass)mask|=64
      if((mask&10)===10&&table[land[i-cols-1]].pass)mask|=128
      edges[i]=mask
    }
    return {edges,infantry,vehicle,offsets,land,heights,cell,wet}
  }
  function validate(atlas,homes){
    const {relays,index,cell,nav,passable,canBuild,spec}=atlas
    const {edges,offsets,land}=nav
    const errors=[],warnings=[],starts=[]
    const bases=homes.map(p=>index(p.x,p.z))
    // Coordinates may lie on boundaries. Use mirrored cells at the opposite
    // start so neither side benefits from the raster's rounding direction.
    bases[1]=size-1-bases[0]
    const siteCells=relays.map(p=>index(p.x,p.z))
    const heap=new Int32Array(size),position=new Int32Array(size)
    const cost=new Float64Array(size),travel=new Float64Array(size)
    let length=0
    function enqueue(node){
      let k=position[node]
      if(k<0)k=length++
      while(k>0){
        const p=(k-1)>>1,ancestor=heap[p]
        if(cost[ancestor]<=cost[node])break
        heap[k]=ancestor
        position[ancestor]=k
        k=p
      }
      heap[k]=node
      position[node]=k
    }
    function dequeue(){
      const root=heap[0],last=heap[--length]
      let k=0
      while(k*2+1<length){
        let child=k*2+1
        if(child+1<length&&cost[heap[child+1]]<cost[heap[child]])child++
        if(cost[last]<=cost[heap[child]])break
        heap[k]=heap[child]
        position[heap[k]]=k
        k=child
      }
      heap[k]=last
      position[last]=k
      return root
    }
    const targetFlag=new Uint8Array(size)
    function measure(team,profile,stats){
      const start=bases[team],speed=nav[profile]
      const targets=relays.map((point,i)=>{
        if(spec.sandbox||!team)return siteCells[i]
        return size-1-siteCells[i===0?0:i%2?i+1:i-1]
      })
      cost.fill(Infinity)
      travel.fill(Infinity)
      position.fill(-1)
      targetFlag.fill(0)
      for(const i of targets)targetFlag[i]=1
      let remain=targets.length
      length=0
      cost[start]=travel[start]=0
      enqueue(start)
      while(length){
        const current=dequeue()
        if(targetFlag[current]&&!--remain)break
        const mask=edges[current]
        for(let j=0;j<8;j++){
          if(!(mask&1<<j))continue
          const next=current+offsets[j]
          const distance=j<4?cell:cell*Math.SQRT2
          const candidate=cost[current]+distance*.5*(speed[current]+speed[next])
          if(candidate>=cost[next]-1e-6)continue
          cost[next]=candidate
          travel[next]=travel[current]+distance
          enqueue(next)
        }
      }
      const values=array=>targets.map(i=>round(array[i]*100)/100)
      stats[profile]=values(cost)
      stats[profile+'Distance']=values(travel)
      if(stats[profile].some(value=>!Number.isFinite(value)))errors.push('Open a '+profile+' route from start '+(team+1)+' to every site.')
    }
    // Verify that each half of the central boundary can independently carry
    // traffic, retaining one usable crossing if the central exchange is lost.
    function crossing(direction){
      const seen=new Uint8Array(size)
      seen[bases[0]]=1
      heap[0]=bases[0]
      let end=1
      for(let cursor=0;cursor<end;cursor++){
        const node=heap[cursor]
        if(node===bases[1])return true
        for(let j=0;j<4;j++){
          if(!(edges[node]&1<<j))continue
          const next=node+offsets[j]
          if(seen[next])continue
          if(abs(next%cols-79.5)<1&&(floor(next/cols)-53.5)*direction<8)continue
          seen[next]=1
          heap[end++]=next
        }
      }
      return false
    }
    const alternatives=Number(crossing(-1))+Number(crossing(1))
    if(alternatives<2)errors.push('Add a second crossing away from the central lane.')
    for(const [i,p] of relays.entries()){
      if(!passable(p.x,p.z,6.5))errors.push('Clear impassable terrain around site '+(i+1)+'.')
      if(relays.slice(0,i).some(q=>hypot(q.x-p.x,q.z-p.z)<18)||homes.some(q=>hypot(q.x-p.x,q.z-p.z)<42))
        errors.push('Move site '+(i+1)+' farther from starts and other sites.')
    }
    const structures=[[0,0,5],[10,3,3],[5,-10,4],[-10,-4,3.5],[-3,14,7.8]]
    for(const [team,home] of homes.entries()){
      const stats={buildable:0,highGround:0,wetCells:0}
      const sign=team?-1:1
      if(!passable(home.x,home.z,25)||structures.some(([x,z,r])=>!canBuild(home.x+x*sign,home.z+z*sign,r)))
        errors.push('Clear a level base pad at start '+(team+1)+'.')
      for(let x=-28;x<=28;x+=2)for(let z=-28;z<=28;z+=2){
        if(hypot(x,z)>28||structures.some(([a,b,r])=>hypot(a-x,b-z)<r+4.7))continue
        if(canBuild(home.x+x*sign,home.z+z*sign,3.5))stats.buildable++
      }
      if(stats.buildable<120)errors.push('Increase buildable land at start '+(team+1)+'.')
      for(let i=0;i<size;i++)if(Number(i%cols>=80)===team){
        if(land[i]===ids.highland)stats.highGround++
        if(land[i]===ids.shallow||land[i]===ids.mud||land[i]===ids.ice)stats.wetCells++
      }
      measure(team,'infantry',stats)
      measure(team,'vehicle',stats)
      starts.push(stats)
    }
    function gap(a,b){
      return Number.isFinite(a+b)?100*abs(a-b)/max(1,a,b):100
    }
    let imbalance=gap(starts[0].buildable,starts[1].buildable)
    for(const profile of ['infantry','vehicle'])for(let i=0;i<relays.length;i++){
      const other=i===0?0:i%2?i+1:i-1
      imbalance=max(imbalance,gap(starts[0][profile][i],starts[1][profile][other]))
    }
    imbalance=round(imbalance*100)/100
    if(imbalance>7)(spec.sandbox?warnings:errors).push('Adjust roads or pads to narrow the '+imbalance+'% starting advantage.')
    return {ok:errors.length===0,errors,warnings,starts,alternatives,imbalance}
  }
  window.Atlas={layouts,types,normalize,generate}
})()
