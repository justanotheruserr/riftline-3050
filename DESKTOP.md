# Riftline 3050 for Windows

Download the Windows x64 ZIP from the latest release. Extract the entire folder and open **Riftline 3050.exe**. Keep the Host and resources folders next to the executable. The portable release includes Electron and the complete model library. Skirmish and campaign work offline. Hardware acceleration and WebGL 2 are required.

- **F11** toggles full screen. Tap **Alt** to see the Game menu.
- **Ctrl+Shift+H** opens the host manager from the offline game. You can also choose **Multiplayer → Open host manager** or launch **Host/RiftlineHost.exe**.
- **Ctrl+Shift+L** closes a server window and returns to the offline lobby. Leave the match first to avoid abandoning your seat.

## Game updates

Version 1.0.8 introduces required updates. After a new release is detected, finish the current match and use **Update now** before starting another. The client downloads changed game files from Oracle, verifies their SHA-256 hashes and opens the new game from local storage. Keep enough disk space for a separate game copy. If verification fails, choose **Retry update**. The previous copy stays intact.

An offline launch uses the installed game unless it already knows a required update is pending. Reconnect to install a pending update. The Electron launcher itself still needs a full ZIP when it changes.

**Host updates** run automatically when the host manager opens. If you installed the original v1.0.9 Windows ZIP or an earlier version, close the manager and replace just `Host/RiftlineHost.exe` once with the [self-updating launcher](Host/README.md#automatic-host-updates). Keep the internet connector beside it. Future launches check for a compatible host and reuse matching game files. An open session stays on its current version until you close the host.

## Play together

1. The host opens the host manager, chooses **Internet** and starts hosting. Keep the manager open until both players have finished. The temporary HTTPS address is public while hosting is active. Share it with a trusted friend.
2. Open the game at that address or paste it into **Multiplayer → Connect to server** in the desktop game. Choose your faction, select co-op or 1 vs 1 and create a room.
3. Send the invite link to your friend. They can paste the link into the same desktop field or open it in a browser. Each player can choose a different faction.

The desktop connection field accepts HTTPS links and HTTP on the same PC. For **Private LAN**, the other player should open the displayed LAN address in a browser. See the [host guide](Host/README.md) for the optional Windows firewall permission and the [deployment guide](DEPLOY.md) for permanent hosting.

The online window uses an isolated session and has no access to the desktop launcher. Offline settings and saves are kept in your Windows user profile. The ZIP is unsigned.

## Build from source

Use Windows x64, Node.js 22.12 or later and Python 3.10 or later. Run these commands from the repository root. The first build downloads the pinned Electron runtime.

```powershell
python Tools/build-offline.py
npm ci
npm run test:desktop
npm start
```

To bundle the host manager, first follow [Build on Windows x64](Host/README.md#build-on-windows-x64) including the connector and its license for Internet mode. Verify that the distribution folder contains only public runtime files, then run the following command.

```powershell
npm run dist:win -- --host dist/Host
```

The packager writes the portable folder and a checked ZIP to `dist/`. Use `--out` to choose another staging directory or `--zip-dir` for a separate destination. Omit `--host` to build a client that can join a server without bundling the manager. The offline model cache is generated separately from the GLB files so it stays out of source control.
