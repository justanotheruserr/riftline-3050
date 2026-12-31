'use strict'

const path = require('node:path')
const {fileURLToPath} = require('node:url')

function invitedGame(address) {
  try {
    const url = new URL(address)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    const allowed = url.protocol === 'https:' || (local && url.protocol === 'http:')
    if (!allowed || url.username || url.password || url.search || url.pathname !== '/') return null
    if (!url.hash) url.hash = 'multiplayer'
    if (!/^#multiplayer(?:=[a-z0-9]{6})?$/i.test(url.hash)) return null
    return url
  } catch {
    return null
  }
}

function gameFile(root, address) {
  try {
    const url = new URL(address)
    if (url.protocol !== 'file:' || url.host || url.search) return ''
    const file = path.relative(root, fileURLToPath(url)).split(path.sep).join('/')
    return file.startsWith('..') || path.isAbsolute(file) ? '' : file
  } catch {
    return ''
  }
}

function gamePage(root, address) {
  return ['Play.html', 'index.html', 'Atlas.html'].includes(gameFile(root, address))
}

function hostedPage(origin, address) {
  try {
    const url = new URL(address)
    return url.origin === origin && !url.username && !url.password &&
      ['/', '/Play.html', '/index.html', '/Atlas.html'].includes(url.pathname)
  } catch {
    return false
  }
}

function pilotPermission(root, origin, page, permission, details) {
  if (permission !== 'pointerLock' || !details?.isMainFrame || !details.requestingUrl) return false
  const playable = address => origin
    ? hostedPage(origin, address) && ['/', '/Play.html'].includes(new URL(address).pathname)
    : gameFile(root, address) === 'Play.html'
  return playable(page) && playable(details.requestingUrl)
}

module.exports = {invitedGame, gameFile, gamePage, hostedPage, pilotPermission}
