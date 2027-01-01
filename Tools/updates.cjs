'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const updates = require('../desktop/updates.cjs')

test('desktop update reuses unchanged files and leaves the previous install active on verification failure', async context => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'riftline-update-'))
  context.after(() => fs.rm(directory, {recursive:true, force:true}))
  const source = path.join(directory, 'bundle')
  await fs.mkdir(source)
  const data = {'Play.html':'game','RTS/version.js':'version','RTS/game.js':'play','RTS/net.js':'network',
    'vendor/three-r180.js':'three','GLB/AX-02.glb':'model'}
  const files = Object.fromEntries(Object.entries(data).map(([name, value]) =>
    [name, createHash('sha256').update(value).digest('hex')]))
  const manifest = {build:'1.0.9', files}
  const requested = []
  await fs.writeFile(path.join(source,'Play.html'), data['Play.html'])
  context.mock.method(global,'fetch', async url => {
    assert.equal(new URL(url).origin,updates.origin)
    const name = new URL(url).pathname.slice(1)
    if (name === 'manifest.json' || name === 'version.json') return Response.json(manifest)
    requested.push(name)
    return new Response(data[name])
  })
  const next = await updates.install(directory, source, '1.0.8', manifest.build, ()=>{})
  assert.equal(next.transferred, 5)
  assert(!requested.includes('Play.html'))
  assert.equal(await fs.readFile(path.join(next.root,'RTS/game.js'),'utf8'),'play')
  assert.match(await fs.readFile(path.join(next.root,'vendor/offline.js'),'utf8'),/AX-02/)
  manifest.build = '1.0.10'
  files['RTS/game.js'] = '0'.repeat(64)
  await assert.rejects(updates.install(directory, next.root, '1.0.8', manifest.build, ()=>{}), /verification/)
  assert.equal((await updates.installed(directory,'1.0.8')).build,'1.0.9')
})
