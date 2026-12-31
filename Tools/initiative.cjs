const assert=require('node:assert/strict')
require('./fixtures.cjs')
const fresh=()=>createMatch({relays:[{x:0,z:0}],obstacles:[]},'pvp')
const move=(s,team,code,x,z)=>Object.assign(s.units.find(v=>v.team===team&&v.code===code),{x,z})
{
 const s=fresh(),e=move(s,0,'I5',25,0),a=move(s,0,'02',39,0)
 a.hp-=54;s.step(.1);assert.equal(e.response.label,'Moving to repair')
 const backup=JSON.parse(JSON.stringify(s.snapshot())),t=fresh();t.restore(backup)
 s.step(6);t.step(6)
 assert.equal(a.hp,a.maxHp)
 assert.deepEqual(JSON.parse(JSON.stringify(s.snapshot())),JSON.parse(JSON.stringify(t.snapshot())))
 assert(e.x<=35);console.log('Repair response and recovery after save OK')
}
{
 const s=fresh(),e=move(s,0,'I5',25,0),a=move(s,0,'02',39,0)
 a.hp-=54;s.step(.1);s.stop([e]);const start=e.x;s.step(2)
 assert.equal(e.x,start);assert(!e.response)
 s.order([e],3,0);s.step(1);assert(e.x<start-3)
 console.log('Stop, hold and new direction override response OK')
}
{
 const s=fresh(),e=move(s,0,'I5',4,0),a=move(s,0,'02',18,0)
 a.hp-=54;s.step(7);assert.equal(e.x,4);assert.equal(s.relays[0].owner,0)
 console.log('Relay retained OK')
}
{
 const s=fresh(),unit=move(s,0,'I2',25,0),tank=move(s,1,'02',37,0),inf=move(s,1,'I1',30,0)
 s.step(.05);assert.equal(unit.lastVictim,tank.id)
 s.order([unit],30,0,inf);unit.cooldown=0;s.step(.05);assert.equal(unit.lastVictim,inf.id)
 console.log('Role priority and focus override OK')
}
{
 const s=fresh(),unit=move(s,0,'I3',25,0),target=move(s,1,'02',29,0)
 s.step(.78);assert(unit.x<25)
 console.log('Opening distance OK')
}
{
 const s=fresh(),a=move(s,0,'I1',20,0)
 const ally=move(s,0,'I5',25,0),enemy=move(s,1,'02',33,0)
 s.step(.78);assert(a.x>20)
 console.log('Nearby assistance OK')
}
