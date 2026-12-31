const {battle,fresh,defs,seed}=require('./fixtures.cjs')
const assert=require('node:assert/strict')
const expected=[
 ['I4',1,'I3',1],['I4',2,'I3',2],['I1',3,'I4',1],['I1',2,'I2',1],['I3',1,'I2',1],['I3',1,'I1',2],
 ['I2',3,'01',1],['I2',2,'02',1],['I2',3,'08',1],['01',1,'I1',6],['01',1,'05A',3],['01',1,'06',2],
 ['02',1,'05A',2],['02',1,'06',1],['06',1,'I1',4],['06',1,'I3',2],['06',1,'I4',2],
 ['05A',1,'07',1],['05A',1,'I1',2],['04',1,'09',1],['04',1,'08',1],['04',1,'10',1],
 ['09',1,'08',1],['09',1,'07',3],['03',1,'I1',7],['01',1,'03',1],['01',1,'04',1],
]
let cases=0,errors=[]
for(const [a,n,b,m] of expected){
 let wins=0
 for(const d of [10,22,40])for(const invert of [0,1])for(const dt of [.08,.05,1/30]){
  const r=battle(Array(n).fill(a),Array(m).fill(b),d,invert,dt)
  cases++
  if(r.result==='win')wins++
  else errors.push({a,b,d,invert,dt,result:r.result})
 }
 if(wins!==18)console.log(a,b,wins)
}
console.log('base',cases,'exceptions',errors.length,errors.slice(0,4))
for(const code of Object.keys(defs).filter(k=>defs[k].damage>0&&k[0]!=='B')){
 let r=battle([code],[code],10)
 assert.equal(r.left.valuePct,r.right.valuePct,code)
}
for(const code of ['B4','B5']){
 const p={tech:{optics:true},radar:true}
 const mobile=Math.max(...Object.keys(defs).filter(k=>k[0]!=='B').map(k=>unitReach(defs[k],p)))
 assert(defs[code].range>mobile+2)
 const gap=mobile+defs[code].r+.1
 const s=fresh(),[t,v]=seed(s,[[code,0,0,0],['03',1,gap,0],['B6',1,90,0]])
 s.players[1].tech.optics=true
 s.step(.05)
 assert(s.players[1].radar&&!s.players[0].radar)
 assert(t.cooldown>0&&v.hp<v.maxHp&&!v.cooldown)
 t.jammed=3;t.cooldown=0
 s.step(.5)
 assert(!t.cooldown)
}
for(const ordered of ['idle','hold','relay','focus','attackMove']){
 const s=fresh(),[v,a]=seed(s,[['I3',1,17,0],['I4',0,0,0]])
 if(ordered==='hold')s.stop([a])
 if(ordered==='relay')s.relays.push({x:0,z:0,capture:0,owner:-1})
 if(ordered==='focus')s.order([a],v.x,v.z,v)
 if(ordered==='attackMove')s.order([a],32,0,null,true)
 s.step(.8)
 const data=JSON.parse(JSON.stringify(s.snapshot()))
 if(ordered==='hold'||ordered==='relay'){assert.equal(a.x,0);continue}
 assert(a.dash>0)
 const t=fresh()
 t.restore(data)
 s.step(5);t.step(5)
 assert.equal(v.hp,0)
 assert(a.hp>0)
 assert.deepEqual(JSON.parse(JSON.stringify(s.snapshot())),JSON.parse(JSON.stringify(t.snapshot())))
 if(ordered==='idle')assert(Math.abs(a.x)<1)
 if(ordered==='attackMove')assert(a.x>22)
}
console.log('Mobile mirror duels, both towers, idle, hold, relay, focused and advancing assassin behavior and save/load checked')
assert.equal(errors.length,0)
