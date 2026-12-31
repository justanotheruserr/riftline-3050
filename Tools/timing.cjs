const assert=require('node:assert/strict')
const {mapEngine}=require('./load.cjs')
async function verify(T){
  global.FIELD={halfX:160,halfZ:108,baseX:116,baseZ:42,scale:2,extraSites:true}
  const map=buildMap(T,'grass'),s=createMatch(map,'pvp')
  assert.equal(s.build('B7',-99,55),'')
  s.step(43)
  const target=m=>m.units.find(u=>u.code==='B1'&&u.team),hp=target(s).hp
  assert.equal(s.strike(target(s).x,target(s).z),'')
  const arrives=s.time+6
  assert.equal(s.players[0].descent.arrives,arrives)
  assert.equal(s.players[0].cooldowns.orbital,65)
  assert.equal(s.events.filter(e=>e.type==='charge').length,1)
  s.step(2)
  assert.equal(target(s).hp,hp)
  const resumed=createMatch(map,'pvp')
  const save=JSON.parse(JSON.stringify(s.snapshot()))
  resumed.restore(save)
  for(const game of [s,resumed]){
   assert.equal(game.players[0].descent.arrives,arrives)
   game.step(3.95)
   assert.equal(target(game).hp,hp)
   assert.equal(game.events.some(e=>e.type==='orbital'),false)
   game.step(.05)
   assert.equal(target(game).hp,hp-480)
   assert.ok(Math.abs(game.players[0].cooldowns.orbital-59)<1e-6)
   game.step(2)
   assert.equal(target(game).hp,hp-480)
   assert.equal(game.events.filter(e=>e.type==='orbital').length,1)
   assert.equal(game.players[0].descent,null)
  }
  const previous=createMatch(map,'pvp')
  save.players[0].descent.arrives=save.time+.5
  previous.restore(save)
  previous.step(.45)
  assert.equal(target(previous).hp,hp)
  previous.step(.05)
  assert.equal(target(previous).hp,hp-480)
  console.log('Six-second warning, cooldown, single impact and saved arrival times passed')
}
mapEngine().then(verify)
