const assert=require('node:assert/strict')
const {fresh,seed}=require('./fixtures.cjs')
const s=fresh()
const p=s.players[0]
p.credits=30000
const get=code=>s.units.find(u=>!u.team&&u.code===code)
assert.match(s.buy('11'),/Research/)
p.tech.heavy=true
const runway=get('B8')
assert.ok(get('08').alt>2)
assert.equal(p.airUsed,1)
const money=p.credits
assert.equal(s.buy('11'),'')
assert.equal(money-p.credits,1950)
assert.equal(p.airUsed,1)
assert.equal(s.cancel('11'),'')
assert.equal(money,p.credits)
assert.equal(s.buy('11'),'')
assert.equal(s.buy('07'),'')
assert.equal(s.buy('10'),'')
assert.equal(s.buy('09'),'')
runway.rally={x:-155,z:98}
s.step(35)
const ship=get('11')
assert.ok(ship.alt>5)
assert.equal(ship.shield,340)
s.step(32)
assert.ok(ship.x>runway.x+10)
assert.equal(p.airUsed,5)
runway.hp=0
s.step(.1)
assert.match(s.buy('07'),/airstrip/)
const copy=fresh();copy.restore(JSON.parse(JSON.stringify(s.snapshot())))
assert.equal(copy.players[0].airUsed,5)
const fleet=copy.units.filter(unit=>unit.air&&!unit.team)
assert.equal(copy.order(fleet,0,0),'')
copy.step(45)
assert.ok(fleet.every(unit=>unit.alt>2&&Math.hypot(unit.x,unit.z)<20))
console.log('Research, cost, refund, production, air rally, airstrip loss and save passed.')
function damage(code){
 const sim=fresh(),[u,v]=seed(sim,[['11',0,0,0],[code,1,12,0]])
 sim.step(.05)
 const fire=sim.events.filter(e=>e.type==='fire'&&e.from===u)
 assert.deepEqual(fire.map(e=>e.bank),[0,1,2])
 assert.ok(!('ammo' in u))
 const lost=v.maxHp-v.hp
 if(code==='09'){
  assert.ok(u.shield<340&&u.hp===u.maxHp&&u.maxHp===sim.defs['11'].hp)
  const remaining=u.shield
  v.hp=0;sim.step(11.95)
  assert.equal(u.shield,remaining)
  sim.step(.1)
  assert.ok(u.shield>remaining)
  sim.step(22)
  assert.equal(u.shield,340)
 }
 return lost
}
const ground=damage('01'),air=damage('09')
assert.ok(ground>air*2.5)
console.log('First volley',ground,air)
