'use strict'
// Controlled clock for in-flight polls, delayed input acknowledgements and reconnect bursts.
const test=require('node:test')
const assert=require('node:assert/strict')
const source=require('node:fs').readFileSync(require.resolve('../RTS/net.js'),'utf8')

test('an input overtakes an idle poll, retries stay ordered and catch-up yields without skipping ticks',async()=>{
 const elements={},element=()=>({options:[],value:'',setAttribute(){},close(){}})
 const byId=id=>elements[id]??=element()
 const document={getElementById:byId,createElement:element,body:{append(){}}}
 const replies=[],orders=[],samples=[]
 let now=0,room,steps=0,yields=0
 const unit={id:1,team:1,hp:10,x:0,z:0,angle:0,underAttackUntil:2,engagedUntil:4}
 const bunker={x:7,z:2,owner:1,claimant:0,capture:.7,contested:true}
 const sim={time:0,winner:null,players:[{},{}],relays:[{owner:0,capture:.4,bunker}],
  units:[unit],rules:{},events:[],statsByTeam:[{},{}],
  step(dt){assert.equal(dt,.05);this.time+=dt;unit.x++;steps++;now++},
  snapshot(){samples.push(steps);return {}},
  stop(units){orders.push([steps,units[0].id])}
 }
 const response=data=>({ok:true,json:async()=>data})
 const frame=(tick,commands=[])=>({tick,commands,left:null,verified:1,nextMs:50})
 const fetch=async(url,{body})=>{
  const request=JSON.parse(body)
  if(request.action==='join')return response({code:'TEST01',token:'guest'})
  if(!request.live)return response({...frame(0),sides:['US','JP'],theme:'grass',rules:{mode:'versus'}})
  return new Promise((resolve,reject)=>replies.push({request,respond:data=>resolve(response(data)),reject}))
 }
 const setup=require('node:vm').runInNewContext(source+'\nsetupNetwork',{
  createMatch:()=>sim,document,fetch,AbortController,performance:{now:()=>now},
  window:{addEventListener(){}},location:{protocol:'https:'},requestAnimationFrame:callback=>callback(),
  setTimeout:(run,delay)=>({run,delay}),clearTimeout:timer=>{if(timer)timer.cancelled=true},
  scheduler:{async yield(){yields++}}
 })
 const network=setup({options:()=>({}),log(){},launch:joined=>{
  room=joined
  network.connect({},room)
 }})
 byId('lanJoin').onsubmit({preventDefault(){}})
 await new Promise(resolve=>setImmediate(resolve))
 const visible=room.view.units[0],cover=room.view.relays[0].bunker
 assert.equal(visible.team,0)
 assert.equal(visible.engagedUntil,4)
 assert.equal(visible.underAttackUntil,2)
 assert.deepEqual([cover.owner,cover.claimant,cover.capture],[0,1,-.7])
 assert.deepEqual([bunker.owner,bunker.claimant,bunker.capture],[1,0,.7])
 sim.events.push({type:'notice',from:bunker,to:bunker,text:'Enemy captured a bunker'})
 const idle=room.timer.run()
 assert.equal(room.view.stop([visible]),'')
 assert.equal(room.timer.delay,0)
 const clicked=room.timer.run()
 const [poll,order]=replies
 now+=110
 order.respond({...frame(1,[[1,1,order.request.commands[0]]]),waitMs:30})
 await clicked
 assert.equal(room.view.events[0].text,'Bunker captured')
 assert.equal(room.view.events[0].from.owner,0)
 assert.equal(bunker.owner,1)
 assert.equal(room.netStatus.rtt,80)
 assert.equal(room.timer.delay,0)
 assert.equal(unit.x,1)
 now+=25
 room.view.step(.025)
 assert.equal(visible.x,.5)
 assert.equal(unit.x,1)
 poll.respond({...frame(0),left:0})
 await idle
 assert.equal(room.view.winner,null)
 assert.equal(room.tick,1)
 assert.equal(room.view.stop([visible]),'')
 const lost=room.timer.run()
 assert.equal(room.view.stop([visible]),'')
 replies[2].reject(new Error('dropped reply'))
 await lost
 assert.ok(room.netStatus.retrying)
 const retry=room.timer.run()
 assert.deepEqual(replies[3].request,replies[2].request)
 now+=5000
 replies[3].respond(frame(101,[[2,1,replies[3].request.commands[0]]]))
 await retry
 assert.ok(yields>0)
 assert.deepEqual(samples,[1,100])
 assert.deepEqual(orders,[[0,1],[1,1]])
 assert.equal(steps,101)
 assert.equal(room.timer.delay,0)
 const queued=room.timer.run()
 assert.equal(replies[4].request.seq,3)
 assert.equal(replies[4].request.after,101)
 assert.equal(replies[4].request.samples[0][0],100)
 replies[4].respond(frame(102,[[102,1,replies[4].request.commands[0]]]))
 await queued
 assert.deepEqual(orders,[[0,1],[1,1],[101,1]])
 assert.equal(room.netStatus.retrying,false)

 const sites=sim.players[1].buildQueue=[{id:1,code:'B3'},{id:2,code:'B3'}]
 const cancellations=[]
 sim.defs={B3:{}}
 sim.cancelBuild=(id,team)=>{cancellations.push([id,team])}
 assert.equal(room.view.cancelBuild(1),'')
 const cancelling=room.timer.run()
 const cancellation=replies[5].request.commands[0]
 assert.deepEqual(cancellation,{op:'cancel',code:'B3',site:1})
 sites.shift()
 replies[5].respond(frame(103,[[103,1,cancellation]]))
 await cancelling
 assert.deepEqual(cancellations,[],'late cancellation must not remove the next order')
 assert.equal(room.view.cancel('B3'),'')
 const retryCancel=room.timer.run()
 replies[6].respond(frame(104,[[104,1,replies[6].request.commands[0]]]))
 await retryCancel
 assert.deepEqual(cancellations,[[2,1]])
})
