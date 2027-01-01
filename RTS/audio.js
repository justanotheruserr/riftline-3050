function soundEngine(){
 let ctx,master,loading,session=0,front=false,paused=true,climate,returns
 let meter,monitor,retryAt=0
 const tracks={},bank={},loops=[],voices=new Set(),recent=new Map(),buttons=new Set()
 const warningClips=new Map()
 let speaking=null
 const pendingWarnings=new Map()
 const alertPriority={incoming:5,baseAlert:4,engaged:3,relayLost:3,secured:1,post:1,techReady:1,unitReady:1,shieldReady:1,jumping:1}
 const alertInterval={baseAlert:16,engaged:14,unitReady:10,jumping:6,relayLost:9}
 const {min,max,random,hypot}=Math
 const vary=(value,spread=.07)=>value*(1+(2*random()-1)*spread)
 const camera={x:0,z:0,zoom:49,halfWidth:34,rightX:1,rightZ:0}
 const reflections={
  grass:[[.072,3100,.21,-.52],[.143,1800,.12,.65]],
  desert:[[.134,4400,.28,.68],[.264,2350,.16,-.72]],
  snow:[[.052,1950,.14,-.42],[.118,1250,.075,.53]]
 }
 const engines=new Map()
 const shots={
  I1:['crack',1.06,.37,'piston'],I2:['exhaust',1.12,.39,'blastShort'],I3:['punch',.92,.55,'crack'],I4:['snap',1.15,.24,'cycle'],
  I7:['flux',1.25,.25,'glints'],
  '01':['cannon',.97,.66,'cycle'],'02':['blastShort',1.15,.43,'piston'],'03':['shock',.85,.61,'howl'],'04':['howl',.94,.44,'snap'],
  '05A':['snap',1.08,.34,'crack'],'05B':['snap',1.17,.25,'spark'],'05C':['flux',1.15,.23,'bolt'],'05D':['surge',1.13,.27,'plate'],
  '05F':['crack',1.19,.24,'airlock'],'06':['rattle',.96,.39,'plate'],'07':['spark',1.21,.26,'piston'],'08':['exhaust',1.18,.33,'salvo'],
  '09':['howl',1.14,.41,'crack'],'10':['shock',1.16,.43,'exhaust'],'11':['beam',.87,.36,'cannon'],
  B4:['exhaust',.85,.52,'metal'],B5:['beam',1.07,.38,'crack']
 }
 const drives={
  '01':['diesel',.92],'02':['tracks',1.11],'03':['tracks',.78],'04':['carrier',.84],
  '05A':['scout',1.16],'05B':['engine',1.05],'05C':['scout',1.02],'05D':['engine',.85],'05F':['scout',.89],
  '06':['carrier',1.02],'07':['fan',1.14],'08':['rotor',1.02],'09':['flight',1.16],'10':['jet',.95],'11':['turbine',.78]
 }
 const kit={I1:['strap',1.04],I2:['buckle',.82],I3:['cloth',.97],I4:['strap',1.22],I5:['buckle',1.12],I6:['cloth',1.15],I7:['cloth',.89]}
 const actions={
  warpCharge:[54,1.8,.55,['spool',.52,1.69,0,0]],
  warpArrive:[66,2,.74,['tear',.59,1],['shockwave',.34,1.22,.065]],
  warpReady:[35,.55,.23,['glints',.16,1.17]],
  citadelDrop:[84,1.6,.6,['descent',.47,1.3,0,0]],
  citadelReady:[64,1.6,.65,['clamps',.4,1.19],['canopy',.37,1.08,.12]],
  citadelHit:[34,.86,.35,['deflect',.32,1.04],['spark',.1,.83,.03]],
  citadelDown:[58,1.4,.59,['collapseField',.42,1],['shards',.2,.85,.24]],
  jam:[24,.61,.32,['jammer',.22,1.11]],
  heal:[16,.42,.14,['airlock',.092,1.4],['glints',.065,1.18,.07]],
  ensnare:[65,2.35,.25,['ensnare',.56,1,0,0],['glints',.13,1.05,.06],['glints',.08,.83,.95]],
  dash:[17,.5,.12,['dash',.18,1.23],['strap',.08,1.08]],
  construct:[29,.64,.3,['footing',.32,.91],['rig',.18,1.07,.42]],
  built:[26,.55,.2,['jack',.21,.91],['latch',.12,1.04,.47]],
  ready:[23,.52,.2,['latch',.18,1.05],['brake',.1,1.34,.18]],
  orbital:[125,3,1,['column',.72,.97],['thunder',.47,.89],['shockwave',.47,1.03,.16],['tremor',.37,.92,.38]],
  turn:[16,.22,.1,['tracks',.068,1.48]],
  brake:[17,.32,.13,['brake',.11,1.07],['piston',.052,.81,.09]]
 }
 const explosive=new Set(['01','02','03','04','B4','10','I2'])
 const cues={
  select:['switch',1.07,.21],move:['toggle',.99,.25,'bolt'],queue:['switch',1.25,.2,'plate'],
  attack:['lever',1.1,.2,'toggle'],confirm:['bolt',1.13,.18],cancel:['lever',.86,.14],
  place:['plate',.9,.2,'switch'],promote:['medal',1.13,.23,'chime'],capture:['relay',1,.25,'chime'],
  research:['chime',.88,.22,'latch'],built:['switches',.89,.21,'bolt'],ready:['switch',1.25,.19,'buckle'],
  pilot:['switches',1.05,.24,'buckle'],release:['lever',.89,.19,'switch'],
  lost:['bolt',.66,.22,'lever'],neutral:['toggle',.88,.19],victory:['lever',.98,.24,'surge'],defeat:['plate',.66,.21,'punch']
 }
 function level(immediate=false){
  if(!ctx)return
  if(!warningsEnabled())clearWarnings()
  const adjust=(bus,value,time)=>immediate?bus.gain.setValueAtTime(value,ctx.currentTime):
   bus.gain.setTargetAtTime(value,ctx.currentTime,time)
  adjust(master,document.querySelector('#mute').checked?0:.8,.04)
  for(const k in tracks)adjust(tracks[k],document.getElementById(k).value/100*(k==='ambience'&&front?1.54:1),.25)
 }
 async function decode(encoded){
  try{
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
   return await ctx.decodeAudioData(bytes.buffer)
  }catch{return null}
 }
 function warningsEnabled(){
  return ctx&&!paused&&!document.getElementById('mute').checked&&document.getElementById('effects').value>0
 }
 function clearWarnings(){
  const source=speaking?.source
  speaking=null
  pendingWarnings.clear()
  if(source)source.stop()
 }
 function warning(key,secondKey){
  if(!warningsEnabled())return
  const keys=[...new Set([key,secondKey])].filter(name=>warningClips.has(name))
  if(!keys.length)return
  const id='warning:'+keys.join('/')
  if(speaking?.id===id||ctx.currentTime-(recent.get(id)?.time??-Infinity)<(alertInterval[key]??2))return
  const priority=alertPriority[key]??2
  const request={id,keys,time:ctx.currentTime,priority}
  if(!speaking)return speak(request)
  if(priority>=3&&priority>speaking.priority){
   clearWarnings()
   return speak(request)
  }
  if(speaking.priority>=4&&priority<3)return
  pendingWarnings.set(priority,request)
 }
 async function speak(request){
  speaking=request
  const clips=await Promise.all(request.keys.map(key=>warningClips.get(key)))
  if(speaking!==request)return
  for(const clip of clips){
   if(!clip)continue
   const source=request.source=ctx.createBufferSource()
   source.buffer=clip
   source.connect(tracks.effects)
   recent.set(request.id,{time:ctx.currentTime})
   await new Promise(resolve=>{
    source.onended=resolve
    source.start()
   })
   if(speaking!==request)return
  }
  speaking=null
  for(const priority of [...pendingWarnings.keys()].sort((a,b)=>b-a)){
   const next=pendingWarnings.get(priority)
   pendingWarnings.delete(priority)
   if(ctx.currentTime-next.time<2.5&&warningsEnabled())return speak(next)
  }
 }
 function echoPair(taps,stretch){
  const input=ctx.createGain(),outputs=[]
  for(const [time,frequency,gain,pan] of taps){
   const delay=ctx.createDelay(),filter=ctx.createBiquadFilter(),level=ctx.createGain(),side=ctx.createStereoPanner()
   delay.delayTime.value=vary(time*stretch,.06)
   filter.type='lowpass';filter.frequency.value=frequency/stretch
   level.gain.value=gain
   side.pan.value=stretch>1?-pan:pan
   input.connect(delay).connect(filter).connect(level).connect(side).connect(tracks.effects)
   outputs.push(side)
  }
  return {input,outputs}
 }
 function resumeAudio(){
  if(!ctx||paused||ctx.state==='closed')return
  ctx.resume()?.catch(()=>{})
 }
 function monitorOutput(){
  // Offline renderers control the audio clock themselves.
  if(!meter||!ctx.addEventListener)return
  const observer=monitor=new AbortController()
  const {signal}=observer
  const samples=new Float32Array(meter.fftSize)
  let previous=-1,silent=0,started=ctx.state==='running'
  function recover(){
   if(paused||document.hidden||signal.aborted)return
   if(ctx.state==='running')started=true
   if(ctx.state==='closed'||started&&silent>=3){
    if(performance.now()<retryAt)return
    retryAt=performance.now()+10000
    start(climate,true)
   }else if(ctx.state!=='running')resumeAudio()
  }
  ctx.addEventListener('statechange',recover,{signal})
  for(const name of ['focus','pageshow','pointerdown','keydown'])window.addEventListener(name,recover,{signal,capture:true})
  document.addEventListener('visibilitychange',recover,{signal})
  const timer=setInterval(()=>{
   if(paused||document.hidden||document.getElementById('mute').checked){
    silent=0;previous=-1
    return
   }
   const stalled=ctx.currentTime===previous
   previous=ctx.currentTime
   const continuous=bank.music&&document.getElementById('score').value>0||
    bank[climate]&&document.getElementById('ambience').value>0
   if(continuous)meter.getFloatTimeDomainData(samples)
   const quiet=continuous&&!samples.some(sample=>Math.abs(sample)>1e-8)
   silent=stalled||quiet?silent+1:0
   recover()
  },1000)
  signal.addEventListener('abort',()=>clearInterval(timer),{once:true})
 }
 function stop(){
  ++session;paused=true
  monitor?.abort()
  clearWarnings()
  for(const src of loops)src.stop()
  loops.length=0
  for(const src of buttons)src.stop()
  buttons.clear()
  for(const voice of voices)release(voice,true)
  for(const engine of engines.values()){
   engine.gain.disconnect()
   engine.src.stop()
  }
  engines.clear()
  recent.clear()
  if(returns)for(const pair of returns)for(const out of pair.outputs)out.disconnect()
  returns=null
 }
 async function start(theme,rebuild=false){
  if(!window.AudioContext)return
  let replacement
  if(rebuild||ctx?.state==='closed'){
   // Keep monitoring the existing stream if the output device is temporarily absent.
   try{replacement=new AudioContext({latencyHint:'balanced'})}catch{return}
  }
  stop()
  const token=session
  climate=theme;paused=false
  if(!rebuild){front=false;retryAt=0}
  if(replacement){
   if(ctx.state!=='closed')ctx.close().catch(()=>{})
   ctx=replacement
   master=meter=null
  }
  ctx??=new AudioContext({latencyHint:'balanced'})
  resumeAudio()
  if(!master){
   master=ctx.createGain()
   const compressor=ctx.createDynamicsCompressor()
   compressor.threshold.value=-17
   compressor.knee.value=10
   compressor.ratio.value=5
   compressor.attack.value=.003
   compressor.release.value=.2
   master.connect(compressor).connect(ctx.destination)
   if(ctx.createAnalyser&&!ctx.startRendering){
    meter=ctx.createAnalyser()
    meter.fftSize=1024
    compressor.connect(meter)
   }
   for(const k of ['score','ambience','effects']){
    tracks[k]=ctx.createGain()
    tracks[k].connect(master)
   }
   if(!loading){
    for(const [key,encoded] of Object.entries(window.RIFTLINE_WARNINGS||{}))warningClips.set(key,decode(encoded))
    loading=Promise.all(Object.entries({...window.SOUNDS,...window.RIFT_FOLEY}).map(async([key,encoded])=>{
     bank[key]=await decode(encoded)
    }))
   }
  }
  level(true)
  const taps=reflections[theme]||reflections.grass
  returns=[echoPair(taps,1),echoPair(taps,1.32)]
  await loading
  if(token!==session)return
  const loop=(key,volume,bus)=>{
   const buffer=bank[key]
   if(!buffer||token!==session)return
   const src=ctx.createBufferSource(),gain=ctx.createGain()
   src.buffer=buffer;src.loop=true
   gain.gain.value=volume
   src.connect(gain).connect(tracks[bus])
   loops.push(src);src.start()
  }
  loop('music',.58,'score')
  loop(theme,.95,'ambience')
  monitorOutput()
 }
 function spatial(point,radius=32){
  const dx=point.x-camera.x,dz=point.z-camera.z
  const distance=hypot(dx,dz,camera.zoom*.28,(point.alt||0)*.5)
  const lateral=dx*camera.rightX+dz*camera.rightZ
  return {
   gain:1/(1+(distance/radius)**2),
   pan:Math.tanh(lateral/max(3,camera.halfWidth)),
   delay:min(.65,distance/235),
   cutoff:680+16300/(1+(distance/36)**2)
  }
 }
 function listener(view){
  if(Object.keys(camera).every(key=>camera[key]===view[key]))return
  Object.assign(camera,view)
  for(const engine of engines.values()){
   if(ctx.currentTime>=engine.fadeAt)continue
   const space=spatial(engine.point,engine.radius)
   engine.level=space.gain
   engine.gain.gain.setTargetAtTime(space.gain*engine.volume,ctx.currentTime,.06)
   engine.side.pan.setTargetAtTime(space.pan,ctx.currentTime,.055)
   engine.filter.frequency.setTargetAtTime(space.cutoff,ctx.currentTime,.06)
  }
  for(const voice of voices){
   const space=spatial(voice.point,voice.radius)
   voice.level=space.gain*voice.priority
   voice.gain.gain.setTargetAtTime(space.gain,ctx.currentTime,.04)
   voice.side.pan.setTargetAtTime(space.pan,ctx.currentTime,.04)
   voice.filter.frequency.setTargetAtTime(space.cutoff,ctx.currentTime,.05)
  }
 }
 function release(voice,immediate=false){
  voices.delete(voice)
  if(immediate){
   voice.gain.disconnect()
  }else{
   voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.004)
  }
  for(const src of voice.sources)src.stop(ctx.currentTime+(immediate?0:.018))
 }
 function acquire(type,point,radius,priority,wet,offset){
  const space=spatial(point,radius),now=ctx.currentTime,level=space.gain*priority
  if(level<.022)return
  const channel=type+Math.round(space.pan*2),last=recent.get(channel)
  if(last&&now-last.time<(type==='foot'?.095:.032)&&level<last.level*1.4)return
  if(voices.size>=24){
   let weakest,score=level
   for(const voice of voices){
    const worth=voice.level/(1+max(0,now-voice.when)*2.5)
    if(worth<score){weakest=voice;score=worth}
   }
   if(!weakest)return
   release(weakest)
  }
  recent.set(channel,{time:now,level})
  const gain=ctx.createGain(),filter=ctx.createBiquadFilter(),side=ctx.createStereoPanner()
  filter.type='lowpass';filter.frequency.value=space.cutoff
  side.pan.value=space.pan;gain.gain.value=space.gain
  filter.connect(gain).connect(side).connect(tracks.effects)
  if(wet){
   const send=ctx.createGain()
   send.gain.value=wet*(1.25-.5*space.gain)
   gain.connect(send).connect(returns[Number(random()<.45)].input)
  }
  const voice={point:{x:point.x,z:point.z,alt:point.alt},radius,priority,level,gain,filter,side,
   when:now+space.delay+offset,sources:new Set()}
  voices.add(voice)
  return voice
 }
 function attach(voice,src){
  voice.sources.add(src)
  src.onended=()=>{
   voice.sources.delete(src)
   if(!voice.sources.size)voices.delete(voice)
  }
 }
 function sample(voice,key,volume,pitch=1,offset=0,spread=.045){
  const buffer=bank[key]
  if(!buffer)return
  const src=ctx.createBufferSource(),gain=ctx.createGain()
  src.buffer=buffer
  src.playbackRate.value=vary(pitch,spread)
  gain.gain.value=vary(volume,.08)
  src.connect(gain).connect(voice.filter)
  attach(voice,src)
  src.start(max(ctx.currentTime,voice.when+offset))
 }
 function motor(point,code,alien,pace,wet,cockpit){
  const [motorName,pitch]=drives[code]||['engine',1]
  const key=alien?'hover':motorName
  const buffer=bank[key]
  if(!buffer)return
  const radius=point.air?26:19
  const space=spatial(point,radius)
  if(space.gain<.07)return
  const now=ctx.currentTime,id=point.id??code
  let engine=engines.get(id)
  if(engine&&engine.until<=now){engines.delete(id);engine=null}
  if(!engine){
   if(engines.size>=8){
    let quietest
    for(const other of engines.values()){
     if(!quietest||other.until<=now||other.level<quietest.level)quietest=other
    }
    if(!cockpit&&quietest.until>now&&quietest.level*1.4>=space.gain)return
    quietest.gain.gain.setTargetAtTime(0,now,.025)
    quietest.src.stop(now+.12)
    engines.delete(quietest.id)
   }
   const src=ctx.createBufferSource(),gain=ctx.createGain(),side=ctx.createStereoPanner(),filter=ctx.createBiquadFilter()
   src.buffer=buffer;src.loop=true
   src.connect(filter).connect(gain).connect(side).connect(tracks.effects)
   gain.gain.value=0
   side.pan.value=space.pan
   filter.type='lowpass';filter.frequency.value=space.cutoff
   engine={id,src,gain,side,filter,radius,base:vary(pitch,.048)}
   engines.set(id,engine)
   src.onended=()=>{if(engines.get(id)===engine)engines.delete(id)}
   src.start(now+space.delay,random()*buffer.duration)
  }
  const {gain,src,filter,side}=engine
  engine.point={x:point.x,z:point.z,alt:point.alt}
  engine.level=space.gain
  engine.volume=(point.air?.125:.145)*min(1,.45+.55*pace)
  if(cockpit)engine.volume*=pace<.15?.7:1.18
  // Slow formations send motion updates up to 504 ms apart, plus frame delays.
  engine.fadeAt=now+(cockpit?.9:.7)
  engine.until=engine.fadeAt+.51
  src.playbackRate.setTargetAtTime(engine.base*(.76+.24*pace),now,.11)
  filter.frequency.setTargetAtTime(space.cutoff,now,.06)
  side.pan.setTargetAtTime(space.pan,now,.055)
  gain.gain.cancelScheduledValues(now)
  gain.gain.setTargetAtTime(space.gain*engine.volume,now,.05)
  gain.gain.setTargetAtTime(0,engine.fadeAt,cockpit?.06:.11)
  src.stop(engine.until)
  if(wet&&!point.air&&random()<.35){
   const spray=acquire('spray',point,13,.19,0,0)
   if(spray)sample(spray,'airlock',.055,1.24)
  }
 }
 function event(type,point,options={}){
  if(!ctx||paused||!bank.crack)return
  const {code=point.code,alien=false,delay=0,bank:barrel=0,pace=1,wet=false,count=1,gap=0}=options
  const flight=point.air,foot=point.code?.startsWith('I')
  if(actions[type]){
   const [radius,priority,echo,...layers]=actions[type]
   if(!layers.some(([key])=>bank[key]))return
   const voice=acquire(type,point,radius,priority,echo,delay)
   if(voice)for(const layer of layers)sample(voice,...layer)
  }else if(type==='fire'){
   const heavy=['01','02','03','11'].includes(code)
   const voice=acquire('fire'+code+barrel,point,heavy?49:32,heavy?1.2:.85,heavy?.8:.46,barrel*.108)
   if(!voice)return
   const [key,pitch,level,detail]=shots[code]||shots.I1
   const rate=vary(pitch*(code==='11'?1+barrel*.087:1),.055)
   const short=['snap','crack','spark'].includes(key)
   const body=alien?(heavy?'arc':flight?'surge':'flux'):key
   sample(voice,body,level,rate)
   sample(voice,alien?key:detail,level*(alien?.34:.43),vary(rate,.11),random()*.022)
   for(let index=1;key!=='rattle'&&index<min(4,count);index++){
    const repeat=short?key:heavy?'blastShort':'snap'
    sample(voice,repeat,level*(short?.8:.47)/Math.sqrt(index),rate,index*gap)
   }
  }else if(type==='explode'){
   const big=point.building||point.r>=1.3
   const voice=acquire(type,point,foot?16:big?58:38,foot?.45:big?1.7:1.2,foot?.15:1,delay)
   if(!voice)return
   if(foot){
    sample(voice,'cloth',.28,.79)
    sample(voice,alien?'spark':'buckle',.12,.76,.11)
    return
   }
   const body=alien?'implosion':point.building?'collapse':big?(random()<.5?'shock':'cannon'):(random()<.5?'dust':'blastShort')
   sample(voice,body,big?.63:.42,flight?1.09:vary(1,.085))
   sample(voice,alien?'flux':point.building?'fracture':big?'metal':'shards',big?.35:.18,vary(.96,.16),random()*.043)
   if(big||flight)sample(voice,'debris',.27,flight?1.23:.86,.18+random()*.24)
  }else if(type==='hit'){
   const shield=options.absorbed>0||point.shield>0,burst=explosive.has(code)&&!shield
   const voice=acquire('hit',point,burst?32:20,burst?.72:.4,burst?.58:.17,delay)
   if(!voice)return
   const impact=shield?'spark':burst?(random()<.48?'blastShort':'dust'):foot?'cloth':point.building?'dust':random()<.42?'ricochet':'plate'
   sample(voice,impact,burst?.32:shield?.19:.14,vary(point.building?.89:1.08,.14))
   if(alien||shield)sample(voice,'airlock',.1,1.18,.02)
  }else if(type==='move'){
   const speed=min(1.35,max(.32,pace))
   if(!foot){motor(point,code,alien,options.cockpit&&pace<.15?0:speed,wet,options.cockpit);return}
   const voice=acquire('foot',point,12,.25,.06,0)
   if(!voice)return
   const boot='boot'+Math.floor(random()*4)
   sample(voice,boot,.113*min(1,speed),vary(climate==='snow'?.86:climate==='desert'?1.08:1,.11))
   const [gear,pitch]=kit[code]||kit.I1
   if(random()<.48)sample(voice,gear,.053,pitch,.032)
   if(wet)sample(voice,'airlock',.037,1.45)
  }else if(type==='intercept'||type==='shield'){
   const pulse=type==='shield'
   const voice=acquire(type,point,pulse?26:34,.78,.33,delay)
   if(!voice)return
   sample(voice,pulse?'airlock':'spark',pulse?.24:.29,pulse?.72:1.15)
   sample(voice,pulse?'flux':'snap',.17,pulse?.78:1.21)
  }else if(type==='repair'||type==='charge'){
   const charge=type==='charge'
   const voice=acquire(type,point,charge?91:22,charge?1.3:.42,.19,0)
   if(!voice)return
   sample(voice,charge?'flyby':code==='05F'?'ratchet':'weld',charge?.45:.16,charge?1.32:alien?1.14:point.building?.81:.98)
   if(!charge)sample(voice,point.building?'ratchet':alien?'flux':'bolt',.075,1.1)
  }
 }
 function cue(kind,unit){
  if(!ctx||paused||buttons.size>=10)return
  const [key,pitch,volume,detail]=cues[kind]||cues.select
  const play=(name,gain,offset,rate=pitch)=>{
   if(!bank[name])return
   const src=ctx.createBufferSource(),level=ctx.createGain()
   src.buffer=bank[name]
   src.playbackRate.value=vary(rate,.04)
   level.gain.value=gain
   buttons.add(src);src.onended=()=>buttons.delete(src)
   src.connect(level).connect(tracks.effects)
   src.start(ctx.currentTime+offset)
  }
  play(key,volume,0)
  if(detail)play(detail,volume*.48,.05)
  if(unit&&buttons.size<10){
   const [gear,rate]=kit[unit.code]||[unit.building?'switches':unit.air?'chime':'piston',drives[unit.code]?.[1]||1]
   play(gear,volume*.48,.021,rate*pitch)
  }
 }
 return {start,stop,level,cue,warning,event,listener,spatial,get active(){return voices.size+engines.size},
  weather(on){if(front!==on){front=on;level()}},
  pause(on){
   paused=on
   if(on){
    clearWarnings()
    if(ctx&&ctx.state!=='closed')ctx.suspend()?.catch(()=>{})
   }else if(ctx?.state==='closed')start(climate,true)
   else resumeAudio()
  }}
}
