'use strict'
const assert=require('node:assert/strict')
const {mapEngine}=require('./load.cjs')

const distance=(one,two)=>Math.hypot(one.x-two.x,one.z-two.z)
function offset(point,start,end){
  const dx=end.x-start.x,dz=end.z-start.z
  const along=((point.x-start.x)*dx+(point.z-start.z)*dz)/(dx*dx+dz*dz)
  const t=Math.max(0,Math.min(1,along))
  return Math.hypot(point.x-start.x-dx*t,point.z-start.z-dz*t)
}
function verify(three,theme,scale,extraSites,seed){
  const halfX=80*scale,halfZ=54*scale,baseX=58*scale,baseZ=21*scale
  global.FIELD={scale,seed,extraSites,baseX,baseZ,halfX,halfZ,relayVersion:2}
  const {relays,obstacles,destructibles}=buildMap(three,theme)
  const [hub,north,south]=relays
  const hqs=[{x:-baseX,z:baseZ},{x:baseX,z:-baseZ}]
  const blockers=obstacles.concat(destructibles)
  assert.equal(relays.length,extraSites?5:3)
  assert(north.z<hub.z&&south.z>hub.z)
  assert(Math.abs(distance(hub,hqs[0])-distance(hub,hqs[1]))<1e-7,'Unequal center travel')
  let gap=Infinity,clearance=Infinity
  for(const site of relays){
    assert(Math.abs(site.x)<halfX-8*scale&&Math.abs(site.z)<halfZ-8*scale)
    for(const other of relays)if(site!==other)gap=Math.min(gap,distance(site,other))
    if(site!==hub)assert(relays.some(other=>other.x===-site.x&&other.z===-site.z),'Missing counterpart')
    for(const hq of hqs){
      assert(distance(hq,site)>24*scale,'Spawn too close to a relay')
      for(const obstacle of blockers)clearance=Math.min(clearance,offset(obstacle,hq,site)-obstacle.r)
    }
  }
  const spread=Math.max(...relays.map(point=>offset(point,north,south)))
  assert(spread>(extraSites?24:7)*scale,'Relays line up across the map')
  assert(gap>26*scale,'Relays too close together')
  assert(clearance>5.95,'Obstruction in the approach from HQ')
  console.log(theme,scale,seed,relays.length+' sites','minimum gap',gap.toFixed(1),'route clearance',clearance.toFixed(1))
}
mapEngine().then(three=>{
  for(const [scale,seed] of [[7,3050],[4,16539]]){
    for(const theme of ['grass','desert','snow'])for(const expanded of [true,false]){
      global.gc?.()
      verify(three,theme,scale,expanded,seed)
    }
  }
}).catch(error=>{console.error(error);process.exitCode=1})
