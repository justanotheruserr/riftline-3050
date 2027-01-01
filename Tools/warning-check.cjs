'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const {setImmediate:flush}=require('node:timers/promises')
const test=require('node:test')
const script=fs.readFileSync(path.join(__dirname,'../RTS/audio.js'),'utf8')

function setup(){
 const settings={mute:{checked:false},effects:{value:80},score:{value:60},ambience:{value:50}}
 const played=[]
 let active=null
 const parameter=()=>({setValueAtTime(value){this.value=value},setTargetAtTime(value){this.value=value}})
 const node=()=>({connect(output){this.output=output;return output},disconnect(){}})
 const context={
  currentTime:0,resume(){},suspend(){},
  createGain:()=>({...node(),gain:parameter()}),
  createDynamicsCompressor:()=>({...node(),threshold:{},knee:{},ratio:{},attack:{},release:{}}),
  createDelay:()=>({...node(),delayTime:{}}),
  createBiquadFilter:()=>({...node(),frequency:{}}),
  createStereoPanner:()=>({...node(),pan:{}}),
  decodeAudioData:async bytes=>Buffer.from(bytes).toString(),
  createBufferSource:()=>({...node(),start(){
   assert.equal(active,null,'Warning speech overlapped')
   active=this
   played.push(this.buffer)
  },stop(){
   if(active===this)active=null
   this.onended?.()
  }})
 }
 const clips=Object.fromEntries(['credits','power','factory','site','engaged','incoming'].map(key=>[key,Buffer.from(key).toString('base64')]))
 const AudioContext=function(){return context}
 const document={getElementById:id=>settings[id],querySelector:selector=>settings[selector.slice(1)]}
 const sound=vm.runInNewContext(script+'\nsoundEngine()',{
  AudioContext,document,atob,window:{AudioContext,RIFTLINE_WARNINGS:clips}
 })
 return {sound,context,settings,played,get active(){return active}}
}

test('speaks an ordered pair, suppresses repeats and keeps only the latest pending warning',async()=>{
 const state=setup(),{sound,played,context}=state
 await sound.start('grass')
 sound.warning('credits','power')
 sound.warning('credits','power')
 sound.warning('factory')
 sound.warning('site')
 await flush()
 assert.deepEqual(played,['credits'])
 state.active.stop();await flush()
 assert.deepEqual(played,['credits','power'])
 state.active.stop();await flush()
 assert.deepEqual(played,['credits','power','site'])
 state.active.stop();await flush()
 sound.warning('site')
 await flush()
 assert.equal(state.active,null)
 context.currentTime=3
 sound.warning('site')
 sound.warning('factory')
 await flush()
 assert.equal(state.active.buffer,'site')
 context.currentTime=6
 state.active.stop();await flush()
 assert.equal(state.active,null,'Expired request should not play')
})

test('danger interrupts routine speech and orbital alerts take precedence without replaying a stale backlog',async()=>{
 const state=setup(),{sound,played,context}=state
 await sound.start('grass')
 sound.warning('credits','power')
 await flush()
 sound.warning('engaged')
 await flush()
 sound.warning('incoming')
 sound.warning('site')
 await flush()
 state.active.stop()
 await flush()
 context.currentTime=8
 sound.warning('engaged')
 await flush()
 assert.deepEqual(played,['credits','engaged','incoming'])
 assert.equal(state.active,null)
})

test('effects level, mute, pause and restarts also apply to speech in flight',async()=>{
 const state=setup(),{sound,settings,played}=state
 await sound.start('desert')
 sound.warning('credits')
 sound.warning('power')
 await flush()
 settings.effects.value=35
 sound.level()
 assert.equal(state.active.output.gain.value,.35)
 settings.mute.checked=true
 sound.level()
 sound.warning('factory')
 await flush()
 assert.equal(state.active,null)
 settings.mute.checked=false
 settings.effects.value=0
 sound.level()
 sound.warning('site')
 await flush()
 assert.equal(state.active,null)
 settings.effects.value=80
 sound.level()
 sound.warning('site')
 await flush()
 sound.pause(true)
 sound.warning('power')
 sound.pause(false)
 await flush()
 assert.equal(state.active,null)
 sound.warning('factory')
 sound.stop()
 sound.warning('power')
 await sound.start('snow')
 sound.warning('credits','power')
 await flush()
 await sound.start('grass')
 sound.warning('absent')
 await flush()
 assert.equal(state.active,null)
 assert.deepEqual(played,['credits','site','credits'])
})
