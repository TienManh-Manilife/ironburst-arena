# Ironburst Arena — v0.6.1

```
Web public: https://tienmanh-manilife.github.io/ironburst-arena
```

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

## v0.6.1 — Edit game balance in one file

Open **`public/balance.js`**. This is the sole editable gameplay balance configuration; both the server simulation and client import it. All default combat values remain those of v0.6.0. The map geometry and non-balance rendering/network constants remain in their own modules.

| Group | Settings |
|---|---|
| `global` | Projectile speed multiplier, muzzle offset, contextual range display |
| `tankCommon` | Shared default HP, movement speed, circular hitbox radius, respawn, normal shot, dash, slow multiplier and global tank modifiers |
| `tanks.<class>` | HP, movement speed, hitbox radius, individual normal shot and Q/E/RMB skill values |
| `tower` | Outer/inner HP, hitbox, firing range, damage, cooldown, projectile speed/travel, outside-range immunity |
| `core` | Base HP, hitbox, firing range, damage and cooldown |
| `minion` | Wave size/interval, lifetime, light/heavy stats, attacks |
| `neutral` | Jungle camp HP, hitbox, attack and respawn (no separate boss currently exists) |
| `modes`, `bots` | Round timings, score targets, bot counts and difficulty parameters |

Example — edit only the Transformer section:

```js
transformer: {
  hp: 105, speed: 117, radius: 21,
  basic: { damage: 10, cooldown: 0.5, range: 538.3 },
  q: { cooldown: 14, damage: 40, radius: 85, castRange: null },
  e: { cooldown: 8, damage: 30, projectileSpeed: 810, projectileRadius: 6, range: 648.2, stunDuration: 1 },
  rmb: { cooldown: 6, damage: 20, projectileSpeed: 790, projectileRadius: 5, range: 632.1, slowDuration: 3, slowMultiplier: 0.75, piercing: true },
}
```

- HP/damage are hit points; distances are map units; movement speed is units/second; cooldowns and status durations are seconds. Smaller cooldown = faster fire (shots/s = 1 / cooldown). The shared projectile speed factor multiplies nominal projectile speeds (default 0.6).
- `radius` on a unit is its base radius for rendering and physical movement/blocking. Damage reception uses a separate server-side radius of `radius × 1.2` for tanks, minions, neutral units, decoys and structures; the 20% increase does not resize sprites, health bars or movement collision. `projectileRadius` controls the projectile collision radius. Skill `radius` controls AoE.
- Normal attack and projectile skill ranges are independently adjustable, measured from the tank center, and no longer depend on projectile speed. Projectile lifetime adjusts automatically to preserve configured travel. Neutral/tower/minion `range` controls target acquisition; `projectileTravel` controls travel from the muzzle.
- `castRange: null` makes Transformer Q inherit its normal attack range. Set a number for a separate cast range. A 0.75 slow multiplier means 25% movement reduction.
- Common defaults are inherited unless overridden by a tank. To adjust ALL tanks together, use `tankCommon.movementSpeedMultiplier`, `fireCooldownMultiplier`, or `hitboxRadiusMultiplier`. Keep speed, size, multipliers and ranges valid and positive; cooldowns should be positive.
- Skill descriptions, attack-radius rendering and authoritative hit detection use the shared configuration. Changes require a server restart and browser reload, not a hot reload. Docker copies the file via the existing public-directory COPY:

```powershell
docker compose up -d --build
```

For development, restart `npm start`. Run `npm test` after each balance edit. Tests for tunable combat values should derive expected results from `public/balance.js`, so changing damage, cooldown, range, speed or duration does not require manually changing matching test constants. A small number of tests intentionally pin fixed mechanics or map invariants; update those only when the underlying design rule is deliberately changed.

## v0.6.0 — Transformer, contextual ranges and slower combat

- Each tower has a 295-unit firing radius. Tank damage (including projectile skills, direct skills and planted mines) is blocked if the tank's center was outside that radius when the attack originated. The boundary counts as inside; moving after firing does not bypass the rule. Minion damage and existing outer/inner/core protection rules are unchanged.
- Tank basic shots and projectile skills retain the v0.5.0 range reduction (70% of v0.4 nominal center-to-projectile maximum range). Tank, bot, dash, lunge, minion and projectile movement speeds are reduced by 40% compared with v0.5.0. Projectile lifetime and travel limits preserve maximum range; cooldowns and round/wave timers are unchanged. Towers and neutral camps remain stationary. Bots compensate for slower projectiles and approach towers before shooting.
- Toggle contextual attack-radius outlines in MENU. Living towers reveal their 295-unit firing circle when the local living tank is within 395 units of their center (100-unit preview margin). The local tank shows its basic firing radius for 0.8 seconds after a successful shot or Orbital Strike. No enemy/friendly tank, core, minion, neutral or mine attack-radius rings are shown. Terrain can still block shots.
- The canvas occupies the entire browser viewport, with aspect-adaptive camera and floating HUD. MENU / Esc opens setup or in-match settings and room information without resizing the arena. Opening the menu clears inputs but does not pause a LAN match. Use the fullscreen button for browser fullscreen.
- Original Web Audio synthesis: positional stereo effects with distance attenuation, explosions, abilities, immunity feedback, engine hum, UI and round cues, and background music. Master/music/effects sliders and the range toggle persist locally; mute is available in the header. No external sound assets.

## Modes

| Mode | Gameplay | Bots |
|---|---|---|
| Solo | One human against bots; timed eliminations | 1–10 (default 3) |
| Co-op PvE | Friends on the same team against bots; timed eliminations | 1–10 (default 5) |
| Team Deathmatch | Two teams of humans and/or bots; reach the elimination target, or win on time | 0–10 (default 0) |
| Siege | Two teams; break an enemy lane (outer then inner tower) to expose the core, then destroy it to win. 20-minute cap; remaining building HP decides, eliminations break a tie | 0–10 (default 4) |

Bots are configured by the host at room creation. Four difficulty tiers now use the same server-authoritative rules and class cooldowns:

| Tier | Behavior |
|---|---|
| Easy | Very slow reaction, significant aim error, intermittent firing; no skills |
| Normal | Moderate accuracy, slower reaction, infrequent skill attempts |
| Hard | Normal combat accuracy, partial movement prediction, occasional skills and strafing |
| Pháp sư Trung Hoa | Very quick reaction, predictive aim, immediate tactical use of all three available skills, vulnerable-target selection, projectile evasion, retreat at low HP, and avoids unsupported turret dives |

All bots route around terrain with A* and target opposing objectives in Siege. Bot count is total, not per team. Team modes without bots require at least one human on each side.

## World and Siege map

- Foundry Outpost: 2400 × 1520 (4× previous area); Ember Frontiers: 3200 × 2400 (8.42× previous area).
- The game uses a responsive logical camera (760 units high at normal aspect ratios) with smooth interpolated player tracking and world-coordinate aiming. Minimap shows whole world, tanks, minions, structures, neutral camps and the camera rectangle.
- Ember Frontiers is an original three-lane map with mirrored corner bases, central river, jungle barriers and eight neutral camps. Neutral mobs have 120 HP, return fire, and respawn after 35 seconds. They do not award tank elimination score.
- Every 36 seconds (50% slower than the previous 24-second interval), each team spawns five lane minions (four light and one heavy) on each of three lanes: 30 total per wave. Minions advance toward the enemy base, stop to fight, and target opposing towers, tanks and troops. Towers prioritize enemy minions.
- Each team has six towers: two per lane. Outer towers have 1400 HP, inner towers 1800 HP, and the core 3600 HP. Destroy the outer before the inner on a lane; clearing either one of the three lanes unlocks the enemy core. Tower shots and non-tank NPC damage are not subject to the tank damage reduction.
- All tank basic and damaging skill attacks now deal half their v0.3 damage. HP, healing, shield and skill cooldowns are unchanged, pending playtesting.

## Tanks and abilities

| Tank | Role | HP | Speed | Basic damage | Q | E | Right click |
|---|---|---:|---:|---:|---|---|---|
| Striker | Assault | 110 | 123 | 11.5 | Arc Salvo (7s) | Overdrive (12s) | Twin Missile (8s) |
| Bulwark | Defense | 158 | 90 | 15 | Bastion (11s) | Shock Ring (10s) | Reinforced Armor (12s) |
| Scout | Flanker | 79 | 156 | 8 | Phase Lunge (7s) | Trip Mine (11s) | Cloaking (13s) |
| Warden | Support | 96 | 114 | 9.5 | Repair Field (12s) | Frost Lance (9s) | Team Shield (12s) |
| Transformer | Control | 105 | 117 | 10 | Orbital Strike (14s) | Energy Cannon (8s) | Piercing Pulse (6s) |
| Sentinel | Defensive Support | 120 | 100 | 10 | Aegis Field (13s) | Guardian Link (15s) | Repulse Pulse (12s) |
| Berserker | Bruiser | 125 | 108 | 12 | Breakthrough (10s) | Adrenaline (14s) | Ground Slam (12s) |
| Mortar | Artillery / Area Denial | 88 | 98 | 10 | Heavy Shell (10s) | Target Marker (14s) | Recoil Drive (9s) |

### Transformer

- Left click: ordinary basic fire, 10 damage.
- Right click: Piercing Pulse, 20 damage per enemy hit, each enemy hit once per round; slows movement by 25% for 3 seconds. Walls stop the projectile.
- E: Energy Cannon, 30 damage to the first target, stunned for 1 second.
- Q: Orbital Strike, 40 damage in an 85-unit radius centered on the cursor; if the cursor lies outside the basic firing range, the strike center is clamped to that range along the cursor direction. The strike arrives from above and ignores intervening terrain. Tower immunity rules still apply to all three skills.

### Berserker

- Q — Breakthrough: lunges up to 190 units in the aimed direction, damaging every enemy crossed for 25; terrain and structures stop the movement.
- E — Adrenaline: increases movement speed by 30% and basic-shot damage by 25% for 4 seconds.
- Right click — Ground Slam: deals 22 damage and slows enemies in a 155-unit radius for 1.8 seconds.

### Mortar

- Q — Heavy Shell: launches an arcing shell toward the cursor. It explodes on arrival, dealing 38 damage in a 112-unit radius. Maximum targeting range: 700 units.
- E — Target Marker: marks a point and calls a smaller artillery strike after 0.95 seconds, dealing 25 damage in a 128-unit radius and slowing enemies for 1.5 seconds. Maximum targeting range: 650 units.
- Right click — Recoil Drive: uses the cannon's recoil to move backward up to 145 units; walls and collisions limit movement.

### Sentinel

- Q — Aegis Field: grants 35 shield HP to Sentinel and allies within 165 units for 4 seconds.
- E — Guardian Link: selects the lowest-health-percentage ally within 260 units and reduces incoming damage by 35% for 3.5 seconds. If no ally is in range, Sentinel protects itself.
- Right click — Repulse Pulse: deals 16 damage and pushes enemies away within 175 units; walls and collisions limit displacement.

### New right-click abilities for existing tanks

- Striker: Twin Missile, two missiles dealing 12 damage each.
- Bulwark: Reinforced Armor, reduces incoming damage by 35% for 3 seconds.
- Scout: Cloaking, hidden from enemy rendering, minimap and automated targeting for 3 seconds; shooting or planting a mine breaks cloak. Shared LAN snapshots still contain the tank; cloak is gameplay concealment, not an anti-cheat security boundary.
- Warden: Team Shield, 25 shield HP for self and allies within 145 units for 3 seconds.

Each class has different armor, speed, firing cadence, collision radius and skill cooldowns. Values are provisional and require playtesting; they are not claimed to be perfectly balanced.

- WASD / arrows: move; mouse: aim; left click / Space: fire; **right click / Q / E**: three class abilities; **Shift**: dash in movement direction.
- The Home screen is the first screen. It assigns a random pilot nickname on first visit and remembers edits locally; the player can change it at any time. Home buttons open match setup, tank selection, LAN rooms and settings. The HUD shows health, shields, cooldowns, room code, scores, time, roster, Siege lane tower count, core HP and wave timer. Full-screen and mute are in the top bar. Audio starts after a user gesture in accordance with browser autoplay rules.
- Uses a fixed viewport with no page scrolling; the canvas fills the viewport without stretching world geometry. Desktop keyboard and mouse are the intended controls.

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
public/balance.js             Editable gameplay balance (shared by server and client)
public/config.js              Shared tank metadata, derived descriptions, arenas and rules
public/app.js                 Input, room discovery and SSE client
public/camera.js              World/screen transform, clamping and interpolation
public/render.js              Original Canvas tank, terrain and combat effects
public/audio.js               Original Web Audio sound effects and soundtrack
server/game.js                Authoritative simulation, A* bots, skills, waves, neutral camps, structures and rooms
server/index.js               HTTP, SSE snapshots, room discovery and JSON input endpoints
tests/                        Node built-in game and HTTP integration tests
Dockerfile, compose.yaml      Non-root container with health check and LAN port
run-lan.ps1                   Windows Docker startup and LAN URL helper
```

Server runs at 30 simulation ticks per second, sends snapshots at 15 Hz using Server-Sent Events, and accepts same-origin input at up to 20 Hz. The client interpolates positions. It is dependency-free and works offline on a reachable LAN. A possible next milestone is WebSocket transport or Colyseus.

## Current limitations

- Prototype: no persistent accounts, authentication, reconnectable identity, matchmaking, progression, boss raids, advanced AI team coordination or mobile touch movement. Room state is in memory and lost on server restart.
- No public-hosting hardening, robust rate limiting, multi-machine LAN test or long-duration load certification. Host should use a trusted network only.
- Original procedural graphics and sound are an early production foundation, not final art. Five classes and two maps; cooldowns, damage, bot behavior and Siege rules need human playtesting.

Private project — all rights reserved unless otherwise specified.


## Match progression and universal skills

- Every match starts each player at level 0 with 0 XP and 0 gold. Gold and XP are match-scoped and reset on rematch; gold is not a persistent account currency.
- Player levels cap at 20. Max HP scales as `baseHp * (1 + level * 0.05)` and player-owned damage scales as `baseDamage * (1 + level * 0.02)`. Level-ups increase current HP by the same amount as the max-HP increase; levels persist through respawns within the match.
- Default kill rewards are configurable in `public/balance.js`: neutral monster 10 gold / 15 XP, enemy minion 5 gold / 8 XP, enemy player tank 50 gold / 75 XP. XP required per level is `100 + level * 30`.
- Players choose one tank-independent minor skill: heal 30 HP, +20% movement speed for 3 seconds, dash 100 map units, or a 30 HP shield that lasts until absorbed. All four share a 20-second cooldown. The selection is saved locally in the browser.
- Press `F` to channel a 5-second recall to a collision-safe position fully inside the team's healing zone. Movement or taking damage cancels it. Tank respawn delay starts at 3 seconds and increases by 1.5 seconds per death in the current match. Press `C` to use the selected minor skill.
- Team healing zones sit behind each team's base. Allied tanks and minions receive a one-second healing pulse at 20 HP/s, with a 10-second per-unit cooldown. Offensive damage originating inside the zone is suppressed; support skills remain available.
