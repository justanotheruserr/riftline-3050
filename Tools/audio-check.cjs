'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {chromium} = require('playwright-core')

function writeWav(directory, encoded, rate, filename = 'effects.wav') {
  const pcm = Buffer.from(encoded, 'base64')
  const header = Buffer.alloc(44)
  header.write('RIFF')
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(2, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 4, 28)
  header.writeUInt16LE(4, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  fs.mkdirSync(directory, {recursive:true})
  fs.writeFileSync(path.join(directory, filename), Buffer.concat([header, pcm]))
}

async function render({rate, preview, roster = false}) {
  let seed = 3050, decoded = 0, maxVoices = 0
  Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  const context = new OfflineAudioContext(2, rate * (roster ? 68 : 16), rate)
  const resume = context.resume.bind(context)
  const decode = context.decodeAudioData.bind(context)
  context.resume = async () => {}
  context.decodeAudioData = async data => {
    const buffer = await decode(data)
    if (buffer.length) decoded++
    return buffer
  }
  window.AudioContext = function () { return context }
  const sound = soundEngine()
  await sound.start('desert')
  sound.listener({x:0,z:0,halfWidth:21,zoom:24,rightX:1,rightZ:0})
  const near = {code:'01',x:-15,z:0,r:1.6}
  const far = {...near,x:15,z:108}
  const timeline = roster ? [] : [
    [.15, () => sound.cue('move')],
    [.55, () => sound.cue('capture')],
    [3.9, () => sound.event('fire', {code:'I1',x:-9,z:0}, {count:3,gap:.075})],
    [4.3, () => sound.event('fire', {code:'I1',x:-9,z:0}, {count:3,gap:.075})],
    [4.9, () => sound.event('fire', {code:'01',x:9,z:0})],
    [6.7, () => sound.event('explode', near)],
    [9.6, () => sound.event('explode', far)]
  ]
  for (let step = 0; !roster && step < 9; step++) {
    timeline.push([1.3 + step * .18, () => sound.event('move',
      {id:1,code:'01',x:step * 4 - 16,z:0,r:1.6,moving:true}, {pace:1})])
  }
  for (let wave = 0; !roster && wave < 8; wave++) {
    timeline.push([13 + wave * .11, () => {
      const codes = ['I1','01','02','03','07','08','11']
      for (let id = 1; id <= 35; id++) {
        const code = codes[id % codes.length]
        const unit = {id,code,x:(id % 5 - 2) * 11,z:wave,r:1.5,air:['07','08','11'].includes(code),moving:true}
        sound.event('move', unit, {pace:1})
        sound.event('fire', unit)
        if (id % 4 === 0) sound.event('explode', unit)
        maxVoices = Math.max(maxVoices, sound.active)
      }
    }])
  }
  const markers = [], missing = []
  if (roster) {
    const {profile} = createTracers(null)
    const codes = ['I1','I2','I3','I4','I5','01','02','03','04','05A','05B','05C','05D','05F','06','07','08','09','10','11','I6']
    let sources = 0
    const createSource = context.createBufferSource.bind(context)
    context.createBufferSource = () => { sources++; return createSource() }
    const add = (time, type, code, options = {}) => {
      const {count,gap} = profile((options.alien ? 'AX-' : 'US-') + code, type)
      const id = codes.indexOf(code) + 1
      const unit = {id,code,x:id % 2 ? -6 : 6,z:0,r:1.5,air:['07','08','09','10','11'].includes(code),
        moving:type === 'move',building:code.startsWith('B')}
      const label = (options.alien ? 'AX-' : '') + code + ' ' + type
      markers.push({time,label})
      timeline.push([time, () => {
        const before = sources
        sound.event(type, unit, {pace:1,count,gap,...options})
        if (type === 'fire' && code === '11') {
          for (const bank of [1,2]) sound.event(type, unit, {bank,count,gap})
        }
        if (before === sources) missing.push(label)
        maxVoices = Math.max(maxVoices, sound.active)
      }])
    }
    codes.forEach((code, index) => {
      const start = code === 'I6' ? 56.4 : index
      add(start + .06, 'move', code)
      add(start + .45, code === 'I6' ? 'heal' : code === 'I5' ? 'repair' : 'fire', code)
    })
    add(20.25, 'intercept', '05B')
    add(20.95, 'jam', '05C')
    add(21.65, 'shield', '05D')
    add(22.35, 'repair', '05F')
    add(23.05, 'dash', 'I4')
    add(23.75, 'hit', '01')
    add(24.5, 'hit', '11', {absorbed:70})
    add(25.2, 'warpCharge', '11')
    add(26.8, 'warpArrive', '11')
    add(27.8, 'warpReady', '11')
    add(28.7, 'citadelDrop', 'citadel')
    add(30.7, 'citadelReady', 'citadel')
    add(31.5, 'citadelHit', 'citadel')
    add(32.3, 'citadelDown', 'citadel')
    add(33.3, 'fire', 'B4')
    add(34, 'fire', 'B5')
    add(34.8, 'charge', 'B7')
    add(36, 'move', '07', {alien:true})
    add(36.5, 'fire', '07', {alien:true})
    add(37.3, 'explode', '07', {alien:true})
    add(38.3, 'explode', '01')
    add(39.3, 'explode', 'B4')
    add(40.8, 'orbital', 'B7')
    add(44.3, 'turn', '01')
    add(45.4, 'brake', '02')
    add(46.5, 'repair', 'B13')
    add(47.5, 'construct', 'B8')
    add(49.9, 'built', 'B8')
    add(51.3, 'ready', 'B8')
    add(52.6, 'move', '08', {cockpit:true,pace:0})
    add(53.7, 'hit', 'I3')
    add(54.55, 'explode', 'I5')
    add(55.65, 'fire', '11', {alien:true})
    const cues = ['select','pilot','release','queue','attack','move','confirm','cancel','place',
      'research','built','ready','promote','capture','lost','neutral','victory','defeat']
    cues.forEach((kind,index)=>{
      const time = 57.7 + index * .5
      markers.push({time,label:kind})
      timeline.push([time,()=>{
        const before = sources
        sound.cue(kind)
        if(before === sources)missing.push(kind)
      }])
    })
  }
  const pauses = timeline.map(([when, play]) => context.suspend(when).then(async () => {
    play()
    await Promise.resolve()
    await resume()
  }))
  const [mix] = await Promise.all([context.startRendering(), ...pauses])
  sound.stop()
  const channels = [mix.getChannelData(0), mix.getChannelData(1)]
  const meter = (start,end) => channels.map(channel => {
    const frames = channel.subarray(start * rate, end * rate)
    return 10 * Math.log10(frames.reduce((sum, value) => sum + value * value, 0) / frames.length)
  })
  const levels = {cue:meter(.15,.4), move:meter(1.5,2.7), fire:meter(3.9,4.65),
    near:meter(6.7,9.4), far:meter(9.6,12.3), busy:meter(13,14.5)}
  for (const mark of markers) mark.db = Math.max(...meter(mark.time,mark.time + .35))
  let peak = 0, audio
  for (const channel of channels) for (const value of channel) peak = Math.max(peak, Math.abs(value))
  if (preview) {
    const pcm = new Int16Array((roster ? mix.length : 13 * rate) * 2)
    for (let i = 0; i < pcm.length; i++) pcm[i] = Math.round(channels[i % 2][i >> 1] * 32767)
    const bytes = new Uint8Array(pcm.buffer)
    let raw = ''
    for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192))
    audio = btoa(raw)
  }
  if (roster) return {audio,markers,missing,peak,maxVoices,stopped:sound.active}
  return {audio, decoded, expected:Object.keys({...window.SOUNDS,...window.RIFT_FOLEY}).length,
    near:sound.spatial(near,58), far:sound.spatial(far,58), peak, levels, maxVoices, stopped:sound.active}
}

async function interruptions() {
  const NativeContext = window.AudioContext
  const streams = []
  let unavailable = false
  const sleep = ms => new Promise(resolve => setTimeout(resolve,ms))
  async function until(predicate, message, timeout=6500) {
    const end = performance.now()+timeout
    while (!predicate()) {
      if (performance.now()>end) throw Error(message)
      await sleep(50)
    }
  }
  window.AudioContext = function(options) {
    if (unavailable) throw new DOMException('Temporary output failure','NotSupportedError')
    const stream = new NativeContext(options)
    streams.push(stream)
    const createCompressor = stream.createDynamicsCompressor.bind(stream)
    stream.createDynamicsCompressor = () => stream.mixer = createCompressor()
    const createAnalyser = stream.createAnalyser.bind(stream)
    stream.createAnalyser = () => stream.meter = createAnalyser()
    return stream
  }
  const audible = () => {
    const stream = streams.at(-1)
    if (stream.state!=='running' || !stream.meter) return false
    const data = new Float32Array(stream.meter.fftSize)
    stream.meter.getFloatTimeDomainData(data)
    return data.some(value=>Math.abs(value)>.00001)
  }
  const sound = soundEngine()
  const mute = document.querySelector('#mute')
  document.querySelector('#ambience').value=40
  try {
    await sound.start('grass')
    await until(audible,'Background mix did not start')
    const initial = streams[0]
    await initial.suspend()
    await until(audible,'Suspended audio did not resume')
    sound.pause(true)
    await until(()=>initial.state==='suspended','Intentional pause was ignored')
    window.dispatchEvent(new Event('focus'))
    await sleep(1200)
    if (initial.state!=='suspended') throw Error('Focus canceled an intentional pause')
    sound.pause(false)
    await until(audible,'Explicit resume failed')
    mute.checked=true
    sound.level()
    await sleep(4100)
    if (audible()||streams.length!==1) throw Error('Mute triggered recovery')
    mute.checked=false
    sound.level()
    await until(audible,'Unmute failed')
    initial.mixer.disconnect()
    await until(()=>streams.length===2&&audible(),'Silent mix did not recover')
    if (initial.state!=='closed') throw Error('Old graph is still running')
    await sound.start('grass')
    unavailable=true
    await streams.at(-1).close()
    await sleep(1250)
    unavailable=false
    await until(()=>streams.length===3&&audible(),'Audio did not recover when the device returned',12500)
    sound.stop()
    await streams.at(-1).close()
    window.dispatchEvent(new Event('focus'))
    await sleep(200)
    if (streams.length!==3) throw Error('Stopped match restarted audio')
    return 'Browser audio resumed after suspension, silent output and device loss. Pause, mute and stop respected.'
  } finally {
    sound.stop()
    for (const stream of streams) if (stream.state!=='closed') await stream.close()
    window.AudioContext = NativeContext
  }
}

async function check() {
  const rate = 48000, args = process.argv.slice(2), output = args.find(arg => !arg.startsWith('--'))
  const browser = await chromium.launch({channel:'chrome'})
  try {
    const page = await browser.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.setContent('<input id="score" value="0"><input id="ambience" value="0"><input id="effects" value="80"><input id="mute" type="checkbox">')
    for (const name of ['soundbank','foley','audio']) await page.addScriptTag({path:path.resolve(__dirname,'../RTS',name+'.js')})
    if (args.includes('--interruptions')) {
      console.log(await page.evaluate(interruptions))
      await page.fill('#ambience','0')
    }
    const {audio, ...result} = await page.evaluate(render, {rate,preview:!!output})
    const {decoded, expected, near, far, peak, levels, maxVoices, stopped} = result
    console.log(result)
    assert.deepEqual(errors, [])
    assert.ok(expected > 0 && decoded === expected, 'Some sound bank entries failed to decode')
    for (const [kind, stereo] of Object.entries(levels)) assert.ok(Math.max(...stereo) > -75, kind + ' is silent')
    assert.ok(levels.near[0] > levels.near[1] && levels.far[1] > levels.far[0], 'Incorrect stereo direction')
    assert.ok(levels.near[0] > levels.far[1] + 4, 'Distant explosion is too loud')
    assert.ok(far.gain < near.gain && far.delay > near.delay && far.cutoff < near.cutoff)
    assert.ok(peak > .05 && peak < 1, 'Silent or clipped mix')
    assert.ok(maxVoices >= 16 && maxVoices <= 32, 'Unexpected voice count under load')
    assert.equal(stopped, 0, 'Stop left voices active')
    if (output) writeWav(output, audio, rate)
    if (args.includes('--roster')) {
      await page.addScriptTag({path:path.resolve(__dirname,'../RTS/tracers.js')})
      const mix = await page.evaluate(render, {rate,preview:!!output,roster:true})
      assert.deepEqual(errors, [])
      assert.deepEqual(mix.missing, [], 'No audio source started for these actions')
      for (const {label,db} of mix.markers) assert.ok(db > -75, label + ' is silent')
      assert.ok(mix.peak > .05 && mix.peak < 1, 'Silent or clipped roster mix')
      assert.ok(mix.maxVoices <= 32 && mix.stopped === 0, 'Unexpected roster voice count')
      console.log(mix.markers.length + ' roster actions passed. Peak ' + mix.peak.toFixed(3))
      if (output) {
        writeWav(output, mix.audio, rate, 'effects-roster.wav')
        const rows = mix.markers.map(({time,label,db}) => time.toFixed(2)+'s\t'+label+'\t'+db.toFixed(1)+' dBFS')
        fs.writeFileSync(path.join(output,'effects-roster.txt'), rows.join('\n')+'\n')
      }
    }
  } finally {
    await browser.close()
  }
}

check().catch(error => {console.error(error); process.exitCode = 1})
