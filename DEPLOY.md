# Host Riftline 3050

Run one server for both players. It serves the game and model gallery, distributes player orders and keeps the match clock. Each device runs the simulation. Friends can open the same HTTPS address from different networks and use a private room code. See [Multiplayer](Multiplayer.md) for game controls.

## Docker Compose with HTTPS

1. Put the release folder or a full repository checkout on a host with Docker Compose. Run the following commands from the folder containing `compose.yaml`.
2. Point your domain to the host. Allow inbound TCP 80 and 443 for the Caddy proxy. Keep the internal game port private.
3. Set `RIFTLINE_DOMAIN` to your DNS hostname without a scheme, path or port. The example uses a placeholder. Replace it with your hostname.

```sh
export RIFTLINE_DOMAIN=play.example.org
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl -fsS "https://$RIFTLINE_DOMAIN/healthz"
```

Caddy handles HTTPS certificates and passes requests to the game container over a private network. The health response includes `status`, `protocol` and `release`. Open the domain in two browsers, create a co-op room on one and join on the other. Check both can issue commands and see the same match develop. Only the host needs Docker.

Run `docker compose logs --tail 100` to inspect startup. To upgrade, let active games finish, update the checkout to the new tag and repeat the build command. Refresh both clients before starting a new room. Use `docker compose down` to stop the service. The named volumes keep certificate data between restarts.

## Managed container

The repository includes a Dockerfile and a Render Blueprint in `render.yaml`. Use one web service with one instance, a health check at `/healthz` and its public HTTPS URL. The image reads `PORT` and uses `RENDER_EXTERNAL_URL` when `RIFTLINE_ORIGIN` is unset. For a custom domain or another provider set `RIFTLINE_ORIGIN` explicitly, for example `https://play.example.org`. Serve the game at the root of that exact origin. Both players should use that address.

## Existing HTTPS proxy

With Python 3.9 or newer and a proxy on the same host, run the server on loopback. Forward the whole public site to `http://127.0.0.1:3050`, preserving the browser's Origin header and JSON request bodies.

```sh
RIFTLINE_ORIGIN=https://play.example.org python3 LAN.py --hosted --local --port 3050
```

The `--hosted` switch requires a public HTTPS origin. Omitting `--local` with that switch binds the upstream HTTP server on all interfaces for use inside a private container network. `RIFTLINE_ROOT` can point to the game assets when the server executable lives elsewhere. For local play, run `python LAN.py --local` without a public origin.

## Scope

Rooms live in one server process. Restarting the process ends active sessions. Idle rooms expire after two minutes, and the maximum room lifetime is four hours. The service allows 32 rooms. A reverse proxy must accept up to 24 KiB for a game request. Ordinary commands use short JSON requests to `/lan`. Room creation is open to visitors to the site. Share the URL and room code with trusted players. The relay provides no accounts, persistent multiplayer saves or ranked matchmaking.

Run `python Tools/relay.py` for a simulated two-client match and `python Tools/hosted.py` to test origin handling and room setup against a local server. The hosted test exercises upstream HTTP. Verify DNS and the browser's HTTPS connection on the deployed domain separately.
