'use strict'

const assert = require('node:assert/strict')
const path = require('node:path')
const {test} = require('node:test')
const {pathToFileURL} = require('node:url')
const {invitedGame, gamePage, hostedPage, pilotPermission} = require('./routing.cjs')

test('Only the running game can capture the pointer', () => {
  const root = path.join(__dirname, '..')
  const origin = 'https://match.example'
  const game = pathToFileURL(path.join(root, 'Play.html')).href
  const gallery = pathToFileURL(path.join(root, 'Atlas.html')).href
  const hosted = origin + '/#multiplayer'
  const allows = (server, page, requestingUrl = page, permission = 'pointerLock', isMainFrame = true) =>
    pilotPermission(root, server, page, permission, {requestingUrl, isMainFrame})
  assert.ok(allows(null, game))
  assert.ok(allows(origin, hosted))
  assert.ok(allows(origin, origin + '/Play.html'))
  assert.equal(allows(origin, hosted, hosted, 'pointerLock', false), false)
  assert.equal(allows(null, game, game, 'media'), false)
  assert.equal(allows(null, game, gallery), false)
  assert.equal(allows(null, gallery, game), false)
  assert.equal(allows(origin, hosted, 'https://other.example/'), false)
  assert.equal(allows(origin, game), false)
  assert.equal(allows(null, hosted), false)
})

test('Invite links keep the room code and require HTTPS outside loopback', () => {
  assert.equal(invitedGame('https://match.example').href, 'https://match.example/#multiplayer')
  for (const url of ['https://match.example/#multiplayer=ABCD12', 'http://127.0.0.1:3050/#multiplayer',
    'http://localhost:3050/#multiplayer=ABCD12', 'http://[::1]:3050/#multiplayer']) {
    assert.equal(invitedGame(url).href, url)
  }
  for (const url of ['http://match.example/#multiplayer', 'file:///Play.html#multiplayer',
    'https://match.example/other#multiplayer', 'https://user@match.example/#multiplayer',
    'https://match.example/?foo#multiplayer', 'https://match.example/#multiplayer=too-long']) {
    assert.equal(invitedGame(url), null)
  }
})

test('Desktop navigation stays inside the installed game pages', () => {
  const root = path.join(__dirname, '..')
  const asset = name => pathToFileURL(path.join(root, name)).href
  assert.ok(gamePage(root, asset('Play.html') + '#layout=delta'))
  assert.ok(gamePage(root, asset('index.html') + '#JP-01'))
  assert.ok(gamePage(root, asset('Atlas.html')))
  assert.equal(gamePage(root, asset('../Play.html')), false)
  assert.equal(gamePage(root, asset('desktop/main.cjs')), false)
  assert.equal(gamePage(root, 'https://match.example/Play.html'), false)
})

test('Hosted games remain on the chosen origin and cannot open desktop pages', () => {
  const origin = 'https://match.example'
  assert.ok(hostedPage(origin, origin + '/#multiplayer'))
  assert.ok(hostedPage(origin, origin + '/index.html'))
  assert.equal(hostedPage(origin, 'file:///Play.html'), false)
  assert.equal(hostedPage(origin, 'https://another.example/Play.html'), false)
  assert.equal(hostedPage(origin, origin + '/desktop/main.cjs'), false)
})
