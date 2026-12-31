'use strict'
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const {mapEngine} = require('./load.cjs')
const baseline = require('./atlas-metrics-classic.json')

function measure(three,theme,scale,seed) {
  global.FIELD = {halfX:80*scale, halfZ:54*scale, baseX:58*scale, baseZ:21*scale, scale, seed, extraSites:scale!==1, relayVersion:1}
  const start = performance.now()
  const map = buildMap(three,theme)
  const ms = performance.now()-start
  const buffers = new Set()
  map.group.traverse(node=>{
    if (!node.geometry) return
    const attributes = [...Object.values(node.geometry.attributes),node.geometry.index,node.instanceMatrix,node.instanceColor]
    for (const attribute of attributes) if (attribute) buffers.add(attribute.array.buffer)
  })
  const data = [map.obstacles,map.relays,map.destructibles.map(({x,z,r,group})=>[x,z,r,group.name,group.position.y]),
    map.group.getObjectByName('Trails and ground').geometry.attributes.position.array]
  const signature = createHash('sha256').update(JSON.stringify(data)).digest('hex')
  const bytes = [...buffers].reduce((sum,buffer)=>sum+buffer.byteLength,0)
  return {label:[theme,scale,seed].join('-'),signature,ms:+ms.toFixed(2),geometryMiB:+(bytes/1048576).toFixed(2)}
}
mapEngine().then(three=>{
  const rows=[]
  for (const original of baseline.original) {
    const [theme,scale,seed] = original.label.split('-')
    global.gc()
    const row = measure(three,theme,Number(scale),Number(seed))
    assert.equal(row.signature,original.signature,row.label+' changed map data')
    rows.push(row)
    console.log(row.label,row.ms+' ms',row.geometryMiB+' MiB')
  }
  if (process.argv[2]) fs.writeFileSync(process.argv[2],JSON.stringify(rows,null,2)+'\n')
}).catch(error=>{console.error(error);process.exitCode=1})
