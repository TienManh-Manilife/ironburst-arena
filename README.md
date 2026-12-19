# Ironburst Arena

Original browser-based 2D tactical tank game prototype. Designed for private local/LAN play. All graphics in alpha 0.2 are original procedural Canvas graphics; no assets from existing games are used.

## Quick start (Docker Desktop)

From this directory:

```powershell
docker compose up -d --build
docker compose ps
```

Open **http://localhost:8080**. Health endpoint: http://localhost:8080/health.

Stop with `docker compose down`. View logs: `docker compose logs -f game`.

The default published port binds to loopback only. For friends on a trusted LAN, copy `.env.example` to `.env` and set `HOST_BIND=0.0.0.0`, then recreate the container. Use `ipconfig` to identify your LAN IP and share http://YOUR-LAN-IP:8080. Only allow access from your private network; do not expose the prototype to the public Internet. For remote friends, use a private mesh VPN or a secured reverse proxy later. Room codes are identifiers, not robust authentication.

## Development without Docker

Node.js 22+ (no external npm dependencies):

```powershell
npm test
npm start
```

Open http://localhost:8080. The process listens on 0.0.0.0; use only a trusted development network or restrict local firewall exposure.

## Alpha features

- Solo: one pilot against 3 simple bots.
- Co-op PvE: up to 10 friends against 5 simple bots.
- Team PvP: up to 10 pilots, balanced by team count on join.
- 3 tank classes: Striker, Bulwark, Scout.
- WASD / arrows: move. Mouse: aim and left click / Space: fire. Shift: dash.
- One original arena with terrain, obstacles and basic collision.
- Server-controlled movement, projectiles, damage, respawn and scores.
- Timed rounds, score targets, victory/defeat and host-only rematch. PvP waits for both teams and resets when the next opponent joins after a disconnect.
- Room creation and join via six-character code; in-memory sessions.
- No third-party assets, packages or CDN calls.

## Architecture

```text
public/        HTML/CSS, procedural 2D Canvas rendering and input
server/game.js Authoritative game simulation, rooms, bot steering and collision
server/index.js HTTP server, SSE snapshots and JSON input endpoints
tests/         Node built-in game and HTTP integration tests
Dockerfile     Non-root Node.js runtime
compose.yaml   Container port, health check, restricted runtime
```

Server runs at 30 simulation ticks per second and sends snapshots at 15 Hz via Server-Sent Events. Client sends inputs at up to 20 Hz through same-origin HTTP POST and interpolates positions. The transport intentionally uses dependency-free SSE + HTTP for this early prototype; migration to WebSocket/Colyseus is a possible next milestone.

## Current limitations

- Prototype only: no persistent accounts, authentication, matchmaking, advanced bot pathfinding, progression, boss raids, or sound.
- No public-hosting hardening, robust rate limits, or load benchmarks. Room state is lost when the process stops.
- Keyboard and mouse controls; mobile touch controls are not yet implemented.
- Visuals are original procedural primitives, intended to be replaced with original art/animation later.
- Solo/Co-op bots respawn during each round; score counts eliminations. Timed rounds compare the fraction of each team’s target score reached.

## Milestones

1. Prototype / verify multiplayer and Docker on local PC (round lifecycle included).
2. WebSocket transport, reconnection and lobby ready states.
3. Original tank art, skills, additional maps and effects.
4. PvE waves, boss encounters, improved AI, persistent identity.
5. Load test and secure private hosting.

Private project — all rights reserved unless otherwise specified.
