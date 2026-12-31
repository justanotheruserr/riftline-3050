'use strict'

const {app, BrowserWindow, Menu, dialog, ipcMain, session} = require('electron')
const {spawn} = require('node:child_process')
const {existsSync} = require('node:fs')
const path = require('node:path')
const {randomUUID} = require('node:crypto')
const {invitedGame, gameFile, gamePage, hostedPage, pilotPermission} = require('./routing.cjs')

const root = app.getAppPath()
const icon = path.join(__dirname, 'riftline.ico')
const product = 'Riftline 3050'
let lobby, online, hostManager

function protect(browserSession, origin) {
  const allowed = (contents, permission, details) => Boolean(contents && !contents.isDestroyed() &&
    contents.isFocused() && pilotPermission(root, origin, contents.getURL(), permission, details))
  browserSession.setPermissionRequestHandler((contents, permission, callback, details) =>
    callback(allowed(contents, permission, details)))
  browserSession.setPermissionCheckHandler((contents, permission, _origin, details) =>
    allowed(contents, permission, details))
  browserSession.webRequest.onBeforeRequest((details, callback) => {
    const url = new URL(details.url)
    let allowed = url.protocol === 'data:' || url.protocol === 'blob:'
    if (origin) allowed ||= url.origin === origin
    else allowed ||= Boolean(gameFile(root, details.url))
    callback({cancel: !allowed})
  })
  browserSession.on('will-download', (event, item) => {
    const file = item.getFilename()
    if (!/\.(glb|blend|json|png)$/i.test(file)) event.preventDefault()
  })
}

function desktopWindow(browserSession, preload) {
  const win = new BrowserWindow({
    title: product, icon, width: 1500, height: 940, minWidth: 1024, minHeight: 690,
    useContentSize: true, show: false, backgroundColor: '#09161d', autoHideMenuBar: true,
    webPreferences: {
      session: browserSession, ...(preload ? {preload} : {}),
      sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true,
      webviewTag: false, allowRunningInsecureContent: false, navigateOnDragDrop: false
    }
  })
  win.webContents.setWindowOpenHandler(() => ({action: 'deny'}))
  win.webContents.on('will-frame-navigate', event => {
    if (!event.isMainFrame) event.preventDefault()
  })
  return win
}

function openHostManager() {
  if (online || !lobby || lobby.isDestroyed() || !gamePage(root, lobby.webContents.getURL())) return
  if (hostManager) {
    dialog.showMessageBox(lobby, {message: 'Host manager is already open', detail: 'Switch to its window to manage your server.'})
    return
  }
  const folder = path.join(path.dirname(process.execPath), 'Host')
  const file = path.join(folder, 'RiftlineHost.exe')
  if (!app.isPackaged || !existsSync(file)) {
    dialog.showMessageBox(lobby, {
      message: 'Host manager is unavailable in this build',
      detail: 'Use the complete Windows release to run a server. You can still join a friend using their invite link.'
    })
    return
  }
  try {
    const processHandle = spawn(file, [], {cwd: folder, shell: false, stdio: 'ignore'})
    hostManager = processHandle
    processHandle.once('exit', () => { hostManager = null })
    processHandle.once('error', () => {
      hostManager = null
      dialog.showErrorBox(product, 'The host manager could not open. Extract the complete Windows release and try again.')
    })
    processHandle.unref()
  } catch {
    dialog.showErrorBox(product, 'The host manager could not open. Extract the complete Windows release and try again.')
  }
}

function controls(win, remote) {
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.isAutoRepeat || input.alt || input.meta) return
    if (input.code === 'F11') {
      event.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    } else if (input.control && input.shift && input.code === (remote ? 'KeyL' : 'KeyH')) {
      event.preventDefault()
      if (remote) win.close()
      else openHostManager()
    }
  })
  const actions = remote ? [
    {label: 'Return to offline lobby', accelerator: 'Ctrl+Shift+L', click: () => win.close()}
  ] : [
    {label: 'Open host manager', accelerator: 'Ctrl+Shift+H', click: openHostManager}
  ]
  win.setMenu(Menu.buildFromTemplate([
    {label: '&Game', submenu: [
      ...actions,
      {type: 'separator'},
      {label: 'Toggle full screen', accelerator: 'F11', click: () => win.setFullScreen(!win.isFullScreen())},
      {label: remote ? 'Close server window' : 'Exit', role: 'close'}
    ]},
    {label: '&Edit', submenu: [{role: 'copy'}, {role: 'paste'}, {role: 'selectAll'}]}
  ]))
}

function connect(url) {
  if (online) return online.focus()
  const network = session.fromPartition('match-' + randomUUID(), {cache: false})
  protect(network, url.origin)
  const win = desktopWindow(network)
  online = win
  const title = product + '  |  ' + url.host + '  |  Ctrl + Shift + L returns to lobby'
  win.setTitle(title)
  win.on('page-title-updated', event => event.preventDefault())
  for (const name of ['will-navigate', 'will-redirect']) {
    win.webContents.on(name, event => {
      if (!hostedPage(url.origin, event.url)) event.preventDefault()
    })
  }
  win.webContents.on('will-prevent-unload', event => event.preventDefault())
  controls(win, true)
  const full = lobby.isFullScreen()
  win.setBounds(lobby.getNormalBounds())
  if (lobby.isMaximized()) win.maximize()
  if (full) win.setFullScreen(true)
  win.once('closed', () => {
    online = null
    if (!lobby.isDestroyed()) {
      lobby.show()
      lobby.focus()
    }
  })
  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return
    win.show()
    lobby.hide()
  })
  win.webContents.on('render-process-gone', () => {
    if (!win.isDestroyed()) win.destroy()
  })
  win.loadURL(url.href).catch(() => {
    if (win.isDestroyed()) return
    win.destroy()
    dialog.showMessageBox(lobby, {
      type: 'error', message: 'Could not connect to ' + url.host,
      detail: 'Check the invitation and ask the host to keep their server open.'
    })
  })
}

function createLobby() {
  const local = session.defaultSession
  protect(local)
  lobby = desktopWindow(local, path.join(__dirname, 'lobby.cjs'))
  controls(lobby, false)
  lobby.webContents.on('will-navigate', event => {
    if (!gamePage(root, event.url)) event.preventDefault()
  })
  lobby.webContents.on('will-redirect', event => event.preventDefault())
  lobby.webContents.setWindowOpenHandler(({url}) => {
    if (/^Studio\/[a-zA-Z0-9-]+\.png$/.test(gameFile(root, url))) {
      const preview = desktopWindow(local)
      preview.setMenu(null)
      preview.webContents.on('will-navigate', event => event.preventDefault())
      preview.once('ready-to-show', () => preview.show())
      preview.loadURL(url).catch(() => preview.destroy())
    }
    return {action: 'deny'}
  })
  function fromLobby(event) {
    return !lobby.isDestroyed() && event.sender === lobby.webContents &&
      event.senderFrame === lobby.webContents.mainFrame && gameFile(root, event.senderFrame.url) === 'Play.html'
  }
  ipcMain.on('open-host-manager', event => {
    if (fromLobby(event)) openHostManager()
  })
  ipcMain.handle('connect-to-game', (event, address) => {
    if (!fromLobby(event) || typeof address !== 'string') return false
    const url = invitedGame(address)
    if (url) connect(url)
    return Boolean(url)
  })
  lobby.once('ready-to-show', () => {
    lobby.maximize()
    lobby.show()
  })
  lobby.on('closed', () => app.quit())
  lobby.loadFile(path.join(root, 'Play.html')).catch(() => {
    dialog.showErrorBox(product, 'The game could not load. Extract all files in the ZIP before opening Riftline 3050.')
    app.quit()
  })
}

app.setAppUserModelId('game.riftline3050.desktop')
app.enableSandbox()
app.whenReady().then(createLobby)
app.on('window-all-closed', () => app.quit())
