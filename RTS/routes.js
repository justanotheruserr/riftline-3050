// A* over the battlefield with exact line tests against expanded scenery circles.
;(function(){
const preparedRoutes=new WeakMap()
window.findRoute = function(start,end,r,obstacles,fine=false,atlas=null,environment=null) {
  if(atlas)return terrainRoute(start,end,r,obstacles,atlas,environment)
  const {halfX,halfZ,scale}=window.FIELD||{halfX:320,halfZ:216,scale:4}
  const xmin=-halfX+r, xmax=halfX-r, zmin=-halfZ+r, zmax=halfZ-r
  const {min,max,round,hypot}=Math
  const clamp=(n,a,b)=>max(a,min(b,n))
  let cache=preparedRoutes.get(obstacles)
  if(!cache&&Object.isFrozen(obstacles)){
    cache=new Map()
    preparedRoutes.set(obstacles,cache)
  }
  let prepared=cache?.get(r)
  if(!prepared){
    prepared={blocked:obstacles.map(o=>({x:o.x,z:o.z,r:o.r+r+.035})),graphs:new Map()}
    cache?.set(r,prepared)
  }
  const {blocked}=prepared
  const goal={x:clamp(end.x,xmin,xmax),z:clamp(end.z,zmin,zmax)}
  // Newly placed structures can temporarily overlap a moving unit. Let it exit.
  let lastBlocker=null
  function clear(a,b,list=blocked){
    const dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz
    for(let i=list===blocked&&lastBlocker?-1:0;i<list.length;i++){
      const o=i<0?lastBlocker:list[i],x=o.x-a.x,z=o.z-a.z,k=x*dx+z*dz
      if(a===start && k<=0)continue
      const t=k<=0?0:k>=d2?1:k/d2
      if((x-t*dx)**2+(z-t*dz)**2<o.r*o.r){
        if(list===blocked)lastBlocker=o
        return false
      }
    }
    return true
  }
  if(clear(start,goal))return [goal]
  const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
  let target=goal,nearest=Infinity
  if(!clear(goal,goal)){
    for(const o of blocked){
      if(distance(goal,o)>o.r+7)continue
      const angle=Math.atan2(goal.z-o.z,goal.x-o.x)
      for(let j=0;j<32;j++){
        const t=angle+j*Math.PI/16
        const p={x:clamp(o.x+(o.r+.015)*Math.cos(t),xmin,xmax),
                 z:clamp(o.z+(o.r+.015)*Math.sin(t),zmin,zmax)}
        const score=distance(goal,p)+.018*distance(start,p)
        if(score<nearest&&clear(p,p)){nearest=score;target=p}
      }
    }
    if(clear(start,target))return [target]
  }
  const density=fine?scale:min(scale,2)
  const cols=round(110*density)+1,rows=round(75*density)+1
  const sx=(xmax-xmin)/(cols-1),sz=(zmax-zmin)/(rows-1)
  const ix=round((start.x-xmin)/sx),iz=round((start.z-zmin)/sz)
  const key=[rows,cols,halfX,halfZ].join('/')
  const graph=prepared.graphs.get(key)
  const costs=graph?.costs||new Float64Array(rows*cols)
  costs.fill(Infinity)
  // Each cell stores all circles touched by a step originating in it.
  const cells=graph?.cells||new Map(),tile=24
  const margin=max(sx,sz)
  if(!graph&&scale>=4)for(const o of blocked){
    const x1=Math.floor((o.x-o.r-margin)/tile),x2=Math.floor((o.x+o.r+margin)/tile)
    const z1=Math.floor((o.z-o.r-margin)/tile),z2=Math.floor((o.z+o.r+margin)/tile)
    for(let x=x1;x<=x2;x++)for(let z=z1;z<=z2;z++){
      const id=x+z*512
      if(!cells.has(id))cells.set(id,[])
      cells.get(id).push(o)
    }
  }
  if(!graph&&!fine)prepared.graphs.set(key,{costs,cells})
  const heap=[]
  function push(p){
    let i=heap.length
    while(i>0){
      const parent=(i-1)>>1
      if(heap[parent].f<=p.f)break
      heap[i]=heap[parent];i=parent
    }
    heap[i]=p
  }
  function pop(){
    const first=heap[0],last=heap.pop()
    if(heap.length){
      let i=0
      while(i*2+1<heap.length){
        let j=i*2+1
        if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++
        if(heap[j].f>=last.f)break
        heap[i]=heap[j];i=j
      }
      heap[i]=last
    }
    return first
  }
  function offer(i,j,parent,near=blocked){
    if(i<0||i>=cols||j<0||j>=rows)return
    const index=j*cols+i,x=xmin+i*sx,z=zmin+j*sz
    const g=(parent.g||0)+hypot(parent.x-x,parent.z-z)
    if(costs[index]<=g+.00001)return
    const p={x,z,index,i,j,g,parent,f:g+1.06*hypot(target.x-x,target.z-z)}
    if(near&&!clear(parent,p,near))return
    costs[index]=g
    push(p)
  }
  for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++)offer(i,j,start)
  let best=start,bestDist=distance(start,goal)
  while(heap.length){
    const p=pop()
    if(costs[p.index]<p.g)continue
    const d=distance(p,goal)
    if(d<bestDist){best=p;bestDist=d}
    if(clear(p,target)){best={...target,parent:p};break}
    const near=scale>=4?cells.get(Math.floor(p.x/tile)+512*Math.floor(p.z/tile))||null:blocked
    for(let i=p.i-1;i<=p.i+1;i++)for(let j=p.j-1;j<=p.j+1;j++)offer(i,j,p,near)
  }
  if(density<scale&&best!==start&&distance(best,target)>max(sx,sz))return window.findRoute(start,end,r,obstacles,true)
  const route=[]
  while(best!==start){
    route.push({x:best.x,z:best.z})
    let prev=best.parent
    while(prev!==start&&clear(prev.parent,best))prev=prev.parent
    best=prev
  }
  return route.reverse()
}

const terrainCaches=new WeakMap()
const {abs,floor,min,max,ceil,sqrt,cos,sin}=Math
const clip=(n,a,b)=>max(a,min(b,n))
function crosses(ax,az,bx,bz,o,r,exiting){
  const dx=bx-ax,dz=bz-az,x=o.x-ax,z=o.z-az
  const dot=x*dx+z*dz
  if(exiting&&dot<=0)return false
  const t=dot>0?min(1,dot/(dx*dx+dz*dz)):0
  return (x-dx*t)**2+(z-dz*t)**2<(o.r+r)**2
}
// All static tile edges are shared. Only edges close to a live building
// need additional circle tests, cached for each frozen wall set and radius.
function structureGraph(atlas,obstacles,r){
  const {nav,halfX,halfZ,cols,rows,cell}=atlas
  const edges=nav.edges.slice()
  for(const o of obstacles){
    const margin=o.r+r+cell*1.5
    const left=max(0,floor((o.x+halfX-margin)/cell))
    const right=min(cols-1,floor((o.x+halfX+margin)/cell))
    const top=max(0,floor((o.z+halfZ-margin)/cell))
    const bottom=min(rows-1,floor((o.z+halfZ+margin)/cell))
    for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
      const i=row*cols+col,ax=(col+.5)*cell-halfX,az=(row+.5)*cell-halfZ
      for(let j=0;j<8;j++){
        if(!(edges[i]&1<<j))continue
        const k=i+nav.offsets[j],bx=(k%cols+.5)*cell-halfX,bz=(floor(k/cols)+.5)*cell-halfZ
        if(crosses(ax,az,bx,bz,o,r,false))edges[i]&=~(1<<j)
      }
    }
  }
  return edges
}
function scratch(atlas){
  const size=atlas.cols*atlas.rows
  return {cost:new Float64Array(size),priority:new Float64Array(size),parent:new Int32Array(size),
    heap:new Int32Array(size),positions:new Int32Array(size),risk:new Float32Array(size),touched:[],
    walls:new WeakMap(),targets:new Float64Array(size)}
}
function terrainRoute(start,end,r,obstacles,atlas,environment){
  const {nav,halfX,halfZ,cell,cols,rows,index,pos}=atlas
  const profile=start.code?start.code[0]==='I'?'infantry':'vehicle':r<.8?'infantry':'vehicle'
  const baseCost=nav[profile]
  let cache=terrainCaches.get(atlas)
  if(!cache){cache=scratch(atlas);terrainCaches.set(atlas,cache)}
  const {cost,priority,parent,heap,positions,risk,touched,targets}=cache
  const clearance=r+.012
  const goal={x:clip(end.x,r-halfX,halfX-r),z:clip(end.z,r-halfZ,halfZ-r)}
  function valid(x,z){
    if(!atlas.passable(x,z,r))return false
    for(const o of obstacles)if((o.x-x)**2+(o.z-z)**2<(o.r+clearance)**2)return false
    return true
  }
  if(!valid(goal.x,goal.z)){
    let best=Infinity,px=goal.x,pz=goal.z
    function consider(x,z){
      const score=(x-goal.x)**2+(z-goal.z)**2+.0001*((x-start.x)**2+(z-start.z)**2)
      if(score<best&&valid(x,z)){best=score;px=x;pz=z}
    }
    for(const o of obstacles){
      if((o.x-goal.x)**2+(o.z-goal.z)**2>(o.r+clearance+cell)**2)continue
      const angle=Math.atan2(goal.z-o.z,goal.x-o.x)
      for(let j=0;j<24;j++){
        const t=angle+j*Math.PI/12
        consider(o.x+(o.r+clearance+.02)*cos(t),o.z+(o.r+clearance+.02)*sin(t))
      }
    }
    const ci=index(goal.x,goal.z),cx=ci%cols,cz=floor(ci/cols)
    for(let ring=0;ring<max(cols,rows)&&ring*cell<sqrt(best)+cell;ring++){
      for(let z=max(0,cz-ring);z<=min(rows-1,cz+ring);z++)for(let x=max(0,cx-ring);x<=min(cols-1,cx+ring);x++){
        if(max(abs(x-cx),abs(z-cz))!==ring||!baseCost[x+z*cols])continue
        const left=x*cell-halfX,top=z*cell-halfZ
        consider(clip(goal.x,left+r+.01,left+cell-r-.01),clip(goal.z,top+r+.01,top+cell-r-.01))
        consider(left+cell*.5,top+cell*.5)
      }
    }
    if(best===Infinity)return []
    goal.x=px;goal.z=pz
  }
  // Test a swept footprint one column at a time. The rounded corners also
  // allow a unit nudged by its formation to exit a tight diagonal gap.
  function clear(a,b){
    const dx=b.x-a.x,dz=b.z-a.z
    const left=max(0,floor((min(a.x,b.x)-r+halfX)/cell)),right=min(cols-1,floor((max(a.x,b.x)+r+halfX)/cell))
    for(let x=left;x<=right;x++){
      const edge=x*cell-halfX
      const first=dx?clip((edge-r-a.x)/dx,0,1):0,last=dx?clip((edge+cell+r-a.x)/dx,0,1):1
      const z0=a.z+dz*first,z1=a.z+dz*last
      const top=max(0,floor((min(z0,z1)+halfZ-r)/cell)),bottom=min(rows-1,floor((max(z0,z1)+halfZ+r)/cell))
      for(let z=top;z<=bottom;z++)if(!baseCost[x+z*cols]){
        const bank=z*cell-halfZ
        if(min(z0,z1)<bank+cell&&max(z0,z1)>bank)return false
        const cornerZ=max(z0,z1)<=bank?bank:bank+cell
        if(max(a.x,b.x)>=edge&&min(a.x,b.x)<=edge+cell){
          const firstX=dx?clip((edge-a.x)/dx,0,1):0,lastX=dx?clip((edge+cell-a.x)/dx,0,1):1
          if(min(abs(a.z+dz*firstX-cornerZ),abs(a.z+dz*lastX-cornerZ))<r)return false
        }
        if(crosses(a.x,a.z,b.x,b.z,{x:edge,z:cornerZ,r:0},r,false)||
          crosses(a.x,a.z,b.x,b.z,{x:edge+cell,z:cornerZ,r:0},r,false))return false
      }
    }
    for(const o of obstacles)if(crosses(a.x,a.z,b.x,b.z,o,clearance,a===start))return false
    return true
  }
  const range=(a,b)=>sqrt((a.x-b.x)**2+(a.z-b.z)**2)
  const distance=range(start,goal)
  if(distance<=cell*2&&clear(start,goal))return [goal]
  let variants=cache.walls.get(obstacles)
  if(!variants&&Object.isFrozen(obstacles)){
    variants=new Map()
    cache.walls.set(obstacles,variants)
  }
  let edges=variants?.get(r)
  if(!edges){
    edges=obstacles.length?structureGraph(atlas,obstacles,clearance):nav.edges
    variants?.set(r,edges)
  }
  for(const i of touched)risk[i]=0
  touched.length=0
  if(environment?.scars)for(const scar of environment.scars){
    const reach=scar.r+cell*.5,limit=reach*reach
    const left=max(0,floor((scar.x+halfX-reach)/cell)),right=min(cols-1,floor((scar.x+halfX+reach)/cell))
    const top=max(0,floor((scar.z+halfZ-reach)/cell)),bottom=min(rows-1,floor((scar.z+halfZ+reach)/cell))
    for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++){
      if(((x+.5)*cell-halfX-scar.x)**2+((z+.5)*cell-halfZ-scar.z)**2>limit)continue
      const i=x+z*cols
      if(!risk[i])touched.push(i)
      risk[i]=max(risk[i],scar.level*.17)
    }
  }
  const wet=environment?.storm
  const tileCost=i=>baseCost[i]*(1+risk[i]+(wet&&nav.wet[i] ? .36 : 0))
  const estimate=profile==='infantry'?.94:.81
  let count=0
  function enqueue(i){
    let k=positions[i]
    if(k<0)k=count++
    while(k>0){
      const p=(k-1)>>1
      if(priority[heap[p]]<=priority[i])break
      heap[k]=heap[p];positions[heap[k]]=k
      k=p
    }
    heap[k]=i;positions[i]=k
  }
  function dequeue(){
    const root=heap[0],last=heap[--count]
    let k=0
    while(k*2+1<count){
      let child=k*2+1
      if(child+1<count&&priority[heap[child+1]]<priority[heap[child]])child++
      if(priority[last]<=priority[heap[child]])break
      heap[k]=heap[child];positions[heap[k]]=k
      k=child
    }
    heap[k]=last;positions[last]=k
    positions[root]=-2
    return root
  }
  const tx=(goal.x+halfX)/cell-.5,tz=(goal.z+halfZ)/cell-.5
  function heuristic(i){
    const dx=abs(tx-i%cols),dz=abs(tz-floor(i/cols))
    return (max(dx,dz)+.41421356*min(dx,dz))*cell
  }
  cost.fill(Infinity);targets.fill(Infinity);positions.fill(-1)
  function seed(point,outgoing){
    const center=index(point.x,point.z),col=center%cols,row=floor(center/cols)
    let found=0
    for(let ring=1;ring<=4&&!found;ring++){
      for(let z=max(0,row-ring);z<=min(rows-1,row+ring);z++)for(let x=max(0,col-ring);x<=min(cols-1,col+ring);x++){
        const i=z*cols+x
        if(!baseCost[i])continue
        const p=pos(i)
        if(!clear(point,p))continue
        const dist=range(point,p)*.5*(tileCost(i)+tileCost(center))
        if(outgoing){
          cost[i]=dist;priority[i]=dist+estimate*heuristic(i);parent[i]=-1
          enqueue(i)
        }else targets[i]=dist
        found++
      }
    }
    return found
  }
  if(!seed(start,true)||!seed(goal,false))return clear(start,goal)?[goal]:[]
  let best=-1,nearest=distance,finish=Infinity
  while(count){
    const current=dequeue()
    if(priority[current]>=finish)break
    if(cost[current]+targets[current]<finish){
      best=current
      finish=cost[current]+targets[current]
    }
    if(finish===Infinity){
      const d=heuristic(current)
      if(d<nearest){nearest=d;best=current}
    }
    const mask=edges[current]
    for(let j=0;j<8;j++){
      if(!(mask&1<<j))continue
      const next=current+nav.offsets[j]
      if(positions[next]===-2)continue
      const step=(j<4?cell:cell*Math.SQRT2)*.5*(tileCost(current)+tileCost(next))
      const candidate=cost[current]+step
      if(candidate>=cost[next]-.00001)continue
      cost[next]=candidate
      priority[next]=candidate+estimate*heuristic(next)
      parent[next]=current
      enqueue(next)
    }
  }
  if(best<0)return clear(start,goal)?[goal]:[]
  const reverse=[]
  if(finish<Infinity)reverse.push({...goal,cost:finish})
  for(let node=best;node>=0;node=parent[node])reverse.push({...pos(node),cost:cost[node]})
  reverse.push({x:start.x,z:start.z,cost:0})
  // Shortcuts must preserve the cost of the path. A geometrically clear
  // chord through a marsh can be much slower than following the road.
  const path=[]
  let k=reverse.length-1
  while(k>0){
    const from=k===reverse.length-1?start:reverse[k]
    let chosen=k-1
    for(let j=max(0,k-9);j<k-1;j++){
      const to=reverse[j],dist=range(from,to),n=max(1,ceil(3*dist/cell))
      let total=0
      for(let sample=0;sample<n;sample++){
        const t=(sample+.5)/n
        total+=tileCost(index(from.x+t*(to.x-from.x),from.z+t*(to.z-from.z)))
      }
      if(dist*total/n>(to.cost-reverse[k].cost)*1.04+.01)continue
      if(clear(from,to)){chosen=j;break}
    }
    const point=reverse[chosen]
    if(range(point,from)>.001||chosen===0)path.push({x:point.x,z:point.z})
    k=chosen
  }
  return path
}
})()
