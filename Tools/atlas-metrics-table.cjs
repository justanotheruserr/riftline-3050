'use strict'
const fs = require('node:fs')
const path = require('node:path')
const file = process.argv[2] || path.join(__dirname,'atlas-metrics-final.json')
const report = JSON.parse(fs.readFileSync(file,'utf8'))
const names = {delta:'Braided Reach',city:'Glass Quarter',canopy:'Orchid Maze',continent:'The Long Meridian'}
const fixed = value => value.toFixed(1)
const duration = value => value===0 && report.launch.observedTimerStepMs
  ? '<'+report.launch.observedTimerStepMs
  : fixed(value)
const pair = metric => duration(metric.medianMs)+' / '+duration(metric.p95Ms)
function table(columns,format) {
  const writeRow = cells => console.log('| '+cells.join(' | ')+' |')
  writeRow(['Field',...columns])
  writeRow(['---',...columns.map(()=>'---:')])
  for (const item of report.cases) writeRow([names[item.spec.layout],...format(item)])
  console.log()
}
console.log('Launch enabled after '+(report.launch.enabledMs/1000).toFixed(2)+' s.\n')
table(['Size','Generate ms','Setup ms','Ready s','Heap MiB'], item=>[
  item.spec.scale,fixed(item.generateMs),fixed(item.beginMs),(item.readyMs/1000).toFixed(3),
  fixed(Math.max(...[item.base,item.moving,item.overview].map(view=>view.jsHeapMiB)))
])
table(['Home FPS','Moving FPS','Moving mean ms','Moving p50 / p95 ms','Overview updates/s','3D refreshes / callbacks'],
  ({base,moving,overview})=>[fixed(base.callbacksPerSecond),fixed(moving.callbacksPerSecond),
    fixed(moving.gaps.totalMs/moving.gaps.count),pair(moving.gaps),fixed(overview.callbacksPerSecond),
    overview.updateWorld.count+' / '+overview.gaps.count])
table(['Simulation ms','World update ms','Group order ms','Ground route ms','Terrain change ms','Next callback ms'],
  ({moving,order,terrain})=>[pair(moving.step),pair(moving.updateWorld),fixed(order.synchronousMs),
    pair(order.routes),pair(terrain.cpu),pair(terrain.nextFrame)])
