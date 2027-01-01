'use strict'
const path = require('node:path')
const {createHash, randomUUID} = require('node:crypto')
const fs = require('node:fs/promises')

const origin = 'https://riftline.129-225-73-191.sslip.io'
const validBuild = value => typeof value === 'string' && /^\d+\.\d+\.\d+(?:-r[1-9]\d*)?$/.test(value)
const asset = /^(?:Play\.html|index\.html|Atlas\.html|roster\.js|viewer\.js|vendor\/(?:three-r180\.js|LICENSE\.txt)|RTS\/[\w-]+\.(?:js|css)|RTS\/regions\/[\w-]+\.jpg|GLB\/[A-Z0-9-]+\.glb|(?:Views|Studio)\/[\w-]+\.png|Blender\/[\w-]+\.blend)$/
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

async function get(route, limit, timeout) {
  const response = await fetch(origin + route, {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(timeout)
  })
  if (!response.ok) throw Error('Update service unavailable')
  const buffers = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > limit) throw Error('Unexpected file size')
    buffers.push(chunk)
  }
  return Buffer.concat(buffers)
}

async function latest() {
  const info = JSON.parse(await get('/version.json', 1024, 4500))
  if (!validBuild(info.build)) throw Error('Invalid release')
  return info.build
}

async function installed(directory, bundled) {
  try {
    const name = await fs.readFile(path.join(directory,'current'), 'utf8')
    if (!/^[0-9a-f-]{36}$/.test(name)) return null
    const root = path.join(directory, name)
    const {build, base} = JSON.parse(await fs.readFile(path.join(root,'release.json'), 'utf8'))
    if (base !== bundled || !validBuild(build)) return null
    await fs.access(path.join(root,'Play.html'))
    return {root, build}
  } catch {
    return null
  }
}

async function install(directory, source, bundled, target, progress) {
  const manifest = JSON.parse(await get('/manifest.json', 2000000, 12000))
  if (!validBuild(target) || target !== manifest.build) throw Error('Release changed')
  const entries = Object.entries(manifest.files).filter(([name]) => !name.startsWith('delivery/'))
  const required = ['Play.html','RTS/version.js','RTS/game.js','RTS/net.js','vendor/three-r180.js']
  if (entries.length > 3000 || !required.every(name => manifest.files[name]) ||
      entries.some(([name,digest]) => !asset.test(name) || !/^[a-f0-9]{64}$/.test(digest))) {
    throw Error('Invalid game manifest')
  }
  const models = entries.map(([name]) => name).filter(name => name.startsWith('GLB/')).sort()
  if (!models.length) throw Error('Missing game models')
  const id = randomUUID()
  const root = path.join(directory, id)
  await fs.mkdir(root, {recursive:true})
  let transferred = 0
  try {
    for (const [index,[name,digest]] of entries.entries()) {
      const dest = path.join(root, name)
      await fs.mkdir(path.dirname(dest), {recursive:true})
      const local = await fs.readFile(path.join(source, name)).catch(() => null)
      if (local && hash(local) === digest) {
        await fs.writeFile(dest, local, {flag:'wx'})
      } else {
        const query = name.endsWith('.html') ? '?raw=' : '?v='
        const bytes = await get('/'+name+query+digest, 64000000, 90000)
        if (hash(bytes) !== digest) throw Error('File verification failed')
        await fs.writeFile(dest, bytes, {flag:'wx'})
        transferred++
      }
      if (index % 8 === 0) progress(Math.floor(92*(index+1)/entries.length))
    }
    const stream = await fs.open(path.join(root,'vendor','offline.js'), 'wx')
    try {
      await stream.writeFile('window.cacheGLB={};\n')
      for (const name of models) {
        const model = await fs.readFile(path.join(root,name))
        const key = path.basename(name,'.glb')
        await stream.writeFile("cacheGLB['"+key+"']='"+model.toString('base64')+"';\n")
      }
    } finally {
      await stream.close()
    }
    progress(99)
    if (await latest() !== target) throw Error('Release changed')
    await fs.writeFile(path.join(root,'release.json'), JSON.stringify({build:target,base:bundled}))
    const pointer = path.join(directory,id+'.tmp')
    await fs.writeFile(pointer, id, {flag:'wx'})
    await fs.rename(pointer, path.join(directory,'current'))
    return {root, build:target, transferred}
  } catch (error) {
    await fs.rm(root, {recursive:true,force:true})
    throw error
  }
}
module.exports = {origin, latest, installed, install}
