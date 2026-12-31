function soundEngine(){
 let ctx,master,noise,session=0,front=false,paused=true,climate,returns
 const tracks={},bank={},loops=[],voices=new Set(),recent=new Map(),tones=new Set()
 const {min,max,random,hypot}=Math
 const vary=(value,spread=.07)=>value*(1+(2*random()-1)*spread)
 const camera={x:0,z:0,zoom:49,halfWidth:34,rightX:1,rightZ:0}
 const reflections={
  grass:[[.072,3100,.21,-.52],[.143,1800,.12,.65]],
  desert:[[.134,4400,.28,.68],[.264,2350,.16,-.72]],
  snow:[[.052,1950,.14,-.42],[.118,1250,.075,.53]]
 }
 const shots={
  I1:[1.61,4300],I2:[1.33,1330],I3:[.89,6200],I4:[1.9,7800],
  '01':[.65,520],'02':[.83,780],'03':[.62,415],'04':[.88,1100],
  '05A':[1.54,3800],'05B':[1.42,2900],'05C':[1.29,2600],'05D':[1.22,2360],'05F':[1.36,3060],
  '06':[1.14,2140],'07':[1.72,5100],'08':[1.08,1720],'09':[1.18,2060],
  '10':[.76,860],'11':[.5,660],B4:[.8,1050],B5:[1.47,4700]
 }
 const rockets=new Set(['I2','04','03','B4','10','08','09'])
 const explosive=new Set(['01','02','03','04','B4','10','I2'])
 function level(immediate=false){
  if(!ctx)return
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
 function stop(){
  ++session;paused=true
  for(const src of loops)src.stop()
  loops.length=0
  for(const src of tones)src.stop()
  tones.clear()
  for(const voice of voices)release(voice,true)
  recent.clear()
  if(returns)for(const pair of returns)for(const out of pair.outputs)out.disconnect()
  returns=null
 }
 async function start(theme){
  if(!window.AudioContext)return
  stop()
  const token=session
  climate=theme;front=paused=false
  ctx??=new AudioContext()
  ctx.resume()
  if(!master){
   master=ctx.createGain()
   const compressor=ctx.createDynamicsCompressor()
   master.connect(compressor).connect(ctx.destination)
   for(const k of ['score','ambience','effects']){
    tracks[k]=ctx.createGain()
    tracks[k].connect(master)
   }
   noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
   const data=noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=random()*2-1
   for(const [key,encoded] of Object.entries({...window.SOUNDS,...window.RIFT_FOLEY})){
    bank[key]=decode(encoded)
   }
  }
  level(true)
  const taps=reflections[theme]||reflections.grass
  returns=[echoPair(taps,1),echoPair(taps,1.32)]
  const loop=async(key,volume,bus)=>{
   const buffer=await bank[key]
   if(!buffer||token!==session)return
   const src=ctx.createBufferSource(),gain=ctx.createGain()
   src.buffer=buffer;src.loop=true
   gain.gain.value=volume
   src.connect(gain).connect(tracks[bus])
   loops.push(src);src.start()
  }
  await Promise.all([loop('music',.58,'score'),loop(theme,.95,'ambience'),...Object.values(bank)])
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
  if(last&&now-last.time<(type==='move'?.095:.032)&&level<last.level*1.4)return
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
   when:now+space.delay+offset,sources:new Set(),pending:0}
  voices.add(voice)
  return voice
 }
 function attach(voice,src){
  voice.sources.add(src)
  src.onended=()=>{
   voice.sources.delete(src)
   if(!voice.sources.size&&!voice.pending)voices.delete(voice)
  }
 }
 async function sample(voice,key,volume,pitch){
  voice.pending++
  const buffer=await bank[key]||await bank.blast
  voice.pending--
  if(!voices.has(voice))return
  if(!buffer){
   if(!voice.sources.size)voices.delete(voice)
   return
  }
  const src=ctx.createBufferSource(),gain=ctx.createGain()
  src.buffer=buffer
  src.playbackRate.value=vary(pitch)
  gain.gain.value=volume
  src.connect(gain).connect(voice.filter)
  attach(voice,src)
  src.start(max(ctx.currentTime,voice.when))
 }
 function accent(voice,frequency,end,volume,duration,offset=0,wave=null){
  const now=voice.when+offset,src=wave?ctx.createOscillator():ctx.createBufferSource()
  const gain=ctx.createGain(),filter=wave?src:ctx.createBiquadFilter()
  if(wave)src.type=wave
  else{
   src.buffer=noise;filter.type='lowpass';filter.Q.value=2
   src.connect(filter)
  }
  filter.frequency.setValueAtTime(vary(frequency,.12),now)
  filter.frequency.exponentialRampToValueAtTime(end,now+duration)
  gain.gain.setValueAtTime(.0001,now)
  gain.gain.exponentialRampToValueAtTime(volume,now+min(.025,duration*.075))
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration)
  filter.connect(gain).connect(voice.filter)
  attach(voice,src)
  if(wave)src.start(now)
  else src.start(now,random()*.3)
  src.stop(now+duration)
 }
 function event(type,point,options={}){
  if(!ctx||paused)return
  const {code=point.code,alien=false,delay=0,bank=0,pace=1,wet=false,count=1,gap=0}=options
  const flight=point.air,foot=point.code?.startsWith('I')
  if(type==='fire'){
   const heavy=['01','02','03'].includes(code),beam=code==='11'||code==='B5'||code==='I3'
   const voice=acquire('fire'+code+bank,point,heavy?45:29,heavy?1.15:.85,heavy?.76:.4,bank*.108)
   if(!voice)return
   const [pitch,freq]=shots[code]||shots.I1
   sample(voice,rockets.has(code)?'launch':'pulse',alien?.115:heavy?.4:code==='11'?.135:.235,pitch)
   if(alien||beam)accent(voice,alien?1540*pitch:890*pitch,alien?135:315,.125,alien?.29:.18,0,alien?'triangle':'sine')
   for(let index=0;index<min(4,count);index++){
    accent(voice,freq,freq*.18,(heavy?.45:.21)/(index+1),heavy?.33:.11,index*gap)
   }
  }else if(type==='explode'||type==='orbital'){
   const orbital=type==='orbital',big=point.building||point.r>=1.3
   const voice=acquire(type,point,orbital?125:big?58:38,orbital?3:big?1.7:1.2,1,delay)
   if(!voice)return
   const key=orbital?'boom':point.building?'collapse':alien?'alien':big?'boom':'burst'
   sample(voice,key,orbital?.8:big?.59:.37,orbital?.7:flight?1.14:foot?1.28:1)
   accent(voice,orbital?350:big?485:920,92,orbital?.7:.39,orbital?1.6:big?.94:.38)
   if(alien)accent(voice,1210,74,.15,.7,.045,'triangle')
   else if(big||orbital)accent(voice,3700,250,.17,.52,vary(.09,.32))
  }else if(type==='hit'){
   const shield=options.absorbed>0||point.shield>0,burst=explosive.has(code)&&!shield
   const voice=acquire('hit',point,burst?32:20,burst?.72:.4,burst?.58:.17,delay)
   if(!voice)return
   if(shield||alien)accent(voice,shield?620:1690,shield?1410:290,.094,.18,0,'sine')
   if(burst)sample(voice,alien?'alien':'burst',alien?.145:.23,point.building?.86:1.16)
   accent(voice,shield?3200:foot?960:point.building?1450:4700,burst?210:660,burst?.24:.14,burst?.23:.11)
  }else if(type==='move'){
   const voice=acquire(flight?'fly':foot?'step':'drive',point,foot?11:flight?23:17,.25,.06,0)
   if(!voice)return
   const speed=min(1.35,max(.32,pace)),gain=min(1,speed)
   if(foot){
    const freq=climate==='snow'?3100:climate==='desert'?1380:2150
    accent(voice,freq,510,.085*gain,.105)
    accent(voice,440,146,.072*gain,.116,.022)
   }else{
    const rpm=(alien?201:code==='08'?119:flight?172:point.r>1.3?64:102)*(.76+.24*speed)
    accent(voice,rpm,rpm*.92,.045*gain,.39,0,alien?'sine':'triangle')
    accent(voice,wet?2360:flight?790:390,145,.166*gain,.43)
    if(!flight&&!alien)accent(voice,1190,240,.055*gain,.12,.07)
   }
  }else if(type==='intercept'||type==='shield'){
   const pulse=type==='shield'
   const voice=acquire(type,point,pulse?26:34,.78,.33,delay)
   if(!voice)return
   if(pulse){
    accent(voice,115,430,.115,.43,0,'sine')
    accent(voice,655,835,.05,.31,.11,'sine')
   }else{
    accent(voice,6100,510,.15,.13)
    accent(voice,1640,350,.098,.18,0,'triangle')
   }
  }else if(type==='repair'||type==='charge'){
   const charge=type==='charge'
   const voice=acquire(type,point,charge?91:22,charge?1.3:.42,.19,0)
   if(!voice)return
   if(charge)accent(voice,1840,540,.19,1.15)
   else sample(voice,'repair',.155,code==='05B'?1.46:alien?1.2:.96)
  }
 }
 function tone(f=620,end=900,length=.105,volume=.095,offset=0){
  if(!ctx||paused||tones.size>=10)return
  const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime+offset
  o.type='triangle';o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(end,now+length)
  g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(volume,now+.008);g.gain.exponentialRampToValueAtTime(.001,now+length)
  tones.add(o);o.onended=()=>tones.delete(o)
  o.connect(g).connect(tracks.effects);o.start(now);o.stop(now+length)
 }
 function cue(kind){
  if(kind==='promote'){tone(690,940,.14,.075);tone(1050,1480,.24,.07,.09)}
  else if(kind==='capture'){tone(430,730,.16);tone(710,1100,.28,.077,.12)}
  else if(kind==='lost'){tone(610,340,.18);tone(390,215,.26,.08,.13)}
  else if(kind==='neutral')tone(490,420,.15)
  else if(kind==='attack'){tone(260,540,.086);tone(390,650,.098,.064,.06)}
  else if(kind==='queue')tone(620,880,.084,.081)
  else tone(410,660)
 }
 return {start,stop,level,tone,cue,event,listener,spatial,get active(){return voices.size},
  weather(on){if(front!==on){front=on;level()}},
  pause(on){paused=on;if(ctx)on?ctx.suspend():ctx.resume()}}
}
