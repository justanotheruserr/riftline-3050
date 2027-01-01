import {packager} from '@electron/packager'
import {access, cp, mkdir, readFile, readdir, stat} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import path from 'node:path'
import {parseArgs} from 'node:util'

const root = path.dirname(import.meta.dirname)
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const {values} = parseArgs({
  options: {
    out: {type: 'string', default: 'dist'},
    host: {type: 'string'},
    'zip-dir': {type: 'string'},
    'no-zip': {type: 'boolean'}
  }
})
const out = path.resolve(values.out)
const host = values.host && path.resolve(values.host)
const release = path.resolve(values['zip-dir'] || values.out)
const name = 'Riftline-3050-' + manifest.version + '-win-x64'
const appFiles = new Set([
  '', 'package.json', 'Play.html', 'index.html', 'Atlas.html', 'roster.js', 'viewer.js',
  'desktop', 'desktop/main.cjs', 'desktop/lobby.cjs', 'desktop/routing.cjs', 'desktop/riftline.ico',
  'desktop/updates.cjs',
  'vendor', 'vendor/offline.js', 'vendor/three-r180.js', 'vendor/LICENSE.txt',
  'GLB', 'Blender', 'Views', 'Studio', 'RTS', 'RTS/regions'
])
function included(file) {
  const relative = file.replace(/^\//, '')
  return appFiles.has(relative) ||
    /^(?:GLB\/[\w-]+\.glb|Blender\/[\w-]+\.blend|(?:Views|Studio)\/[\w-]+\.png|RTS\/[\w-]+\.(?:js|css)|RTS\/regions\/[\w-]+\.jpg)$/.test(relative)
}

if (host) await access(path.join(host, 'RiftlineHost.exe'))
if ((await stat(path.join(root, 'vendor', 'offline.js'))).size < 1e6) {
  throw Error('Generate the offline model library before packaging.')
}
const [folder] = await packager({
  dir: root, out, arch: 'x64', platform: 'win32', overwrite: true, asar: false, prune: false,
  electronVersion: manifest.devDependencies.electron,
  name: manifest.productName, appVersion: manifest.version, icon: path.join(import.meta.dirname, 'riftline.ico'),
  ignore: file => !included(file),
  win32metadata: {CompanyName: manifest.productName, FileDescription: manifest.description, ProductName: manifest.productName}
})
if (host) {
  const contents = await readdir(host, {recursive: true, withFileTypes: true})
  if (contents.some(item => item.isSymbolicLink() || /^\.|\.(?:log|env|pem|key|pyc|dpapi)$/i.test(item.name))) {
    throw Error('Host folder must contain only the built runtime and its public notices.')
  }
  await cp(host, path.join(folder, 'Host'), {recursive: true})
  if (contents.some(item => item.name === 'RiftlineHost.json')) {
    const metadata = await readFile(path.join(host,'RiftlineHost.json'))
    const {record,signature} = JSON.parse(metadata)
    const executable = await readFile(path.join(host,'RiftlineHost.exe'))
    if (record.version !== manifest.version || record.size !== executable.length ||
        record.sha256 !== createHash('sha256').update(executable).digest('hex') || !/^[0-9a-f]{128}$/.test(signature)) {
      throw Error('Rebuild the signed host for this release before packaging.')
    }
    await mkdir(release, {recursive:true})
    if (host !== release) {
      for (const name of ['RiftlineHost.exe','RiftlineHost.json']) {
        await cp(path.join(host,name),path.join(release,name))
      }
    }
    console.log('Include RiftlineHost.exe and RiftlineHost.json as separate GitHub release assets.')
  } else {
    console.warn('Local host build only. To publish automatic host updates, sign the host with Host/build.py.')
  }
}
const resources = path.join(folder, 'resources', 'app')
for (const required of appFiles) await access(path.join(resources, required))
for (const page of ['Play.html', 'index.html', 'Atlas.html']) {
  const html = await readFile(path.join(resources, page), 'utf8')
  for (const [, asset] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    if (!asset.startsWith('https:')) await access(path.join(resources, asset))
  }
}
for (const file of ['Riftline 3050.exe', 'LICENSES.chromium.html']) await access(path.join(folder, file))
console.log('Desktop folder', folder)
if (!values['no-zip']) {
  await mkdir(release, {recursive: true})
  const archive = path.join(release, name + '.zip')
  execFileSync(process.env.PYTHON || 'python', [path.join(import.meta.dirname, 'archive.py'), folder, archive],
    {stdio: 'inherit', windowsHide: true})
}
