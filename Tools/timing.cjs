const assert=require('node:assert/strict')
const {mapEngine}=require('./load.cjs')
async function verify(T){
  global.FIELD={halfX:160,halfZ:108,baseX:116,baseZ:42,scale:2,extraSites:true}
  const map=buildMap(T,'grass'),s=createMatch(map,'pvp')
  assert.equal(s.build('B7',-99,55),'')
  s.step(43)
  const target=m=>m.units.find(u=>u.code==='B1'&&u.team),hp=target(s).hp
  assert.equal(s.strike(target(s).x,target(s).z),'')
  s.step(.82)
  assert.equal(target(s).hp,hp)
  const resumed=createMatch(map,'pvp')
  resumed.restore(JSON.parse(JSON.stringify(s.snapshot())))
  for(const game of [s,resumed]){
   game.step(.56)
   assert.equal(target(game).hp,hp-480)
   game.step(2)
   assert.equal(target(game).hp,hp-480)
   assert.equal(game.events.filter(e=>e.type==='orbital').length,1)
   assert.equal(game.players[0].descent,null)
  }
  console.log('Both original and saved strike hit once after delay')
}
mapEngine().then(verify)
