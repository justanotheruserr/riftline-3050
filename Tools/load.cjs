'use strict'

global.window = global
global.FIELD = {halfX:560, halfZ:378, baseX:406, baseZ:147, scale:7, seed:3050, extraSites:true}
for (const script of ['strategy', 'routes', 'campaign', 'operations', 'history', 'sim']) {
  require('../RTS/' + script + '.js')
}

exports.mapEngine = async function () {
  global.document = {createElement: () => ({getContext: () => new Proxy({}, {get: () => () => {}})})}
  require('../vendor/three-r180.js')
  require('../RTS/maps.js')
  const core = Buffer.from(window.libraries['three.core']).toString('base64')
  return import('data:text/javascript;base64,' + core)
}
