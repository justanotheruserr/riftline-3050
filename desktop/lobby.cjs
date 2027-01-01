'use strict'

const {ipcRenderer, contextBridge} = require('electron')

contextBridge.exposeInMainWorld('riftDesktop', {
  status: () => ipcRenderer.invoke('release-status'),
  install: build => ipcRenderer.invoke('apply-release', build)
})
ipcRenderer.on('update-progress', (_event, value) => {
  const button = document.getElementById('applyRelease')
  if (button) button.textContent = 'Updating ' + value + '%'
})

window.addEventListener('DOMContentLoaded', () => {
  if (window.location.protocol !== 'file:' || !window.location.pathname.endsWith('/Play.html')) return
  const status = document.getElementById('updateStatus')
  if (status) {
    const button = document.createElement('button')
    button.textContent = 'Play latest online'
    button.addEventListener('click', event => {
      if (event.isTrusted) ipcRenderer.invoke('play-live')
    })
    status.replaceChildren(button)
  }
  const addHost = () => {
    const slot = document.getElementById('desktopHost')
    if (!slot) return false
    const instructions = document.getElementById('lanInstructions')
    if (instructions) instructions.hidden = true
    document.getElementById('lanConnect').addEventListener('submit', async event => {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.isTrusted) return
      const error = document.getElementById('lanError')
      error.textContent = ''
      const address = document.getElementById('serverAddress').value.trim()
      if (!await ipcRenderer.invoke('connect-to-game', address)) {
        error.textContent = 'Enter an HTTPS game link or a local address such as http://127.0.0.1:3050.'
      }
    }, true)
    const header = document.createElement('h3')
    header.textContent = 'Start your own server'
    const launch = document.createElement('button')
    launch.id = 'startDesktopHost'
    launch.textContent = 'Open host manager'
    launch.style.width = '100%'
    const description = document.createElement('p')
    description.textContent = 'Choose who can connect in the host window. Keep it running while you play.'
    const tip = document.createElement('p')
    tip.textContent = 'Press Ctrl + Shift + L to leave an online server and return to this lobby.'
    tip.style.opacity = '.78'
    launch.addEventListener('click', event => {
      if (event.isTrusted) ipcRenderer.send('open-host-manager')
    })
    slot.append(header, description, launch, tip)
    return true
  }
  if (!addHost()) {
    const observer = new MutationObserver(() => {
      if (addHost()) observer.disconnect()
    })
    observer.observe(document.body, {childList: true})
  }
})
