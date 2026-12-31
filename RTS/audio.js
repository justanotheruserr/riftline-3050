function soundEngine(){
 let ctx,master,tracks={},bank={},loops=[],last={},noise,session=0,front=false
 function level(){
  if(!ctx)return
  master.gain.setTargetAtTime(document.querySelector('#mute').checked?0:.8,ctx.currentTime,.04)
  for(const k in tracks)tracks[k].gain.setTargetAtTime(document.getElementById(k).value/100*(k==='ambience'&&front?1.54:1),ctx.currentTime,.25)
 }
 function start(theme){
  if(!window.AudioContext)return
  session++;front=false;last={}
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
   noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
   const data=noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   for(const key in SOUNDS){
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(SOUNDS[key]):Uint8Array.from(atob(SOUNDS[key]),c=>c.charCodeAt(0))
    bank[key]=ctx.decodeAudioData(bytes.buffer).catch(()=>null)
   }
  }
  level()
  loops.forEach(s=>s.stop())
  loops=[]
  play('music',0,.58,1,'score')
  play(theme,0,.95,1,'ambience')
 }
 async function play(key,pan=0,vol=.32,pitch=1,bus='effects'){
  if(!ctx||vol<.012)return
  if(bus==='effects'&&ctx.currentTime-last[key]<.053)return
  last[key]=ctx.currentTime
  const token=session,buffer=await bank[key]
  if(!buffer||token!==session)return
  const src=ctx.createBufferSource(),g=ctx.createGain(),st=ctx.createStereoPanner()
  src.buffer=buffer
  st.pan.value=Math.min(1,Math.max(-1,pan))
  g.gain.value=vol
  src.playbackRate.value=pitch
  if(bus!=='effects'){src.loop=true;loops.push(src)}
  src.connect(g).connect(st).connect(tracks[bus])
  src.start()
 }
 function tone(f=620,end=900,length=.105,volume=.095){
  if(!ctx)return
  const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime
  o.type='triangle';o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(end,now+length)
  g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(volume,now+.008);g.gain.exponentialRampToValueAtTime(.001,now+length)
  o.connect(g).connect(tracks.effects);o.start();o.stop(now+length)
 }
 function transient(pan,frequency,volume,seconds){
  if(!ctx||volume<.012)return
  const now=ctx.currentTime,src=ctx.createBufferSource(),g=ctx.createGain(),filter=ctx.createBiquadFilter(),st=ctx.createStereoPanner()
  st.pan.value=Math.min(1,Math.max(-1,pan))
  filter.type='lowpass';filter.Q.value=3
  filter.frequency.setValueAtTime(frequency,now)
  filter.frequency.exponentialRampToValueAtTime(frequency*.26,now+seconds)
  src.buffer=noise
  g.gain.setValueAtTime(.001,now)
  g.gain.exponentialRampToValueAtTime(volume,now+.006)
  g.gain.exponentialRampToValueAtTime(.001,now+seconds)
  src.connect(filter).connect(g).connect(st).connect(tracks.effects)
  src.start(now,Math.random()*.2);src.stop(now+seconds)
 }
 return {start,level,play,tone,transient,weather(on){if(front!==on){front=on;level()}},pause(on){if(ctx)on?ctx.suspend():ctx.resume()}}
}
