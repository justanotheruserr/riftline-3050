const assert=require('node:assert/strict')
const {mapEngine}=require('./load.cjs')
FIELD.extraSites=false
async function verify(T){
  const maps=Object.fromEntries(['snow','desert','grass'].map(theme=>[theme,buildMap(T,theme)]))
  const json=sim=>JSON.parse(JSON.stringify(sim.snapshot()))
  for(const mission of CAMPAIGN){
    const options={factions:[mission.faction,mission.enemy],theme:mission.theme,weather:false,logistics:false,victory:'hq',personality:'balanced'}
    const launch=()=>createMatch(maps[mission.theme],'normal',mission,options)
    const run=launch()
    assert.equal(run.rules.classic,true)
    assert.equal(run.rules.factions[0],mission.faction)
    run.order(run.units.filter(u=>!u.team&&!u.building),0,0,null,true)
    run.step(23)
    const save=json(run),copy=launch()
    copy.restore(save)
    run.step(92)
    copy.step(92)
    assert.deepEqual(json(copy),json(run),mission.id)
    console.log(mission.id,run.objective)
  }
}
mapEngine().then(verify)
