# Ironburst Arena — v0.3.0

Original browser-based 2D tactical tank game for private local/LAN play. Original procedural artwork, tank designs, skill names, maps and synthesized arcade audio; no third-party game assets or runtime network assets.

## Quick start (Docker Desktop)

```powershell
docker compose up -d --build
docker compose ps
```

Open **http://localhost:8080**. For a Windows host, `powershell -ExecutionPolicy Bypass -File .\run-lan.ps1` also starts the game and prints candidate LAN URLs. Health endpoint: http://localhost:8080/health.

Stop with `docker compose down`. View logs: `docker compose logs -f game`.

### LAN multiplayer

- By default Compose publishes `0.0.0.0:8080`. Friends on the same reachable LAN can open `http://<host-LAN-IP>:8080` in their own browser; they do not need Docker, Node.js or source code.
- On the host, use `ipconfig` or the script above to find the IPv4 address of the active Wi-Fi/Ethernet connection. Use a private/trusted network, and permit the port only on that network if Windows Firewall blocks it. Wi-Fi client isolation between devices will prevent access.
- Create a Co-op, Deathmatch or Siege room, then invite friends via its six-character code or the LAN room list. Each room accepts at most 10 humans plus up to 10 bots. Solo is single-player only.
- If port 8080 is taken, copy `.env.example` to `.env`, change `HOST_PORT`, and restart Compose. If only the host should connect, set `HOST_BIND=127.0.0.1`. `run-lan.ps1` explicitly enables LAN and uses `HOST_PORT` from the PowerShell environment (defaults to 8080).
- Room codes are identifiers, **not authentication**. Do not expose this prototype to the public Internet; restrict firewall rules to trusted devices/networks. A private VPN may be considered later for friends outside the LAN.

## Modes

| Mode | Gameplay | Bots |
|---|---|---|
| Solo | One human against bots; timed eliminations | 1–10 (default 3) |
| Co-op PvE | Friends on the same team against bots; timed eliminations | 1–10 (default 5) |
| Team Deathmatch | Two teams of humans and/or bots; reach the elimination target, or win on time | 0–10 (default 0) |
| Siege | Two teams; destroy both enemy towers to expose the enemy core, then destroy the core to win. At time limit, remaining building HP decides; eliminations break a tie | 0–10 (default 4) |

Bots are configured by the host at room creation: Easy uses slower reactions and less accurate aim, Normal uses more accurate aim and tank skills, and Hard adds faster reactions, leading moving targets, and more aggressive dodging/dashing. Bots route around terrain with A* and target opposing structures in Siege. Bot count is total, not per team; in team modes the server distributes units between teams. Team modes without bots require at least one human on each side.

## Tanks and abilities

| Tank | Role | HP | Speed | Basic damage | Q ability | E ability |
|---|---|---:|---:|---:|---|---|
| Striker | Assault | 110 | 205 | 23 | Arc Salvo (7s) | Overdrive (12s) |
| Bulwark | Defense | 158 | 150 | 30 | Bastion (11s) | Shock Ring (10s) |
| Scout | Flanker | 79 | 260 | 16 | Phase Lunge (7s) | Trip Mine (11s) |
| Warden | Support | 96 | 190 | 19 | Repair Field (12s) | Frost Lance (9s) |

Each class has different armor, speed, firing cadence, collision radius and skill cooldowns. Values are provisional and require playtesting; they are not claimed to be perfectly balanced.

- WASD / arrows: move; mouse: aim; left click / Space: fire; **Q/E**: class abilities; **Shift**: dash in movement direction.
- The HUD shows health, shields, cooldowns, room code, scores, time, roster and Siege structure HP. Select a mode, tank and bot configuration in the sidebar. Full-screen and mute are in the top bar. Audio starts after a user gesture in accordance with browser autoplay rules.
- Uses a fixed viewport with no page scrolling; the canvas preserves its aspect ratio. Desktop keyboard and mouse are the intended controls.

## Development without Docker

Node.js 22+ (no external npm dependencies):

```powershell
npm test
npm start
```

Open http://localhost:8080. The process listens on 0.0.0.0 by default; restrict access at the host firewall. Set `PORT` to change the development server port.

## Architecture

```text
public/index.html, style.css   Fixed-screen lobby, game HUD and controls
public/config.js              Shared original tanks, abilities, arenas and rules
public/app.js                 Input, room discovery and SSE client
public/render.js              Original Canvas tank, terrain and combat effects
public/audio.js               Original Web Audio sound effects and soundtrack
server/game.js                Authoritative simulation, A* bots, skills, structures and rooms
server/index.js               HTTP, SSE snapshots, room discovery and JSON input endpoints
tests/                        Node built-in game and HTTP integration tests
Dockerfile, compose.yaml      Non-root container with health check and LAN port
run-lan.ps1                   Windows Docker startup and LAN URL helper
```

Server runs at 30 simulation ticks per second, sends snapshots at 15 Hz using Server-Sent Events, and accepts same-origin input at up to 20 Hz. The client interpolates positions. It is dependency-free and works offline on a reachable LAN. A possible next milestone is WebSocket transport or Colyseus.

## Current limitations

- Prototype: no persistent accounts, authentication, reconnectable identity, matchmaking, progression, boss raids, AI team strategy or mobile touch movement. Room state is in memory and lost on server restart.
- No public-hosting hardening, robust rate limiting, multi-machine LAN test or long-duration load certification. Host should use a trusted network only.
- Original procedural graphics and sound are an early production foundation, not final art. Four classes and two maps; cooldowns, damage, bot behavior and Siege rules need human playtesting.

Private project — all rights reserved unless otherwise specified.
