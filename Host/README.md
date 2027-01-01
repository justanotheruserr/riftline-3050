# Riftline 3050 host manager

Extract the whole Windows release. Launch the game and press **Ctrl+Shift+H**, or open **Host/RiftlineHost.exe**. Choose a connection, check the TCP port and click Start. The default is 3050. Choose another port between 1024 and 65535 if your first choice is busy.

- **Local test** runs only on this PC. Open two browser windows to play both seats.
- **Private LAN** shares the game over HTTP on your home network. Send the displayed LAN address to the other player. On a PC with multiple network adapters, use the address for your shared network.
- **Internet** creates a temporary public HTTPS address for a test session. Anyone with this address can open the game and model gallery while hosting runs. Share it only with trusted friends. The game listens on loopback and Cloudflare carries traffic to it. No account is needed. The link can take a moment to work. [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

Use **Open game** to launch the address in a browser, or **Copy address** and paste it into **Server settings** in the offline desktop lobby. Choose **Multiplayer → Host a game → Create room**. You automatically join as host. Share the invite with your friend, then select **Start match** when both players appear. Keep the host manager open until the match ends. **Stop hosting** closes the server and any temporary tunnel. Stopping discards multiplayer rooms. Start a new session for a fresh internet link.

For a permanent deployment with a stable address, follow the [hosting guide](../DEPLOY.md).

## Automatic host updates

The original v1.0.9 and earlier launchers need a one-time replacement. Close the host and copy the new `RiftlineHost.exe` into the existing `Host` folder beside `cloudflared.exe`. If using the host-only ZIP, extract it into the game directory that contains `Riftline 3050.exe`. Keep the other files in place.

Open the host normally. It checks the active Oracle game version, verifies the matching GitHub host update with the embedded Ed25519 public key and checks each changed file against its SHA-256 digest. It reuses matching files from the previous host, the desktop update cache or the original installation. Before switching, the new host checks the game version and multiplayer protocol. No game or server starts during this check.

An open manager stays on the version it launched with. Finish your match, close the manager and reopen it to pick up a new release. If an update fails, the manager uses the previous compatible installation when available. Reopen it to retry. Host files are kept in `%LOCALAPPDATA%\Riftline 3050\host-releases`. With all host windows closed you can remove that cache to reclaim space. Reconnect before opening the host again.

## Optional LAN permission

If a friend on your private network cannot connect, the packaged host offers **Allow TCP …** after LAN hosting starts. The button asks for confirmation and then requests Windows administrator approval for a helper. It grants inbound TCP to this copy of RiftlineHost.exe, on the selected port and the Private profile, from the local subnet. The helper removes its own rule when hosting stops or the launcher exits. Local test and Internet mode do not use this helper. [Windows firewall rules](https://learn.microsoft.com/en-us/powershell/module/netsecurity/new-netfirewallrule) · [Removing a named rule](https://learn.microsoft.com/en-us/powershell/module/netsecurity/remove-netfirewallrule)

If Windows reports that cleanup could not be confirmed, use Windows Defender Firewall with Advanced Security to check for the matching **Riftline 3050 LAN (TCP …)** inbound rule. The host displays the unique rule name in that case.

## Build on Windows x64

Use 64-bit Python 3.10 or newer with Tk. From the project root, run these commands in a dedicated Python environment.

```powershell
python -m pip install -r Host/requirements.txt
python -B Host/check.py
python -B Host/check_updates.py
python -B Host/build.py --out dist/Host
python -B Tools/fetch-tunnel.py dist/Host
```

The build creates `dist/Host/RiftlineHost.exe`. The last command verifies and saves the [Windows x64 connector](https://github.com/cloudflare/cloudflared/releases/tag/2026.12.2) and its notices beside the launcher. Package this directory with the Electron release. The host reads the game files in `../resources/app` relative to the Host folder. In a source checkout it uses the parent directory. Set `RIFTLINE_ROOT` to override that location for local tests.

Running `python -B Host/host.py` starts the window from source. Firewall controls require the packaged launcher. Tests start a temporary loopback server, exercise the window with a hidden UI, and simulate connector output. Tests do not launch cloudflared or change firewall rules.

## Publishing Windows host updates

1. Build on the signing account using `python -B Host/build.py --out dist/Host --sign-key <path-to-protected-key>`. Alternatively, set `RIFTLINE_HOST_SIGNING_KEY` to the file path. Keep the Windows DPAPI key outside the repository, release folders and archives. Local unsigned builds can run without it.
2. Include the connector as described above. Run `npm run dist:win -- --host dist/Host`. The desktop packager copies the signed host executable and its detached signature metadata beside the ZIP.
3. Upload **RiftlineHost.exe** and **RiftlineHost.json** as individual assets of the same GitHub release as the game, with tag `v<version>`. Keep those filenames unchanged. Publish the assets before activating that version on Oracle. If they are temporarily unavailable, existing launchers retry next time. Give host code changes a new game version. Revisions such as `-r2` are for game assets with the same host and protocol.

For a separate distribution, generate a new key with `python -B Host/sign_release.py --create-key <new-external-path>` and set the new public key and distribution URLs in `Host/host_updates.py` before the initial build. Existing launchers trust their original public key. Replacing or losing the signing key requires a fresh one-time launcher installation.
